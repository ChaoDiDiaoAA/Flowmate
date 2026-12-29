import { expect, test } from 'bun:test';
import { buildSync } from 'esbuild';
import { chromium } from 'playwright';

test('a late original, confirmation and finance receipt stay bound to their own document and host', async () => {
  const files=buildSync({bundle:true,write:false,outdir:'out',jsx:'automatic',platform:'browser',
    define:{'process.env.NODE_ENV':'"production"'},stdin:{resolveDir:process.cwd(),loader:'tsx',contents:`
      import {useState} from 'react';
      import {createRoot} from 'react-dom/client';
      import {InvoicesPage} from './apps/desktop/renderer/src/invoice-page.tsx';
      import {ApprovalEntry} from './apps/desktop/renderer/src/desktop-navigation/approval-entry.tsx';
      const root=createRoot(document.querySelector('main'));
      const workspace=document.body.appendChild(document.createElement('section'));
      workspace.id='approval-workspace';
      function ApprovalNavigation({revision}) {
        const [active,show]=useState(false);
        return <ApprovalEntry mode="local" connected revision={revision} onOpen={()=>{}}
          approvalPanel={active?workspace:null} openPanel={()=>show(true)} closePanel={()=>show(false)}/>;
      }
      const original={id:1,version:'v1'};
      const claim={claimId:'FM-232',amountMinor:38400,provider:'dingtalk',state:'PENDING',instanceId:'DT-832',
        purpose:'资料费',workId:'41',invoiceId:'71',itemId:'7',stateSeq:2,revision:1,history:[]};
      window.writes=[];
      window.approvalQuery=async request=>{
        if(!request)return window.denied?{status:403}:{status:200,scope:'test'};
        if(request.key){window.writes.push(request);return {status:202,body:{state:'QUEUED',operationId:'lookup'}}}
        if(request.path==='claims/FM-232')return {status:200,body:claim};
        if(request.path==='works/41')return {status:200,body:{work:{workId:41,revision:3},items:[{}]}};
        if(request.path==='invoices/71/trace')return {status:200,body:{claimId:window.other?'FM-231':'FM-232',workId:'41',itemId:'7',stateSeq:2}};
        return {status:200,body:{items:[claim],next:null}};
      };
      const base64=document.createElement('canvas').toDataURL().split(',')[1];
      window.show=(id,version='v1',revision=1,error=false)=>root.render(<>
        <ApprovalNavigation revision={revision}/>
        <InvoicesPage documents={[]} jobs={[]} candidates={[]} taskGoal="" onView={()=>{}}
          workspace={{documentRef:{id,version},jobId:id,candidateRef:{id:7,sequence:2}}}
          document={id===null?null:{documentRef:{id,version},status:'available',displayName:id===1?'A-001':'B-002',pageCount:1,createdAt:'2026-12-01'}}
          original={{documentRef:original,mimeType:'image/png',base64}} materialError={error?'missing':null}
          candidate={{documentRef:original,candidate:{candidateId:7,jobId:1,sequence:2,status:'accepted',fields:{},issues:[],lines:[]}}}/>
      </>);
      window.show(1);
    `}}).outputFiles;
  const browser=await chromium.launch({channel:'chrome'});
  try {
    const page=await browser.newPage();
    page.setDefaultTimeout(4500);
    await page.route('https://invoice.invalid/',route=>route.fulfill({contentType:'text/html',body:'<main></main>'}));
    await page.goto('https://invoice.invalid/');
    for (const file of files) {
      if(file.path.endsWith('.css'))await page.addStyleTag({content:file.text});
      else await page.addScriptTag({content:file.text});
    }
    const button=(name:string)=>page.getByRole('button',{name,exact:true});
    const click=(name:string)=>button(name).click();
    const show=(...values:(string|number|boolean)[])=>page.evaluate(args=>Reflect.get(window,'show')(...args),values);
    const writes=()=>page.evaluate(()=>Reflect.get(window,'writes'));
    await button('打开 OA 审批').waitFor({ timeout: 1800 });
    await page.getByText('原件版本 v1').waitFor();
    await page.getByText('候选 v2 · 原件 v1').waitFor();
    await page.locator('img').waitFor();
    await page.locator('.invoice-product-menu summary').click();
    await click('从列表移除');
    await button('确认移除').waitFor();
    await show(2);
    await page.getByRole('heading',{name:'B-002'}).waitFor();
    expect(await page.locator('img,dialog[open]').count()).toBe(0);
    expect(await page.getByText(/候选 v2/).count()).toBe(0);
    await show(1,'v3');
    await page.getByText('原件版本 v3').waitFor();
    expect(await page.locator('img').count()).toBe(0);
    await show(1,'v1',1,true);
    await button('重试读取原件').waitFor();
    expect(await page.locator('img').count()).toBe(0);
    await click('快捷指令');await click('OA 审批');await click('查看申请 FM-232');
    await click('查看原票');
    await page.getByText('原票 71 · 事项 41 · 票项 7').waitFor();
    await click('返回原单');
    await page.evaluate(()=>Reflect.set(window,'other',true));
    await click('查看原票');await page.getByText(/来源不可用/).waitFor();await click('返回原单');
    await click('查看持续事项');await page.getByText(/持续事项 41 · 版本 3/).waitFor();await click('返回原单');
    await click('核验原单');await page.getByText('FM-232 · v1 · DT-832 · ¥384.00').waitFor();
    await click('取消核验');
    await page.getByText('已取消核验，未提交请求。').waitFor();
    expect(await writes()).toEqual([]);
    await click('查看申请 FM-232');
    for(let i=0;i<2;i++){
      await click('核验原单');await click('确认核验');
      await page.getByText(/原单核验已排队/).waitFor();
    }
    expect(await writes()).toEqual([{scope:'test',path:'claims/FM-232/reconcile',revision:1,key:expect.any(String)}]);
    await click('核验原单');
    await show(2,'v1',2);
    await page.locator('dialog[open]').first().waitFor({state:'detached'});
    expect(await page.locator('body').innerText()).not.toContain('DT-832');
    expect(await writes()).toHaveLength(1);
    await page.evaluate(() => {
      const docs = ['A-001', 'B-002'].map((displayName, i) => ({
        documentRef:{id:i+1,version:'v1'}, displayName, status:'available', createdAt:'2026-12-01', pageCount:1
      }));
      const jobs = docs.map(({documentRef}, i) => ({
        documentRef,jobId:i+1,currentCandidateId:i+1,acceptedCandidateId:i===0?1:null,status:i===0?'completed':'waiting'
      }));
      const field = (normalized:string) => ({normalized, state:'present', sources:[]});
      Reflect.set(window,'flowmate',{
        listDocuments: async()=>({ok:true,data:{items:docs,nextBeforeId:null}}),
        listJobs: async()=>({ok:true,data:{items:jobs,nextBeforeId:null}}),
        queryJobCandidate: async({jobId}:{jobId:number})=>({ok:true,data:{
          documentRef:docs[jobId-1]!.documentRef,candidate:{
            jobId,candidateId:jobId,status:jobId===1?'accepted':'generated',
            fields:{sellerName:field(jobId===1?'文具店':'耗材店'),currency:field('CNY'),invoiceNumber:field(String(jobId)),
              taxAmount:field(jobId===1?'13.00':'26.00'),totalAmount:field(jobId===1?'113.00':'226.00')}
          }
        }})
      });
      Reflect.get(window,'show')(null);
    });
    await page.getByRole('heading',{name:'我的发票'}).waitFor();
    const totals = page.getByRole('region',{name:'本页金额'});
    await totals.getByText('¥339.00',{exact:true}).waitFor();
    await totals.getByText('¥39.00',{exact:true}).waitFor();
    await totals.getByText('¥113.00',{exact:true}).waitFor();
    await page.getByRole('searchbox',{name:'查找发票'}).fill('耗材店');
    await totals.getByText('¥226.00',{exact:true}).waitFor();
    expect(await button('A-001').count()).toBe(0);
    await page.evaluate(()=>Reflect.set(window,'denied',true));
    await click('打开 OA 审批');
    await page.locator('#approval-workspace').getByText('当前工作区未授予财务权限。').waitFor();
    expect(await button('查看申请 FM-232').count()).toBe(0);
    await page.evaluate(()=>Reflect.set(window,'denied',false));
    await click('打开 OA 审批');
    await button('查看申请 FM-232').waitFor();
    expect(await page.locator('dialog[open]').count()).toBe(0);
    expect(await page.locator('#approval-workspace').innerText()).toContain('DT-832');
    await click('查看申请 FM-232');
    await click('核验原单');
    await click('取消核验');
    await page.getByText('已取消核验，未提交请求。').waitFor();
    expect(await button('核验原单').evaluate(el=>el===document.activeElement)).toBe(true);
    await click('返回工作台');
    expect(await writes()).toHaveLength(1);
  } finally { await browser.close(); }
},30000);
