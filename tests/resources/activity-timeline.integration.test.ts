import {createPersonalObservations} from '../../packages/core/src/personal-agent/observations.ts';
import {createWebApi} from '../../apps/web-api/src/entry.ts';
import {makeCurrentSelectedCandidate} from '../support/selected-candidate.ts';
import {readInvoiceActivity} from '../../packages/core/src/personal-agent/timeline.ts';
import {test,expect} from 'bun:test';
import {createTimelineRoute} from '../../apps/web-api/src/timeline/handler.ts';
import {callDurations} from '../../apps/desktop/renderer/src/event-state.ts';

const actor={orgId:'team',userId:'owner',roles:['finance']};
const records=Array.from({length:100},(_,i)=>({
  orgId:'team',ownerId:'owner',actorId:'reviewer',workId:19,todoId:71,documentId:9,runId:501,
  eventId:i+1,occurredAt:"2026-12-26T09:40:00.000Z",progress:"读取发票" as const,sequence:i+1,toolCallId:i+21,toolName:'invoice_read',status:'succeeded' as const,
  startedAt:'2026-12-26T09:40:00.000Z',endedAt:i===2?null:'2026-12-26T09:40:00.'+String(i).padStart(3,'0')+'Z',
  reasoning:'secret',args:'internal',
}));
const source=[...records,...records.slice().reverse(),{...records[0]!,ownerId:'other',orgId:'other',sequence:101,toolCallId:121}];
function fixture(){
  let granted=true;
  const route=createTimelineRoute((user)=>granted?{finance:user.roles.includes('finance'),records:source,
    timings:[{orgId:'team',runId:501,ownerId:'owner',modelMs:0,waitMs:null}]}:null);
  return {route,revoke(){granted=false;}};
}
test('activity scope is checked again at each cursor and calls keep their measured units',async()=>{
  const {route,revoke}=fixture();
  const get=(path:string,user=actor)=>route(new Request('http://localhost/api/v1/'+path),user);
  const path='runs/501/timeline?limit=3';
  const first=await get(path);
  expect(first.headers.get('Cache-Control')).toBe('no-store');
  const page=await first.json();
  expect(page.items.map((x:{elapsedMs:number|null})=>x.elapsedMs)).toEqual([0,1,null]);
  expect(page.modelMs).toBe(0);
  expect(page.waitMs).toBeNull();
  expect(JSON.stringify(page)).not.toMatch(/secret|internal/);
  expect(callDurations(501,records).get(22)).toBe(1);
  expect(callDurations(502,records).size).toBe(0);
  const cursor='&cursor='+encodeURIComponent(page.next);
  expect((await (await get(path+cursor)).json()).items[0].callId).toBe('24');
  expect((await get('activity?limit=3'+cursor)).status).toBe(422);
  expect((await get('activity?limit=1&limit=10')).status).toBe(422);
  expect((await get('activity?orgId=other')).status).toBe(422);
  const history=await (await get('activity?todoId=71&workId=19&limit=100')).json();
  expect(history.items).toHaveLength(100);
  expect(history.items[0]).toMatchObject({label:'待办 71 · 发票 9 · reviewer · 调用 21',runId:501});
  expect(history.next).toBeNull();
  expect((await (await get('activity?todoId=72')).json()).items).toEqual([]);
  const personal={...actor,roles:[]};
  expect(await (await get('activity',personal)).text()).not.toMatch(/reviewer|invoice_read/);
  expect((await get(path,{...personal,userId:'other'})).status).toBe(404);
  revoke();
  expect((await get(path+cursor)).status).toBe(404);
});

test('finance and personal screens page without replay and clear both lists after revocation',async()=>{
  const {chromium}=await import('playwright');
  const {route,revoke}=fixture();
  const database=await makeCurrentSelectedCandidate();
  const binding={orgId:actor.orgId,ownerId:actor.userId,actorId:'agent',runId:database.runId,documentId:1,workId:19,todoId:71};
  let original=false;
  let user=actor;
  const src=`import {createRoot} from 'react-dom/client';
    import {RunTimeline} from './apps/web/src/timeline/run-timeline.tsx';
    createRoot(document.querySelector('main')).render(<RunTimeline runId={Number(new URL(location.href).searchParams.get("run"))||501} scope="qa" todoId={71}/>);`;
  const build=await Bun.build({entrypoints:['./assistant.tsx'],files:{'./assistant.tsx':src},target:'browser',
    define:{'process.env.NODE_ENV':'"production"'},minify:true});
  if(!build.success)throw Error('timeline client build failed');
  const script=await build.outputs.find(f=>f.path.endsWith('.js'))!.text();
  const css=await build.outputs.find(f=>f.path.endsWith('.css'))!.text();
  const server:Bun.Server<undefined>=Bun.serve({hostname:'127.0.0.1',port:0,fetch(req){
    const path=new URL(req.url).pathname;
    if(path==='/client.js')return new Response(script,{headers:{'Content-Type':'text/javascript'}});
    if(!path.startsWith('/api/'))return new Response('<meta charset="utf-8"><meta name="viewport" content="width=device-width"><style>'+css+'</style><main></main><script src="/client.js"></script>',{headers:{'Content-Type':'text/html'}});

    if(req.method!=='GET')throw Error('unexpected write');
    return api(req);
  }});
  const api=createWebApi({origin:server.url.origin,audit:()=>{},
    operations:{async lookupOperation(){return null;},async waitForChange(){}},
    source:{
      async lookup(token){return token==='trial'?{orgId:user.orgId,userId:user.userId,csrf:'unused',
        expiresAt:new Date(Date.now()+60000).toISOString()}:null;},
      async membership(_,orgId){return {orgId,roles:user.roles};},
      async memberships(){return {items:[],next:null};},
      async redeem(){return null;},async rotate(){return null;},async revoke(){},
    },
    business:async(request,principal)=>{
      if(!original)return route(request,principal);
      return database.read(store=>createTimelineRoute(current=>({
        finance:current.roles.includes('finance'),records:readInvoiceActivity(store,binding),
        timings:[{...binding,modelMs:null,waitMs:null}],
      }))(request,principal));
    },
  });
  const browser=await chromium.launch({channel:'chrome'});
  try{
    for(const width of [1440,1024,390]){
      user=width===1440?actor:{...actor,roles:[]};
      const page=await browser.newPage({viewport:{width,height:850},hasTouch:width===390});
      page.setDefaultTimeout(5000);
      await page.context().addCookies([{name:'__Host-flowmate',value:'trial',url:server.url.href.replace('http:','https:'),secure:true,httpOnly:true}]);
      await page.goto(server.url.href);
      await page.getByText('模型 0 毫秒 · 等待 不可用').waitFor();
      const rows=page.locator('ol').last().locator('li');
      expect(await rows.count()).toBe(20);
      const durations:number[]=[];
      for(let repeat=0;repeat<6;repeat++){
        if(repeat>0){
          await page.getByText('重新读取').click();
          await page.getByText('更多调用').waitFor();
        }
        for(let i=1;i<=4;i++){
          const next=page.getByText('更多调用');
          const start=performance.now();
          await next.press('Enter');
          await rows.nth(i*20+19).waitFor();
          durations.push(Math.round(performance.now()-start));
        }
      }
      console.log('Timeline page ms',width,durations);
      expect(await rows.count()).toBe(100);
      const content=await page.locator('main').innerText();
      expect(content.includes('reviewer')).toBe(width===1440);
      expect(content.includes('invoice_read')).toBe(width===1440);
      expect(content).toContain('耗时 99 毫秒');
      expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
      await page.getByText('重新读取').click();
      await page.getByText('更多调用').waitFor();
      expect(await rows.count()).toBe(20);
      if(width===390){
        revoke();
        await page.getByText('更多活动').tap();
        await page.getByRole('alert').waitFor();
        expect(await page.locator('li').count()).toBe(0);
      }
      original=true;
      await page.goto(server.url.href+'?run='+database.runId);
      await page.getByText('模型 不可用 · 等待 不可用').waitFor();
      expect(await page.locator('ol').first().innerText()).toContain(width===1440?'待办 71 · 发票 1 · agent':'待复核');
      expect(await rows.first().innerText()).toContain('0 毫秒');
      original=false;
      await page.close();
    }
  }finally{await browser.close();server.stop(true);}
},30000);

test('the original saved candidate is still pending review and its tool receipt survives reopening',async()=>{
  const database=await makeCurrentSelectedCandidate();
  const binding={orgId:actor.orgId,ownerId:actor.userId,actorId:'agent',runId:database.runId,documentId:1,workId:19,todoId:71};
  let now=database.stamp;
  const observations=createPersonalObservations(database,()=>now);
  observations.capture({observationId:crypto.randomUUID(),runId:database.runId,sessionId:database.session.sessionId,
    nativeSessionId:'1',callSequence:1,startedAt:now,endedAt:now,state:'ended',entries:[],droppedEntries:0,
    durable:{workId:19,itemId:1,attemptId:1,phaseId:1,nativeTaskId:1},
    timing:{elapsedMs:0,budgetMs:null,beforeHttpMs:null,firstTextMs:null,transport:'unobservable',
      outcome:'done',attempts:[],droppedAttempts:0}});
  expect(await observations.read(database.runId)).toHaveLength(1);
  now=new Date(Date.parse(now)+8*86400000).toISOString();
  expect(await observations.read(database.runId)).toEqual([]);
  const response=await database.read(store=>{
    const records=readInvoiceActivity(store,binding);
    expect(readInvoiceActivity(store,{...binding,documentId:2})).toEqual([]);
    expect(records.find(row=>row.toolCallId===database.toolCallId)).toMatchObject({progress:'待复核'});
    const route=createTimelineRoute(()=>({finance:false,records,timings:[{...binding,modelMs:null,waitMs:null}]}));
    return route(new Request('http://localhost/api/v1/runs/'+database.runId+'/timeline'),actor);
  });
  expect((await response.json()).items).toContainEqual({
      callId:String(database.toolCallId),tool:'progress',state:'done',input:null,output:null,elapsedMs:0,
  });
});
