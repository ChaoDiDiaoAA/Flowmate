import {test,expect} from 'bun:test';
import {buildSync} from 'esbuild';
import {chromium,type Page} from 'playwright';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {mkdtempSync} from '../support/resources.ts';

test('mobile revision, desktop history and recovery use one claim and one submission',async()=>{
  const output=mkdtempSync(join(tmpdir(),'oa-applicant-'));
  const bundle=buildSync({bundle:true,write:false,outdir:output,jsx:'automatic',platform:'browser',
    define:{'process.env.NODE_ENV':'"production"'},stdin:{resolveDir:process.cwd(),loader:'tsx',contents:`
      import {createRoot} from 'react-dom/client';
      import {ApplicantClaim} from './apps/web/src/routes/c/oa/claim.tsx';
      import {MobileClaim} from './apps/web/src/routes/mobile/oa/claim.tsx';
      const root=createRoot(document.querySelector('main'));
      window.subscriptions=0;
      function subscribe(callback){window.notify=callback;window.subscriptions++;return ()=>{window.subscriptions--};}
      window.show=(mobile,id='S1')=>{
        const Claim=mobile?MobileClaim:ApplicantClaim;
        root.render(<Claim scope="me" csrf="fixture" workspaceId="ws" sessionId={id}
          subscribe={subscribe} openOriginal={value=>window.original=value}/>);
      };`}}).outputFiles;
  const browser=await chromium.launch({channel:'chrome'});
  let revoked=false,revision=1,phase='REJECTED',confirms=0,lookups=0,previews=0,requestKey='',edits=0;
  let lifetime=30000;
  const errors:string[]=[];
  let verified=false;
  const row=()=>({claimId:'claim',state:phase,stateSeq:revision,revision,invoiceId:'FP-71',sessionId:'S1',workId:'W41',
    ...(verified?{instanceId:'DT-NEW',checkedAt:'2026-12-27T10:00:00Z'}:{}),
    provider:'dingtalk',amountMinor:368000,purpose:'住宿费',history:[{revision:1,seq:1,instanceId:'DT-OLD',action:'REJECTED'}]});
  async function launch(mobile:boolean){
    const page=await browser.newPage({viewport:{width:mobile?390:1440,height:mobile?844:930},hasTouch:mobile,
      isMobile:mobile,colorScheme:mobile?'dark':'light'});
    page.setDefaultTimeout(6000);
    page.on('pageerror',e=>errors.push(e.message));
    await page.route('**/*',async route=>{
      const req=route.request(),url=new URL(req.url());
      const path=url.pathname;
      if(path==='/')return route.fulfill({contentType:'text/html',body:'<meta name="viewport" content="width=device-width"><main></main>'});
      if(revoked)return route.fulfill({status:403,json:{}});
      if(path.endsWith('/slow/claim')){
        await new Promise(done=>setTimeout(done,300));
        return route.fulfill({json:{...row(),claimId:'wrong'}});
      }
      if(path.endsWith('/S1/claim')||path.endsWith('/claims/claim'))return route.fulfill({json:row()});
      if(path.endsWith('/revise')){
        edits++;revision++;phase='DRAFT';
        return route.fulfill({status:201,json:row()});
      }
      if(path.endsWith('/preview')){
        previews++;
        return route.fulfill({json:{confirmation:'ticket-'+previews,expiresAt:new Date(Date.now()+lifetime).toISOString(),amountMinor:368000}});
      }
      if(path.endsWith('/confirm')){
        if(previews===1)return route.fulfill({status:412,json:{code:'confirmation_expired'}});
        confirms++;requestKey=req.headers()['idempotency-key'];phase='QUEUED';
        await new Promise(done=>setTimeout(done,150));
        return route.abort();
      }
      if(path.endsWith('/by-key')){
        if(++lookups===1)return route.abort();
        expect(url.searchParams.get('key')).toBe(requestKey);
        return route.fulfill({json:{operationId:'operation',state:'QUEUED'}});
      }
      return route.fulfill({status:404,json:{}});
    });
    await page.goto('https://applicant.invalid/');
    await render(page,mobile);
    return page;
  }
  async function render(page:Page,mobile:boolean){
    for(const file of bundle){
      if(file.path.endsWith('.css'))await page.addStyleTag({content:file.text});else await page.addScriptTag({content:file.text});
    }
    await page.evaluate(flag=>Reflect.get(window,'show')(flag),mobile);
    return page;
  }
  const button=(page:Page,name:string)=>page.getByRole('button',{name,exact:true});
  try{
    const phone=await launch(true);
    const started=performance.now();
    await phone.getByText('FP-71',{exact:true}).waitFor();
    console.log('Source ready ms',Math.round(performance.now()-started));
    await button(phone,'查看原件').tap();
    expect(await phone.evaluate(()=>Reflect.get(window,'original'))).toBe('FP-71');
    const times=[];
    for(let i=0;i<10;i++){
      const start=performance.now();
      await button(phone,'核对申请').tap();
      await button(phone,'返回来源').tap();
      times.push(Math.round(performance.now()-start));
    }
    console.log('Ten round trips ms',JSON.stringify(times));
    expect(await phone.evaluate(()=>document.documentElement.scrollWidth<=390)).toBe(true);
    expect(await phone.evaluate(()=>Reflect.get(window,'subscriptions'))).toBe(1);
    await button(phone,'核对申请').tap();
    await phone.getByLabel('补充说明').fill('补充住宿明细');
    await button(phone,'保存补件').tap();
    await button(phone,'核实预览').waitFor();
    const pc=await launch(false);
    await pc.getByText('修订 2',{exact:true}).waitFor();
    await pc.getByText('流转记录',{exact:false}).click();
    await pc.getByText(/DT-OLD/).waitFor();
    expect(edits).toBe(1);
    expect(await phone.evaluate(()=>window.scrollY)).toBe(0);
    await button(phone,'核实预览').tap();
    if(process.env.FM_CAPTURE_OA==='1'){
      await phone.emulateMedia({colorScheme:'dark'});
      await phone.screenshot({path:'test-results/fm073/mobile.png',fullPage:true});
      await pc.screenshot({path:'test-results/fm073/desktop.png',fullPage:true});
    }
    await button(phone,'确认送审').tap();
    await phone.getByText(/确认已过期/).waitFor();
    await phone.getByText('补充住宿明细',{exact:true}).waitFor();
    await button(phone,'核实预览').tap();
    await button(phone,'确认送审').evaluate((el:HTMLButtonElement)=>{el.click();el.click();});
    await button(phone,'核对原操作').waitFor();
    await phone.reload();
    await render(phone,true);
    await button(phone,'核对原操作').tap();
    await phone.getByText('已在本地排队',{exact:true}).waitFor();
    await phone.getByText('原操作号 operation').waitFor();
    expect([confirms,lookups]).toEqual([1,2]);
    await pc.evaluate(()=>Reflect.get(window,'show')(false,'slow'));
    await pc.waitForTimeout(50);
    await pc.evaluate(()=>Reflect.get(window,'show')(false));
    await pc.waitForTimeout(450);
    expect(await pc.locator('body').innerText()).not.toContain('wrong');
    phase='DRAFT';revision++;
    const notify=(stateSeq:number)=>pc.evaluate(seq=>Reflect.get(window,'notify')({claimId:'claim',stateSeq:seq}),stateSeq);
    await notify(revision);
    await button(pc,'核实预览').waitFor();
    lifetime=500;
    await pc.emulateMedia({colorScheme:'dark'});
    await button(pc,'核实预览').click();
    const expiry=pc.getByRole('dialog',{name:'确认已过期'});
    await expiry.waitFor();
    expect(await expiry.locator('dl').evaluate(el=>getComputedStyle(el).backgroundColor)).toBe('rgb(32, 36, 45)');
    await pc.emulateMedia({colorScheme:'light'});
    expect(await expiry.locator('dl').evaluate(el=>getComputedStyle(el).backgroundColor)).toBe('rgb(238, 241, 246)');
    expect(await button(pc,'确认送审').count()).toBe(0);
    await button(pc,'稍后办理').click();
    lifetime=30000;
    await button(pc,'核实预览').click();
    await button(pc,'确认送审').waitFor();
    await notify(revision-1);
    expect(await button(pc,'确认送审').isEnabled()).toBe(true);
    await notify(revision+2);
    await pc.getByText(/无法核验最新进度/).waitFor();
    expect(await button(pc,'确认送审').count()).toBe(0);
    expect(await button(pc,'核实预览').isDisabled()).toBe(true);
    expect(confirms).toBe(1);
    await pc.evaluate(()=>Reflect.get(window,'show')(false,'slow'));
    await pc.getByText('我的审批').waitFor();
    await pc.evaluate(()=>Reflect.get(window,'show')(false));
    await pc.getByText('修订 '+revision,{exact:true}).waitFor();
    const states={DRAFT:'草稿',QUEUED:'已在本地排队',SENDING:'发送中',PENDING:'审批中',UNKNOWN:'结果待查',
      HOLD:'等待核验',REJECTED:'已驳回',CANCELED:'已撤回',APPROVED:'已通过'};
    for(const [name,label] of Object.entries(states)){
      phase=name;verified=true;revision++;
      await notify(revision);
      await pc.getByText('修订 '+revision,{exact:true}).waitFor();
      expect(await pc.locator('article header span').innerText()).toBe(label);
      expect(await button(pc,'核验原单').count()).toBe(0);
      expect(await button(pc,'保存补件').count()).toBe(['REJECTED','CANCELED'].includes(name)?1:0);
      expect(await button(pc,'核实预览').count()).toBe(name==='DRAFT'?1:0);
    }
    verified=false;revision++;
    await notify(revision);
    await pc.getByText('修订 '+revision,{exact:true}).waitFor();
    expect(await pc.locator('article header span').innerText()).toBe('等待核验');
    expect(await pc.evaluate(()=>Reflect.get(window,'subscriptions'))).toBe(1);
    expect([edits,confirms]).toEqual([1,1]);
    revoked=true;
    await button(pc,'刷新').click();
    await pc.getByText(/无权查看/).waitFor();
    expect(await pc.locator('body').innerText()).not.toContain('FP-71');
    expect(await pc.evaluate(()=>Reflect.get(window,'subscriptions'))).toBe(0);
    expect(errors).toEqual([]);
  }finally{await browser.close();}
},45000);
