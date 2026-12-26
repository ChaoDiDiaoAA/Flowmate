import {test,expect} from 'bun:test';
import {Database} from 'bun:sqlite';
import {createDatabaseCoordinator} from '../../packages/core/src/storage/write-coordinator.ts';
import {createReportRoute,installReportReviews} from '../../apps/web-api/src/research-reports/handler.ts';
import {createWebApi} from '../../apps/web-api/src/entry.ts';

const actor={orgId:'org',userId:'author',roles:['researcher']};
const personal={...actor,userId:'person',roles:['applicant']};
const path='/api/v1/research/7/reports';
const claims=['价税合计 339 元','税额 39 元','内部复核备注'].map((text,index)=>({
  text,callId:'call-'+index,citations:[{sourceId:index+1,document:{id:101+index,version:'v1'},page:1,start:0,end:text.length,quote:text}],
}));
function fixture(){
  const copy=new Database(':memory:');
  installReportReviews(copy);
  const database=createDatabaseCoordinator(copy);
  let visible=true,access=true,version='v1',planId=11;
  const snapshot={researchId:7,reportId:9,revision:1,planId:11,claims,verified:true};
  const route=createReportRoute({database,
    list:(_,user,id)=>access&&id===7&&user.orgId==='org'?[{...snapshot,full:user.userId==='author'}]:[],
    allowClaim:(_,user,claim)=>user.userId==='author'||claim.callId!=='call-2',
    source:(_,__,ref)=>ref.sourceId===2&&!visible?null:{document:{id:ref.document.id,version},
      page:1,text:claims[ref.sourceId-1]!.text},
    artifact:(_,__,report,format)=>format==='markdown'?{researchId:7,planId,reportId:9,revision:report.revision,bytes:Uint8Array.from(new TextEncoder().encode('# 339 元'))}:null,
  });
  const get=(suffix='/9',user=actor)=>route(new Request('https://trial.test'+path+suffix),user);
  const review=(key='review',verdict='approve')=>route(new Request('https://trial.test'+path+'/9/review',{
    method:'POST',headers:{'Idempotency-Key':key,'If-Match':'"1"','Content-Type':'application/json'},
    body:JSON.stringify({verdict,reason:'核对凭证'}),
  }),actor);
  return {database,route,get,review,switchPlan(id:number){planId=id;},revoke(){visible=false;},replace(){version='v2';},logout(){access=false;}};
}
test('only the original verified revision can be approved or downloaded',async()=>{
  const f=fixture();
  try{
    const detail=await (await f.get('/9',personal)).json();
    expect(detail.claims).toHaveLength(2);
    expect(JSON.stringify(detail)).not.toMatch(/内部复核|quote/);
    const file='/9/content?format=markdown';
    expect((await f.get(file)).status).toBe(404);
    const receipt=await (await f.review()).json();
    expect(receipt.report).toMatchObject({state:'approved',revision:2,planId:11});
    expect(await (await f.review()).json()).toEqual(receipt);
    expect((await f.review('review','reject')).status).toBe(409);
    expect((await f.review('stale')).status).toBe(412);
    expect(await (await f.get(file)).text()).toBe('# 339 元');
    expect((await f.get(file,personal)).status).toBe(404);
    f.switchPlan(12);
    expect((await f.get(file)).status).toBe(404);
    f.switchPlan(11);
    f.revoke();
    expect((await f.get(file)).status).toBe(404);
    const limited=await (await f.get('/9',personal)).json();
    expect(limited.report.state).toBe('partial');
    expect(limited.claims).toHaveLength(1);
    expect(JSON.stringify(limited)).not.toContain('税额 39');
    f.replace();
    expect((await (await f.get()).json()).claims).toEqual([]);
    f.logout();
    expect((await f.review()).status).toBe(404);
  }finally{await f.database.close();}
});
test('rejection stays distinct from incomplete evidence',async()=>{
  const f=fixture();
  try{
    expect((await (await f.review('reject','reject')).json()).report.state).toBe('rejected');
    expect((await f.get('/9/content?format=markdown')).status).toBe(404);
  }finally{await f.database.close();}
});

test('the reviewer checks the original receipt and the phone can only open approved excerpts',async()=>{
  const {chromium}=await import('playwright');
  const f=fixture();
  let current=actor,drop=true;
  const src=`import {createRoot} from 'react-dom/client';
    import {ResearchReports} from './apps/web/src/research-reports/reports.tsx';
    const full=location.pathname==='/team';
    createRoot(document.querySelector('main')).render(<ResearchReports scope="one" researchId={7} reportId={9}
      csrf="unused" canReview={full} full={full}/>);`;
  const build=await Bun.build({entrypoints:['./replay.tsx'],files:{'./replay.tsx':src},target:'browser',minify:true,
    define:{'process.env.NODE_ENV':'"production"'}});
  if(!build.success)throw Error('report build failed');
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
      async lookup(token){return token==='trial'?{orgId:actor.orgId,userId:current.userId,csrf:'unused',
        expiresAt:new Date(Date.now()+60000).toISOString()}:null;},
      async membership(_,orgId){return {orgId,roles:current.roles};},
      async memberships(){return {items:[],next:null};},
      async redeem(){return null;},async rotate(){return null;},async revoke(){},
    },business:async(request,principal)=>{
      const response=await f.route(request,principal);
      if(drop&&request.method==='POST'&&response.ok){drop=false;return new Response(null,{status:503});}
      return response;
    },
  });
  const browser=await chromium.launch({channel:'chrome'});
  try{
    for(const width of [1440,1024,390]){
      current=width===1440?actor:personal;
      const page=await browser.newPage({viewport:{width,height:850},hasTouch:width===390,acceptDownloads:false});
      page.setDefaultTimeout(5000);
      await page.context().addCookies([{name:'__Host-flowmate',value:'trial',url:server.url.href.replace('http:','https:'),secure:true,httpOnly:true}]);
      await page.goto(server.url.href+(width===1440?'team':'person'));
      await page.getByText('价税合计 339 元').waitFor();
      await page.getByText('税额 39 元').waitFor();
      if(width===1440){
        await page.getByLabel('理由').fill('逐项核对');
        await page.getByRole('button',{name:'通过'}).press('Enter');
        await page.getByText('核对原操作').click();
        await page.getByText(/已通过审核/).waitFor();
        expect(await page.getByText('下载 PDF').count()).toBe(1);
      }else{
        expect(await page.getByText('内部复核备注').count()).toBe(0);
        expect(await page.getByText('下载 PDF').count()).toBe(0);
      }
      const timings=[];
      for(let i=1;i<=2;i++){
        const start=performance.now();
        await page.getByText('核对引文 '+i).press('Enter');
        await page.getByText('原件 '+(100+i),{exact:false}).waitFor();
        timings.push(Math.round(performance.now()-start));
      }
      console.log('Citation ms',width,timings);
      expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
      if(width===390){
        f.revoke();
        await page.getByText('核对引文 2').tap();
        await page.getByText(/部分结果/).waitFor();
        expect(await page.getByText('税额 39 元').count()).toBe(0);
        await page.getByText('核对引文 1').tap();
        await page.getByText(/原件 101/).waitFor();
        f.logout();
        await page.getByText('刷新报告').click();
        await page.getByRole('alert').waitFor();
        expect(await page.locator('article').count()).toBe(0);
      }
      await page.close();
    }
  }finally{await browser.close();server.stop(true);await f.database.close();}
},30000);
