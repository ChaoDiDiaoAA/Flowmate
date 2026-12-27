import {SQL} from 'bun';
import {test,expect} from 'bun:test';
import {migrateAuthority} from '../../packages/core/src/storage/self-hosted/migration.ts';
import {migrateApprovalLedger} from '../../packages/data/src/oa/migrations/approval-ledger.ts';
import {approvalDatabase} from '../../packages/core/src/oa/reconcile.ts';

import {createReadWorker} from '../../apps/oa-connector/read-worker.ts';
import {bootConnector} from '../../apps/oa-connector/boot.ts';
import {verifyStop} from '../journeys/oa-shutdown/outstanding.ts';
import {createOutbox} from '../../packages/core/src/oa/outbox.ts';
import {createSendWorker} from '../../apps/oa-connector/send-worker.ts';
import {expenseClaims} from '../../packages/core/src/oa/claims.ts';

const database=process.env.FM_TEST_DB;
test.skipIf(!database)('restart preserves in-flight operations without a new permission',async()=>{
  if(!database||!/^flowmate_pa_test_[a-f0-9]{12}$/.test(database))throw Error('test database required');
  const config={adapter:'postgres' as const,hostname:'127.0.0.1',port:54321,database,max:3};
  const migrator=new SQL({...config,username:database+'_migrator',password:process.env.FM_TEST_MIGRATOR!});
  const sql=new SQL({...config,username:database+'_app',password:process.env.FM_TEST_PASS!});
  const instanceId=crypto.randomUUID(),workspaceId=crypto.randomUUID();
  const scope={instanceId,workspaceId,tenantId:'tenant',connectionId:'c',epoch:1};
  const provider=process.env.FM_TEST_OA_PROVIDER==='dingtalk'?'dingtalk':'feishu';
  const actor={orgId:'org',userId:'applicant',roles:['applicant']};
  try{
    if(process.env.FM_REOPEN_TEST==='1'){
      const [prior]=await migrator.begin(async tx=>{
        await tx.unsafe('SET LOCAL ROLE '+database+'_owner');
        return tx`SELECT instance_id,workspace_id,provider FROM pa.oa_connection`;
      });
      expect(prior.provider).toBe(provider);
      const persisted={...scope,instanceId:prior.instance_id,workspaceId:prior.workspace_id};
      const restored=await bootConnector({internal:true,scope:persisted,sql,originalVolume:async()=>true,
        authorized:action=>action!=='send',agentEnabled:()=>true});
      expect(await restored.status()).toEqual({agent:true,read:false,send:false});
      await restored.enable('read');
      const rows=await verifyStop(restored,persisted,'tenant','c',new Date());
      expect(rows.map(row=>row.state).sort()).toEqual(['PENDING','QUEUED','SENDING','UNKNOWN']);
      expect(rows.find(row=>row.state==='PENDING')?.externalId).toBe(provider+'-native-test');
      expect(rows.every(row=>row.expiredIdentity)).toBe(true);
      const db=approvalDatabase(sql,persisted);
      const bound=rows.find(row=>row.state==='PENDING')!;
      const permission=await restored.status();
      let details=0;
      const reader=createReadWorker({db,allowed:()=>permission.read,now:Date.now,overlapMs:0,retentionMs:60000,
        async refresh(){throw Error('unexpected refresh');},async wait(){throw Error('unexpected wait');},
        async page(){throw Error('bound receipt must not be rediscovered');},
        async detail(id,original){
          details++;
          return {...original,instanceId:id,status:provider==='feishu'?'APPROVED':'COMPLETED',result:'agree'};
        }});
      const match=await reader.reconcile(bound.claimId,bound.revision,0);
      expect(match).toMatchObject({state:'MATCH',detail:{provider,instanceId:bound.externalId}});
      expect(details).toBe(1);
      await expect(reader.reconcile(bound.claimId,bound.revision+1,0)).rejects.toThrow('stale_revision');
      expect(details).toBe(1);
      await expect(restored.enable('send')).rejects.toThrow();
      restored.close();
      return;
    }
    await migrateAuthority(migrator,database);
    await migrateApprovalLedger(migrator,database);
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
    let access=true,volume=true,posts=0;
    const boot=()=>bootConnector({internal:true,scope,sql,originalVolume:async()=>volume,authorized:()=>access,agentEnabled:()=>true});
    const original=await boot();
    await original.enable('send');
    await original.enable('read');
    const claims=expenseClaims(db,{allowed:()=>true,now:Date.now,validMs:60000});
    const ids:string[]=[];
    for(let n=41;n<=44;n++){
      const draft=await claims.create(actor,'draft'+n,{workId:String(n),itemId:'7',dispositionRequestId:'disposed',provider,purpose:'Travel'});
      const ticket=await claims.preview(actor,'check'+n,draft.claimId,1);
      ids.push((await claims.confirmDraft(actor,'submit'+n,draft.claimId,1,ticket.confirmation)).operationId);
    }
    const sender=createOutbox(db,{worker:'before',leaseMs:60000,allowed:()=>true});
    const leased=await sender.claimSubmission(ids[0],1);
    expect(leased).not.toBeNull();
    const worker=createSendWorker(sender,{verify:async()=>true,create:async()=>{
      if(++posts===1)throw Error('lost');
      return {state:'pending',instanceId:provider+'-native-test'};
    }});
    expect(await worker.send(ids[1],1)).toBe('UNKNOWN');
    expect(await worker.send(ids[2],1)).toBe('PENDING');
    const cutoff=await db.transaction(async tx=>(await tx`SELECT clock_timestamp()+interval '1 millisecond' AS cutoff`)[0].cutoff);
    await expect(verifyStop(original,scope,'tenant','c',cutoff)).rejects.toThrow('send_enabled');
    original.disable('send');
    const rows=await verifyStop(original,scope,'tenant','c',cutoff);
    expect(rows.map(row=>row.state).sort()).toEqual(['PENDING','QUEUED','SENDING','UNKNOWN']);
    expect(rows.find(row=>row.state==='PENDING')?.externalId).toBe(provider+'-native-test');
    expect(await verifyStop(original,scope,'tenant','c',new Date(0))).toEqual([]);
    original.close();
    const restored=await boot();
    const inspect=()=>verifyStop(restored,scope,'tenant','c',cutoff);
    expect(await restored.status()).toEqual({agent:true,read:false,send:false});
    await expect(inspect()).rejects.toThrow();
    await restored.enable('read');
    await expect(verifyStop(restored,scope,'other','c',cutoff)).rejects.toThrow();
    await expect(verifyStop(restored,scope,'tenant','other',cutoff)).rejects.toThrow();
    const times=[];
    for(let i=0;i<=20;i++){
      const start=performance.now();
      expect(await inspect()).toEqual(rows);
      if(i)times.push(Math.round((performance.now()-start)*1000));
    }
    console.log('Measure microseconds',JSON.stringify(times));
    const restart=createOutbox(db,{worker:'after',leaseMs:60000,allowed:()=>false});
    const resumed=createSendWorker(restart,{verify:async()=>true,create:async()=>{posts++;return {state:'unknown'};}});
    for(const id of ids.slice(0,3))expect(await resumed.send(id,1)).toBe('unavailable');
    await expect(resumed.send(ids[3],1)).rejects.toThrow();
    await expect(resumed.send(ids[3],0)).rejects.toThrow('old_epoch');
    expect(posts).toBe(2);
    expect(await inspect()).toEqual(rows);
    await db.transaction(async tx=>{await tx`UPDATE pa.oa_identity SET valid_until=now()-interval '1 hour'`;});
    expect((await inspect()).every(row=>row.expiredIdentity)).toBe(true);
    expect((await restored.status()).send).toBe(false);
    volume=false;
    await expect(inspect()).rejects.toThrow('original_volume_unavailable');
    volume=true;
    await expect(inspect()).rejects.toThrow();
    await restored.enable('read');
    access=false;
    await expect(inspect()).rejects.toThrow('approval_denied');
    access=true;
    expect(await restored.status()).toMatchObject({send:false,read:false});
    restored.close();
  }finally{await sql.close();await migrator.close();}
},30000);
