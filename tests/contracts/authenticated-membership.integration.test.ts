import { expect, test } from 'bun:test';
import { chromium } from 'playwright';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { mkdtempSync } from '../support/resources.ts';
import { createIdentityHandler } from '../../apps/web-api/src/identity/handler.ts';
import type { IdentitySource, TrustedSession } from '../../packages/core/src/access-identity/principal.ts';

const origin = 'https://workspace.test';
const sessionName = '__Host-flowmate';
const stateName = '__Host-flowmate-state';

function fixture() {
  const sessions = new Map<string, TrustedSession>();
  const grants = new Map<string, { userId: string; state: string; expires: number }>();
  const members = new Map([
    ['finance', [{ orgId: 'one', roles: ['finance'] }, { orgId: 'two', roles: ['applicant'] }]],
    ['applicant', [{ orgId: 'two', roles: ['applicant'] }]],
  ]);
  const audit: unknown[] = [];
  const issue = (userId: string, orgId: string) => {
    const token = crypto.randomUUID();
    const session = { userId, orgId, csrf: crypto.randomUUID(), expiresAt: new Date(Date.now() + 60000).toISOString() };
    sessions.set(token, session);
    return { token, ...session };
  };
  const source: IdentitySource = {
    async redeem(grant, state) {
      const row = grants.get(grant);
      if (!row || row.state !== state || row.expires <= Date.now()) return null;
      grants.delete(grant);
      const org = members.get(row.userId)?.[0];
      return org ? issue(row.userId, org.orgId) : null;
    },
    async lookup(token) { return sessions.get(token) ?? null; },
    async membership(user, org) { return members.get(user)?.find(item => item.orgId === org) ?? null; },
    async memberships(user, { limit, cursor }) {
      const rows = members.get(user) ?? [];
      const start = cursor ? rows.findIndex(m => m.orgId === cursor) + 1 : 0;
      const items = rows.slice(start, start + limit);
      return { items, next: start + items.length < rows.length ? items[items.length - 1].orgId : null };
    },
    async rotate(token, org) {
      const row = sessions.get(token);
      if (!row || !members.get(row.userId)?.some(m => m.orgId === org)) return null;
      sessions.delete(token);
      return issue(row.userId, org);
    },
    async revoke(token) { sessions.delete(token); },
  };
  const handle = createIdentityHandler({ origin, source, audit: event => audit.push(event) });
  function grant(userId: string, lifetime = 30000) {
    const grant = crypto.randomUUID(), state = crypto.randomUUID();
    grants.set(grant, { userId, state, expires: Date.now() + lifetime });
    return { grant, state };
  }
  return { sessions, members, audit, handle, source, grant };
}

test('authentication cannot be established from a request body or an unbound callback', async () => {
  const { handle, grant } = fixture();
  const login = grant('finance');
  const send = (body: object, state: string, from = origin) => handle(new Request(origin + '/api/v1/auth/sessions', {
    method: 'POST', headers: { origin: from, cookie: stateName + '=' + state, 'content-type': 'application/json' },
    body: JSON.stringify(body),
  }));
  expect((await send(login, 'other')).status).toBe(401);
  const expired = grant('finance', -1);
  expect((await send(expired, expired.state)).status).toBe(401);
  expect(() => createIdentityHandler({ origin: 'http://workspace.test', audit: () => {} })).toThrow('secure identity origin');
  expect((await send({ ...login, state: ' ' + login.state }, login.state)).status).toBe(422);
  expect((await send(login, login.state, 'https://elsewhere.test')).status).toBe(403);
  expect((await send({ ...login, userId: 'someone' }, login.state)).status).toBe(422);
  const response = await send(login, login.state);
  expect(response.status).toBe(201);
  expect(Object.keys(await response.json() as object)).toEqual(['expiresAt']);
  expect(response.headers.get('set-cookie')).toMatch(/HttpOnly; Secure; SameSite=Strict/);
  expect((await send(login, login.state)).status).toBe(401);
});

test('each request rechecks membership, expiry and the anti-forgery token before rotation', async () => {
  const { handle, source, sessions, grant, members, audit } = fixture();
  const login = grant('finance');
  const session = await source.redeem(login.grant, login.state);
  if (!session) throw Error('missing test grant');
  const call = (method: string, path: string, body?: object, csrf = session.csrf, token = session.token) =>
    handle(new Request(origin + '/api/v1/' + path, { method,
      headers: { origin, cookie: sessionName + '=' + token, 'X-Flowmate-CSRF': csrf, 'Content-Type': 'application/json' },
      body: body && JSON.stringify(body) }));
  const change = (organization: string) => call('POST', 'me/organization', { organization });
  const me = await call('GET', 'me');
  expect(me.status).toBe(200);
  expect(me.headers.get('cache-control')).toBe('no-store');
  expect(await me.json()).toMatchObject({ orgId: 'one', userId: 'finance', roles: ['finance'] });
  expect(await (await call('GET', 'me/memberships?limit=1')).json()).toEqual({
    items: [{ orgId: 'one', roles: ['finance'] }], next: 'one',
  });
  expect((await call('GET', 'me/memberships?limit=101')).status).toBe(422);
  expect((await call('GET', 'me/memberships?limit=1&limit=2')).status).toBe(422);
  expect((await call('POST', 'me/organization', { organization: 'two', userId: 'applicant' })).status).toBe(422);
  expect((await call('POST', 'me/organization', { organization: 'two' }, 'invalid')).status).toBe(403);
  expect((await change('missing')).status).toBe(403);
  const switched = await change('two');
  expect(switched.status).toBe(200);
  expect(await switched.json()).toEqual({ orgId: 'two', roles: ['applicant'] });
  expect((await call('GET', 'me')).status).toBe(401);
  const [token, active] = [...sessions.entries()][0];
  members.delete('finance');
  expect((await call('GET', 'me', undefined, active.csrf, token)).status).toBe(401);
  expect((await call('POST', 'me/organization', { organization: 'one' }, active.csrf, token)).status).toBe(401);
  members.set('finance', [{ orgId: 'two', roles: ['finance'] }]);
  expect((await call('GET', 'me', undefined, active.csrf, token)).status).toBe(401);
  sessions.set(token, { ...active, expiresAt: new Date(0).toISOString() });
  expect((await call('GET', 'me', undefined, active.csrf, token)).status).toBe(401);
  for (const secret of [token, session.token, session.csrf, active.csrf, login.grant]) expect(JSON.stringify(audit)).not.toContain(secret);
});

test('a membership list in flight is discarded on revocation', async () => {
  const { source, grant, handle, members } = fixture();
  const credentials = grant('finance');
  const session = await source.redeem(credentials.grant, credentials.state);
  if (!session) throw Error('missing temporary membership');
  const read = source.memberships;
  source.memberships = async (user, query) => {
    const result = await read(user, query);
    members.delete(user);
    return result;
  };
  const response = await handle(new Request(origin + '/api/v1/me/memberships', {
    headers: { cookie: sessionName + '=' + session.token },
  }));
  expect(response.status).toBe(401);
  expect(await response.text()).not.toContain('orgId');
});

test('only one rotation wins and sign-out is repeatable without disclosing membership', async () => {
  const { handle, source, grant, sessions } = fixture();
  const credentials = grant('finance');
  const initial = await source.redeem(credentials.grant, credentials.state);
  if (!initial) throw Error('missing temporary membership');
  const change = () => handle(new Request(origin + '/api/v1/me/organization', {
    method: 'POST', headers: { origin, cookie: sessionName + '=' + initial.token,
      'X-Flowmate-CSRF': initial.csrf, 'content-type': 'application/json' },
    body: JSON.stringify({ organization: 'two' }),
  }));
  const responses = await Promise.all([change(), change()]);
  expect(responses.map(response => response.status).sort()).toEqual([200, 401]);
  expect(sessions.size).toBe(1);
  const [token, session] = [...sessions.entries()][0];
  const headers = { origin, cookie: sessionName + '=' + token, 'X-Flowmate-CSRF': session.csrf };
  for (let attempt = 0; attempt < 2; attempt++) {
    const logout = await handle(new Request(origin + '/api/v1/auth/session', { method: 'DELETE', headers }));
    expect(logout.status).toBe(204);
    expect(logout.headers.get('set-cookie')).toContain('Max-Age=0');
    expect(await logout.text()).toBe('');
  }
  for (const path of ['me', 'me/memberships']) {
    const expired = await handle(new Request(origin + '/api/v1/' + path, { headers }));
    expect(expired.status).toBe(401);
    const result = await expired.json() as object;
    expect(Object.keys(result)).not.toContain('userId');
    expect(Object.keys(result)).not.toContain('roles');
  }
  const unavailable = createIdentityHandler({ origin, audit: () => {} });
  expect((await unavailable(new Request(origin + '/api/v1/me', { headers }))).status).toBe(503);
});

test('different browser identities cannot inherit access via history or a revoked organization', async () => {
  const dist = mkdtempSync(join(tmpdir(), 'flowmate-identity-'));
  const build = Bun.spawn(['node', 'node_modules/vite/bin/vite.js', 'build', 'apps/web', '--outDir', dist],
    { stdout: 'ignore', stderr: 'inherit', env: { NODE_ENV: 'production', PATH: process.env.PATH, SystemRoot: process.env.SystemRoot } });
  expect(await build.exited).toBe(0);
  const { source, members, grant, sessions } = fixture();
  let pendingState: string | undefined;
  const server = Bun.serve({ hostname: '127.0.0.1', port: 0, fetch(req) {
    const path = new URL(req.url).pathname;
    if (path === '/fixture/start' && pendingState) {
      const state = pendingState;
      pendingState = undefined;
      return new Response(null, { status: 204, headers: {
        'Set-Cookie': stateName + '=' + state + '; Path=/; HttpOnly; Secure; SameSite=Strict',
      } });
    }
    if (path.startsWith('/api/')) return handle(req);
    if (/^\/assets\/[\w.-]+$/.test(path)) return new Response(Bun.file(join(dist, path)));
    return new Response(Bun.file(join(dist, 'index.html')));
  } });
  const handle = createIdentityHandler({ origin: server.url.origin, source, audit: () => {} });
  try {
    const browser = await chromium.launch({ channel: 'chrome' });
    try {
      const finance = await (await browser.newContext()).newPage();
      const applicant = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true });
      for (const [page, user, path] of [[finance, 'finance', '/b/team'], [applicant, 'applicant', '/mobile/account']] as const) {
        page.setDefaultTimeout(4000);
        await page.goto(server.url.origin + path);
        await page.getByText('工作区访问受限').waitFor();
        const input = grant(user);
        pendingState = input.state;
        await page.evaluate(() => fetch('/fixture/start').then(response => response.status));
        const status = await page.evaluate(async payload => (await fetch('/api/v1/auth/sessions', {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload),
        })).status, input);
        expect(status).toBe(201);
        expect(await page.evaluate(() => document.cookie)).toBe('');
        await page.reload();
        await page.getByRole('heading', { name: user === 'finance' ? '团队管理' : '我的', exact: true }).waitFor();
        expect(await page.locator('body').ariaSnapshot()).not.toMatch(/登录|注册|退出|切换账号|切换组织/);
      }
      expect(sessions.size).toBe(2);
      const otherTab = await finance.context().newPage();
      await otherTab.goto(server.url.origin + '/b/team');
      await otherTab.getByRole('heading', { name: '团队管理' }).waitFor();
      // The trusted host rotates the session without exposing organization controls.
      const changeSession = (rotate: boolean) => finance.evaluate(async changeOrg => {
        const me = await fetch('/api/v1/me', { cache: 'no-store' });
        const csrf = me.headers.get('X-Flowmate-CSRF');
        if (!csrf) throw Error('Missing session context');
        const response = await fetch(changeOrg ? '/api/v1/me/organization' : '/api/v1/auth/session', {
          method: changeOrg ? 'POST' : 'DELETE',
          headers: { 'X-Flowmate-CSRF': csrf, 'Content-Type': 'application/json' },
          body: changeOrg ? JSON.stringify({ organization: 'two' }) : undefined,
        });
        window.dispatchEvent(new Event('flowmate:session-change'));
        if (changeOrg) {
          const channel = new BroadcastChannel('flowmate-session');
          channel.postMessage('refresh');
          channel.close();
        }
        return response.status;
      }, rotate);
      expect(await changeSession(true)).toBe(200);
      await otherTab.getByRole('heading', { name: '无法打开页面' }).waitFor({ timeout: 4000 });
      await finance.getByRole('heading', { name: '无法打开页面' }).waitFor();
      await finance.getByRole('link', { name: '返回工作台' }).click();
      await finance.getByRole('heading', { name: '我的待办' }).waitFor();
      members.delete('applicant');
      await applicant.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
      await applicant.getByText('工作区访问受限').waitFor();
      expect(await applicant.getByRole('switch').count()).toBe(0);
      expect(await changeSession(false)).toBe(204);
      await finance.getByText('工作区访问受限').waitFor();
      await otherTab.getByText('工作区访问受限').waitFor({ timeout: 4000 });
      await finance.goBack();
      await finance.getByText('工作区访问受限').waitFor();
      expect(await finance.locator('body').innerText()).not.toContain('团队管理');
      expect(sessions.size).toBe(0);
    } finally { await browser.close(); }
  } finally { await server.stop(true); }
}, 30000);
