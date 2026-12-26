import {test,expect} from '@playwright/test';
import {_electron,chromium,type Page} from 'playwright';
import {randomUUID} from 'node:crypto';
import {spawn} from 'node:child_process';
import {createInterface} from 'node:readline';
import {once} from 'node:events';
import {resolve} from 'node:path';
import {readFileSync,writeFileSync} from 'node:fs';

test.skip(!process.env.FM_TEST_DB,'Requires the isolated PostgreSQL fixture');
test('batch 07 keeps one supplement and releases only the accepted invoice',async({},info)=>{
  test.setTimeout(165000);
  const client=randomUUID();
  const child=spawn('bun',['--no-env-file','test','--timeout','150000','./tests/journeys/batch-handoff/authority.integration.test.ts'],
    {env:{...process.env,FM_BATCH_CHILD:'1',FM_BATCH_CLIENT:client},stdio:['pipe','pipe','inherit']});
  const lines=createInterface({input:child.stdout})[Symbol.asyncIterator]();
  async function fixture(step?:string){
    if(step)child.stdin.write(step+'\n');
    for(;;){
      const {value,done}=await Promise.race([lines.next(),new Promise<never>((_,reject)=>{
        setTimeout(()=>reject(Error('No fixture response for '+(step??'startup'))),12000).unref();
      })]);
      if(done)throw Error('The isolated batch service exited.');
      if(value.includes('BATCH '))return JSON.parse(value.slice(value.indexOf('BATCH ')+6));
    }
  }
  const env=Object.fromEntries(Object.entries(process.env).filter((pair):pair is [string,string]=>!!pair[1]&&!pair[0].startsWith('FM_TEST_')));
  const browser=await chromium.launch({channel:'chrome',env});
  const script=info.outputPath('batch.cjs');
  writeFileSync(script,`const {app,BrowserWindow}=require('electron');
    app.setPath('userData',__dirname);
    app.whenReady().then(()=>{global.win=new BrowserWindow({width:1440,height:930,show:false,
      webPreferences:{sandbox:true,contextIsolation:true,nodeIntegration:false,backgroundThrottling:false}});global.win.loadURL("data:text/html,<main>Batch</main>");});`);
  const app=await _electron.launch({executablePath:resolve('node_modules/electron/dist/electron.exe'),args:[script],env});
  try{
    const base=await fixture();
    console.log("The batch service is ready.");
    const b=await browser.newPage(),c=await browser.newPage(),stranger=await browser.newPage();
    const phone=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
    const desktop=await app.firstWindow({timeout:10000});
    const pages=[b,c,phone,desktop,stranger];
    for(const page of pages){
      page.setDefaultTimeout(8000);
      await page.setExtraHTTPHeaders({'X-Batch-Client':client});
    }
    await Promise.all(pages.map((p,i)=>p.goto([base.b+'/create',base.c,base.phone,base.desktop,base.stranger][i])));
    async function call(page:Page,path:string,body?:unknown,rev=1,key='trial',method='POST'){
      return page.evaluate(async ({path,body,rev,key,method})=>{
        const result=await fetch(path,{method:body===undefined?'GET':method,body:JSON.stringify(body),
          headers:{'Content-Type':'application/json','Idempotency-Key':key,'If-Match':'"'+rev+'"','X-Flowmate-CSRF':'trial'}});
        return {status:result.status,data:await result.json()};
      },{path,body,rev,key,method});
    }
    const root='/api/v1/works/1';
    await b.getByRole('textbox').fill('批次 07 · 两票复核');
    await b.getByText('全选',{exact:true}).click();
    await b.getByText('确认创建事项').click();
    await expect(b.getByText(/事项 W1 已登记/)).toBeVisible();
    expect(await fixture('fixture')).toEqual({ready:true});
    expect((await call(desktop,root)).data.items.map((i:{document:{id:number}})=>i.document.id)).toEqual([1,2]);
    const access=root+'/access';
    expect(await call(b,access,{member:'staff',personal:true,mobile:true},1,'grant','PUT')).toMatchObject({status:200,data:{revision:2}});
    expect(await call(b,root+'/items/2/todos/71',{assigneeId:'staff'},2,'assign','PATCH')).toMatchObject({status:200,data:{revision:3}});
    const todo='/api/v1/me/todos/71';
    for(const page of [c,phone])expect(await call(page,todo)).toMatchObject({status:200,data:{todo:{workId:1,itemId:2,todoId:71}}});
    expect((await call(stranger,todo)).status).toBe(404);
    const initial=await fixture('audit');
    expect(initial.totals).toMatchObject({invoice:'339.00',tax:'39.00',candidate:'226.00',deliverable:'0.00'});
    await phone.goto(base.phone+'/supplement');
    await phone.screenshot({path:info.outputPath('mobile.png')});
    const lost=Promise.withResolvers<{key:string;body:unknown;time:number}>();
    await phone.route('**/supplements',async route=>{
      const request=route.request(),committed=await route.fetch();
      if(!committed.ok())throw Error('Supplement rejected '+committed.status());
      lost.resolve({key:request.headers()['idempotency-key']!,body:request.postDataJSON(),time:performance.now()});
      await route.abort('connectionreset');
    },{times:1});
    await phone.getByLabel('补充说明').fill('发票 A 的补件见原件第二行');
    await phone.locator('button[type=submit]').tap();
    const original=await Promise.race([lost.promise,new Promise<never>((_,reject)=>setTimeout(()=>reject(Error("No supplement")),12000).unref())]);
    await phone.context().setOffline(true);
    const lookup=root+'/operations/'+encodeURIComponent(original.key)+'?operation=supplement';
    const receipt=(await call(c,lookup)).data.receipt;
    const observed=performance.now()-original.time;
    const hot=[];
    for(let index=0;index<20;index++){
      const start=performance.now();
      expect((await call(c,lookup)).data.receipt).toEqual(receipt);
      hot.push(Math.round((performance.now()-start)*1000));
    }
    expect(receipt).toMatchObject({inputId:1,workId:1,itemId:2,todoId:71,revision:4,requestId:original.key});
    expect((await call(c,root+'/items/2/todos/71/supplements',original.body,3,original.key)).data).toEqual(receipt);
    for(const page of [desktop,b])expect((await call(page,lookup)).data.receipt).toEqual(receipt);
    expect(await fixture('audit')).toMatchObject({audit:{inputs:1,wrong:0},totals:{deliverable:'0.00'}});
    expect(await call(desktop,root+'/continue',{expectedAttemptId:null},4,'resume')).toMatchObject({data:{revision:5,execution:{authorizationAccepted:true}}});
    expect((await call(desktop,root+'/continue',{expectedAttemptId:1},5,'again')).status).toBe(409);
    expect((await call(b,base.job+'/accept',{dirty:false},base.revision,'decision-b')).data).toMatchObject({decisionRef:'decision-b'});
    expect((await fixture('audit')).totals.deliverable).toBe('0.00');
    expect(await fixture('link')).toMatchObject({revision:6});
    const final=await fixture('audit');
    expect(final.totals.deliverable).toBe('226.00');
    expect(final.audit).toEqual({inputs:1,wrong:0});
    const view=(await call(desktop,root)).data;
    expect(view.work.closed).toBe(false);
    expect(view.items.map((i:{state:string})=>i.state)).toEqual(['disposed','waiting']);
    expect(await fixture('resolve-a')).toMatchObject({revision:7});
    await phone.context().setOffline(false);
    for(const page of [c,phone]){
      const visible=(await call(page,'/api/v1/me/works/1')).data.items;
      expect(visible.map((row:{state:string})=>row.state)).toEqual(['disposed','disposed']);
    }
    const unsettled=(await call(desktop,root)).data;
    expect(unsettled.work).toMatchObject({closed:false,revision:7,attemptId:1});
    expect(unsettled.items.map((i:{state:string})=>i.state)).toEqual(['disposed','disposed']);
    await b.goto(base.b+'/publish');
    await b.getByText('生成 JSON').click();
    await expect(b.getByText(/已生成，尚未确认领取/)).toBeVisible();
    await c.goto(base.c+'/receive');
    await expect(c.getByText('下载 JSON')).toBeVisible();
    await c.screenshot({path:info.outputPath('result.png')});
    const ready=c.waitForEvent('download');
    await c.getByText('下载 JSON').click();
    const file=await ready;
    expect(readFileSync(await file.path(),'utf8')).toBe(final.expected);
    await file.delete();
    const list='/api/v1/me/results';
    const [item]=(await call(c,list)).data.items;
    const path=list+'/'+item.artifactId+'/content?candidateId='+item.candidateId;
    expect((await call(stranger,path)).status).toBe(404);
    expect((await call(b,access,{member:'staff',personal:false,mobile:false},7,'revoke','PUT')).status).toBe(200);
    expect((await call(c,path)).status).toBe(404);
    const second=await call(b,'/api/v1/works',{personalAgentId:1,expectedAgentRevision:2,goal:'仅登记',documents:[{id:2,version:'v1'}]},1,'second');
    expect(second).toMatchObject({status:201,data:{workId:2}});
    const secondAccess='/api/v1/works/2/access';
    expect((await call(b,secondAccess,{member:'staff',personal:true,mobile:true},1,'open','PUT')).status).toBe(200);
    for(const page of [phone,c])expect((await call(page,'/api/v1/me/works/2')).status).toBe(200);
    expect((await call(desktop,secondAccess,{member:'staff',personal:false,mobile:false},2,'close','PUT')).status).toBe(200);
    for(const page of [phone,c]){
      expect((await call(page,'/api/v1/me/works/2')).status).toBe(404);
      expect((await call(page,'/api/v1/me/works')).data.items).toEqual([]);
    }
    console.log('Batch 07',JSON.stringify({observed,hot,totals:final.totals,inputs:final.audit.inputs,workId:view.work.workId}));
  }finally{
    child.stdin.end('finish\n');
    await app.close();
    await browser.close();
    if(child.exitCode===null)await once(child,'exit');
    expect(child.exitCode).toBe(0);
  }
});
