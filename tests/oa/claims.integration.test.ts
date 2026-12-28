import {SQL} from 'bun';
import {test,expect} from 'bun:test';
import {migrateAuthority} from '../../packages/core/src/storage/self-hosted/migration.ts';
import {migrateApprovalLedger} from '../../packages/data/src/oa/migrations/approval-ledger.ts';
import {approvalDatabase} from '../../packages/core/src/oa/reconcile.ts';
import {createDraftRoute} from '../../apps/web-api/src/oa/drafts.ts';
const database=process.env.FM_TEST_DB;
test.skipIf(!database)('the original expense has one owner, a bound preview and one transactional submission',async()=>{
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
    let permission=false,now=Date.now();
    const route=createDraftRoute(db,{allowed:(_,action)=>action==='read'||permission,now:()=>now,validMs:60000});
    const base='https://team.invalid/api/v2/workspaces/'+workspaceId+'/oa/drafts';
    const send=(path:string,key:string,body:object,user=actor)=>route(new Request(base+path,{method:'POST',
      headers:{'Content-Type':'application/json','Idempotency-Key':key,'If-Match':'"1"'},body:JSON.stringify(body)}),user);
    const input={workId:'41',itemId:'7',dispositionRequestId:'disposed',provider:'feishu',purpose:'Travel'};
    expect((await send('','unverified',{...input,dispositionRequestId:'other'})).status).toBe(422);
    const sources=(user=actor)=>route(new Request(base+'/sources'),user);
    expect(await (await sources()).json()).toEqual({items:[{invoiceId:'10',workId:'41',itemId:'7',
      dispositionRequestId:'disposed',provider:'feishu'}],next:null});
    expect(await (await sources({...actor,userId:'other'})).json()).toEqual({items:[],next:null});
    expect((await sources({...actor,roles:['finance']})).status).toBe(403);
    const response=await send('','draft',input);
    expect(response.status).toBe(201);
    const draft=await response.json();
    expect(draft.amountMinor).toBe(22600);
    expect(await (await sources()).json()).toEqual({items:[],next:null});
    expect(await (await send('','draft',input)).json()).toEqual(draft);
    expect((await send('','draft',{...input,purpose:'Other'})).status).toBe(409);
    expect((await send('','again',input)).status).toBe(409);
    expect((await send('','draft',{...input,provider:'dingtalk'})).status).toBe(409);
    expect((await send('','amount',{...input,amountMinor:1})).status).toBe(422);
    const path='/'+draft.claimId;
    const preview=(key:string)=>send(path+'/preview',key,{expectedRevision:1});
    const confirm=(key:string,confirmation:string,user=actor)=>send(path+'/confirm',key,{expectedRevision:1,confirmation},user);
    const old=await (await preview('old')).json();
    expect((await confirm('off',old.confirmation)).status).toBe(403);
    permission=true;now+=61000;
    expect((await confirm('expired',old.confirmation)).status).toBe(412);
    const ticket=await (await preview('preview')).json();
    expect((await confirm('foreign',ticket.confirmation,{...actor,userId:'other'})).status).toBe(404);
    await db.transaction(async tx=>{await tx`UPDATE pa.oa_connection SET template_revision=2`;});
    expect((await confirm('changed',ticket.confirmation)).status).toBe(412);
    await db.transaction(async tx=>{await tx`UPDATE pa.oa_connection SET template_revision=1`;});
    const failing=createDraftRoute({...db,transaction:work=>db.transaction(async tx=>{await work(tx);throw Error('forced rollback');})},
      {allowed:()=>true,now:()=>now,validMs:60000});
    const request=()=>new Request(base+path+'/confirm',{method:'POST',headers:{'Content-Type':'application/json',
      'Idempotency-Key':'confirm','If-Match':'"1"'},body:JSON.stringify({expectedRevision:1,confirmation:ticket.confirmation})});
    expect((await failing(request(),actor)).status).toBe(503);
    expect(await db.transaction(async tx=>tx`SELECT * FROM pa.oa_outbox`)).toHaveLength(0);
    const [first,duplicate]=await Promise.all([route(request(),actor),route(request(),actor)]);
    expect(first.status).toBe(202);
    const queued=await first.json();
    expect(queued.state).toBe('QUEUED');
    expect(await duplicate.json()).toEqual(queued);
    expect((await confirm('reused',ticket.confirmation)).status).toBe(409);
    expect((await confirm('confirm',crypto.randomUUID())).status).toBe(409);
    const times=[];
    for(let i=0;i<20;i++){
      const start=performance.now();
      expect(await (await route(request(),actor)).json()).toEqual(queued);
      times.push(Math.round((performance.now()-start)*1000));
    }
    console.log('Confirmation receipt microseconds',JSON.stringify(times));
    expect(await db.transaction(async tx=>tx`SELECT state FROM pa.oa_outbox`)).toEqual([{state:'QUEUED'}]);
    expect(await db.transaction(async tx=>tx`SELECT * FROM pa.oa_session_bindings`)).toHaveLength(1);
    expect(await db.transaction(async tx=>tx`SELECT * FROM pa.oa_instance`)).toHaveLength(0);
  }finally{await sql.close();await migrator.close();}
},30000);
