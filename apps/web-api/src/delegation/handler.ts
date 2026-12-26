import { OperationKey,type Principal,type SubagentCancelReceipt } from '@flowmate/contracts';
import {delegationView,type ChildFacts} from '../../../../packages/core/src/subagents.ts';
import type {DatabaseCoordinator,SynchronousDatabaseExecutor as Database} from '../../../../packages/core/src/storage/write-coordinator.ts';
import {failure} from '../dispatch.ts';

export function installDelegationReceipts(db:Pick<Database,'exec'>){
  db.exec(`CREATE TABLE IF NOT EXISTS delegation_stop_requests (
    org_id TEXT NOT NULL,user_id TEXT NOT NULL,request_id TEXT NOT NULL,parent_id INTEGER NOT NULL,
    child_id INTEGER NOT NULL,revision INTEGER NOT NULL,state TEXT,PRIMARY KEY(org_id,user_id,request_id)) STRICT`);
}
type Options={
  database:Pick<DatabaseCoordinator,'read'|'transaction'>;
  authorized(db:Database,actor:Principal,parent:number):boolean;
  children(db:Database,parent:number):readonly ChildFacts[];
  cancel(request:{parentRunId:number;childRunId:number},actor:Principal):Promise<SubagentCancelReceipt>;
};
const missing=()=>failure(404,'not_found');
const reply=(data:unknown,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}});

export function createDelegationRoute(options:Options){
  return async(request:Request,actor:Principal)=>{
    const url=new URL(request.url);
    const path=/^\/api\/v1\/runs\/([1-9]\d*)\/delegations(?:\/([1-9]\d*)\/stop)?$/.exec(url.pathname);
    if(!path||request.method!==(path[2]?'POST':'GET'))return missing();
    const parentRunId=Number(path[1]);
    if(!Number.isSafeInteger(parentRunId))return missing();
    function read(db:Database){
      if(!options.authorized(db,actor,parentRunId))return null;
      const rows=options.children(db,parentRunId);
      if(rows.some(item=>item.parentRunId!==parentRunId)||new Set(rows.map(i=>i.childRunId)).size!==rows.length)return null;
      return rows.map(delegationView);
    }
    try{
      if(!path[2]){
        const query=url.searchParams;
        const cursor=Number(query.get('cursor')??Number.MAX_SAFE_INTEGER),limit=Number(query.get('limit')??20);
        if(!Number.isSafeInteger(cursor)||cursor<1||!Number.isInteger(limit)||limit<1||limit>100||
          [...query.keys()].some(k=>!['cursor','limit'].includes(k)||query.getAll(k).length!==1))return failure(422,'input_invalid');
        return await options.database.read(({synchronous:db})=>{
          const children=read(db);
          if(!children)return missing();
          const rows=children.filter(item=>item.childId<cursor).sort((a,b)=>b.childId-a.childId);
          return reply({items:rows.slice(0,limit),next:rows.length>limit?String(rows[limit-1]!.childId):null,
            occupied:children.filter(item=>item.occupied).length});
        });
      }
      const childRunId=Number(path[2]),key=OperationKey.safeParse(request.headers.get('Idempotency-Key'));
      const revision=Number(/^"([1-9]\d*)"$/.exec(request.headers.get('If-Match')??'')?.[1]);
      if(!Number.isSafeInteger(childRunId)||!key.success||request.body||url.search)return failure(422,'input_invalid');
      if(!Number.isSafeInteger(revision))return failure(412,'stale_revision');
      const identity=[actor.orgId,actor.userId,key.data] as const;
      const existing=await options.database.transaction(({synchronous:db})=>{
        const child=read(db)?.find(row=>row.childId===childRunId);
        if(!child)return missing();
        const saved=db.query<{parent_id:number;child_id:number;revision:number;state:string|null}>(
          'SELECT * FROM delegation_stop_requests WHERE org_id=? AND user_id=? AND request_id=?').get(...identity);
        if(saved){
          if(saved.parent_id!==parentRunId||saved.child_id!==childRunId||saved.revision!==revision)return failure(409,'intent_conflict');
          if(saved.state)return reply({state:saved.state},202);
          if(child.occupied&&!child.stopping)return failure(503,'operation_result_unknown');
          return reply({state:child.occupied?'stopping':'stopped'},202);
        }
        if(child.revision!==revision)return failure(412,'stale_revision');
        const state=child.occupied?null:'stopped';
        db.query('INSERT INTO delegation_stop_requests VALUES(?,?,?,?,?,?,?)').run(...identity,parentRunId,childRunId,revision,state);
        return state?reply({state},202):null;
      });
      if(existing)return existing;
      const receipt=await options.cancel({parentRunId,childRunId},actor);
      return await options.database.transaction(({synchronous:db})=>{
        const child=read(db)?.find(row=>row.childId===childRunId);
        if(!child)return missing();
        if(child.occupied&&!receipt.accepted&&!receipt.cancelRequestedAt&&!child.stopping)return failure(503,'operation_result_unknown');
        const state=child.occupied?'stopping':'stopped';
        db.query('UPDATE delegation_stop_requests SET state=? WHERE org_id=? AND user_id=? AND request_id=?').run(state,...identity);
        return reply({state},202);
      });
    }catch{return failure(503,'operation_result_unknown');}
  };
}
