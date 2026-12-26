import { expect, test } from 'bun:test';
import { legacyScope, assignments } from '../support/legacy-scope.ts';
import { migrateScope } from '../../packages/core/src/storage/scope-migration.ts';
import { createDatabaseCoordinator } from '../../packages/core/src/storage/write-coordinator.ts';
import { createWebApi } from '../../apps/web-api/src/entry.ts';
import { createFolderRoute } from '../../apps/web-api/src/folders/handler.ts';
import { privateFolders } from '../../packages/core/src/private-folders/repository.ts';

test('private folder requests keep the original account, organization, name and revision', async () => {
  const { restore, sessions } = legacyScope();
  const copy = restore('folders');
  migrateScope(copy, assignments);
  const before = copy.query(sessions).all(), db = createDatabaseCoordinator(copy);
  const origin = 'https://workspace.test';
  let revoked = false;
  const source = {
    async lookup(token: string) {
      const [orgId, userId] = token.split(':');
      return { orgId: orgId!, userId: userId!, csrf: 'test', expiresAt: new Date(Date.now() + 60000).toISOString() };
    },
    async membership(user: string, orgId: string) { return revoked ? null : { orgId, roles: ['finance'] }; },
    async memberships() { return { items: [], next: null }; },
    async revoke() { }, async rotate() { return null; }, async redeem() { return null; },
  };
  const api = createWebApi({
    origin, source, audit: () => { }, business: createFolderRoute(db),
    operations: { async lookupOperation() { return null; }, async waitForChange() { } }
  });
  const call = (token: string, name?: string, id?: number, rev = 1, key: string = crypto.randomUUID()) => api(new Request(
    origin + '/api/v1/me/folders' + (id ? '/' + id : ''), {
    method: name === undefined ? 'GET' : id ? 'PATCH' : 'POST',
    headers: {
      Cookie: '__Host-flowmate=' + token, Origin: origin, 'Content-Type': 'application/json', 'X-Flowmate-CSRF': 'test',
      'If-Match': '"' + rev + '"', 'Idempotency-Key': key
    },
    body: name === undefined ? undefined : JSON.stringify({ name }),
  }));
  try {
    const first = await call('one:a', ' Ａ月末复核 ', undefined, 1, 'first');
    expect(first.status).toBe(201);
    const created = await first.json();
    expect(created).toMatchObject({ name: 'A月末复核', rev: 1 });
    expect(await (await call('one:a', 'A月末复核', undefined, 1, 'first')).json()).toEqual(created);
    expect((await call('one:a', 'new', undefined, 1, 'first')).status).toBe(409);
    expect((await call('one:a', 'A月末复核')).status).toBe(409);
    for (const bad of ['　', '文'.repeat(33)]) expect((await call('one:a', bad)).status).toBe(422);
    for (const who of ['two:a', 'one:b']) {
      expect((await call(who, 'A月末复核')).status).toBe(201);
      expect((await call(who, 'renamed', created.id)).status).toBe(404);
      const list = await (await call(who)).json();
      expect(list.items).toHaveLength(1);
      expect(list.items[0].id).not.toBe(created.id);
      expect(list.items[0]).not.toHaveProperty('memoryCount');
    }
    expect((await call('one:a', '改名', created.id, 3)).status).toBe(412);
    expect(await (await call('one:a', '改名', created.id)).json()).toEqual({ ...created, name: '改名', rev: 2 });
    const own = await (await call('one:a')).json();
    expect(own.items).toEqual([{ id: created.id, name: '改名', rev: 2, sessionCount: 0 }]);
    const repo = privateFolders(db), actor = { orgId:'one',userId:'a',roles:['finance'] };
    const renamed = own.items[0];
    expect(await repo.resolveFolder(actor,created)).toBeNull();
    expect(await repo.resolveFolder({...actor,orgId:'two'},renamed)).toBeNull();
    const folderId = await repo.resolveFolder(actor,renamed);
    if (!folderId) throw Error('missing folder');
    await db.transaction(async sql => { await sql.run("INSERT INTO scoped_sessions VALUES('one','a',?,3)", folderId); });
    expect((await (await call('one:a')).json()).items[0].sessionCount).toBe(1);
    expect((await (await call('one:b')).json()).items[0].sessionCount).toBe(0);
    const samples = [];
    for (let i=0;i<24;i++) {
      const start=performance.now();
      const result = await (await call('one:a')).json();
      samples.push(Number((performance.now()-start).toFixed(3)));
      expect(result.items).toEqual([{...renamed,sessionCount:1}]);
    }
    console.log(JSON.stringify({samples}));
    expect(copy.query(sessions).all()).toEqual(before);
    revoked = true;
    expect((await call('one:a')).status).toBe(401);
  } finally { await db.close(); }
});
