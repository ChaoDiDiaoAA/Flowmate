import { expect, test } from 'bun:test';
import { chromium } from 'playwright';

test('the production queue, source and receipt stay on the selected assignment in both layouts',async()=>{
  const entry = `
    import { createRoot } from 'react-dom/client';
    import { locationEntry, resolveEntry } from './apps/web/src/navigation/entries.ts';
    import { WorkHandoff } from './apps/web/src/routes/c/work/work-handoff.tsx';
    import '@flowmate/ui/theme.css';

    const response = await fetch('/api/v1/me');
    const { orgId, userId, roles } = await response.json();
    const csrf = response.headers.get('X-Flowmate-CSRF');
    const scope = JSON.stringify([orgId, userId]);
    const { surface, route } = locationEntry(location.pathname);
    const { view } = resolveEntry(surface, roles, route);
    if (!view || surface === 'b') throw Error('Missing personal session');
    const navigate = key => location.assign('/' + surface + '/' + key);
    createRoot(document.querySelector('main')).render(
      <div className="work-content"><WorkHandoff {...{scope, csrf, surface, view, navigate}} /></div>
    );
  `;
  const bundle = await Bun.build({entrypoints:['./personal-handoff.tsx'],files:{'./personal-handoff.tsx':entry},
    target:'browser',minify:true,define:{'process.env.NODE_ENV':JSON.stringify('production')}});
  expect(bundle.success).toBe(true);
  const js = await bundle.outputs.find(output=>output.path.endsWith('.js'))!.text();
  const css = await bundle.outputs.find(output=>output.path.endsWith('.css'))!.text();
  const calls:string[]=[];
  let revoked=false;
  const tasks=[{todoId:71,workId:7,itemId:1,revision:1,state:'open',invoice:{invoiceNumber:'A-001',sellerName:'文具店',currency:'CNY',total:'113.00'}},
    {todoId:72,workId:7,itemId:2,revision:2,state:'submitted'}];
  const server=Bun.serve({hostname:'127.0.0.1',port:0,fetch(request){
    const url=new URL(request.url),path=url.pathname;
    if(path.startsWith('/api/'))calls.push(request.method+' '+path+url.search);
    if(request.method!=='GET')return new Response(null,{status:405});
    if(path==='/api/v1/me')return Response.json({userId:'sample',orgId:'team',roles:['applicant','finance'],
      expiresAt:new Date(Date.now()+120000).toISOString()},{headers:{'X-Flowmate-CSRF':'fixture'}});
    if(path==='/api/v1/me/todos')return Response.json({items:tasks,next:null});
    if(path==='/api/v1/me/works')return Response.json({items:[{workId:7,revision:3,closed:false,attemptId:1}],next:null});
    if(path==='/api/v1/me/works/7')return Response.json({items:[{itemId:1,document:{id:17,version:'v1'},state:'waiting'}],next:null});
    const t=tasks.find(x=>path==='/api/v1/me/todos/'+x.todoId);
    if(t)return revoked?new Response(null,{status:403}):Response.json({todo:t,document:{id:16+t.itemId,version:'v'+t.revision},
      candidate:t.itemId===1?{jobId:11,candidateId:14,sequence:2}:undefined});
    if(path==='/api/v1/jobs/11/candidates/14'&&request.headers.get('X-Flowmate-View')==='personal')
      return Response.json({candidate:{jobId:11,candidateId:14,sequence:2,state:'pending',currency:'CNY',total:'113.00'},
        draft:{fields:{invoiceNumber:'A-001',netAmount:'100.00',taxAmount:'13.00',totalAmount:'113.00'}}});
    if(path==='/api/v1/documents/17/pages/2')return Response.json({page:2,pageCount:2,version:'v1',text:'A-001 附页',boxes:[]});
    if(path.match(/^\/api\/v1\/documents\/(17|18)\/pages\/1$/))
      return Response.json({page:1,pageCount:path.includes('/17/')?2:1,version:url.searchParams.get('version'),text:path.includes('/17/')?'原票 A-001':'原票 B-002',boxes:[]});
    if(/^\/api\/v1\/documents\/(17|18)\/original$/.test(path))return new Response('fixture',{headers:{'Content-Type':'text/plain'}});
    if(path==='/api/v1/me/results')return Response.json({items:[],next:null});
    if(path.startsWith('/api/'))return new Response(null,{status:404});
    if(path==='/handoff.js')return new Response(js,{headers:{'Content-Type':'text/javascript'}});
    if(path.startsWith('/c/')||path.startsWith('/mobile/'))return new Response(
      '<!doctype html><meta charset="utf-8"><style>'+css+'</style><main class="fm-frame" data-single="true"></main>'+
      '<script type="module" src="/handoff.js"></script>',{headers:{'Content-Type':'text/html'}});
    return new Response(null,{status:404});
  }});
  try{
    const browser=await chromium.launch({channel:'chrome'});
    try{
      for(const phone of [false,true]){
        const page=await browser.newPage({viewport:phone?{width:390,height:844}:{width:1440,height:930}});
        page.setDefaultTimeout(5000);
        const visit=async(route:string)=>{
          await page.goto(server.url.origin+(phone?'/mobile/':'/c/')+route);
          await page.locator('.work-content').waitFor();
        };
        const button=(name:string)=>page.getByRole('button',{name,exact:true});
        const errors:string[]=[];
        page.on('pageerror',e=>errors.push(e.message));
        await visit('todos');
        await page.locator('.qbill').filter({hasText:'文具店'}).getByText('¥113.00').waitFor();
        await page.getByRole('button',{name:'看原件',exact:true}).first().click();
        await page.getByText('原票 A-001',{exact:true}).waitFor();
        const amounts=page.getByRole('region',{name:'候选金额核对'});
        await amounts.getByText('113.00',{exact:true}).waitFor();
        expect(await amounts.locator('dd').allTextContents()).toEqual(['100.00','13.00','113.00']);
        expect(await amounts.getByRole('button').count()).toBe(0);
        await button('返回列表').click();
        expect(await button('看原件').first().evaluate(node=>node===document.activeElement)).toBe(true);
        await page.locator('.home-primary').click();
        const draft=page.getByLabel('补充说明');
        await draft.fill('保留待办 71 的草稿');
        const attached=page.getByRole('checkbox',{name:'原件 17 · v1'});
        await attached.check();
        const invalid='/api/v1/works/7/items/1/todos/71/supplements';
        await page.route('**'+invalid,route=>route.fulfill({status:422,json:{}}),{times:1});
        await button('确认保存补件').click();
        await page.getByText('请检查说明和材料版本。').waitFor();
        expect(await draft.inputValue()).toBe('保留待办 71 的草稿');
        expect(await attached.isChecked()).toBe(true);
        await button('查看原件').click();
        await page.getByText('原票 A-001',{exact:true}).waitFor();
        await button('返回列表').click();
        await page.getByRole('region',{name:'补件回执'}).waitFor();
        expect(await button('查看原件').evaluate(node=>node===document.activeElement)).toBe(true);
        expect(await draft.inputValue()).toBe('保留待办 71 的草稿');
        expect(await attached.isChecked()).toBe(true);
        await button('查看原件').click();
        await button('下一页').click();
        await page.getByText('A-001 附页').waitFor();
        await button('返回列表').click();
        await button('查看原件').click();
        await page.getByText('A-001 附页').waitFor();
        await button('返回列表').click();
        await button('返回我的待办').click();
        expect(await page.locator('.home-primary').evaluate(node=>node===document.activeElement)).toBe(true);
        await visit(phone?'original':'review');
        await page.locator('[data-todo="72"]').click();
        await page.getByText('原票 B-002',{exact:true}).waitFor();
        expect(await amounts.count()).toBe(0);
        expect(await page.getByText('原票 A-001').count()).toBe(0);
        await button('返回列表').click();
        expect(await page.locator('[data-todo="72"]').evaluate(el=>el===document.activeElement)).toBe(true);
        await visit('matters');
        await page.locator('[data-work="7"]').click();
        await page.getByText(/发票 17/).first().waitFor();
        await visit('result');
        await page.locator('[data-todo="71"]').click();
        await page.getByText('原票 A-001',{exact:true}).waitFor();
        expect(await page.getByRole('region',{name:'补件回执'}).count()).toBe(0);
        await button('返回列表').click();
        await button('结果与回执').click();
        await page.getByText('本页没有可领取的交付件。').waitFor();
        await page.keyboard.press('Escape');
        await page.getByRole('dialog',{name:'结果与回执'}).waitFor({state:'hidden'});
        await visit(phone?'process':'supplement');
        await page.locator('[data-todo="72"]').click();
        await page.getByRole('region',{name:'补件回执'}).waitFor();
        expect(await draft.count()).toBe(0);
        expect(await button('确认保存补件').count()).toBe(0);
        await button('返回待办清单').click();
        await page.locator('[data-todo="71"]').click();
        await page.getByRole('region',{name:'补件回执'}).waitFor();
        expect(await draft.inputValue()).toBe('');
        await button('返回待办清单').click();
        revoked=true;
        await page.locator('[data-todo="71"]').click();
        await page.getByText(/指派已变化/).waitFor();
        expect(await page.getByText(/文具店/).count()).toBe(0);
        expect(await page.getByRole('region',{name:'补件回执'}).count()).toBe(0);
        expect(await page.locator('[data-todo]').count()).toBe(0);
        revoked=false;
        await visit(phone?'process':'supplement');
        await page.locator('[data-todo="71"]').click();
        await draft.fill('转派后应清除');
        await page.route('**'+invalid,route=>route.fulfill({status:403,json:{}}),{times:1});
        await page.route('**/api/v1/me/todos',route=>route.fulfill({json:{items:[],next:null}}),{times:1});
        await button('确认保存补件').click();
        await page.getByText('暂无待办',{exact:true}).waitFor();
        expect(await draft.count()).toBe(0);
        expect(await page.getByText(/文具店/).count()).toBe(0);
        {
          const payload=JSON.stringify({invoice:'A-001',version:2});
          let writes=0,reads=0,downloads=0,requestId='';
          let submission:unknown;
          const route='/api/v1/works/7/items/2/todos/72/supplements';
          await page.route('**/api/v1/**',async intercepted=>{
            const req=intercepted.request(),url=new URL(req.url());
            if(url.pathname===route&&req.method()==='POST'){
              if(req.headers()['if-match']!=='"2"'||req.headers()['x-flowmate-csrf']!=='fixture')
                return intercepted.fulfill({status:403,json:{}});
              writes++;
              submission=req.postDataJSON();
              requestId=req.headers()['idempotency-key']!;
              return intercepted.abort('connectionreset');
            }
            if(requestId&&url.pathname==='/api/v1/works/7/operations/'+requestId&&url.search==='?operation=supplement'){
              reads++;
              return intercepted.fulfill({json:{receipt:{workId:7,itemId:2,todoId:72,operation:'supplement',requestId,
                inputId:302,revision:3,receivedAt:'2026-12-26T12:00:00Z',saved:true,
                execution:{kind:'waiting',authorizationAccepted:false,attempt:null}}}});
            }
            if(url.pathname==='/api/v1/me/results')return intercepted.fulfill({json:{items:[{
              artifactId:51,candidateId:14,format:'json',bytes:payload.length,createdAt:'2026-12-26T12:00:00Z'
            }],next:null}});
            if(url.pathname==='/api/v1/me/results/51/content'&&url.search==='?candidateId=14'){
              if(downloads)return intercepted.fulfill({status:403,json:{}});
              downloads++;
              return intercepted.fulfill({contentType:'application/json',body:payload});
            }
            return intercepted.continue();
          });
          tasks[1]!.state='open';
          await visit(phone?'process':'supplement');
          await page.locator('[data-todo="72"]').click();
          await page.getByLabel('补充说明').fill('B-002 补充税号');
          await page.getByRole('checkbox',{name:'原件 18 · v2'}).check();
          await button('确认保存补件').click();
          await page.getByText('尚未查到保存结果，请按原请求号查询。').waitFor();
          expect(submission).toEqual({text:'B-002 补充税号',materials:[{id:18,version:'v2'}]});
          expect(requestId).toBeTruthy();
          await page.reload();
          await page.locator('[data-todo="72"]').click();
          await page.getByText(requestId,{exact:true}).waitFor();
          expect(await button('确认保存补件').count()).toBe(0);
          await button('查询原回执').click();
          await page.getByText(/已保存补件 302 · 修订 3/).waitFor();
          await button('返回待办清单').click();
          await page.locator('[data-todo="72"]').getByText(/待复核/).waitFor();
          tasks[1]!.state='submitted';
          await button('复核与导出 ↗').click();
          await page.waitForURL('**/result');
          await button('复核与导出 ↗').click();
          const saved=page.waitForEvent('download');
          await button('下载 JSON').click();
          expect((await saved).suggestedFilename()).toBe('invoice-14.json');
          await button('下载 JSON').click();
          await page.getByText('当前版本不可领取或无权访问。').waitFor();
          expect(await button('下载 JSON').count()).toBe(0);
          expect({writes,reads,downloads}).toEqual({writes:1,reads:1,downloads:1});
        }
        expect(errors).toEqual([]);
        await page.close();
      }
      expect(calls.some(x=>x.includes('/documents/18/pages/1?version=v2'))).toBe(true);
      expect(calls.filter(x=>!x.startsWith('GET ')||x.includes('/ledger')||x.includes('/api/v1/works/'))).toEqual([]);
    }finally{await browser.close()}
  }finally{server.stop(true)}
},60000);
