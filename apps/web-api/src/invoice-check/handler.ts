import { z } from 'zod';
import { DocumentRefSchema, OperationKey, SessionInputAcceptedSchema as accepted, type Principal, type DocumentRef } from '@flowmate/contracts';
import { admitOperation, sessionInputOperation, type StoredOperation } from '../../../host/command-registration/operation-receipt.ts';
import { failure } from '../dispatch.ts';

const id = z.number().int().positive().safe();
const check = z.object({
  document: DocumentRefSchema, question: z.string().refine(q => q.trim().length > 0 && Buffer.byteLength(q) <= 65000),
  goalMode: z.enum(['answer', 'save-candidate'])
}).strict();
const candidate = z.object({
  candidateId: id, jobId: id, sequence: id, state: z.enum(['pending', 'accepted', 'rejected']),
  total: z.string().regex(/^-?\d+(?:\.\d+)?$/), currency: z.string().regex(/^[A-Z]{3}$/)
}).strict();
const candidates = z.object({ items: z.array(candidate), next: z.string().min(1).max(512).nullable() }).strict();

export interface InvoiceChecks {
  allowed(actor: Principal, jobId: number, document?: DocumentRef): Promise<boolean>;
  /** The session owner admits the request key with its original input in one transaction. */
  checkInvoice(actor: Principal, input: z.infer<typeof check> & { jobId: number; requestId: string }): Promise<z.infer<typeof accepted> | 'intent_conflict'>;
  candidates(actor: Principal, jobId: number, limit: number, cursor?: string): Promise<z.infer<typeof candidates>>;
}

type SavedCheck = StoredOperation & { accepted: z.infer<typeof accepted> };
/** The caller owns one session transaction. Never launch the model inside this admission step. */
export function admitInvoiceCheck(actor: Principal, input: Parameters<InvoiceChecks['checkInvoice']>[1], tx: {
  find(key: Pick<SavedCheck, 'orgId' | 'userId' | 'requestId'>): SavedCheck | null;
  enqueue(input: Parameters<InvoiceChecks['checkInvoice']>[1]): SavedCheck['accepted'];
  record(row: SavedCheck): void;
}) {
  const { jobId, requestId, ...body } = input;
  let receipt: SavedCheck['accepted'] | undefined;
  const result = admitOperation(actor, { requestId, intent: { type: 'invoice_check', target: String(jobId), input: body } }, {
    lookup: key => { const prior = tx.find(key); receipt = prior?.accepted; return prior },
    revision: () => 0,
    commit: record => {
      receipt = accepted.parse(tx.enqueue(input));
      const operation = sessionInputOperation(requestId, receipt);
      tx.record({ ...record, operation, accepted: receipt });
      return operation;
    },
  });
  if (result.status === 409) return 'intent_conflict' as const;
  if (!receipt || result.status !== 200) throw Error('invalid_admission');
  return accepted.parse(receipt);
}

export function createInvoiceCheckRoute(port: InvoiceChecks) {
  return async (request: Request, actor: Principal) => {
    const url = new URL(request.url), match = /^\/api\/v1\/jobs\/([1-9]\d*)\/(checks|candidates)$/.exec(url.pathname);
    const jobId = Number(match?.[1]);
    const missing = () => failure(404, 'not_found');
    const invalid = () => failure(422, 'input_invalid');
    const headers = { 'Cache-Control': 'no-store' };
    if (!match || !Number.isSafeInteger(jobId)) return missing();
    const finance = actor.roles.includes('finance');
    if (request.method === 'GET' && match[2] === 'candidates') {
      if (!finance || !await port.allowed(actor, jobId)) return missing();
      const params = url.searchParams, size = params.get('limit') ?? '20', cursor = params.get('cursor') ?? undefined;
      if (!/^[1-9]\d*$/.test(size) || Number(size) > 100 || cursor !== undefined && (!cursor || cursor.length > 512)
        || [...params.keys()].some(k => !['limit', 'cursor'].includes(k) || params.getAll(k).length !== 1)) return invalid();
      const saved = candidates.safeParse(await port.candidates(actor, jobId, Number(size), cursor));
      if (!saved.success || saved.data.items.length > Number(size) || saved.data.items.some(row => row.jobId !== jobId)
        || !await port.allowed(actor, jobId)) return missing();
      return Response.json(saved.data, { headers });
    }
    if (request.method !== 'POST' || match[2] !== 'checks') return missing();
    const key = OperationKey.safeParse(request.headers.get('Idempotency-Key'));
    if (!key.success || url.search || request.headers.get('content-type')?.split(';')[0] !== 'application/json') return invalid();
    const input = check.safeParse(await request.json().catch(() => null));
    if (!input.success) return invalid();
    if (!finance && input.data.goalMode !== 'answer') return failure(403, 'forbidden');
    if (!await port.allowed(actor, jobId, input.data.document)) return missing();
    const result = await port.checkInvoice(actor, { ...input.data, jobId, requestId: key.data });
    if (result === 'intent_conflict') return Response.json({ code: result, message: '同一操作号不能改变请求内容', retryable: false, requestId: key.data }, { status: 409, headers });
    const receipt = accepted.safeParse(result);
    return receipt.success ? Response.json(receipt.data, { status: 202, headers }) : failure(503, 'effect_unknown');
  };
}
