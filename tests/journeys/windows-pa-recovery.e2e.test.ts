import {test,expect} from '@playwright/test';
import {chromium,_electron,type Page} from 'playwright';
import {buildSync} from 'esbuild';
import {randomUUID} from 'node:crypto';
import {spawn} from 'node:child_process';
import {createInterface} from 'node:readline';
import {once} from 'node:events';
import {writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import type {ControlCommand} from '../../packages/contracts/src/pa-control.ts';

test.skip(!process.env.FM_TEST_DB,'Requires a disposable PostgreSQL database');
test('a restarted authority stays OFF for both hundred-invoice checkpoints until W41 alone is selected',async({},info)=>{
  test.setTimeout(125000);
  const cleanEnv=Object.fromEntries(Object.entries(process.env).filter((pair):pair is [string,string]=>!!pair[1]&&
    ['path','systemroot','comspec','pathext','temp','tmp','windir','userprofile','home','localappdata','appdata'].includes(pair[0].toLowerCase())));
  let browser:Awaited<ReturnType<typeof chromium.launch>>|undefined;
  const file=info.outputPath('window.cjs');
  writeFileSync(info.outputPath('index.html'),'<meta charset="utf-8"><main></main>');
  writeFileSync(file,`const {app,BrowserWindow}=require('electron');
    app.setPath('userData',__dirname);
    app.disableHardwareAcceleration();
    app.whenReady().then(()=>{
      global.win=new BrowserWindow({width:1440,height:930,show:false,webPreferences:{
        offscreen:true,sandbox:true,contextIsolation:true,nodeIntegration:false,backgroundThrottling:false}});
      global.win.loadFile(require('node:path').join(__dirname,'index.html'));
    });`);
  const desktop=await _electron.launch({args:[file],env:cleanEnv,executablePath:resolve('node_modules/electron/dist/electron.exe')});
  function boot(args:string[]){
    const child=spawn('bun',['--no-env-file','tests/support/pa-recovery-scenarios.ts',...args],
      {stdio:['pipe','pipe','inherit'],windowsHide:true});
    const closed=once(child,'close');
    const lines=createInterface({input:child.stdout})[Symbol.asyncIterator]();
    let tail=Promise.resolve();
    function request(value:unknown){
      const task=tail.then(async()=>{
        child.stdin.write(JSON.stringify(value)+'\n');
        const {done,value:line}=await Promise.race([lines.next(),new Promise<never>((_,reject)=>{
          setTimeout(()=>reject(Error('Authority timeout')),10000).unref();
        })]);
        if(done)throw Error('Authority exited early');
        return JSON.parse(line);
      });
      tail=task.then(()=>undefined,()=>undefined);
      return task;
    }
    return {request,async stop(crash=false){
      if(crash)child.kill('SIGKILL');else child.stdin.end();
      const [code]=await closed;
      if(!crash)expect(code).toBe(0);
    }};
  }
  let running:ReturnType<typeof boot>|undefined;
  try{
    browser=await chromium.launch({channel:'chrome',env:cleanEnv});
    const window=await desktop.firstWindow();
    async function captureDesktop(name:string){
      const png=await desktop.evaluate(async({BrowserWindow})=>{
        const view=BrowserWindow.getAllWindows()[0]!.webContents;
        // Wait for the next rendered frame even when Windows hides the desktop.
        const frame=new Promise<Electron.NativeImage>(resolve=>view.once('paint',(_event,_rect,image)=>resolve(image)));
        view.invalidate();
        const image=await frame;
        if(image.isEmpty())throw Error('Empty recovery screenshot');
        return image.toPNG().toString('base64');
      });
      writeFileSync(info.outputPath(name),Buffer.from(png,'base64'));
    }
    window.setDefaultTimeout(8000);
    const bundle=buildSync({bundle:true,platform:'browser',write:false,jsx:'automatic',outdir:info.outputDir,
      define:{'process.env.NODE_ENV':'"production"'},stdin:{resolveDir:process.cwd(),loader:'tsx',contents:`
        import {Profiler} from 'react';
        import {createRoot} from 'react-dom/profiling';
        import {RecoverySelector} from './apps/desktop/renderer/src/pa-recovery/recovery-selector.tsx';
        import {WorkProgress} from './apps/web/src/works/work-composer.tsx';
        const root=createRoot(document.querySelector('main'));
        window.commits=0;
        window.mount=({instanceId,workspaceId,items,connection})=>root.render(
          <Profiler id="recovery" onRender={()=>window.commits++}>{items?
          <WorkProgress workId={41} items={items}/>:<RecoverySelector mode="self-hosted" connection={connection}
          instanceId={instanceId} workspaceId={workspaceId} workIds={[41,43,45,47]} device="ready"
          control={window.control} perform={async()=> 'denied'} disconnect={async()=>{}}
          details={{41:{stage:'W41 · 尝试 3 · P17 · S81 · Task 126 · 剩余 77 秒'},45:{stage:'子任务未停稳'}}}/>}</Profiler>);
      `}}).outputFiles;
    async function mount(page:Page,input:object){
      if(!await page.evaluate(()=>Object.hasOwn(globalThis,'mount'))){
        for(const output of bundle){
          if(output.path.endsWith('.css'))await page.addStyleTag({content:output.text});
          else await page.addScriptTag({content:output.text});
        }
      }
      await page.evaluate(data=>Reflect.get(globalThis,'mount')(data),input);
    }
    await window.exposeFunction('control',(cmd:ControlCommand)=>running!.request(cmd));
    for(const unknown of [false,true]){
      const owner={instanceId:randomUUID(),workspaceId:randomUUID()};
      const args=[owner.instanceId,owner.workspaceId,String(unknown)];
      running=boot([...args,unknown?'additional':'first']);
      const initial=await running.request({...owner,type:'pa.status'});
      expect(initial.execution).toBe('OFF');
      const grant=await running.request({...owner,type:'pa.enable',requestId:'old',expectedControlRevision:initial.controlRevision,
        validUntil:new Date(Date.now()+120000).toISOString()});
      expect(grant.epoch).toBeGreaterThan(initial.epoch);
      await running.stop(true);
      const start=performance.now();
      running=boot([...args,'restart']);
      const status=await running.request({...owner,type:'pa.status'});
      expect(status).toMatchObject({execution:'OFF',previousShutdown:'unclean'});
      expect(status.epoch).toBeGreaterThan(grant.epoch);
      const ready=performance.now();
      const sample=unknown?'uncertain':'normal';
      let selected=false;
      const read=()=>running!.request({inspect:true,workId:41,attemptId:3,phase:17,selected});
      expect(await running.request({tick:true})).toBe(false);
      const before=await read();
      expect(before).toMatchObject({disposed:60,waiting:10,unknown:Number(unknown),eligible:unknown?29:30,newEffects:0,
        checkpoint:{attempt:3,phase:17,submission:81,task:126,seconds:77}});
      expect(before.items).toHaveLength(100);
      const commits=()=>window.evaluate(()=>Number(Reflect.get(globalThis,'commits')??0));
      const initialCommits=await commits();
      await mount(window,{...owner,connection:owner.instanceId});
      await expect(window.getByText('OFF',{exact:true})).toBeVisible();
      await expect(window.getByLabel('选择 W45')).toBeDisabled();
      await captureDesktop(sample+'-off.png');
      await window.getByRole('button',{name:'开启本次许可'}).click();
      const back=window.getByRole('button',{name:'返回'});
      await expect(back).toBeFocused();
      await back.press('Enter');
      await window.getByRole('button',{name:'断开连接'}).click();
      await expect(window.getByText('已断开连接，未停止服务或取消事项。')).toBeVisible();
      const reconnect=performance.now();
      await mount(window,{...owner,connection:randomUUID()});
      await expect(window.getByText('OFF',{exact:true})).toBeVisible();
      expect(await read()).toEqual(before);
      const reconnectMs=performance.now()-reconnect;
      await window.getByRole('button',{name:'开启本次许可'}).click();
      await window.getByRole('button',{name:'确认开启'}).click();
      await expect(window.getByText('ON',{exact:true})).toBeVisible();
      expect(await running.request({tick:true})).toBe(false);
      expect((await read()).newEffects).toBe(0);
      await window.getByLabel('选择 W41').check();
      await window.getByRole('button',{name:'继续所选事项'}).click();
      await expect(window.getByText('已选择，等待派发')).toBeVisible();
      selected=true;
      expect((await read()).newEffects).toBe(0);
      await captureDesktop(sample+'-selected.png');
      const dispatchStart=performance.now();
      expect(await running.request({tick:true})).toBe(!unknown);
      const dispatched=performance.now();
      expect(await running.request({tick:true})).toBe(false);
      const after=await read();
      expect(after.dispatchState).toBe(unknown?'ready':'linked');
      expect(after.newEffects).toBe(unknown?0:1);
      expect(after.linked).toBe(unknown?null:81);
      expect(after.first).toBe(unknown?'FP-072':'FP-071');
      expect(after.disposed).toBe(60);
      expect(after.waiting).toBe(10);
      expect((await read()).newEffects).toBe(after.newEffects);
      const renders=await commits()-initialCommits;
      expect(renders).toBeGreaterThan(0);
      console.log('Recovery',sample,JSON.stringify({coldMs:Math.round(ready-start),reconnectMs:Math.round(reconnectMs),
        tickMs:Math.round(dispatched-dispatchStart),elapsedMs:Math.round(dispatched-start),renders,
        posts:after.newEffects,state:after.dispatchState}));
      for(const width of [1440,1024,390]){
        const page=await browser.newPage({viewport:{width,height:width===1440?930:844},hasTouch:width===390});
        await page.setContent('<meta name="viewport" content="width=device-width"><main></main>');
        await mount(page,{items:after.items});
        await expect(page.getByText('60 / 100 张已处置')).toBeVisible();
        await page.getByLabel('只看未处置').check();
        await expect(page.locator('li')).toHaveCount(40);
        await expect(page.getByText(after.first,{exact:true})).toBeVisible();
        await page.screenshot({path:info.outputPath(sample+'-'+width+'.png')});
        await page.close();
      }
      await running.stop();running=undefined;
    }
  }finally{await Promise.all([running?.stop(true),desktop.close(),browser?.close()]);}
});
