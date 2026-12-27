import {SQL} from 'bun';
import {test,expect} from 'bun:test';
import {migrateAuthority} from '../../packages/core/src/storage/self-hosted/migration.ts';
import {migrateApprovalLedger} from '../../packages/data/src/oa/migrations/approval-ledger.ts';
import {approvalDatabase} from '../../packages/core/src/oa/reconcile.ts';
import {expenseClaims} from '../../packages/core/src/oa/claims.ts';
import {createOutbox} from '../../packages/core/src/oa/outbox.ts';
import {createSendWorker} from '../../apps/oa-connector/send-worker.ts';
import {operationRoute} from '../../apps/web-api/src/oa/operations.ts';

const child=process.env.FM_OUTBOX_CHILD;
if(child)test('isolated sender',async()=>{
  const {scope,first,url}=JSON.parse(child);
  const database=process.env.FM_TEST_DB!;
  if(!/^flowmate_pa_test_[a-f0-9]{12}$/.test(database)||!/^http:\/\/127\.0\.0\.1:\d+$/.test(url))throw Error('Invalid fixture');
  const sql=new SQL({adapter:'postgres',hostname:'127.0.0.1',port:54321,database,username:database+'_app',password:process.env.FM_TEST_PASS!});
  try{
    const store=createOutbox(approvalDatabase(sql,scope),{worker:crypto.randomUUID(),leaseMs:60000,allowed:()=>true});
    const sender=createSendWorker(store,{verify:async()=>true,create:async()=>{
      const data=await (await fetch(url,{method:'POST'})).json();
      return {state:'pending',instanceId:data.instanceId};
    }});
    if(await sender.send(first,1)==='PENDING')console.log('DELIVERED');
  }finally{await sql.close();}
});
const database=process.env.FM_TEST_DB;
if(!child)test.skipIf(!database)('only one isolated process receives the claim and uncertain delivery never retries',async()=>{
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
      for(let n=41;n<66;n++){
      command.workId=n;
      const ids=tx`${instanceId},${workspaceId},${n}`;
      await tx`INSERT INTO pa.works VALUES(${ids},'org','applicant',2,'completed','{}')`;
      await tx`INSERT INTO pa.items VALUES(${ids},7,'accepted','{"document_id":10,"document_version":"v1"}',${JSON.stringify(decision)}::text::jsonb)`;
      await tx`INSERT INTO pa.source_files VALUES(${ids},10,'v1',jsonb_build_object('expenseId',${'expense-'+n}::text))`;
      await tx`INSERT INTO pa.candidates VALUES(${ids},7,3,2,${JSON.stringify(candidate)}::text::jsonb)`;
      await tx`INSERT INTO pa.operations VALUES(${ids},'disposed',${JSON.stringify(command)}::text::jsonb,'{"revision":2,"receipt":"ok"}')`;
      }
      await tx`INSERT INTO pa.oa_identity VALUES(${keys},'c','applicant','platform-member','department',now()+interval '1 hour',1)`;
    });
    const db=approvalDatabase(sql,scope);
    let authorized=true;
    const claims=expenseClaims(db,{allowed:()=>true,now:Date.now,validMs:60000});
    async function queue(workId:number){
      const draft=await claims.create(actor,'draft-'+workId,{workId:String(workId),itemId:'7',dispositionRequestId:'disposed',provider:'feishu',purpose:'Travel'});
      const ticket=await claims.preview(actor,'preview-'+workId,draft.claimId,1);
      return (await claims.confirmDraft(actor,'submit-'+workId,draft.claimId,1,ticket.confirmation)).operationId as string;
    }
    let requests=0;
    const server=Bun.serve({hostname:'127.0.0.1',port:0,fetch(){requests++;return Response.json({instanceId:'one'});}});
    const first=await queue(41);
    try{
      async function compete(){
        const env={PATH:process.env.PATH,SystemRoot:process.env.SystemRoot,TMP:process.env.TMP,TEMP:process.env.TEMP,
          FM_TEST_DB:database,FM_TEST_PASS:process.env.FM_TEST_PASS,FM_OUTBOX_CHILD:JSON.stringify({scope,first,url:server.url.origin})};
        const child=Bun.spawn([process.execPath,'--no-env-file','test',import.meta.path],{env,stdout:'pipe',stderr:'pipe'});
        const [code,output,errors]=await Promise.all([child.exited,new Response(child.stdout).text(),new Response(child.stderr).text()]);
        if(code!==0)throw Error(errors.slice(-650));
        return output.includes('DELIVERED');
      }
      expect((await Promise.all([compete(),compete()])).filter(Boolean)).toHaveLength(1);
      expect(requests).toBe(1);
    }finally{await server.stop(true);}
    const route=operationRoute(db,()=>authorized);
    const get=(id:string,user=actor)=>route(new Request('https://test.invalid/api/v2/workspaces/'+workspaceId+'/oa/operations/'+id),user);
    expect(await (await get('by-key?key=submit-41')).json()).toMatchObject({operationId:first,state:'PENDING'});
    expect(await (await get(first)).json()).toMatchObject({instanceId:'one',state:'PENDING'});
    expect((await get(first,{...actor,userId:'stranger'})).status).toBe(404);
    const store=createOutbox(db,{worker:'second',leaseMs:60000,allowed:()=>authorized});
    const second=await queue(42);
    const lease=await store.claimSubmission(second,1);
    expect(lease).toBeTruthy();
    expect(await store.finish({...lease!,fence:lease!.fence+1},{state:'pending',instanceId:'wrong'})).toBe(false);
    expect(await store.finish({...lease!,epoch:0},{state:'pending',instanceId:'wrong'})).toBe(false);
    await db.transaction(async tx=>{await tx`UPDATE pa.oa_outbox SET lease_until=now()-interval '1 second' WHERE operation_id=${second}`;});
    expect(await store.claimSubmission(second,1)).toBeNull();
    expect(await store.finish(lease!,{state:'pending',instanceId:'late'})).toBe(false);
    expect((await (await get(second)).json()).state).toBe('UNKNOWN');
    const third=await queue(43);
    const worker=createSendWorker(store,{verify:async()=>true,create:async()=>{requests++;throw Error('lost reply');}});
    expect(await worker.send(third,1)).toBe('UNKNOWN');
    expect(await worker.send(third,1)).toBe('unavailable');
    expect(requests).toBe(2);
    const fourth=await queue(44);
    authorized=false;
    await expect(worker.send(fourth,1)).rejects.toThrow();
    expect((await get(first)).status).toBe(404);
    authorized=true;
    await expect(worker.send(fourth,0)).rejects.toThrow();
    expect(await createSendWorker(store,{verify:async()=>false,create:async()=>{throw Error('no call');}}).send(fourth,1)).toBe('UNKNOWN');
    expect(requests).toBe(2);
    expect(await db.transaction(async tx=>tx`SELECT state FROM pa.oa_outbox WHERE state='UNKNOWN'`)).toHaveLength(3);
    const times=[];
    for(let n=45;n<66;n++){
      const id=await queue(n),start=performance.now();
      const receipt=await store.claimSubmission(id,1);
      if(n>45)times.push(Math.round((performance.now()-start)*1000));
      expect(await store.finish(receipt!,{state:'unknown'})).toBe(true);
    }
    console.log('Claim microseconds',JSON.stringify(times));
    expect(await db.transaction(async tx=>tx`SELECT * FROM pa.oa_instance`)).toHaveLength(1);
  }finally{await sql.close();await migrator.close();}
},30000);
