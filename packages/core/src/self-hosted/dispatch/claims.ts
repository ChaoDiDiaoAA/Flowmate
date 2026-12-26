import type {SQL,TransactionSQL} from 'bun';
import {z} from 'zod';
import type {DurableSubmissionQuery,DurableSubmissionView,Result} from '@flowmate/contracts';
import type {LocalController,Selection} from '../../../../contracts/src/pa-control.ts';

const id=z.number().int().positive().safe();
const rev=z.number().int().nonnegative().safe();
const selection=z.object({workId:id,revision:rev,attemptId:id}).strict();
const query=z.object({workId:id,attemptId:id,itemId:id,sessionId:id,participant:z.literal('reviewer').optional(),
  requestId:z.string().min(1).max(128)}).strict();
const phase=z.object({instanceId:z.string().uuid(),workspaceId:z.string().uuid(),dispatchId:id,selection,
  query,validUntil:z.string().datetime({offset:true})}).strict();
const claimInput=z.object({dispatchId:id,epoch:rev,claimVersion:rev,selection}).strict();
type Claim=z.infer<typeof claimInput>;
type Lease=Claim & {owner:string;query:z.infer<typeof query>};
type Native=()=>Promise<Result<DurableSubmissionView|null>>;
type Outcome='stale'|'uncertain'|'linked';
type Options={
  db:{transaction<T>(fn:(tx:TransactionSQL,state:{epoch:number;unclean:boolean})=>Promise<T>):Promise<T>};
  worker:string;owner:string;caller:LocalController;orgId:string;
  permit(epoch:number,worker:string,item:Selection,send:()=>void):Promise<boolean>;
  /** Check budget, available slots and unresolved effects using this transaction, without RPC. */
  eligible(tx:TransactionSQL,query:DurableSubmissionQuery):Promise<boolean>;
};

export async function migrateDispatch(sql:SQL,database:string){
  if(!/^flowmate_pa(?:_test_[a-f0-9]{12})?$/.test(database))throw Error('invalid_database');
  await sql.begin(async tx=>{
    const [role]=await tx`SELECT current_database() AS db,current_user AS login`;
    if(role.db!==database||role.login!==database+'_migrator')throw Error('migration_role_required');
    await tx.unsafe('SET LOCAL ROLE '+database+'_owner');
    await tx`CREATE TABLE pa.dispatches(
      instance_id uuid NOT NULL,workspace_id uuid NOT NULL,dispatch_id bigint NOT NULL,
      work_id bigint NOT NULL,item_id bigint NOT NULL,attempt_id bigint NOT NULL,revision bigint NOT NULL,
      request_id text NOT NULL,query jsonb NOT NULL,valid_until timestamptz NOT NULL,
      state text NOT NULL DEFAULT 'ready' CHECK(state IN ('ready','claimed','sending','linked')),
      owner text,epoch bigint,claim_version bigint NOT NULL DEFAULT 0,lease_until timestamptz,
      native_conversation_id bigint,native_submission_id bigint,
      PRIMARY KEY(instance_id,workspace_id,dispatch_id),
      UNIQUE(instance_id,workspace_id,work_id,request_id),
      FOREIGN KEY(instance_id,workspace_id,work_id,item_id) REFERENCES pa.items,
      FOREIGN KEY(instance_id,workspace_id,work_id,attempt_id) REFERENCES pa.attempts,
      CHECK((state='linked')=(native_submission_id IS NOT NULL AND native_conversation_id IS NOT NULL)))`;
    await tx`ALTER TABLE pa.dispatches ENABLE ROW LEVEL SECURITY`;
    await tx.unsafe(`CREATE POLICY dispatch_scope ON pa.dispatches TO ${database}_app
      USING(instance_id=current_setting('pa.instance',true)::uuid AND workspace_id=current_setting('pa.workspace',true)::uuid)`);
    await tx.unsafe(`GRANT SELECT,INSERT,UPDATE(state,owner,epoch,claim_version,lease_until,native_conversation_id,
      native_submission_id) ON pa.dispatches TO ${database}_app`);
  });
}

/** Enqueue in the caller's business transaction. Only the immutable native address crosses this boundary. */
export async function enqueuePhase(tx:TransactionSQL,raw:z.input<typeof phase>){
  const p=phase.parse(raw),q=p.query;
  if(q.workId!==p.selection.workId||q.attemptId!==p.selection.attemptId)throw Error('phase_identity_mismatch');
  await tx`INSERT INTO pa.dispatches(instance_id,workspace_id,dispatch_id,work_id,item_id,attempt_id,revision,
    request_id,query,valid_until) VALUES(${p.instanceId},${p.workspaceId},${p.dispatchId},${q.workId},${q.itemId},
    ${q.attemptId},${p.selection.revision},${q.requestId},${JSON.stringify(q)}::text::jsonb,${p.validUntil})`;
}

function samePhase(q:DurableSubmissionQuery,r:DurableSubmissionQuery){
  return q.workId===r.workId && q.sessionId===r.sessionId && q.itemId===r.itemId && q.attemptId===r.attemptId &&
    q.participant===r.participant && q.requestId===r.requestId;
}

export function createDispatch({db,worker,caller,orgId,owner,permit,eligible}:Options){
  const {instanceId,workspaceId,userId}=caller;
  if(!owner.trim()||!worker.trim())throw Error('missing_dispatch_owner');
  // controlStorage locks the original workspace control row first. Never wait on Pi inside this transaction.
  async function locked<T>(c:Claim,apply:(tx:TransactionSQL,q:Lease['query'],state:string)=>Promise<T>){
    return db.transaction(async(tx,control)=>{
      if(!control.unclean||control.epoch!==c.epoch)return null;
      const s=c.selection;
      const [work]=await tx`SELECT work_id FROM pa.works WHERE instance_id=${instanceId} AND workspace_id=${workspaceId}
        AND work_id=${s.workId} AND org_id=${orgId} AND user_id=${userId} AND revision=${s.revision}
        AND status='open' AND facts->>'current_attempt_id'=${String(s.attemptId)} FOR UPDATE`;
      if(!work)return null;
      const [d]=await tx`SELECT d.query,d.state FROM pa.dispatches d JOIN pa.items i USING(instance_id,workspace_id,work_id,item_id)
        JOIN pa.attempts a USING(instance_id,workspace_id,work_id,attempt_id)
        WHERE d.instance_id=${instanceId} AND d.workspace_id=${workspaceId} AND d.dispatch_id=${c.dispatchId}
          AND d.claim_version=${c.claimVersion} AND d.revision=${s.revision} AND d.work_id=${s.workId}
          AND d.attempt_id=${s.attemptId} AND d.state<>'linked' AND d.valid_until>clock_timestamp()
          AND i.disposition='unresolved' AND a.facts->>'stopped_at' IS NULL AND a.facts->>'stop_requested_at' IS NULL
          AND NOT EXISTS(SELECT 1 FROM pa.stop_requests r WHERE r.work_id=d.work_id AND r.attempt_id=d.attempt_id)
        FOR UPDATE OF i,d SKIP LOCKED`;
      if(!d)return null;
      const q=query.parse(d.query);
      if(q.workId!==s.workId || q.attemptId!==s.attemptId)return null;
      return apply(tx,q,d.state);
    });
  }
  async function acquire(raw:Claim):Promise<Lease|null>{
    const c=claimInput.parse(raw);
    if(!await permit(c.epoch,worker,c.selection,()=>{}))return null;
    return locked(c,async(tx,q,state)=>{
      if(state!=='sending' && !await eligible(tx,q))return null;
      const [other]=await tx`SELECT dispatch_id FROM pa.dispatches WHERE work_id=${q.workId}
        AND item_id=${q.itemId} AND attempt_id=${q.attemptId} AND dispatch_id<>${c.dispatchId}
        AND state IN ('claimed','sending') LIMIT 1`;
      if(other)return null;
      const [row]=await tx`UPDATE pa.dispatches SET owner=${owner},epoch=${c.epoch},claim_version=claim_version+1,
        lease_until=least(valid_until,clock_timestamp()+interval '15 seconds'),
        state=CASE WHEN state='sending' THEN state ELSE 'claimed' END
        WHERE instance_id=${instanceId} AND workspace_id=${workspaceId} AND dispatch_id=${c.dispatchId}
          AND claim_version=${c.claimVersion} AND valid_until>clock_timestamp()
          AND (state='ready' OR state IN ('claimed','sending') AND lease_until<=clock_timestamp())
        RETURNING claim_version`;
      return row?{...c,query:q,owner,claimVersion:Number(row.claim_version)}:null;
    });
  }
  async function claim(raw:Claim){
    const lease=await acquire(raw);
    return {owner,applied:lease!==null,submissionId:null,lease};
  }
  async function change(lease:Lease,action:'inspect'|'send'|'link',receipt?:DurableSubmissionView){
    if(lease.owner!==owner)return null;
    return locked(lease,async(tx,q,state)=>{
      if(!samePhase(q,lease.query)||action==='send'&&state!=='claimed')return null;
      // The original submission may have spent the last unit of budget. Only a new send needs admission.
      if(action==='send' && !await eligible(tx,q))return null;
      const current=tx`instance_id=${instanceId} AND workspace_id=${workspaceId} AND dispatch_id=${lease.dispatchId}
        AND owner=${owner} AND epoch=${lease.epoch} AND claim_version=${lease.claimVersion}
        AND state=${state} AND lease_until>clock_timestamp() AND valid_until>clock_timestamp()`;
      if(action==='inspect'){
        const [row]=await tx`SELECT state FROM pa.dispatches WHERE ${current}`;
        return row?.state as string|undefined;
      }
      if(action==='send'){
        const [row]=await tx`UPDATE pa.dispatches SET state='sending' WHERE ${current} RETURNING lease_until`;
        return row?new Date(row.lease_until).getTime():null;
      }
      if(!receipt || !samePhase(q,receipt) || !id.safeParse(receipt.nativeSubmissionId).success ||
        !id.safeParse(receipt.nativeConversationId).success)return null;
      const rows=await tx`UPDATE pa.dispatches SET state='linked',native_submission_id=${receipt.nativeSubmissionId},
        native_conversation_id=${receipt.nativeConversationId} WHERE ${current} RETURNING dispatch_id`;
      return rows.length===1?'linked':null;
    });
  }
  async function deliver(raw:Lease,read:Native,submit:Native):Promise<Outcome>{
    const lease=structuredClone(raw);
    try{
      const state=await change(lease,'inspect');
      if(!state)return 'stale';
      let fact=await read();
      if(!fact.ok)return 'uncertain';
      if(!fact.data){
        // Once the send boundary is durable, absence from a later read cannot authorize another delivery.
        if(state!=='claimed')return 'uncertain';
        const deadline=await change(lease,'send');
        if(typeof deadline!=='number')return 'stale';
        let pending:ReturnType<Native>|undefined;
        const allowed=await permit(lease.epoch,worker,lease.selection,()=>{
          if(Date.now()<deadline)pending=submit();
        });
        if(!allowed || !pending)return 'stale';
        fact=await pending;
      }
      if(!fact.ok || !fact.data || !samePhase(lease.query,fact.data))return 'uncertain';
      return await change(lease,'link',fact.data)==='linked'?'linked':'stale';
    }catch{return 'uncertain';}
  }
  return {claim,deliver};
}
