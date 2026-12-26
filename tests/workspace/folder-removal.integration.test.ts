import {createMessages} from '../../apps/web-api/src/messages/handler.ts';
import {test,expect} from 'bun:test';
import {legacyScope,assignments} from '../support/legacy-scope.ts';
import {migrateScope} from '../../packages/core/src/storage/scope-migration.ts';
import {createDatabaseCoordinator} from '../../packages/core/src/storage/write-coordinator.ts';
import {privateFolders} from '../../packages/core/src/private-folders/repository.ts';
import {installFolderPreferences,changePreference} from '../../packages/core/src/memory/folder-preferences.ts';
import {installFolderCleanup,finishFolderCleanup} from '../../packages/core/src/memory/folder-cleanup.ts';
import {createFolderOperations} from '../../apps/web-api/src/folder-operations/handler.ts';
import {createWebApi} from '../../apps/web-api/src/entry.ts';

const actor={orgId:'one',userId:'a',roles:['applicant']};
function fixture(){
  const copy=legacyScope().restore('remove');
  migrateScope(copy,assignments);
  installFolderPreferences(copy);
  installFolderCleanup(copy);
  copy.exec(`UPDATE scoped_folders SET name='月末';
    INSERT INTO scoped_references VALUES('one','a','month',1,'source',71,1);
    CREATE TABLE independent_records(id INTEGER PRIMARY KEY);
    INSERT INTO independent_records VALUES(71);`);
  const database=createDatabaseCoordinator(copy);
  const stopped:number[]=[];
  const route=createFolderOperations(database,job=>stopped.push(...job.sessionIds));
  const remove=(key='delete',revision=1,confirm=true)=>route(new Request('https://trial.test/api/v1/me/folders/1?confirm='+confirm,
    {method:'DELETE',headers:{'Idempotency-Key':key,'If-Match':'"'+revision+'"'}}),actor);
  const lookup=(id:string,user=actor)=>route(new Request('https://trial.test/api/v1/me/cleanup/'+id),user);
  return {copy,database,route,remove,lookup,stopped,folders:privateFolders(database)};
}

test('revocation survives delayed cleanup and a same-name replacement',async()=>{
  const f=fixture();
  try{
    const saved=changePreference(f.copy,actor,1,'save',{kind:'remember',input:{confirmed:true,text:'核对金额',source:{kind:'manual'}}});
    const forgotten=changePreference(f.copy,actor,1,'forget',{kind:'forget',memoryId:saved.memoryId,revision:1});
    expect(await (await f.lookup(forgotten.operationId)).json()).toMatchObject({state:'done',remaining:0});
    expect((await f.remove('unconfirmed',1,false)).status).toBe(422);
    expect((await f.remove('stale',3)).status).toBe(412);
    const response=await f.remove();
    expect(response.status).toBe(202);
    const {operationId}=await response.json();
    expect(await (await f.remove()).json()).toEqual({operationId});
    expect((await f.remove('delete',2)).status).toBe(409);
    expect(f.stopped).toEqual([1]);
    expect((await f.lookup(operationId,{...actor,userId:'b'})).status).toBe(404);
    expect(await (await f.lookup(operationId)).json()).toMatchObject({state:'pending'});
    expect((await f.folders.list(actor,20)).items).toHaveLength(1);
    expect(f.copy.query('SELECT * FROM scoped_references').all()).toEqual([]);
    await expect(f.folders.renameFolder(actor,{id:1,rev:1},'月末','rename')).rejects.toMatchObject({status:404});
    const fresh=await f.folders.createFolder(actor,'月末','replacement');
    expect(fresh.id).not.toBe(1);
    const calls:number[]=[];
    await finishFolderCleanup(f.database,operationId,async job=>{calls.push(job.folderId);return 'failed';});
    expect(await (await f.lookup(operationId)).json()).toMatchObject({state:'failed'});
    await finishFolderCleanup(f.database,operationId,async job=>{calls.push(job.folderId);return 'done';});
    expect(await (await f.lookup(operationId)).json()).toMatchObject({state:'pending',remaining:1});
    expect(f.copy.query("SELECT state FROM pending_operations WHERE request_id='pending-71'").get()).toEqual({state:'pending'});
    f.copy.exec("UPDATE pending_operations SET session_id=NULL,state='done' WHERE request_id='pending-71'");
    await finishFolderCleanup(f.database,operationId,async()=>{throw Error('duplicate cleanup');});
    await finishFolderCleanup(f.database,operationId,async()=>{throw Error('repeat after done');});
    expect(calls).toEqual([1,1]);
    expect(await (await f.lookup(operationId)).json()).toEqual({state:'done',operationId,remaining:0});
    expect((await f.folders.list(actor,20)).items.some(row=>row.id===fresh.id)).toBe(true);
    expect(f.copy.query('SELECT id FROM independent_records').all()).toEqual([{id:71}]);
    expect(f.copy.query('SELECT id FROM sessions WHERE id=2').get()).toEqual({id:2});
  }finally{await f.database.close();}
});

test('a second client loses the old directory before cleanup, and closing the dialog ends polling',async()=>{
  const {chromium}=await import('playwright');
  const f=fixture();
  let polls=0;
  const src=`import {createRoot} from 'react-dom/client';
    import {FolderRemoval} from './apps/web/src/folder-removal/removal.tsx';
    createRoot(document.querySelector('main')).render(<FolderRemoval scope="one:a" csrf="unused"
      folder={{id:1,name:'月末',rev:1,sessionCount:1}} invalidate={id=>document.title='失效 '+id}/>);`;
  const build=await Bun.build({entrypoints:['./replay.tsx'],files:{'./replay.tsx':src},target:'browser',minify:true,
    define:{'process.env.NODE_ENV':'"production"'}});
  if(!build.success)throw Error('folder build failed');
  const script=await build.outputs.find(output=>output.path.endsWith('.js'))!.text();
  const css='';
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
    },business:async(req,user)=>{
      const path=new URL(req.url).pathname;
      if(path.includes('/cleanup/'))polls++;
      if(req.method==='GET'&&path.endsWith('/folders'))return Response.json(await f.folders.list(user,20));
      return f.route(req,user);
    },
  });
  const browser=await chromium.launch({channel:'chrome'});
  try{
    const pages=[];
    for(const width of [1440,1024,390]){
      const page=await browser.newPage({viewport:{width,height:850},hasTouch:width===390});
      page.setDefaultTimeout(5000);
      await page.context().addCookies([{name:'__Host-flowmate',value:'trial',url:server.url.href.replace('http:','https:'),secure:true,httpOnly:true}]);
      await page.goto(server.url.href);
      const trigger=page.getByText('删除文件夹');
      await trigger.press('Enter');
      await page.getByText('关闭').click();
      expect(await trigger.evaluate(element=>element===document.activeElement)).toBe(true);
      pages.push(page);
    }
    const [pc,other,phone]=pages;
    const ids=()=>other!.evaluate(async()=> (await (await fetch('/api/v1/me/folders')).json()).items.map((item:{id:number})=>item.id));
    expect(await ids()).toEqual([1]);
    await pc!.getByText('删除文件夹').click();
    await pc!.getByText(/将移除 1 个会话/).waitFor();
    const started=performance.now();
    await pc!.getByText('确认删除').press('Enter');
    await pc!.waitForFunction(()=>document.title==='失效 1');
    expect(await ids()).not.toContain(1);
    console.log('Removal to invisible ms',Math.round(performance.now()-started));
    await pc!.getByText(/清理中/).waitFor();
    await pc!.getByText('关闭').click();
    const seen=polls;
    await f.folders.createFolder(actor,'月末','new-month');
    await phone!.getByText('删除文件夹').tap();
    await phone!.getByText('确认删除').tap();
    await phone!.getByRole('alert').waitFor();
    await Bun.sleep(1150);
    expect(polls).toBe(seen);
    expect(await ids()).toHaveLength(2);
    expect(f.stopped).toEqual([1]);
  }finally{await browser.close();server.stop(true);await f.database.close();}
},30000);

test('a delayed event cannot reach an old subscriber even if the name has been reused',async()=>{
  const f=fixture();
  const ready=Promise.withResolvers<void>(),release=Promise.withResolvers<void>();
  const messages=createMessages({database:f.database,authorized:()=>true,
    async admit(){return {sessionId:1,inputId:1,runId:501};},async query(){return null;},
    async *events(input){ready.resolve();await release.promise;yield {...input,sequence:1,kind:'done' as const,text:'late'};},
  });
  const base='https://trial.test/api/v1/me/folders/1/sessions/1';
  try{
    const post=await messages(new Request(base+'/messages',{method:'POST',
      headers:{'Content-Type':'application/json','Idempotency-Key':'old'},body:JSON.stringify({clientMessageId:'old',text:'prior message'})}),actor);
    expect(post.status).toBe(202);
    const stream=await messages(new Request(base+'/runs/501/events'),actor);
    expect(stream.status).toBe(200);
    const pending=stream.body!.getReader().read();
    await ready.promise;
    const {operationId}=await (await f.remove()).json();
    await f.folders.createFolder(actor,'月末','after-delete');
    release.resolve();
    expect((await pending).done).toBe(true);
    expect((await messages(new Request(base+'/inputs/old'),actor)).status).toBe(404);
    f.copy.exec("UPDATE pending_operations SET state='done',session_id=NULL");
    await finishFolderCleanup(f.database,operationId,async()=> 'done');
    expect(JSON.stringify(f.copy.query("SELECT intent FROM scoped_folder_requests WHERE request_id='old'").get())).not.toContain('prior message');
  }finally{release.resolve();await f.database.close();}
});
