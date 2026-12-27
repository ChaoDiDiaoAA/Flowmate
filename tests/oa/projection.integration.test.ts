import {SQL} from 'bun';
import {test,expect} from 'bun:test';
import {migrateAuthority} from '../../packages/core/src/storage/self-hosted/migration.ts';
import {migrateApprovalLedger} from '../../packages/data/src/oa/migrations/approval-ledger.ts';
import {approvalDatabase} from '../../packages/core/src/oa/reconcile.ts';
import {expenseClaims} from '../../packages/core/src/oa/claims.ts';
import {createOutbox} from '../../packages/core/src/oa/outbox.ts';
import type {Detail} from '../../packages/core/src/oa/reconcile.ts';
import {platformDecision,projectDecision} from '../../packages/core/src/oa/projection.ts';
import {historyRoute} from '../../apps/web-api/src/oa/history.ts';
const database=process.env.FM_TEST_DB;
test.skipIf(!database)('revision, original session and notice delivery follow the verified instance only',async()=>{
  if(!database||!/^flowmate_pa_test_[a-f0-9]{12}$/.test(database))throw Error('test database required');
  const config={adapter:'postgres' as const,hostname:'127.0.0.1',port:54321,database,max:3};
  const migrator=new SQL({...config,username:database+'_migrator',password:process.env.FM_TEST_MIGRATOR!});
  const sql=new SQL({...config,username:database+'_app',password:process.env.FM_TEST_PASS!});
  const instanceId=crypto.randomUUID(),workspaceId=crypto.randomUUID();
  const scope={instanceId,workspaceId,tenantId:'tenant',connectionId:'c',epoch:1};
  const actor={orgId:'org',userId:'applicant',roles:['applicant']};
  try{
    await migrateAuthority(migrator,database);
    await migrateApprovalLedger(migrator,database);
    await migrator.begin(async tx=>{
      await tx.unsafe('SET LOCAL ROLE '+database+'_owner');
      const keys=tx`${instanceId},${workspaceId},'tenant'`;
      await tx`INSERT INTO pa.oa_connection(instance_id,workspace_id,tenant_id,connection_id,provider,org_id,app_id,epoch,enabled,template_id,template_revision)
        VALUES(${keys},'c','feishu','org','app',1,true,'template',1)`;
        const decision={kind:'accepted',candidateRef:{id:3,sequence:2},acceptRequest:{
    operationRef:'review-1',jobId:4,expectedCandidateId:3,expectedRevision:1,candidateId:3,dirty:false}};
  const command={workId:41,itemId:7,expectedRevision:1,requestId:'disposed',decision};
  const normalized=(value:string)=>({normalized:value});
  const fields={netAmount:normalized('200.00'),taxAmount:normalized('26.00'),totalAmount:normalized('226.00'),
    invoiceNumber:normalized('N1'),sellerName:normalized('Example'),currency:normalized('CNY')};
  const candidate={status:'accepted',sequence:2,job_id:4,documentVersion:1,fields_json:JSON.stringify(fields)};
      const ids=tx`${instanceId},${workspaceId},41`;
      await tx`INSERT INTO pa.works VALUES(${ids},'org','applicant',2,'completed','{}')`;
      await tx`INSERT INTO pa.items VALUES(${ids},7,'accepted','{"document_id":10,"document_version":"v1"}',${JSON.stringify(decision)}::text::jsonb)`;
      await tx`INSERT INTO pa.source_files VALUES(${ids},10,'v1','{"expenseId":"entitlement-10"}')`;
      await tx`INSERT INTO pa.candidates VALUES(${ids},7,3,2,${JSON.stringify(candidate)}::text::jsonb)`;
      await tx`INSERT INTO pa.operations VALUES(${ids},'disposed',${JSON.stringify(command)}::text::jsonb,'{"revision":2,"receipt":"ok"}')`;
      await tx`INSERT INTO pa.oa_identity VALUES(${keys},'c','applicant','platform-member','department',now()+interval '1 hour',1)`;
    });
    const db=approvalDatabase(sql,scope);
    let active=true;
    const policy={allowed:()=>active,now:Date.now,validMs:60000};
    const claims=expenseClaims(db,policy);
    const draft=await claims.create(actor,'create',{workId:'41',itemId:'7',dispositionRequestId:'disposed',provider:'feishu',purpose:'Travel'});
    const store=createOutbox(db,{allowed:()=>true,leaseMs:30000,worker:'test'});
    const {claimId,sessionId}=draft;
    async function confirm(revision:number){
      const preview=await claims.preview(actor,'preview-'+revision,claimId,revision);
      const queued=await claims.confirmDraft(actor,'confirm-'+revision,claimId,revision,preview.confirmation);
      const claim=await store.claimSubmission(queued.operationId,1);
      if(!claim)throw Error('Missing claim');
      expect(await store.finish(claim,{state:'pending',instanceId:'instance-'+revision})).toBe(true);
      return {instanceId:'instance-'+revision,revision,reference:claim.reference,orgId:'org',provider:'feishu',appId:'app',
        templateId:'template',applicant:'platform-member',amountMinor:22600,currency:'CNY',uuid:claim.snapshot.uuid};
    }
    expect(platformDecision({provider:'dingtalk',status:'COMPLETED',result:'refuse'})).toBe('REJECTED');
    expect(platformDecision({provider:'dingtalk',status:'COMPLETED'})).toBe('HOLD');
    expect(platformDecision({provider:'dingtalk',status:'RUNNING',result:'agree'})).toBe('PENDING');
    const first=await confirm(1);
    const project=(detail:Detail,seq:number)=>db.transaction(tx=>projectDecision(tx,scope,claimId,detail,seq,()=>active,'opinion'));
    const route=historyRoute(db,{allowed:()=>active,opinion:()=>'<script>ignore</script>'});
    const base='https://team.invalid/api/v2/workspaces/'+workspaceId+'/oa/';
    const get=(path:string,user=actor)=>route(new Request(base+path),user);
    const path='claims/'+claimId;
    const revise=()=>route(new Request(base+path+'/revise',{method:'POST',headers:{'If-Match':'"1"','Idempotency-Key':'revise','Content-Type':'application/json'},
      body:JSON.stringify({expectedRevision:1,expectedSeq:1,reason:'补充住宿清单'})}),actor);
    expect((await project({...first,status:'REJECTED'},0)).stateSeq).toBe(1);
    expect((await project({...first,status:'REJECTED'},1)).stateSeq).toBe(1);
    const revised=await revise();
    expect(revised.status).toBe(201);
    expect(await revised.json()).toMatchObject({claimId,revision:2,state:'DRAFT'});
    expect((await revise()).status).toBe(201);
    await expect(project({...first,status:'APPROVED'},2)).rejects.toThrow();
    const second=await confirm(2);
    await expect(project({...second,status:'APPROVED',amountMinor:1},2)).rejects.toThrow();
    await expect(project({...second,status:'APPROVED'},1)).rejects.toThrow();
    expect(await project({...second,status:'APPROVED'},2)).toMatchObject({state:'APPROVED',stateSeq:3});
    expect(await db.transaction(async tx=>tx`SELECT consumer FROM pa.oa_projection WHERE seq=3`)).toHaveLength(5);
    expect(await db.transaction(async tx=>tx`SELECT receipt FROM pa.operations WHERE receipt->>'state'='APPROVED'`))
      .toEqual([{receipt:{claimId,revision:2,stateSeq:3,state:'APPROVED',itemId:'7',sessionId}}]);
    const binding='sessions/'+sessionId+'/claim';
    expect(await (await get(binding)).json()).toMatchObject({claimId,stateSeq:3,revision:2,state:'APPROVED'});
    expect((await get(binding,{...actor,userId:'other'})).status).toBe(404);
    expect((await get('sessions/another/claim')).status).toBe(404);
    expect((await get(path,{...actor,orgId:'other'})).status).toBe(404);
    expect(await (await get(path+'?revision=1')).json()).toMatchObject({revision:1,state:'REJECTED'});
    expect(await (await get(path)).text()).not.toContain('script');
    expect(await (await get(path,{...actor,userId:'finance',roles:['finance']})).text()).toContain('<script>ignore</script>');
    const events=await (await get(path+'/events?afterSeq=1')).json();
    expect(events.events.map((row:{seq:number})=>row.seq)).toEqual([2,3]);
    expect((await get(path+'/events?afterSeq=4')).status).toBe(409);
    const times=[];
    for(let i=0;i<=20;i++){
      const start=performance.now();
      expect((await get(binding)).status).toBe(200);
      if(i)times.push(Math.round((performance.now()-start)*1000));
    }
    console.log('Projection microseconds',JSON.stringify(times));
    expect((await (await get('claims?state=APPROVED')).json()).items).toHaveLength(1);
    const stream=await get('stream?afterSeq=2');
    const reader=stream.body!.getReader();
    const frame=new TextDecoder().decode((await reader.read()).value);
    expect(frame).toContain(claimId);
    expect(frame).not.toMatch(/opinion|script|APPROVED/);
    active=false;
    expect((await reader.read()).done).toBe(true);
    await expect(project({...second,status:'CANCELED'},3)).rejects.toThrow();
    expect((await get('claims')).status).toBe(403);
    active=true;
    expect(await project({...second,status:'CANCELED'},3)).toMatchObject({state:'HOLD',stateSeq:4});
    expect(await db.transaction(async tx=>tx`SELECT * FROM pa.oa_audit WHERE reason='reversal_review'`)).toHaveLength(1);
    expect(await db.transaction(async tx=>tx`SELECT * FROM pa.oa_version`)).toHaveLength(2);
    expect(await db.transaction(async tx=>tx`SELECT * FROM pa.oa_session_bindings`)).toHaveLength(1);
  }finally{await sql.close();await migrator.close();}
},30000);
