import { expect, test } from 'bun:test';
import { ok, type CloudDesktopCommand, type CloudMaterialChunkSchema, type CloudMaterialReceipt } from '@flowmate/contracts';
import { uploadCloudMaterial } from '../../apps/desktop/main/cloud-material-transfer.ts';
import type { z } from 'zod';

test('resume sends only bytes above each server offset and retains the original receipt', async () => {
  const workspaceId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', uploadId = '11111111-1111-4111-8111-111111111111';
  const documentRef = { id: 7, version: 'v1' };
  const manifest = {
    version: 1 as const, workspaceId, uploadId, sourceDocumentRef: documentRef,
    sourceKey: 'prepared-invoice', sourceRecordId: 'trial', sourceVersion: 'v1', originalName: 'source.md' as const,
    metadata: { version: 2 as const, pageCount: 1, warnings: [], allowedUsesClaim: [], licenseVerification: 'controlled', unavailableReason: null },
    files: [{ kind: 'original' as const, name: 'source.md' as const, mimeType: 'text/markdown', bytes: 262145 },
    { kind: 'parsed' as const, name: 'parsed.json' as const, mimeType: 'application/json', bytes: 2 }]
  };
  const receipt = { workspaceId, uploadId, sourceDocumentRef: documentRef, cloudDocumentRef: { id: 22, version: 'v1' } };
  const offsets: number[] = [];
  const local = {
    verifiesOriginalBytes: true as const, prepare: async () => ok({ manifest, receipt: null }),
    chunk: async (raw: unknown) => ok({ ...raw as z.infer<typeof CloudMaterialChunkSchema>, base64: 'YQ==' }),
    complete: async (raw: unknown) => ok(raw as CloudMaterialReceipt)
  };
  const remote = {
    async request(raw: unknown) {
      const cmd = raw as CloudDesktopCommand;
      if (cmd.type === 'cloud_material_begin') return ok({ status: 'receiving', receipt: null });
      if (cmd.type === 'cloud_material_status') return ok({
        workspaceId, uploadId, status: 'receiving', receipt: null,
        files: manifest.files.map(({ kind, name }) => ({ kind, name, offset: kind === 'original' ? 262144 : 2 }))
      });
      if (cmd.type === 'cloud_material_append') { offsets.push(cmd.input.offset); return ok(undefined); }
      return ok(receipt);
    }
  };
  expect(await uploadCloudMaterial({ workspaceId, documentRef }, local, remote)).toEqual(ok(receipt));
  expect(offsets).toEqual([262144]);
});

import { openTestDatabase } from '../support/database.ts';
import { mkdtempSync } from '../support/resources.ts';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createMaterialHandler, installMaterialTables, readRegisteredPages } from '../../apps/web-api/src/materials/handler.ts';
import type { Principal } from '@flowmate/contracts';

test('same-name versions stay independent across parse retries, foreign results and ledger removal', async () => {
  const root = mkdtempSync(join(tmpdir(), 'fm-intake-'));
  const opened = openTestDatabase({
    root, databaseFile: join(root, 'data/app.sqlite'), artifactsDir: join(root, 'artifacts'),
    logsDir: join(root, 'logs'), outputsDir: join(root, 'outputs'), runtimeDir: join(root, 'runtime')
  });
  if (!opened.ok) throw Error(opened.error.code);
  const db = opened.data, actor = { orgId: 'finance', userId: 'owner', roles: ['finance'] };
  try {
    await db.transaction(({ db }) => installMaterialTables(db));
    let mismatch = true;
    const route = createMaterialHandler({
      database: db,
      allowed: (who, todo) => who.orgId === actor.orgId && (who.roles.includes('finance') || who.userId === 'mine' && todo === 42),
      parse: async original => ({
        ...original, bytes: mismatch ? Buffer.from('a different original') : original.bytes,
        pageCount: 1, pages: [{ page: 1, text: Buffer.from(original.bytes).toString() }]
      })
    });
    const call = (url: string, method: string, key: string, body?: FormData, who: Principal = actor) => route(
      new Request('https://test.invalid/api/v1/' + url, { method, headers: { 'Idempotency-Key': key, 'If-Match': '"1"' }, body }), who);
    const post = (text: string, key: string, who: Principal = actor) => {
      const form = new FormData(); form.set('file', new File([text], 'same.md', { type: 'text/markdown' }));
      return call('documents', 'POST', key, form, who);
    };
    const one = await (await post('one', 'upload')).json();
    expect(one.state).toBe('failed');
    expect(await db.read(({ db }) => readRegisteredPages(db, actor, one.document, () => true))).toBeNull();
    expect((await post('two', 'upload')).status).toBe(409);
    expect((await post('mine', 'no-task', { ...actor, userId: 'mine', roles: ['employee'] })).status).toBe(403);
    mismatch = false;
    const two = await (await post('two', 'another')).json();
    expect(two.state).toBe('ready');
    expect(two.document.id).not.toBe(one.document.id);
    expect(two.document.version).not.toBe(one.document.version);
    const path = 'documents/' + one.document.id + '/versions/';
    expect((await call(path + two.document.version, 'GET', '')).status).toBe(404);
    const retry = await call(path + one.document.version + '/parse', 'POST', 'retry');
    expect(await retry.json()).toEqual({ document: one.document, state: 'ready' });
    expect(await db.read(({ db }) => readRegisteredPages(db, actor, one.document, () => true))).toEqual([{ page: 1, text: 'one' }]);
    expect(await db.read(({ db }) => readRegisteredPages(db, actor, one.document, () => false))).toBeNull();
    expect((await call(path + one.document.version + '/parse', 'POST', 'retry')).status).toBe(202);
    expect((await call(path + one.document.version, 'GET', '', undefined, { ...actor, orgId: 'other' })).status).toBe(404);
    expect((await (await call('documents', 'GET', '')).json()).items).toHaveLength(2);
    const firstPage = await (await call('documents?limit=1', 'GET', '')).json();
    expect(firstPage.items[0].document).toEqual(two.document);
    const next = 'documents?cursor=' + firstPage.next;
    expect((await (await call(next, 'GET', '')).json()).items[0].document).toEqual(one.document);
    expect((await call(next + '&q=other', 'GET', '')).status).toBe(422);
    expect((await call(next, 'GET', '', undefined, { ...actor, userId:'someone' })).status).toBe(422);
    expect((await call('ledger/documents/' + one.document.id, 'DELETE', 'remove')).status).toBe(204);
    expect(await db.read(({ db }) => readRegisteredPages(db, actor, one.document, () => true))).toBeNull();
    expect((await (await call('documents', 'GET', '')).json()).items).toHaveLength(1);
    expect((await call(path + one.document.version, 'GET', '')).status).toBe(200);
    expect((await call(next + '&todoId=42','GET','')).status).toBe(422);
    const mine={...actor,userId:'mine',roles:['applicant']};
    const form=new FormData();
    form.set('file',new File(['example'],'receipt.md',{type:'text/markdown'}));
    form.set('todoId','42');
    const owned=await (await call('documents','POST','task-file',form,mine)).json();
    expect(owned.state).toBe('ready');
    expect((await (await call('documents?todoId=42','GET','',undefined,mine)).json()).items[0].document).toEqual(owned.document);
    expect((await (await call('documents?todoId=71','GET','',undefined,mine)).json()).items).toEqual([]);
    const original = await db.read(({ db }) => db.query<{ original: Uint8Array }>('SELECT original FROM material_intake WHERE id=?').get(one.document.id));
    expect(Buffer.from(original!.original).toString()).toBe('one');
  } finally { await db.close(); }
});
