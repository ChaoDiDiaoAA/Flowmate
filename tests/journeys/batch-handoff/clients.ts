import {expect,type TestInfo} from '@playwright/test';
import {_electron,chromium,type Browser,type ElectronApplication,type Page} from 'playwright';
import {randomUUID} from 'node:crypto';
import {spawn} from 'node:child_process';
import {createInterface} from 'node:readline';
import {once} from 'node:events';
import {resolve} from 'node:path';
import {writeFileSync} from 'node:fs';

export async function createBatch(info:TestInfo,scenario:'batch-07'|'accept-a'){
  const client=randomUUID();
  const child=spawn('bun',['--no-env-file','test','--timeout','150000','./tests/journeys/batch-handoff/authority.integration.test.ts'],
    {env:{...process.env,FM_BATCH_SCENARIO:scenario,FM_BATCH_CHILD:'1',FM_BATCH_CLIENT:client},stdio:['pipe','pipe','inherit']});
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
  let browser:Browser|undefined;
  let app:ElectronApplication|undefined;
  async function close(){
    if(child.stdin.writable)child.stdin.end('finish\n');
    try{await app?.close()}finally{
      try{await browser?.close()}finally{
        if(child.exitCode===null&&child.signalCode===null)await once(child,'exit');
        expect(child.exitCode).toBe(0);
      }
    }
  }
  try{
    browser=await chromium.launch({channel:'chrome',env});
    const script=info.outputPath('batch.cjs');
    writeFileSync(script,`const {app,BrowserWindow}=require('electron');
      app.setPath('userData',__dirname);
      app.whenReady().then(()=>{global.win=new BrowserWindow({width:1440,height:930,show:false,
        webPreferences:{sandbox:true,contextIsolation:true,nodeIntegration:false,backgroundThrottling:false}});global.win.loadURL("data:text/html,<main>Batch</main>");});`);
    app=await _electron.launch({executablePath:resolve('node_modules/electron/dist/electron.exe'),args:[script],env});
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
    const confirmation=b.getByRole('dialog',{name:'新建票据事项'});
    await expect(confirmation).toContainText('2 张 · 不重复');
    await expect(confirmation).toContainText('100 次');
    await confirmation.getByRole('button',{name:'确认创建',exact:true}).click();
    await expect(b.getByText(/事项 W1 已登记/)).toBeVisible();
    expect(await fixture('fixture')).toEqual({ready:true});
    expect((await call(desktop,root)).data.items.map((i:{document:{id:number}})=>i.document.id)).toEqual([1,2]);
    const access=root+'/access';
    expect(await call(b,access,{member:'staff',personal:true,mobile:true},1,'grant','PUT')).toMatchObject({status:200,data:{revision:2}});
    expect(await call(b,root+'/items/2/todos/71',{assigneeId:'staff'},2,'assign','PATCH')).toMatchObject({status:200,data:{revision:3}});
    const todo='/api/v1/me/todos/71';
    for(const page of [c,phone])expect(await call(page,todo)).toMatchObject({status:200,data:{todo:{workId:1,itemId:2,todoId:71}}});
    expect((await call(stranger,todo)).status).toBe(404);
    return {b,c,phone,desktop,stranger,base,root,access,todo,fixture,call,close};
  }catch(error){await close();throw error}
}
