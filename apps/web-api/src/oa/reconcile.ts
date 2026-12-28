import {z} from 'zod';
import {isDeepStrictEqual} from 'node:util';
import {OperationKey,type Principal} from '@flowmate/contracts';
import {ApprovalError,originalClaim,requireApproval,sameExpense,type ApprovalDatabase,type Match} from '../../../../packages/core/src/oa/reconcile.ts';
import {recordClaimTransition} from '../../../../packages/core/src/oa/projection.ts';
import {failure} from '../dispatch.ts';

const requestBody=z.object({revision:z.number().int().positive().safe()}).strict();
const result=(body:unknown,status:number)=>Response.json(body,{status,headers:{'Cache-Control':'no-store'}});
export function createReconcileRoute(db:ApprovalDatabase,allowed:(actor:Principal,action:'read'|'resolve')=>boolean){
  const {instanceId,workspaceId,tenantId,connectionId}=db.scope;
  return async(request:Request,user:Principal)=>{
    const url=new URL(request.url);
    const path=/^\/api\/v2\/workspaces\/([^/]+)\/oa\/(claims|exceptions)\/([^/]+)\/(reconcile|resolve)$/.exec(url.pathname);
    if(!path||path[1]!==workspaceId||request.method!=='POST'||(path[2]==='claims')!==(path[4]==='reconcile'))
      return failure(404,'not_found');
    const resolve=path[4]==='resolve',action=resolve?'resolve':'read';
    try{
      requireApproval(allowed(user,action));
      const claimId=OperationKey.parse(decodeURIComponent(path[3]));
      const key=OperationKey.parse(request.headers.get('Idempotency-Key'));
      const data=await request.json().catch(()=>null);
      const input=resolve?requestBody.extend({evidenceId:OperationKey}).parse(data):requestBody.parse(data);
      const {revision}=input;
      requireApproval(!url.search&&request.headers.get('If-Match')==='"'+revision+'"',422,'input_invalid');
      return await db.transaction(async tx=>{
        const claim=await originalClaim(tx,connectionId,claimId,revision);
        requireApproval(user.orgId===claim.original.orgId&&allowed(user,action));
        requireApproval(user.roles.includes('finance')||!resolve&&claim.ownerId===user.userId);
        const intent={claimId,action,...input};
        const [previous]=await tx`SELECT operation_id,intent,receipt FROM pa.oa_operation WHERE actor_id=${user.userId} AND request_id=${key}`;
        if(previous){
          requireApproval(isDeepStrictEqual(previous.intent,intent),409,'intent_conflict');
          return resolve?result(previous.receipt,200):result({operationId:previous.operation_id,state:'QUEUED'},202);
        }
        const operationId=crypto.randomUUID();
        const keys=tx`${instanceId},${workspaceId},${tenantId}`;
        const command=tx`${keys},${operationId},${claimId},${revision},${key},${user.userId},${JSON.stringify(intent)}::text::jsonb`;
        if(!('evidenceId' in input)){
          const [queued]=await tx`SELECT operation_id FROM pa.oa_operation WHERE claim_id=${claimId} AND revision=${revision}
            AND effect LIKE 'verify:%' AND receipt IS NULL`;
          if(queued)return result({code:'already_queued',operationId:queued.operation_id},409);
          await tx`INSERT INTO pa.oa_operation VALUES(${command},${'verify:'+operationId},NULL)`;
          return result({operationId,state:'QUEUED'},202);
        }
        requireApproval(['HOLD','UNKNOWN'].includes(claim.phase),409,'invalid_phase');
        const [evidence]=await tx`SELECT receipt FROM pa.oa_operation WHERE operation_id=${input.evidenceId}
          AND claim_id=${claimId} AND revision=${revision} AND effect LIKE 'verify:%'`;
        const match=evidence?.receipt as Match|undefined;
        if(match?.state!=='MATCH'||!sameExpense(claim.original,match.detail))return result({state:'HOLD'},200);
        const [latest]=await tx`SELECT trace_id FROM pa.oa_audit WHERE source=${claimId} AND revision=${revision}
          AND reason='reconciled' ORDER BY audit_id DESC LIMIT 1`;
        requireApproval(latest?.trace_id===input.evidenceId,409,'stale_evidence');
        const votes=await tx`SELECT actor_id FROM pa.oa_operation WHERE claim_id=${claimId} AND revision=${revision}
          AND intent->>'action'='resolve' AND intent->>'evidenceId'=${input.evidenceId}`;
        requireApproval(!votes.some((vote:{actor_id:string})=>vote.actor_id===user.userId));
        const state=votes.length?'PENDING':'HOLD';
        if(votes.length){
          const item=match.detail;
          await tx`INSERT INTO pa.oa_instance(instance_id,workspace_id,tenant_id,claim_id,revision,connection_id,
            external_id,provider,org_id,app_id) VALUES(${keys},${claimId},${revision},${connectionId},
              ${item.instanceId},${item.provider},${item.orgId},${item.appId}) ON CONFLICT DO NOTHING`;
          const [bound]=await tx`SELECT external_id FROM pa.oa_instance WHERE claim_id=${claimId} AND revision=${revision}`;
          requireApproval(bound?.external_id===item.instanceId,409,'instance_conflict');
        }
        if(state!==claim.phase)await recordClaimTransition(tx,db.scope,claimId,revision,claim.seq+1,state,'reconciliation',
          state==='PENDING'?match.detail.instanceId:claim.original.instanceId,null);
        await tx`INSERT INTO pa.oa_operation VALUES(${command},${'resolve:'+operationId},${JSON.stringify({state})}::text::jsonb)`;
        requireApproval(allowed(user,action));
        return result({state},200);
      });
    }catch(error){
      if(error instanceof ApprovalError)return failure(error.status,error.code);
      if(error instanceof URIError||error instanceof z.ZodError)return failure(422,'input_invalid');
      return failure(503,'unavailable');
    }
  };
}
