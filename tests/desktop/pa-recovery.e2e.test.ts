import {test,expect} from '@playwright/test';
import {_electron as electron} from 'playwright';
import {join,resolve} from 'node:path';
import {writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {buildSync} from 'esbuild';
import {cleanupResources,mkdtemp} from '../support/resources.ts';
import type {ControlCommand,WorkCheck} from '../../packages/contracts/src/pa-control.ts';

test.afterEach(cleanupResources);
test('recovery is read-only until a selection, and lost shutdown never cancels an invoice',async()=>{
  test.setTimeout(90000);
  const root=await mkdtemp(join(tmpdir(),'flowmate-recovery-'));
  const script=join(root,'app.cjs');
  writeFileSync(script,`const {app,BrowserWindow}=require('electron');
    app.setPath('userData',__dirname);
    app.whenReady().then(async()=>{
      const win=new BrowserWindow({width:1440,height:930,show:false,webPreferences:{
        sandbox:true,backgroundThrottling:false,contextIsolation:true,nodeIntegration:false}});
      await win.loadFile(require('node:path').join(__dirname,'index.html'));
    });`);
  writeFileSync(join(root,'index.html'),'<meta charset="utf-8"><main></main>');
  const bundle=buildSync({bundle:true,write:false,platform:'browser',jsx:'automatic',outdir:root,
    define:{'process.env.NODE_ENV':'"production"'},stdin:{resolveDir:process.cwd(),loader:'tsx',contents:`
      import {createRoot} from 'react-dom/client';
      import {RecoverySelector} from './apps/desktop/renderer/src/pa-recovery/recovery-selector.tsx';
      const app=createRoot(document.querySelector('main'));
      window.mount=(mode)=>app.render(<RecoverySelector mode={mode} workspaceId="space" instanceId="node"
        connection={mode} workIds={[41,42,43,45,46,47]} device="ready" control={window.control}
        details={mode==='local'?{41:{stage:'本机已取消',cancelled:true}}:{41:{stage:'自托管待核对',reason:'原尝试，核对未处置票税额、子任务和剩余预算',oaReview:'待查'},
          43:{stage:'核查已有候选'},45:{stage:'等待退出'},46:{stage:'无进展重启达上限',reason:'修复依赖并确认副作用后再授权重试'},
          47:{stage:'原请求与逐票身份冲突'}}}
        createLinked={window.link} perform={window.perform} disconnect={window.disconnect}/>);
      window.mount('self-hosted');`}});
  const commands:ControlCommand[]=[],actions:string[]=[];
  let revision=1,epoch=0,enabled=false,stop='',dispatches=0;
  const states=new Map<number,WorkCheck['state']>([[43,'requiresContinue'],[45,'blocked'],[46,'blocked'],[47,'blocked']]);
  const inspect=(workId:number):WorkCheck=>({workId,revision:2,attemptId:1,pendingEffects:workId===45?1:0,
    state:states.get(workId)??'resumable'});
  async function control(c:ControlCommand){
    commands.push(c);
    if(c.type==='pa.describe')return {protocol:'pa/1',storageFormat:2,instanceId:'node',workspaceId:'space',capabilities:['read']};
    if(c.type==='pa.status')return {epoch,controlRevision:revision,execution:enabled?'ON':'OFF',previousShutdown:'clean',
      stores:{business:'ready',native:'ready',materials:'ready'},pendingEffects:0,
      ...(stop && c.stopRequestId===stop?{lastStop:{execution:'OFF',stopped:true,pendingEffects:0,controlRevision:revision}}:{})};
    if(c.type==='pa.reconcile')return {items:c.workIds.map(inspect)};
    if(c.expectedControlRevision!==revision)return {code:'stale_control_revision'};
    revision++;
    if(c.type==='pa.enable'){enabled=true;return {controlRevision:revision,epoch:++epoch,validUntil:c.validUntil,capabilities:['select']};}
    if(c.type==='pa.stop'){enabled=false;stop=c.requestId;throw Error('reply lost');}
    dispatches+=c.items.filter(item=>item.workId===41).length;
    return {controlRevision:revision,items:c.items.map(({workId})=>({workId,state:workId===41?'selected':inspect(workId).state}))};
  }
  const app=await electron.launch({executablePath:resolve('node_modules/electron/dist/electron.exe'),args:[script]});
  try{
    const page=await app.firstWindow();
    page.setDefaultTimeout(6000);
    await page.exposeFunction('control',control);
    await page.exposeFunction('perform',async(kind:string,item:WorkCheck)=>{actions.push(kind+'-'+item.workId);return 'received';});
    await page.exposeFunction('link',async(item:WorkCheck)=>{actions.push('link-'+item.workId);});
    await page.exposeFunction('disconnect',async()=>{actions.push('disconnect');});
    for(const file of bundle.outputFiles){
      if(file.path.endsWith('.css'))await page.addStyleTag({content:file.text});
      else await page.addScriptTag({content:file.text});
    }
    const button=(name:string)=>page.getByRole('button',{name,exact:true});
    await expect(page.getByText('OFF',{exact:true})).toBeVisible();
    await button('刷新状态').press('Enter');
    await expect.poll(()=>commands.length).toBe(6);
    expect(commands.map(c=>c.type)).toEqual(Array(2).fill(['pa.describe','pa.status','pa.reconcile']).flat());
    expect(dispatches).toBe(0);
    await button('开启本次许可').click();
    await button('确认开启').click();
    await expect(page.getByText('ON',{exact:true})).toBeVisible();
    await page.getByLabel('选择 W41').check();
    revision++;
    await button('继续所选事项').click();
    await expect(page.getByText(/复核保留的选择/)).toBeVisible();
    await expect(page.getByLabel('选择 W41')).toBeChecked();
    expect(dispatches).toBe(0);
    await page.getByLabel('选择 W43').check();
    await button('继续所选事项').click();
    await expect(page.getByText('已选择，等待派发')).toBeVisible();
    expect(dispatches).toBe(1);
    expect(actions).toEqual([]);
    const picked=commands.filter(c=>c.type==='pa.continueSelected').at(-1);
    expect(picked?.items.map(i=>i.workId)).toEqual([41,43]);
    await expect(page.getByLabel('选择 W45')).toBeDisabled();
    await expect(page.getByText(/OA 核验 · 待查/)).toBeVisible();
    await expect(page.getByText(/核对未处置票税额/)).toBeVisible();
    await expect(page.getByText('核查已有候选')).toBeVisible();
    await expect(page.getByLabel('选择 W46')).toBeDisabled();
    await expect(page.getByLabel('选择 W47')).toBeDisabled();
    await button('单独继续 W43').click();
    await button('返回').click();
    expect(actions).toEqual([]);
    await button('停止尝试 W45').click();
    await button('确认停止尝试').click();
    await expect.poll(()=>actions).toEqual(['stop-45']);
    await expect(button('停止尝试 W45')).toHaveCount(0);
    await expect(page.getByText(/仍占用名额/)).toBeVisible();
    await button('取消事项 W42').click();
    await button('确认取消事项').click();
    await expect.poll(()=>actions).toEqual(['stop-45','cancel-42']);
    await button('停止服务执行').click();
    await button('确认停止服务执行').click();
    await expect(page.getByText('OFF',{exact:true})).toBeVisible();
    expect(commands.some(c=>c.type==='pa.status'&&c.stopRequestId===stop)).toBe(true);
    expect(commands.filter(c=>c.type==='pa.stop')).toHaveLength(1);
    await page.evaluate(()=>{
      const host=window as unknown as Window & {mount(mode:string):void;control:(c:ControlCommand)=>Promise<unknown>;release:()=>void};
      const port=host.control;
      host.control=async c=>{
        await new Promise<void>(resolve=>{host.release=resolve;});
        return port(c);
      };
      host.mount('local');
      Object.assign(host,{restore:()=>{host.control=port;}});
    });
    await page.waitForFunction(()=>Object.hasOwn(window,'release'));
    const before=commands.length;
    await page.evaluate(()=>{
      const host=window as unknown as Window & {mount(mode:string):void;restore():void};
      host.restore();
      host.mount('self-hosted');
    });
    await expect(page.getByText(/自托管待核对/)).toBeVisible();
    await page.evaluate(()=>(window as unknown as Window & {release():void}).release());
    await expect.poll(()=>commands.length).toBe(before+4);
    await page.evaluate(()=>(window as unknown as Window & {mount(mode:string):void}).mount('local'));
    await expect(page.getByText('本机已取消')).toBeVisible();
    await expect(page.getByLabel('选择 W41')).toBeDisabled();
    await button('另建关联事项 W41').click();
    await expect(page.getByText(/自托管待核对/)).toHaveCount(0);
    await button('断开连接').click();
    await expect.poll(()=>actions).toEqual(['stop-45','cancel-42','link-41','disconnect']);
    expect(await page.evaluate(()=>document.body.scrollWidth<=innerWidth)).toBe(true);
  }finally{await app.close();}
});
