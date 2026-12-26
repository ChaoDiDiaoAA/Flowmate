import { createWebApi } from '../../apps/web-api/src/entry.ts';
import { SQL } from 'bun';
import { migrateAuthority } from '../../packages/core/src/storage/self-hosted/migration.ts';
import { migrateControl,controlStorage } from '../../apps/pa-control/postgres.ts';
import { createInvoiceSourceRoute } from '../../apps/web-api/src/oa/invoices.ts';
import { expenseTransfers,readExpense } from '../../packages/core/src/oa/source.ts';
import { expect, test } from 'bun:test';
import { resolveExpense, checkReview } from '../../packages/core/src/oa/source.ts';

const actor = { orgId:'demo', userId:'owner', roles:['applicant'] };
const scope = { ...actor, workspaceId:'workspace-a' };
const reference = { workId:'41', itemId:'7', dispositionRequestId:'disposed', documentVersion:1 };
const review = { decision:'ACCEPT' as const, number:'N1', seller:'Example', amountMinor:22600, taxMinor:2600 };
const source = {
  ...reference, orgId:scope.orgId, workspaceId:scope.workspaceId, userId:actor.userId,
  invoiceId:'10', expenseId:'entitlement-10', reviewId:'review-1', reviewVersion:1, accepted:true,
  disposition:'accepted', candidateId:3, acceptedCandidateId:3, candidateSequence:2, reviewedSequence:2,
  number:'N1', seller:'Example', net:'200.00', tax:'26.00', total:'226.00', currency:'CNY',
};
test('only the original human decision and current disposition determine the amount', () => {
  expect(resolveExpense(scope,reference,{...source, amountMinor:1})).toMatchObject({amountMinor:22600, taxMinor:2600});
  for (const patch of [{disposition:null},{accepted:false},{acceptedCandidateId:2},{reviewVersion:2},
    {reviewedSequence:3},{currency:'USD'},{total:'200.00'},{tax:'-1.00'},{net:'1.123'},
    {itemId:'9'},{workspaceId:'other'},{orgId:'other'},{userId:'other'},{dispositionRequestId:'old'}])
    expect(()=>resolveExpense(scope,reference,{...source,...patch})).toThrow();
  expect(()=>resolveExpense({...scope,roles:[]},reference,source)).toThrow();
});
test('a human review compares the net, tax and original invoice identity', () => {
  const invoice={...source,tax:'18.00',total:'218.00'};
  const corrected={...review,taxMinor:1800,amountMinor:21800};
  expect(()=>checkReview(invoice,{...corrected,amountMinor:20000})).toThrow();
  expect(()=>checkReview(invoice,{...corrected,number:'N2'})).toThrow();
  expect(()=>checkReview(invoice,{...corrected,seller:'Other'})).toThrow();
  expect(()=>checkReview(invoice,corrected)).not.toThrow();
});

const database=process.env.FM_TEST_DB;
test.skipIf(!database)('the original transfer survives a lost response without exposing another workspace',async()=>{
  if(!database||!/^flowmate_pa_test_[a-f0-9]{12}$/.test(database))throw Error('test database required');
  const connection={adapter:'postgres' as const,hostname:'127.0.0.1',port:54321,database,max:3};
  const migration=new SQL({...connection,username:database+'_migrator',password:process.env.FM_TEST_MIGRATOR!});
  const sql=new SQL({...connection,username:database+'_app',password:process.env.FM_TEST_PASS!});
  const workspaceId=crypto.randomUUID(),instanceId=crypto.randomUUID();
  const caller={workspaceId,instanceId,userId:actor.userId};
  const decision={kind:'accepted',candidateRef:{id:3,sequence:2},acceptRequest:{
    operationRef:'review-1',jobId:4,expectedCandidateId:3,expectedRevision:1,candidateId:3,dirty:false}};
  const command={workId:41,itemId:7,expectedRevision:1,requestId:'disposed',decision};
  const normalized=(value:string)=>({normalized:value});
  const fields={netAmount:normalized('200.00'),taxAmount:normalized('26.00'),totalAmount:normalized('226.00'),
    invoiceNumber:normalized('N1'),sellerName:normalized('Example'),currency:normalized('CNY')};
  const candidate={status:'accepted',sequence:2,job_id:4,documentVersion:1,fields_json:JSON.stringify(fields)};
  try {
    await migrateAuthority(migration,database);
    await migrateControl(migration,database,caller);
    const store=await controlStorage(sql,caller);
    await migration.begin(async tx=>{
      await tx.unsafe('SET LOCAL ROLE '+database+'_owner');
      const ids=tx`${instanceId},${workspaceId},41`;
      await tx`INSERT INTO pa.works VALUES(${ids},'demo','owner',2,'completed','{}')`;
      await tx`INSERT INTO pa.items VALUES(${ids},7,'accepted','{"document_id":10,"document_version":"v1"}',${JSON.stringify(decision)}::text::jsonb)`;
      await tx`INSERT INTO pa.source_files VALUES(${ids},10,'v1','{"expenseId":"entitlement-10"}')`;
      await tx`INSERT INTO pa.candidates VALUES(${ids},7,3,2,${JSON.stringify(candidate)}::text::jsonb)`;
    });
    const current={...actor,workspaceId};
    const resolve=()=>store.transaction(tx=>readExpense(tx,current,reference));
    await expect(resolve()).rejects.toThrow('invalid_source');
    await store.transaction(async tx=>{
      await tx`INSERT INTO pa.operations VALUES(${instanceId},${workspaceId},41,'disposed',
        ${JSON.stringify(command)}::text::jsonb,'{"revision":2,"receipt":"ok"}')`;
    });
    expect(await resolve()).toMatchObject({amountMinor:22600});
    const samples=[];
    for(let i=0;i<20;i++){
      const start=performance.now();
      expect((await resolve()).amountMinor).toBe(22600);
      samples.push(Math.round((performance.now()-start)*1000));
    }
    console.log('Isolated expense query, microseconds',JSON.stringify(samples));
    let active=true,returned=0,accepted=0,registered=0;
    const route=createInvoiceSourceRoute({
      allowed:async scope=>active&&scope.workspaceId===workspaceId,
      register:async()=>{registered++;return {invoiceId:'10',documentVersion:1};},
      original:async()=>({documentVersion:1,face:source}),
      review:async(_scope,_id,_key,_version,input)=>{
        if(input.decision==='RETURN'){returned++;return {reviewId:'returned'};}
        accepted++;return {reviewId:'review-1',workId:'41',dispositionRequestId:'disposed'};
      },
      trace:async()=>({workId:'41',itemId:'7',stateSeq:2,allowed:['trace']}),
      transfers:expenseTransfers(store),
    });
    let handle:(req:Request)=>Promise<Response>;
    const server=Bun.serve({hostname:'127.0.0.1',port:0,fetch:req=>handle(req)});
    const origin=server.url.origin;
    const session=crypto.randomUUID(),csrf=crypto.randomUUID();
    handle=createWebApi({origin,audit:()=>{},operations:{async lookupOperation(){return null;},async waitForChange(){}},
      source:{
        async lookup(token){return token===session?{userId:actor.userId,orgId:actor.orgId,csrf,
          expiresAt:new Date(Date.now()+60000).toISOString()}:null;},
        async membership(_user,orgId){return {orgId,roles:active?['applicant','reviewer']:[]};},
        async memberships(){return {items:[],next:null};},
        async redeem(){return null;},async rotate(){return null;},async revoke(){},
      },workspace:route});
    const headers={origin,Cookie:'__Host-flowmate='+session,'X-Flowmate-CSRF':csrf};
    const request=(path:string,data?:unknown,key='one',space:string=workspaceId,tag='1')=>
      fetch(new URL('/api/v2/workspaces/'+space+'/'+path,server.url),{
        method:data===undefined?'GET':'POST',headers:{...headers,'Content-Type':'application/json','Idempotency-Key':key,'If-Match':'"'+tag+'"'},
        body:JSON.stringify(data)});
    try {
      const endpoint=origin+'/api/v2/workspaces/'+workspaceId+'/invoices';
      expect((await fetch(endpoint)).status).toBe(401);
      expect((await fetch(endpoint,{method:'POST',headers:{...headers,'X-Flowmate-CSRF':'invalid'}})).status).toBe(403);
      const form=new FormData();
      form.set('file',new File(['wrong'], 'sample.txt',{type:'text/plain'}));
      expect((await fetch(endpoint,{method:'POST',headers:{...headers,'Idempotency-Key':'unsupported'},body:form})).status).toBe(415);
      expect((await request('invoices',{originalId:'10'})).status).toBe(201);
      expect((await request('invoices/10/reviews',{...review,amountMinor:20000},'bad')).status).toBe(422);
      expect((await request('invoices/10/reviews',review,'prior',workspaceId,'2')).status).toBe(412);
      expect(await (await request('invoices/10/reviews',{...review,decision:'RETURN'},'return')).json()).toEqual({reviewId:'returned'});
      expect((await request('invoices/10/reviews',review,'review')).status).toBe(201);
      expect(await (await request('invoices/10/trace')).json()).toMatchObject({workId:'41',itemId:'7'});
      const input={...reference,transferId:'T1'};
      const lost=await request('oa/transfers',input,'handoff');
      expect(lost.status).toBe(201);
      await lost.body?.cancel();
      const recovered=await (await request('oa/transfers/T1')).json() as {state:string;receipt:string};
      expect(recovered.state).toBe('accepted');
      expect(await (await request('oa/transfers',input,'handoff')).json()).toMatchObject({receipt:recovered.receipt});
      expect((await request('oa/transfers',{...input,transferId:'T2'},'handoff')).status).toBe(409);
      const other=crypto.randomUUID();
      await expect(expenseTransfers(store).find({...current,workspaceId:other},'T1')).rejects.toThrow('not_found');
      await expect(expenseTransfers(store).find({...current,userId:'other'},'T1')).rejects.toThrow('not_found');
      expect((await request('oa/transfers/T1',undefined,'one',crypto.randomUUID())).status).toBe(404);
      expect((await request('oa/transfers/unknown')).status).toBe(404);
      active=false;
      expect((await request('oa/transfers/T1')).status).toBe(404);
      expect((await request('oa/transfers',input,'handoff')).status).toBe(404);
      expect([registered,returned,accepted]).toEqual([1,1,1]);
      expect(await store.transaction(async tx=>(await tx`SELECT * FROM pa.operations WHERE request->>'kind'='oa-transfer'`).length)).toBe(1);
    }finally{server.stop(true);}
  }finally{await Promise.all([sql.close(),migration.close()]);}
},30000);
