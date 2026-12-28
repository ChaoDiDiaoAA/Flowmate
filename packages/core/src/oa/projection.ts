import type {TransactionSQL} from 'bun';
import type {Principal} from '@flowmate/contracts';
import type {ApprovalScope} from './grants.ts';
import type {ApprovalState,RevisionRequest} from '../../../contracts/src/oa-state.ts';
import {originalClaim,sameExpense,requireApproval,type Detail} from './reconcile.ts';
import {currentClaimSource} from './claims.ts';
import {isDeepStrictEqual} from 'node:util';

export function platformDecision(detail:Pick<Detail,'provider'|'status'|'result'>):ApprovalState{
  const {provider,status,result}=detail;
  if(provider==='feishu'){
    if(status==='PENDING'||status==='APPROVED'||status==='REJECTED'||status==='CANCELED')return status;
  }else if(provider==='dingtalk'){
    if(status==='RUNNING')return 'PENDING';
    if(status==='COMPLETED'&&result==='agree')return 'APPROVED';
    if(status==='COMPLETED'&&result==='refuse')return 'REJECTED';
    if(status==='TERMINATED')return 'CANCELED';
  }
  return 'HOLD';
}

export async function recordClaimTransition(tx:TransactionSQL,scope:ApprovalScope,claimId:string,revision:number,seq:number,
  state:ApprovalState,source:string,externalId:string|null,opinionRef:string|null){
  const {instanceId,workspaceId,tenantId}=scope;
  const [link]=await tx`SELECT item.work_id,item.item_id,s.session_id FROM pa.oa_claim_item item JOIN pa.oa_session_bindings s
    USING(instance_id,workspace_id,tenant_id,claim_id) WHERE item.claim_id=${claimId}`;
  requireApproval(link,409,'missing_source');
  const keys=tx`${instanceId},${workspaceId},${tenantId},${claimId}`;
  await tx`INSERT INTO pa.oa_claim_events(instance_id,workspace_id,tenant_id,claim_id,seq,revision,external_id,
    action,occurred_at,source,opinion_ref) VALUES(${keys},${seq},${revision},${externalId},${state},clock_timestamp(),${source},${opinionRef})`;
  await tx`UPDATE pa.oa_claim SET state_seq=${seq},phase=${state},revision=${revision} WHERE claim_id=${claimId}`;
  const consumers=['claim','notice','session:'+link.session_id,'work:'+link.work_id,'item:'+link.work_id+':'+link.item_id];
  await tx`INSERT INTO pa.oa_projection(instance_id,workspace_id,tenant_id,claim_id,seq,consumer)
    SELECT ${keys},${seq},consumer FROM jsonb_array_elements_text(${JSON.stringify(consumers)}::text::jsonb) AS changes(consumer)`;
  const [work]=await tx`UPDATE pa.works SET revision=revision+1 WHERE work_id=${link.work_id} RETURNING revision`;
  const requestId='oa:'+claimId+':'+seq;
  const receipt={claimId,revision,stateSeq:seq,state,itemId:String(link.item_id),sessionId:link.session_id};
  await tx`INSERT INTO pa.operations VALUES(${instanceId},${workspaceId},${link.work_id},${requestId},
    '{"kind":"oa-projection"}',${JSON.stringify(receipt)}::text::jsonb)`;
  await tx`INSERT INTO pa.events(instance_id,workspace_id,work_id,request_id,revision)
    VALUES(${instanceId},${workspaceId},${link.work_id},${requestId},${work.revision})`;
  return receipt;
}

// Call only with a fresh provider detail. The event body is never a decision.
export async function projectDecision(tx:TransactionSQL,scope:ApprovalScope,claimId:string,detail:Detail,expectedSeq:number,
  authorized:()=>boolean,opinionRef:string|null=null){
  requireApproval(authorized());
  const {original,seq,phase}=await originalClaim(tx,scope.connectionId,claimId,detail.revision);
  requireApproval(original.instanceId&&sameExpense(original,detail),409,'wrong_instance');
  requireApproval(seq===expectedSeq,409,'sequence_changed');
  const decision=platformDecision(detail);
  if(phase===decision){
    await tx`UPDATE pa.oa_instance SET observed_at=clock_timestamp(),raw_status=${detail.status},raw_result=${detail.result??null}
      WHERE claim_id=${claimId} AND revision=${detail.revision} AND external_id=${detail.instanceId}`;
    requireApproval(authorized());
    return {state:decision,stateSeq:seq};
  }
  const reversal=phase==='APPROVED'&&['CANCELED','DELETED','REVERTED','TERMINATED'].includes(detail.status);
  requireApproval(phase==='PENDING'||reversal,409,'terminal_state');
  const state=reversal?'HOLD':decision;
  await tx`UPDATE pa.oa_instance SET raw_status=${detail.status},raw_result=${detail.result??null},observed_at=clock_timestamp()
    WHERE claim_id=${claimId} AND revision=${detail.revision} AND external_id=${detail.instanceId}`;
  if(reversal)await tx`INSERT INTO pa.oa_audit(instance_id,workspace_id,tenant_id,actor_id,role_name,source,
      trace_id,revision,reason,previous_state,next_state) VALUES(${scope.instanceId},${scope.workspaceId},${scope.tenantId},
      'connector','system',${claimId},${crypto.randomUUID()},${detail.revision},'reversal_review',${phase},'HOLD')`;
  const result=await recordClaimTransition(tx,scope,claimId,detail.revision,seq+1,state,'verified',detail.instanceId,opinionRef);
  requireApproval(authorized());
  return result;
}

export async function reviseClaim(tx:TransactionSQL,scope:ApprovalScope,actor:Principal,id:string,key:string,input:RevisionRequest){
  const {instanceId,workspaceId,tenantId,connectionId}=scope;
  requireApproval(actor.roles.includes('applicant'));
  const [row]=await tx`SELECT c.owner_id,c.phase,c.revision,c.state_seq,v.snapshot FROM pa.oa_claim c
    JOIN pa.oa_version v USING(instance_id,workspace_id,tenant_id,claim_id,revision)
    WHERE c.claim_id=${id} AND v.connection_id=${connectionId} FOR UPDATE OF c`;
  requireApproval(row&&row.owner_id===actor.userId&&row.snapshot.orgId===actor.orgId,404,'not_found');
  const [previous]=await tx`SELECT intent,receipt FROM pa.oa_operation WHERE actor_id=${actor.userId} AND request_id=${key}`;
  const intent={claimId:id,...input};
  if(previous){
    requireApproval(isDeepStrictEqual(previous.intent,intent),409,'intent_conflict');
    return previous.receipt;
  }
  const rev=Number(row.revision),seq=Number(row.state_seq);
  requireApproval(input.expectedRevision===rev&&input.expectedSeq===seq,412,'stale_revision');
  const [event]=await tx`SELECT action FROM pa.oa_claim_events WHERE claim_id=${id} AND revision=${rev} AND seq=${seq} AND source='verified'`;
  requireApproval(event?.action===row.phase&&['REJECTED','CANCELED'].includes(row.phase),409,'not_revisable');
  const current=await currentClaimSource(tx,actor,workspaceId,connectionId,{...row.snapshot.input,purpose:input.reason});
  requireApproval(current.expense.expenseId===row.snapshot.expense.expenseId,409,'expense_changed');
  const keys=tx`${instanceId},${workspaceId},${tenantId}`;
  const revision=rev+1;
  await tx`INSERT INTO pa.oa_version(instance_id,workspace_id,tenant_id,claim_id,revision,connection_id,snapshot,template_revision,external_ref)
    VALUES(${keys},${id},${revision},${connectionId},${JSON.stringify({...current,uuid:crypto.randomUUID()})}::text::jsonb,
      ${current.templateRevision},${id+'-v'+revision})`;
  const receipt=await recordClaimTransition(tx,scope,id,revision,seq+1,'DRAFT','revision',null,null);
  await tx`INSERT INTO pa.oa_operation VALUES(${keys},${crypto.randomUUID()},${id},${revision},${key},
    ${actor.userId},${JSON.stringify(intent)}::text::jsonb,'revise',${JSON.stringify(receipt)}::text::jsonb)`;
  return receipt;
}
