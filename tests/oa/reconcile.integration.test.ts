import {SQL} from 'bun';
import {test,expect} from 'bun:test';
import {migrateAuthority} from '../../packages/core/src/storage/self-hosted/migration.ts';
import {migrateApprovalLedger} from '../../packages/data/src/oa/migrations/approval-ledger.ts';
import {approvalDatabase,sameExpense} from '../../packages/core/src/oa/reconcile.ts';
import {createReconcileRoute} from '../../apps/web-api/src/oa/reconcile.ts';
import {createReadWorker} from '../../apps/oa-connector/read-worker.ts';
test('only a bound DingTalk instance can omit the submission UUID',()=>{
  const original={claimId:'claim',revision:1,provider:'dingtalk',orgId:'org',appId:'app',templateId:'template',
    applicant:'member',reference:'R-v1',amountMinor:2,currency:'CNY',instanceId:'bound',uuid:'submission'};
  const detail={...original,uuid:undefined,status:'COMPLETED',result:'agree'};
  expect(sameExpense(original,detail)).toBe(true);
  expect(sameExpense({...original,instanceId:null},detail)).toBe(false);
  for(const change of [{uuid:'foreign'},{instanceId:'other'},{reference:'R-v2'},{amountMinor:1},{applicant:'other'}])
    expect(sameExpense(original,{...detail,...change})).toBe(false);
  expect(sameExpense({...original,provider:'feishu'},{...detail,provider:'feishu'})).toBe(false);
});

const database=process.env.FM_TEST_DB;
test.skipIf(!database)('read-only reconciliation preserves the original claim through a page interruption and two reviews',async()=>{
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
      await tx`INSERT INTO pa.oa_claim VALUES(${keys},'claim','expense','applicant',1,'UNKNOWN',0)`;
      const work=tx`${instanceId},${workspaceId},41`;
      await tx`INSERT INTO pa.works VALUES(${work},'org','applicant',2,'completed','{}')`;
      await tx`INSERT INTO pa.items VALUES(${work},7,'accepted','{}','{}')`;
      await tx`INSERT INTO pa.source_files VALUES(${work},10,'v1','{"expenseId":"expense"}')`;
      await tx`INSERT INTO pa.candidates VALUES(${work},7,3,2,'{}')`;
      await tx`INSERT INTO pa.operations VALUES(${work},'accepted','{}','{}')`;
      await tx`INSERT INTO pa.oa_claim_item VALUES(${keys},'claim','expense',41,7,10,'v1',3,2,'accepted',128000,'CNY')`;
      await tx`INSERT INTO pa.oa_session_bindings VALUES(${keys},'claim','S98',false)`;
      await tx`INSERT INTO pa.oa_version(instance_id,workspace_id,tenant_id,claim_id,revision,connection_id,snapshot,external_ref)
        VALUES(${keys},'claim',1,'c','{"applicant":"member","amountMinor":128000,"currency":"CNY","templateId":"template"}','R-v1')`;
    });
    const db=approvalDatabase(sql,scope);
    let grant=false,calls=0,refreshes=0,limits=0;
    const report={provider:'feishu' as const,orgId:'org',appId:'app',templateId:'template',applicant:'member',
      reference:'R-v1',amountMinor:128000,currency:'CNY',revision:1,instanceId:'one',status:'APPROVED'};
    let ids=['one','two'],interrupt=true,now=2000;
    const worker=createReadWorker({db,allowed:()=>grant,now:()=>now,overlapMs:50,retentionMs:5000,
      async refresh(){refreshes++;},async wait(ms){limits+=ms;},
      async page(start,end,cursor){
        expect(start).toBe(950);
        calls++;
        if(calls===1)throw Error('feishu_http_401');
        if(calls===2)throw Error('feishu_http_429');
        if(cursor&&interrupt)throw Error('offline');
        if(cursor)return {ids:ids.slice(1),next:null};
        return {ids:ids.slice(0,1),next:'next'};
      },async detail(instanceId){return {...report,instanceId,privateNote:'not for the receipt'};}});
    await expect(worker.reconcile('claim',1,1000)).rejects.toThrow();
    expect(calls).toBe(0);
    grant=true;
    await expect(worker.reconcile('claim',1,1000)).rejects.toThrow('offline');
    expect(refreshes).toBe(1);
    expect(limits).toBeGreaterThan(0);
    interrupt=false;
    now=10000;
    expect(await worker.reconcile('claim',1,1000)).toEqual({state:'HOLD',reason:'offline_gap'});
    now=2000;
    expect((await worker.reconcile('claim',1,1000)).state).toBe('HOLD');
    ids=[];
    expect((await worker.reconcile('claim',1,1000)).state).toBe('HOLD');
    ids=['one'];
    report.amountMinor++;
    expect((await worker.reconcile('claim',1,1000)).state).toBe('HOLD');
    report.amountMinor--;
    const times=[];
    for(let i=0;i<=20;i++){
      const start=performance.now();
      const result=await worker.reconcile('claim',1,1000);
      if(i)times.push(Math.round((performance.now()-start)*1000));
      expect(result.state).toBe('MATCH');
    }
    console.log('Reconcile microseconds',JSON.stringify(times));
    const route=createReconcileRoute(db,()=>grant);
    const endpoint='https://test.invalid/api/v2/workspaces/'+workspaceId+'/oa/';
    const send=(key:string,user=actor,evidenceId?:string)=>route(new Request(endpoint+(evidenceId?'exceptions/claim/resolve':'claims/claim/reconcile'),{
      method:'POST',headers:{'Content-Type':'application/json','If-Match':'"1"','Idempotency-Key':key},
      body:JSON.stringify({revision:1,evidenceId})}),user);
    const receipt=await (await send('key')).json();
    expect(receipt.state).toBe('QUEUED');
    expect(await (await send('key')).json()).toEqual(receipt);
    expect((await send('key-2')).status).toBe(409);
    const verified=await worker.run(receipt.operationId,1000);
    expect(verified.state).toBe('MATCH');
    expect(JSON.stringify(verified)).not.toContain('privateNote');
    const second=await (await send('key-3')).json();
    expect((await worker.run(second.operationId,1000)).state).toBe('MATCH');
    const finance={orgId:'org',userId:'a',roles:['finance']};
    expect((await send('old',finance,receipt.operationId)).status).toBe(409);
    expect((await (await send('v1',finance,second.operationId)).json()).state).toBe('HOLD');
    expect((await send('dup',finance,second.operationId)).status).toBe(403);
    expect((await (await send('v2',{...finance,userId:'b'},second.operationId)).json()).state).toBe('PENDING');
    const history=await db.transaction(async tx=>tx`SELECT seq,action FROM pa.oa_claim_events ORDER BY seq`);
    expect(history.at(-1)?.action).toBe('PENDING');
    const sequence=Number(history.at(-1)?.seq);
    expect(sequence).toBeGreaterThan(0);
    const projections=await db.transaction(async tx=>tx`SELECT consumer FROM pa.oa_projection WHERE seq=${sequence}`);
    expect(projections.map((row:{consumer:string})=>row.consumer).sort()).toEqual(['claim','item:41:7','notice','session:S98','work:41']);
    const before=calls;
    expect((await worker.reconcile('claim',1,1000)).state).toBe('MATCH');
    expect(calls).toBe(before);
    await expect(worker.reconcile('claim',2,1000)).rejects.toThrow('stale_revision');
    expect((await send('foreign',{...actor,orgId:'other'})).status).toBe(403);
    expect(await db.transaction(async tx=>tx`SELECT * FROM pa.oa_outbox`)).toHaveLength(0);
    grant=false;
    expect((await send('key')).status).toBe(403);
  }finally{await sql.close();await migrator.close();}
},30000);
