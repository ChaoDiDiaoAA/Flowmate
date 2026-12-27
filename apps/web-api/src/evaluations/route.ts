import { z } from 'zod';
import { OperationKey, type Principal } from '@flowmate/contracts';
import type { DbHandle, SqlDatabaseStore } from '../../../../packages/core/src/storage/database.ts';
import { failure } from '../dispatch.ts';
import { executeEvaluation, type Binding, type Scores, type Selection } from '../evaluation-runner/worker.ts';

const selection=z.object({datasetId:OperationKey,datasetVersion:z.number().int().positive().safe(),runner:OperationKey,scorer:OperationKey}).strict();
type Run=Binding & {executionId:string;rev:number;state:'running'|'completed'|'stopping'|'stopped'|'unknown'};
type Context={
  database:Pick<DbHandle,'transaction'|'read'>;
  allowed(user:Principal,datasetId:string):boolean;
  pin(user:Principal,selection:Selection):Binding|null;
  workspace(orgId:string,run:Binding,executionId:string):Promise<Parameters<typeof executeEvaluation>[0]>;
};
const missing=()=>failure(404,'not_found');
const invalid=()=>failure(422,'input_invalid');
const reply=(value:unknown,status=200)=>Response.json(value,{status,headers:{'Cache-Control':'no-store'}});
function read<T>(store:SqlDatabaseStore,ownerId:string,relativePath:string) {
  const bytes=store.contents.read({ownerKind:'team-evaluation',ownerId,relativePath});
  return bytes?JSON.parse(Buffer.from(bytes).toString()) as T:null;
}
function append(store:SqlDatabaseStore,ownerId:string,relativePath:string,value:unknown) {
  store.contents.remember({ownerKind:'team-evaluation',ownerId,relativePath},Buffer.from(JSON.stringify(value)));
}
const identity=(org:string,id:string)=>JSON.stringify(['run',org,id]);
function latest(store:SqlDatabaseStore,org:string,id:string){
  const owner=identity(org,id);
  return read<Run>(store,owner,'final')??read<Run>(store,owner,'stopping')??read<Run>(store,owner,'start');
}

export function createEvaluationRoute(context:Context) {
  const {database,allowed}=context;
  const active=new Map<string,AbortController>();
  async function finish(org:string,run:Run,signal:AbortSignal){
    let result:Scores|null|undefined;
    try {
      const workspace=await context.workspace(org,{...run},run.executionId);
      result=await executeEvaluation(workspace,run,run.executionId,signal);
    } catch { /* A lost Worker receipt never proves cancellation. */ }
    await database.transaction(store=>{
      const id=identity(org,run.executionId);
      const current=latest(store,org,run.executionId)!;
      if(result)append(store,id,'scores',result);
      append(store,id,'final',{...run,rev:current.rev+1,state:result?'completed':result===null?'stopped':'unknown'});
    });
  }
  return async (request:Request,user:Principal)=>{
    const url=new URL(request.url);
    const match=/^\/api\/v1\/evaluations(?:\/([\w-]+)(\/cancel)?)?$/.exec(url.pathname);
    if(!match||!user.roles.includes('evaluator'))return missing();
    const [,id,cancel]=match;
    const org=user.orgId;
    const index=JSON.stringify(['history',org]);
    if(request.method==='GET'&&!cancel){
      if(id){
        if(url.search)return invalid();
        return database.read(function readResult(store){
          const evaluation=latest(store,org,id);
          if(!evaluation||!allowed(user,evaluation.datasetId))return missing();
          const scores=read<Scores>(store,identity(org,id),'scores');
          const state=evaluation.state==='running'&&!active.has(identity(org,id))?'unknown':evaluation.state;
          return reply({evaluation:{...evaluation,state},...(scores??{saved:false,gate:'blocked',metrics:[],failures:[],details:[]})});
        });
      }
      const limit=url.searchParams.get('limit')??'20',cursor=url.searchParams.get('cursor');
      if(!/^(?:[1-9]\d?|100)$/.test(limit)||url.searchParams.size!==Number(url.searchParams.has('limit'))+Number(cursor!==null))return invalid();
      return database.read(store=>{
        const rows=store.db.query<{id:string},[string]>(
          "SELECT relative_path AS id FROM managed_file_contents WHERE owner_kind='team-evaluation' AND owner_id=? ORDER BY rowid DESC").all(index);
        const items:Run[]=[];
        let found=cursor===null;
        for(const row of rows){
          const entry=latest(store,org,row.id);
          if(!entry||!allowed(user,entry.datasetId))continue;
          if(!found){found=row.id===cursor;continue;}
          if(items.length===Number(limit))return reply({items,next:items[items.length-1].executionId});
          if(entry.state==='running'&&!active.has(identity(org,entry.executionId)))entry.state='unknown';
          items.push(entry);
        }
        return found?reply({items,next:null}):missing();
      });
    }
    if(request.method!=='POST'||id&&!cancel)return missing();
    const key=OperationKey.safeParse(request.headers.get('Idempotency-Key'));
    if(!key.success||url.search)return invalid();
    const rev=/^"(0|[1-9]\d*)"$/.exec(request.headers.get('If-Match')??'');
    if(cancel&&(!rev||!Number.isSafeInteger(Number(rev[1]))||request.body!==null))return invalid();
    if(!cancel&&request.headers.get('content-type')?.split(';')[0]!=='application/json')return invalid();
    const input=cancel?null:selection.safeParse(await request.json().catch(()=>null));
    if(input&&!input.success)return invalid();
    const params=input?.data;
    const command=JSON.stringify([id??null,params??null,cancel?rev?.[1]:null]);
    const operation=JSON.stringify(['request',org,user.userId,key.data]);
    const outcome=await database.transaction(store=>{
      const prior=read<{command:string;datasetId:string;response:unknown}>(store,operation,'receipt');
      if(prior){
        if(!allowed(user,prior.datasetId))return missing();
        return prior.command===command?reply(prior.response,202):failure(409,'intent_conflict');
      }
      if(params){
        if(!allowed(user,params.datasetId))return missing();
        const pinned=context.pin(user,params);
        if(!pinned||Object.entries(params).some(([k,v])=>pinned[k as keyof Selection]!==v))return missing();
        const executionId=crypto.randomUUID();
        const run:Run={...params,runnerVersion:pinned.runnerVersion,scorerVersion:pinned.scorerVersion,
          scoringVersion:pinned.scoringVersion,executionId,rev:1,state:'running'};
        const response={executionId,rev:1};
        append(store,index,executionId,true);
        append(store,identity(org,executionId),'start',run);
        append(store,operation,'receipt',{command,datasetId:params.datasetId,response});
        return {run,response};
      }
      const run=latest(store,org,id);
      if(!run||!allowed(user,run.datasetId))return missing();
      if(run.rev!==Number(rev![1]))return failure(412,'stale_revision');
      if(run.state!=='running')return failure(409,'intent_conflict');
      if(!active.has(identity(org,id)))return failure(503,'effect_unknown');
      const response={state:'stopping'};
      append(store,identity(org,id),'stopping',{...run,...response,rev:run.rev+1});
      append(store,operation,'receipt',{command,datasetId:run.datasetId,response});
      return {response};
    });
    if(outcome instanceof Response)return outcome;
    if(outcome.run){
      const controller=new AbortController();
      const run=outcome.run;
      const owner=identity(org,run.executionId);
      active.set(owner,controller);
      void finish(org,run,controller.signal).catch(()=>console.error('Evaluation result persistence failed')).finally(()=>active.delete(owner));
    }else active.get(identity(org,id))?.abort();
    return reply(outcome.response,202);
  };
}
