import {z} from 'zod';
import {OperationKey,type Principal} from '@flowmate/contracts';
import {revisionRequest,approvalState} from '../../../../packages/contracts/src/oa-state.ts';
import {providerSchema} from '../../../../packages/contracts/src/oa-connection.ts';
import {reviseClaim} from '../../../../packages/core/src/oa/projection.ts';
import {ApprovalError,requireApproval,type ApprovalDatabase} from '../../../../packages/core/src/oa/reconcile.ts';
import {failure} from '../dispatch.ts';

type ClaimRow={claim_id:string;revision:string;phase:string;state_seq:string;provider:string;session_id:string;
  external_id:string|null;amount:string;work_id:string;item_id:string;document_id:string;observed_at:Date|null;purpose:string};
type EventRow={seq:string;revision:string;external_id:string|null;action:string;occurred_at:Date;source:string;opinion_ref:string|null};
type Policy={allowed(user:Principal,sessionId?:string):boolean;opinion(ref:string,user:Principal):string|null};
const seq=z.string().regex(/^(0|[1-9]\d*)$/).transform(Number).pipe(z.number().int().safe().nonnegative());
const listQuery=z.object({provider:providerSchema.optional(),state:approvalState.optional(),cursor:OperationKey.optional()}).strict();
const eventsQuery=z.object({afterSeq:seq,cursor:seq.optional()}).strict();
const missing=()=>failure(404,'not_found');
const reply=(data:unknown,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
export function historyRoute(db:ApprovalDatabase,policy:Policy){
  return async(request:Request,user:Principal)=>{
    const url=new URL(request.url);
    const path=/^\/api\/v2\/workspaces\/([^/]+)\/oa\/(claims(?:\/([^/]+)(?:\/(events|revise))?)?|sessions\/([^/]+)\/claim|stream)$/.exec(url.pathname);
    if(!path||path[1]!==db.scope.workspaceId)return missing();
    const [, ,resource,claimId,action,session]=path;
    const finance=user.roles.includes('finance');
    const query=Object.fromEntries(url.searchParams);
    if(url.searchParams.size!==Object.keys(query).length)return failure(422,'input_invalid');
    if(!policy.allowed(user))return failure(403,'forbidden');
    if(session&&!policy.allowed(user,session))return missing();
    try{
      if(action==='revise'){
        if(request.method!=='POST'||url.search||request.headers.get('content-type')?.split(';')[0]!=='application/json')return failure(422,'input_invalid');
        const key=OperationKey.parse(request.headers.get('Idempotency-Key'));
        const input=revisionRequest.parse(await request.json().catch(()=>null));
        requireApproval(request.headers.get('If-Match')==='"'+input.expectedRevision+'"',422,'invalid_revision');
        return await db.transaction(async tx=>{
          requireApproval(policy.allowed(user));
          const receipt=await reviseClaim(tx,db.scope,user,claimId,key,input);
          requireApproval(policy.allowed(user));
          return reply(receipt,201);
        });
      }
      if(request.method!=='GET')return missing();
      async function visible(){
        return db.transaction(async tx=>{
          const rows=await tx<ClaimRow[]>`SELECT c.claim_id,c.revision,c.phase,c.state_seq,a.provider,b.session_id,i.external_id,
            v.snapshot->>'amountMinor' AS amount,v.snapshot#>>'{input,purpose}' AS purpose,i.observed_at,
            src.work_id,src.item_id,src.document_id FROM pa.oa_claim c
            JOIN pa.oa_claim_item src USING(instance_id,workspace_id,tenant_id,claim_id)
            JOIN pa.oa_version v USING(instance_id,workspace_id,tenant_id,claim_id,revision)
            JOIN pa.oa_session_bindings b USING(instance_id,workspace_id,tenant_id,claim_id)
            LEFT JOIN pa.oa_instance i USING(instance_id,workspace_id,tenant_id,claim_id,revision,connection_id)
            JOIN pa.oa_connection a USING(instance_id,workspace_id,tenant_id,connection_id)
            WHERE a.connection_id=${db.scope.connectionId} AND a.org_id=${user.orgId} AND (${finance} OR c.owner_id=${user.userId})
              AND (${claimId??null}::text IS NULL OR c.claim_id=${claimId??null})
              AND (${session??null}::text IS NULL OR (b.session_id=${session??null} AND NOT b.archived))
            ORDER BY c.claim_id`;
          requireApproval(policy.allowed(user,session));
          return rows.map(row=>({
            claimId:row.claim_id,revision:Number(row.revision),state:row.phase,stateSeq:Number(row.state_seq),
            workId:String(row.work_id),itemId:String(row.item_id),invoiceId:String(row.document_id),
            checkedAt:row.observed_at,purpose:row.purpose,provider:row.provider,amountMinor:Number(row.amount),instanceId:row.external_id,
            ...(policy.allowed(user,row.session_id)?{sessionId:row.session_id}:{})}));
        });
      }
      if(resource==='stream'){
        const {afterSeq}=z.object({afterSeq:seq.optional()}).strict().parse(query);
        const sent=new Map<string,number>();
        const stream=new ReadableStream<Uint8Array>({async pull(controller){
          try{
            if(request.signal.aborted||!policy.allowed(user))return controller.close();
            const rows=await visible();
            let frame='';
            for(const {claimId,stateSeq} of rows){
              if(stateSeq<=(sent.get(claimId)??afterSeq??0))continue;
              frame+='data: '+JSON.stringify({claimId,stateSeq})+'\n\n';
              sent.set(claimId,stateSeq);
            }
            if(!frame)await new Promise(done=>setTimeout(done,1000));
            if(request.signal.aborted||!policy.allowed(user))return controller.close();
            controller.enqueue(new TextEncoder().encode(frame||': keepalive\n\n'));
          }catch{controller.close();}
        }},{highWaterMark:0});
        return new Response(stream,{headers:{'Content-Type':'text/event-stream','Cache-Control':'no-store'}});
      }
      const rows=await visible();
      if(resource==='claims'){
        const {provider,state,cursor}=listQuery.parse(query);
        const matches=rows.filter(row=>(!provider||provider===row.provider)&&(!state||state===row.state));
        const start=cursor?matches.findIndex(row=>row.claimId===cursor)+1:0;
        if(cursor&&!start)return missing();
        const items=matches.slice(start,start+50);
        return reply({items,next:matches.length>start+50?items.at(-1)?.claimId:null});
      }
      const row=rows[0];
      if(!row)return missing();
      if(session)return url.search?failure(422,'input_invalid'):reply({claimId:row.claimId,stateSeq:row.stateSeq,revision:row.revision,state:row.state});
      const page=action==='events'?eventsQuery.parse(query):null;
      const revision=page?undefined:z.object({revision:seq.optional()}).strict().parse(query).revision;
      if(revision!==undefined&&(!revision||revision>row.revision))return missing();
      const after=page?.cursor??page?.afterSeq??0;
      requireApproval(after<=row.stateSeq&&after>=(page?.afterSeq??0),409,'sequence_gap');
      const events=await db.transaction(async tx=>{
        const data=await tx<EventRow[]>`SELECT seq,revision,external_id,action,occurred_at,source,opinion_ref
          FROM pa.oa_claim_events WHERE claim_id=${row.claimId} AND seq>${after} AND seq<=${row.stateSeq} ORDER BY seq`;
        requireApproval(policy.allowed(user));
        return data.map(item=>({
          seq:Number(item.seq),revision:Number(item.revision),instanceId:item.external_id,action:item.action,time:item.occurred_at,
          source:item.source,...(finance&&item.opinion_ref?{opinion:policy.opinion(item.opinion_ref,user)}:{})}));
      });
      requireApproval(events.length===row.stateSeq-after&&events.every((event,index)=>event.seq===after+index+1),409,'sequence_gap');
      if(page)return reply({events:events.slice(0,50),next:events.length>50?String(after+50):null});
      if(revision&&revision!==row.revision){
        const history=events.filter(item=>item.revision===revision);
        const last=history.at(-1);
        if(!last)return missing();
        return reply({claimId,revision,state:last.action,stateSeq:last.seq,history});
      }
      return reply({...row,history:events});
    }catch(error){
      if(error instanceof ApprovalError)return failure(error.status,error.code);
      if(error instanceof z.ZodError)return failure(422,'input_invalid');
      return failure(503,'unavailable');
    }
  };
}
