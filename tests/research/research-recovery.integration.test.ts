import {researchFixture,researchPlan,researchNeed as need} from '../support/research.ts';
import {expect,test} from 'bun:test';
import {Database} from 'bun:sqlite';
import {createDatabaseCoordinator} from '../../packages/core/src/storage/write-coordinator.ts';
import {acquireTavilyPage} from '../../packages/core/src/research/tavily.ts';
import {installCollectionReceipts} from '../../packages/core/src/research/repository.ts';
import {createProgressRoute} from '../../apps/web-api/src/research-progress/handler.ts';
import {createWebApi} from '../../apps/web-api/src/entry.ts';

const user={orgId:'team',userId:'one',roles:['researcher']};
const path='/api/v1/research/1/runs/501';
function fixture(){
  const db=new Database(':memory:');
  installCollectionReceipts(db);
  const database=createDatabaseCoordinator(db);
  let allowed=true,remaining=1,authorized=true,stops=0,resumes=0;
  const run={runId:501,researchId:1,revision:1,state:'running' as 'running'|'stopping'|'stopped',
    planId:8,sources:[30],current:true};
  const route=createProgressRoute({database,
    read:(_,actor,id,runId)=>authorized&&actor.orgId===user.orgId&&actor.userId===user.userId&&id===1&&runId===501?run:null,
    canContinue:()=>allowed&&remaining>0,
    stop(){stops++;run.state='stopping';run.revision++;return run.state;},
    resume(){resumes++;remaining--;return 502;},
  });
  function call(action='',key='original',rev=1,plan=8){
    return route(new Request('https://trial.test'+path+action,{method:action?'POST':'GET',
      headers:{'If-Match':'"'+rev+'"','Idempotency-Key':key,'Content-Type':'application/json'},
      body:action==='/resume'?JSON.stringify({planId:plan}):undefined}),user);
  }
  return {route,call,database,run,confirm(){run.state='stopped';run.revision++;},
    revoke(){allowed=false;},restore(){allowed=true;},logout(){authorized=false;},counts:()=>[stops,resumes]};
}
test('a lost stop receipt does not repeat the command and only a confirmed stop can resume',async()=>{
  const f=fixture();
  try{
    const pending=await f.call('/stop');
    expect(pending.status).toBe(202);
    expect(await (await f.call('/stop')).json()).toEqual(await pending.json());
    expect((await f.call('/resume','original',2)).status).toBe(409);
    expect((await f.call('/resume','next',2)).status).toBe(409);
    expect((await f.call('/stop','stale',1)).status).toBe(412);
    expect(await (await f.call()).json()).toEqual({runId:501,state:'stopping',revision:2,sources:[30]});
    f.confirm();
    expect((await f.call('/resume','next',3,9)).status).toBe(409);
    f.revoke();
    expect((await f.call('/resume','next',3)).status).toBe(404);
    f.restore();
    expect(await (await f.call('/resume','next',3)).json()).toEqual({runId:502});
    expect(await (await f.call('/resume','next',3)).json()).toEqual({runId:502});
    expect((await f.call('/resume','again',3)).status).not.toBe(202);
    expect(f.counts()).toEqual([1,1]);
    f.logout();
    expect((await f.call('/resume','next',3)).status).toBe(404);
  }finally{await f.database.close();}
});
test('private invoice fields cannot enter a public query or extracted address',async()=>{
  let sent=0;
  const options={apiKey:'trial',fetch:async()=>{sent++;return new Response(null,{status:500});}};
  for(const query of ['发票号码：12345678901234567890','税号 913100001234567890','authorization: Bearer synthetic']){
    await expect(acquireTavilyPage(options,{tool:'search_research_web',id:'search',questionIds:['q'],input:{query}},
      {nativeToolCallId:'trial',signal:new AbortController().signal})).rejects.toBeDefined();
  }
  await expect(acquireTavilyPage(options,{tool:'read_research_web',id:'read',questionIds:['q'],
    input:{url:'https://example.org/?invoiceNumber=12345678'}},{nativeToolCallId:'trial',signal:new AbortController().signal})).rejects.toBeDefined();
  expect(sent).toBe(0);
});

test('the researcher sees the original source while waiting for stop confirmation',async()=>{
  const {chromium}=await import('playwright');
  const f=fixture();
  const src=`import {createRoot} from 'react-dom/client';
    import {SourceProgress} from './packages/ui/src/research-progress/source-progress.tsx';
    createRoot(document.querySelector('main')).render(<SourceProgress scope="one:a" researchId={1} runId={501}
      planId={8} csrf="unused" onResume={id=>document.title='运行 '+id}/>);`;
  const build=await Bun.build({entrypoints:['./replay.tsx'],files:{'./replay.tsx':src},target:'browser',minify:true,
    define:{'process.env.NODE_ENV':'"production"'}});
  if(!build.success)throw Error('progress build failed');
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
      async lookup(token){return token==='trial'?{orgId:user.orgId,userId:user.userId,csrf:'unused',
        expiresAt:new Date(Date.now()+60000).toISOString()}:null;},
      async membership(_,orgId){return {orgId,roles:user.roles};},
      async memberships(){return {items:[],next:null};},
      async redeem(){return null;},async rotate(){return null;},async revoke(){},
    },business:f.route,
  });
  const browser=await chromium.launch({channel:'chrome'});
  try{
    const page=await browser.newPage({viewport:{width:1440,height:900}});
    page.setDefaultTimeout(5000);
    await page.context().addCookies([{name:'__Host-flowmate',value:'trial',url:server.url.href.replace('http:','https:'),secure:true,httpOnly:true}]);
    await page.goto(server.url.href);
    await page.getByText('停止采集').press('Enter');
    await page.getByText('停止待确认').waitFor();
    expect(await page.getByText('继续采集').count()).toBe(0);
    await page.reload();
    await page.getByText('快照 30').waitFor();
    f.confirm();
    await page.setViewportSize({width:1280,height:800});
    await page.getByText('刷新进度').click();
    await page.getByText('继续采集').click();
    await page.waitForFunction(()=>document.title==='运行 502');
    expect(f.counts()).toEqual([1,1]);
    f.logout();
    await page.getByText('刷新进度').click();
    await page.getByRole('alert').waitFor();
    expect(await page.locator('li').count()).toBe(0);
  }finally{await browser.close();server.stop(true);await f.database.close();}
},30000);

test('discovery cannot extract a second page after permission is revoked',async()=>{
  let sends=0,checks=0;
  const task=acquireTavilyPage({apiKey:'trial',fetch:async()=>{
    sends++;return Response.json({results:[{url:'https://example.org/docs'}]});
  }},{tool:'search_research_web',id:'find',questionIds:['q'],input:{query:'public pricing'}},
  {signal:new AbortController().signal,nativeToolCallId:'find'},async()=>{
    if(++checks>1)throw Error('revoked');
  });
  await expect(task).rejects.toThrow('revoked');
  expect(sends).toBe(1);
});

test('a hidden invoice cannot start a new collection under a previously saved plan',async()=>{
  const f=await researchFixture((_,i)=>i===1?{tool:'save_research_plan',id:'plan',
    args:{...researchPlan,sourcePolicy:f.task.sourcePolicy,steps:[{id:'invoice',tool:'read_research_local',
      questionIds:['cost-1'],input:{artifactId:null,documentId:f.task.sourcePolicy.documentIds[0]}}]}}:{text:'Plan ready'},
    undefined,{parsedDocument:'Private material'});
  try{
    await f.run(f.request(1));
    const task=need(await f.app.queryResearchTask(f.task.researchId));
    const plan=need(await f.app.queryResearchPlan({researchId:task.researchId,planId:task.currentPlanId!}));
    const calls=f.requests.length;
    need(await f.app.hideDocument(f.task.sourcePolicy.documentIds[0]!));
    const outcome=await f.app.submitInput(f.request(2,{researchId:task.researchId,phase:'researching',
      plan:{planId:plan.planId,revision:plan.revision}}));
    expect(outcome.ok).toBe(false);
    expect(f.requests.length).toBe(calls);
  }finally{await f.app.close();}
},30000);
