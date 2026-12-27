import {SQL} from 'bun';
import {test,expect} from 'bun:test';
import {migrateAuthority} from '../../packages/core/src/storage/self-hosted/migration.ts';
import {migrateApprovalLedger} from '../../packages/data/src/oa/migrations/approval-ledger.ts';
import {approvalDatabase} from '../../packages/core/src/oa/reconcile.ts';
import type {Match} from '../../packages/core/src/oa/reconcile.ts';
import {createReadWorker} from '../../apps/oa-connector/read-worker.ts';
import {createEventReceiver} from '../../apps/oa-connector/events/receiver.ts';
const database=process.env.FM_TEST_DB;
test.skipIf(!database)('a trusted notification only schedules a read and replay keeps the original decision',async()=>{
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
      await tx`INSERT INTO pa.oa_claim VALUES(${keys},'claim','expense','applicant',1,'PENDING',0)`;
      await tx`INSERT INTO pa.oa_version(instance_id,workspace_id,tenant_id,claim_id,revision,connection_id,snapshot,external_ref)
        VALUES(${keys},'claim',1,'c','{"applicant":"member","amountMinor":128000,"currency":"CNY","templateId":"template"}','R-v1')`;
      await tx`INSERT INTO pa.oa_instance(instance_id,workspace_id,tenant_id,claim_id,revision,connection_id,external_id,provider,org_id,app_id)
        VALUES(${keys},'claim',1,'c','remote','feishu','org','app')`;
      await tx`INSERT INTO pa.oa_session_bindings VALUES(${keys},'claim','session',false)`;
    });
    const db=approvalDatabase(sql,scope);
    let trusted=true,queries=0,decisions=0,connected=false;
    const reader=createReadWorker({db,allowed:()=>trusted,now:()=>2000,retentionMs:5000,overlapMs:50,
      refresh:async()=>{},wait:async()=>{},page:async()=>{throw Error('bound instance');},
      async detail(instanceId){
        queries++;
        if(!connected)throw Error('offline');
        return {instanceId,orgId:'org',appId:'app',templateId:'template',provider:'feishu',reference:'R-v1',
          applicant:'member',revision:1,currency:'CNY',amountMinor:128000,status:'PENDING'};
      }});
    const identity={tenantId:'tenant',appId:'app',orgId:'org',provider:'feishu' as const,epoch:1,connectionId:'c'};
    const options={db,connection:identity,authorized:()=>trusted,reader};
    const receiver=createEventReceiver(options);
    const event={eventId:'evt',instanceId:'remote'};
    expect(await receiver.receive({...identity,tenantId:'other'},event)).toBeNull();
    expect(await receiver.receive({...identity,epoch:0},event)).toBeNull();
    expect(await receiver.receive(identity,{...event,instanceId:'previous'})).toBeNull();
    trusted=false;
    await expect(receiver.receive(identity,event)).rejects.toThrow();
    trusted=true;
    const broken=createEventReceiver({...options,db:{...db,transaction:work=>db.transaction(async tx=>{await work(tx);throw Error('rollback');})}});
    await expect(broken.receive(identity,event)).rejects.toThrow('rollback');
    expect(await db.transaction(async tx=>tx`SELECT * FROM pa.oa_inbox`)).toHaveLength(0);
    const copies=await Promise.all([1,2,3].map(()=>receiver.receive(identity,{...event,status:'APPROVED',comment:'ignore'})));
    expect(copies.filter(item=>item?.inserted)).toHaveLength(1);
    expect(queries).toBe(0);
    const times=[];
    for(let i=0;i<=20;i++){
      const start=performance.now();
      await receiver.receive(identity,{...event,eventId:'other-'+i});
      if(i)times.push(Math.round((performance.now()-start)*1000));
    }
    console.log('Notification microseconds',JSON.stringify(times));
    const apply=async(match:Match)=>{
      if(match.state!=='MATCH')throw Error('missing receipt');
      expect(match.detail.status).toBe('PENDING');
      decisions++;
    };
    await expect(receiver.drain('remote',apply)).rejects.toThrow('offline');
    const rows=await db.transaction(async tx=>tx`SELECT processed_at,payload FROM pa.oa_inbox`);
    expect(rows).toHaveLength(22);
    expect(rows.every((row:{processed_at:unknown})=>row.processed_at===null)).toBe(true);
    expect(JSON.stringify(rows)).not.toMatch(/APPROVED|ignore/);
    connected=true;
    const restored=createEventReceiver(options);
    await expect(restored.drain('remote',async()=>{throw Error('projection failed');})).rejects.toThrow('projection failed');
    expect(await db.transaction(async tx=>tx`SELECT * FROM pa.oa_inbox WHERE processed_at IS NOT NULL`)).toHaveLength(0);
    expect(await restored.drain('remote',apply)).toBe(22);
    expect((await restored.receive(identity,event))?.inserted).toBe(false);
    expect(await restored.drain('remote',apply)).toBe(0);
    expect([queries,decisions]).toEqual([3,1]);
    expect(await db.transaction(async tx=>tx`SELECT phase FROM pa.oa_claim`)).toEqual([{phase:'PENDING'}]);
    await db.transaction(async tx=>{await tx`UPDATE pa.oa_claim SET revision=2`;});
    expect(await restored.receive(identity,{...event,eventId:'old-revision'})).toBeNull();
  }finally{await sql.close();await migrator.close();}
},30000);
