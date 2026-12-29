import {expect, test} from 'bun:test';
import {chromium, type Page} from 'playwright';

test('finance checks the original, resolves one evidence version with two users and stops only new sends', async () => {
  const entry = `
    import {createRoot} from 'react-dom/client';
    import {WebFinance} from './apps/web/src/routes/b/oa/finance.tsx';
    import ActivityDesk from './apps/web/src/routes/b/workspace/activity-desk.tsx';
    import '@flowmate/ui/theme.css';
    const response = await fetch('/api/v1/me');
    const {userId, orgId, roles} = await response.json();
    const scope = JSON.stringify([orgId, userId]);
    const csrf = response.headers.get('X-Flowmate-CSRF');
    const workspaceId = response.headers.get('X-Flowmate-Workspace');
    const connection = userId==='operator'?undefined:{id:'feishu-team', provider:'feishu', revision:4, read:true, send:true, scope:['a','b']};
    createRoot(document.querySelector('main')).render(location.pathname === '/b/runs'
      ? <ActivityDesk scope={scope} personal={false}/>
      : <WebFinance {...{workspaceId,scope,roles,csrf,connection}} openSession={link => document.title = link.sessionId}/>);
  `;
  const bundle = await Bun.build({entrypoints:['./business-reconcile.tsx'],files:{'./business-reconcile.tsx':entry},
    target:'browser',minify:true,define:{'process.env.NODE_ENV':JSON.stringify('production')}});
  expect(bundle.success).toBe(true);
  const js = await bundle.outputs.find(file=>file.path.endsWith('.js'))!.text();
  const css = await bundle.outputs.find(file=>file.path.endsWith('.css'))!.text();
  const base = '/api/v2/workspaces/team/oa/';
  const claims = [
    {claimId:'FM-231',revision:1,stateSeq:3,provider:'feishu',state:'PENDING',instanceId:'FS-831',purpose:'杭州客户拜访',
      amountMinor:128600,invoiceId:'17',workId:'7',sessionId:'S98'},
    {claimId:'FM-235',revision:2,stateSeq:4,provider:'feishu',state:'HOLD',instanceId:'',purpose:'南京项目住宿报销',
      amountMinor:83000,invoiceId:'18',workId:'8'},
  ];
  const votes = new Map<string,string>();
  const operations:string[] = [];
  const attempts:string[] = [];
  const errors:string[] = [];
  let revoked = false;
  let stopped = false;
  let lost = true;
  const server = Bun.serve({hostname:'127.0.0.1',port:0,async fetch(request) {
    const url = new URL(request.url), path = url.pathname;
    const user = request.headers.get('X-Fixture-User');
    const deny = (status=403) => Response.json({code:'forbidden'},{status});
    if (!user || !['a','b','operator','unauthorized'].includes(user)) return deny();
    if (path === '/b/oa' || path === '/b/runs') return new Response(
      '<!doctype html><meta charset="utf-8"><style>'+css+'</style><main class="fm-frame" data-single="true"></main>'+
      '<script type="module" src="/review.js"></script>',{headers:{'Content-Type':'text/html'}});
    if (path === '/review.js') return new Response(js,{headers:{'Content-Type':'text/javascript'}});
    if (path === '/api/v1/me') return Response.json({userId:user,orgId:'org',
      roles:user==='operator'||user==='unauthorized'?['finance','admin']:['finance','applicant']},
      {headers:{'X-Flowmate-CSRF':'test-'+user,'X-Flowmate-Workspace':'team'}});
    if ((path.startsWith(base)||path.endsWith('/trace')) && request.headers.get('X-Flowmate-View')!=='finance') return deny();
    if (request.method==='GET') {
      if (path===base+'capabilities' && url.search==='?provider=feishu' && user==='operator')
        return Response.json({provider:'feishu',read:true,send:!stopped,management:{id:'feishu-team',revision:stopped?5:4,scope:['a','b','operator']},templates:['travel'],checkedAt:'2026-12-28T08:00:00Z'});
      if (path===base+'connections/feishu-team/templates' && url.search==='?provider=feishu' && user==='operator')
        return Response.json({templates:['travel'],binding:'active',fields:[]});
      if (path===base+'claims') {
        const provider=url.searchParams.get('provider');
        return Response.json({items:claims.filter(item=>!provider||item.provider===provider),next:null});
      }
      const claim=claims.find(row=>path===base+'claims/'+row.claimId);
      if (claim) return Response.json({...claim,history:[]});
      if (path===base+'sessions/S98/claim') return revoked?deny():Response.json(claims[0]);
      if (path==='/api/v2/workspaces/team/invoices/17/trace')
        return revoked?deny():Response.json({workId:'7',itemId:'1',claimId:'FM-231',stateSeq:3,allowed:['trace']});
      if (path==='/api/v1/works/7') return Response.json({work:{workId:7,revision:2},
        items:[{itemId:1,document:{id:17,version:'v1'}}]});
      if (path==='/api/v1/documents/17/pages/1'&&url.search==='?version=v1')
        return Response.json({version:'v1',page:1,text:'住宿原件第 1 页',boxes:[]});
      if (path==='/api/v1/documents/17/original'&&url.search==='?version=v1') return new Response('fixture');
      if (path==='/api/v1/activity') return Response.json({items:[
        {eventId:1,runId:9,label:'核对差旅金额',occurredAt:'2026-12-28T08:00:00Z'},
        {eventId:2,runId:10,label:'另一笔申请',occurredAt:'2026-12-28T09:00:00Z'}],next:null});
      if (path==='/api/v1/runs/9/timeline') return Response.json({items:[
        {callId:'18',tool:'invoice_read',state:'done',elapsedMs:12}],next:null,modelMs:null,waitMs:0});
      if (path==='/api/v1/runs/9/delegations') return Response.json({items:[
        {childId:91,parentRunId:9,callId:18,revision:1,description:'核对原件',status:'running',
          stopping:false,occupied:true,generated:false,received:false}],occupied:1,next:null});
      return deny(404);
    }
    const key=request.headers.get('Idempotency-Key'), revision=request.headers.get('If-Match');
    if (!key || request.headers.get('X-Flowmate-CSRF')!=='test-'+user || request.headers.get('Origin')!==url.origin)
      return deny();
    const body=await request.json();
    if (revision!=='"'+body.revision+'"') return deny(422);
    if (path===base+'claims/FM-235/reconcile' && request.method==='POST' && body.revision===2) {
      operations.push('check');
      return Response.json({operationId:'verify-2',state:'QUEUED'},{status:202});
    }
    if (path===base+'exceptions/FM-235/resolve' && request.method==='POST' && body.revision===2) {
      attempts.push(key);
      if (body.evidenceId!=='verify-2') return Response.json({code:'stale_evidence'},{status:409});
      if (votes.has(user) && votes.get(user)!==key) return deny();
      votes.set(user,key);
      if (lost) {lost=false; return deny(503);}
      if (votes.size===2) Object.assign(claims[1],{state:'PENDING',instanceId:'FS-835'});
      return Response.json({state:claims[1]!.state});
    }
    if (path===base+'connections/feishu-team' && request.method==='PATCH') {
      if (user!=='operator'||body.revision!==4||body.send!==false||body.read!==true||
        JSON.stringify(body.scope)!=='["a","b","operator"]') return deny();
      stopped=true;
      operations.push('stop');
      return Response.json({revision:5,read:true,send:false});
    }
    errors.push(request.method+' '+path);
    return deny(404);
  }});
  try {
    const browser=await chromium.launch({channel:'chrome'});
    try {
      const visit=async(user:string, route='/b/oa')=>{
        const page=await browser.newPage({viewport:{width:1440,height:930},extraHTTPHeaders:{'X-Fixture-User':user}});
        page.setDefaultTimeout(6000);
        page.on('pageerror',error=>errors.push(error.message));
        await page.goto(server.url.origin+route);
        return page;
      };
      const button=(page:Page,name:string)=>page.getByRole('button',{name,exact:true});
      const vote=async(page:Page,evidence:string)=>{
        const panel=page.getByRole('dialog',{name:'财务对账'});
        await panel.getByLabel('申请编号').fill('FM-235');
        await button(page,'核对申请').click();
        await panel.getByLabel('匹配证据编号').fill(evidence);
        await button(page,'复核原单匹配').click();
        await button(page,'确认匹配').click();
      };
      const first=await visit('a');
      await button(first,'飞书').click();
      await button(first,'查看申请 FM-231').click();
      await button(first,'查看原票').click();
      await button(first,'票项 1 · 原件 17 · v1').click();
      await first.getByText('住宿原件第 1 页').waitFor();
      await button(first,'返回审批').click();
      await button(first,'对账中心').click();
      await button(first,'核对申请').click();
      await button(first,'打开会话 S98').click();
      await first.getByText(/已核对会话 S98/).waitFor();
      expect(await first.title()).toBe('S98');
      await first.keyboard.press('Escape');
      revoked=true;
      await button(first,'查看原票').click();
      await first.getByText(/无法查看原票/).waitFor();
      expect(await first.getByText('住宿原件第 1 页').count()).toBe(0);
      await button(first,'返回审批').click();
      revoked=false;
      await button(first,'返回台账').click();
      await button(first,'查看申请 FM-235').click();
      const verify = button(first,'核验原单');
      const review = first.getByRole('dialog',{name:'核验原单'});
      const before = [...operations];
      for(const cancel of ['Escape','取消']){
        await verify.focus();
        await verify.press('Enter');
        await review.getByText('FM-235 · v2',{exact:true}).waitFor();
        if(cancel==='Escape')await first.keyboard.press('Escape');
        else await review.getByRole('button',{name:cancel,exact:true}).click();
        await review.waitFor({state:'hidden'});
        expect(await verify.evaluate(el=>el===document.activeElement)).toBe(true);
        expect(operations).toEqual(before);
      }
      await verify.click();
      await button(first,'确认核验').click();
      await first.getByText(/原单核验已排队/).waitFor();
      expect(await first.locator('article strong[data-state]').getAttribute('data-state')).toBe('HOLD');
      expect(await button(first,'停止发送').count()).toBe(0);
      expect(await button(first,'连接管理').count()).toBe(0);
      await button(first,'对账中心').click();
      const start=performance.now();
      await vote(first,'verify-1');
      await first.getByText(/证据版本或申请状态已变化/).waitFor();
      expect(votes.size).toBe(0);
      const rejectedMs=performance.now()-start;
      await vote(first,'verify-2');
      await button(first,'按原请求重试').click();
      await first.getByText(/另一名财务人员/).waitFor();
      expect(attempts[1]).toBe(attempts[2]);
      expect(claims[1]!.state).toBe('HOLD');
      await vote(first,'verify-2');
      await first.getByText(/未获授权或已由本人确认/).waitFor();
      expect(votes.size).toBe(1);
      const second=await visit('b');
      await button(second,'对账中心').click();
      const approvedAt=performance.now();
      await vote(second,'verify-2');
      await second.getByText(/两人核验一致/).waitFor();
      expect([...votes.keys()]).toEqual(['a','b']);
      console.log('Finance checks',JSON.stringify({staleMs:Math.round(rejectedMs),secondVoteMs:Math.round(performance.now()-approvedAt),effective:votes.size}));
      await button(second,'核对申请').click();
      await second.getByText(/当前状态 · 审批中.*FS-835/).waitFor();
      await second.keyboard.press('Escape');
      await button(second,'刷新').click();
      await second.locator('[data-claim="FM-235"] [data-state="PENDING"]').waitFor();
      await button(second,'查看申请 FM-235').click();
      await second.locator('article strong[data-state="PENDING"]').waitFor();
      const rejected=await visit('unauthorized');
      await button(rejected,'查看申请 FM-235').click();
      await button(rejected,'停止发送').click();
      await button(rejected,'确认停写').click();
      await rejected.getByText('无权查看当前审批台账。').waitFor();
      expect(stopped).toBe(false);
      const admin=await visit('operator');
      await button(admin,'连接管理').click();
      await button(admin,'检查飞书连接').click();
      await admin.getByText(/允许读取 · 允许发送 · 可用模板 travel/).waitFor();
      await button(admin,'关闭').click();
      await button(admin,'查看申请 FM-235').click();
      await button(admin,'停止发送').click();
      await button(admin,'返回').click();
      expect(stopped).toBe(false);
      await button(admin,'停止发送').click();
      await button(admin,'确认停写').click();
      await admin.getByText(/已停写/).waitFor();
      expect(stopped).toBe(true);
      await button(admin,'连接管理').click();
      await button(admin,'检查飞书连接').click();
      await admin.getByText(/允许读取 · 禁止发送 · 可用模板 travel/).waitFor();
      await button(admin,'关闭').click();
      await button(admin,'查看申请 FM-235').click();
      expect(await button(admin,'停止发送').count()).toBe(0);
      await button(admin,'核验原单').click();
      await button(admin,'确认核验').click();
      await admin.getByText(/原单核验已排队/).waitFor();
      const runs=await visit('a','/b/runs');
      await runs.getByRole('button',{name:/核对差旅金额/}).click();
      await runs.getByText(/invoice_read/).waitFor();
      expect(await runs.getByText('另一笔申请').count()).toBe(0);
      await button(runs,'查看子任务').click();
      await runs.getByText(/核对原件 · 调用 18/).click();
      expect(await button(runs,'停止分工').count()).toBe(0);
      expect(operations).toEqual(['check','stop','check']);
      expect(errors).toEqual([]);
    } finally {await browser.close();}
  } finally {server.stop(true);}
},60000);
