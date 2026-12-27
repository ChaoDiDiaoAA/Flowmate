import type {ApprovalScope,openApprovalStore} from '../../../packages/core/src/oa/grants.ts';

type Outstanding={operationId:string;claimId:string;revision:number;state:string;externalId:string|null;expiredIdentity:boolean};

// Confirmation time is the cutoff. A lease does not establish whether a platform accepted a request.
export async function verifyStop(store:Awaited<ReturnType<typeof openApprovalStore>>,scope:ApprovalScope,
  tenant:string,connection:string,cutoff:Date){
  if(!tenant||!connection||tenant!==scope.tenantId||connection!==scope.connectionId||
    !Number.isFinite(cutoff.getTime()))throw Error('invalid_scope');
  if((await store.status()).send)throw Error('send_enabled');
  const rows=await store.transaction('read',async tx=>tx<Outstanding[]>`
    SELECT b.operation_id AS "operationId",o.claim_id AS "claimId",o.revision::int AS revision,c.phase AS state,
      i.external_id AS "externalId",COALESCE(m.valid_until<=clock_timestamp(),true) AS "expiredIdentity"
    FROM pa.oa_outbox b
    JOIN pa.oa_operation o USING(instance_id,workspace_id,tenant_id,operation_id)
    JOIN pa.oa_version v USING(instance_id,workspace_id,tenant_id,claim_id,revision)
    JOIN pa.oa_claim c USING(instance_id,workspace_id,tenant_id,claim_id,revision)
    LEFT JOIN pa.oa_instance i USING(instance_id,workspace_id,tenant_id,claim_id,revision,connection_id)
    LEFT JOIN pa.oa_identity m ON (m.instance_id,m.workspace_id,m.tenant_id,m.connection_id,m.user_id)=
      (v.instance_id,v.workspace_id,v.tenant_id,v.connection_id,o.actor_id)
    WHERE v.tenant_id=${tenant} AND v.connection_id=${connection} AND o.effect='submit'
      AND (v.confirmed_at<=${cutoff} OR v.confirmed_at IS NULL)
      AND c.phase IN ('QUEUED','SENDING','UNKNOWN','HOLD','PENDING')
    ORDER BY b.operation_id`);
  const status=await store.status();
  if(status.send||!status.read)throw Error('permissions_changed');
  return [...rows];
}
