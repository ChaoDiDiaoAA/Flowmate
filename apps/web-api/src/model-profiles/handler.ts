import {z} from 'zod';
import {OperationKey,type Principal,type ProviderConfig} from '@flowmate/contracts';
import type {DbHandle,SqlDatabaseStore} from '../../../../packages/core/src/storage/database.ts';
import {modelBinding,modelChoices,type Purpose,type PurposeCatalog,type ModelChoice} from '../../../../packages/core/src/configuration/service.ts';
import {failure} from '../dispatch.ts';

const purposeSchema=z.enum(['chat','execution','scoring']);
const check=z.object({purpose:purposeSchema,profile:OperationKey}).strict();
const save=z.object({profile:OperationKey,model:OperationKey}).strict();
const reply=(payload:unknown)=>Response.json(payload,{headers:{'Cache-Control':'no-store'}});
const missing=()=>failure(404,'not_found');
const invalid=()=>failure(422,'input_invalid');
const conflict=()=>failure(409,'intent_conflict');
const unknown=()=>failure(503,'effect_unknown');
const view=(choice:ModelChoice,purpose:Purpose,rev:number)=>({profile:choice.profile,purpose,model:choice.config.modelRef.model,rev});
type Options={
  database:Pick<DbHandle,'transaction'>;
  catalog:PurposeCatalog;
  probe(config:ProviderConfig,key:string):Promise<boolean>;
  /** Read the original provider operation only. Null means the outcome is still unknown. */
  recover(key:string):Promise<boolean|null>;
};
type Probe={available:boolean;latencyMs:number|null;reason:string|null};
type Intent={request:string;binding:string;key:string;index:number};
type Result=Probe|{active:ReturnType<typeof view>};
const read=<T>(store:SqlDatabaseStore,ownerId:string,path:string):T|null=>{
  const bytes=store.contents.read({ownerKind:'model-operation',ownerId,relativePath:path});
  return bytes?JSON.parse(Buffer.from(bytes).toString()):null;
};
function remember(store:SqlDatabaseStore,ownerId:string,path:string,value:unknown){
  store.contents.remember({ownerKind:'model-operation',ownerId,relativePath:path},Buffer.from(JSON.stringify(value)));
}
function latest(store:SqlDatabaseStore,id:string){
  const row=store.db.query<{content:Uint8Array},[string]>(`SELECT content FROM managed_file_contents
    WHERE owner_kind='model-probe' AND owner_id=? ORDER BY CAST(relative_path AS INTEGER) DESC LIMIT 1`).get(id);
  return row?JSON.parse(Buffer.from(row.content).toString()) as Intent:null;
}

export function createModelProfiles({database,catalog,probe,recover}:Options){
  async function route(request:Request,user:Principal):Promise<Response>{
    const url=new URL(request.url);
    const path=/^\/api\/v1\/model-profiles(?:\/(probe|chat|execution|scoring))?$/.exec(url.pathname);
    if(!path || !user.roles.includes('configurator'))return missing();
    const isProbe=path[1]==='probe';
    try{
      if(!path[1]){
        if(request.method!=='GET')return missing();
        const kind=purposeSchema.safeParse(url.searchParams.get('purpose'));
        if(!kind.success||url.searchParams.size!==1)return invalid();
        return await database.transaction(store=>{
          const state=modelChoices(store,user,kind.data,catalog);
          if(!state)return missing();
          const items=state.choices.map(item=>view(item,kind.data,state.rev));
          if(state.active)items.sort((a,b)=>Number(b.profile===state.active?.profile)-Number(a.profile===state.active?.profile));
          return reply({items});
        });
      }
      if(request.method!==(isProbe?'POST':'PUT'))return missing();
      const key=OperationKey.safeParse(request.headers.get('Idempotency-Key'));
      if(url.search || !key.success || request.headers.get('content-type')?.split(';')[0]!=='application/json')return invalid();
      const body=await request.json().catch(()=>null);
      const data=isProbe?check.safeParse(body):save.safeParse(body);
      if(!data.success)return invalid();
      const purpose='purpose' in data.data?data.data.purpose:purposeSchema.parse(path[1]);
      const {profile}=data.data;
      const match=/^"(0|[1-9]\d*)"$/.exec(request.headers.get('If-Match')??'');
      if(!isProbe && (!match || !Number.isSafeInteger(Number(match[1]))))return invalid();
      const command=JSON.stringify([purpose,data.data,isProbe?null:match?.[1]]);
      const id=JSON.stringify([user.orgId,user.userId,key.data]);
      const pending=await database.transaction(store=>{
        const state=modelChoices(store,user,purpose,catalog);
        const item=state?.choices.find(c=>c.profile===profile);
        if(!state||!item)return missing();
        const prior=read<Intent>(store,id,'intent');
        const signature=modelBinding(item);
        if(prior){
          if(prior.request!==command)return conflict();
          const saved=read<Result>(store,id,'result');
          if(saved)return reply(saved);
          if(!isProbe)return unknown();
          return {prior,item,replay:true};
        }
        const owner=JSON.stringify([state.ownerId,profile]);
        const last=latest(store,owner);
        const result=last?read<Probe>(store,last.key,'result'):null;
        if(last && !result)return failure(409,'probe_pending');
        const intent={request:command,binding:signature,key:id,index:(last?.index??0)+1};
        if('model' in data.data){
          if(Number(match?.[1])!==state.rev)return failure(412,'stale_revision');
          if(!result?.available || last?.binding!==signature || item.config.modelRef.model!==data.data.model)
            return failure(409,'probe_required');
          const active=view(item,purpose,state.rev+1);
          store.contents.remember({ownerKind:'model-default',ownerId:state.ownerId,relativePath:String(active.rev)},
            Buffer.from(JSON.stringify({...active,binding:signature})));
          remember(store,id,'intent',intent);
          remember(store,id,'result',{active});
          return reply({active});
        }
        remember(store,id,'intent',intent);
        store.contents.remember({ownerKind:'model-probe',ownerId:owner,relativePath:String(intent.index)},
          Buffer.from(JSON.stringify(intent)));
        return {prior:intent,item,replay:false};
      });
      if(pending instanceof Response)return pending;
      const started=performance.now();
      const available=pending.replay?await recover(id):await probe(structuredClone(pending.item.config),id);
      if(available===null)return unknown();
      const latencyMs=pending.replay?null:Math.round(performance.now()-started);
      return await database.transaction(store=>{
        const current=modelChoices(store,user,purpose,catalog)?.choices.find(c=>c.profile===profile);
        const valid=!!current && pending.prior.binding===modelBinding(current);
        const result=read<Probe>(store,id,'result')??{available:available&&valid,latencyMs,
          reason:available&&valid?null:'连接不可用，请核对原配置。'};
        remember(store,id,'result',result);
        return current?reply(result):missing();
      });
    }catch{return unknown();}
  }
  return {route};
}
