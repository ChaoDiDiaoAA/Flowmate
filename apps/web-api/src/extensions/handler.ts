import {z} from 'zod';
import {OperationKey,extensionRefKey,ExtensionDisposeReceiptSchema,type Application,type Principal} from '@flowmate/contracts';
import {extensionBlockers} from '../../../../packages/core/src/extensions/service.ts';
import type {DbHandle} from '../../../../packages/core/src/storage/database.ts';
import {failure} from '../dispatch.ts';

type Owner={sessionId:number;receipts:Pick<DbHandle,'transaction'|'read'>;
  app:Pick<Application,'querySessionExtensions'|'listExtensions'|'updateExtensionSelection'|'listResources'|'disposeSessionExtensions'>};
type Change={enabled:boolean;rev:number};
const missing=()=>failure(404,'not_found');
const invalid=()=>failure(422,'input_invalid');
const reply=(data:unknown,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
const releasing=(done:boolean)=>reply({state:done?'released':'stopping'},202);
const selected=z.object({enabled:z.boolean()}).strict();

/** Resolve one authorized workspace and session before every command and every replay. */
export function createExtensionRoute(resolve:(actor:Principal)=>Promise<Owner|null>){
  const cursors=new Map<string,{identity:string;after:string}>();
  return async(request:Request,actor:Principal)=>{
    const {pathname,searchParams:q}=new URL(request.url);
    const path=/^\/api\/v1\/extensions(?:\/([a-zA-Z0-9._-]+)(?:\/instances\/([a-zA-Z0-9-]+)\/dispose)?)?$/.exec(pathname);
    if(!path || !actor.roles.includes('configurator'))return missing();
    const [,extensionId,instanceId]=path;
    try{
      const owner=await resolve(actor);
      if(!owner)return missing();
      const {app,sessionId,receipts}=owner;
      const identity=JSON.stringify([actor.orgId,actor.userId,sessionId]);
      const [catalog,live]=await Promise.all([app.listExtensions(),app.querySessionExtensions({sessionId})]);
      if(!catalog.ok||!live.ok || live.data.sessionId!==sessionId)return failure(503,'unavailable');
      const {revision,selection,items}=catalog.data;
      const instances=live.data.instances;
      const stopKey=(id:string)=>({ownerKind:'extension-release',ownerId:String(sessionId),relativePath:id});
      const closedKey=(id:string)=>({...stopKey(id),ownerKind:'extension-closed'});
      const confirmed=instances.filter(i=>i.state==='disposed');
      if(confirmed.length)await receipts.transaction(store=>{
        for(const i of confirmed)if(store.contents.read(stopKey(i.instanceId)))
          store.contents.remember(closedKey(i.instanceId),Buffer.from(i.ref.id));
      });
      if(!extensionId){
        if(request.method!=='GET')return missing();
        const size=q.get('limit')??'20',key=q.get('cursor');
        const page=key===null?undefined:cursors.get(key);
        if(!/^[1-9]\d*$/.test(size)||Number(size)>100||key!==null && page?.identity!==identity ||
          [...q.keys()].some(k=>!['limit','cursor'].includes(k)||q.getAll(k).length!==1))return invalid();
        const rows=await receipts.read(store=>{
          // Absence from one inventory response is not a positive shutdown acknowledgement.
          const pending=store.db.query<{instance:string;extension:string},[string]>(`
            SELECT r.relative_path instance,json_extract(CAST(r.content AS TEXT),'$[0]') extension
            FROM managed_file_contents r WHERE r.owner_kind='extension-release' AND r.owner_id=?
              AND NOT EXISTS(SELECT 1 FROM managed_file_contents c WHERE c.owner_kind='extension-closed'
                AND c.owner_id=r.owner_id AND c.relative_path=r.relative_path)`).all(String(sessionId));
          return items.map(item=>{
          const unresolved=pending.find(p=>p.extension===item.ref.id);
          const instance=instances.find(i=>i.ref.id===item.ref.id);
          let state='released';
          if(unresolved)state='stopping';
          else if(instance && instance.state!=='disposed')state=instance.admission==='closed'?'stopping':'running';
          return {extensionId:item.ref.id,enabled:selection.enabledExtensions.some(r=>extensionRefKey(r)===extensionRefKey(item.ref)),
            instanceId:unresolved?.instance??instance?.instanceId??null,state,rev:revision};
          });
        });
        const remaining=rows.filter(row=>!page||row.extensionId<page.after).sort((a,b)=>a.extensionId<b.extensionId?1:-1);
        const visible=remaining.slice(0,Number(size));
        let next:string|null=null;
        if(visible.length<remaining.length){
          next=crypto.randomUUID();
          if(cursors.size>=512)cursors.delete(cursors.keys().next().value!);
          cursors.set(next,{identity,after:visible.at(-1)!.extensionId});
        }
        return reply({items:visible,next});
      }
      const item=items.find(i=>i.ref.id===extensionId);
      if(!item || request.method!==(instanceId?'POST':'PATCH'))return missing();
      const key=OperationKey.safeParse(request.headers.get('Idempotency-Key'));
      const match=/^"(0|[1-9]\d*)"$/.exec(request.headers.get('If-Match')??'');
      if(q.size||!key.success||!match||!Number.isSafeInteger(Number(match[1])))return invalid();
      const expected=Number(match[1]);
      let enabled=false;
      if(instanceId){
        if(!z.string().uuid().safeParse(instanceId) || request.body && (await request.text()).length)return invalid();
      }else{
        if(request.headers.get('content-type')?.split(';')[0]!=='application/json')return invalid();
        const parsed=selected.safeParse(await request.json().catch(()=>null));
        if(!parsed.success)return invalid();
        enabled=parsed.data.enabled;
      }
      const id=JSON.stringify([identity,key.data]);
      const operation={ownerKind:'extension-command',ownerId:id,relativePath:'intent'};
      const resultKey={...operation,relativePath:'result'};
      const intent=Buffer.from(JSON.stringify([extensionId,instanceId,expected,enabled]));
      const instance=instances.find(i=>i.instanceId===instanceId && i.ref.id===extensionId);
      const blockers=async()=>{
        if(instanceId||enabled)return [];
        const resources=await app.listResources();
        if(!resources.ok)throw Error('resources_unavailable');
        return extensionBlockers(resources.data,item.ref);
      };
      const blockedBy=await blockers();
      const existing=await receipts.transaction(store=>{
        const prior=store.contents.read(operation);
        if(prior){
          if(!Buffer.from(prior).equals(intent))return failure(409,'intent_conflict');
          if(instanceId)return releasing(instance?.state==='disposed'||!!store.contents.read(closedKey(instanceId)));
          const raw=store.contents.read(resultKey);
          return raw?reply(JSON.parse(Buffer.from(raw).toString()) as Change):failure(503,'effect_unknown');
        }
        if(expected!==revision)return failure(412,'stale_revision');
        if(blockedBy.length)return reply({code:'extension_required',blockedBy,retryable:false,requestId:key.data},409);
        if(instanceId){
          if(!instance)return missing();
          if(instances.some(i=>i.instanceId!==instanceId && i.state!=='disposed'))return failure(409,'shared_session');
          if(instance.state==='disposed'||store.contents.read(stopKey(instanceId)))return releasing(instance.state==='disposed');
          store.contents.remember(stopKey(instanceId),intent);
        }
        store.contents.remember(operation,intent);
        return null;
      });
      if(existing)return existing;
      if(instanceId){
        try{
          const released=await app.disposeSessionExtensions({sessionId,expectedInstanceId:instanceId});
          if(!released.ok)return releasing(false);
          const saved=ExtensionDisposeReceiptSchema.parse(released.data);
          const closed=saved.sessionId===sessionId && saved.instanceId===instanceId &&
            saved.state==='disposed' && saved.report.stopped && saved.report.closed;
          if(closed)await receipts.transaction(store=>store.contents.remember(closedKey(instanceId),Buffer.from(extensionId)));
          return releasing(closed);
        }catch{return releasing(false);}
      }
      const refs=selection.enabledExtensions.filter(r=>r.id!==extensionId);
      if(enabled)refs.push(item.ref);
      const saved=await app.updateExtensionSelection({expectedRevision:expected,selection:{enabledExtensions:refs}});
      if(!saved.ok)return failure(saved.error.code==='config_revision_conflict'?412:409,'selection_rejected');
      const change={enabled,rev:saved.data.revision};
      await receipts.transaction(store=>store.contents.remember(resultKey,Buffer.from(JSON.stringify(change))));
      return reply(change);
    }catch{return failure(503,'effect_unknown');}
  };
}
