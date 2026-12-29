import { expect,test } from 'bun:test';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { SessionManager } from '@earendil-works/pi-coding-agent';
import { InMemoryCredentialStore } from '@earendil-works/pi-ai';
import { PiAgentAdapter } from '../../packages/runtime-pi/src/session.ts';
import { createSessionRepository } from '../../packages/core/src/storage/repositories.ts';
import { legacyScope,assignments } from '../support/legacy-scope.ts';
import { mkdtempSync } from '../support/resources.ts';
import { migrateScope } from '../../packages/core/src/storage/scope-migration.ts';
import { createDatabaseCoordinator } from '../../packages/core/src/storage/write-coordinator.ts';
import { privateFolders } from '../../packages/core/src/private-folders/repository.ts';
import { installMaterialTables } from '../../apps/web-api/src/materials/handler.ts';
import {createHistoryRoute} from '../../apps/web-api/src/history/handler.ts';
import { createFolderSessions } from '../../apps/web-api/src/folder-sessions/handler.ts';
import type { Result } from '@flowmate/contracts';

function need<T>(value:Result<T>){if(!value.ok)throw Error(value.error.code);return value.data;}
test('versioned originals bind to the selected session independently of source ids',async()=>{
  const copy=legacyScope().restore('material-binding');
  migrateScope(copy,assignments);
  installMaterialTables(copy);
  copy.exec("INSERT INTO material_intake(id,version,org,user,todo,name,original,state,pages) VALUES (101,'v1','org','a',71,'票.pdf',X'01','ready','[]'),(102,'v2','org','b',72,'其他.pdf',X'02','ready','[]')");
  const db=createDatabaseCoordinator(copy);
  const root=mkdtempSync(join(tmpdir(),'flowmate-binding-'));
  const agent=new PiAgentAdapter({cwd:root,agentDir:root,credentials:new InMemoryCredentialStore()});
  const actor={orgId:'org',userId:'a',roles:['applicant']};
  let allowed=true;
  const route=createFolderSessions({database:db,agent,invalidate(){},reference:()=>null,
    allowedMaterial:(_,todo,id)=>allowed&&todo===71&&id===101});
  try{
    const folder=await privateFolders(db).createFolder(actor,'我的材料','materials');
    const call=(path:string,method:string,key:string,body?:unknown,rev=1)=>route(new Request(
      'https://workspace.test/api/v1/me/folders/'+folder.id+'/sessions'+path,
      {method,headers:{'If-Match':'"'+rev+'"','Idempotency-Key':key},body:JSON.stringify(body)}),actor);
    const document={id:101,version:'v1'};
    const create=()=>call('','POST','with-file',{title:'原件复核',document});
    const receipt=await create();
    expect(receipt.status).toBe(201);
    const created=await receipt.json();
    expect(await (await create()).json()).toEqual(created);
    expect(await (await call('/'+created.sessionId,'GET','read')).json()).toMatchObject({documents:[document],referenceIds:[]});
    const other=await (await call('','POST','plain',{title:'核对'})).json();
    const path='/'+other.sessionId;
    const bind=()=>call(path,'PATCH','bind',{document});
    expect((await call(path,'PATCH','foreign',{document:{id:102,version:'v2'}})).status).toBe(404);
    expect((await call(path,'PATCH','wrong',{document:{id:101,version:'v2'}})).status).toBe(404);
    expect((await bind()).status).toBe(200);
    expect((await bind()).status).toBe(200);
    expect((await call(path,'PATCH','stale',{document})).status).toBe(412);
    expect(await (await call(path,'GET','read')).json()).toMatchObject({documents:[document],session:{rev:2}});
    allowed=false;
    expect((await bind()).status).toBe(404);
    expect((await create()).status).toBe(404);
    expect((await call(path,'GET','read')).status).toBe(404);
    expect((await (await call('','GET','list')).json()).items).toEqual([]);
    allowed=true;
    expect((await call(path,'DELETE','remove',undefined,2)).status).toBe(204);
    expect(await db.read(sql=>sql.all('SELECT session_id FROM session_materials'))).toEqual([{session_id:created.sessionId}]);
  }finally{await agent.close();await db.close()}
},30000);

test('folder membership, message ownership and original receipts survive navigation and permission changes',async()=>{
  const copy=legacyScope().restore('navigation');
  migrateScope(copy,assignments);
  const db=createDatabaseCoordinator(copy);
  const root=mkdtempSync(join(tmpdir(),'flowmate-directory-'));
  const agent=new PiAgentAdapter({cwd:root,agentDir:root,credentials:new InMemoryCredentialStore()});
  const actor={orgId:'org',userId:'a',roles:['applicant']};
  const folders=privateFolders(db);
  let allowed=true;
  const route=createFolderSessions({database:db,agent,
    reference:(_db,_actor,id)=>allowed&&id===9?{revision:1,ticket:'FP-909'}:null,
    invalidate:(db,sessionId)=>db.query('DELETE FROM source_preferences WHERE session_id=?').run(sessionId)});
  try{
    const folder=await folders.createFolder(actor,'票据','folder');
    const other=await folders.createFolder(actor,'其他','other');
    const call=(path='',method='GET',body?:unknown,key='test',rev=1,who=actor,id=folder.id)=>route(
      new Request('https://workspace.test/api/v1/me/folders/'+id+'/sessions'+path,{method,
        headers:{'Content-Type':'application/json','If-Match':'"'+rev+'"','Idempotency-Key':key},body:JSON.stringify(body)}),who);
    const create=()=>call('','POST',{title:'六月',referenceIds:[9]},'create');
    const first=await create();
    expect(first.status).toBe(201);
    const created=await first.json(),path='/'+created.sessionId;
    expect(created).toMatchObject({provider:'native',rev:1,messages:[]});
    expect(await (await create()).json()).toEqual(created);
    expect((await call('','POST',{title:'other'},'create')).status).toBe(409);
    expect((await call(path,'GET',undefined,'read',1,{...actor,userId:'b'})).status).toBe(404);
    expect((await call(path,'GET',undefined,'read',1,actor,other.id)).status).toBe(404);
    expect(await (await call('?q=909')).json()).toMatchObject({items:[{sessionId:created.sessionId}]});
    expect((await (await call(path)).json()).referenceIds).toEqual([9]);
    allowed=false;
    expect((await create()).status).toBe(404);
    expect((await call(path)).status).toBe(404);
    expect((await call('','POST',{title:'失败',referenceIds:[9]},'lost')).status).toBe(404);
    allowed=true;
    const source=await db.transaction(({synchronous:sql})=>{
      const native=need(agent.createSession()),original=need(agent.exportSession(native.nativeSessionId));
      const manager=SessionManager.inMemory(root,undefined,[original.header]);
      manager.appendMessage({role:'user',content:'First question',timestamp:1});
  const reply = (text: string, timestamp: number) => ({ role: 'assistant' as const,
    content: [{ type: 'text' as const, text }], api: 'openai-completions' as const, provider: 'fixture', model: 'fixture',
    stopReason: 'stop' as const, timestamp, usage: { input: 1, output: 1, cacheRead: 0, cacheWrite: 0, totalTokens: 2,
      cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 } } });
  manager.appendMessage(reply('First reply', 2));
      const history={...original,entries:manager.getEntries().map(entry=>({...entry})),leafId:manager.getLeafId()};
      const row=need(createSessionRepository(sql).create({nativeSessionId:native.nativeSessionId,title:'原会话',
        at:new Date().toISOString(),nativeHistory:history}));
      sql.query('INSERT INTO scoped_sessions SELECT org_id,user_id,folder_id,? FROM scoped_folders WHERE id=?').run(row.sessionId,folder.id);
      const position=sql.query<{sequence:number},[number,string]>('SELECT rowid sequence FROM session_native_entries WHERE session_id=? AND entry_id=?')
        .get(row.sessionId,history.leafId!)!;
      return {id:row.sessionId,messageId:position.sequence};
    });
    const fork=()=>call('/'+source.id+'/branches','POST',{messageId:source.messageId,title:'分支'},'fork');
    expect((await call(path+'/branches','POST',{messageId:source.messageId,title:'错目标'},'wrong')).status).toBe(404);
    const result=await fork();
    expect(result.status).toBe(201);
    const branch=await result.json();
    expect(branch.parentSessionId).toBe(source.id);
    expect(await (await fork()).json()).toEqual(branch);
    const archive=()=>call(path,'PATCH',{archived:true,title:'六月复核'},'archive');
    expect((await (await archive()).json()).session).toMatchObject({rev:2,archived:true});
    expect((await call(path,'PATCH',{title:'旧版本'},'stale')).status).toBe(412);
    expect((await (await call('?archived=true')).json()).items).toHaveLength(1);
    expect((await call(path,'PATCH',{archived:false},'restore',2)).status).toBe(200);
    await db.transaction(async sql=>{
      await sql.exec('CREATE TABLE source_preferences(session_id INTEGER)');
      await sql.run('INSERT INTO source_preferences VALUES(?)',created.sessionId);
    });
    for(let i=0;i<2;i++)expect((await call(path,'DELETE',undefined,'delete',3)).status).toBe(204);
    expect((await call(path)).status).toBe(404);
    expect(await db.read(sql=>sql.all('SELECT * FROM source_preferences'))).toEqual([]);
    await db.transaction(sql=>sql.run('UPDATE scoped_folders SET name=NULL WHERE id=?',other.id));
    expect((await call('','POST',{title:'旧目录'},'removed',1,actor,other.id)).status).toBe(404);
    expect((await (await call()).json()).items).toHaveLength(2);
  }finally{await agent.close();await db.close();}
},30000);

test('desktop and touch clients keep drafts, query and selection until the scoped receipt arrives',async()=>{
  const {chromium}=await import('playwright');
  const copy=legacyScope().restore('clients');
  migrateScope(copy,assignments);
  const db=createDatabaseCoordinator(copy);
  const root=mkdtempSync(join(tmpdir(),'flowmate-session-directory-'));
  const agent=new PiAgentAdapter({cwd:root,agentDir:root,credentials:new InMemoryCredentialStore()});
  const actor={orgId:'team',userId:'staff',roles:['applicant']};
  const folder=await privateFolders(db).createFolder(actor,'复核','month');
  let live=true;
  const route=createFolderSessions({database:db,agent,reference:()=>live?{revision:1,ticket:'FP-97'}:null,invalidate:()=>{}});
  const source=`import {createRoot} from 'react-dom/client';
    import {FolderSessions} from './apps/web/src/session-directory/folder-sessions.tsx';
    const output=document.querySelector('output');
    createRoot(document.querySelector('main')).render(<FolderSessions folderId={${folder.id}} scope="trial" csrf="trial"
      referenceIds={[9]} open={id=>output.textContent=String(id)}/>);`;
  const built=await Bun.build({entrypoints:['./session.tsx'],files:{'./session.tsx':source},target:'browser',
    define:{'process.env.NODE_ENV':'"production"'},minify:true});
  if(!built.success)throw Error('session client build failed');
  const js=await built.outputs.find(o=>o.path.endsWith('.js'))!.text();
  const css=await built.outputs.find(o=>o.path.endsWith('.css'))!.text();
  const url='/api/v1/me/folders/'+folder.id+'/sessions';
  let calls=0;
  const server=Bun.serve({hostname:'127.0.0.1',port:0,async fetch(req){
    if(new URL(req.url).pathname==='/client.js')return new Response(js,{headers:{'Content-Type':'text/javascript'}});
    if(new URL(req.url).pathname==='/')return new Response('<meta charset="utf-8"><meta name="viewport" content="width=device-width"><style>'+css+
      '</style><output>1</output><textarea aria-label="草稿">原会话草稿</textarea><main></main><script src="/client.js"></script>',{headers:{'Content-Type':'text/html'}});
    if(req.method!=='GET'&&(req.headers.get('origin')!==server.url.origin||req.headers.get('X-Flowmate-CSRF')!=='trial'))return new Response(null,{status:403});
    calls++;
    return route(req,actor);
  }});
  const browser=await chromium.launch({channel:'chrome'});
  try{
    for(let index=1;index<=97;index++){
      const result=await route(new Request(new URL(url,server.url),{method:'POST',headers:{'Idempotency-Key':'sample-'+index,
        'Content-Type':'application/json'},body:JSON.stringify({title:'历史 '+index})}),actor);
      expect(result.status).toBe(201);
    }
    const before=await db.read(sql=>sql.get<{n:number}>('SELECT count(*) n FROM scoped_sessions'));
    const samples=[];
    for(let i=0;i<21;i++){
      const start=performance.now();
      const result=await route(new Request(new URL(url+'?q=97',server.url)),actor);
      expect((await result.json()).items).toHaveLength(1);
      samples.push(Math.round((performance.now()-start)*1000));
    }
    console.log('97 sessions, microseconds',JSON.stringify(samples));
    for(const width of [1440,980,390]){
      const page=await browser.newPage({viewport:{width,height:860},isMobile:width===390,hasTouch:width===390,
        colorScheme:width===980?'dark':'light'});
      page.setDefaultTimeout(5000);
      try{
        page.on('pageerror',error=>console.error(error.message));
        await page.goto(server.url.href);
        const open=page.getByRole('button',{name:'新建会话'});
        await open.click();
        await page.getByRole('button',{name:'取消'}).click();
        expect(await page.locator('output').innerText()).toBe('1');
        const title=page.getByLabel('会话标题');
        await open.click();
        await title.fill('未获准');
        live=false;
        await page.getByRole('button',{name:'确认',exact:true}).click();
        await page.getByText('目录、会话或材料已不可用。').waitFor();
        expect(await page.locator('output').innerText()).toBe('1');
        expect(await page.getByLabel('草稿').inputValue()).toBe('原会话草稿');
        live=true;
        await open.click();
        await title.fill('新增 '+width);
        await page.route('**/sessions',async handler=>{await handler.fetch();await handler.abort();},{times:1});
        await page.getByRole('button',{name:'确认',exact:true}).press('Enter');
        await page.getByRole('button',{name:'按原请求重试'}).click();
        await page.waitForFunction(()=>document.querySelector('output')?.textContent!=='1');
        const selected=await page.locator('output').innerText();
        const search=page.getByRole('searchbox');
        await search.fill('历史 8');
        await search.fill('历史 97');
        await page.getByLabel('详情 历史 97').click();
        await page.getByText('返回目录').click();
        expect(await search.inputValue()).toBe('历史 97');
        expect(await page.locator('output').innerText()).toBe(selected);
        expect(await page.locator('li').count()).toBe(1);
        const target=page.getByRole('button',{name:'历史 97',exact:true});
        if(width===390)await target.tap();else await target.press('Enter');
        await page.waitForFunction(previous=>document.querySelector('output')?.textContent!==previous,selected);
        expect(await page.locator('output').innerText()).not.toBe(selected);
        expect(await page.evaluate(()=>document.body.scrollWidth<=innerWidth)).toBe(true);
      }finally{await page.close();}
    }
    const after=await db.read(sql=>sql.get<{n:number}>('SELECT count(*) n FROM scoped_sessions'));
    expect(after!.n-before!.n).toBe(3);
    console.log('Directory API calls',calls);
  }finally{await browser.close();server.stop(true);await agent.close();await db.close();}
},45000);

test('history retains original source versions and rejects a same-name replacement folder',async()=>{
  const copy=legacyScope().restore('history-grants');
  migrateScope(copy,assignments);
  copy.exec("UPDATE scoped_folders SET name='月末复核'");
  const database=createDatabaseCoordinator(copy);
  const actor={orgId:'one',userId:'a',roles:['applicant']};
  const citation={sourceId:7,document:{id:101,version:'v1'},page:1,start:0,end:6};
  const answer={messageId:81,sessionId:1,role:'assistant',createdAt:'2026-12-29T00:00:00Z',rev:1,
    model:'history-ui',blocks:[{kind:'text',text:'已保存回答'}],sourceRefs:[citation],
    toolCalls:[{callId:'call-1',tool:'read_invoice',state:'done',elapsedMs:12}]};
  let version='v1';
  const route=createHistoryRoute({database,read:()=>({revision:1,items:[answer]}),
    source:()=>({document:{id:101,version},page:1,length:6})});
  const read=(folderId:number,user=actor)=>route(new Request(
    'https://workspace.test/api/v1/me/folders/'+folderId+'/sessions/1/messages'),user);
  try{
    const before=await database.read(sql=>sql.all('SELECT * FROM scoped_folder_requests'));
    for(let repeat=0;repeat<3;repeat++){
      const data=await (await read(1)).json();
      expect(data.items).toHaveLength(1);
      expect(data.items[0]).toMatchObject({messageId:81,model:answer.model,sourceRefs:[citation]});
      expect(data.items[0].toolCalls).toHaveLength(1);
      expect((await read(1,{orgId:'two',userId:'b',roles:['applicant']})).status).toBe(404);
      expect((await read(1,{...actor,roles:[]})).status).toBe(404);
    }
    expect(await database.read(sql=>sql.all('SELECT * FROM scoped_folder_requests'))).toEqual(before);
    version='v2';
    const redacted=await (await read(1)).json();
    expect(redacted.items[0]).toMatchObject({blocks:[],sourceRefs:[],toolCalls:[]});
    await database.transaction(sql=>sql.run('UPDATE scoped_folders SET name=NULL WHERE id=1'));
    const replacement=await privateFolders(database).createFolder(actor,'月末复核','new-month');
    expect(replacement.id).not.toBe(1);
    expect((await read(1)).status).toBe(404);
    expect((await read(replacement.id)).status).toBe(404);
  }finally{await database.close()}
});
