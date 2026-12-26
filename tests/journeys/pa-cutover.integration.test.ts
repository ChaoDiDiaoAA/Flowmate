import {test,expect} from 'bun:test';
import {SQL} from 'bun';
import {Database} from 'bun:sqlite';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {mkdtempSync} from '../support/resources.ts';
import {openTestDatabase} from '../support/database.ts';
import {migrateAuthority,importOfflineWork} from '../../packages/core/src/storage/self-hosted/migration.ts';
import {createAuthorityStore} from '../../packages/core/src/storage/self-hosted/authority-store.ts';
import {auditCutover,compareAuthorityCopy} from '../../scripts/self-hosted/transfer-workspace.ts';

async function oldBusinessCopy(workspace:string) {
  const root = mkdtempSync(join(tmpdir(), 'fm-pa-copy-')), databaseFile = join(root, 'data', 'app.sqlite');
  const result = openTestDatabase({ root, databaseFile, logsDir: join(root, 'logs'), artifactsDir: join(root, 'artifacts'),
    outputsDir: join(root, 'outputs'), runtimeDir: join(root, 'runtime') });
  if (!result.ok) throw Error(result.error.code);
  const { db } = result.data;
  const at = '2026-12-26T00:00:00.000Z';
  try {
    db.query("INSERT INTO sessions(id,runtime_kind,native_session_id,durable_conversation_id,title,created_at,updated_at,durable_runtime_id,cloud_workspace_id) VALUES(1,'durable',NULL,1,'Work',?,?,'prior-service',?)").run(at,at,workspace);
    db.query("INSERT INTO artifacts(id,kind,relative_path,bytes,mime_type,metadata_json,created_at) VALUES(1,'original','a',1,'image/png','{}',?),(2,'parsed','b',1,'application/json','{}',?)").run(at, at);
    db.query("INSERT INTO documents(id,source_key,source_record_id,version,original_artifact_id,parsed_artifact_id,status,metadata_json,created_at,updated_at) VALUES(1,'fixture','fixture','v1',1,2,'available','{}',?,?)").run(at, at);
    db.query("INSERT INTO personal_agents(id,revision,configuration_json,created_at,updated_at) VALUES(1,0,'{}',?,?)").run(at, at);
    db.query("INSERT INTO invoice_works(id,personal_agent_id,session_id,agent_revision,configuration_json,budget_json,goal,status,created_at,updated_at) VALUES(41,1,1,0,'{}','{}','Original work','open',?,?)").run(at, at);
    db.query("INSERT INTO invoice_work_items(id,work_id,document_id,document_version,updated_at) VALUES(1,41,1,'v1',?)").run(at);
    db.query("INSERT INTO invoice_work_todos(id,work_id,item_id,revision,definition_json,created_at) VALUES(1,41,1,0,'{}',?)").run(at);
    const receipt = { operation: 'create', workId: 41, personalAgentId: 1, sessionId: 1, requestId: 'create', revision: 0, receivedAt: at,
      execution: { kind: 'waiting', authorizationAccepted: false, attempt: null, reason: 'test', todoIds: [1] } };
    db.query("INSERT INTO invoice_work_operations(personal_agent_id,work_id,kind,request_id,request_json,receipt_json,received_at) VALUES(1,41,'create','create','{}',?,?)").run(JSON.stringify(receipt), at);
    db.query("INSERT INTO invoice_work_attempts(id,work_id,trigger_kind,trigger_request_id,created_at) VALUES(1,41,'create','create',?)").run(at);
    db.query("UPDATE invoice_work_attempts SET stop_requested_at=?,stopped_at=?").run(at,at);
    db.query("INSERT INTO invoice_work_phases(id,work_id,attempt_id,item_id,request_id,kind,basis_json,native_conversation_id,native_submission_id,created_at,durable_runtime_id) VALUES(11,41,1,1,'phase','prompt','{}',1,17,?,'prior-service')").run(at);
    db.query("INSERT INTO invoice_work_attempt_stop_requests VALUES(41,1,'stop','{}','{}',?)").run(at);
    db.query("INSERT INTO invoice_work_model_bindings VALUES(41,1,'test-model','{}',?)").run(at);
  } finally { await result.data.close(); }
  return databaseFile;
}

const database=process.env.FM_TEST_DB;
const workspaceId=crypto.randomUUID(),instanceId=crypto.randomUUID();
const binding={instanceId,workspaceId,scope:{orgId:'org',userId:'owner',roles:['member']}};
const original={workspaceId,instanceId,source:'service' as const,writer:false,dispatch:false,enabled:false,
  volume:'original-volume',runtimeId:'prior-service',writes:0,
  links:[{workId:41,requestId:'phase',nativeSubmissionId:17,deliveryId:'original-delivery'}]};

test('a closed snapshot cannot silently replace a newer authority or a missing volume',async()=>{
  const inspect=async()=>original;
  const compare=async()=>[];
  expect((await auditCutover('legacy','next',true,{inspect,compare})).allowSwitch).toBe(true);
  for(const invalid of [null,'not-deployed',{...original,writer:true},{...original,enabled:true},
    {...original,source:'local'},{...original,dispatch:true},{...original,volume:'other'},
    {...original,links:[]},{...original,workspaceId:crypto.randomUUID()}] as const){
    const result=await auditCutover('legacy','next',true,{inspect:async name=>name==='next'?original:invalid,compare});
    expect(result.allowSwitch).toBe(false);
    expect(result.missing.length).toBeGreaterThan(0);
  }
  let reads=0;
  const moving=await auditCutover('legacy','next',true,{inspect:async()=>({...original,writer:++reads>2}),compare});
  expect(moving.missing).toContain('changed-during-audit');
  const changed=async(name:string)=>name==='next'?{...original,writes:1}:original;
  expect((await auditCutover('next','legacy',true,{inspect:changed,compare})).allowSwitch).toBe(false);
  expect((await auditCutover('next','legacy',true,{inspect:changed,compare,reverse:async()=>({savedThrough:1,importedThrough:0})})).allowSwitch).toBe(false);
  expect((await auditCutover('next','legacy',true,{inspect:changed,compare,reverse:async()=>({savedThrough:1,importedThrough:1})})).allowSwitch).toBe(true);
  expect((await auditCutover('legacy','next',true,{inspect:async()=>{throw Error('offline');},compare})).allowSwitch).toBe(false);
  expect((await auditCutover('legacy','next',true,{inspect,compare:async()=>['model']})).missing).toContain('model');
});

test.skipIf(!database)('offline import preserves original IDs and refuses rollback after a new receipt',async()=>{
  if(!database||!/^flowmate_pa_test_[a-f0-9]{12}$/.test(database))throw Error('isolated database required');
  const config={adapter:'postgres' as const,hostname:'127.0.0.1',port:54321,database,max:3};
  const migrator=new SQL({...config,username:database+'_migrator',password:process.env.FM_TEST_MIGRATOR!});
  const sql=new SQL({...config,username:database+'_app',password:process.env.FM_TEST_PASS!});
  const copy=await oldBusinessCopy(workspaceId);
  try{
    await migrateAuthority(migrator,database);
    await importOfflineWork(migrator,binding,copy,41);
    const compare=()=>compareAuthorityCopy(sql,binding,copy,original);
    const check=()=>auditCutover('legacy','next',true,{inspect:async()=>original,compare});
    const start=performance.now();
    const result=await check();
    expect(result).toEqual({allowSwitch:true,missing:[],oldWriter:false});
    console.log('Cutover audit ms',Math.round(performance.now()-start));
    expect((await auditCutover('next','legacy',true,{inspect:async()=>original,compare})).allowSwitch).toBe(true);
    const samples=[];
    for(let i=0;i<20;i++){
      const start=performance.now();
      expect((await check()).allowSwitch).toBe(true);
      samples.push(Math.round((performance.now()-start)*1000));
    }
    console.log('Audit us',JSON.stringify(samples));
    await migrator.begin(async tx=>{
      await tx.unsafe('SET LOCAL ROLE '+database+'_owner');
      await tx`UPDATE pa.source_files SET version='wrong'`;
    });
    expect((await check()).missing).toContain('files');
    await migrator.begin(async tx=>{
      await tx.unsafe('SET LOCAL ROLE '+database+'_owner');
      await tx`UPDATE pa.source_files SET version='v1'`;
    });
    const store=await createAuthorityStore(sql,binding);
    await store.commitCommand(binding.scope,workspaceId,{workId:41,itemId:1,todoId:1,expectedRevision:0,requestId:'progress',text:'after',materials:[]});
    const after=await auditCutover('next','legacy',true,{inspect:async()=>original,compare});
    expect(after.allowSwitch).toBe(false);
    expect(after.missing).toContain('operations');
    const db=new Database(copy,{readonly:true});
    try{expect(db.query('SELECT revision FROM invoice_works WHERE id=41').get()).toEqual({revision:0});}
    finally{db.close();}
  }finally{await sql.close();await migrator.close();}
},60000);
