import {isDeepStrictEqual} from 'node:util';
import type {TransactionSQL} from 'bun';
import {currentClaimSource} from './claims.ts';
import {requireApproval,type ApprovalDatabase} from './reconcile.ts';

type Policy={worker:string;leaseMs:number;allowed(actorId:string,provider:string,amountMinor:number):boolean};
type Snapshot=Awaited<ReturnType<typeof currentClaimSource>>&{uuid:string};
export type DispatchReceipt={state:'pending';instanceId:string}|{state:'unknown'};
export type Submission={operationId:string;claimId:string;revision:number;epoch:number;fence:number;ownerId:string;
  reference:string;snapshot:Snapshot};

export function createOutbox(db:ApprovalDatabase,policy:Policy){
  const {connectionId,epoch,tenantId,instanceId,workspaceId}=db.scope;
  const {worker,leaseMs,allowed}=policy;
  requireApproval(worker&&Number.isSafeInteger(leaseMs)&&leaseMs>0,422,'invalid_worker');
  async function current(tx:TransactionSQL,operationId:string){
    const [row]=await tx<{state:string;owner_id:string|null;fence:number|string;expired:boolean|null;actor_id:string;
      claim_id:string;revision:number|string;phase:string;snapshot:Snapshot;external_ref:string}[]>`SELECT b.state,b.owner_id,b.fence,b.lease_until<=clock_timestamp() AS expired,
      o.actor_id,o.claim_id,o.revision,c.phase,v.snapshot,v.external_ref
      FROM pa.oa_outbox b JOIN pa.oa_operation o USING(instance_id,workspace_id,tenant_id,operation_id)
      JOIN pa.oa_claim c USING(instance_id,workspace_id,tenant_id,claim_id,revision)
      JOIN pa.oa_version v USING(instance_id,workspace_id,tenant_id,claim_id,revision)
      WHERE b.operation_id=${operationId} AND o.effect='submit' AND v.connection_id=${connectionId}
        AND v.confirmed_by=o.actor_id AND v.confirmed_at IS NOT NULL AND c.owner_id=o.actor_id FOR UPDATE OF c,b`;
    return row;
  }
  async function markUnknown(tx:TransactionSQL,id:string,claimId:string){
    await tx`UPDATE pa.oa_outbox SET state='UNKNOWN',lease_until=NULL WHERE operation_id=${id}`;
    await tx`UPDATE pa.oa_claim SET phase='UNKNOWN' WHERE claim_id=${claimId} AND phase='SENDING'`;
  }
  async function claimSubmission(operationId:string,expectedEpoch:number):Promise<Submission|null>{
    requireApproval(epoch===expectedEpoch,412,'old_epoch');
    return db.transaction(async tx=>{
      const row=await current(tx,operationId);
      if(!row)return null;
      if(row.state==='SENDING'&&row.expired)await markUnknown(tx,operationId,row.claim_id);
      if(row.phase!=='QUEUED'||row.state!=='QUEUED')return null;
      const snapshot:Snapshot=row.snapshot;
      requireApproval(allowed(row.actor_id,snapshot.input.provider,snapshot.amountMinor));
      const [claimed]=await tx`UPDATE pa.oa_outbox SET state='SENDING',owner_id=${worker},fence=fence+1,
        lease_until=clock_timestamp()+${leaseMs}::bigint*interval '1 millisecond'
        WHERE operation_id=${operationId} AND state='QUEUED' RETURNING fence`;
      if(!claimed)return null;
      await tx`UPDATE pa.oa_claim SET phase='SENDING' WHERE claim_id=${row.claim_id}`;
      return {operationId,claimId:row.claim_id,ownerId:row.actor_id,revision:Number(row.revision),reference:row.external_ref,
        epoch,fence:Number(claimed.fence),snapshot};
    });
  }
  function owns(row:Awaited<ReturnType<typeof current>>,claim:Submission){
    return row?.state==='SENDING'&&row.phase==='SENDING'&&row.owner_id===worker&&row.claim_id===claim.claimId&&
      claim.epoch===epoch&&Number(row.fence)===claim.fence&&Number(row.revision)===claim.revision&&row.actor_id===claim.ownerId&&
      row.external_ref===claim.reference&&isDeepStrictEqual(row.snapshot,claim.snapshot);
  }
  async function permit(claim:Submission){
    return db.transaction(async tx=>{
      const row=await current(tx,claim.operationId);
      if(!owns(row,claim)||row.expired!==false)return false;
      const {uuid,...snapshot}=claim.snapshot;
      const source=await currentClaimSource(tx,{userId:claim.ownerId,orgId:snapshot.orgId,roles:['applicant']},
        workspaceId,connectionId,snapshot.input);
      const [window]=await tx`SELECT lease_until>clock_timestamp() AS valid FROM pa.oa_outbox WHERE operation_id=${claim.operationId}`;
      return !!window.valid&&!!uuid&&isDeepStrictEqual(source,snapshot)&&allowed(claim.ownerId,snapshot.input.provider,snapshot.amountMinor);
    });
  }
  async function finish(claim:Submission,receipt:DispatchReceipt){
    return db.transaction(async tx=>{
      const row=await current(tx,claim.operationId);
      if(!owns(row,claim))return false;
      if(row.expired!==false){await markUnknown(tx,claim.operationId,claim.claimId);return false;}
      if(receipt.state!=='pending'||!receipt.instanceId?.trim()){
        await markUnknown(tx,claim.operationId,claim.claimId);return true;
      }
      const {orgId,appId,input}=claim.snapshot;
      const [bound]=await tx`INSERT INTO pa.oa_instance(instance_id,workspace_id,tenant_id,claim_id,revision,connection_id,
        external_id,provider,org_id,app_id) VALUES(${instanceId},${workspaceId},${tenantId},${claim.claimId},${claim.revision},
        ${connectionId},${receipt.instanceId},${input.provider},${orgId},${appId}) ON CONFLICT DO NOTHING RETURNING external_id`;
      if(!bound){await markUnknown(tx,claim.operationId,claim.claimId);return false;}
      await tx`UPDATE pa.oa_outbox SET state='PENDING',lease_until=NULL WHERE operation_id=${claim.operationId}`;
      await tx`UPDATE pa.oa_claim SET phase='PENDING' WHERE claim_id=${claim.claimId}`;
      return true;
    });
  }
  return {claimSubmission,permit,finish};
}
