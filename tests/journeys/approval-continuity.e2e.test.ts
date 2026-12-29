import {test,expect} from '@playwright/test';
import {_electron,chromium,type Page} from 'playwright';
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {cleanupResources,closeDesktopFixture,createHttpProvider,mkdtemp} from '../support/resources.ts';
import {z} from 'zod';

test.afterEach(cleanupResources);
test.skip(!process.env.FM_TEST_DB,'Requires an isolated approval database');
const row=z.object({claimId:z.string().uuid(),sessionId:z.string().uuid(),revision:z.number(),instanceId:z.string(),
  provider:z.enum(['feishu','dingtalk']),workId:z.string(),amountMinor:z.number(),history:z.array(z.unknown())}).passthrough();

test('four clients read separate equal-value approvals from the verified projection',async()=>{
  test.setTimeout(100000);
  const output=execFileSync('bun',['--no-env-file','test','--timeout','30000','./tests/oa/projection.integration.test.ts'],{
    encoding:'utf8',env:{...process.env,FM_APPROVAL_JOURNEY:'1'},windowsHide:true});
  const payload=output.split(/\r?\n/).find(line=>line.startsWith('JOURNEY '));
  if(!payload)throw Error('Missing verified projections');
  const {workspaceId,rows}=z.object({workspaceId:z.string().uuid(),rows:z.array(row).length(3)}).parse(JSON.parse(payload.slice(8)));
  const original=rows.find(r=>r.workId==='98'),revised=rows.find(r=>r.workId==='102');
  if(!original||!revised)throw Error('Missing the two original expenses');
  expect(original).toMatchObject({amountMinor:128600,revision:1,instanceId:'FS-831'});
  expect(revised).toMatchObject({amountMinor:128600,revision:2,instanceId:'FS-840-v2'});
  expect(original.sessionId).not.toBe(revised.sessionId);
  const writes:string[]=[];
  // Present only the database projections. Never route a browser request to a platform.
  const server=await createHttpProvider(async request=>{
    const url=new URL(request.url),path=url.pathname;
    if(request.method!=='GET'){writes.push(path);return new Response(null,{status:405})}
    if(path==='/api/v1/me')return Response.json({userId:'applicant',orgId:'org',roles:['finance','applicant'],
      expiresAt:new Date(Date.now()+90000).toISOString()},{headers:{'X-Flowmate-CSRF':'fixture','X-Flowmate-Workspace':workspaceId}});
    const base='/api/v2/workspaces/'+workspaceId+'/oa/';
    if(path===base+'claims'){
      const provider=url.searchParams.get('provider');
      return Response.json({items:rows.filter(r=>!provider||provider===r.provider),next:null});
    }
    for(const item of rows){
      if(path===base+'claims/'+item.claimId)return Response.json(item);
      if(path===base+'sessions/'+item.sessionId+'/claim')return Response.json(item);
    }
    if(path.startsWith('/api/'))return new Response(null,{status:404});
    const asset=/^\/assets\/[\w.-]+$/.test(path)?path.slice(1):'index.html';
    let mime='text/html';
    if(asset.endsWith('.js'))mime='application/javascript';
    if(asset.endsWith('.css'))mime='text/css';
    return new Response(readFileSync(resolve('apps/web/dist',asset)),{headers:{'Content-Type':mime+';charset=utf-8'}});
  });
  const origin='http://127.0.0.1:'+server.port;
  const env:Record<string,string>={};
  for(const key of ['PATH','Path','SystemRoot','COMSPEC','PATHEXT','TEMP','TMP','WINDIR','USERPROFILE','HOME','LOCALAPPDATA','APPDATA']){
    if(process.env[key])env[key]=process.env[key]!;
  }
  async function ledger(page:Page){
    for(const item of rows){
      const card=page.locator('[data-claim="'+item.claimId+'"]');
      await expect(card).toContainText('v'+item.revision);
      await expect(card.locator('..')).toContainText(item.instanceId);
    }
    await expect(page.getByText('restricted opinion')).toHaveCount(0);
  }
  try{
    const root=await mkdtemp(join(tmpdir(),'approval-projection-'));
    const desktop=await _electron.launch({executablePath:resolve('node_modules/electron/dist/electron.exe'),
      args:[resolve('out/main/index.js')],env:{...env,FLOWMATE_TEST_MODE:'1',FLOWMATE_TEST_USER_DATA_ROOT:root,FLOWMATE_OA_ORIGIN:origin}});
    try{
      const page=await desktop.firstWindow();
      await page.getByRole('button',{name:'快捷指令'}).click({timeout:20000});
      await page.getByRole('button',{name:'OA 审批',exact:true}).click();
      await ledger(page);
    }finally{await closeDesktopFixture(desktop,root)}
    const browser=await chromium.launch({channel:'chrome',env});
    try{
      for(const surface of ['b','c','mobile']){
        const mobile=surface==='mobile';
        const page=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1440,height:930},isMobile:mobile,hasTouch:mobile});
        await page.goto(origin+'/'+surface+'/oa');
        await ledger(page);
        if(surface!=='b'){
          await page.locator('[data-claim="'+revised.claimId+'"]').click();
          await expect(page.getByText('修订 2',{exact:true})).toBeVisible();
          await expect(page.getByRole('button',{name:'原会话 '+revised.sessionId})).toBeVisible();
          await page.getByRole('button',{name:'返回申请列表'}).click();
          await ledger(page);
        }
        await page.close();
      }
      expect(writes).toEqual([]);
    }finally{await browser.close()}
  }finally{await server.stop()}
});
