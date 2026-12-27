import { z } from 'zod';
import { OperationKey, OperationSchema } from '../../../../packages/contracts/src/operation-envelope.ts';
import { approvalState } from '../../../../packages/contracts/src/oa-state.ts';
import type { InvoiceWorkAttemptReference, InvoiceWorkSupplementReceipt } from '../../../../packages/contracts/src/personal-agent.ts';

const id = z.number().int().positive().safe();
const scopeSchema = z.object({
  orgId: OperationKey, userId: OperationKey, workspaceId: OperationKey,
  target: z.discriminatedUnion('kind', [
    z.object({ kind: z.literal('general'), action: OperationKey, resource: OperationKey }),
    z.object({ kind: z.literal('supplement'), workId: id, itemId: id, todoId: id }),
    z.object({ kind: z.literal('oa'), claimId: OperationKey }),
  ]),
});
const reference = z.object({ requestId: OperationKey, operationId: OperationKey.optional() }).strict();
const approval = z.object({ operationId: OperationKey, state: approvalState, instanceId: OperationKey.optional() });
// The public supplement route omits internal admission details.
const attempt: z.ZodType<InvoiceWorkAttemptReference> = z.object({
  attemptId: id, runId: id.nullable(), runtimeLinked: z.boolean(),
});
const supplement = z.object({
  operation: z.literal('supplement'), requestId: OperationKey, saved: z.literal(true),
  workId: id, itemId: id, todoId: id, inputId: id,
  revision: z.number().int().nonnegative().safe(), receivedAt: z.string().datetime({ offset: true }),
  execution: z.union([
    z.object({ kind: z.literal('waiting'), authorizationAccepted: z.literal(false), attempt: attempt.nullable() }),
    z.object({ kind: z.literal('pending-boundary'), authorizationAccepted: z.literal(true), attempt }),
  ]),
}) satisfies z.ZodType<Omit<InvoiceWorkSupplementReceipt, 'execution'>>;

/** Reserve before sending. A reload may read the receipt but must never replay the body. */
export function pendingReceipt(scope: z.input<typeof scopeSchema>) {
  const checked = scopeSchema.parse(scope);
  const { target } = checked;
  const slot = JSON.stringify(['flowmate-receipt', checked]);
  function begin(requestId: string) {
    const value = reference.parse({ requestId });
    if (sessionStorage.getItem(slot) !== null) return false;
    sessionStorage.setItem(slot, JSON.stringify(value));
    return true;
  }
  function bindApproval(requestId: string, operationId: string) {
    if (target.kind !== 'oa' || operationId === 'by-key') return false;
    const raw = sessionStorage.getItem(slot);
    if (!raw) return false;
    const current = reference.parse(JSON.parse(raw));
    if (current.requestId !== requestId || current.operationId) return false;
    sessionStorage.setItem(slot, JSON.stringify(reference.parse({ requestId, operationId })));
    return true;
  }
  async function recover(signal: AbortSignal) {
    const raw = sessionStorage.getItem(slot);
    if (raw === null) return null;
    const { requestId, operationId } = reference.parse(JSON.parse(raw));
    const key = encodeURIComponent(requestId);
    let url = '/api/v1/operations/' + key;
    if (target.kind === 'supplement') {
      url = '/api/v1/works/' + target.workId + '/operations/' + key + '?operation=supplement';
    } else if (target.kind === 'oa') {
      url = '/api/v2/workspaces/' + encodeURIComponent(checked.workspaceId) + '/oa/operations/' +
        (operationId ? encodeURIComponent(operationId) : 'by-key?key=' + key);
    }
    const response = await fetch(url, { cache: 'no-store', redirect: 'error', credentials: 'same-origin',
      signal: AbortSignal.any([signal, AbortSignal.timeout(10000)]) });
    const body = response.ok ? await response.json() : null;
    if (signal.aborted || sessionStorage.getItem(slot) !== raw) return null;
    if (!response.ok) return { status: response.status } as const;
    if (target.kind === 'general') {
      const operation = OperationSchema.parse(body.operation);
      if (operation.requestId !== requestId || (operationId && operation.operationId !== operationId)) return null;
      if (operation.state === 'committed' || operation.state === 'rejected') {
        sessionStorage.removeItem(slot);
      } else if (!operationId) {
        sessionStorage.setItem(slot, JSON.stringify({ requestId, operationId: operation.operationId }));
      }
      return { operation };
    }
    if (target.kind === 'supplement') {
      const receipt = supplement.parse(body.receipt);
      if (receipt.requestId !== requestId || receipt.workId !== target.workId ||
          receipt.itemId !== target.itemId || receipt.todoId !== target.todoId) return null;
      sessionStorage.removeItem(slot);
      return { receipt };
    }
    const result = approval.parse(body);
    if (operationId && result.operationId !== operationId) return null;
    sessionStorage.removeItem(slot);
    return { approval: result };
  }
  return { begin, bindApproval, recover };
}
