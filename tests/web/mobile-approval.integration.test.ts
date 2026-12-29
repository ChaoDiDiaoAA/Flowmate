import {expect,test} from 'bun:test';
import {chromium} from 'playwright';

test('mobile approval rechecks the original intent after reconnect without a second send',async()=>{
  const entry=`
    import {createRoot} from 'react-dom/client';
    import {PersonalClaimPage} from './apps/web/src/components/c/applicant/personal-claim';
    import '@flowmate/ui/theme.css';
    createRoot(document.querySelector('main')).render(<PersonalClaimPage
      scope="own" workspaceId="ws" csrf="fixture" mobile roles={['applicant']}
      claim={{claimId:'FM-240',sessionId:'S102'}} openOriginal={()=>{}} openSession={()=>{}}
      onCreated={()=>{}} onRevoked={()=>{}}/>);`;
  const build=await Bun.build({entrypoints:['./oa-phone.tsx'],files:{'./oa-phone.tsx':entry},target:'browser',minify:true,
    define:{'process.env.NODE_ENV':'"production"'}});
  expect(build.success).toBe(true);
  const js=await build.outputs.find(f=>f.path.endsWith('.js'))!.text();
  const css=await build.outputs.find(f=>f.path.endsWith('.css'))!.text();
  const browser=await chromium.launch({channel:'chrome'});
  try{
    for(const width of [390,360]){
      for(const interrupted of [false,true]){
        const samples:number[]=[];
        for(let iteration=0;iteration<3;iteration++){
          const page=await browser.newPage({isMobile:true,hasTouch:true,deviceScaleFactor:2,
            viewport:{width,height:width===390?844:800},colorScheme:width===390?'light':'dark'});
          page.setDefaultTimeout(4000);
          let revision=1,online=!interrupted,operation='',sends=0,lookups=0,edits=0;
          const errors:string[]=[];
          page.on('pageerror',error=>errors.push(error.message));
          await page.route('**/*',route=>{
            const request=route.request(),url=new URL(request.url()),headers=request.headers();
            const path=url.pathname;
            if(url.origin!=='https://mobile.invalid')return route.abort();
            if(path==='/mobile/oa')return route.fulfill({contentType:'text/html',body:
              '<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>'+css+
              '</style><main></main><script type="module" src="/app.js"></script>'});
            if(path==='/app.js')return route.fulfill({contentType:'application/javascript',body:js});
            const json=(value:object,status=200)=>route.fulfill({json:value,status});
            const row={sessionId:'S102',claimId:'FM-240',invoiceId:'10',workId:'41',provider:'feishu',amountMinor:128600,
              revision,stateSeq:revision,state:revision===1?'REJECTED':'DRAFT',purpose:'南京项目住宿报销',history:[]};
            if(headers['x-flowmate-view']!=='personal')errors.push('wrong view');
            if(request.method()==='GET'){
              if(path.endsWith('/sessions/S102/claim')||path.endsWith('/claims/FM-240'))return json(row);
              if(path.endsWith('/operations/by-key')){
                lookups++;
                if(url.searchParams.get('key')!==operation)errors.push('wrong key');
                if(!online)return route.abort('internetdisconnected');
                return json({operationId:'FS-840-v2',state:'QUEUED'});
              }
            }
            if(request.method()==='POST'&&headers['x-flowmate-csrf']==='fixture'&&headers['idempotency-key']){
              const body=request.postDataJSON();
              if(body.expectedRevision!==revision||headers['if-match']!=='"'+revision+'"')errors.push('wrong revision');
              if(path.endsWith('/FM-240/revise')){
                edits++;revision=2;return json({...row,state:'DRAFT',revision,stateSeq:2},201);
              }
              if(path.endsWith('/FM-240/preview'))return json({confirmation:'one-use',
                expiresAt:new Date(Date.now()+30000).toISOString(),amountMinor:128600});
              if(path.endsWith('/FM-240/confirm')&&body.confirmation==='one-use'){
                sends++;operation=headers['idempotency-key'];
                if(interrupted)return route.abort('connectionreset');
                return json({operationId:'FS-840-v2',state:'QUEUED'},202);
              }
            }
            errors.push(path);return json({},404);
          });
          await page.goto('https://mobile.invalid/mobile/oa');
          const button=(name:string)=>page.getByRole('button',{name,exact:true});
          await button('核对申请').tap();
          await page.setViewportSize({width,height:485});
          await page.getByLabel('补充说明').fill('已附两晚住宿清单');
          await button('保存补件').tap();
          await page.setViewportSize({width,height:width===390?844:800});
          await button('核实预览').tap();
          const confirm=button('确认送审');
          await page.getByRole('dialog',{name:'确认送审'}).getByText('FM-240 · v2').waitFor();
          await confirm.waitFor();
          let started=performance.now();
          await confirm.evaluate((el:HTMLButtonElement)=>{el.click();el.click()});
          if(interrupted){
            await button('核对原操作').waitFor();
            await page.getByText('结果待查',{exact:true}).waitFor();
            expect(await page.getByText('草稿',{exact:true}).count()).toBe(0);
            await page.context().setOffline(true);
            online=true;started=performance.now();
            await page.context().setOffline(false);
          }
          await page.getByText('原操作号 FS-840-v2',{exact:true}).waitFor();
          samples.push(Math.round(performance.now()-started));
          expect([edits,sends,lookups]).toEqual([1,1,interrupted?2:0]);
          expect(errors).toEqual([]);
          expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
          await page.close();
        }
        console.log(width,interrupted?'reconnect':'normal',samples);
      }
    }
  }finally{await browser.close()}
},90000);
