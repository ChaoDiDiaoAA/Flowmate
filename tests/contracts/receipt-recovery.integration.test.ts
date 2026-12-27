import { expect, test } from 'bun:test';
import { chromium } from 'playwright';
import type { pendingReceipt } from '../../apps/web/src/transport/pending-receipt.ts';
import type { observeOperation } from '../../apps/web/src/transport/operation.ts';

type Ref = Parameters<typeof pendingReceipt>[0];
type PageModule = { pendingReceipt: typeof pendingReceipt; observeOperation: typeof observeOperation };
type Probe = Window & { receipts: PageModule; states: string[] };
const actor = { orgId: 'org', userId: 'owner', workspaceId: 'ws' };
const general: Ref = { ...actor, target: { kind: 'general', resource: 'doc1', action: 'save' } };
const oa: Ref = { ...actor, target: { kind: 'oa', claimId: 'C1' } };
const supplement: Ref = { ...actor, target: { kind: 'supplement', workId: 7, itemId: 8, todoId: 9 } };

test('refresh recovers only the original intent and stream gaps require a fresh snapshot', async () => {
  const bundle = await Bun.build({ target: 'browser', format: 'esm',
    entrypoints: ['./apps/web/src/transport/pending-receipt.ts', './apps/web/src/transport/operation.ts'] });
  expect(bundle.success).toBe(true);
  const scripts = new Map(await Promise.all(bundle.outputs.map(async file =>
    ['/' + file.path.split(/[\\/]/).at(-1), await file.text()] as const)));
  const writes = new Set<string>();
  const reads: string[] = [];
  const cursors: string[] = [];
  let snapshots = 0;
  const server = Bun.serve({ hostname: '127.0.0.1', port: 0, fetch(req) {
    const { pathname, search } = new URL(req.url);
    if (scripts.has(pathname)) return new Response(scripts.get(pathname), { headers: { 'Content-Type': 'text/javascript' } });
    if (pathname === '/') return new Response(`<script type="module">
      import { pendingReceipt } from '/pending-receipt.js';
      import { observeOperation } from '/operation.js';
      window.receipts = { pendingReceipt, observeOperation }; window.states = [];
    </script>`, { headers: { 'Content-Type': 'text/html' } });
    if (pathname === '/fixture' && req.method === 'POST') {
      const key = req.headers.get('Idempotency-Key')!;
      if (writes.has(key)) return new Response(null, { status: 409 });
      writes.add(key);
      return Response.json({ saved: true });
    }
    if (!pathname.startsWith('/api/') || req.method !== 'GET') return new Response(null, { status: 404 });
    const operation = { requestId: 'g', operationId: 'op1', resourceId: 'doc1', state: 'committed', code: null };
    if (pathname === '/api/v1/operations/stream') {
      // A delayed snapshot of revision 2 cannot confirm the notice for 3.
      const sequence = [1, 1, 2, 3, 4][snapshots++];
      return Response.json({ operation: { ...operation, requestId: 'stream',
        state: sequence === 2 ? 'rejected' : sequence === 4 ? 'committed' : 'pending' } },
        { headers: { 'X-Flowmate-Sequence': String(sequence) } });
    }
    if (pathname === '/api/v1/operations/stream/events') {
      cursors.push(search);
      const frame = (sequence: number) => 'id: ' + sequence + '\ndata: ' + JSON.stringify({
        requestId: 'stream', operationId: 'op1', state: 'pending', sequence,
      }) + '\n\n';
      const body = ['', frame(3), frame(1) + frame(4)][cursors.length - 1];
      return new Response(body, { headers: { 'Content-Type': 'text/event-stream' } });
    }
    reads.push(pathname + search);
    if (pathname === '/api/v1/operations/g' && writes.has('g')) return Response.json({ operation });
    if (pathname + search === '/api/v1/works/7/operations/s?operation=supplement' && writes.has('s')) {
      return Response.json({ receipt: { operation: 'supplement', workId: 7, itemId: 8, todoId: 9,
        requestId: 's', revision: 2, inputId: 10, saved: true, receivedAt: '2026-01-01T00:00:00Z',
        execution: { kind: 'waiting', authorizationAccepted: false, attempt: null } } });
    }
    if ((pathname + search === '/api/v2/workspaces/ws/oa/operations/by-key?key=a' && writes.has('a')) ||
        pathname === '/api/v2/workspaces/ws/oa/operations/approval1') {
      return Response.json({ operationId: 'approval1', state: 'QUEUED' });
    }
    return new Response(null, { status: 404 });
  } });
  try {
    const browser = await chromium.launch({ channel: 'chrome' });
    try {
      const page = await browser.newPage();
      page.setDefaultTimeout(6000);
      await page.goto(server.url.origin);
      let attempts = 0;
      await page.route('**/fixture', async route => {
        attempts++;
        const response = await route.fetch();
        expect(response.ok()).toBe(true);
        await route.abort('failed');
      });
      const reserve = (scope: Ref, key: string) => page.evaluate(({ scope, key }) =>
        (window as unknown as Probe).receipts.pendingReceipt(scope).begin(key), { scope, key });
      const recover = (scope: Ref) => page.evaluate(scope =>
        (window as unknown as Probe).receipts.pendingReceipt(scope).recover(new AbortController().signal), scope);
      for (const [scope, key] of [[general, 'g'], [supplement, 's'], [oa, 'a']] as const) {
        expect(await reserve(scope, key)).toBe(true);
        expect(await page.evaluate(key => fetch('/fixture', { method: 'POST', headers: { 'Idempotency-Key': key } })
          .then(() => false, () => true), key)).toBe(true);
      }
      await page.reload();
      for (const other of [{ userId: 'other' }, { workspaceId: 'other' }, { orgId: 'other' }]) {
        expect(await recover({ ...general, ...other })).toBeNull();
      }
      expect(await recover(general)).toMatchObject({ operation: { state: 'committed' } });
      expect(await recover(supplement)).toMatchObject({ receipt: { saved: true } });
      expect(await recover(oa)).toEqual({ approval: { operationId: 'approval1', state: 'QUEUED' } });
      expect(attempts).toBe(3);
      expect(writes.size).toBe(3);
      expect(reads).toEqual(['/api/v1/operations/g', '/api/v1/works/7/operations/s?operation=supplement',
        '/api/v2/workspaces/ws/oa/operations/by-key?key=a']);
      expect(await reserve(oa, 'next')).toBe(true);
      await page.evaluate(async scope => {
        const receipt = (window as unknown as Probe).receipts.pendingReceipt(scope);
        const controller = new AbortController();
        const read = receipt.recover(controller.signal);
        controller.abort();
        await read.catch(error => { if (error.name !== 'AbortError') throw error; });
      }, oa);
      await page.reload();
      expect(await reserve(oa, 'replacement')).toBe(false);
      expect(await recover(oa)).toEqual({ status: 404 });
      expect(await reserve(oa, 'replacement')).toBe(false);
      expect(await page.evaluate(scope => (window as unknown as Probe).receipts.pendingReceipt(scope)
        .bindApproval('next', 'approval1'), oa)).toBe(true);
      expect(await recover(oa)).toMatchObject({ approval: { operationId: 'approval1' } });
      expect(reads.at(-1)).toBe('/api/v2/workspaces/ws/oa/operations/approval1');
      await page.evaluate(() => {
        const probe = window as unknown as Probe;
        probe.receipts.observeOperation('stream', value => probe.states.push(value?.state ?? 'denied'));
      });
      await page.waitForFunction(() => (window as unknown as Probe).states.includes('committed'));
      expect(cursors).toEqual(['?after=1', '?after=1', '?after=3']);
      expect(await page.evaluate(() => (window as unknown as Probe).states)).not.toContain('rejected');
    } finally { await browser.close(); }
  } finally { await server.stop(true); }
}, 30000);
