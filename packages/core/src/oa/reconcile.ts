import type {SQL,TransactionSQL} from 'bun';
import type {ApprovalScope} from './grants.ts';

export class ApprovalError extends Error {
  constructor(readonly status:number,readonly code:string){super(code);}
}
export function requireApproval(condition:unknown,status=403,code='forbidden'):asserts condition{
  if(!condition)throw new ApprovalError(status,code);
}

// Use the same application role and tenant settings as the connector. No external I/O inside a transaction.
export function approvalDatabase(sql:SQL,original:ApprovalScope){
  const scope=Object.freeze({...original});
  return {scope,async transaction<T>(work:(tx:TransactionSQL)=>Promise<T>):Promise<T>{
    return sql.begin(async tx=>{
      const [role]=await tx`SELECT current_user=current_database()||'_app' AND NOT rolsuper AND NOT rolbypassrls
        AND c.relrowsecurity AND NOT pg_has_role(c.relowner,'MEMBER') AS safe FROM pg_roles,pg_class c
        WHERE rolname=current_user AND c.oid='pa.oa_connection'::regclass`;
      requireApproval(role.safe);
      await tx`SELECT set_config('pa.instance',${scope.instanceId},true),set_config('pa.workspace',${scope.workspaceId},true),
        set_config('pa.tenant',${scope.tenantId},true)`;
      const [connection]=await tx`SELECT 1 FROM pa.oa_connection WHERE connection_id=${scope.connectionId}
        AND enabled AND epoch=${scope.epoch} FOR SHARE`;
      requireApproval(connection,503,'connection_unavailable');
      return work(tx);
    });
  }};
}
export type ApprovalDatabase=ReturnType<typeof approvalDatabase>;
export type Original={
  claimId:string;revision:number;provider:string;orgId:string;appId:string;templateId:string;applicant:string;
  reference:string;amountMinor:number;currency:string;instanceId:string|null;uuid?:string;
};
export type Detail=Omit<Original,'claimId'|'instanceId'> & {instanceId:string;status:string;result?:string};
export type Match={state:'MATCH';detail:Detail}|{state:'HOLD';reason:'absent'|'ambiguous'|'mismatch'|'offline_gap'};

export async function originalClaim(tx:TransactionSQL,connection:string,claimId:string,revision:number) {
  const [row]=await tx`SELECT c.owner_id,c.phase,c.revision,c.state_seq,v.snapshot,v.external_ref,
    a.app_id,a.provider,a.org_id,i.external_id FROM pa.oa_claim c
    JOIN pa.oa_version v USING(instance_id,workspace_id,tenant_id,claim_id,revision)
    LEFT JOIN pa.oa_instance i USING(instance_id,workspace_id,tenant_id,claim_id,revision,connection_id)
    JOIN pa.oa_connection a USING(instance_id,workspace_id,tenant_id,connection_id)
    WHERE c.claim_id=${claimId} AND v.connection_id=${connection} FOR UPDATE OF c`;
  requireApproval(row,404,'not_found');
  requireApproval(Number(row.revision)===revision,412,'stale_revision');
  const {applicant,amountMinor,currency,templateId,uuid}=row.snapshot;
  requireApproval(applicant&&templateId&&row.external_ref&&currency==='CNY'&&Number.isSafeInteger(amountMinor)&&amountMinor>0,
    409,'incomplete_snapshot');
  const original:Original={claimId,revision,provider:row.provider,orgId:row.org_id,appId:row.app_id,templateId,
    applicant,amountMinor,currency,uuid,reference:row.external_ref,instanceId:row.external_id??null};
  return {original,phase:row.phase as string,seq:Number(row.state_seq),ownerId:row.owner_id as string};
}

export function sameExpense(original:Original,detail:Detail){
  // DingTalk does not echo a submission UUID. Only a previously bound instance can replace that check.
  const boundDingTalk=original.provider==='dingtalk'&&original.instanceId===detail.instanceId&&detail.uuid===undefined;
  return !!detail.instanceId&&(!original.instanceId||original.instanceId===detail.instanceId)&&
    (!original.uuid||original.uuid===detail.uuid||boundDingTalk)&&original.revision===detail.revision&&original.reference===detail.reference&&
    original.currency===detail.currency&&original.amountMinor===detail.amountMinor&&original.templateId===detail.templateId&&
    original.applicant===detail.applicant&&original.orgId===detail.orgId&&original.provider===detail.provider&&original.appId===detail.appId;
}
