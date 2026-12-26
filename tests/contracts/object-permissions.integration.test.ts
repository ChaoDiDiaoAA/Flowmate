import { expect, test } from 'bun:test';
import { authorize, withCurrentAccess } from '../../packages/core/src/access/authorize.ts';
import { visibleRows, projectAccess, protectedResponse } from '../../apps/web-api/src/access/visible.ts';
import { createWebApi } from '../../apps/web-api/src/entry.ts';
import { restrictedRequest } from '../../apps/web/src/access/restricted-request.ts';
import type { IdentitySource } from '../../packages/core/src/access-identity/principal.ts';
import type { ResourceAction } from '../../packages/contracts/src/resource-access.ts';
import { administrator, applicant, assigned, colleague, invoice, invoicePolicy, outsider, reviewer } from '../support/access-matrix.ts';

const data = { id: '71', total: 11300, status: 'pending', source: 'Synthetic document', secret: 'private' };

test('roles do not imply object or action grants', () => {
  const policy = invoicePolicy();
  expect(authorize(assigned, 'read', invoice, policy).fields).toEqual(['id', 'status']);
  expect(authorize(applicant, 'submit', invoice, policy).allowed).toBe(true);
  expect(authorize(reviewer, 'read', invoice, policy).allowed).toBe(true);
  expect(authorize(reviewer, 'decide', invoice, policy).allowed).toBe(false);
  for (const user of [colleague, outsider, administrator]) {
    for (const action of ['read', 'decide', 'export', 'download', 'progress', 'useModel', 'subscribe', 'submit'] as const)
      expect(authorize(user, action, invoice, policy)).toMatchObject({ allowed: false, fields: [] });
  }
  expect(authorize(reviewer, 'read', invoice, { ...policy, private: true }).allowed).toBe(false);
  expect(authorize(reviewer, 'read', { ...invoice, revision: 0 }, policy).allowed).toBe(false);
});

test('filter before matching and counting, never search a concealed field', () => {
  const rows = [{ resource: invoice, policy: invoicePolicy(), data }];
  expect(visibleRows(assigned, rows, 'Synthetic')).toEqual({ items: [], count: 0 });
  expect(visibleRows(colleague, rows)).toEqual(visibleRows(colleague, []));
  expect(visibleRows(assigned, rows)).toEqual({ items: [{ id: '71', status: 'pending' }], count: 1 });
  expect(projectAccess(reviewer, 'read', rows[0])).toEqual({ id: '71', total: 11300, status: 'pending', source: 'Synthetic document' });
});

test('private history and OA decisions need their own grants even when invoice IDs match', () => {
  const policy = { ...invoicePolicy(), kind: 'oa' };
  const claim = { ...invoice, kind: 'oa' };
  expect(authorize(reviewer, 'decide', claim, policy).allowed).toBe(false);
  expect(authorize(administrator, 'read', claim, policy).allowed).toBe(false);
  expect(authorize(applicant, 'read', claim, policy).allowed).toBe(true);
  policy.grants = [...policy.grants, { userId: reviewer.userId, role: 'finance', actions: { decide: [] } }];
  expect(authorize(reviewer, 'decide', claim, policy).allowed).toBe(true);
  expect(authorize({ ...reviewer, roles: [] }, 'decide', claim, policy).allowed).toBe(false);
  expect(authorize(reviewer, 'decide', invoice, policy).allowed).toBe(false);
  const history = { ...policy, private: true, kind: 'history' };
  expect(authorize(reviewer, 'read', history, history).allowed).toBe(false);
  expect(authorize(applicant, 'read', history, history).allowed).toBe(true);
});

test('two organizations use the same number without revealing existence or writing after revocation', async () => {
  const actors = new Map([applicant, assigned, reviewer, colleague, outsider, administrator]
    .map(user => [crypto.randomUUID() as string, user] as const));
  const audit: unknown[] = [];
  const policy = invoicePolicy();
  let writes = 0;
  const source: IdentitySource = {
    async lookup(token) {
      const actor = actors.get(token);
      return actor ? { ...actor, csrf: 'fixture', expiresAt: new Date(Date.now() + 60000).toISOString() } : null;
    },
    async membership(user, org) {
      const actor = [...actors.values()].find(item => item.userId === user && item.orgId === org);
      return actor ? { orgId: org, roles: actor.roles } : null;
    },
    redeem: async () => null, rotate: async () => null, revoke: async () => {}, memberships: async () => ({ items: [], next: null }),
  };
  const server = Bun.serve({ hostname: '127.0.0.1', port: 0, fetch(req): Promise<Response> { return handle(req); } });
  const origin = server.url.origin;
  const handle = createWebApi({ origin, source, audit: () => {},
    operations: { lookupOperation: async () => null, waitForChange: async () => {} },
    business: async (request, principal) => {
      const [, , , action, id] = new URL(request.url).pathname.split('/');
      const row = id === '71' ? { resource: invoice, policy, data } : null;
      if (action === 'search') return Response.json(visibleRows(principal, row ? [row] : []));
      if (action === 'submit' && request.method === 'POST') {
        const receipt = withCurrentAccess(principal, 'submit', invoice, () => row && { principal, policy },
          () => ({ writes: ++writes }), event => audit.push({ actor: 'fixture-' + principal.roles[0], ...event }));
        if (receipt) return Response.json(receipt);
      }
      return protectedResponse(principal, action as ResourceAction, row);
    },
  });
  async function call(user: typeof reviewer, action: string, id = '71') {
    const token = [...actors].find(([, actor]) => actor === user)![0];
    const response = await fetch(origin + '/api/v1/' + action + '/' + id, {
      method: action === 'submit' ? 'POST' : 'GET', headers: { origin, cookie: '__Host-flowmate=' + token, 'X-Flowmate-CSRF': 'fixture' },
    });
    const { traceId, ...body } = await response.json() as Record<string, unknown>;
    return { status: response.status, body };
  }
  try {
    expect((await call(assigned, 'read')).body).toEqual({ id: '71', status: 'pending' });
    expect((await call(reviewer, 'read')).body.total).toBe(11300);
    expect((await call(assigned, 'submit')).status).toBe(200);
    expect((await call(reviewer, 'submit')).status).toBe(404);
    for (const user of [colleague, outsider, administrator]) {
      for (const action of ['read', 'download', 'search', 'export', 'progress', 'submit', 'subscribe']) {
        expect(await call(user, action)).toEqual(await call(user, action, 'missing'));
      }
    }
    expect(writes).toBe(1);
    expect(authorize(reviewer, 'useModel', invoice, policy).allowed).toBe(true);
    policy.grants = policy.grants.map(grant => {
      if (grant.userId !== reviewer.userId) return grant;
      const { useModel, ...actions } = grant.actions;
      return { ...grant, actions };
    });
    expect((await call(reviewer, 'useModel')).status).toBe(404);
    expect((await call(reviewer, 'read')).body.source).toBe(data.source);
    policy.grants = policy.grants.filter(grant => grant.userId === applicant.userId);
    for (const action of ['download', 'progress', 'subscribe', 'useModel', 'export', 'read']) {
      expect((await call(reviewer, action)).status).toBe(404);
    }
    expect((await call(reviewer, 'search')).body).toEqual({ items: [], count: 0 });
    expect((await call(assigned, 'submit')).status).toBe(404);
    expect(withCurrentAccess(assigned, 'submit', invoice, () => ({ principal: assigned, policy }),
      () => ++writes, event => audit.push(event))).toBeNull();
    expect(writes).toBe(1);
    expect(data.source).toBe('Synthetic document');
    expect(JSON.stringify(audit)).not.toContain(data.source);
    expect(JSON.stringify(audit)).toContain('not_assigned');
  } finally { await server.stop(true); }
});

test('revocation clears the old projection before a slow response can restore it', async () => {
  const seen: (string | null)[] = [];
  const reader = restrictedRequest<string>(value => seen.push(value));
  let release!: (text: string) => void;
  const old = reader.load(() => new Promise(resolve => { release = resolve; }));
  await reader.load(async () => null);
  release('private');
  await old;
  expect(seen).toEqual([null, null, null]);
});
