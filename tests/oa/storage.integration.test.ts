import {SQL} from 'bun';
import {Database} from 'bun:sqlite';
import {existsSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {mkdtempSync} from '../support/resources.ts';
import {expect,test} from 'bun:test';
import {migrateAuthority} from '../../packages/core/src/storage/self-hosted/migration.ts';
import {migrateControl} from '../../apps/pa-control/postgres.ts';
import {migrateApprovalLedger} from '../../packages/data/src/oa/migrations/approval-ledger.ts';
import {loadApprovalCredentials} from '../../apps/oa-connector/credentials.ts';
import {bootConnector} from '../../apps/oa-connector/boot.ts';

const database=process.env.FM_TEST_DB;
test.skipIf(!database)('approved roles preserve receipts, isolate grants and roll back a failed outbox insert',async()=>{
  if(!database||!/^flowmate_pa_test_[a-f0-9]{12}$/.test(database))throw Error('test database required');
  const config={adapter:'postgres' as const,hostname:'127.0.0.1',port:54321,database,max:3};
  const migrator=new SQL({...config,username:database+'_migrator',password:process.env.FM_TEST_MIGRATOR!});
  const sql=new SQL({...config,username:database+'_app',password:process.env.FM_TEST_PASS!});
  const instanceId=crypto.randomUUID(),workspaceId=crypto.randomUUID();
  const scope={instanceId,workspaceId,tenantId:'org',connectionId:'c1',epoch:7};
  const root=mkdtempSync(join(tmpdir(),'flowmate-approval-'));
  const original=join(root,'instance.sqlite'),unmounted=join(root,'missing.sqlite');
  const initial=new Database(original,{create:true});
  initial.exec('CREATE TABLE test_binding(instance TEXT NOT NULL)');
  initial.query('INSERT INTO test_binding VALUES(?)').run(instanceId);
  initial.close();
  let volume=original,permitted=true,agent=false,canRead=true;
  async function originalVolume(){
    if(!existsSync(volume))return false;
    const copy=new Database(volume,{readonly:true});
    try{return !!copy.query('SELECT 1 FROM test_binding WHERE instance=?').get(instanceId);}
    finally{copy.close();}
  }
  const options={sql,scope,internal:true,authorized:(action:string)=>permitted&&(action!=='read'||canRead),originalVolume,agentEnabled:()=>agent};
  const off={agent:false,read:false,send:false};
  try{
    await migrateAuthority(migrator,database);
    await migrateControl(migrator,database,{instanceId,workspaceId,userId:'member'});
    await expect(migrateApprovalLedger(sql,database)).rejects.toThrow('migration_role_required');
    await migrateApprovalLedger(migrator,database);
    await migrateApprovalLedger(migrator,database);
    await migrator.begin(async tx=>{
      await tx.unsafe('SET LOCAL ROLE '+database+'_owner');
      await tx`INSERT INTO pa.oa_connection(instance_id,workspace_id,tenant_id,connection_id,provider,org_id,app_id,epoch,enabled)
        VALUES(${instanceId},${workspaceId},'org','c1','feishu','org','synthetic',7,true)`;
      await tx`INSERT INTO pa.works VALUES(${instanceId},${workspaceId},41,'org','member',1,'open','{}')`;
      await tx`INSERT INTO pa.operations VALUES(${instanceId},${workspaceId},41,'old','{}','{"receipt":"old"}')`;
    });
    expect(await sql`SELECT * FROM pa.oa_connection`).toHaveLength(0);
    await expect(bootConnector({...options,internal:false})).rejects.toThrow('internal_network_required');
    await expect(bootConnector({...options,scope:{...scope,tenantId:'org2'}})).rejects.toThrow();
    let requests=0;
    const config=loadApprovalCredentials('FEISHU_ENABLED=true\nFEISHU_APP_ID=synthetic\nFEISHU_APP_SECRET='+crypto.randomUUID()+
      '\nFEISHU_APPROVAL_CODE=form',async url=>{
        requests++;
        if(url.endsWith('/internal'))return Response.json({code:0,tenant_access_token:'sample',expire:3600});
        return Response.json({code:0,data:{form:JSON.stringify([{id:'amount',type:'amount',required:true}])}});
      });
    const store=await bootConnector(options,()=>config);
    await expect(store.readTemplate()).rejects.toThrow('approval_off');
    expect(requests).toBe(0);
    expect(await store.status()).toEqual(off);
    await expect(store.transaction('send',async()=>true)).rejects.toThrow();
    agent=true;
    await store.enable('read');
    expect(await store.status()).toEqual({agent:true,read:true,send:false});
    await migrator.begin(async tx=>{
      await tx.unsafe('SET LOCAL ROLE '+database+'_owner');
      await tx`UPDATE pa.oa_connection SET template_id='form',template_revision=1 WHERE connection_id='c1'`;
    });
    expect(await store.readTemplate()).toHaveLength(1);
    expect(requests).toBe(2);
    expect((await store.status()).send).toBe(false);
    canRead=false;
    await expect(store.readTemplate()).rejects.toThrow();
    expect(requests).toBe(2);
    expect((await store.status()).read).toBe(false);
    canRead=true;
    expect((await store.status()).read).toBe(false);
    await store.enable('read');
    await expect(store.transaction('read',tx=>tx`INSERT INTO pa.oa_audit(instance_id,workspace_id,tenant_id,
      actor_id,role_name,source,trace_id,reason) VALUES(${instanceId},${workspaceId},'org','user','qa','test','trace','test')`))
      .rejects.toThrow();
    await store.enable('send');
    await expect(store.transaction('send',tx=>tx`UPDATE pa.oa_connection SET epoch=9`)).rejects.toThrow();
    await store.enable('send');
    store.disable('read');
    expect(await store.status()).toEqual({agent:true,read:false,send:true});
    const insert=(interrupt:boolean)=>store.transaction('send',async tx=>{
      const keys=tx`${instanceId},${workspaceId},'org'`;
      await tx`INSERT INTO pa.oa_claim(instance_id,workspace_id,tenant_id,claim_id,expense_id,owner_id)
        VALUES(${keys},'claim','expense','member')`;
      await tx`INSERT INTO pa.oa_version(instance_id,workspace_id,tenant_id,claim_id,revision,connection_id,snapshot)
        VALUES(${keys},'claim',1,'c1','{"amountMinor":22600}')`;
      await tx`INSERT INTO pa.oa_operation(instance_id,workspace_id,tenant_id,operation_id,claim_id,revision,request_id,actor_id,intent,effect)
        VALUES(${keys},'op','claim',1,'key','member','{}','submit')`;
      if(interrupt)throw Error('interrupted');
      await tx`INSERT INTO pa.oa_outbox(instance_id,workspace_id,tenant_id,operation_id) VALUES(${keys},'op')`;
    });
    await expect(insert(true)).rejects.toThrow('interrupted');
    await store.enable('send');
    await insert(false);
    await expect(insert(false)).rejects.toThrow();
    await store.enable('send');
    await expect(store.transaction('send',tx=>tx`INSERT INTO pa.oa_claim(instance_id,workspace_id,tenant_id,
      claim_id,expense_id,owner_id) VALUES(${instanceId},${workspaceId},'another','claim','new','member')`)).rejects.toThrow();
    await store.enable('send');
    await expect(store.transaction('send',tx=>tx`INSERT INTO pa.oa_claim(instance_id,workspace_id,tenant_id,
      claim_id,expense_id,owner_id) VALUES(${instanceId},${workspaceId},'org','another','expense','member')`)).rejects.toThrow();
    await store.enable('send');
    volume=unmounted;
    await expect(store.transaction('send',async()=>true)).rejects.toThrow();
    await expect(bootConnector(options)).rejects.toThrow('original_volume_unavailable');
    expect(existsSync(unmounted)).toBe(false);
    volume=original;
    agent=false;
    store.close();
    await expect(store.status()).rejects.toThrow();
    await migrateApprovalLedger(migrator,database);
    await migrateApprovalLedger(migrator,database);
    const restarted=await bootConnector(options);
    expect(await restarted.status()).toEqual(off);
    await restarted.enable('read');
    const records=await restarted.transaction('read',async tx=>{
      const [old]=await tx`SELECT receipt FROM pa.operations WHERE request_id='old'`;
      const queue=await tx`SELECT operation_id,state FROM pa.oa_outbox`;
      return {old:old.receipt.receipt,queue:Array.from(queue)};
    });
    expect(records).toEqual({old:'old',queue:[{operation_id:'op',state:'QUEUED'}]});
    permitted=false;
    await expect(restarted.transaction('read',async()=>true)).rejects.toThrow();
    permitted=true;
    const samples=[];
    for(let i=0;i<21;i++){
      const start=performance.now();
      const next=await bootConnector(options);
      samples.push(Math.round((performance.now()-start)*1000));
      expect(await next.status()).toEqual(off);next.close();
    }
    console.log('Connector boot, microseconds',JSON.stringify(samples));
    await migrator.begin(async tx=>{
      await tx.unsafe('SET LOCAL ROLE '+database+'_owner');
      await tx`UPDATE pa.oa_connection SET epoch=8`;
    });
    await expect(restarted.status()).rejects.toThrow();
    await expect(bootConnector(options)).rejects.toThrow();
    await migrator.begin(async tx=>{
      await tx.unsafe('SET LOCAL ROLE '+database+'_owner');
      const [old]=await tx`SELECT receipt FROM pa.operations WHERE request_id='old'`;
      expect(old.receipt.receipt).toBe('old');
      expect(await tx`SELECT * FROM pa.oa_operation`).toHaveLength(1);
      expect(await tx`SELECT * FROM pa.oa_outbox`).toHaveLength(1);
    });
    await sql.close();
    await expect(bootConnector({...options,scope:{...scope,epoch:8}})).rejects.toThrow();
  }finally{await Promise.all([sql.close(),migrator.close()]);}
},30000);
