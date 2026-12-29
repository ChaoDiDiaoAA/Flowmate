import {test,expect} from 'bun:test';
import {buildSync} from 'esbuild';
import {chromium} from 'playwright';
import {mkdtempSync} from '../support/resources.ts';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {currentClaim} from '../../packages/ui/src/oa-finance/claim-state.ts';

test('outbox progress can precede the first decision, but cannot authorize a decision',()=>{
  const queued={claimId:'outbox',revision:1,stateSeq:0,state:'QUEUED'} as const;
  const sending={...queued,state:'SENDING'} as const;
  expect(currentClaim(sending,queued)).toBe(true);
  expect(currentClaim({...queued,state:'PENDING'},queued)).toBe(true);
  expect(currentClaim({...queued,state:'UNKNOWN'},sending)).toBe(true);
  expect(currentClaim(queued,sending)).toBe(false);
  expect(currentClaim({...queued,state:'APPROVED'},sending)).toBe(false);
  expect(currentClaim({...sending,revision:2},queued)).toBe(false);
});

test('the ledger keeps focus and original identity and hides revoked or stale platform results',async()=>{
  const output=mkdtempSync(join(tmpdir(),'oa-ledger-'));
  const files=buildSync({bundle:true,write:false,outdir:output,jsx:'automatic',platform:'browser',
    define:{'process.env.NODE_ENV':'"production"'},stdin:{resolveDir:process.cwd(),loader:'tsx',contents:`
      import {createRoot} from 'react-dom/client';
      import {WebFinance} from './apps/web/src/routes/b/oa/finance.tsx';
      const root=createRoot(document.querySelector('main'));
      window.show=(roles)=>root.render(<WebFinance workspaceId="ws" scope="me" csrf="fixture" roles={roles}
        openSource={(kind,id)=>window.opened=[kind,id]} connection={{id:'c',provider:'dingtalk',revision:2,scope:['finance'],read:true}}/>);
      window.show(['admin','finance']);
    `}}).outputFiles;
  const browser=await chromium.launch({channel:'chrome'});
  let revoked=false,reads=0,stops=0,unavailable=false;
  const rows=Array.from({length:1000},(_,i)=>({claimId:'C-'+i,workId:'W-'+i,sessionId:'S-'+i,invoiceId:'FP-'+i,
    provider:i%2?'dingtalk':'feishu',purpose:'差旅住宿费 '+i,revision:2,stateSeq:5,state:i%3?'PENDING':'HOLD',
    instanceId:'R-'+i,amountMinor:128000,checkedAt:'2026-12-23T07:15:00Z'}));
  try{
    const page=await browser.newPage({viewport:{width:1440,height:930},colorScheme:'dark'});
    page.setDefaultTimeout(6000);
    await page.route('**/*',async route=>{
      const req=route.request(),url=new URL(req.url());
      if(url.pathname==='/')return route.fulfill({contentType:'text/html',body:'<main></main>'});
      if(revoked)return route.fulfill({status:403,json:{}});
      if(unavailable)return route.fulfill({status:503,json:{}});
      if(req.method()==='PATCH'){
        expect(req.postDataJSON().send).toBe(false);stops++;
        return route.fulfill({json:{read:true,send:false,revision:3}});
      }
      if(req.method()==='POST'){
        expect(url.pathname.endsWith('/reconcile')).toBe(true);reads++;
        await new Promise(done=>setTimeout(done,80));
        return route.fulfill({status:202,json:{operationId:'check',state:'QUEUED'}});
      }
      if(url.pathname.endsWith('/claims')){
        const provider=url.searchParams.get('provider');
        if(provider==='feishu')await new Promise(done=>setTimeout(done,180));
        return route.fulfill({json:{items:rows.filter(row=>!provider||row.provider===provider),next:null}});
      }
      const row=rows.find(item=>url.pathname.endsWith('/'+item.claimId));
      return route.fulfill({json:{...row,history:[{seq:5,revision:2,action:'PENDING',source:'verified',opinion:'受限意见 <script>text</script>'}]}});
    });
    await page.goto('https://ledger.invalid/');
    for(const file of files){
      if(file.path.endsWith('.css'))await page.addStyleTag({content:file.text});else await page.addScriptTag({content:file.text});
    }
    const button=(name:string)=>page.getByRole('button',{name,exact:true});
    await button('查看申请 C-0').waitFor();
    expect(await page.locator('[data-claim]').count()).toBe(40);
    await button('飞书').click();await button('钉钉').click();
    await button('查看申请 C-1').waitFor();
    await page.waitForTimeout(250);
    expect(await button('查看申请 C-0').count()).toBe(0);
    await button('查看申请 C-1').click();
    await page.getByText('流转记录',{exact:false}).click();
    await page.getByText(/受限意见/).waitFor();
    await button('查看原票').click();
    expect(await page.evaluate(()=>Reflect.get(window,'opened'))).toEqual(['invoice','FP-1']);
    await button('查看持续事项').click();
    expect(await page.evaluate(()=>Reflect.get(window,'opened'))).toEqual(['work','W-1']);
    await button('核验原单').evaluate((button:HTMLButtonElement)=>{button.click();button.click();});
    const confirmation=page.getByRole('dialog',{name:'核验原单'});
    await confirmation.getByText('C-1 · v2',{exact:true}).waitFor();
    await confirmation.getByText('R-1',{exact:true}).waitFor();
    expect(reads).toBe(0);
    await button('确认核验').evaluate((button:HTMLButtonElement)=>{button.click();button.click();});
    await page.getByText(/已排队/).waitFor();
    expect(reads).toBe(1);
    await button('停止发送').click();await button('确认停写').click();
    await page.getByText(/已停写/).waitFor();
    expect(stops).toBe(1);
    await button('返回台账').click();
    expect(await button('查看申请 C-1').evaluate(node=>node===document.activeElement)).toBe(true);
    await page.evaluate(()=>Reflect.get(window,'show')(['applicant']));
    await button('查看申请 C-0').click();
    await button('返回台账').waitFor();
    expect(await button('核验原单').count()).toBe(0);
    expect(await button('停止发送').count()).toBe(0);
    expect(await page.getByText(/受限意见/).count()).toBe(0);
    expect(await page.getByRole('button',{name:/通过审批|模拟决定|驳回申请/}).count()).toBe(0);
    unavailable=true;await button('刷新').click();await page.getByText(/数据可能已过期/).waitFor();
    unavailable=false;revoked=true;await button('刷新').click();await page.getByText(/无权查看/).waitFor();
    expect(await page.getByText(/差旅住宿费/).count()).toBe(0);
  }finally{await browser.close();}
},45000);

test('the shared ledger only advances through confirmed snapshots and releases its subscription',async()=>{
  const files=buildSync({bundle:true,write:false,outdir:'out',jsx:'automatic',platform:'browser',
    define:{'process.env.NODE_ENV':'"development"'},stdin:{resolveDir:process.cwd(),loader:'tsx',contents:`
      import {Profiler} from 'react';
      import {createRoot} from 'react-dom/client';
      import {ApprovalLedger, ClaimEditor, InvoiceReview, BoundComposer, PanelFrame} from '@flowmate/ui';
      if(![ApprovalLedger,ClaimEditor,InvoiceReview,BoundComposer,PanelFrame].every(Boolean))throw Error('Missing shared control');
      const root=createRoot(document.querySelector('main'));
      window.samples=[];window.active=0;window.writes=0;
      let row={claimId:'FM-240',revision:1,stateSeq:1,state:'DRAFT',invoiceId:'B-002',workId:'W1',
        sessionId:'S102',amountMinor:21800,provider:'feishu',purpose:'办公用品'.repeat(80)};
      function subscribe(callback){window.receive=callback;window.active++;return ()=>{window.active--}}
      window.advance=(state,seq,proof=true)=>{
        row={...row,state,stateSeq:seq,instanceId:proof?'FS-240':null,checkedAt:proof?'2026-12-28T00:00:00Z':null};
        window.receive({claimId:row.claimId,stateSeq:seq});
      };
      async function request(path,options){
        if(options?.method)window.writes++;
        return Response.json({...row,history:[{seq:row.stateSeq,action:row.state,revision:1,source:'verified'}]});
      }
      window.hide=()=>root.unmount();
      root.render(<Profiler id="ledger" onRender={(id,phase,time)=>window.samples.push(time)}>
        <ApprovalLedger scope="finance" roles={['finance']} request={request} subscribe={subscribe}
          initialClaimId="FM-240" openSource={()=>{}}/>
      </Profiler>);
    `}}).outputFiles;
  const browser=await chromium.launch({channel:'chrome'});
  try{
    const page=await browser.newPage({viewport:{width:390,height:844}});
    page.setDefaultTimeout(4000);
    await page.setContent('<main></main>');
    for(const file of files){
      if(file.path.endsWith('.css'))await page.addStyleTag({content:file.text});
      else await page.addScriptTag({content:file.text});
    }
    const badge=page.locator('article strong[data-state]');
    await badge.waitFor();
    const advance=(state:string,seq:number,proof=true)=>page.evaluate(
      args=>Reflect.get(window,'advance')(...args),[state,seq,proof]);
    const states=['DRAFT','QUEUED','SENDING','PENDING','UNKNOWN','HOLD','REJECTED','CANCELED','APPROVED'];
    for(const [index,state] of states.entries()){
      await advance(state,index+2);
      await page.getByText(new RegExp('序号 '+(index+2)+'$')).waitFor();
      expect(await badge.getAttribute('data-state')).toBe(state);
      expect(await page.evaluate(()=>Reflect.get(window,'active'))).toBe(1);
    }
    await advance('REJECTED',7);
    expect(await badge.innerText()).toBe('已通过');
    await advance('APPROVED',11,false);
    await page.getByText(/序号 11$/).waitFor();
    expect(await badge.innerText()).toBe('待核验');
    await page.locator('summary').click();
    expect(await page.locator('article').innerText()).not.toContain('已通过');
    await advance('APPROVED',14);
    await page.getByText(/数据可能已过期/).waitFor();
    expect(await badge.innerText()).toBe('待核验');
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(390);
    await page.evaluate(()=>Reflect.get(window,'hide')());
    expect(await page.evaluate(()=>[Reflect.get(window,'active'),Reflect.get(window,'writes')])).toEqual([0,0]);
  }finally{await browser.close();}
},30000);
