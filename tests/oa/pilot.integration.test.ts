import {SQL} from 'bun';
import {test,expect} from 'bun:test';
import {migrateAuthority} from '../../packages/core/src/storage/self-hosted/migration.ts';
import {migrateApprovalLedger} from '../../packages/data/src/oa/migrations/approval-ledger.ts';
import {approvalDatabase} from '../../packages/core/src/oa/reconcile.ts';

import {openApprovalStore} from '../../packages/core/src/oa/grants.ts';
import {checkPilot,checkSelfReview,type PilotReview} from '../journeys/oa-pilot/permit.ts';
import {expenseClaims} from '../../packages/core/src/oa/claims.ts';
import {createOutbox} from '../../packages/core/src/oa/outbox.ts';
import {createSendWorker} from '../../apps/oa-connector/send-worker.ts';

const sample:PilotReview={tenant:'tenant',provider:'feishu',applicant:'applicant',actor:'applicant',claim:'draft',
  revision:1,confirmedRevision:1,amountMinor:10000,verifiedAmount:10000,ceiling:10000,
  enterprise:true,finance:true,noPayment:true,read:true,send:true,verified:true,priorAttempts:0,stopped:false};

test('rehearsal refuses unsigned, stale, ambiguous or unrelated requests on both providers',()=>{
  for(const provider of ['feishu','dingtalk'] as const){
    const review={...sample,provider};
    const check=(changes:Partial<PilotReview>)=>checkPilot('tenant',provider,10000,{...review,...changes});
    for(const invalid of [{finance:false},{enterprise:false},{send:false},{noPayment:false},{read:false},
      {confirmedRevision:0},{verified:false},{amountMinor:10001,verifiedAmount:10001},{priorAttempts:1},
      {amountMinor:0},{amountMinor:NaN},{tenant:'foreign'},{stopped:true},{actor:'other'},{verifiedAmount:9999},
      {provider:provider==='feishu'?'dingtalk' as const:'feishu' as const}]){
      expect(check(invalid).permit).toBe(false);
    }
    expect(check({read:false})).toEqual({permit:false,reason:'denied'});
    expect(checkPilot('tenant',provider,10001,{...review,amountMinor:10001,verifiedAmount:10001}).permit).toBe(false);
    expect(check({}).permit).toBe(true);
  }
});
test('the self-review exercise cannot reuse an approval or grant production access',()=>{
  for(const provider of ['feishu','dingtalk'] as const){
    const amountMinor=provider==='feishu'?1:2;
    const scope={provider,amountMinor,actor:'member',approvers:['member'],confirmed:true,synthetic:true,
      noPayment:true,noPosting:true,previousAttempts:0,departmentVerified:true};
    expect(checkSelfReview(scope)).toBe(true);
    for(const input of [{amountMinor:3-amountMinor},{synthetic:false},{noPayment:false},{noPosting:false},
      {previousAttempts:1},{confirmed:false},{actor:''},{approvers:['other']},{approvers:['member','other']}]){
      expect(checkSelfReview({...scope,...input})).toBe(false);
    }
    if(provider==='dingtalk')expect(checkSelfReview({...scope,departmentVerified:false})).toBe(false);
    expect(checkPilot('tenant',provider,10000,{...sample,provider,finance:false})).toMatchObject({permit:false});
  }
});
const database=process.env.FM_TEST_DB;
test.skipIf(!database)('separate local permissions gate a single controlled attempt',async()=>{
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
  const fields={netAmount:normalized('99.00'),taxAmount:normalized('1.00'),totalAmount:normalized('100.00'),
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
    let access=true;
    const grants=await openApprovalStore({scope,sql,originalVolume:async()=>true,authorized:()=>access,agentEnabled:()=>true});
    expect(await grants.status()).toMatchObject({send:false,read:false,agent:true});
    await grants.enable('read');
    const claims=expenseClaims(db,{allowed:()=>true,now:Date.now,validMs:60000});
    const draft=await claims.create(actor,'draft',{workId:'41',itemId:'7',dispositionRequestId:'disposed',provider:'feishu',purpose:'Test'});
    const ticket=await claims.preview(actor,'preview',draft.claimId,1);
    const queued=await claims.confirmDraft(actor,'confirm',draft.claimId,1,ticket.confirmation);
    const review={...sample,claim:draft.claimId,amountMinor:ticket.amountMinor,verifiedAmount:10000,ceiling:10000,finance:false};
    const inspect=()=>grants.transaction('read',async tx=>{
      const [row]=await tx`SELECT owner_id,revision FROM pa.oa_claim WHERE claim_id=${draft.claimId}`;
      return checkPilot(scope.tenantId,'feishu',10000,{...review,actor:row.owner_id,revision:Number(row.revision)});
    });
    let attempts=0;
    const store=createOutbox(db,{worker:'pilot',leaseMs:10000,allowed:(_actor,_platform,amount)=>amount===ticket.amountMinor});
    const send=async()=>{
      if(!(await grants.status()).send||!(await inspect()).permit)return 'blocked';
      return createSendWorker(store,{verify:async()=>true,create:async()=>{attempts++;throw Error('timeout');}}).send(queued.operationId,1);
    };
    expect(await send()).toBe('blocked');
    await grants.enable('send');
    const times=[];
    for(let i=0;i<=20;i++){
      const start=performance.now();
      expect((await inspect()).permit).toBe(false);
      if(i)times.push(Math.round((performance.now()-start)*1000));
    }
    console.log('Measure microseconds',JSON.stringify(times));
    expect(await send()).toBe('blocked');
    expect(attempts).toBe(0);
    review.finance=true;
    expect(await send()).toBe('UNKNOWN');
    grants.disable('send');
    expect(await send()).toBe('blocked');
    expect(attempts).toBe(1);
    expect(await grants.status()).toMatchObject({read:true,send:false});
    access=false;
    await expect(inspect()).rejects.toThrow();
    grants.close();
  }finally{await sql.close();await migrator.close();}
},30000);
