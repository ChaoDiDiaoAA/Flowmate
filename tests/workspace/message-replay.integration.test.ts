import {Database} from 'bun:sqlite';
import {test,expect} from 'bun:test';
import {legacyScope,assignments} from '../support/legacy-scope.ts';
import {migrateScope} from '../../packages/core/src/storage/scope-migration.ts';
import {createDatabaseCoordinator} from '../../packages/core/src/storage/write-coordinator.ts';
import {createHistoryRoute} from '../../apps/web-api/src/history/handler.ts';
import {createWebApi} from '../../apps/web-api/src/entry.ts';

const actor={orgId:'one',userId:'a',roles:['applicant']};
const citation={sourceId:1,document:{id:101,version:'v1'},page:1,start:2,end:14};
const answer={messageId:21,sessionId:1,role:'assistant',createdAt:'2026-12-22T10:00:00Z',rev:1,
  model:'model-a',elapsedMs:0,usage:{totalTokens:56},blocks:[{kind:'heading',text:'费用复算'},
    {kind:'table',rows:[{cells:['B-002','226.00']}]},{kind:'text',text:'受限正文'}],
  sourceRefs:[citation],publicSteps:[{label:'核对金额',stepDurationMs:0}],
  toolCalls:[{callId:'t1',tool:'read_invoice',state:'done',elapsedMs:12,input:'private',output:'internal'}],thinking:'hidden'};
const root='/api/v1/me/folders/1/sessions/1/messages';
function fixture(){
  const copy=legacyScope().restore('replay');
  migrateScope(copy,assignments);
  copy.exec("UPDATE scoped_folders SET name='audit' WHERE org_id='one'");
  const database=createDatabaseCoordinator(copy);
  let visible=true,version='v1',length=14;
  const saved=structuredClone(answer);
  const rows=[{...answer,messageId:20,model:undefined,usage:undefined,elapsedMs:undefined,sourceRefs:[],blocks:[]},saved];
  const route=createHistoryRoute({database,read:(_,__,target)=>({revision:3,items:
    'messageId' in target?rows.filter(row=>row.messageId===target.messageId):rows.slice(target.start,target.start+target.limit)}),
    source:()=>visible?{document:{id:101,version},page:1,length}:null});
  return {route,database,saved,revoke(){visible=false;},rename(){version='v2';length=14;},shorten(){length=13;}};
}
test('saved answers retain order, original usage and bounds, and hide revoked material',async()=>{
  const f=fixture();
  const get=(suffix='',user=actor)=>f.route(new Request('https://demo.test'+root+suffix),user);
  const ref='/21/sources/1';
  try{
    const first=await (await get('?limit=1')).json();
    expect(first.items[0]).toMatchObject({messageId:20,model:null,usage:null,elapsedMs:null});
    const next=await (await get('?cursor='+first.next)).json();
    expect(next.items[0]).toMatchObject({messageId:21,model:'model-a',usage:{totalTokens:56},elapsedMs:0});
    expect(JSON.stringify(next)).not.toMatch(/hidden|private|internal/);
    expect((await get('?cursor='+first.next,{...actor,roles:['finance']})).status).toBe(422);
    expect((await get('?cursor=bogus')).status).toBe(422);
    expect((await get('',{...actor,userId:'b'})).status).toBe(404);
    expect(await (await get(ref)).json()).toEqual({source:citation});
    f.saved.sourceRefs.push({...citation,sourceId:2,end:12});
    f.shorten();
    expect(await (await get('/21/sources/2')).json()).toEqual({source:{...citation,sourceId:2,end:12}});
    expect((await get(ref)).status).toBe(404);
    f.rename();
    expect((await get(ref)).status).toBe(404);
    f.revoke();
    const denied=await (await get()).json();
    expect(denied.items[1]).toMatchObject({sourceRefs:[],blocks:[],toolCalls:[],publicSteps:[]});
    expect(JSON.stringify(denied)).not.toContain('受限正文');
  }finally{await f.database.close();}
});

test('a reopened answer shows its saved model and loses the old citation on revocation',async()=>{
  const {chromium}=await import('playwright');
  const original=legacyScope().restore('saved');
  migrateScope(original,assignments);
  original.exec("UPDATE scoped_folders SET name='audit' WHERE org_id='one'");
  original.exec('CREATE TABLE saved_fixture(session_id INTEGER, position INTEGER PRIMARY KEY, body TEXT); CREATE TABLE display_fixture(name TEXT,model TEXT)');
  original.query('INSERT INTO display_fixture VALUES(?,?)').run('原件','model-a');
  const insert=original.query('INSERT INTO saved_fixture VALUES(?,?,?)');
  original.transaction(()=>{
    for(let i=0;i<420;i++)insert.run(1,i,JSON.stringify(i===0?answer:{messageId:i+21,sessionId:1,role:'user',
      createdAt:answer.createdAt,rev:1,blocks:[{kind:'text',text:'消息 '+i}]}));
  })();
  original.query('UPDATE display_fixture SET name=?,model=?').run('重命名','model-b');
  const file=original.filename;
  original.close();
  const copy=new Database(file,{create:false,readonly:true});
  const database=createDatabaseCoordinator(copy);
  let roles=actor.roles;
  let permitted=true,reads=0,lookups=0;
  const route=createHistoryRoute({database,
    read(db,_,target){
      reads++;
      const rows='messageId' in target
        ?db.query<{body:string}>("SELECT body FROM saved_fixture WHERE session_id=? AND json_extract(body,'$.messageId')=?")
          .all(target.sessionId,target.messageId)
        :db.query<{body:string}>('SELECT body FROM saved_fixture WHERE session_id=? ORDER BY position LIMIT ? OFFSET ?')
          .all(target.sessionId,target.limit,target.start);
      const items=rows.map(row=>JSON.parse(row.body));
      return {revision:1,items};
    },
    source(){lookups++;return permitted?{document:citation.document,page:1,length:15}:null;},
  });
  const src=`import {createRoot} from 'react-dom/client';
    import {AnswerHistory} from './apps/web/src/history/history.tsx';
    createRoot(document.querySelector('main')).render(<AnswerHistory scope="one:a" folderId={1} sessionId={1}/>);`;
  const build=await Bun.build({entrypoints:['./replay.tsx'],files:{'./replay.tsx':src},target:'browser',minify:true,
    define:{'process.env.NODE_ENV':'"production"'}});
  if(!build.success)throw Error('history build failed');
  const script=await build.outputs.find(output=>output.path.endsWith('.js'))!.text();
  const css=await build.outputs.find(output=>output.path.endsWith('.css'))!.text();
  const server:Bun.Server<undefined>=Bun.serve({hostname:'127.0.0.1',port:0,fetch(request){
    const path=new URL(request.url).pathname;
    if(request.method!=='GET')throw Error('history must not write');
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
      async membership(_,orgId){return {orgId,roles};},
      async memberships(){return {items:[],next:null};},
      async redeem(){return null;},async rotate(){return null;},async revoke(){},
    },business:route,
  });
  const browser=await chromium.launch({channel:'chrome'});
  try{
    for(const width of [1440,1024,390]){
      roles=width===1440?['finance']:actor.roles;
      permitted=true;
      const page=await browser.newPage({viewport:{width,height:850},hasTouch:width===390});
      page.setDefaultTimeout(5000);
      await page.context().addCookies([{name:'__Host-flowmate',value:'trial',url:server.url.href.replace('http:','https:'),secure:true,httpOnly:true}]);
      await page.goto(server.url.href);
      await page.getByText('model-a · 56 Token · 0 毫秒').waitFor();
      expect(await page.getByRole('table').innerText()).toContain('226.00');
      expect(await page.locator('main').innerText()).not.toMatch(/model-b|internal|private|hidden/);
      const button=page.getByText('核对来源 1');
      const before=lookups;
      await button.press('Enter');
      await page.getByText('原件 101 · v1 · 第 1 页 · 区间 2–14').waitFor();
      expect(lookups-before).toBe(1);
      const durations:number[]=[];
      for(let i=1;i<=20;i++){
        const start=performance.now();
        await page.getByText('更多消息').press('Enter');
        await page.locator('article').nth(i*20+19).waitFor({state:'attached'});
        durations.push(Math.round(performance.now()-start));
      }
      console.log('History ms',width,JSON.stringify(durations));
      expect(await page.locator('article').count()).toBe(420);
      expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
      permitted=false;
      await button.click();
      await page.getByRole('alert').waitFor();
      expect(await page.locator('article').count()).toBe(0);
      await page.getByText('重新读取').click();
      await page.getByText('正文不可用。').waitFor();
      expect(await button.count()).toBe(0);
      await page.close();
    }
    expect(reads).toBe(72);
  }finally{await browser.close();server.stop(true);await database.close();}
},60000);
