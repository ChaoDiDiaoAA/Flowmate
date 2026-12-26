import { SQL } from 'bun';
import { randomUUID } from 'node:crypto';
import { hostedResultReceiver } from '../../apps/cloud-native-result-receiver.ts';
import { migrateAuthority } from '../../packages/core/src/storage/self-hosted/migration.ts';
import { migrateControl,controlStorage } from '../../apps/pa-control/postgres.ts';
import { migrateDispatch } from '../../packages/core/src/self-hosted/dispatch/claims.ts';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { BACKGROUND_CONTEXT } from '@earendil-works/chord/context';
import { createModels, InMemoryCredentialStore, InMemoryModelsStore } from '@earendil-works/pi-ai';
import { createRegistry, Harness, type ConversationId } from '@earendil-works/pi-durable';
import { appError, fail, ok, type Result } from '@flowmate/contracts';
import { openCloudRuntimeStore } from '../../apps/cloud-runtime-storage.ts';
import { createDurableRuntime } from '../../packages/runtime-durable/src/runtime.ts';
import { mkdtempSync, waitFor } from '../support/resources.ts';

import {expect,test} from 'bun:test';
import { redeliver, deliveryState } from '../../apps/desktop/renderer/src/cloud-connection-state.ts';
import { type CloudRuntimeStatus } from '@flowmate/contracts';

const address={workId:47,sessionId:12,attemptId:3};
const location={workspaceId:'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',target:{
  host:'example.test',port:22,username:'agent',privateKeyPath:'example',knownHostsPath:'example-hosts'}};
const original={requestId:'phase',nativeSubmissionId:17,itemId:7};
const status:CloudRuntimeStatus={...address,runtimeGeneration:crypto.randomUUID(),observationRevision:4,
  native:{conversationId:11,tasks:[],moreTasks:false,submissions:[],moreSubmissions:false},wake:null,
  results:{nextAfterSubmissionId:null,items:[{...original,attempts:8,nextAt:null,nativeStatus:'done',state:'blocked',blockedReason:'retry_limit'}]}};

test('only an exhausted original result can be retried and a lost acknowledgement triggers a read',async()=>{
  const item=status.results.items[0]!;
  expect(deliveryState({...item,blockedReason:'size_limit'})).toBe('blocked');
  expect(deliveryState({...item,attempts:7})).toBe('blocked');
  let calls=0,reads=0,allowed=false;
  const target={connection:location,address,item,generation:status.runtimeGeneration,revision:4};
  const port={
    current:()=>location,
    canDeliver:()=>allowed,
    async read(){reads++;return calls?{...status,results:{...status.results,items:[{...item,state:'delivered' as const,blockedReason:undefined}]}}:status;},
    async retry(input:unknown){calls++;expect(input).toEqual({...address,...original});throw Error('ack lost');},
  };
  expect(await redeliver(target,port)).toBe('blocked');
  allowed=true;
  expect(await redeliver(target,{...port,current:()=>null})).toBe('blocked');
  expect(await redeliver(target,{...port,current:()=>({...location,workspaceId:crypto.randomUUID()})})).toBe('blocked');
  expect(await redeliver(target,{...port,current:()=>({...location,target:{...location.target,host:'other'}})})).toBe('blocked');
  expect(await redeliver({...target,generation:crypto.randomUUID()},port)).toBe('blocked');
  expect(await redeliver({...target,revision:3},port)).toBe('blocked');
  expect(await redeliver({...target,item:{...item,itemId:8}},port)).toBe('blocked');
  expect(calls).toBe(0);
  reads=0;
  expect(await redeliver(target,port)).toBe('confirmed');
  expect(reads).toBe(2);
  expect(await redeliver(target,port)).toBe('confirmed');
  expect(calls).toBe(1);
});


function need<T>(result: Result<T>): T { if (!result.ok) throw Error(result.error.code); return result.data; }
const workspaceId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const models = () => createModels({ credentials: new InMemoryCredentialStore(), modelsStore: new InMemoryModelsStore(),
  authContext: { env: async () => undefined, fileExists: async () => false } });
const database=process.env.FM_TEST_DB;
test.skipIf(!database)('one PG receipt survives an acknowledgement loss after eight native delivery failures',async()=>{
  const first={workspaceId,workId:47,sessionId:12,cloudRuntimeId:randomUUID()};
  let calls=0;
  const instanceId=randomUUID();
  if (!database || !/^flowmate_pa_test_[a-f0-9]{12}$/.test(database)) throw Error('test database required');
  const connection = { adapter: 'postgres' as const, hostname: process.platform==='linux'?'host.docker.internal':'127.0.0.1', port:54321, database, max: 3 };
  const migration = new SQL({ ...connection, username: database + '_migrator', password: process.env.FM_TEST_MIGRATOR! });
  const sql = new SQL({ ...connection, username: database + '_app', password: process.env.FM_TEST_PASS! });
  const caller = { instanceId,workspaceId, userId: 'operator' };
  const root = mkdtempSync(join(tmpdir(), 'flowmate-cloud-item-outbox-')), store = need(await openCloudRuntimeStore(root));
  let session = need(await store.openSession(first, true));
  const runtime = need(await createDurableRuntime({ storage: session.storage, readApiKey: () => undefined,
    verifyModelUse: () => ok(undefined), reserveModelRequest: () => ok(undefined) }));
  const owner = { workId: first.workId, sessionId: first.sessionId, itemId: 101 };
  const conversation = need(await runtime.openConversation(owner));
  need(await runtime.close()); need(await session.close()); session = need(await store.openSession(first, false));
  const harness = await Harness.open(session.storage, { models: models(), registry: createRegistry() }, BACKGROUND_CONTEXT);
  const submission = await harness.commit(async tx => {
    const saved = await tx.createSubmission({ type: 'input', conversationId: conversation.nativeConversationId as ConversationId,
      requestId: JSON.stringify([3, 'invoice-queued']), status: 'queued' });
    tx.settleSubmission(saved.id, { status: 'unanswered', reason: 'aborted' }); return saved.id;
  }, BACKGROUND_CONTEXT);
  await harness.close(BACKGROUND_CONTEXT); need(await session.close()); session = need(await store.openSession(first, false));
  const reopened = need(await createDurableRuntime({ storage: session.storage, readApiKey: () => undefined,
    verifyModelUse: () => ok(undefined), reserveModelRequest: () => ok(undefined),
    cloudModel: { binding: first, send: async () => {calls++;return fail(appError('cloud_model_transport_unavailable', 'runtime', 'No model is requested.'));} },
    onNativeResult: value => session.enqueueResult(value) }));
  try {
    await waitFor(async () => need(await session.pendingResults()).length === 1, 3_000);
    const event = need(await session.pendingResults())[0]!.event;
    expect(event.nativeSubmissionId).toBe(submission);
    await migrateAuthority(migration,database);
    await migrateControl(migration,database,caller);
    await migrateDispatch(migration,database);
    await migration.begin(async tx=>{
      await tx.unsafe('SET LOCAL ROLE '+database+'_owner');
      const keys=tx`${instanceId},${workspaceId},47`;
      await tx`INSERT INTO pa.works VALUES(${keys},'team','operator',8,'open','{"current_attempt_id":3}')`;
      await tx`INSERT INTO pa.items VALUES(${keys},101,'unresolved','{}',null)`;
      await tx`INSERT INTO pa.attempts VALUES(${keys},3,'{}')`;
      const query={...owner,attemptId:3,requestId:event.requestId};
      await tx`INSERT INTO pa.dispatches(instance_id,workspace_id,work_id,dispatch_id,item_id,attempt_id,revision,
        request_id,query,valid_until,state,native_conversation_id,native_submission_id)
        VALUES(${keys},17,101,3,8,${event.requestId},${JSON.stringify(query)}::text::jsonb,now()+interval '1 hour','linked',
          ${event.nativeConversationId},${submission})`;
    });
    const db=await controlStorage(sql,caller);
    let allowed=true;
    const receive=hostedResultReceiver({db,runtime:reopened,binding:{...caller,orgId:'team',cloudRuntimeId:first.cloudRuntimeId},
      authorized:()=>allowed});
    for(let index=0;index<8;index++){
      need(await session.recordDeliveryFailure(event,{deliveryId:randomUUID(),at:new Date().toISOString(),nextAt:new Date(Date.now()+2000).toISOString()}));
    }
    const status=async()=>need(await session.listResults({attemptId:3})).items[0]!;
    expect(await status()).toMatchObject({state:'blocked',attempts:8,blockedReason:'retry_limit'});
    need(await session.retryResultByIdentity({requestId:event.requestId,itemId:101,attemptId:3,nativeSubmissionId:submission}));
    expect(await status()).toMatchObject({state:'pending',attempts:0});
    const committed=need(await receive(event));
    expect(await status()).toMatchObject({state:'pending'});
    allowed=false;
    expect((await receive(event)).ok).toBe(false);
    allowed=true;
    expect((await receive({...event,workspaceId:randomUUID()})).ok).toBe(false);
    expect((await receive({...event,reason:'changed'})).ok).toBe(false);
    const samples=[];
    for(let index=0;index<20;index++){
      const start=performance.now();
      expect(need(await receive(event))).toEqual(committed);
      samples.push(Math.round((performance.now()-start)*1000));
    }
    console.log('Receipt lookup, microseconds',JSON.stringify(samples));
    need(await session.acknowledgeResult(event,need(await receive(event))));
    expect(await status()).toMatchObject({state:'delivered'});
    expect(await db.transaction(async tx=>(await tx`SELECT request_id FROM pa.operations WHERE work_id=47`).length)).toBe(1);
    expect(calls).toBe(0);
  }finally{
    need(await reopened.close());need(await session.close());need(await store.close());
    await Promise.all([sql.close(),migration.close()]);
  }
},30000);
