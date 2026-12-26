import {createWebApi} from '../../apps/web-api/src/entry.ts';
import {openVikingSessionFixture} from '../support/openviking.ts';
import {test,expect} from 'bun:test';
import {Database} from 'bun:sqlite';
import {legacyScope,assignments} from '../support/legacy-scope.ts';
import {migrateScope} from '../../packages/core/src/storage/scope-migration.ts';
import {installFolderPreferences,changePreference} from '../../packages/core/src/memory/folder-preferences.ts';
import {installMemoryPolicy} from '../../packages/core/src/openviking/manager.ts';
import {createDatabaseCoordinator} from '../../packages/core/src/storage/write-coordinator.ts';
import {createPolicyRoute} from '../../apps/web-api/src/memory-policy/handler.ts';
import {researchFixture,researchNeed as need} from '../support/research.ts';

const actor={orgId:'one',userId:'a',roles:['finance']};
const root='/api/v1/me/folders/1/memory-policy';
function fixture(){
  const copy=legacyScope().restore('policy');
  migrateScope(copy,assignments);
  copy.exec("UPDATE scoped_folders SET name='review'");
  installMemoryPolicy(copy);
  const database=createDatabaseCoordinator(copy);
  const route=createPolicyRoute(database);
  const call=(input?:object,key='policy',rev=1,user=actor)=>route(new Request('https://trial.test'+root,{
    method:input?'PATCH':'GET',body:JSON.stringify(input),
    headers:{'Content-Type':'application/json','Idempotency-Key':key,'If-Match':'"'+rev+'"'},
  }),user);
  return {database,route,call};
}

test('folder policy uses an original receipt and never returns credentials',async()=>{
  const f=fixture();
  try{
    const current=await f.call();
    expect(current.headers.get('etag')).toBe('"1"');
    const body={enabled:true,allowRecall:true,providerForNewSessions:'native',rev:1};
    expect(await current.json()).toEqual(body);
    const change={providerForNewSessions:'openviking'};
    const first=await f.call(change);
    expect(first.status).toBe(200);
    expect(await first.json()).toEqual({...body,...change,rev:2});
    expect((await f.call(change)).status).toBe(200);
    expect((await f.call({enabled:false})).status).toBe(409);
    expect((await f.call(change,'second')).status).toBe(412);
    expect((await f.call({},'empty')).status).toBe(422);
    expect((await f.call(undefined,'get',1,{...actor,userId:'b'})).status).toBe(404);
  }finally{await f.database.close();}
});

// Copy only the scoped table definitions into a fresh SDK fixture. Do not migrate a user database.
function scopedTables(){
  const copy=legacyScope().restore('definitions');
  migrateScope(copy,assignments);
  return copy.query<{sql:string},[]>("SELECT sql FROM sqlite_master WHERE type='table' AND name LIKE 'scoped_%'").all();
}
test('real SDK reads the authorized Native folder only, including after policy changes',async()=>{
  const tables=scopedTables();
  const f=await researchFixture(()=>({text:'OK'}),db=>{
    for(const row of tables)db.exec(row.sql);
    installFolderPreferences(db);installMemoryPolicy(db);
    db.exec("INSERT INTO scoped_folders(org_id,user_id,folder_id,name) VALUES('one','a','month','月末'),('two','b','other','月末')");
    changePreference(db,actor,1,'native',{kind:'remember',input:{text:'原目录税号',source:{kind:'manual'},confirmed:true}});
    changePreference(db,{orgId:'two',userId:'b',roles:['finance']},2,'other',{kind:'remember',input:{text:'其他目录税号',source:{kind:'manual'},confirmed:true}});
  },{memory:{owner:{environment:'local',ownerId:'local-owner'},readCredential:async()=>undefined}});
  const chat=need(await f.app.createSession({title:'private'}));
  async function modify(run:(db:Database)=>void){
    need(await f.app.close());
    const db=new Database(f.paths.databaseFile,{create:false});
    try{run(db);}finally{db.close();}
    await f.reopen();
  }
  try{
    await modify(db=>db.query("INSERT INTO scoped_sessions VALUES('one','a','month',?)").run(chat.sessionId));
    async function ask(sequence:number){
      const run=await f.run({sessionId:chat.sessionId,clientSequence:sequence,mode:'prompt',config:f.config,text:'税号',focus:{page:'chats'}});
      expect(run.terminal.result.ok).toBe(true);
      return JSON.stringify(f.requests.at(-1));
    }
    const first=await ask(1);
    expect(first).toContain('原目录税号');
    expect(first).not.toContain('其他目录税号');
    await modify(db=>db.exec("INSERT INTO folder_memory_policy(folder,enabled,recall,provider,revision) VALUES(1,1,1,'openviking',2)"));
    expect(await ask(2)).toContain('原目录税号');
    await modify(db=>db.exec('UPDATE folder_memory_policy SET recall=0,revision=3'));
    expect(await ask(3)).not.toContain('原目录税号');
    await modify(db=>expect(db.query('SELECT provider FROM memory_bindings WHERE session_id=?').get(chat.sessionId)).toEqual({provider:'native'}));
  }finally{await f.app.close();}
},60000);

test.each(['north','south'])('scoped OpenViking rechecks grants before reading and injecting in %s',async site=>{
  const tables=scopedTables();
  const approved='approved-'+site;
  let uri='',reads=0,writes=0,gate=false;
  const targets:string[][]=[];
  const entered=Promise.withResolvers<void>(),release=Promise.withResolvers<void>();
  const server=Bun.serve({hostname:'127.0.0.1',port:0,async fetch(request){
    const session=await openVikingSessionFixture(request);
    if(session)return session;
    const path=new URL(request.url).pathname;
    if(path==='/api/v1/content/write'){
      const body=await request.json();
      uri=body.uri;writes++;
      return Response.json({status:'ok',result:{uri,mode:'create',context_type:'memory',content_updated:true,vector_status:'complete'}});
    }
    if(path==='/api/v1/content/read'){
      reads++;
      return Response.json({status:'ok',result:approved});
    }
    if(path==='/api/v1/search/find'){
      targets.push((await request.json()).target_uri);
      if(gate){entered.resolve();await release.promise;}
      return Response.json({status:'ok',result:{memories:[{uri,abstract:approved},
        {uri:'viking://user/alice/memories/foreign.md',abstract:'unrelated'}],resources:[],skills:[]}});
    }
    return new Response(null,{status:404});
  }});
  try{
    const at=new Date().toISOString();
    const f=await researchFixture(()=>({text:'OK'}),db=>{
      for(const row of tables)db.exec(row.sql);
      installFolderPreferences(db);installMemoryPolicy(db);
      db.exec(`INSERT INTO scoped_folders(org_id,user_id,folder_id,name) VALUES('one','a','month','月末'),('two','b','other','月末');
        INSERT INTO folder_memory_policy VALUES(1,1,1,'openviking',1),(2,1,1,'openviking',1)`);
      db.query("UPDATE memory_config SET revision=1,provider='openviking',recall_enabled=1,capture_mode='explicit',endpoint=?,updated_at=? WHERE id=1")
        .run(server.url.origin,at);
      db.query("INSERT INTO memory_identities(id,environment,owner_id,account_id,user_id,peer_id,credential_ref,state,created_at,updated_at) VALUES(1,'local','local-owner','account','alice','flowmate.alice.agent','synthetic-reference','active',?,?)").run(at,at);
    },{memory:{owner:{environment:'local',ownerId:'local-owner'},readCredential:async()=> 'trial'}});
    const source=need(await f.app.createSession({title:'source'}));
    const target=need(await f.app.createSession({title:'target'}));
    const foreign=need(await f.app.createSession({title:'other'}));
    await f.app.close();
    const db=new Database(f.paths.databaseFile,{create:false});
    try{
      const bind=db.query('INSERT INTO scoped_sessions VALUES(?,?,?,?)');
      for(const chat of [source,target])bind.run('one','a','month',chat.sessionId);
      bind.run('two','b','other',foreign.sessionId);
    }finally{db.close();}
    await f.reopen();
    async function ask(sessionId:number,clientSequence:number){
      const run=await f.run({sessionId,clientSequence,mode:'prompt',config:f.config,text:'current preference',focus:{page:'chats'}});
      expect(run.terminal.result.ok).toBe(true);
      return run.accepted.inputId;
    }
    const inputId=await ask(source.sessionId,1);
    const saved=need(await f.app.memory.remember({requestId:'scope-trial',source:{kind:'session',sessionId:source.sessionId,inputId},
      content:approved,scope:{kind:'personal'},confirmed:true}));
    expect(saved.state).toBe('completed');
    await ask(target.sessionId,1);
    await f.app.close();
    const grant=new Database(f.paths.databaseFile,{create:false});
    try{
      grant.query("INSERT INTO scoped_references VALUES('one','a','month',?,'message',?,1)").run(source.sessionId,inputId);
      grant.exec("UPDATE folder_memory_policy SET provider='native',revision=2 WHERE folder=1");
      changePreference(grant,actor,1,'offline',{kind:'remember',input:{
        text:'Native current preference',source:{kind:'manual'},confirmed:true}});
    }
    finally{grant.close();}
    await f.reopen();
    const recent=need(await f.app.createSession({title:'after default change'}));
    await f.app.close();
    const owner=new Database(f.paths.databaseFile,{create:false});
    try{owner.query("INSERT INTO scoped_sessions VALUES('one','a','month',?)").run(recent.sessionId);}
    finally{owner.close();}
    await f.reopen();
    const nativeStart=performance.now();
    await ask(recent.sessionId,1);
    console.log('Native total ms',site,Math.round(performance.now()-nativeStart));
    expect(JSON.stringify(f.requests.at(-1)).includes('Native current preference')).toBe(true);
    await ask(foreign.sessionId,1);
    expect(JSON.stringify(f.requests.at(-1)).includes(approved)).toBe(false);
    expect(targets).toEqual([]);
    const externalStart=performance.now();
    await ask(target.sessionId,2);
    console.log('Original remote total ms',site,Math.round(performance.now()-externalStart));
    expect(targets).toEqual([[uri]]);
    expect(JSON.stringify(f.requests.at(-1)).includes(approved)).toBe(true);
    expect(JSON.stringify(f.requests.at(-1)).includes('unrelated')).toBe(false);
    const before=reads;
    gate=true;
    const pending=ask(target.sessionId,3);
    try{
      await Promise.race([entered.promise,Bun.sleep(5000).then(()=>{throw Error('missing find');})]);
      need(await f.app.memory.updatePolicy({expectedRevision:1,provider:'native',recallEnabled:false,captureMode:'off'}));
    }finally{release.resolve();await pending;}
    expect(JSON.stringify(f.requests.at(-1)).includes(approved)).toBe(false);
    expect(reads).toBe(before);
    expect(writes).toBe(1);
    need(await f.app.memory.updatePolicy({expectedRevision:2,provider:'openviking',recallEnabled:true,captureMode:'off'}));
    server.stop(true);
    await ask(target.sessionId,4);
    const offline=JSON.stringify(f.requests.at(-1));
    expect(offline.includes(approved)||offline.includes('Native current preference')).toBe(false);
    await f.app.close();
  }finally{release.resolve();server.stop(true);}
},60000);

test('editing the default keeps the current binding and stale revisions force a fresh read',async()=>{
  const {chromium}=await import('playwright');
  const f=fixture();
  const src=`import {createRoot} from 'react-dom/client';
    import {MemoryBinding} from './apps/web/src/memory-policy/memory-binding.tsx';
    createRoot(document.querySelector('main')).render(<MemoryBinding scope="one:a" folderId={1} csrf="unused" current="native"/>);`;
  const build=await Bun.build({entrypoints:['./replay.tsx'],files:{'./replay.tsx':src},target:'browser',minify:true,
    define:{'process.env.NODE_ENV':'"production"'}});
  if(!build.success)throw Error('policy build failed');
  const script=await build.outputs.find(output=>output.path.endsWith('.js'))!.text();
  const css=await build.outputs.find(output=>output.path.endsWith('.css'))!.text();
  const server:Bun.Server<undefined>=Bun.serve({hostname:'127.0.0.1',port:0,fetch(request){
    const path=new URL(request.url).pathname;
    if(path==='/client.js')return new Response(script,{headers:{'Content-Type':'text/javascript'}});
    if(path.startsWith('/api/'))return api(request);
    return new Response('<meta charset="utf-8"><meta name="viewport" content="width=device-width"><style>'+css+
      '</style><main></main><script src="/client.js"></script>',{headers:{'Content-Type':'text/html'}});
  }});
  const api=createWebApi({origin:server.url.origin,audit:()=>{},
    operations:{async lookupOperation(){return null;},async waitForChange(){}},
    source:{
      async lookup(token){return token==='trial'?{orgId:actor.orgId,userId:actor.userId,csrf:'unused',
        expiresAt:new Date(Date.now()+60000).toISOString()}:null;},
      async membership(_,orgId){return {orgId,roles:actor.roles};},
      async memberships(){return {items:[],next:null};},
      async redeem(){return null;},async rotate(){return null;},async revoke(){},
    },business:f.route,
  });
  const browser=await chromium.launch({channel:'chrome'});
  try{
    for(const width of [1440,1280]){
      const page=await browser.newPage({viewport:{width,height:width===1440?900:800}});
      page.setDefaultTimeout(5000);
      await page.context().addCookies([{name:'__Host-flowmate',value:'trial',url:server.url.href.replace('http:','https:'),secure:true,httpOnly:true}]);
      await page.goto(server.url.href);
      const select=page.getByRole('combobox');
      await select.waitFor();
      const before=await (await f.call()).json();
      const engine=before.providerForNewSessions==='native'?'openviking':'native';
      if(process.env.FLOWMATE_POLICY_PROOF==='1')await page.screenshot({path:'test-results/fm033-policy/'+width+'-before.png'});
      await select.selectOption(engine);
      await page.getByText('策略版本 '+(before.rev+1)).waitFor();
      expect(await select.inputValue()).toBe(engine);
      expect(await page.getByText('当前会话 · Native').isVisible()).toBe(true);
      if(process.env.FLOWMATE_POLICY_PROOF==='1')await page.screenshot({path:'test-results/fm033-policy/'+width+'-after.png'});
      expect((await f.call({allowRecall:true},'competing-'+width,before.rev+1)).status).toBe(200);
      await page.getByText('暂停召回').press('Enter');
      await page.getByRole('alert').waitFor();
      await page.getByRole('button',{name:'重新读取'}).click();
      await page.getByText('策略版本 '+(before.rev+2)).waitFor();
      expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
      await page.close();
    }
  }finally{await browser.close();server.stop(true);await f.database.close();}
},30000);
