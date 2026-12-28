import {isDeepStrictEqual} from 'node:util';
import type {TransactionSQL} from 'bun';
import type {Principal} from '@flowmate/contracts';
import type {DraftRequest} from '../../../contracts/src/oa-claim.ts';
import {readExpense} from './source.ts';
import {requireApproval,type ApprovalDatabase} from './reconcile.ts';

export type ClaimPolicy={
  allowed(user:Principal,action:'read'|'send'):boolean;
  now():number;
  validMs:number;
};

export async function currentClaimSource(tx:TransactionSQL,actor:Principal,workspaceId:string,connectionId:string,input:DraftRequest){
  const [binding]=await tx`SELECT a.app_id,a.template_id,a.template_revision,a.revision AS config_revision,
    i.department,i.platform_user,i.revision AS identity_revision
    FROM pa.oa_connection a JOIN pa.oa_identity i USING(instance_id,workspace_id,tenant_id,connection_id)
    WHERE a.connection_id=${connectionId} AND a.org_id=${actor.orgId} AND a.provider=${input.provider}
    AND i.user_id=${actor.userId} AND i.valid_until>clock_timestamp() FOR SHARE OF i`;
  requireApproval(binding?.template_id&&binding.template_revision&&binding.department&&binding.platform_user,412,'binding_changed');
  const [item]=await tx`SELECT i.facts->>'document_version' AS version,i.decision->'candidateRef' AS candidate
    FROM pa.items i JOIN pa.works w USING(instance_id,workspace_id,work_id)
    WHERE w.org_id=${actor.orgId} AND w.user_id=${actor.userId} AND i.work_id::text=${input.workId}
      AND i.item_id::text=${input.itemId} AND i.disposition='accepted' FOR SHARE OF i,w`;
  requireApproval(item?.candidate,422,'unverified');
  const {workId,itemId,dispositionRequestId}=input;
  const expense=await readExpense(tx,{...actor,workspaceId},{workId,itemId,dispositionRequestId,
    documentVersion:Number(String(item.version).replace(/^v/,''))});
  return {input,expense,candidate:item.candidate,documentVersion:item.version,connectionId,orgId:actor.orgId,
    appId:binding.app_id,applicant:binding.platform_user,department:binding.department,identityRevision:Number(binding.identity_revision),
    configRevision:Number(binding.config_revision),templateId:binding.template_id,templateRevision:Number(binding.template_revision),
    amountMinor:expense.amountMinor,currency:expense.currency};
}

export function expenseClaims(db:ApprovalDatabase,policy:ClaimPolicy){
  const {instanceId,workspaceId,tenantId,connectionId}=db.scope;
  function authorize(actor:Principal){
    requireApproval(actor.roles.includes('applicant')&&policy.allowed(actor,'read'));
  }
  async function issue(actor:Principal,key:string,command:{input:DraftRequest}|{claimId:string;revision:number;confirmation?:string}){
    authorize(actor);
    return db.transaction(async tx=>{
      const keys=tx`${instanceId},${workspaceId},${tenantId}`;
      const claimId='input' in command?crypto.randomUUID():command.claimId;
      const revision='input' in command?1:command.revision;
      const existing='input' in command?null:(await tx`SELECT c.owner_id,c.phase,c.revision,v.snapshot,v.confirmed_at
        FROM pa.oa_claim c JOIN pa.oa_version v USING(instance_id,workspace_id,tenant_id,claim_id,revision)
        WHERE c.claim_id=${claimId} AND v.connection_id=${connectionId} FOR UPDATE OF c,v`)[0];
      if(!('input' in command))requireApproval(existing?.owner_id===actor.userId&&existing.snapshot.orgId===actor.orgId,404,'not_found');
      const [prior]=await tx`SELECT intent,receipt FROM pa.oa_operation WHERE actor_id=${actor.userId} AND request_id=${key}`;
      authorize(actor);
      const intent={...command,connectionId,orgId:actor.orgId};
      if(prior){
        requireApproval(isDeepStrictEqual(prior.intent,intent),409,'intent_conflict');
        return prior.receipt;
      }
      const operationId=crypto.randomUUID();
      async function save(effect:string,receipt:object){
        authorize(actor);
        await tx`INSERT INTO pa.oa_operation VALUES(${keys},${operationId},${claimId},${revision},${key},${actor.userId},
          ${JSON.stringify(intent)}::text::jsonb,${effect},${JSON.stringify(receipt)}::text::jsonb)`;
        return receipt;
      }
      if('input' in command){
        const snapshot=await currentClaimSource(tx,actor,workspaceId,connectionId,command.input);
        const {expense,candidate,amountMinor}=snapshot;
        const [added]=await tx`INSERT INTO pa.oa_claim(instance_id,workspace_id,tenant_id,claim_id,expense_id,owner_id)
          VALUES(${keys},${claimId},${expense.expenseId},${actor.userId}) ON CONFLICT DO NOTHING RETURNING claim_id`;
        if(!added){
          const [repeat]=await tx`SELECT intent,receipt FROM pa.oa_operation WHERE actor_id=${actor.userId} AND request_id=${key}`;
          requireApproval(repeat&&isDeepStrictEqual(repeat.intent,intent),409,'expense_occupied');
          return repeat.receipt;
        }
        const sessionId=crypto.randomUUID();
        await tx`INSERT INTO pa.oa_claim_item VALUES(${keys},${claimId},${expense.expenseId},${expense.workId},${expense.itemId},
          ${expense.invoiceId},${snapshot.documentVersion},${candidate.id},${candidate.sequence},${expense.dispositionRequestId},${amountMinor},'CNY')`;
        await tx`INSERT INTO pa.oa_session_bindings VALUES(${keys},${claimId},${sessionId},false)`;
        await tx`INSERT INTO pa.oa_version(instance_id,workspace_id,tenant_id,claim_id,revision,connection_id,snapshot,template_revision,external_ref)
          VALUES(${keys},${claimId},1,${connectionId},${JSON.stringify({...snapshot,uuid:crypto.randomUUID()})}::text::jsonb,
          ${snapshot.templateRevision},${claimId+'-v1'})`;
        return save('draft',{claimId,sessionId,revision,amountMinor});
      }
      requireApproval(Number(existing.revision)===revision,412,'stale_revision');
      requireApproval(existing.phase==='DRAFT'&&!existing.confirmed_at,409,'already_confirmed');
      const {uuid, ...bound}=existing.snapshot;
      requireApproval(typeof uuid==='string'&&uuid.length>0,412,'missing_submission_identity');
      const current=await currentClaimSource(tx,actor,workspaceId,connectionId,bound.input);
      requireApproval(isDeepStrictEqual(bound,current),412,'source_changed');
      if(!command.confirmation){
        requireApproval(Number.isSafeInteger(policy.validMs)&&policy.validMs>0,422,'invalid_lifetime');
        const confirmation=crypto.randomUUID();
        return save('preview:'+confirmation,{confirmation,expiresAt:new Date(policy.now()+policy.validMs).toISOString(),amountMinor:current.amountMinor});
      }
      requireApproval(policy.allowed(actor,'send'));
      const [preview]=await tx`SELECT receipt FROM pa.oa_operation WHERE claim_id=${claimId} AND actor_id=${actor.userId}
        AND revision=${revision} AND effect=${'preview:'+command.confirmation}`;
      requireApproval(preview&&Date.parse(preview.receipt.expiresAt)>policy.now(),412,'confirmation_expired');
      await tx`UPDATE pa.oa_version SET confirmed_at=clock_timestamp(),confirmed_by=${actor.userId}
        WHERE claim_id=${claimId} AND revision=${revision}`;
      await tx`UPDATE pa.oa_claim SET phase='QUEUED' WHERE claim_id=${claimId}`;
      const receipt=await save('submit',{operationId,state:'QUEUED'});
      await tx`INSERT INTO pa.oa_outbox(instance_id,workspace_id,tenant_id,operation_id) VALUES(${keys},${operationId})`;
      requireApproval(policy.allowed(actor,'send')&&policy.allowed(actor,'read'));
      requireApproval(Date.parse(preview.receipt.expiresAt)>policy.now(),412,'confirmation_expired');
      return receipt;
    });
  }
  // Show only owned, accepted items on the active connection. Creation rechecks the full expense in its own transaction.
  async function sources(actor:Principal,cursor?:string){
    authorize(actor);
    return db.transaction(async tx=>{
      const rows=await tx`SELECT w.work_id::text AS "workId",i.item_id::text AS "itemId",
          f.document_id::text AS "invoiceId",o.request_id AS "dispositionRequestId",a.provider
        FROM pa.works w JOIN pa.items i USING(instance_id,workspace_id,work_id)
        JOIN pa.source_files f USING(instance_id,workspace_id,work_id)
        JOIN pa.operations o USING(instance_id,workspace_id,work_id)
        JOIN pa.oa_connection a ON a.instance_id=w.instance_id AND a.workspace_id=w.workspace_id
        JOIN pa.oa_identity m ON m.instance_id=a.instance_id AND m.workspace_id=a.workspace_id
          AND m.tenant_id=a.tenant_id AND m.connection_id=a.connection_id
        WHERE w.instance_id=${instanceId} AND w.workspace_id=${workspaceId} AND w.org_id=${actor.orgId}
          AND w.user_id=${actor.userId} AND w.status<>'cancelled' AND i.disposition='accepted'
          AND a.tenant_id=${tenantId} AND a.connection_id=${connectionId} AND a.org_id=w.org_id AND a.enabled
          AND a.template_id IS NOT NULL AND m.user_id=w.user_id AND m.valid_until>clock_timestamp()
          AND m.department IS NOT NULL AND m.platform_user IS NOT NULL
          AND f.document_id::text=i.facts->>'document_id' AND f.version=i.facts->>'document_version'
          AND f.facts->>'expenseId' IS NOT NULL AND o.request->>'requestId'=o.request_id
          AND o.request->>'itemId'=i.item_id::text AND o.request->>'workId'=w.work_id::text
          AND o.request->'decision'=i.decision AND o.receipt->>'receipt' IS NOT NULL
          AND NOT EXISTS(SELECT 1 FROM pa.oa_claim c WHERE c.expense_id=f.facts->>'expenseId')
          AND (w.work_id::text || ':' || o.request_id)>${cursor??''}
        ORDER BY w.work_id::text || ':' || o.request_id LIMIT 51`;
      authorize(actor);
      const items=rows.slice(0,50);
      const last=items.at(-1);
      return {items,next:rows.length>50&&last?last.workId+':'+last.dispositionRequestId:null};
    });
  }
  return {
    sources,
    create:(actor:Principal,key:string,input:DraftRequest)=>issue(actor,key,{input}),
    preview:(actor:Principal,key:string,claimId:string,revision:number)=>issue(actor,key,{claimId,revision}),
    confirmDraft:(actor:Principal,key:string,claimId:string,revision:number,confirmation:string)=>
      issue(actor,key,{claimId,revision,confirmation}),
  };
}
