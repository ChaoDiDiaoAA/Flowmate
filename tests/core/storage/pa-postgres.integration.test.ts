import { expect, test } from 'bun:test';
import { SQL } from 'bun';
import { randomUUID } from 'node:crypto';
import { createAuthorityStore } from '../../../packages/core/src/storage/self-hosted/authority-store.ts';
import { importOfflineWork, migrateAuthority } from '../../../packages/core/src/storage/self-hosted/migration.ts';
import { openTestDatabase } from '../../support/database.ts';
import { mkdtempSync } from '../../support/resources.ts';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createConnection, createServer } from 'node:net';
import { once } from 'node:events';

async function oldBusinessCopy() {
  const root = mkdtempSync(join(tmpdir(), 'fm-pa-copy-')), databaseFile = join(root, 'data', 'app.sqlite');
  const result = openTestDatabase({ root, databaseFile, logsDir: join(root, 'logs'), artifactsDir: join(root, 'artifacts'),
    outputsDir: join(root, 'outputs'), runtimeDir: join(root, 'runtime') });
  if (!result.ok) throw Error(result.error.code);
  const { db } = result.data;
  const at = '2026-12-26T00:00:00.000Z';
  try {
    db.query("INSERT INTO sessions(id,runtime_kind,native_session_id,durable_conversation_id,title,created_at,updated_at) VALUES(1,'durable',NULL,1,'Work',?,?)").run(at, at);
    db.query("INSERT INTO artifacts(id,kind,relative_path,bytes,mime_type,metadata_json,created_at) VALUES(1,'original','a',1,'image/png','{}',?),(2,'parsed','b',1,'application/json','{}',?)").run(at, at);
    db.query("INSERT INTO documents(id,source_key,source_record_id,version,original_artifact_id,parsed_artifact_id,status,metadata_json,created_at,updated_at) VALUES(1,'fixture','fixture','v1',1,2,'available','{}',?,?)").run(at, at);
    db.query("INSERT INTO personal_agents(id,revision,configuration_json,created_at,updated_at) VALUES(1,0,'{}',?,?)").run(at, at);
    db.query("INSERT INTO invoice_works(id,personal_agent_id,session_id,agent_revision,configuration_json,budget_json,goal,status,created_at,updated_at) VALUES(41,1,1,0,'{}','{}','Original work','open',?,?)").run(at, at);
    db.query("INSERT INTO invoice_work_items(id,work_id,document_id,document_version,updated_at) VALUES(1,41,1,'v1',?)").run(at);
    db.query("INSERT INTO invoice_work_todos(id,work_id,item_id,revision,definition_json,created_at) VALUES(1,41,1,0,'{}',?)").run(at);
    const receipt = { operation: 'create', workId: 41, personalAgentId: 1, sessionId: 1, requestId: 'create', revision: 0, receivedAt: at,
      execution: { kind: 'waiting', authorizationAccepted: false, attempt: null, reason: 'test', todoIds: [1] } };
    db.query("INSERT INTO invoice_work_operations(personal_agent_id,work_id,kind,request_id,request_json,receipt_json,received_at) VALUES(1,41,'create','create','{}',?,?)").run(JSON.stringify(receipt), at);
    db.query("INSERT INTO invoice_work_attempts(id,work_id,trigger_kind,trigger_request_id,created_at) VALUES(1,41,'create','create',?)").run(at);
    db.query("INSERT INTO invoice_work_attempt_stop_requests VALUES(41,1,'stop','{}','{}',?)").run(at);
    db.query("INSERT INTO invoice_work_model_bindings VALUES(41,1,'test-model','{}',?)").run(at);
  } finally { await result.data.close(); }
  return databaseFile;
}

const database = process.env.FM_TEST_DB;
const live = test.skipIf(!database);
live('the Authority commits one revision and one receipt for each authorized request', async () => {
  if (!database || !/^flowmate_pa_test_[a-f0-9]{12}$/.test(database)) throw Error('isolated database required');
  const options = { adapter: 'postgres' as const, hostname: '127.0.0.1', port: 54321, database, max: 3, connectionTimeout: 3 };
  const migration = new SQL({ ...options, username: database + '_migrator', password: process.env.FM_TEST_MIGRATOR! });
  const sql = new SQL({ ...options, username: database + '_app', password: process.env.FM_TEST_PASS! });
  const instanceId = randomUUID(), workspaceId = randomUUID(), other = randomUUID();
  const scope = { orgId: 'org', userId: 'owner', roles: ['member'] };
  const request = { workId: 41, itemId: 1, todoId: 1, expectedRevision: 0, requestId: 'original', text: 'one', materials: [] };
  try {
    await migrateAuthority(migration, database);
    const copy = await oldBusinessCopy();
    for (const workspace of [workspaceId, other])
      await importOfflineWork(migration, { instanceId, workspaceId: workspace, scope }, copy, 41);
    await migration.begin(async tx => {
      await tx.unsafe('SET LOCAL ROLE ' + database + '_owner');
      expect(await tx`SELECT * FROM pa.model_bindings JOIN pa.stop_requests USING(instance_id,workspace_id,work_id)
        WHERE model_id='test-model' AND request_id='stop'`).toHaveLength(2);
    });
    const notifications: number[] = [];
    const store = await createAuthorityStore(sql, { instanceId, workspaceId, scope }, revision => { notifications.push(revision); });
    const commit = (input: typeof request) => store.commitCommand(scope, workspaceId, input);
    const foreign = await createAuthorityStore(sql, { instanceId: randomUUID(), workspaceId, scope });
    await expect(foreign.commitCommand(scope, workspaceId, request)).rejects.toThrow('scope_denied');
    await expect(importOfflineWork(migration, { instanceId, workspaceId, scope }, copy, 41)).rejects.toThrow();
    expect((await store.queryOperation(scope, workspaceId, 41, 'create'))?.revision).toBe(0);
    await expect(store.commitCommand(scope, other, request)).rejects.toThrow('scope');
    await expect(store.commitCommand({ ...scope, userId: 'other' }, workspaceId, request)).rejects.toThrow('scope');
    const result = await commit(request);
    expect(result.revision).toBe(1);
    expect(await commit(request)).toEqual(result);
    expect(await store.queryOperation(scope, workspaceId, 41, 'original')).toEqual(result);
    await expect(commit({ ...request, text: 'changed' })).rejects.toThrow('request_conflict');
    const second = await createAuthorityStore(sql, { instanceId, workspaceId: other, scope });
    expect(await second.queryOperation(scope, other, 41, 'original')).toBeNull();
    expect((await second.commitCommand(scope, other, request)).revision).toBe(1);
    expect(notifications).toEqual([1]);
    expect(await sql`select * from pa.operations`).toHaveLength(0);
    await expect(commit({ ...request, requestId: 'rollback', expectedRevision: 1, todoId: 99 })).rejects.toThrow('todo_unavailable');
    expect(await store.queryOperation(scope, workspaceId, 41, 'rollback')).toBeNull();
    await expect(store.commitCommand(scope, workspaceId, { ...request, expectedRevision: 1, requestId: 'bad-file',
      materials: [{ id: 1, version: 'wrong' }] })).rejects.toThrow('source_unavailable');
    const races = await Promise.allSettled(['first','second'].map(requestId => commit({ ...request, requestId, expectedRevision: 1 })));
    expect(races.filter(r => r.status === 'fulfilled')).toHaveLength(1);
    expect(races.filter(r => r.status === 'rejected').map(r => r.reason.message)).toEqual(['revision_conflict']);
    expect(notifications).toEqual([1,2]);

    // The server commits, but this isolated test client never receives the command completion.
    let dropped = 0;
    const relay = createServer(client => {
      const backend = createConnection(options.port, options.hostname);
      client.pipe(backend);
      client.on('error', () => backend.destroy());
      client.on('close', () => backend.destroy());
      backend.on('error', () => client.destroy());
      backend.on('data', data => {
        if (data.includes(Buffer.from('COMMIT\0'))) { dropped++; client.destroy(); backend.destroy(); }
        else client.write(data);
      });
    });
    relay.listen(0, '127.0.0.1');
    await once(relay, 'listening');
    const address = relay.address();
    if (!address || typeof address === 'string') throw Error('loopback_required');
    const interrupted = new SQL({ ...options, port: address.port, max: 1, username: database + '_app', password: process.env.FM_TEST_PASS! });
    const lost = { ...request, expectedRevision: 2, requestId: 'lost' };
    try {
      const isolated = await createAuthorityStore(interrupted, { instanceId, workspaceId, scope });
      await expect(isolated.commitCommand(scope, workspaceId, lost)).rejects.toThrow();
      expect(dropped).toBe(1);
    } finally { await interrupted.close(); relay.close(); }
    const recovered = await store.queryOperation(scope, workspaceId, 41, 'lost');
    if (!recovered) throw Error('receipt_missing');
    expect(recovered?.revision).toBe(3);
    expect(await commit(lost)).toEqual(recovered);
    const decision = { workId: 41, itemId: 1, requestId: 'decision', expectedRevision: 3,
      decision: { kind: 'excluded' as const, reason: 'duplicate' } };
    const decided = await store.commitCommand(scope, workspaceId, decision);
    expect(await store.commitCommand(scope, workspaceId, decision)).toEqual(decided);
    expect(notifications).toEqual([1,2,4]);
    await migration.begin(async tx => {
      await tx.unsafe('SET LOCAL ROLE ' + database + '_owner');
      expect(await tx`SELECT * FROM pa.events WHERE workspace_id=${workspaceId}`).toHaveLength(4);
      expect(await tx`SELECT * FROM pa.inputs WHERE workspace_id=${workspaceId}`).toHaveLength(3);
    });
    const pooled = await Promise.all([sql.reserve(),sql.reserve(),sql.reserve()]);
    try {
      for (const connection of pooled) expect(await connection`SELECT * FROM pa.works`).toHaveLength(0);
    } finally { await Promise.all(pooled.map(connection => connection.release())); }
    const transactions: number[] = [], waits: number[] = [];
    for (let i = 0; i < 20; i++) {
      const start = performance.now();
      const value = await second.commitCommand(scope, other, { ...request, requestId: 'sample-' + i, expectedRevision: i + 1 });
      expect(value.revision).toBe(i + 2);
      transactions.push(Math.round((performance.now() - start) * 100) / 100);
      const blocked = Promise.withResolvers<void>();
      const held = sql.begin(async tx => {
        await tx`SELECT set_config('pa.instance',${instanceId},true), set_config('pa.workspace',${other},true)`;
        await tx`SELECT work_id FROM pa.works WHERE work_id=41 FOR UPDATE`;
        blocked.resolve();
        await Bun.sleep(10);
      });
      await Promise.race([held, blocked.promise]);
      const readStart = performance.now();
      const record = await second.queryOperation(scope, other, 41, 'sample-' + i);
      waits.push(Math.round((performance.now() - readStart) * 100) / 100);
      await held;
      expect(record).toEqual(value);
    }
    console.log(JSON.stringify({ transactions, waits }));
  } finally { await Promise.all([sql.close(), migration.close()]); }
}, 60_000);
