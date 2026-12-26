import {SQL} from 'bun';
import {randomUUID} from 'node:crypto';
import {migrateAuthority} from '../../../packages/core/src/storage/self-hosted/migration.ts';
import {migrateResourceUploads,hostedResourceUploads} from '../../../apps/cloud-resource-upload.ts';
import { expect, test } from 'bun:test';
import { appError, fail, ok } from '@flowmate/contracts';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { inspectNativeResources } from '@flowmate/runtime-pi';
import { CloudResourceExport } from '../../../apps/cloud-resource-export.ts';
import { CloudResourceUpload } from '../../../apps/cloud-resource-upload.ts';
import { uploadCloudResource } from '../../../apps/desktop/main/cloud-resource-transfer.ts';
import { CloudSshSession } from '../../../apps/desktop/main/cloud-ssh-session.ts';
import { runCloudDesktopBridge } from '../../../apps/cloud-desktop-bridge.ts';
import { createCloudDesktopHandler } from '../../../apps/cloud-desktop-gateway.ts';
import { EventEmitter } from 'node:events';
import { PassThrough } from 'node:stream';
import type { ChildProcessWithoutNullStreams } from 'node:child_process';
import { openTestDatabase } from '../../support/database.ts';
import { mkdtempSync } from '../../support/resources.ts';

test('reconnect sends only missing bytes after two different lost replies', async () => {
  const localRoot = mkdtempSync(join(tmpdir(), 'flowmate-cloud-resource-local-')), cloudRoot = mkdtempSync(join(tmpdir(), 'flowmate-cloud-resource-remote-'));
  const paths = (root: string) => ({ root, databaseFile: join(root, 'data/app.sqlite'), artifactsDir: join(root, 'artifacts'),
    outputsDir: join(root, 'outputs'), runtimeDir: join(root, 'runtime'), logsDir: join(root, 'logs') });
  const local = openTestDatabase(paths(localRoot)), remote = openTestDatabase(paths(cloudRoot));
  if (!local.ok || !remote.ok) throw Error('The controlled resource stores are unavailable.');
  const author = join(localRoot, 'author'), imported = join(cloudRoot, 'imported'), dir = join(author, 'prompts', 'invoice');
  mkdirSync(join(dir, 'references'), { recursive: true });
  const ref = { kind: 'prompt' as const, id: 'invoice', version: 'v1' }, body = Buffer.from('Original selected prompt.'), extra = Buffer.alloc(262145, 65);
  const manifest = { schemaVersion: 2, ...ref, bodyFile: 'prompt.md', keywords: [], requires: [],
    files: [{ path: 'prompt.md', bytes: body.length }, { path: 'references/notes.txt', bytes: extra.length }] };
  const raw = Buffer.from(JSON.stringify(manifest, null, 2));
  writeFileSync(join(dir, 'resource.json'), raw); writeFileSync(join(dir, 'prompt.md'), body); writeFileSync(join(dir, 'references/notes.txt'), extra);
  const workspaceId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', now = () => '2026-10-29T00:00:00.000Z';
  const exporter = new CloudResourceExport({ database: local.data, resourceRoot: author, inspectNativeResources, now });
  const resources = new CloudResourceUpload({ database: remote.data, resourceRoot: join(cloudRoot, 'builtins'), importedResourceRoot: imported, now });
  const handler = createCloudDesktopHandler({ workspaceId, authorize: async () => ok(undefined),
    dispatch: async () => fail(appError('unused', 'input', 'Unused.')), resources });
  const stdin = new PassThrough(), stdout = new PassThrough(), stderr = new PassThrough(); let lost = false, lostFinish = false;
  const child = Object.assign(new EventEmitter(), { stdin, stdout, stderr, kill: () => { stdin.end(); return true; } });
  const sent:number[]=[];
  const bridge = runCloudDesktopBridge(stdin, stdout, async envelope => {
    if(envelope.command.type==='cloud_resource_append')sent.push(Buffer.from(envelope.command.input.base64,'base64').length);
    const result = await handler(envelope);
    if (envelope.command.type === 'cloud_resource_append' && result.ok && !lost && envelope.command.input.path==='references/notes.txt') {
      lost = true; return fail(appError('cloud_transport_result_unknown', 'runtime', 'Controlled loss.', true));
    }
    if (envelope.command.type === 'cloud_resource_finish' && result.ok && !lostFinish) {
      lostFinish = true; return fail(appError('cloud_transport_result_unknown', 'runtime', 'Controlled lost publication receipt.', true));
    }
    return ok(result);
  });
  bridge.then(() => child.emit('close', 0, null));
  const session = new CloudSshSession(child as unknown as ChildProcessWithoutNullStreams, workspaceId);
  try {
    expect(await uploadCloudResource({ workspaceId, ref }, exporter, session)).toMatchObject({ ok: false, error: { code: 'operation_result_unknown' } });
    const prepared = await exporter.prepare({ workspaceId, ref }); if (!prepared.ok) throw Error(prepared.error.code);
    expect(await uploadCloudResource({ workspaceId, ref }, exporter, session)).toMatchObject({ ok: false, error: { code: 'operation_result_unknown' } });
    expect(sent).toEqual([body.length,262144,1]);
    const completed = await uploadCloudResource({ workspaceId, ref }, exporter, session);
    expect(sent).toEqual([body.length,262144,1]);
    expect(completed).toEqual({ ok: true, data: { workspaceId, uploadId: prepared.data.manifest.uploadId, ref } });
    expect(readFileSync(join(imported, 'prompts', 'invoice', 'v1', 'resource.json')).equals(raw)).toBe(true);
    expect(readFileSync(join(imported, 'prompts', 'invoice', 'v1', 'references/notes.txt')).equals(extra)).toBe(true);
  } finally { expect(await session.close()).toEqual(ok(undefined)); expect(await bridge).toEqual(ok(undefined));
    await local.data.close(); await remote.data.close(); }
});

const database=process.env.FM_TEST_DB;
test.skipIf(!database)('PostgreSQL resumes each authorized file, and publication remains bound to the original version',async()=>{
  if(!database || !/^flowmate_pa_test_[a-f0-9]{12}$/.test(database))throw Error('isolated database required');
  const connection={adapter:'postgres' as const,hostname:process.platform==='linux'?'host.docker.internal':'127.0.0.1',
    port:54321,database};
  const migration=new SQL({...connection,username:database+'_migrator',password: process.env.FM_TEST_MIGRATOR!});
  const sql=new SQL({...connection,username:database+'_app',password: process.env.FM_TEST_PASS!});
  const root=mkdtempSync(join(tmpdir(),'pa-transfer-'));
  const workspaceId=randomUUID(),instanceId=randomUUID();
  let grant=true,defaultVersion='v1';
  const open=()=>hostedResourceUploads({sql,binding:{workspaceId,instanceId,scope:{userId:'owner',orgId:'org',roles:['configurator']}},
    resourceRoot:join(root,'builtins'),importedResourceRoot:join(root,'registered'),
    authorize:async(_tx,saved)=>grant && saved.ref.version==='v1'});
  try{
    await migrateAuthority(migration,database);
    await migrateResourceUploads(migration,database);
    for(const kind of ['prompt','skill'] as const){
      defaultVersion='v1';
      const id=kind==='skill'?'invoice-evidence-discovery':'invoice';
      const path=kind==='skill'?'SKILL.md':'prompt.md';
      const body=Buffer.from(kind==='skill'?'---\nname: invoice-evidence-discovery\ndescription: Read invoice evidence.\n---\nRead the selected page.':'核对票面依据。');
      const key={workspaceId,uploadId:randomUUID()},ref={kind,id,version:defaultVersion};
      const extra=Buffer.alloc(262145,65);
      const manifest={schemaVersion:2,...ref,bodyFile:path,keywords:[],requires:[],
        files:[{path,bytes:body.length},{path:'references/guide.txt',bytes:extra.length}]};
      const begin={version:1,...key,ref,manifest,manifestBase64:Buffer.from(JSON.stringify(manifest)).toString('base64')};
      const part=(path:string,data:Buffer,offset=0)=>({...key,path,offset,base64:data.subarray(offset,offset+262144).toString('base64')});
      let port=await open();
      expect(await port.begin(begin)).toMatchObject({ok:true,data:{status:'receiving'}});
      const guide='references/guide.txt';
      expect((await port.append(part('../bad',body))).ok).toBe(false);
      expect((await port.append(part('other',body))).ok).toBe(false);
      expect((await port.append(part(guide,extra,262144))).ok).toBe(false);
      expect((await port.append(part(path,body))).ok).toBe(true);
      expect((await port.append(part(guide,extra))).ok).toBe(true);
      expect((await port.append(part(guide,Buffer.alloc(262144,66)))).ok).toBe(false);
      expect((await port.finish(key)).ok).toBe(false);
      const published=join(root,'registered',kind+'s',id,'v1',path);
      expect(existsSync(published)).toBe(false);
      defaultVersion='v2';
      port=await open();
      expect((await port.begin({...begin,ref:{...ref,version:defaultVersion}})).ok).toBe(false);
      expect(await port.status(key)).toMatchObject({ok:true,data:{files:[{path,offset:body.length},{path:guide,offset:262144}]}});
      expect((await port.status({...key,workspaceId:randomUUID()})).ok).toBe(false);
      expect((await port.append(part(guide,extra,262144))).ok).toBe(true);
      grant=false;
      expect((await port.finish(key)).ok).toBe(false);
      expect(existsSync(published)).toBe(false);
      grant=true;
      const receipt=await port.finish(key);
      expect(receipt).toEqual(ok({...key,ref}));
      expect(await (await open()).finish(key)).toEqual(receipt);
      expect(readFileSync(published)).toEqual(body);
      expect((await port.status(key))).toMatchObject({ok:true,data:{status:'completed',files:[{path,offset:body.length},{path:guide,offset:extra.length}]}});
      writeFileSync(published,Buffer.alloc(body.length,67));
      expect((await port.finish(key)).ok).toBe(false);
      expect(readFileSync(published)).toEqual(Buffer.alloc(body.length,67));
    }
  }finally{await Promise.all([sql.close(),migration.close()]);}
},60000);
