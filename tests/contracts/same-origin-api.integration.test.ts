import { expect, test } from 'bun:test';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { mkdtempSync } from '../support/resources.ts';
import { startWebServer } from '../../apps/web-api/src/server.ts';
import type { WebApiOptions } from '../../apps/web-api/src/entry.ts';

const cookie = '__Host-flowmate=fixture';
const scope = '/api/v2/workspaces/bound';
const account = { orgId: 'test', userId: 'worker', roles: ['applicant'] };
function adapters() {
  const hits: string[] = [];
  const route = (name: string) => async (request: Request) => {
    hits.push(name);
    return Response.json({ name, cookie: request.headers.get('cookie') });
  };
  const services: Omit<WebApiOptions, 'origin'> = {
    audit() {},
    source: {
      async lookup(key) {
        return key === 'fixture' ? { ...account, csrf: 'trusted', expiresAt: new Date(Date.now()+60000).toISOString() } : null;
      },
      async membership() { return account; },
      async memberships() { return {items: [], next: null}; },
      async revoke() {}, async rotate() { return null; }, async redeem() { return null; },
    },
    operations: {
      async lookupOperation(actor, requestId) {
        hits.push('operations');
        return { ...actor, sequence: 1, operation: {requestId, operationId: 'original', resourceId: '1', state: 'committed', code: null} };
      },
      async waitForChange() {},
    },
    workspace: route('workspace'), business: route('business'),
    approvals: { workspaceId: 'bound', allowed: actor => actor.userId === account.userId,
      history: route('history'), drafts: route('drafts'), reconcile: route('reconcile'),
      operations: route('oa-operations'), connections: route('connections') },
  };
  return { services, hits };
}

test('page fallback cannot capture API requests or expose adjacent files', async () => {
  const dist = mkdtempSync(join(tmpdir(), 'flowmate-static-'));
  await Bun.write(join(dist, 'index.html'), '<main>application</main>');
  const server = startWebServer({ dist, audit() {} });
  try {
    for (const path of ['/b/oa','/c/todos','/mobile/workspace']) {
      const response = await fetch(server.url.origin + path);
      expect(response.headers.get('content-type')).toContain('text/html');
      expect(await response.text()).toBe('<main>application</main>');
    }
    for (const path of ['/api', '/api/v1/me', '/api/v1/operations/test', '/assets/missing.js', '/.env']) {
      const response = await fetch(server.url.origin + path, {headers:{Accept:'text/html'}});
      expect([404,503]).toContain(response.status);
      expect(response.headers.get('content-type')).toContain('application/json');
    }
  } finally { server.stop(true); }
});

test('same-origin requests keep the trusted host, scope and separate operation readers', async () => {
  const { services, hits } = adapters();
  const server = startWebServer(services);
  try {
    const origin = server.url.origin;
    const get = (path: string) => fetch(origin + path, {headers:{cookie}});
    expect((await fetch(origin + '/api/v1/me')).status).toBe(401);
    const identity = await get('/api/v1/me');
    expect(identity.headers.get('X-Flowmate-Workspace')).toBe('bound');
    expect(identity.headers.get('X-Flowmate-CSRF')).toBe('trusted');
    expect(await identity.json()).toMatchObject(account);
    expect(await (await get('/api/v1/operations/key')).json()).toMatchObject({operation:{operationId:'original'}});
    for (const [path, name] of [
      ['/api/v1/me/todos','business'], [scope+'/invoices/a/trace','workspace'],
      [scope+'/oa/transfers/a','workspace'], [scope+'/oa/claims','history'],
      [scope+'/oa/operations/by-key?key=test','oa-operations'], [scope+'/oa/capabilities','connections'],
    ]) expect(await (await get(path)).json()).toEqual({name,cookie:null});
    const write = (path: string, from: string, csrf: string) => fetch(origin + path, {
      method:'POST', headers:{cookie,origin:from,'X-Flowmate-CSRF':csrf}, body:'{}',
    });
    const drafts = scope+'/oa/drafts';
    const before = hits.length;
    expect((await write(scope+'/oa/unknown/reconcile', origin, 'trusted')).status).toBe(404);
    expect((await write(drafts, 'https://other.invalid', 'trusted')).status).toBe(403);
    expect((await write(drafts, origin, 'wrong')).status).toBe(403);
    expect((await write('/api/v2/workspaces/other/oa/drafts', origin, 'trusted')).status).toBe(404);
    expect(hits.length).toBe(before);
    expect(await (await write(drafts, origin, 'trusted')).json()).toEqual({name:'drafts',cookie:null});
    expect(await (await write(scope+'/oa/claims/a/reconcile',origin,'trusted')).json()).toEqual({name:'reconcile',cookie:null});
    expect(hits.slice(before)).toEqual(['drafts','reconcile']);
  } finally { server.stop(true); }
});

test('missing approvals cannot fall through to a generic workspace handler', async () => {
  const { services, hits } = adapters();
  const server = startWebServer({...services, approvals:undefined});
  try {
    const get = (path:string) => fetch(server.url.origin+path, {headers:{cookie}});
    expect((await get('/api/v1/me')).headers.has('X-Flowmate-Workspace')).toBe(false);
    for (const resource of ['claims', 'drafts', 'operations/by-key', 'connections']) {
      expect((await get(scope+'/oa/'+resource)).status).toBe(404);
    }
    expect(hits).toEqual([]);
    expect((await get(scope+'/oa/transfers/1')).status).toBe(200);
    expect(hits).toEqual(['workspace']);
  } finally { server.stop(true); }
});

test('Vite preserves browser origin and reports a disconnected adapter as JSON', async () => {
  // Reserve a loopback address for the UI while the API binds its own port.
  const reservation = Bun.serve({hostname:'127.0.0.1',port:0,fetch:()=>new Response(null,{status:503})});
  const origin = reservation.url.origin;
  const { services, hits } = adapters();
  const backend = startWebServer({...services, frontendOrigin:origin});
  const port = backend.port!;
  await reservation.stop(true);
  const cacheDir = mkdtempSync(join(tmpdir(), 'flowmate-dev-'));
  const child = Bun.spawn(['node', '--input-type=module', '-e', `
    import {createServer} from 'vite';
    const vite = await createServer({root:'apps/web',cacheDir:process.env.TEST_CACHE,
      server:{host:'127.0.0.1',port:Number(process.env.TEST_PORT),strictPort:true,watch:null,hmr:false},
      optimizeDeps:{noDiscovery:true},logLevel:'silent'});
    await vite.listen();
    console.log('ready');
    process.stdin.resume();
    process.stdin.on('end', async () => { await vite.close(); });
  `], {env:{ ...process.env, TEST_CACHE:cacheDir, TEST_PORT:new URL(origin).port, FLOWMATE_WEB_API_PORT:String(port) },
    stdin:'pipe', stdout:'pipe', stderr:'inherit'});
  try {
    const reader = child.stdout.getReader();
    try {
      const ready = await reader.read();
      expect(new TextDecoder().decode(ready.value)).toContain('ready');
    } finally { reader.releaseLock(); }
    const identity = await fetch(origin + '/api/v1/me', {headers:{cookie}});
    expect(identity.status).toBe(200);
    expect(await identity.json()).toMatchObject(account);
    const post = (from:string) => fetch(origin + scope + '/oa/drafts', {method:'POST',
      headers:{cookie,origin:from,'X-Flowmate-CSRF':'trusted'},body:'{}'});
    expect((await post('https://other.invalid')).status).toBe(403);
    expect((await post(origin)).status).toBe(200);
    expect(hits).toEqual(['drafts']);
    await backend.stop(true);
    const response = await fetch(origin + '/api/v1/me');
    expect(response.status).toBe(503);
    expect(await response.json()).toMatchObject({code:'unavailable'});
    const wrongService = Bun.serve({hostname:'127.0.0.1', port,
      fetch: () => new Response('<main>unrelated application</main>', {headers:{'Content-Type':'text/html'}})});
    try {
      const wrongIdentity = await fetch(origin + '/api/v1/me');
      expect(wrongIdentity.status).toBe(503);
      expect(await wrongIdentity.json()).toMatchObject({code:'unavailable'});
    } finally { await wrongService.stop(true); }
    const recovered = startWebServer({...services, port, frontendOrigin:origin});
    try {
      const restored = await fetch(origin + '/api/v1/me', {headers:{cookie}});
      expect(restored.status).toBe(200);
      expect(await restored.json()).toMatchObject(account);
    } finally { await recovered.stop(true); }
  } finally {
    await backend.stop(true);
    child.stdin.end();
    await child.exited;
  }
}, 15000);
