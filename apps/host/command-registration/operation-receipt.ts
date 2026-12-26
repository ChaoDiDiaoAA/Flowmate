import { isDeepStrictEqual } from 'node:util';
import { OperationKey, OperationSchema, type Operation, type Principal, type SessionInputAccepted } from '@flowmate/contracts';

type Intent = { type: string; target: string; input: unknown };
type ReceiptKey = Pick<Principal, 'orgId' | 'userId'> & { requestId: string };
export type StoredOperation = ReceiptKey & { intent: Intent; operation: Operation };
interface OperationTransaction {
  lookup(key: ReceiptKey): StoredOperation | null;
  revision(): number;
  commit(record: ReceiptKey & { intent: Intent }): Operation;
}

/** Call inside the domain transaction, after authorizing the normalized command.
 * The domain must store its decision and receipt in the same transaction.
 */
export function admitOperation(principal: Principal, command: {
  requestId: string; expectedRevision?: number; intent: Intent;
}, transaction: OperationTransaction) {
  const { orgId, userId } = principal;
  const key = { orgId, userId, requestId: OperationKey.parse(command.requestId) };
  const previous = transaction.lookup(key);
  let operation: Operation;
  if (previous) {
    if (previous.orgId !== orgId || previous.userId !== userId || previous.requestId !== key.requestId) return { status: 404 };
    if (!isDeepStrictEqual(previous.intent, command.intent)) return { status: 409 };
    operation = previous.operation;
  } else {
    if (command.expectedRevision !== undefined && command.expectedRevision !== transaction.revision()) return { status: 412 };
    operation = transaction.commit({ ...key, intent: structuredClone(command.intent) });
  }
  const receipt = OperationSchema.parse(operation);
  if (receipt.requestId !== key.requestId) throw Error('Unexpected domain receipt');
  return { status: 200, operation: receipt };
}

/** Only admission is committed. The Run can still fail or be cancelled. */
export function sessionInputOperation(requestId: string, input: SessionInputAccepted): Operation {
  return OperationSchema.parse({ requestId, operationId: 'input-' + input.inputId,
    resourceId: String(input.sessionId), state: 'committed', code: null });
}
