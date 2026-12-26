import { expect, test } from 'bun:test';
import { SQL } from 'bun';
import { randomUUID } from 'node:crypto';
import { migrateAuthority } from '../../packages/core/src/storage/self-hosted/migration.ts';
import { migrateControl } from '../../apps/pa-control/postgres.ts';
import { createPaControl } from '../../apps/pa-control/authority.ts';
import {ok,type DurableSubmissionView} from '@flowmate/contracts';
import {controlStorage} from '../../apps/pa-control/postgres.ts';
import {createDispatch,migrateDispatch,enqueuePhase} from '../../packages/core/src/self-hosted/dispatch/claims.ts';
import {Database} from 'bun:sqlite';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {mkdtempSync} from '../support/resources.ts';
import {createDatabaseCoordinator} from '@flowmate/core';
import {createDurableRuntime,createDurableSqliteStorage} from '@flowmate/runtime-durable';
import type {ProviderConfig,Result} from '@flowmate/contracts';
import {routeClaimedPhase} from '../../apps/cloud-runtime-router.ts';
function need<T>(result:Result<T>):T{if(!result.ok)throw Error(result.error.code);return result.data;}
function config(port: number): ProviderConfig { return { version: 1, name: 'phase-profile', revision: 1,
  modelRef: { provider: 'controlled-phase', model: 'phase-model' }, native: { authPath: 'unused-auth.json', modelsPath: null },
  connection: { api: 'openai-completions', baseUrl: `http://127.0.0.1:${port}/v1`, contextWindow: 64_000, maxTokens: 8_192 },
  parameters: { maxRetries: 0, maxRetryDelayMs: 1000 } }; }
function answer(text: string): Response {
  const chunk = { id: 'phase', object: 'chat.completion.chunk', created: 1, model: 'phase-model',
    choices: [{ index: 0, delta: { role: 'assistant', content: text }, finish_reason: 'stop' }] };
  return new Response(`data: ${JSON.stringify(chunk)}\n\ndata: [DONE]\n\n`, { headers: { 'content-type': 'text/event-stream' } });
}

const instanceId=randomUUID(),workspaceId=randomUUID();
const owner={instanceId,workspaceId};
const database=process.env.FM_TEST_DB;
test.skipIf(!database)('only the selected holder submits and an uncertain handoff can only reconcile the original attempt',async()=>{
  if (!database || !/^flowmate_pa_test_[a-f0-9]{12}$/.test(database)) throw Error('test database required');
  const connection = { adapter: 'postgres' as const, hostname: process.platform==='linux'?'host.docker.internal':'127.0.0.1', port:54321, database, max: 3 };
  const migration = new SQL({ ...connection, username: database + '_migrator', password: process.env.FM_TEST_MIGRATOR! });
  const sql = new SQL({ ...connection, username: database + '_app', password: process.env.FM_TEST_PASS! });
  const caller = { ...owner, userId: 'operator' };
  const worker=randomUUID(),work={workId:41,revision:8,attemptId:3};
  const query={workId:41,itemId:1,attemptId:3,sessionId:12,requestId:'P17'};
  let budget=true,effects=0,sends=0;
  const dependencies={sql,caller,worker:()=>worker,
    async inspect(workId:number){return {...work,workId,pendingEffects:effects,state:'resumable' as const};},
    async status(){return {pendingEffects:effects,stores:{business:'ready',native:'ready',materials:'ready'}} as const;},
    async drain(){return {stopped:true,pendingEffects:0};}};
  try{
    await migrateAuthority(migration,database);
    await migrateControl(migration,database,caller);
    await migrateDispatch(migration,database);
    const db=await controlStorage(sql,caller);
    const authority=await createPaControl(dependencies);
    const call=(input:unknown)=>authority.control(input,caller);
    const status=await call({...owner,type:'pa.status'});
    if(!('execution' in status) || !('epoch' in status))throw Error('status unavailable');
    const options={db,worker,caller,orgId:'team',permit:authority.dispatch,
      async eligible(){return budget && effects===0;}};
    const a=createDispatch({...options,owner:'A'}),b=createDispatch({...options,owner:'B'});
    await migration.begin(async tx=>{
      await tx.unsafe('SET LOCAL ROLE '+database+'_owner');
      const ids=tx`${instanceId},${workspaceId},41`;
      await tx`INSERT INTO pa.works VALUES(${ids},'team','operator',8,'open','{"current_attempt_id":3}')`;
      await tx`INSERT INTO pa.items VALUES(${ids},1,'unresolved','{}',null)`;
      await tx`INSERT INTO pa.attempts VALUES(${ids},3,'{"run_id":12}')`;
    });
    const phase={...owner,dispatchId:17,selection:work,query,validUntil:new Date(Date.now()+60000).toISOString()};
    await db.transaction(async tx=>{await enqueuePhase(tx,phase);});
    const claim={dispatchId:17,epoch:status.epoch,claimVersion:0,selection:work};
    expect((await a.claim(claim)).applied).toBe(false);
    const enable=await call({...owner,type:'pa.enable',requestId:'enable',expectedControlRevision:status.controlRevision,
      validUntil:new Date(Date.now()+60000).toISOString()});
    if(!('epoch' in enable))throw Error('enable unavailable');
    claim.epoch=enable.epoch;
    expect((await a.claim(claim)).applied).toBe(false);
    const pick={...owner,type:'pa.continueSelected',requestId:'pick',epoch:enable.epoch,
      expectedControlRevision:enable.controlRevision,items:[work]};
    expect(await call(pick)).toMatchObject({items:[{state:'selected'}]});
    expect((await a.claim({...claim,epoch:claim.epoch-1})).applied).toBe(false);
    budget=false;
    expect((await a.claim(claim)).applied).toBe(false);
    budget=true;
    const pair=await Promise.all([a.claim(claim),b.claim(claim)]);
    expect(pair.filter(result=>result.applied)).toHaveLength(1);
    const lease=pair[0].lease??pair[1].lease!;
    const holder=pair[0].applied?a:b,other=pair[0].applied?b:a;
    let native:DurableSubmissionView|null=null;
    const read=async()=>ok(native);
    const submit=async()=>{
      sends++;
      native={...query,nativeSubmissionId:81,nativeConversationId:71,status:'queued',answer:null,reason:null};
      throw Error('receipt lost after Pi accepted P17');
    };
    expect(await other.deliver(lease,read,submit)).toBe('stale');
    expect(sends).toBe(0);
    expect(await holder.deliver(lease,read,submit)).toBe('uncertain');
    expect(sends).toBe(1);
    expect(await holder.deliver(lease,async()=>ok(null),submit)).toBe('uncertain');
    budget=false;
    expect(await holder.deliver(lease,read,submit)).toBe('linked');
    expect(sends).toBe(1);
    budget=true;
    expect(await holder.deliver(lease,read,submit)).toBe('stale');
    expect((await a.claim(claim)).applied).toBe(false);
    expect(sends).toBe(1);
    const rows=await db.transaction(tx=>tx`SELECT state,native_submission_id::int AS id FROM pa.dispatches`);
    expect(rows[0]).toEqual({state:'linked',id:81});
    const enqueue=async(dispatchId:number,deadline=phase.validUntil)=>{
      const nextQuery={...query,requestId:'P'+dispatchId};
      await db.transaction(async tx=>{await enqueuePhase(tx,{...phase,dispatchId,validUntil:deadline,query:nextQuery});});
      return {...claim,dispatchId};
    };
    expect((await holder.claim({...claim,claimVersion:1})).applied).toBe(false);
    const expired=await enqueue(18,new Date(Date.now()-1000).toISOString());
    expect((await a.claim(expired)).applied).toBe(false);
    const frozen=await enqueue(19);
    const previous=(await a.claim(frozen)).lease;
    if(!previous)throw Error('initial claim');
    await migration.begin(async tx=>{
      await tx.unsafe('SET LOCAL ROLE '+database+'_owner');
      await tx`UPDATE pa.dispatches SET lease_until=clock_timestamp() WHERE dispatch_id=19`;
    });
    const takeover=(await b.claim({...frozen,claimVersion:1})).lease;
    if(!takeover)throw Error('lease transfer');
    expect(await a.deliver(previous,read,submit)).toBe('stale');
    expect(await b.deliver(takeover,read,submit)).toBe('uncertain');
    expect(sends).toBe(1);
    effects=1;
    expect(await b.deliver(takeover,async()=>ok(null),submit)).toBe('stale');
    expect(sends).toBe(1);
    effects=0;
    let modelCalls=0;
    const server=Bun.serve({hostname:'127.0.0.1',port:0,fetch(){modelCalls++;return answer('controlled answer');}});
    const file=join(mkdtempSync(join(tmpdir(),'flowmate-pa-dispatch-')),'pi.sqlite');
    let coordinator=createDatabaseCoordinator(new Database(file,{create:true}));
    const open=async()=>need(await createDurableRuntime({storage:await createDurableSqliteStorage(coordinator),
      readApiKey:()=> 'trial',verifyModelUse:()=>ok(undefined),reserveModelRequest:()=>ok(undefined)}));
    let runtime=await open();
    try{
      need(await runtime.openConversation({workId:41,sessionId:12,itemId:1}));
      const input={...takeover.query,text:'Verify original handoff',config:config(server.port!)};
      const call=()=>routeClaimedPhase(b,takeover,runtime,input);
      expect(await routeClaimedPhase(b,takeover,runtime,{...input,itemId:2})).toBe('stale');
      let acceptedId=0;
      expect(await routeClaimedPhase(b,takeover,{getSubmission:q=>runtime.getSubmission(q),
        async submit(value){acceptedId=need(await runtime.submit(value)).nativeSubmissionId;throw Error('dropped receipt');}},input))
        .toBe('uncertain');
      const done=need(await runtime.waitForSubmission(takeover.query));
      expect(done.nativeSubmissionId).toBe(acceptedId);
      expect(modelCalls).toBe(1);
      await runtime.close();await coordinator.close();
      coordinator=createDatabaseCoordinator(new Database(file));
      runtime=await open();
      expect(await call()).toBe('linked');
      expect(await call()).toBe('stale');
      expect(modelCalls).toBe(1);
      const [linked]=await db.transaction(tx=>tx`SELECT native_submission_id::int id FROM pa.dispatches WHERE dispatch_id=19`);
      expect(linked.id).toBe(acceptedId);
    }finally{await runtime.close();await coordinator.close();server.stop(true);}
    const off=await enqueue(20);
    const ref=(await a.claim(off)).lease;
    if(!ref)throw Error('before revoke');
    authority.revoke();
    expect(await a.deliver(ref,async()=>ok(null),submit)).toBe('stale');
    expect(sends).toBe(1);
    expect((await a.claim({...claim,claimVersion:1})).applied).toBe(false);
  }finally{await Promise.all([migration.close(),sql.close()]);}
},60000);
