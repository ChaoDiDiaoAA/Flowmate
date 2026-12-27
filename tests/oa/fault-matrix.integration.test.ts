import {SQL} from 'bun';
import {test,expect} from 'bun:test';
import {migrateAuthority} from '../../packages/core/src/storage/self-hosted/migration.ts';
import {migrateApprovalLedger} from '../../packages/data/src/oa/migrations/approval-ledger.ts';
import {approvalDatabase} from '../../packages/core/src/oa/reconcile.ts';

import {projectDecision} from '../../packages/core/src/oa/projection.ts';
import {historyRoute} from '../../apps/web-api/src/oa/history.ts';
import {expenseClaims} from '../../packages/core/src/oa/claims.ts';
import {createOutbox} from '../../packages/core/src/oa/outbox.ts';
import {createSendWorker} from '../../apps/oa-connector/send-worker.ts';
import {createReadWorker} from '../../apps/oa-connector/read-worker.ts';
import {verifyPlatform,type Observation} from '../journeys/oa-matrix/evidence.ts';
import {scenarios} from '../fixtures/oa-matrix/scenarios.ts';

test('missing DingTalk detail cannot use Feishu evidence or a previous revision',()=>{
  const row:Observation={provider:'dingtalk',scenario:'O05',revision:1,workspace:'test',claim:'A',
    result:'pass',source:'controlled',instance:'DT'};
  const foreign={...row,provider:'feishu' as const,instance:'FS'};
  const list=[row,foreign,{...row,revision:2},{...row,claim:'B'},{...row,workspace:'other'}];
  const verify=(items:Observation[],read=true)=>verifyPlatform(items,{read,workspace:'test',claim:'A'},'dingtalk',1);
  const before=verify(list);
  expect(before).toHaveLength(22);
  expect(before.find(x=>x.scenario==='O05')?.controlled).toBe('pass');
  expect(before.every(x=>x.native!=='pass')).toBe(true);
  const after=verify(list.slice(1).concat({...row,instance:undefined}));
  expect(after.filter((entry,i)=>entry.controlled!==before[i].controlled).map(x=>x.scenario)).toEqual(['O05']);
  expect(after.find(x=>x.scenario==='O05')?.controlled).toBe('blocked');
  expect(verify(list,false)).toEqual([]);
  expect(verify(list.concat({...row,result:'fail'})).find(x=>x.scenario==='O05')?.controlled).toBe('fail');
  expect(scenarios.length).toBe(22);
});

const database=process.env.FM_TEST_DB;
test.skipIf(!database)('Each provider isolates lost submissions and recovers only a unique instance',async()=>{
  if(!database||!/^flowmate_pa_test_[a-f0-9]{12}$/.test(database))throw Error('test database required');
  const config={adapter:'postgres' as const,hostname:'127.0.0.1',port:54321,database,max:3};
  const migrator=new SQL({...config,username:database+'_migrator',password:process.env.FM_TEST_MIGRATOR!});
  const sql=new SQL({...config,username:database+'_app',password:process.env.FM_TEST_PASS!});
  try{
    await migrateAuthority(migrator,database);
    await migrateApprovalLedger(migrator,database);
    for(const provider of ['feishu','dingtalk'] as const){
      const instanceId=crypto.randomUUID(),workspaceId=crypto.randomUUID();
      const scope={instanceId,workspaceId,tenantId:'tenant',connectionId:'c',epoch:1};
      const actor={orgId:'org',userId:'applicant',roles:['applicant']};
      await migrator.begin(async tx=>{
        await tx.unsafe('SET LOCAL ROLE '+database+'_owner');
        const keys=tx`${instanceId},${workspaceId},'tenant'`;
        await tx`INSERT INTO pa.oa_connection(instance_id,workspace_id,tenant_id,connection_id,provider,org_id,app_id,epoch,enabled,template_id,template_revision)
          VALUES(${keys},'c',${provider},'org','app',1,true,'template',1)`;
        const decision={kind:'accepted',candidateRef:{id:3,sequence:2},acceptRequest:{
          operationRef:'review-1',jobId:4,expectedCandidateId:3,expectedRevision:1,candidateId:3,dirty:false}};
        const command={workId:41,itemId:7,expectedRevision:1,requestId:'disposed',decision};
        const normalized=(value:string)=>({normalized:value});
        const fields={netAmount:normalized('99.00'),taxAmount:normalized('1.00'),totalAmount:normalized('100.00'),
          invoiceNumber:normalized('N1'),sellerName:normalized('Example'),currency:normalized('CNY')};
        const candidate={status:'accepted',sequence:2,job_id:4,documentVersion:1,fields_json:JSON.stringify(fields)};
        for(let n=41;n<45;n++){
          command.workId=n;
          candidate.fields_json=JSON.stringify(n===42?{...fields,totalAmount:normalized('100.01'),netAmount:normalized('99.01')}:fields);
          const ids=tx`${instanceId},${workspaceId},${n}`;
          await tx`INSERT INTO pa.works VALUES(${ids},'org','applicant',2,'completed','{}')`;
          await tx`INSERT INTO pa.items VALUES(${ids},7,'accepted','{"document_id":10,"document_version":"v1"}',${JSON.stringify(decision)}::text::jsonb)`;
          await tx`INSERT INTO pa.source_files VALUES(${ids},10,'v1',jsonb_build_object('expenseId',${n===41?'shared':provider+'-expense-'+n}::text))`;
          await tx`INSERT INTO pa.candidates VALUES(${ids},7,3,2,${JSON.stringify(candidate)}::text::jsonb)`;
          await tx`INSERT INTO pa.operations VALUES(${ids},'disposed',${JSON.stringify(command)}::text::jsonb,'{"revision":2,"receipt":"ok"}')`;
        }
        await tx`INSERT INTO pa.oa_identity VALUES(${keys},'c','applicant','platform-member','department',now()+interval '1 hour',1)`;
      });
      const db=approvalDatabase(sql,scope);
      let enabled=true,posts=0,reads=0,renewed=0,waited=0;
      const claims=expenseClaims(db,{allowed:()=>enabled,now:Date.now,validMs:60000});
      const input={workId:'41',itemId:'7',dispositionRequestId:'disposed',provider,purpose:'Travel'};
      await expect(claims.create(actor,'missing',{...input,dispositionRequestId:'missing'})).rejects.toThrow();
      if(provider==='dingtalk'){
        await expect(claims.create(actor,'duplicate',input)).rejects.toThrow('expense_occupied');
        input.workId='43';
    }
      const {claimId}=await claims.create(actor,'draft',input);
      const ticket=await claims.preview(actor,'preview',claimId,1);
      expect(ticket.amountMinor).toBe(10000);
      const confirm=()=>claims.confirmDraft(actor,'submit',claimId,1,ticket.confirmation);
      const [one,two]=await Promise.all([confirm(),confirm()]);
      expect(one).toEqual(two);
      await expect(claims.confirmDraft(actor,'submit',claimId,1,'another')).rejects.toThrow();
      const store=createOutbox(db,{worker:'connector',leaseMs:30000,allowed:(_,platform,amount)=>enabled&&platform===provider&&amount<=10000});
      const sender=createSendWorker(store,{verify:async()=>true,create:async()=>{
        posts++;
        throw Error('lost after acceptance');
      }});
      enabled=false;
      await expect(sender.send(one.operationId,1)).rejects.toThrow();
      expect(posts).toBe(0);
      enabled=true;
      const send=()=>sender.send(one.operationId,1);
      expect((await Promise.all([send(),send()])).sort()).toEqual(['UNKNOWN','unavailable']);
      expect(await send()).toBe('unavailable');
      expect(posts).toBe(1);
      const external=provider+'-1';
      let ids:string[]=[],offset=0;
      const reader=createReadWorker({db,allowed:()=>enabled,now:()=>2000,overlapMs:10,retentionMs:5000,
        async refresh(){renewed++;},async wait(ms){waited+=ms;},
        async page(){
          if(++reads===1)throw Error(provider+'_http_401');
          if(reads===2)throw Error(provider+'_http_429');
          return {ids,next:null};
        },
        async detail(instanceId,original){
          return {...original,instanceId,amountMinor:original.amountMinor+offset,status:'PENDING'};
        }});
      const replay=()=>reader.reconcile(claimId,1,1000);
      expect(await replay()).toEqual({state:'HOLD',reason:'absent'});
      expect([renewed,waited]).toEqual([1,1000]);
      ids=[external,'duplicate'];
      expect(await replay()).toEqual({state:'HOLD',reason:'ambiguous'});
      ids=[external];offset=1;
      expect(await replay()).toEqual({state:'HOLD',reason:'mismatch'});
      offset=0;
      const times=[];
      for(let i=0;i<=20;i++){
        const start=performance.now();
        const match=await replay();
        if(i)times.push(Math.round((performance.now()-start)*1000));
        expect(match).toMatchObject({state:'MATCH',detail:{provider,instanceId:external}});
    }
      console.log(provider,'Measure microseconds',JSON.stringify(times));
      const before=reads;
      enabled=false;
      await expect(replay()).rejects.toThrow();
      expect(reads).toBe(before);
      enabled=true;
      const high=await claims.create(actor,'high',{...input,workId:'42'});
      const preview=await claims.preview(actor,'preview-high',high.claimId,1);
      expect(preview.amountMinor).toBe(10001);
      const excess=await claims.confirmDraft(actor,'confirm-high',high.claimId,1,preview.confirmation);
      await expect(sender.send(excess.operationId,1)).rejects.toThrow();
      expect(posts).toBe(1);
      const original=await claims.create(actor,'original',{...input,workId:'44'});
      const ticket44=await claims.preview(actor,'check',original.claimId,1);
      const queued=await claims.confirmDraft(actor,'queue',original.claimId,1,ticket44.confirmation);
      const submission=await store.claimSubmission(queued.operationId,1);
      if(!submission||!await store.permit(submission))throw Error('missing permission');
      const id=provider+'-44';
      expect(await store.finish(submission,{state:'pending',instanceId:id})).toBe(true);
      const detail={instanceId:id,provider,orgId:'org',appId:'app',templateId:'template',applicant:'platform-member',
        amountMinor:10000,currency:'CNY',revision:1,reference:submission.reference,uuid:submission.snapshot.uuid};
      const project=(status:string,seq:number)=>db.transaction(tx=>projectDecision(tx,scope,original.claimId,
        {...detail,status,result:'agree'},seq,()=>enabled,'note'));
      const pending=provider==='feishu'?'PENDING':'RUNNING',approved=provider==='feishu'?'APPROVED':'COMPLETED';
      expect(await project(pending,0)).toMatchObject({state:'PENDING',stateSeq:0});
      enabled=false;
      await expect(project(approved,0)).rejects.toThrow();
      enabled=true;
      for(const seq of [0,1,1])expect(await project(approved,seq)).toMatchObject({state:'APPROVED',stateSeq:1});
      await expect(project(pending,1)).rejects.toThrow();
      const history=historyRoute(db,{allowed:()=>enabled,opinion:()=>'<script>ignore</script>'});
      const request=()=>new Request('https://test.invalid/api/v2/workspaces/'+workspaceId+'/oa/claims/'+original.claimId);
      const receipt=await (await history(request(),actor)).json();
      expect(receipt).toMatchObject({state:'APPROVED',instanceId:id,sessionId:original.sessionId,stateSeq:1});
      expect(JSON.stringify(receipt)).not.toContain('script');
      expect(await db.transaction(async tx=>tx`SELECT consumer FROM pa.oa_projection WHERE seq=1`)).toHaveLength(5);
      if(process.env.FM_OA_RECEIPT_UI==='1'){
        const {checkReceipt}=await import('../journeys/oa-matrix/receipt.ts');
        await checkReceipt(workspaceId,original.claimId,original.sessionId,id,history,()=>{enabled=false;});
        enabled=true;
      }
      expect(await project(provider==='feishu'?'CANCELED':'TERMINATED',1)).toMatchObject({state:'HOLD',stateSeq:2});
      enabled=false;
      expect((await history(request(),actor)).status).toBe(403);
      enabled=true;
      if(provider==='feishu')continue;
      await sql.close();
      await expect(replay()).rejects.toThrow();
      expect(reads).toBe(before);
    }
  }finally{await sql.close();await migrator.close();}
},60000);
