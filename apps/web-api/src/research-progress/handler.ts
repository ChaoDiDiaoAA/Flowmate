import {z} from 'zod';
import {OperationKey,type Principal} from '@flowmate/contracts';
import type {DatabaseCoordinator,SynchronousDatabaseExecutor as Db} from '../../../../packages/core/src/storage/write-coordinator.ts';
import {failure} from '../dispatch.ts';

const id=z.number().int().positive().safe();
const state=z.enum(['running','stopping','stopped','done','failed']);
const progress=z.object({runId:id,revision:id,state,sources:z.array(id)});
type Run=z.infer<typeof progress>&{planId:number;researchId:number;current:boolean};
type Port={
  database:DatabaseCoordinator;
  read(db:Db,user:Principal,researchId:number,runId:number):Run|null;
  canContinue(db:Db,user:Principal,run:Run):boolean;
  /** Admit commands in this transaction. The runtime consumes them only after commit. */
  stop(db:Db,user:Principal,run:Run):'stopped'|'stopping';
  resume(db:Db,user:Principal,run:Run):number;
};
const missing=()=>failure(404,'not_found');
const invalid=()=>failure(422,'input_invalid');
const reply=(body:unknown)=>Response.json(body,{status:202,headers:{'Cache-Control':'no-store'}});
export function createProgressRoute(port:Port){
  return async(request:Request,user:Principal)=>{
    const url=new URL(request.url);
    const match=/^\/api\/v1\/research\/([1-9]\d*)\/runs\/([1-9]\d*)(?:\/(stop|resume))?$/.exec(url.pathname);
    if(!match||!user.roles.includes('researcher')||request.method!==(match[3]?'POST':'GET'))return missing();
    const researchId=Number(match[1]),runId=Number(match[2]),action=match[3];
    if(url.search||!Number.isSafeInteger(researchId)||!Number.isSafeInteger(runId))return invalid();
    function read(db:Db){
      const run=port.read(db,user,researchId,runId);
      return run?.researchId===researchId&&run.runId===runId?run:null;
    }
    try{
      if(!action)return await port.database.read(({synchronous:db})=>{
        const run=read(db);
        return run?Response.json(progress.parse(run),{headers:{'Cache-Control':'no-store',ETag:'"'+run.revision+'"'}}):missing();
      });
      const tag=request.headers.get('If-Match');
      if(!tag)return failure(428,'revision_required');
      if(!/^"[1-9]\d*"$/.test(tag)||!Number.isSafeInteger(Number(tag.slice(1,-1))))return invalid();
      const key=OperationKey.parse(request.headers.get('Idempotency-Key'));
      if(action==='stop'&&request.body||action==='resume'&&request.headers.get('Content-Type')?.split(';')[0]!=='application/json')return invalid();
      const planId=action==='resume'?z.object({planId:id}).strict().parse(await request.json()).planId:null;
      const intent=JSON.stringify({researchId,runId,action,tag,planId});
      return await port.database.transaction(({synchronous:db})=>{
        const run=read(db);
        if(!run)return missing();
        const owner=[user.orgId,user.userId] as const;
        const prior=db.query<{intent:string;receipt:string}>(`SELECT intent,receipt FROM research_collection_requests
          WHERE org_id=? AND user_id=? AND request_id=?`).get(...owner,key);
        if(prior)return prior.intent===intent?reply(JSON.parse(prior.receipt)):failure(409,'intent_conflict');
        if(!run.current||tag!=='"'+run.revision+'"')return failure(412,'stale_revision');
        if(action==='resume'&&(run.state!=='stopped'||run.planId!==planId)||action==='stop'&&run.state!=='running')
          return failure(409,'state_conflict');
        if(db.query('SELECT 1 FROM research_collection_requests WHERE org_id=? AND user_id=? AND run_id=? AND action=?')
          .get(...owner,runId,action))return failure(409,'state_conflict');
        if(action==='resume'&&!port.canContinue(db,user,run))return missing();
        const receipt=action==='stop'?{runId,state:port.stop(db,user,run)}:{runId:id.parse(port.resume(db,user,run))};
        db.query('INSERT INTO research_collection_requests VALUES(?,?,?,?,?,?,?)')
          .run(...owner,key,runId,action,intent,JSON.stringify(receipt));
        return reply(receipt);
      });
    }catch(error){
      if(error instanceof z.ZodError||error instanceof SyntaxError)return invalid();
      return failure(503,'research_unavailable');
    }
  };
}
