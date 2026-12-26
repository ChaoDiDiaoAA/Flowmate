import { SQL } from 'bun';
import { randomUUID } from 'node:crypto';
import { migrateAuthority } from '../../packages/core/src/storage/self-hosted/migration.ts';
import { migrateControl, controlStorage } from '../../apps/pa-control/postgres.ts';
import { migrateDispatch } from '../../packages/core/src/self-hosted/dispatch/claims.ts';
import { createHostedQueue } from '../../apps/cloud-queue-authority.ts';
import { expect, test } from 'bun:test';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { BACKGROUND_CONTEXT } from '@earendil-works/chord/context';
import { createModels, InMemoryCredentialStore, InMemoryModelsStore } from '@earendil-works/pi-ai';
import { createRegistry, Harness, InboxDoc, MemoryStorage, type ConversationId, type SubmissionId } from '@earendil-works/pi-durable';
import { appError, fail, matchesCloudQueueReceipt, ok, type Result } from '@flowmate/contracts';
import { openCloudRuntimeStore } from '../../apps/cloud-runtime-storage.ts';
import { createCloudRuntimeRouter } from '../../apps/cloud-runtime-router.ts';
import { createDurableRuntime } from '../../packages/runtime-durable/src/runtime.ts';
import { createDurableQueueController } from '../../packages/runtime-durable/src/queue.ts';
import { mkdtempSync } from '../support/resources.ts';

function need<T>(result: Result<T>): T { if (!result.ok) throw Error(result.error.code); return result.data; }
const binding = { workspaceId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', cloudRuntimeId: '11111111-1111-4111-8111-111111111111', workId: 1, sessionId: 11 };
const owner = { workId: binding.workId, sessionId: binding.sessionId, attemptId: 7 };
const models = () => createModels({ credentials: new InMemoryCredentialStore(), modelsStore: new InMemoryModelsStore() });

test('queue controls and their receipts stay with the original invoice conversation', async () => {
  const harness = await Harness.open(new MemoryStorage(), { models: models(), registry: createRegistry() }, BACKGROUND_CONTEXT);
  const first = { ...owner, itemId: 101 }, second = { ...owner, itemId: 102 };
  try {
    const [a, b] = await harness.commit(async tx => Promise.all([
      tx.createConversation({ ownership: { kind: 'ownerless' } }), tx.createConversation({ ownership: { kind: 'ownerless' } }),
    ]), BACKGROUND_CONTEXT);
    const ids = await harness.commit(async tx => {
      const values: SubmissionId[] = [];
      for (const [conversation, target, requestId] of [[a!, first, 'first'], [b!, second, 'second']] as const) {
        const submission = await tx.createSubmission({ type: 'input', conversationId: conversation.id, status: 'queued',
          requestId: JSON.stringify([target.attemptId, requestId]) });
        const inbox = await tx.doc(InboxDoc, conversation.id);
        inbox.items.push({ id: submission.id, mode: 'followUp', content: requestId,
          entry: { kind: 'flowmate.input', data: { ...target, requestId, inputText: requestId } } });
        values.push(submission.id);
      }
      return values;
    }, BACKGROUND_CONTEXT);
    const queue = createDurableQueueController({ harness, resolve: async target =>
      target.itemId === first.itemId ? a!.id : target.itemId === second.itemId ? b!.id : undefined });
    const view = need(await queue.read(first));
    expect(view.items.map(item => item.submissionId)).toEqual([ids[0]]);
    const command = { ...first, controlRequestId: 'item-cancel', expectedVersion: view.version,
      action: { kind: 'cancel' as const, submissionId: ids[0]! } };
    const receipt = need(await queue.apply(command));
    expect(receipt).toMatchObject({ itemId: first.itemId, status: 'applied' });
    expect(need(await queue.queryControl({ ...first, controlRequestId: command.controlRequestId }))).toEqual(receipt);
    expect(matchesCloudQueueReceipt(command, { ...receipt, itemId: second.itemId })).toBe(false);
    const other = need(await queue.read(second));
    expect(need(await queue.apply({ ...second, controlRequestId: 'foreign-cancel', expectedVersion: other.version,
      action: { kind: 'cancel', submissionId: ids[0]! } })).status).toBe('conflict');
    expect(need(await queue.read(second)).items.map(item => item.submissionId)).toEqual([ids[1]]);
    await harness.commit(async tx => {
      const submission = await tx.createSubmission({ type: 'input', conversationId: a!.id, status: 'queued',
        requestId: JSON.stringify([first.attemptId, 'foreign-item']) });
      (await tx.doc(InboxDoc, a!.id)).items.push({ id: submission.id, mode: 'followUp', content: 'foreign',
        entry: { kind: 'flowmate.input', data: { ...second, requestId: 'foreign-item', inputText: 'foreign' } } });
    }, BACKGROUND_CONTEXT);
    expect(await queue.read(first)).toMatchObject({ ok: false, error: { code: 'state_conflict' } });
  } finally { await harness.close(BACKGROUND_CONTEXT); }
});

test('queue controls preserve internal writes, original requests and the same receipt after reopen', async () => {
  const root = mkdtempSync(join(tmpdir(), 'flowmate-cloud-queue-')), store = need(await openCloudRuntimeStore(root));
  let session = need(await store.openSession(binding, true));
  const initial = need(await createDurableRuntime({ storage: session.storage, readApiKey: () => undefined,
    verifyModelUse: () => ok(undefined), reserveModelRequest: () => ok(undefined) }));
  const conversationId = need(await initial.openConversation({ workId: owner.workId, sessionId: owner.sessionId })).nativeConversationId as ConversationId;
  need(await initial.close()); need(await session.close()); session = need(await store.openSession(binding, false));
  let harness = await Harness.open(session.storage, { models: models(), registry: createRegistry() }, BACKGROUND_CONTEXT);
  try {
    const ids = await harness.commit(async tx => {
      const inbox = await tx.doc(InboxDoc, conversationId), results: SubmissionId[] = [];
      for (const [requestId, text] of [['first', 'Original first'], ['second', 'Original second']] as const) {
        const submission = await tx.createSubmission({ type: 'input', conversationId, status: 'queued', requestId: JSON.stringify([owner.attemptId, requestId]) });
        inbox.items.push({ id: submission.id, mode: 'followUp', content: text, entry: { kind: 'flowmate.input', data: { ...owner, requestId,
          configName: 'controlled', configRevision: 1, thinkingLevel: 'off', inputText: text } } });
        results.push(submission.id);
        if (requestId === 'first') {
          const write = await tx.createSubmission({ type: 'write', conversationId, status: 'queued', requestId: 'internal-write' });
          inbox.items.push({ id: write.id, mode: 'write', entry: { kind: 'controlled.internal', data: { preserved: true } } });
          results.push(write.id);
        }
      }
      return results;
    }, BACKGROUND_CONTEXT);
    let queue = createDurableQueueController({ harness, resolve: async () => conversationId });
    const before = need(await queue.read(owner));
    expect(before.items.map(item => item.submissionId)).toEqual([ids[0], ids[2]]);
    const request = { ...owner, controlRequestId: 'original-reorder', expectedVersion: before.version,
      action: { kind: 'reorder' as const, submissionIds: [ids[2]!, ids[0]!] } };
    const receipt = need(await queue.apply(request)); expect(receipt.status).toBe('applied');
    expect(need(await queue.apply(request))).toEqual(receipt);
    expect(await queue.apply({ ...request, action: { kind: 'reorder', submissionIds: [ids[0]!, ids[2]!] } })).toMatchObject({ ok: false });
    expect((await harness.snapshot(InboxDoc, conversationId, BACKGROUND_CONTEXT))!.items.map(item => item.id)).toEqual([ids[2], ids[1], ids[0]]);
    await harness.close(BACKGROUND_CONTEXT); need(await session.close()); session = need(await store.openSession(binding, false));
    harness = await Harness.open(session.storage, { models: models(), registry: createRegistry() }, BACKGROUND_CONTEXT);
    queue = createDurableQueueController({ harness, resolve: async () => conversationId });
    expect(need(await queue.queryControl({ ...owner, controlRequestId: request.controlRequestId }))).toEqual(receipt);
    const current = need(await queue.read(owner));
    const edit = need(await queue.apply({ ...owner, controlRequestId: 'original-edit', expectedVersion: current.version,
      action: { kind: 'edit', submissionId: ids[0]!, content: 'Authorized revised first' } }));
    expect(edit.status).toBe('applied');
    const item = (await harness.snapshot(InboxDoc, conversationId, BACKGROUND_CONTEXT))!.items.find(value => value.id === ids[0]);
    expect(item).toMatchObject({ content: 'Authorized revised first', entry: { data: { inputText: 'Original first' } } });
    const changed = need(await queue.read(owner));
    await harness.commit(async tx => { const inbox = await tx.doc(InboxDoc, conversationId);
      const index = inbox.items.findIndex(value => value.id === ids[2]); inbox.items.splice(index, 1);
      tx.settleSubmission(ids[2]!, { status: 'unanswered', reason: 'controlled-placement-race' }); }, BACKGROUND_CONTEXT);
    const conflict = need(await queue.apply({ ...owner, controlRequestId: 'stale-reorder', expectedVersion: changed.version,
      action: { kind: 'reorder', submissionIds: [ids[0]!, ids[2]!] } }));
    expect(conflict.status).toBe('conflict');
    expect((await harness.snapshot(InboxDoc, conversationId, BACKGROUND_CONTEXT))!.items.map(value => value.id)).toEqual([ids[1], ids[0]]);
    const refreshed = need(await queue.read(owner));
    const mode = need(await queue.apply({ ...owner, controlRequestId: 'original-steer', expectedVersion: refreshed.version,
      action: { kind: 'mode', submissionId: ids[0]!, mode: 'steer' } }));
    expect(mode.status).toBe('applied'); expect(need(await queue.read(owner)).items[0]?.mode).toBe('steer');
    const cancelled = need(await queue.apply({ ...owner, controlRequestId: 'original-cancel', expectedVersion: mode.version,
      action: { kind: 'cancel', submissionId: ids[0]! } }));
    expect(cancelled.status).toBe('applied');
    expect(await harness.commit(tx => tx.submissionByRequest(conversationId, JSON.stringify([owner.attemptId, 'first'])), BACKGROUND_CONTEXT))
      .toMatchObject({ status: 'unanswered', reason: 'cloud-queue-cancelled' });
    expect((await harness.snapshot(InboxDoc, conversationId, BACKGROUND_CONTEXT))!.items.map(value => value.id)).toEqual([ids[1]]);
  } finally { await harness.close(BACKGROUND_CONTEXT); need(await session.close()); need(await store.close()); }
}, 15_000);

test('Runtime router reauthorizes the original queue before applying a control', async () => {
  const root = mkdtempSync(join(tmpdir(), 'flowmate-cloud-queue-router-')), store = need(await openCloudRuntimeStore(root));
  let session = need(await store.openSession(binding, true));
  const options = { readApiKey: () => undefined, verifyModelUse: () => ok(undefined), reserveModelRequest: () => ok(undefined) };
  const initial = need(await createDurableRuntime({ ...options, storage: session.storage }));
  const conversationId = need(await initial.openConversation({ workId: owner.workId, sessionId: owner.sessionId })).nativeConversationId as ConversationId;
  need(await initial.close()); need(await session.close()); session = need(await store.openSession(binding, false));
  const harness = await Harness.open(session.storage, { models: models(), registry: createRegistry() }, BACKGROUND_CONTEXT);
  const submissionId = await harness.commit(async tx => {
    const inbox = await tx.doc(InboxDoc, conversationId), submission = await tx.createSubmission({ type: 'input', conversationId,
      status: 'queued', requestId: JSON.stringify([owner.attemptId, 'original']) });
    inbox.items.push({ id: submission.id, mode: 'followUp', content: 'Original input', entry: { kind: 'flowmate.input',
      data: { ...owner, requestId: 'original', configName: 'controlled', configRevision: 1, thinkingLevel: 'off', inputText: 'Original input' } } });
    return submission.id;
  }, BACKGROUND_CONTEXT);
  await harness.close(BACKGROUND_CONTEXT); need(await session.close());
  let allowed = true;
  const router = createCloudRuntimeRouter({ store, runtimeOptions: options, authorize: () => allowed
    ? ok({ binding, state: 'ready' as const, nativeConversationId: conversationId })
    : fail(appError('cloud_access_denied', 'runtime', 'Controlled denial.')) });
  try {
    const before = need(await router.queue.read(owner));
    const command = { ...owner, controlRequestId: 'original-cancel', expectedVersion: before.version,
      action: { kind: 'cancel' as const, submissionId } };
    allowed = false; expect(await router.queue.apply(command)).toMatchObject({ ok: false, error: { code: 'cloud_access_denied' } });
    allowed = true; expect(need(await router.queue.read(owner)).items).toHaveLength(1);
    expect(need(await router.queue.apply(command)).status).toBe('applied');
    expect(need(await router.queue.queryControl({ ...owner, controlRequestId: command.controlRequestId }))).toMatchObject({ status: 'applied' });
    expect(need(await router.queue.read(owner)).items).toHaveLength(0);
  } finally { need(await router.close()); need(await store.close()); }
}, 15_000);

test('an authorized running phase can enqueue one original steer or follow-up without starting a new phase', async () => {
  const root = mkdtempSync(join(tmpdir(), 'flowmate-cloud-queue-input-')), store = need(await openCloudRuntimeStore(root));
  let session = need(await store.openSession(binding, true));
  const initial = need(await createDurableRuntime({ storage: session.storage, readApiKey: () => undefined,
    verifyModelUse: () => ok(undefined), reserveModelRequest: () => ok(undefined) }));
  const conversationId = need(await initial.openConversation({ workId: owner.workId, sessionId: owner.sessionId })).nativeConversationId as ConversationId;
  need(await initial.close()); need(await session.close()); session = need(await store.openSession(binding, false));
  let harness = await Harness.open(session.storage, { models: models(), registry: createRegistry() }, BACKGROUND_CONTEXT), active = true;
  try {
    let queue = createDurableQueueController({ harness, resolve: async () => conversationId, activePhase: async () => active });
    const before = need(await queue.read(owner));
    const command = { ...owner, controlRequestId: 'original-followup', expectedVersion: before.version,
      action: { kind: 'enqueue' as const, phaseRequestId: 'original-phase', mode: 'followUp' as const, content: 'Check the original total.' } };
    const receipt = need(await queue.apply(command)); expect(receipt).toMatchObject({ status: 'applied', submissionId: expect.any(Number) });
    expect(need(await queue.apply(command))).toEqual(receipt);
    expect(await queue.apply({ ...command, action: { ...command.action, content: 'Different original.' } })).toMatchObject({ ok: false });
    expect(need(await queue.read(owner)).items).toMatchObject([{ submissionId: receipt.submissionId, requestId: 'original-phase',
      mode: 'followUp', content: 'Check the original total.' }]);
    active = false;
    const denied = need(await queue.apply({ ...command, controlRequestId: 'late-steer', expectedVersion: receipt.version,
      action: { ...command.action, mode: 'steer', content: 'Too late.' } }));
    expect(denied.status).toBe('conflict'); expect(denied.submissionId).toBeUndefined();
    await harness.close(BACKGROUND_CONTEXT); need(await session.close()); session = need(await store.openSession(binding, false));
    harness = await Harness.open(session.storage, { models: models(), registry: createRegistry() }, BACKGROUND_CONTEXT);
    queue = createDurableQueueController({ harness, resolve: async () => conversationId, activePhase: async () => false });
    expect(need(await queue.queryControl({ ...owner, controlRequestId: command.controlRequestId }))).toEqual(receipt);
    expect(need(await queue.read(owner)).items).toHaveLength(1);
  } finally { await harness.close(BACKGROUND_CONTEXT); need(await session.close()); need(await store.close()); }
}, 15_000);

test('the hundredth input can be reordered and a rejected overflow never changes the native queue', async () => {
  const harness = await Harness.open(new MemoryStorage(), { models: models(), registry: createRegistry() }, BACKGROUND_CONTEXT);
  try {
    const invoice = { ...owner, itemId: 11 };
    const conversation = await harness.commit(tx => tx.createConversation({ ownership: { kind: 'ownerless' } }), BACKGROUND_CONTEXT);
    const queue = createDurableQueueController({ harness, resolve: async () => conversation.id, activePhase: async () => true });
    const enqueue = (index: number, expectedVersion: number, content: string) => ({ ...invoice, expectedVersion,
      controlRequestId: 'input-' + index, action: { kind: 'enqueue' as const, phaseRequestId: 'phase',
        mode: index % 2 ? 'steer' as const : 'followUp' as const, content } });
    const limit = '票'.repeat(7333) + 'x';
    let version = need(await queue.read(invoice)).version;
    expect(await queue.apply(enqueue(0, version, limit + 'x'))).toMatchObject({ ok: false });
    for (let index = 0; index < 100; index++) {
      const receipt = need(await queue.apply(enqueue(index, version, index === 0 ? limit : String(index))));
      expect(receipt.status).toBe('applied');
      version = receipt.version;
    }
    const full = need(await queue.read(invoice));
    const ids = full.items.map(item => item.submissionId).reverse();
    const command = { ...invoice, expectedVersion: version, controlRequestId: 'reorder',
      action: { kind: 'reorder' as const, submissionIds: ids } };
    expect(await queue.apply({ ...command, action: { kind: 'reorder', submissionIds: [ids[0]!, ids[0]!] } })).toMatchObject({ ok: false });
    const receipt = need(await queue.apply(command));
    expect(receipt.status).toBe('applied');
    expect(need(await queue.apply(command))).toEqual(receipt);
    const extra = enqueue(100, receipt.version, 'extra');
    const refused = need(await queue.apply(extra));
    expect(refused).toMatchObject({ status: 'conflict', version: receipt.version });
    expect(refused.submissionId).toBeUndefined();
    expect(need(await queue.queryControl({ ...invoice, controlRequestId: extra.controlRequestId }))).toEqual(refused);
    expect(need(await queue.read(invoice)).items).toEqual([...full.items].reverse());
  } finally { await harness.close(BACKGROUND_CONTEXT); }
}, 30000);

const database = process.env.FM_TEST_DB;
test.skipIf(!database)('a reconnect records the original Pi reply in PostgreSQL without injecting another input', async () => {
  const instanceId = randomUUID(), workspaceId = randomUUID();
  if (!database || !/^flowmate_pa_test_[a-f0-9]{12}$/.test(database)) throw Error('test database required');
  const connection = { adapter: 'postgres' as const, hostname: process.platform==='linux'?'host.docker.internal':'127.0.0.1', port:54321, database, max: 3 };
  const migration = new SQL({ ...connection, username: database + '_migrator', password: process.env.FM_TEST_MIGRATOR! });
  const sql = new SQL({ ...connection, username: database + '_app', password: process.env.FM_TEST_PASS! });
  const caller = { instanceId, workspaceId, userId: 'operator' };
  const invoice = {workId:41,itemId:1,attemptId:3,sessionId:12};
  const store = need(await openCloudRuntimeStore(mkdtempSync(join(tmpdir(),'flowmate-hosted-queue-'))));
  const location = { ...binding, workspaceId, workId: invoice.workId, sessionId: invoice.sessionId };
  let session = need(await store.openSession(location, true));
  const initial = need(await createDurableRuntime({ storage: session.storage, readApiKey: () => undefined,
    verifyModelUse: () => ok(undefined), reserveModelRequest: () => ok(undefined) }));
  const conversationId = need(await initial.openConversation({workId:41, sessionId:12, itemId:1})).nativeConversationId as ConversationId;
  need(await initial.close());
  need(await session.close());
  session = need(await store.openSession(location, false));
  const open = () => Harness.open(session.storage, {models:models(),registry:createRegistry()}, BACKGROUND_CONTEXT);
  let harness = await open();
  try {
    await migrateAuthority(migration,database);
    await migrateControl(migration,database,caller);
    await migrateDispatch(migration,database);
    const db = await controlStorage(sql,caller);
    await migration.begin(async tx=>{
      await tx.unsafe('SET LOCAL ROLE '+database+'_owner');
      const ids=tx`${instanceId},${workspaceId},41`;
      await tx`INSERT INTO pa.works VALUES(${ids},'team','operator',8,'open','{"current_attempt_id":3}')`;
      await tx`INSERT INTO pa.items VALUES(${ids},1,'unresolved','{}',null)`;
      await tx`INSERT INTO pa.attempts VALUES(${ids},3,'{"run_id":12}')`;
      await tx`INSERT INTO pa.dispatches(instance_id,workspace_id,work_id,dispatch_id,item_id,attempt_id,revision,
        request_id,query,valid_until,state,native_conversation_id,native_submission_id)
        VALUES(${ids},17,1,3,8,'P17','{"sessionId":12}',now()+interval '1 hour','linked',${conversationId},1)`;
    });
    let calls=0;
    const controller=()=>createDurableQueueController({harness,resolve:async target=>target.itemId===1?conversationId:undefined,activePhase:async()=>true});
    let native=controller();
    const connect=()=>createHostedQueue({db,caller,orgId:'team',authorize:async()=>ok(undefined),runtime:{...native,
      async apply(command){
        calls++;
        const reply=await native.apply(command);
        if(command.action.kind==='reorder')throw Error('lost reply');
        return reply;
      }}});
    const queue=connect();
    const view=need(await queue.read(invoice));
    expect(view.activePhaseRequestId).toBe('P17');
    const first=need(await queue.apply({...invoice,controlRequestId:'first',expectedVersion:view.version,
      action:{kind:'enqueue',mode:'steer',phaseRequestId:'P17',content:'Check tax.'}}));
    const second=need(await queue.apply({...invoice,controlRequestId:'second',expectedVersion:first.version,
      action:{kind:'enqueue',mode:'followUp',phaseRequestId:'P17',content:'Check total.'}}));
    const key={...invoice,controlRequestId:'reorder'};
    const command={...key,expectedVersion:second.version,
      action:{kind:'reorder' as const,submissionIds:[second.submissionId!,first.submissionId!]}};
    expect(await queue.apply(command)).toMatchObject({ok:false,error:{code:'operation_result_unknown'}});
    await harness.close(BACKGROUND_CONTEXT);
    need(await session.close());
    session=need(await store.openSession(location,false));
    harness=await open();
    native=controller();
    const resumed=connect();
    expect((await resumed.queryControl({...key,itemId:2})).ok).toBe(false);
    const reply=need(await resumed.queryControl(key));
    if(!reply)throw Error('missing original receipt');
    expect(reply).toMatchObject({status:'applied',version:second.version+1});
    const foreign = { ...command, controlRequestId:'foreign', entryId:second.submissionId };
    expect((await resumed.apply(foreign)).ok).toBe(false);
    expect(need(await resumed.apply(command))).toEqual(reply);
    expect((await resumed.apply({...command,expectedVersion:0})).ok).toBe(false);
    expect(need(await resumed.read(invoice)).items.map(i=>[i.mode,i.content])).toEqual([
      ['followUp','Check total.'],['steer','Check tax.']]);
    expect(calls).toBe(3);
    expect(await db.transaction(async tx=>(await tx`SELECT * FROM pa.operations WHERE receipt->>'status'='applied'`).length)).toBe(3);
  } finally {
    await harness.close(BACKGROUND_CONTEXT);
    need(await session.close());
    need(await store.close());
    await Promise.all([sql.close(),migration.close()]);
  }
},30000);
