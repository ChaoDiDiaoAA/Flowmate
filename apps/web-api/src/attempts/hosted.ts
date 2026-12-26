import type { SQL, TransactionSQL } from 'bun';
import { z } from 'zod';
import { InvoiceWorkOperationReceiptSchema, type Principal } from '@flowmate/contracts';
import type { AssignmentScope } from '../../../../packages/core/src/personal-agent/assignment-scope.ts';
import { failure } from '../dispatch.ts';

export type HostedAttempts = {
  scope: AssignmentScope;
  /** Verify the current execution permit, materials, budget and approvals under the original Work lock. */
  admit(tx: TransactionSQL, workId: number, previous: number | null): Promise<boolean>;
};
type Command = { kind:'read'|'stop'|'continue'|'cancel'; attemptId:number|null; key:string; revision:number };
const time = z.string().datetime({offset:true});
const missing = () => failure(404,'not_found');

/** Apply only during provisioning of the selected self-hosted authority. */
export async function grantAttemptCommands(sql:SQL, database:string) {
  if (!/^flowmate_pa(?:_test_[a-f0-9]{12})?$/.test(database)) throw Error('invalid_database');
  await sql.begin(async tx => {
    const [who] = await tx`SELECT current_database() AS db,current_user AS login`;
    if (who.db !== database || who.login !== database+'_migrator') throw Error('migration_role_required');
    await tx.unsafe('SET LOCAL ROLE '+database+'_owner');
    await tx.unsafe('GRANT INSERT ON pa.attempts,pa.stop_requests TO '+database+'_app');
    await tx.unsafe('GRANT UPDATE (status,facts) ON pa.works TO '+database+'_app');
    await tx.unsafe('GRANT UPDATE (facts) ON pa.attempts TO '+database+'_app');
  });
}

/** Only the runtime can set stopped_at after reconciling the root, children, tools and unknown writes. */
export async function hostedAttempt(owner:HostedAttempts, actor:Principal, workId:number, input:Command) {
  const {kind,attemptId,key,revision} = input;
  const response = await owner.scope.withWork(actor,'finance',workId,async tx => {
    const [work] = await tx`SELECT facts->>'current_attempt_id' AS current_id,revision,status FROM pa.works WHERE work_id=${workId}`;
    const current = work.current_id === null ? null : Number(work.current_id);
    const target = kind==='cancel' ? current : attemptId;
    const [row] = await tx`SELECT facts FROM pa.attempts WHERE work_id=${workId} AND attempt_id=${target}`;
    const stored = row?.facts.stopped_at;
    const stoppedAt = time.nullish().parse(stored) ?? null;
    if (kind==='read') return row ? Response.json({attemptId,stopConfirmed:!!stoppedAt,stoppedAt}) : missing();
    const intent = JSON.stringify({actor:actor.userId,kind,attemptId,revision});
    const [prior] = await tx`SELECT request=${intent}::text::jsonb AS same,receipt FROM pa.operations
      WHERE work_id=${workId} AND request_id=${key}`;
    const status = kind==='stop' ? 202 : 200;
    if (prior) return prior.same ? Response.json(prior.receipt,{status}) : failure(409,'intent_conflict');
    if (Number(work.revision)!==revision || target!==current) return failure(412,'stale_revision');
    if (work.status!=='open') return failure(409,'invoice_work_closed');
    if (target!==null && !row) return missing();
    const receivedAt = new Date().toISOString();
    const keys = tx`current_setting('pa.instance')::uuid,current_setting('pa.workspace')::uuid,${workId}`;
    const base = {workId,requestId:key,receivedAt,revision:revision+1};
    let receipt;
    if (kind==='continue') {
      const [last] = await tx`SELECT max(attempt_id) AS id FROM pa.attempts WHERE work_id=${workId}`;
      if ((last.id===null ? null : Number(last.id))!==current) return failure(412,'stale_revision');
      if (row && !stoppedAt) return failure(409,'stop_unconfirmed');
      const allowed = await owner.admit(tx,workId,current);
      const next = (current ?? 0)+1;
      receipt = InvoiceWorkOperationReceiptSchema.parse({...base,operation:'continueWork',execution:allowed ?
        {kind:'queued',authorizationAccepted:true,attempt:{attemptId:next,runId:null,runtimeLinked:false},relation:'new'} :
        {kind:'waiting',authorizationAccepted:false,attempt:null,reason:'继续条件未满足',todoIds:[]}});
      if (allowed) {
        await tx`INSERT INTO pa.attempts VALUES(${keys},${next},'{"status":"queued"}')`;
        await tx`UPDATE pa.works SET facts=jsonb_set(facts,'{current_attempt_id}',to_jsonb(${next}::bigint)) WHERE work_id=${workId}`;
      }
    } else {
      if (target!==null && !stoppedAt && !row.facts.stop_requested_at)
        await tx`UPDATE pa.attempts SET facts=jsonb_set(facts,'{stop_requested_at}',to_jsonb(${receivedAt}::text))
          WHERE work_id=${workId} AND attempt_id=${target}`;
      if (kind==='cancel') {
        receipt = InvoiceWorkOperationReceiptSchema.parse({...base,operation:'cancelWork',cancelled:true});
        await tx`UPDATE pa.works SET status='cancelled' WHERE work_id=${workId}`;
      } else {
        receipt = {attemptId,stopConfirmed:!!stoppedAt,stoppedAt};
        await tx`INSERT INTO pa.stop_requests VALUES(${keys},${target},${key},${JSON.stringify({...receipt,workId,receivedAt,
          requestId:key,accepted:!stoppedAt})}::text::jsonb)`;
      }
    }
    await tx`UPDATE pa.works SET revision=revision+1 WHERE work_id=${workId}`;
    await tx`INSERT INTO pa.operations VALUES(${keys},${key},${intent}::text::jsonb,${JSON.stringify(receipt)}::text::jsonb)`;
    await tx`INSERT INTO pa.events(instance_id,workspace_id,work_id,request_id,revision) VALUES(${keys},${key},${revision+1})`;
    return Response.json(receipt,{status});
  });
  if (!response) return missing();
  response.headers.set('Cache-Control','no-store');
  return response;
}
