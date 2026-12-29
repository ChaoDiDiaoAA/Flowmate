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
    await checkEqualAmounts(sql,migrator,database);
  }finally{await sql.close();await migrator.close();}
},30000);

async function checkEqualAmounts(sql:SQL,migrator:SQL,database:string){
  const instanceId=crypto.randomUUID(),workspaceId=crypto.randomUUID();
  const actor={orgId:'org',userId:'applicant',roles:['applicant']};
  const cases=[
    {work:98,invoice:11,provider:'feishu',name:'杭州客户拜访',external:'FS-831'},
    {work:102,invoice:12,provider:'feishu',name:'南京项目住宿报销',external:'FS-840'},
    {work:99,invoice:13,provider:'dingtalk',name:'采购组快递费',external:'DT-832'},
  ] as const;
  await migrator.begin(async tx=>{
    await tx.unsafe('SET LOCAL ROLE '+database+'_owner');
    const keys=tx`${instanceId},${workspaceId},'tenant'`;
    for(const provider of ['feishu','dingtalk']){
      await tx`INSERT INTO pa.oa_connection(instance_id,workspace_id,tenant_id,connection_id,provider,org_id,app_id,epoch,enabled,template_id,template_revision)
        VALUES(${keys},${provider},${provider},'org',${provider},1,true,'template',1)`;
      await tx`INSERT INTO pa.oa_connection(instance_id,workspace_id,tenant_id,connection_id,provider,org_id,app_id,epoch,enabled,template_id,template_revision)
        VALUES(${instanceId},${workspaceId},'different-tenant',${provider},${provider},'org',${provider},1,true,'template',1)`;
      await tx`INSERT INTO pa.oa_identity VALUES(${keys},${provider},'applicant','platform-member','department',now()+interval '1 hour',1)`;
    }
    for(const {work,invoice} of cases){
      const decision={kind:'accepted',candidateRef:{id:3,sequence:2},acceptRequest:{
        operationRef:'review-'+work,jobId:4,expectedCandidateId:3,expectedRevision:1,candidateId:3,dirty:false}};
      const command={workId:work,itemId:7,expectedRevision:1,requestId:'disposed',decision};
      const normalized=(value:string)=>({normalized:value});
      const fields={netAmount:normalized('1200.00'),taxAmount:normalized('86.00'),totalAmount:normalized('1286.00'),
        invoiceNumber:normalized('N'+invoice),sellerName:normalized('Example'),currency:normalized('CNY')};
      const candidate={status:'accepted',sequence:2,job_id:4,documentVersion:1,fields_json:JSON.stringify(fields)};
      const ids=tx`${instanceId},${workspaceId},${work}`;
      await tx`INSERT INTO pa.works VALUES(${ids},'org','applicant',2,'completed','{}')`;
      await tx`INSERT INTO pa.items VALUES(${ids},7,'accepted',${JSON.stringify({document_id:invoice,document_version:'v1'})}::text::jsonb,${JSON.stringify(decision)}::text::jsonb)`;
      await tx`INSERT INTO pa.source_files VALUES(${ids},${invoice},'v1',jsonb_build_object('expenseId',${'expense-'+invoice}::text))`;
      await tx`INSERT INTO pa.candidates VALUES(${ids},7,3,2,${JSON.stringify(candidate)}::text::jsonb)`;
      await tx`INSERT INTO pa.operations VALUES(${ids},'disposed',${JSON.stringify(command)}::text::jsonb,'{"revision":2,"receipt":"ok"}')`;
    }
  });
  const rows=[];
  const elapsed=[];
  for(const {work,invoice,provider,name,external} of cases){
    const scope={instanceId,workspaceId,tenantId:'tenant',connectionId:provider,epoch:1};
    const db=approvalDatabase(sql,scope);
    const claims=expenseClaims(db,{allowed:()=>true,now:Date.now,validMs:60000});
    const store=createOutbox(db,{allowed:()=>true,leaseMs:30000,worker:'controlled'});
    const draft=await claims.create(actor,'create-'+work,{workId:String(work),itemId:'7',dispositionRequestId:'disposed',provider,purpose:name});
    const {claimId,sessionId}=draft;
    expect(draft.amountMinor).toBe(128600);
    async function send(rev:number,id:string,status:string){
      const preview=await claims.preview(actor,'preview-'+work+'-'+rev,claimId,rev);
      const enqueue=()=>claims.confirmDraft(actor,'confirm-'+work+'-'+rev,claimId,rev,preview.confirmation);
      const receipt=await enqueue();
      expect(await enqueue()).toEqual(receipt);
      const pending=await store.claimSubmission(receipt.operationId,1);
      if(!pending)throw Error('Expected an outbox record');
      expect(await store.finish(pending,{state:'pending',instanceId:id})).toBe(true);
      expect(await store.claimSubmission(receipt.operationId,1)).toBeNull();
      const detail:Detail={instanceId:id,revision:rev,reference:pending.reference,orgId:'org',provider,appId:provider,
        templateId:'template',applicant:'platform-member',amountMinor:128600,currency:'CNY',uuid:pending.snapshot.uuid,status};
      return detail;
    }
    const project=(detail:Detail,seq:number)=>db.transaction(tx=>projectDecision(tx,scope,claimId,detail,seq,()=>true,'private'));
    const route=historyRoute(db,{allowed:()=>true,opinion:()=> 'restricted opinion'});
    const base='https://approval.invalid/api/v2/workspaces/'+workspaceId+'/oa/';
    const read=async(path:string)=>{
      const response=await route(new Request(base+path),actor);
      expect(response.status).toBe(200);
      return response.json();
    };
    const path='claims/'+claimId;
    const unchangedStatus=provider==='feishu'?'APPROVED':'RUNNING';
    const first=await send(1,external,work===102?'REJECTED':unchangedStatus);
    const started=performance.now();
    const initial=await project(first,0);
    elapsed.push(Math.round((performance.now()-started)*1000));
    expect((await project(first,initial.stateSeq)).stateSeq).toBe(initial.stateSeq);
    await expect(project({...first,orgId:'other'},initial.stateSeq)).rejects.toThrow();
    if(work===102){
      const response=await route(new Request(base+path+'/revise',{method:'POST',
        headers:{'If-Match':'"1"','Idempotency-Key':'revise-102','Content-Type':'application/json'},
        body:JSON.stringify({expectedRevision:1,expectedSeq:1,reason:'补充住宿清单'})}),actor);
      expect(response.status).toBe(201);
      const revised=await send(2,'FS-840-v2','APPROVED');
      await expect(project(first,2)).rejects.toThrow();
      await expect(project(revised,1)).rejects.toThrow();
      const now=performance.now();
      expect((await project(revised,2)).stateSeq).toBe(3);
      elapsed.push(Math.round((performance.now()-now)*1000));
      const consumers=await db.transaction(tx=>tx`SELECT consumer FROM pa.oa_projection WHERE claim_id=${claimId} AND seq=3`);
      expect(consumers.map((row:{consumer:string})=>row.consumer).sort()).toEqual(
        ['claim','item:102:7','notice','session:'+sessionId,'work:102']);
      expect(await read(path+'?revision=1')).toMatchObject({state:'REJECTED',revision:1});
    }
    const missing=approvalDatabase(sql,{...scope,tenantId:'missing-tenant'});
    const unavailable=historyRoute(missing,{allowed:()=>true,opinion:()=>null});
    expect((await unavailable(new Request(base+path),actor)).status).toBe(503);
    const foreign=approvalDatabase(sql,{...scope,tenantId:'different-tenant'});
    const foreignHistory=historyRoute(foreign,{allowed:()=>true,opinion:()=>null});
    expect((await foreignHistory(new Request(base+path),actor)).status).toBe(404);
    const current=await read(path);
    expect(current).toMatchObject({claimId,sessionId,workId:String(work),invoiceId:String(invoice),amountMinor:128600,
      revision:work===102?2:1,instanceId:work===102?'FS-840-v2':external});
    expect(JSON.stringify(current)).not.toContain('restricted opinion');
    expect(await read('sessions/'+sessionId+'/claim')).toMatchObject({claimId,revision:current.revision});
    const events=await read(path+'/events?afterSeq=0');
    expect(events.events).toHaveLength(current.stateSeq);
    rows.push(current);
  }
  expect(new Set(rows.map(row=>row.sessionId)).size).toBe(3);
  expect(new Set(rows.map(row=>row.claimId)).size).toBe(3);
  const overview=approvalDatabase(sql,{instanceId,workspaceId,tenantId:'tenant',connectionId:'feishu',epoch:1});
  const unchanged=await historyRoute(overview,{allowed:()=>true,opinion:()=>null})(
    new Request('https://approval.invalid/api/v2/workspaces/'+workspaceId+'/oa/claims/'+rows[0].claimId),actor);
  expect(await unchanged.json()).toMatchObject({revision:1,instanceId:'FS-831',sessionId:rows[0].sessionId});
  console.log('Detail to projection us',JSON.stringify(elapsed));
  if(process.env.FM_APPROVAL_JOURNEY==='1')console.log('JOURNEY '+JSON.stringify({workspaceId,rows}));
}
