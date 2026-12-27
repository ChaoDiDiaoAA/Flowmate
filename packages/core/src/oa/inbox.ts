import {OperationKey} from '@flowmate/contracts';
import type {TransactionSQL} from 'bun';
import {requireApproval,type ApprovalDatabase,type Match} from './reconcile.ts';

export type EventSource={tenantId:string;orgId:string;appId:string;provider:'feishu'|'dingtalk';connectionId:string;epoch:number};
export type PendingRead={claimId:string;revision:number;instanceId:string;eventIds:string[]};

export function approvalInbox(db:ApprovalDatabase,source:EventSource,authorized:()=>boolean){
  const {instanceId,workspaceId,tenantId,connectionId,epoch}=db.scope;
  function verify(){
    requireApproval(source.connectionId===connectionId&&source.epoch===epoch&&source.tenantId===tenantId&&authorized());
  }
  async function current(tx:TransactionSQL,externalId:string){
    const [row]=await tx`SELECT c.claim_id,c.revision FROM pa.oa_claim c JOIN pa.oa_instance i
      USING(instance_id,workspace_id,tenant_id,claim_id,revision)
      WHERE i.connection_id=${connectionId} AND i.external_id=${externalId} AND i.org_id=${source.orgId}
      AND i.app_id=${source.appId} AND i.provider=${source.provider} FOR UPDATE OF c`;
    return row?{claimId:String(row.claim_id),revision:Number(row.revision)}:null;
  }
  async function acceptEvent(connection:EventSource,eventId:string,externalId:string){
    verify();
    if(connection.tenantId!==tenantId||connection.connectionId!==connectionId||connection.epoch!==epoch||
      connection.provider!==source.provider||connection.orgId!==source.orgId||connection.appId!==source.appId||
      !OperationKey.safeParse(eventId).success||!OperationKey.safeParse(externalId).success)return null;
    return db.transaction(async tx=>{
      const claim=await current(tx,externalId);
      if(!claim)return null;
      const [saved]=await tx`INSERT INTO pa.oa_inbox(instance_id,workspace_id,tenant_id,connection_id,event_key,external_id,payload)
        VALUES(${instanceId},${workspaceId},${tenantId},${connectionId},${eventId},${externalId},${JSON.stringify(claim)}::text::jsonb)
        ON CONFLICT DO NOTHING RETURNING event_key`;
      if(!saved){
        const [prior]=await tx`SELECT external_id,payload FROM pa.oa_inbox WHERE connection_id=${connectionId} AND event_key=${eventId}`;
        requireApproval(prior.external_id===externalId&&prior.payload.claimId===claim.claimId&&prior.payload.revision===claim.revision,409,'event_conflict');
      }
      verify();
      return {...claim,instanceId:externalId,inserted:!!saved};
    });
  }
  async function pending(externalId:string):Promise<PendingRead|null>{
    verify();
    return db.transaction(async tx=>{
      const claim=await current(tx,externalId);
      if(!claim)return null;
      const rows=await tx<{event_key:string}[]>`SELECT event_key FROM pa.oa_inbox WHERE connection_id=${connectionId}
        AND external_id=${externalId} AND processed_at IS NULL AND payload->>'claimId'=${claim.claimId}
        AND payload->>'revision'=${String(claim.revision)} ORDER BY received_at,event_key LIMIT 200`;
      return rows.length?{...claim,instanceId:externalId,eventIds:rows.map(row=>row.event_key)}:null;
    });
  }
  async function complete(batch:PendingRead,match:Match,project:(match:Match,tx:TransactionSQL,batch:PendingRead)=>Promise<void>){
    verify();
    return db.transaction(async tx=>{
      const claim=await current(tx,batch.instanceId);
      requireApproval(claim?.claimId===batch.claimId&&claim.revision===batch.revision,412,'stale_revision');
      if(match.state==='MATCH')requireApproval(match.detail.instanceId===batch.instanceId&&match.detail.revision===batch.revision,409,'wrong_instance');
      const marked=await tx`UPDATE pa.oa_inbox SET processed_at=clock_timestamp() WHERE connection_id=${connectionId}
        AND external_id=${batch.instanceId} AND event_key IN ${tx(batch.eventIds)} AND processed_at IS NULL RETURNING event_key`;
      if(!marked.length)return 0;
      await project(match,tx,batch);
      verify();
      return marked.length;
    });
  }
  return {acceptEvent,pending,complete};
}
