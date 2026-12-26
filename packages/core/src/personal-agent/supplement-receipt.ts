import type { TransactionSQL } from 'bun';
import { InvoiceWorkOperationReceiptSchema, InvoiceWorkSupplementReceiptSchema, type InvoiceWorkSupplementRequest,
  type InvoiceWorkOperationReceipt, type Principal } from '@flowmate/contracts';
import type { AssignmentScope } from './assignment-scope.ts';
import type { WorkTerminal } from './work-access.ts';

export type OriginalBoundary = (tx: TransactionSQL, original: {
  workId: number; itemId: number; attemptId: number; runId: number;
}) => Promise<boolean>;

function readReceipt(raw: unknown, workId: number, key: string) {
  const unpacked = raw && typeof raw === 'object' && 'receipt' in raw && typeof raw.receipt === 'string'
    && raw.receipt.startsWith('{') ? JSON.parse(raw.receipt) : raw;
  const value = InvoiceWorkOperationReceiptSchema.safeParse(unpacked);
  if (!value.success || value.data.workId !== workId || value.data.requestId !== key) return null;
  return value.data;
}

export async function supplement(scope: AssignmentScope, actor: Principal, terminal: WorkTerminal,
  input: InvoiceWorkSupplementRequest, boundary: OriginalBoundary) {
  const { workId, itemId, todoId, requestId } = input;
  return scope.withTodo(actor, terminal, input, async (tx, revision, open) => {
    const intent = JSON.stringify({ actor:actor.userId, input });
    const [prior] = await tx`SELECT request->>'actor' AS actor,request=${intent}::text::jsonb AS same,receipt
      FROM pa.operations WHERE work_id=${workId} AND request_id=${requestId}`;
    if (prior) {
      if (prior.actor !== actor.userId) return null;
      if (!prior.same) return 'intent_conflict' as const;
      const value = readReceipt(prior.receipt,workId,requestId);
      if (value?.operation !== 'supplement' || value.itemId !== itemId || value.todoId !== todoId) throw Error('receipt_unknown');
      return value;
    }
    if (revision !== input.expectedRevision) return 'stale_revision' as const;
    if (!open) return null;
    const [original] = await tx`SELECT i.facts,w.facts->>'current_attempt_id' AS attempt FROM pa.items i JOIN pa.works w
      USING(instance_id,workspace_id,work_id) WHERE work_id=${workId} AND item_id=${itemId}`;
    if (!original) return null;
    const documentId = original.facts.document_id ?? original.facts.id;
    const version = original.facts.document_version ?? original.facts.version;
    const refs = JSON.stringify([{ id:documentId, version }, ...input.materials]);
    // Only this ticket's original and attachments already granted to this member and todo may be cited.
    const [invalid] = await tx`SELECT 1 FROM jsonb_array_elements(${refs}::text::jsonb) r
      WHERE NOT EXISTS (SELECT 1 FROM pa.source_files f WHERE f.work_id=${workId}
        AND f.document_id=(r->>'id')::bigint AND f.version=r->>'version'
        AND (f.document_id=${documentId} AND f.version=${version} OR
          f.facts->>'userId'=${actor.userId} AND f.facts->>'todoId'=${String(todoId)} AND f.facts->>'itemId'=${String(itemId)}))
      LIMIT 1`;
    if (invalid) return null;
    let execution: ReturnType<typeof InvoiceWorkSupplementReceiptSchema.parse>['execution'] =
      { kind:'waiting', authorizationAccepted:false, attempt:null, reason:'补件已保存，未启动执行。', todoIds:[] };
    if (original.attempt) {
      const attemptId = Number(original.attempt);
      const [attempt] = await tx`SELECT facts FROM pa.attempts WHERE work_id=${workId} AND attempt_id=${attemptId}
        AND facts->>'stopped_at' IS NULL AND facts->>'stop_requested_at' IS NULL
        AND coalesce(facts->>'status','running') IN ('created','running')
        AND NOT EXISTS (SELECT 1 FROM pa.stop_requests WHERE work_id=${workId} AND attempt_id=${attemptId})`;
      const runId = Number(attempt?.facts.run_id);
      if (Number.isSafeInteger(runId) && runId > 0 && await boundary(tx,{ workId,itemId,attemptId,runId })) {
        execution = { kind:'pending-boundary',authorizationAccepted:true,relation:'original',
          attempt:{attemptId,runId,runtimeLinked:true} };
      }
    }
    // The work row remains locked through allocation, receipt and input insertion.
    const [next] = await tx`SELECT coalesce(max((facts->>'id')::bigint),0)+1 AS id FROM pa.inputs WHERE work_id=${workId}`;
    const receipt = InvoiceWorkSupplementReceiptSchema.parse({ workId,itemId,todoId,requestId,
      operation:'supplement', inputId:Number(next.id), saved:true, revision:revision+1, receivedAt:new Date().toISOString(), execution });
    const keys = tx`current_setting('pa.instance')::uuid,current_setting('pa.workspace')::uuid,${workId}`;
    await tx`UPDATE pa.works SET revision=revision+1 WHERE work_id=${workId}`;
    await tx`INSERT INTO pa.operations VALUES(${keys},${requestId},${intent}::text::jsonb,${JSON.stringify(receipt)}::text::jsonb)`;
    const facts = { id:receipt.inputId,text:input.text,materials:input.materials,created_at:receipt.receivedAt };
    await tx`INSERT INTO pa.inputs VALUES(${keys},${itemId},${todoId},${requestId},${JSON.stringify(facts)}::text::jsonb)`;
    await tx`INSERT INTO pa.events(instance_id,workspace_id,work_id,request_id,revision) VALUES(${keys},${requestId},${receipt.revision})`;
    return receipt;
  });
}

export function queryWorkReceipt(scope: AssignmentScope, actor: Principal, terminal: WorkTerminal | 'finance',
  workId: number, operation: Exclude<InvoiceWorkOperationReceipt['operation'],'create'>, key: string) {
  return scope.withWork(actor,terminal,workId,async (tx,assigned) => {
    const [row] = await tx`SELECT request->>'actor' AS actor,receipt FROM pa.operations WHERE work_id=${workId} AND request_id=${key}`;
    if (!row) return { receipt:null };
    const value = readReceipt(row.receipt,workId,key);
    if (terminal !== 'finance' && (row.actor !== actor.userId || value?.operation !== 'supplement'
      || !assigned(value.itemId,value.todoId))) return null;
    return { receipt:value?.operation === operation ? value : null };
  });
}
