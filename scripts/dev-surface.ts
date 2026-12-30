import {execFileSync, spawn, type ChildProcess} from 'node:child_process';
import {randomUUID} from 'node:crypto';
import {once} from 'node:events';
import {mkdtempSync,rmSync} from 'node:fs';
import {createConnection} from 'node:net';
import {tmpdir} from 'node:os';
import {basename,dirname,join,resolve} from 'node:path';
import {createInterface} from 'node:readline';
import {setTimeout as sleep} from 'node:timers/promises';
import type {Page} from 'playwright';
import {z} from 'zod';
import {servicePipeName} from '../apps/service/protocol.ts';

// This ID only locates the development pipe. The server checks the Windows account.
const devId='bc09866d-f86c-4da4-b30f-ef6e11c6e10e';
const target=z.enum(['api','desktop','b','c','mobile']).parse(process.argv[2]);
const access=z.object({port:z.number().int().min(1).max(65535),token:z.string().uuid(),
  frontendPort:z.number().int().min(5173).max(5175).optional()});
const env:Record<string,string>={};
for(const key of ['PATH','SystemRoot','COMSPEC','PATHEXT','TEMP','TMP','WINDIR','USERPROFILE','HOME','LOCALAPPDATA','APPDATA']){
  if(process.env[key])env[key]=process.env[key]!;
}
const stop=new Promise<void>(resolve=>{
  process.once('SIGINT',()=>resolve());
  process.once('SIGTERM',()=>resolve());
});

async function runApi(root:string){
  let container:string|undefined, api:ChildProcess|undefined;
  const password=randomUUID();
  function docker(...args:string[]){
    return execFileSync('docker',args,{encoding:'utf8',windowsHide:true,env:{...process.env,POSTGRES_PASSWORD:password}}).trim();
  }
  console.log('正在启动本机联调 API。数据仅在本次运行中保留。');
  try {
    try { docker('info','--format','{{.ServerVersion}}'); }
    catch {
      console.log('正在启动 Docker Desktop…');
      docker('desktop','start','--timeout','120');
    }
    container=docker('run','--rm','-d','--tmpfs','/var/lib/postgresql/data','-p','127.0.0.1::5432',
      '-e','POSTGRES_PASSWORD','postgres:17');
    const port=docker('port',container,'5432/tcp').match(/^127\.0\.0\.1:(\d+)$/)?.[1];
    if(!port)throw Error('无法确定临时数据库端口');
    for(let attempt=0;;attempt++){
      try{docker('exec',container,'pg_isready','-h','127.0.0.1','-U','postgres');break}
      catch(error){if(attempt>=40)throw error;await sleep(500)}
    }
    api=spawn('bun',['--no-env-file','scripts/dev-web-api.ts',root,port,devId],{
      env:{...env,POSTGRES_PASSWORD:password},stdio:['ignore','inherit','inherit','ipc'],windowsHide:true});
    const exited=once(api,'exit');
    await Promise.race([
      once(api,'message'),
      exited.then(()=>{throw Error('Web API 启动失败')}),
      sleep(60000,undefined,{ref:false}).then(()=>{throw Error('等待 Web API 超时')}),
    ]);
    console.log('Web API 已就绪。请在其他终端按需启动各端。按 Ctrl+C 停止并清理临时数据。');
    if(await Promise.race([stop,exited]))throw Error('Web API 已意外退出');
  } finally {
    if(api?.connected){
      const exit=once(api,'exit');
      api.disconnect();
      await Promise.race([exit,sleep(5000,undefined,{ref:false})]);
      if(api.exitCode===null&&api.signalCode===null)api.kill();
    }
    if(container)docker('rm','-f',container);
  }
}

async function connectApi(){
  const socket=createConnection(servicePipeName(devId));
  socket.setTimeout(8000,()=>socket.destroy(Error('timeout')));
  try {
    await once(socket,'connect');
    const lines=createInterface({input:socket});
    socket.write(JSON.stringify(target)+'\n');
    const {value}=await lines[Symbol.asyncIterator]().next();
    if(!value)throw Error('未收到联调会话');
    return access.parse(JSON.parse(value));
  } catch {
    throw Error('无法连接本机联调服务。先运行 bun --no-env-file run dev:api，等待 Web API 已就绪。');
  } finally {socket.destroy()}
}

async function runClient(root:string){
  const {port,frontendPort,token}=await connectApi();
  const origin='http://127.0.0.1:'+(frontendPort??port);
  const cookie={url:origin.replace('http:','https:')+'/',name:'__Host-flowmate',value:token,secure:true,httpOnly:true};
  const {_electron,chromium,devices}=await import('playwright');
  if(target==='desktop'){
    const desktop=await _electron.launch({executablePath:resolve('node_modules/electron/dist/electron.exe'),
      args:[resolve('out/main/index.js')],env:{...env,FLOWMATE_TEST_MODE:'1',
        FLOWMATE_TEST_USER_DATA_ROOT:join(root,'desktop'),FLOWMATE_OA_ORIGIN:origin}});
    try {
      const closed=new Promise<void>(done=>desktop.once('close',()=>done()));
      await desktop.evaluate(async({session},value)=>session.defaultSession.cookies.set(value),cookie);
      const page=await desktop.firstWindow();
      await page.getByRole('button',{name:'快捷指令'}).waitFor({timeout:20000});
      if(!await page.evaluate(async()=> (await window.approvalQuery?.())?.scope))throw Error('桌面端未绑定工作区');
      console.log('Electron 已连接财务工作区');
      if(process.argv.includes('--check'))await verifySurface(page);
      else await Promise.race([stop,closed]);
    } finally {await desktop.close()}
    return;
  }
  if(!frontendPort)throw Error('未分配前端端口');
  process.env.FLOWMATE_WEB_API_PORT=String(port);
  const {createServer}=await import('vite');
  const vite=await createServer({root:'apps/web',envFile:false,cacheDir:join(root,'vite'),
    server:{host:'127.0.0.1',port:frontendPort,strictPort:true}});
  try {
    await vite.listen();
    // Let the terminal close Vite and its cache before the process exits.
    const browser=await chromium.launch({channel:'chrome',headless:false,env,handleSIGINT:false,handleSIGTERM:false});
    try {
      const page=await browser.newPage(target==='mobile'?{...devices['Pixel 7'],viewport:{width:390,height:844},deviceScaleFactor:2}
        :{viewport:{width:1440,height:930}});
      const closed=new Promise<void>(done=>page.once('close',()=>done()));
      await page.context().addCookies([cookie]);
      const endpoint=target==='b'?'/api/v1/ledger':'/api/v1/me/todos';
      const [result]=await Promise.all([page.waitForResponse(r=>new URL(r.url()).pathname===endpoint),
        page.goto(origin+'/'+target+'/')]);
      if(!result.ok()||!Array.isArray((await result.json()).items))throw Error(target+' 业务数据不可用');
      await page.getByRole('heading',{level:1,name:target==='b'?'工作台':'我的待办',exact:true}).waitFor();
      console.log(target,page.url(),endpoint,result.status());
      if(process.argv.includes('--check'))await verifySurface(page);
      else await Promise.race([stop,closed]);
    } finally {await browser.close()}
  } finally {await vite.close()}
}

// Run the optional cross-client check with C first. Only the C client creates test records.
async function verifySurface(page:Page){
  const purpose='本机联调 · 跨端草稿';
  if(target==='desktop'){
    await page.getByRole('button',{name:'快捷指令'}).click();
    await page.getByRole('button',{name:'OA 审批',exact:true}).click();
  }else await page.goto(new URL('oa',page.url()).href);
  await page.getByText('本机联调 · 差旅报销',{exact:false}).first().waitFor();
  if(target==='c'){
    await page.getByRole('button',{name:/新申请/}).click();
    await page.getByRole('button',{name:/事项 42/}).click();
    await page.getByRole('button',{name:'填写申请'}).click();
    await page.getByLabel('报销事由').fill(purpose);
    const saved=page.waitForResponse(r=>r.url().endsWith('/oa/drafts')&&r.request().method()==='POST');
    await page.getByRole('button',{name:'保存草稿'}).click();
    const receipt=await saved;
    if(receipt.status()!==201)throw Error('保存草稿失败 '+receipt.status());
    const {claimId,sessionId}=await receipt.json();
    if(!claimId||!sessionId)throw Error('草稿未关联会话');
    await page.goto(new URL('/c/workspace',page.url()).href);
    await page.getByLabel('目录名称').fill('跨端联调');
    await page.getByRole('button',{name:'新建文件夹'}).click();
    await page.getByText('跨端联调',{exact:true}).first().waitFor();
    await page.getByRole('button',{name:'新建会话',exact:true}).click();
    await page.getByLabel('会话标题').fill('联调会话');
    await page.getByRole('dialog',{name:'会话操作'}).getByRole('button',{name:'确认',exact:true}).click();
    await page.getByRole('button',{name:'联调会话',exact:true}).waitFor();
    console.log('草稿已保存，个人会话已创建');
    return;
  }
  await page.getByText(purpose,{exact:false}).first().waitFor();
  console.log(target,'已读取 C 端保存的草稿');
  if(target==='desktop')return;
  await page.goto(new URL('/'+target+'/workspace',page.url()).href);
  if(target==='mobile'){
    await page.getByRole('button',{name:/^跨端联调 1 个会话/}).tap();
    await page.getByRole('button',{name:'联调会话',exact:true}).tap();
    await page.waitForURL('**/mobile/assistant');
  }else{
    await page.getByText('月末复核',{exact:true}).first().waitFor();
    if(await page.getByText('跨端联调',{exact:true}).count())throw Error('个人目录泄漏');
  }
}

const root=mkdtempSync(join(tmpdir(),target==='api'?'flowmate-scope-':'flowmate-dev-'));
try{
  if(target==='api')await runApi(root);
  else await runClient(root);
} finally {
  if(dirname(resolve(root))!==resolve(tmpdir())||!/^flowmate-(scope|dev)-[\w-]+$/.test(basename(root)))throw Error('临时路径不匹配');
  rmSync(root,{recursive:true,force:true,maxRetries:4});
}
