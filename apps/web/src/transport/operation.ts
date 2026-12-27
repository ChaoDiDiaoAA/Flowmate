import { OperationKey, OperationSchema, OperationNoticeSchema, type Operation } from '../../../../packages/contracts/src/operation-envelope.ts';

export function observeOperation(requestId: string, deliver: (operation: Operation | null) => void) {
  const url = '/api/v1/operations/' + encodeURIComponent(OperationKey.parse(requestId));
  let after = 0;
  let announced = 0;
  let expectedId: string | undefined;
  let events: EventSource | undefined;
  let pending: AbortController | undefined;
  let stopped = false;
  let retry: ReturnType<typeof setTimeout> | undefined;

  function stop() {
    stopped = true;
    window.removeEventListener('flowmate:session-change', stop);
    window.removeEventListener('pagehide', stop);
    clearTimeout(retry);
    pending?.abort();
    events?.close();
  }
  async function reconcile() {
    if (stopped) return;
    events?.close();
    events = undefined;
    clearTimeout(retry);
    pending?.abort();
    const controller = new AbortController();
    pending = controller;
    try {
      const result = await fetch(url, { signal: AbortSignal.any([controller.signal, AbortSignal.timeout(10000)]),
        redirect: 'error', cache: 'no-store' });
      if (controller.signal.aborted) return;
      if ([401, 403, 404].includes(result.status)) {
        stop();
        deliver(null);
        return;
      }
      if (!result.ok) throw Error('Operation lookup unavailable');
      const payload = await result.json();
      if (controller.signal.aborted) return;
      const operation = OperationSchema.parse(payload.operation);
      if (operation.requestId !== requestId || (expectedId && expectedId !== operation.operationId)) {
        stop();
        deliver(null);
        return;
      }
      expectedId = operation.operationId;
      // A notice only wakes the reader. Only an authorized snapshot can bridge a gap.
      const sequence = Number(result.headers.get('X-Flowmate-Sequence'));
      if (!Number.isSafeInteger(sequence) || sequence < Math.max(1, after, announced)) {
        throw Error('Waiting for the current operation revision');
      }
      after = sequence;
      deliver(operation);
      if (stopped || operation.state === 'committed' || operation.state === 'rejected') return stop();
      if (operation.state === 'unknown') throw Error('Outcome is not confirmed');
      const stream = new EventSource(url + '/events?after=' + after);
      events = stream;
      stream.onmessage = event => {
        if (stopped || events !== stream) return;
        let frame;
        try { frame = OperationNoticeSchema.parse(JSON.parse(event.data)); }
        catch { stream.close(); events = undefined; retry = setTimeout(reconcile, 1000); return; }
        if (frame.requestId !== requestId || frame.operationId !== expectedId || event.lastEventId !== String(frame.sequence)) return;
        if (frame.sequence <= after) return;
        announced = frame.sequence;
        void reconcile();
      };
      stream.onerror = () => {
        if (stopped || events !== stream) return;
        stream.close();
        events = undefined;
        retry = setTimeout(reconcile, 1000);
      };
    } catch {
      if (!controller.signal.aborted) retry = setTimeout(reconcile, 1000);
    }
  }
  window.addEventListener('flowmate:session-change', stop);
  window.addEventListener('pagehide', stop);
  void reconcile();
  return stop;
}
