import { expect, test } from 'bun:test';
import { existsSync, readFileSync } from 'node:fs';
import { Database } from 'bun:sqlite';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { BACKGROUND_CONTEXT as ctx } from '@earendil-works/chord/context';
import { createModels, InMemoryCredentialStore, InMemoryModelsStore } from '@earendil-works/pi-ai';
import { createRegistry, defineTask, Harness, type ConversationId } from '@earendil-works/pi-durable';
import { ok, type Result } from '@flowmate/contracts';
import { openCloudRuntimeStore } from '../../apps/cloud-runtime-storage.ts';
import { createDurableRuntime } from '../../packages/runtime-durable/src/runtime.ts';
import { mkdtempSync } from '../support/resources.ts';

function need<T>(result: Result<T>): T { if (!result.ok) throw Error(result.error.code); return result.data; }
const workspaceId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const owner = (cloudRuntimeId: string, workId: number, sessionId: number) => ({ workspaceId, cloudRuntimeId, workId, sessionId });
const first = owner('11111111-1111-4111-8111-111111111111', 1, 11);
const instance = '22222222-2222-4222-8222-222222222222';
const options = { readApiKey: () => undefined, verifyModelUse: () => ok(undefined), reserveModelRequest: () => ok(undefined) };
const task = defineTask<{}, {phase:'wait'}, null>({ name: 'controlled.restart', version: 1,
  initial: () => ({ phase: 'wait' }), phases: { wait: async () => {} }, abort: async () => {} });
const models = () => createModels({ credentials: new InMemoryCredentialStore(), modelsStore: new InMemoryModelsStore(),
  authContext: { env: async () => undefined, fileExists: async () => false } });

async function prepare(count: number, tasks: number) {
  const root = mkdtempSync(join(tmpdir(), 'fm053-'));
  const store = need(await openCloudRuntimeStore(root, instance, () => true));
  const file = join(root, 'sessions', first.cloudRuntimeId, 'runtime.sqlite');
  try {
    expect((await store.inspectNative(first, 2, true)).ok).toBe(false);
    expect(existsSync(file)).toBe(false);
    let session = need(await store.openSession(first, true));
    const runtime = need(await createDurableRuntime({ ...options, storage: session.storage }));
    const ids: ConversationId[] = [];
    for (let i = 1; i <= count; i++) {
      const opened = need(await runtime.openConversation({ workId: first.workId, sessionId: first.sessionId, itemId: i }));
      ids.push(opened.nativeConversationId as ConversationId);
    }
    need(await runtime.close()); need(await session.close());
    session = need(await store.openSession(first, false));
    const harness = await Harness.open(session.storage, { models: models(), registry: createRegistry() }, ctx);
    await harness.commit(async tx => {
      for (const conversationId of ids)
        await tx.createSubmission({ type: 'input', conversationId, requestId: JSON.stringify([1, 'request-' + conversationId]), status: 'queued' });
      for (let i = 0; i < tasks; i++)
        await tx.createTask(task, {}, { conversationId: ids[i % count]!, ownership: { kind: 'conversation' } });
    }, ctx);
    await harness.close(ctx); need(await session.close());
    return { root, file, store };
  } catch (error) { await store.close(); throw error; }
}

test('inspect the entire native volume before opening a scheduler, including the second page of each record kind', async () => {
  const { store, root, file } = await prepare(101, 257);
  try {
    const before = readFileSync(file);
    const started = performance.now();
    const report = need(await store.inspectNative(first, 2, true));
    console.log('native scan ms', (performance.now() - started).toFixed(3));
    expect(report).toMatchObject({ valid: true, conversations: 101, submissions: 101, tasks: 257, pendingEffects: 0 });
    expect(readFileSync(file).equals(before)).toBe(true);
    expect((await store.inspectNative(first, 1, true)).ok).toBe(false);
    expect((await store.inspectNative(first, 2, false)).ok).toBe(false);
    expect((await store.inspectNative({ ...first, workId: 2 }, 2, true)).ok).toBe(false);
    expect((await openCloudRuntimeStore(root, instance)).ok).toBe(false);
    for (const change of [
      'UPDATE fm_durable_tasks SET conversation_id=99999 WHERE id=(SELECT max(id) FROM fm_durable_tasks)',
      'UPDATE fm_durable_submissions SET conversation_id=99999 WHERE id=(SELECT max(id) FROM fm_durable_submissions)',
      "UPDATE fm_durable_durable_metadata SET next_id='2'",
      'UPDATE fm_durable_durable_metadata SET next_seq=1',
      "UPDATE fm_durable_record_ids SET record_type='entry' WHERE id=(SELECT max(id) FROM fm_durable_tasks)",
      "UPDATE fm_durable_durable_schema SET version=1",
      'DELETE FROM fm_durable_document_revisions WHERE document_id=(SELECT max(id) FROM fm_durable_documents)',
      'DROP TABLE fm_durable_entries',
      "DROP TRIGGER cloud_binding_state_forward; UPDATE flowmate_cloud_binding SET state='allocated'",
    ]) {
      const db = new Database(file);
      try { db.exec(change); } finally { db.close(); }
      const corrupt = readFileSync(file);
      expect((await store.inspectNative(first, 2, true)).ok).toBe(false);
      expect((await store.openSession(first, false)).ok).toBe(false);
      expect(readFileSync(file).equals(corrupt)).toBe(true);
      await Bun.write(file, before);
    }
  } finally { need(await store.close()); }
  const foreign = need(await openCloudRuntimeStore(root, workspaceId));
  try {
    expect((await foreign.inspectNative(first, 2, true)).ok).toBe(false);
    expect((await foreign.listBindings()).ok).toBe(false);
    expect(await foreign.openSession(first, false)).toMatchObject({ ok: false, error: { code: 'execution_locked' } });
  }
  finally { need(await foreign.close()); }
}, 30_000);

test('only an authorized open counts interrupted checkpoints and excludes abort requests from parking', async () => {
  const { store, file } = await prepare(1, 7);
  try {
    const db = new Database(file);
    const all = db.query<{id:number;record:string}, []>('SELECT id,record FROM fm_durable_tasks ORDER BY id').all();
    const checkpoint = { phase: 'wait', position: 14 }, outcome = { status: 'completed', result: null };
    const states = [{status:'running',checkpoint}, {status:'running',checkpoint}, {status:'waiting',checkpoint,on:[all[0]!.id],policy:'allSettled'},
      {status:'sleeping',checkpoint,until:Date.now()+60000}, {status:'completing',outcome}, {status:'terminal',outcome}, {status:'pending',checkpoint}];
    try {
      all.forEach((row, index) => {
        const value = { ...JSON.parse(row.record), state: states[index], abortRequested: index === 1, ...(index < 2 ? { restarts: 4 } : {}) };
        db.query('UPDATE fm_durable_tasks SET status=?,abort_requested=?,record=? WHERE id=?')
          .run(value.state.status, Number(value.abortRequested), JSON.stringify(value), row.id);
      });
    } finally { db.close(); }
    expect(need(await store.inspectNative(first, 2, true))).toMatchObject({ parked: 0, abortRequested: 1 });
    const session = need(await store.openSession(first, false));
    const refused = await createDurableRuntime({ ...options, storage: session.storage, executionPermitted: () => false });
    expect(refused.ok).toBe(false);
    const before = await session.storage.task(all[0]!.id as import('@earendil-works/pi-durable').TaskId, ctx);
    expect(before?.state.status).toBe('running');
    const runtime = need(await createDurableRuntime({ ...options, storage: session.storage, executionPermitted: () => true }));
    need(await runtime.close()); need(await session.close());
    expect(need(await store.inspectNative(first, 2, true))).toMatchObject({ parked: 1, abortRequested: 1 });
    const read = new Database(file, { readonly: true });
    try {
      const saved = read.query<{record:string}, []>('SELECT record FROM fm_durable_tasks ORDER BY id').all().map(r => JSON.parse(r.record));
      expect(saved[0]).toMatchObject({ restarts: 5, state: {status:'pending',checkpoint} });
      expect(saved[1]).toMatchObject({ restarts: 5, abortRequested: true });
      expect(saved.slice(2).map(r => r.state)).toEqual([states[2], states[3], { status: 'terminal', outcome }, states[5], states[6]]);
    } finally { read.close(); }
  } finally { await store.close(); }
});
