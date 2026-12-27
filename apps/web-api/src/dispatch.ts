import { OperationKey, OperationNoticeSchema, OperationSchema, type Operation, type Principal } from '@flowmate/contracts';

export interface OperationReader {
  /** Read only when the caller can still access the original target. */
  lookupOperation(principal: Principal, requestId: string): Promise<{
    orgId: string; userId: string; sequence: number; operation: Operation;
  } | null>;
  /** Wait for a newer revision, including changes committed before subscription. */
  waitForChange(principal: Principal, requestId: string, after: number, signal: AbortSignal): Promise<void>;
}

export function failure(status: number, code: string) {
  return Response.json({ code, traceId: crypto.randomUUID(), requestId: null, retryable: status === 503 },
    { status, headers: { 'Cache-Control': 'no-store' } });
}

export async function queryOperation(request: Request, principal: Principal, reader: OperationReader,
  authorized: () => Promise<boolean>) {
  const url = new URL(request.url);
  const match = /^\/api\/v1\/operations\/([^/]+)(\/events)?$/.exec(url.pathname);
  if (request.method !== 'GET' || !match) return failure(404, 'not_found');
  let key: string;
  try { key = decodeURIComponent(match[1]); } catch { return failure(422, 'input_invalid'); }
  const streaming = !!match[2];
  const cursor = url.searchParams.get('after') ?? '0';
  if (!OperationKey.safeParse(key).success || url.searchParams.size !== Number(streaming && url.searchParams.has('after')) ||
    !/^\d+$/.test(cursor) || !Number.isSafeInteger(Number(cursor))) return failure(422, 'input_invalid');

  async function read() {
    const row = await reader.lookupOperation(principal, key);
    if (!row || row.orgId !== principal.orgId || row.userId !== principal.userId ||
        row.operation.requestId !== key || !await authorized()) return null;
    return { sequence: row.sequence, operation: OperationSchema.parse(row.operation) };
  }
  const initial = await read();
  if (!initial) return failure(404, 'not_found');
  if (!Number.isSafeInteger(initial.sequence) || initial.sequence < 1) return failure(503, 'unavailable');
  if (!streaming) return Response.json({ operation: initial.operation }, {
    headers: { 'Cache-Control': 'no-store', 'X-Flowmate-Sequence': String(initial.sequence) },
  });

  const cancelled = new AbortController();
  const signal = AbortSignal.any([request.signal, cancelled.signal, AbortSignal.timeout(30000)]);
  let after = Number(cursor);
  let first = initial.sequence > after;
  const pending = initial.operation.state === 'pending';
  const expectedId = initial.operation.operationId;
  const stream = new ReadableStream<Uint8Array>({
    async pull(controller) {
      try {
        if (!first && !pending) return controller.close();
        if (!first) await reader.waitForChange(principal, key, after, signal);
        if (signal.aborted) return controller.close();
        const row = first ? initial : await read();
        first = false;
        if (!row || row.sequence <= after || row.operation.operationId !== expectedId) return controller.close();
        const { requestId, operationId, state } = row.operation;
        const notice = OperationNoticeSchema.parse({ requestId, operationId, state, sequence: row.sequence });
        after = notice.sequence;
        controller.enqueue(new TextEncoder().encode('id: ' + after + '\ndata: ' + JSON.stringify(notice) + '\n\n'));
        if (state !== 'pending') controller.close();
      } catch { if (!cancelled.signal.aborted) controller.close(); }
    },
    cancel() { cancelled.abort(); },
  });
  return new Response(stream, { headers: {
    'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', 'X-Accel-Buffering': 'no',
  } });
}
