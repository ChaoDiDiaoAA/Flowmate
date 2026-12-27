import { test, expect } from 'bun:test';
import { chromium } from 'playwright';
import type { Operation } from '@flowmate/contracts';
import type { IdentitySource } from '../../packages/core/src/access-identity/principal.ts';
import type { OperationReader } from '../../apps/web-api/src/dispatch.ts';
import { admitOperation, type StoredOperation } from '../../apps/host/command-registration/operation-receipt.ts';
import { createWebApi } from '../../apps/web-api/src/entry.ts';

const principal = { userId: 'u1', orgId: 'org1', roles: ['finance'] };
const intent = { type: 'review', target: '71', input: { amountMinor: 11300 } };
const command = { requestId: 'req-1', expectedRevision: 1, intent };
const result = { requestId: 'req-1', operationId: 'op-71', state: 'committed', resourceId: '71', code: null } as const;

test('an accepted intent wins over stale revisions and cannot be replaced by an amount change', () => {
  let original: StoredOperation | null = null;
  let writes = 0;
  const dispatch = (value: typeof command) => admitOperation(principal, value, {
    lookup: () => original, revision: () => writes + 1, commit: record => {
      writes++;
      original = { ...record, operation: result };
      return result;
    },
  });
  expect(dispatch({ ...command, expectedRevision: 3 }).status).toBe(412);
  expect(dispatch(command)).toEqual({ status: 200, operation: result });
  expect(dispatch(command)).toEqual({ status: 200, operation: result });
  expect(dispatch({ ...command, intent: { ...intent, input: { amountMinor: 11600 } } }).status).toBe(409);
  expect(writes).toBe(1);
});

function fixture() {
  let active = true, sequence = 1;
  let operation: Operation = { ...result, state: 'pending' };
  let release: (() => void) | undefined;
  const session = { ...principal, csrf: 'test-only', expiresAt: new Date(Date.now() + 60000).toISOString() };
  const source: IdentitySource = {
    redeem: async () => null, rotate: async () => null, memberships: async () => ({ items: [], next: null }),
    lookup: async token => active && token === 'fixture' ? session : null,
    membership: async () => ({ orgId: principal.orgId, roles: principal.roles }),
    revoke: async () => { active = false; },
  };
  const operations: OperationReader = {
    async lookupOperation(_who, key) {
      if (key === 'broken') throw Error('sensitive provider response');
      if (key === 'foreign') return { ...principal, userId: 'u2', sequence, operation: { ...operation, requestId: key } };
      return key === operation.requestId ? { ...principal, sequence, operation } : null;
    },
    async waitForChange(_who, _key, after, signal) {
      if (after < sequence) return;
      await new Promise<void>(resolve => {
        const finish = () => { release = undefined; signal.removeEventListener('abort', finish); resolve(); };
        release = finish;
        if (signal.aborted) finish();
        else signal.addEventListener('abort', finish);
      });
    },
  };
  return { source, operations, revoke() { active = false; },
    finish() { operation = result; sequence = 3; release?.(); }, waiting: () => !!release };
}

test('Web operations are scoped, omit private input and only dispatch registered methods', async () => {
  const { source, operations, finish } = fixture();
  const origin = 'https://workspace.test';
  let workspaceReads = 0;
  const handle = createWebApi({ origin, source, operations, audit: () => {}, workspace: async (req, who) => {
    expect(req.headers.has('cookie')).toBe(false);
    expect(who).toEqual(principal);
    workspaceReads++;
    return new Response(null, { status: 204 });
  } });
  const read = (path: string, method = 'GET', cookie = '__Host-flowmate=fixture') =>
    handle(new Request(origin + '/api/' + path, { method, headers: { cookie, origin } }));
  const prefix = 'v1/operations/';
  expect((await read(prefix + 'req-1', 'GET', '')).status).toBe(401);
  expect((await read(prefix + 'foreign')).status).toBe(404);
  expect((await read(prefix + 'foreign/events')).status).toBe(404);
  expect((await read(prefix + 'req-1/events?after=-1')).status).toBe(422);
  expect((await read(prefix + 'req-1/events?after=1&after=2')).status).toBe(422);
  expect((await read(prefix + 'req-1%2F2')).status).toBe(422);
  expect((await read('v1/unregistered')).status).toBe(404);
  expect((await read('v2/workspaces/one/invoices', 'POST')).status).toBe(403);
  expect(workspaceReads).toBe(0);
  expect((await read('v2/workspaces/one/invoices')).status).toBe(204);
  expect(workspaceReads).toBe(1);
  expect(await (await read(prefix + 'broken')).text()).not.toContain('sensitive');
  finish();
  expect(await (await read(prefix + 'req-1')).json()).toEqual({ operation: result });
  const response = await read(prefix + 'req-1/events?after=1');
  expect(response.headers.get('content-type')).toBe('text/event-stream');
  expect(await response.text()).toBe('id: 3\ndata: ' + JSON.stringify({
    requestId: 'req-1', operationId: 'op-71', state: 'committed', sequence: 3,
  }) + '\n\n');
  expect(await (await read(prefix + 'req-1/events?after=3')).text()).toBe('');
});

test('revocation during an event wait closes the stream before the next frame', async () => {
  const { source, operations, finish, revoke } = fixture();
  const origin = 'https://workspace.test';
  const handle = createWebApi({ origin, source, operations, audit: () => {} });
  const response = await handle(new Request(origin + '/api/v1/operations/req-1/events', {
    headers: { cookie: '__Host-flowmate=fixture' },
  }));
  const reader = response.body!.getReader();
  expect(new TextDecoder().decode((await reader.read()).value)).toContain('id: 1');
  revoke();
  finish();
  expect((await reader.read()).done).toBe(true);
});

test('a lost HTTP acknowledgement can be resolved without another domain write', async () => {
  const { source } = fixture();
  const origin = 'https://workspace.test';
  let saved: StoredOperation | null = null;
  let writes = 0;
  const operations: OperationReader = {
    async lookupOperation(_caller, requestId) {
      return saved?.requestId === requestId ? { ...saved, sequence: 1 } : null;
    },
    async waitForChange() { throw Error('committed receipt should not wait'); },
  };
  const handle = createWebApi({ origin, source, operations, audit: () => {},
    business: async (req, caller) => {
      if (req.method !== 'POST' || new URL(req.url).pathname !== '/api/v1/fixture') return new Response(null, { status: 404 });
      if (req.headers.has('cookie') || req.headers.has('authorization')) throw Error('private header');
      const body = await req.json() as { amountMinor: number };
      const accepted = admitOperation(caller, { ...command, requestId: req.headers.get('Idempotency-Key')!,
        intent: { ...intent, input: body } }, {
        lookup: () => saved, revision: () => 1 + writes, commit: record => {
          writes++;
          saved = { ...record, operation: result };
          return result;
        },
      });
      return Response.json(accepted, { status: accepted.status });
    },
  });
  const headers = { cookie: '__Host-flowmate=fixture', origin, 'X-Flowmate-CSRF': 'test-only',
    'Idempotency-Key': command.requestId, 'Content-Type': 'application/json' };
  const submit = (amountMinor: number) => handle(new Request(origin + '/api/v1/fixture',
    { method: 'POST', headers, body: JSON.stringify({ amountMinor }) }));
  const lost = await submit(11300);
  await lost.body?.cancel();
  const receipt = await handle(new Request(origin + '/api/v1/operations/req-1', { headers }));
  expect(await receipt.json()).toEqual({ operation: result });
  expect((await submit(11300)).status).toBe(200);
  expect((await submit(22600)).status).toBe(409);
  expect(saved).toMatchObject({ intent: { input: { amountMinor: 11300 } } });
  expect(writes).toBe(1);
});

for (const changed of [false, true]) test('browser only reconciles notices on its own connection: changed=' + changed, async () => {
  const { source, operations, waiting, finish } = fixture();
  const calls: string[] = [];
  const code = await Bun.build({
    entrypoints: ['./apps/web/src/transport/operation.ts'], target: 'browser', format: 'esm',
  });
  const script = await code.outputs[0].text();
  const server = Bun.serve({ hostname: '127.0.0.1', port: 0, async fetch(req): Promise<Response> {
    const url = new URL(req.url);
    if (url.pathname === '/') return new Response('<script type=module>import {observeOperation} from "/client.js";observeOperation("req-1", value=>document.body.textContent=value?.state)</script><body></body>', {
      headers: { 'Content-Type': 'text/html', 'Set-Cookie': '__Host-flowmate=fixture; Path=/; Secure; HttpOnly; SameSite=Strict' },
    });
    if (url.pathname === '/client.js') return new Response(script, { headers: { 'Content-Type': 'text/javascript' } });
    if (url.pathname === '/favicon.ico') return new Response(null, { status: 204 });
    calls.push(req.method + ' ' + url.pathname + url.search);
    return handle(req);
  } });
  const handle = createWebApi({ origin: server.url.origin, source, operations, audit: () => {} });
  try {
    const browser = await chromium.launch({ channel: 'chrome' });
    try {
      const page = await browser.newPage();
      page.setDefaultTimeout(5000);
      await page.goto(server.url.origin);
      await page.getByText('pending').waitFor();
      for (let i = 0; i < 100 && !calls.some(call => call.endsWith('after=1')); i++) await Bun.sleep(20);
      expect(calls.some(call => call.endsWith('after=1'))).toBe(true);
      if (changed) await page.evaluate(() => window.dispatchEvent(new Event('flowmate:session-change')));
      const before = calls.length;
      finish();
      if (changed) {
        await page.waitForTimeout(150);
        expect(calls.length).toBe(before);
        expect(await page.locator('body').innerText()).not.toContain('committed');
      } else await page.getByText('committed').waitFor();
      expect(calls.every(call => call.startsWith('GET /api/v1/operations/req-1'))).toBe(true);
      expect(waiting()).toBe(false);
    } finally { await browser.close(); }
  } finally { await server.stop(true); }
}, 30000);

test('only a current member can discover and read the bound approval workspace', async () => {
  const {source, operations} = fixture();
  let active = true, reads = 0;
  const origin = 'https://workspace.test';
  const handle = createWebApi({source, operations, origin, audit() {},
    approvals: {workspaceId: 'ws1', allowed: actor => active && actor.userId === principal.userId,
      history: async req => {
        expect(req.headers.has('cookie')).toBe(false);
        reads++;
        return Response.json({items: []});
      }},
  });
  const get = (path: string) => handle(new Request(origin + '/api/' + path, {headers:{cookie:'__Host-flowmate=fixture'}}));
  const read = (id:string) => get('v2/workspaces/'+id+'/oa/claims');
  expect((await get('v1/me')).headers.get('X-Flowmate-Workspace')).toBe('ws1');
  expect((await read('ws1')).status).toBe(200);
  expect((await read('other')).status).toBe(404);
  active = false;
  expect((await get('v1/me')).headers.has('X-Flowmate-Workspace')).toBe(false);
  expect((await read('ws1')).status).toBe(404);
  expect(reads).toBe(1);
});
