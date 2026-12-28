import { expect, test } from 'bun:test';
import { chromium } from 'playwright';
import { createLedgerRoute } from '../../apps/web-api/src/ledger/handler.ts';

test('finance home opens the selected version and confirms one registered group with the displayed profile', async () => {
  const entry = `
    import { useEffect, useState } from 'react';
    import { createRoot } from 'react-dom/client';
    import { EntryMenu } from './apps/web/src/navigation/entry-icon.tsx';
    import { locationEntry, menus, resolveEntry } from './apps/web/src/navigation/entries.ts';
    import FinanceDesk from './apps/web/src/routes/b/ledger/finance-desk.tsx';
    import '@flowmate/ui/theme.css';

    const response = await fetch('/api/v1/me');
    const { orgId, userId, roles } = await response.json();
    const csrf = response.headers.get('X-Flowmate-CSRF');
    const scope = JSON.stringify([orgId, userId]);
    const entries = menus.b.filter(item => ['home','library','invoices','work','team'].includes(item.key));
    const currentView = () => resolveEntry('b', roles, locationEntry(location.pathname)?.route).view;
    function Fixture() {
      const [view, setView] = useState(currentView);
      const [batchId, setBatchId] = useState();
      const [creatingBatch, setCreatingBatch] = useState(false);
      const [selectedJob, selectJob] = useState(null);
      useEffect(() => {
        const back = () => { setCreatingBatch(false); setView(currentView()); };
        window.addEventListener('popstate', back);
        return () => window.removeEventListener('popstate', back);
      }, []);
      function navigate(key) {
        history.pushState(null, '', '/b/' + key);
        setCreatingBatch(false);
        setView(currentView());
      }
      if (!view || !csrf) throw Error('Missing finance session');
      return <>
        <EntryMenu items={entries} selected={view} onNavigate={navigate} />
        <FinanceDesk key={view} {...{scope, csrf, view, navigate, batchId, setBatchId, creatingBatch,
          setCreatingBatch, selectedJob, selectJob}} canReview={roles.includes('reviewer')} />
      </>;
    }
    createRoot(document.querySelector('main')).render(<Fixture />);
  `;
  const bundle = await Bun.build({entrypoints:['./business-ledger.tsx'], files:{'./business-ledger.tsx':entry},
    target:'browser', minify:true, define:{'process.env.NODE_ENV':JSON.stringify('production')}});
  const js = await bundle.outputs.find(output => output.path.endsWith('.js'))!.text();
  const css = await bundle.outputs.find(output => output.path.endsWith('.css'))!.text();
  const documents=[{id:17,version:'v1'},{id:18,version:'v2'}];
  const writes:unknown[]=[];
  const paths:string[]=[];
  const uploads:string[]=[];
  const transfers:unknown[]=[];
  let receipt='';
  let reviewing=false;
  const decisions:unknown[]=[];
  const ledger = createLedgerRoute(async () => [
    {jobId:11,workId:7,documentId:17,version:'v1',name:'任务 11',currency:'CNY',invoice:'113.00',tax:'13.00',
      candidate:{id:12,amount:'113.00',accepted:true},canDeliver:true,
      item:{workId:7,itemId:1,revision:4,decisionRef:'original-acceptance'}},
    {jobId:12,workId:7,documentId:18,version:'v2',name:'任务 12',currency:'CNY',invoice:'226.00',tax:'26.00',
      candidate:null,canDeliver:false},
  ]);
  const server=Bun.serve({hostname:'127.0.0.1',port:0,async fetch(request){
    const url=new URL(request.url),path=url.pathname;
    if(path.startsWith('/b/'))return new Response('<!doctype html><meta charset="utf-8"><style>'+css+
      '</style><main class="fm-frame" data-single="true"></main><script type="module" src="/ledger.js"></script>',{headers:{'Content-Type':'text/html'}});
    if(path==='/ledger.js')return new Response(js,{headers:{'Content-Type':'text/javascript'}});
    if(!path.startsWith('/api/'))return new Response(null,{status:404});
    paths.push(path+url.search);
    if(path==='/api/v1/works/7/access'&&request.method==='GET')return Response.json({
      workId:7,revision:receipt?4:3,targets:[{itemId:2,todoId:71}]});
    if(receipt&&path==='/api/v1/works/7/access/operations/'+receipt&&request.method==='GET')
      return Response.json({requestId:receipt,workId:7,revision:4});
    if(path==='/api/v1/works/7/items/2/todos/71'&&request.method==='PATCH'){
      if(request.headers.get('If-Match')!=='"3"'||request.headers.get('X-Flowmate-CSRF')!=='fixture'||!request.headers.get('Idempotency-Key'))
        return new Response(null,{status:403});
      const transfer=await request.json();
      if(transfer.assigneeId!=='staff')return new Response(null,{status:403});
      transfers.push(transfer);
      receipt=request.headers.get('Idempotency-Key')??'';
      return new Response(null,{status:503});
    }
    if(path==='/api/v1/works/7/closure')return Response.json({closed:false,unresolved:1,pendingWrites:0});
    if(path==='/api/v1/works/7/items/1/disposition'&&request.method==='POST'){
      if(!reviewing||request.headers.get('If-Match')!=='"4"'||!request.headers.get('Idempotency-Key')||
        request.headers.get('X-Flowmate-CSRF')!=='fixture')
        return new Response(null,{status:403});
      if(decisions.length)return new Response(null,{status:412});
      decisions.push(await request.json());
      return Response.json({workId:7,itemId:1,revision:5,disposition:'accepted'});
    }
    if(path==='/api/v1/documents'&&request.method==='POST'){
      const file=(await request.formData()).get('file');
      if(!(file instanceof File)||request.headers.get('X-Flowmate-CSRF')!=='fixture'||!request.headers.get('Idempotency-Key'))
        return new Response(null,{status:403});
      uploads.push(file.name);
      return Response.json({document:{id:19,version:'v1'},state:'pending'},{status:202});
    }
    if(path==='/api/v1/me/results')return Response.json({items:[],next:null});
    if(request.method!=='GET'){
      if(path!=='/api/v1/works'||request.method!=='POST'||request.headers.get('X-Flowmate-CSRF')!=='fixture'||
        !request.headers.get('Idempotency-Key'))return new Response(null,{status:403});
      writes.push(await request.json());
      return Response.json({workId:7,revision:1,execution:{kind:'waiting',authorizationAccepted:false,attempt:null}},{status:201});
    }
    const actor={userId:'finance',orgId:'fixture',roles:reviewing?['finance','reviewer']:['finance']};
    if(path==='/api/v1/me')return Response.json({...actor,expiresAt:new Date(Date.now()+120000).toISOString()},
      {headers:{'X-Flowmate-CSRF':'fixture'}});
    if(path==='/api/v1/ledger')return ledger(request,actor);
    if(path==='/api/v1/jobs/11/history')return Response.json({items:[
      {jobId:11,candidateId:12,sequence:1,state:'accepted',total:'113.00',currency:'CNY'}],next:null});
    const work={workId:7,revision:3,closed:false,attemptId:null};
    if(path==='/api/v1/works/7')return Response.json({work,items:[{itemId:2,document:documents[1],state:'waiting'}]});
    if(path==='/api/v1/works')return Response.json({items:[work],next:null});
    if(path==='/api/v1/works/profile'&&url.search==='?personalAgentId=3')return Response.json({
      personalAgentId:3,location:'自托管工作区',revision:8,model:'fixture',thinking:'off',skills:[],budget:12,childLimit:2});
    if(path==='/api/v1/documents')return Response.json({items:documents.map((document,i)=>({
      document,name:i?'B-002':'A-001',state:'ready'})),next:null});
    if(url.search==='?version=v2'&&path==='/api/v1/documents/18/pages/1')
      return Response.json({version:'v2',page:1,pageCount:1,text:'B-002 第二版原文',boxes:[]});
    if(url.search==='?version=v2'&&path==='/api/v1/documents/18/original')
      return new Response('B-002 第二版原文',{headers:{'Content-Type':'text/plain'}});
    return new Response(null,{status:404});
  }});
  try{
    const browser=await chromium.launch({channel:'chrome'});
    try{
      const page=await browser.newPage({viewport:{width:1440,height:930}});
      page.setDefaultTimeout(6000);
      const errors:string[]=[];
      page.on('pageerror',error=>errors.push(error.message));
      const button=(name:string)=>page.getByRole('button',{name,exact:true});
      await page.goto(server.url.origin+'/b/home');
      const funds=page.getByRole('region',{name:'团队金额'});
      await funds.getByText('¥339.00',{exact:true}).waitFor();
      await funds.locator('p').getByText('¥113.00',{exact:true}).waitFor();
      await button('已接受 1').click();
      expect(await page.locator('.qbill').count()).toBe(1);
      await page.locator('.qbill').filter({hasText:'任务 11'}).click();
      await page.getByText('已选任务 11').waitFor();
      await page.getByText('票面 ¥113.00',{exact:false}).waitFor();
      await page.getByRole('region',{name:'复核历史'}).waitFor();
      expect(paths.filter(p=>p.startsWith('/api/v1/jobs/'))).toEqual(['/api/v1/jobs/11/history?limit=100']);
      expect(await button('确认最终处置').count()).toBe(0);
      await page.goBack();
      await page.locator('.launch199').getByRole('button',{name:'资料库'}).click();
      const material=page.getByRole('listitem').filter({hasText:'B-002'});
      await material.getByText('原件 18 · v2').waitFor();
      await material.getByText('已解析').waitFor();
      await material.getByRole('button',{name:'查看原件'}).click();
      await page.getByRole('region',{name:'原件证据'}).getByText('B-002 第二版原文').waitFor();
      await button('返回列表').click();
      await material.getByText('原件 18 · v2').waitFor();
      await button('工作台').click();
      await button('创建事项 ↗').click();
      await page.getByLabel('自托管助手编号').fill('3');
      await button('读取助手配置').click();
      await page.getByLabel('事项目标').fill('核对两张原票');
      await button('全选').click();
      await button('全选').click();
      await button('确认创建事项').click();
      const review=page.getByRole('dialog',{name:'新建票据事项'});
      await review.getByText('2 张 · 不重复').waitFor();
      await review.getByText('12 次').waitFor();
      await review.getByText('返回修改').click();
      expect(writes).toEqual([]);
      await button('确认创建事项').click();
      await review.getByRole('button',{name:'确认创建',exact:true}).click();
      await page.getByText('事项 W7 已登记。执行需要另行授权。').waitFor();
      expect(writes).toEqual([{personalAgentId:3,expectedAgentRevision:8,goal:'核对两张原票',documents}]);
      await button('返回事项列表').click();
      await page.getByRole('button',{name:/事项 W7/}).click();
      await button('查看批次台账 ↗').click();
      await button('已接受 1').click();
      expect(await button('任务 12').count()).toBe(0);
      expect(await button('任务 11').count()).toBe(1);
      expect(paths.filter(path=>path.includes('workId=7'))).toHaveLength(1);
      await button('任务 11').click();
      await page.getByRole('dialog',{name:'票项版本'}).waitFor();
      await page.keyboard.press('Escape');
      await page.getByRole('dialog',{name:'票项版本'}).waitFor({state:'hidden'});
      expect(await button('任务 12').count()).toBe(0);
      expect(await button('任务 11').evaluate(node=>node===document.activeElement)).toBe(true);
      await button('批量上传').click();
      const choose=page.getByRole('dialog',{name:'选择原始票据'});
      const input=choose.locator('input[type=file]');
      await input.setInputFiles({name:'bad.pdf',mimeType:'application/pdf',buffer:Buffer.alloc(0)});
      await choose.getByRole('alert').waitFor();
      expect(await button('登记原件').isDisabled()).toBe(true);
      const pdf={name:'sample.pdf',mimeType:'application/pdf',buffer:Buffer.from('%PDF-1.4')};
      await input.setInputFiles(pdf);
      await choose.getByRole('button',{name:'取消'}).click();
      expect(uploads).toEqual([]);
      await button('批量上传').click();
      expect(await button('登记原件').isDisabled()).toBe(true);
      await input.setInputFiles(pdf);
      await button('登记原件').click();
      await page.getByText('已登记原件，可在资料库查看解析结果。').waitFor();
      expect(uploads).toEqual(['sample.pdf']);
      await button('复核与导出 ↗').click();
      await page.getByText('本页没有可领取的交付件。').waitFor();
      await page.keyboard.press('Escape');
      await button('工作台').click();
      await button('批次 07 ↗').waitFor();
      await funds.getByText('¥339.00',{exact:true}).waitFor();
      await funds.locator('p').getByText('¥113.00',{exact:true}).waitFor();
      await button('返回全部批次').click();
      await button('批量事项 ↗').waitFor();
      await funds.getByText('¥339.00',{exact:true}).waitFor();
      expect(paths.filter(path=>path.startsWith('/api/v1/ledger?')).slice(-2)).toEqual([
        '/api/v1/ledger?currency=CNY&limit=20&workId=7','/api/v1/ledger?currency=CNY&limit=20',
      ]);
      await page.goto(server.url.origin+'/b/team');
      await page.getByLabel('事项编号').fill('7');
      await button('查看权限与待办').click();
      await page.getByLabel('办理操作').selectOption('2/71');
      await page.getByLabel('办理人成员编号').fill('outside');
      await button('确认转派').click();
      await page.getByText('无法变更，请核对办理资格。').waitFor();
      expect(transfers).toEqual([]);
      await page.getByLabel('办理操作').selectOption('2/71');
      await page.getByLabel('办理人成员编号').fill('staff');
      await button('确认转派').click();
      await button('查询原回执').waitFor();
      expect(await page.getByLabel('办理操作').isDisabled()).toBe(true);
      await button('查询原回执').click();
      await page.getByText('变更已保存。').waitFor();
      await page.getByText('事项 W7 · 版本 4').waitFor();
      expect(transfers).toEqual([{assigneeId:'staff'}]);
      reviewing=true;
      await page.goto(server.url.origin+'/b/invoices');
      await button('任务 11').click();
      await button('确认最终处置').click();
      await page.getByText('本票最终处置已保存。').waitFor();
      // The ledger still shows revision 4 after the first decision.
      await button('任务 11').click();
      await button('确认最终处置').click();
      await page.getByText('修订已变化，请核对最新状态后再处置。').waitFor();
      expect(decisions).toEqual([{decision:{kind:'accepted',decisionRef:'original-acceptance'}}]);
      expect(errors).toEqual([]);
    }finally{await browser.close()}
  }finally{server.stop(true)}
},60000);
