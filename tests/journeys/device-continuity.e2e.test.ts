import {test,expect,chromium,type Locator} from '@playwright/test';
import {appendFileSync,writeFileSync} from 'node:fs';
import {reviewServer} from '../visual/surface-baselines/review-server.ts';

for(const width of [390,360])test('mobile confirmation and recovery at '+width+' CSS pixels',async({},info)=>{
  test.setTimeout(130000);
  const server=await reviewServer();
  server.select('mobile');
  const browser=await chromium.launch({channel:'chrome'});
  const height=width===390?844:800;
  try{
    for(const interrupted of [false,true])for(let i=1;i<=3;i++){
      let revision=1,edits=0,sends=0,lookups=0,key='',connected=false;
      const tag=(interrupted?'recovery':'normal')+'-'+i;
      const page=await browser.newPage({viewport:{width,height},isMobile:true,hasTouch:true,deviceScaleFactor:2,
        colorScheme:i===2?'dark':'light'});
      const cdp=await page.context().newCDPSession(page);
      page.setDefaultTimeout(8000);
      const frames:{at:number;data:string}[]=[];
      const targets:{label:string;width:number;height:number;blocked:number}[]=[];
      const errors:string[]=[];
      page.on('pageerror',error=>errors.push(error.message));
      const button=(name:string)=>page.getByRole('button',{name,exact:true});
      async function touch(control:Locator,label:string){
        await control.scrollIntoViewIfNeeded();
        const sample=await control.evaluate(el=>{
          const box=el.getBoundingClientRect();
          let blocked=0;
          for(const x of [.25,.5,.75])for(const y of [.25,.5,.75]){
            if(!el.contains(document.elementFromPoint(box.x+x*box.width,box.y+y*box.height)))blocked++;
          }
          return {width:box.width,height:box.height,blocked};
        });
        targets.push({label,...sample});
        expect.soft(sample.width,label).toBeGreaterThanOrEqual(44);
        expect.soft(sample.height,label).toBeGreaterThanOrEqual(44);
        expect.soft(sample.blocked,label).toBe(0);
        await control.tap();
      }
      const claim=()=>({claimId:'FM-240',sessionId:'S102',invoiceId:'10',workId:'41',provider:'feishu',amountMinor:128600,
        purpose:'南京项目住宿报销',revision,stateSeq:revision,state:revision===1?'REJECTED':connected?'PENDING':'DRAFT',
        instanceId:connected?'FS-840-v2':undefined,history:[]});
      await page.route('**/oa/**',route=>{
        const request=route.request(),url=new URL(request.url()),path=url.pathname;
        const json=(body:object,status=200)=>route.fulfill({json:body,status});
        if(url.origin!==server.origin||request.headers()['x-flowmate-view']!=='personal')return route.abort();
        if(request.method()==='GET'){
          if(path.endsWith('/claims'))return json({items:[claim(),{...claim(),claimId:'FM-231',sessionId:'S98',state:'APPROVED',
            revision:1,stateSeq:1,purpose:'杭州客户拜访',checkedAt:'2026-12-03T08:00:00Z',instanceId:'FS-831'}],next:null});
          if(path.endsWith('/sessions/S102/claim')||path.endsWith('/claims/FM-240'))return json(claim());
          if(path.endsWith('/operations/by-key')){
            lookups++;
            if(url.searchParams.get('key')!==key)errors.push('wrong operation');
            return connected?json({operationId:'FS-840-v2',state:'QUEUED'}):json({},503);
          }
        }else if(request.method()==='POST'&&request.headers()['x-flowmate-csrf']==='fixture'){
          const body=request.postDataJSON();
          if(body.expectedRevision!==revision||request.headers()['if-match']!=='"'+revision+'"')errors.push('wrong version');
          if(path.endsWith('/revise')){edits++;revision=2;return json(claim(),201)}
          if(path.endsWith('/preview'))return json({confirmation:'one-use',amountMinor:128600,expiresAt:new Date(Date.now()+30000).toISOString()});
          if(path.endsWith('/confirm')&&body.confirmation==='one-use'){
            sends++;key=request.headers()['idempotency-key']??'';
            if(interrupted)return json({},503);
            connected=true;
            return json({operationId:'FS-840-v2',state:'QUEUED'},202);
          }
        }
        errors.push(path);
        return json({},404);
      });
      try{
        cdp.on('Page.screencastFrame',frame=>{
          frames.push({at:frame.metadata.timestamp??0,data:frame.data});
          void cdp.send('Page.screencastFrameAck',{sessionId:frame.sessionId}).catch(()=>{});
        });
        await cdp.send('Page.startScreencast',{format:'jpeg',quality:65,maxWidth:width,maxHeight:height});
        await page.goto(server.origin+'/mobile/oa');
        await button('全部功能').waitFor();
        await cdp.send('Emulation.setPageScaleFactor',{pageScaleFactor:1.25});
        await page.waitForFunction(()=>Number(window.visualViewport?.scale)>1.2);
        await expect(button('全部功能')).toBeVisible();
        await cdp.send('Emulation.setPageScaleFactor',{pageScaleFactor:1});
        await page.waitForFunction(()=>window.visualViewport?.scale===1);
        await touch(button('全部功能'),'menu');
        await touch(page.getByRole('dialog',{name:'全部功能'}).getByRole('button',{name:'关闭',exact:true}),'close menu');
        const card=page.locator('[data-claim="FM-240"]');
        await card.waitFor();
        const position=()=>card.evaluate(el=>el.closest('main')!.scrollTop);
        const top=await position();
        await touch(card,'FM-240');
        await touch(button('核对申请'),'review');
        await page.setViewportSize({width,height:460});
        await page.getByLabel('补充说明').fill('已附两晚住宿清单。'.repeat(10));
        await touch(button('保存补件'),'save');
        await touch(button('核实预览'),'preview');
        await expect(page.getByRole('dialog',{name:'确认送审'})).toContainText('FM-240 · v2');
        // Check the reduced viewport before Playwright can scroll the confirmation into view.
        const confirm=button('确认送审');
        await expect(confirm).toBeInViewport({ratio:1});
        const bottom=await confirm.evaluate(el=>el.getBoundingClientRect().bottom);
        expect(bottom).toBeLessThanOrEqual(460);
        let start=performance.now();
        await touch(confirm,'confirm');
        if(interrupted){
          await button('核对原操作').waitFor();
          await page.context().setOffline(true);
          await page.waitForFunction(()=>!navigator.onLine);
          connected=true;
          start=performance.now();
          await page.context().setOffline(false);
        }
        await page.getByText('原操作号 FS-840-v2').waitFor();
        const elapsed=Math.round(performance.now()-start);
        await page.setViewportSize({width,height});
        await cdp.send('Page.setWebLifecycleState',{state:'frozen'});
        await cdp.send('Page.setWebLifecycleState',{state:'active'});
        await touch(button('返回申请列表'),'return');
        await expect(card).toContainText('v2');
        await expect(card).toBeFocused();
        expect(await position()).toBe(top);
        await expect(page.locator('[data-claim="FM-231"]')).toContainText('v1');
        await expect(card.locator('..')).toContainText('FS-840-v2');
        expect([edits,sends,lookups]).toEqual([1,1,interrupted?2:0]);
        expect(key).toBeTruthy();
        expect(errors).toEqual([]);
        expect(server.writes).toEqual([]);
        await cdp.send('Page.stopScreencast');
        expect(frames.length).toBeGreaterThan(0);
        appendFileSync(info.outputPath('mobile.jsonl'),JSON.stringify({width,tag,elapsed,bottom,edits,sends,lookups,targets,frames:frames.length})+'\n');
        writeFileSync(info.outputPath(tag+'.frames.json'),JSON.stringify(frames));
      }finally{await page.close()}
    }
  }finally{await browser.close();await server.stop()}
});
