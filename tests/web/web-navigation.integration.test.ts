import { test, expect } from 'bun:test';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { chromium } from 'playwright';
import { mkdtempSync } from '../support/resources.ts';
import { resolveEntry, menus } from '../../apps/web/src/navigation/entries.ts';

test('routing cannot promote an applicant to finance or activate unknown routes', () => {
  expect(resolveEntry('b', ['applicant'], 'team')).toEqual({ view: null, canEnter: false, returnTo: '/c/' });
  expect(resolveEntry('b', ['finance'], 'team').canEnter).toBe(true);
  expect(resolveEntry('mobile', ['applicant'], 'account').canEnter).toBe(true);
  expect(resolveEntry('c', ['applicant'], 'unknown').view).toBeNull();
  expect(resolveEntry('b', [], 'team').canEnter).toBe(false);
  for (const menu of Object.values(menus)) expect(new Set(menu.map(item => item.key)).size).toBe(menu.length);
});

test('one build checks identity before navigation and isolates reading settings', async () => {
  const dist = mkdtempSync(join(tmpdir(), 'flowmate-web-'));
  const build = Bun.spawn(['node', 'node_modules/vite/bin/vite.js', 'build', 'apps/web', '--outDir', dist], {
    stdout: 'ignore', stderr: 'inherit',
  });
  expect(await build.exited).toBe(0);
  let role = 'finance';
  const api: string[] = [];
  const server = Bun.serve({ hostname: '127.0.0.1', port: 0, fetch(req) {
    const path = new URL(req.url).pathname;
    if (path.startsWith('/api/')) {
      api.push(req.method + ' ' + path);
      if (path !== '/api/v1/me') return new Response(null, { status: 404 });
      if (!role) return new Response(null, { status: 401 });
      return Response.json({ userId: role, orgId: 'synthetic', roles: [role], expiresAt: new Date(Date.now() + 60000) });
    }
    if (/^\/assets\/[\w.-]+$/.test(path)) return new Response(Bun.file(join(dist, path)));
    return new Response(Bun.file(join(dist, 'index.html')));
  } });
  try {
    const browser = await chromium.launch({ channel: 'chrome' });
    try {
      const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, hasTouch: true });
      page.setDefaultTimeout(3000);
      const visit = (path: string) => page.goto(server.url.origin + path);
      const heading = (name: string) => page.getByRole('heading', { level: 1, name, exact: true }).waitFor();
      let permission = true;
      await page.route('**/api/**',route=>route.fulfill({status:404,json:{}}));
      await page.route('**/api/v1/me', route => route.fulfill({
        headers:{'X-Flowmate-CSRF':'test','X-Flowmate-Workspace':'selected'},
        json:{userId:'u',orgId:'org',roles:[role],expiresAt:new Date(Date.now()+60000).toISOString()},
      }));
      const row={claimId:'A71',invoiceId:'71',sessionId:'session71',purpose:'出差报销',state:'PENDING',
        workId:'41',revision:1,stateSeq:1,amountMinor:10000,provider:'feishu',instanceId:'FS71',history:[]};
      await page.route('**/api/v2/workspaces/selected/oa/**',route=>{
        if(!permission)return route.fulfill({status:403,json:{}});
        const path=new URL(route.request().url()).pathname;
        if(path.endsWith('/drafts/sources'))return route.fulfill({json:{items:[{
          invoiceId:'91',workId:'42',itemId:'8',dispositionRequestId:'accepted-91',provider:'dingtalk'
        }],next:null}});
        return route.fulfill({json:path.endsWith('/claims')?{items:[row],next:null}:row});
      });
      await page.route('**/api/v1/works/41',route=>route.fulfill({json:{work:{workId:41,revision:2},items:[{itemId:7,document:{id:71,version:'v1'}}]}}));
      await page.route('**/api/v2/workspaces/selected/invoices/71/trace',route=>route.fulfill({json:{workId:'41',itemId:'7',stateSeq:1}}));
      await page.route('**/api/v1/me/works/41',route=>route.fulfill({json:{
        items:[{itemId:7,document:{id:71,version:'v1'},state:'disposed'}],next:null}}));
      await visit('/b/team');
      await heading('团队管理');
      const identityControls = /登录|注册|退出|切换组织|切换账号/;
      expect(await page.locator('body').ariaSnapshot()).not.toMatch(identityControls);
      expect(await page.locator('body').innerText()).not.toMatch(identityControls);
      await page.getByRole('button',{name:'OA 审批',exact:true}).click();
      await page.getByRole('button',{name:'查看申请 A71'}).click();
      await page.getByText('FS71',{exact:true}).waitFor();
      const source = page.getByRole('button',{name:'查看持续事项'});
      await source.focus();
      for (const width of [723,724,1200]) {
        await page.setViewportSize({width,height:900});
        await page.locator(width<724?'.mobile-workspace':'.work-nav').waitFor();
        expect(await page.getByText('FS71',{exact:true}).isVisible()).toBe(true);
        expect(await source.evaluate(el=>el===document.activeElement)).toBe(true);
      }
      for (const colorScheme of ['dark','light'] as const) {
        await page.emulateMedia({colorScheme});
        await page.getByRole('button',{name:colorScheme==='dark'?'切换浅色模式':'切换深色模式'}).waitFor();
      }
      await page.getByRole('button',{name:'查看持续事项'}).click();
      await page.getByText('持续事项 41 · 版本 2 · 共 1 项').waitFor();
      role='applicant';
      for(const surface of ['c','mobile']){
        await page.setViewportSize({width:surface==='mobile'?390:1400,height:844});
        await visit('/'+surface+'/oa?workspaceId=other');
        await page.getByRole('button',{name:'＋ 新申请'}).click();
        const create=page.getByRole('dialog',{name:'新建报销申请'});
        const write=create.getByRole('button',{name:'填写申请'});
        expect(await write.isDisabled()).toBe(true);
        await create.getByRole('button',{name:/原票 91/}).click();
        await write.click();
        if(surface==='mobile')await page.getByRole('button',{name:'核对申请'}).click();
        await page.getByLabel('报销事由').fill('核对出差报销');
        await create.getByRole('button',{name:'取消'}).click();
        expect(await page.getByRole('button',{name:'＋ 新申请'}).evaluate(el=>el===document.activeElement)).toBe(true);
        await page.getByRole('button',{name:'已驳回',exact:true}).click();
        await page.getByText('本页暂无可查看的申请。').waitFor();
        await page.getByRole('button',{name:'审批中',exact:true}).click();
        await page.getByRole('button',{name:/出差报销/}).click();
        await page.getByRole('button',{name:'原会话 session71'}).click();
        await page.getByRole('dialog',{name:'审批会话'}).getByText('A71 · v1').waitFor();
        await page.keyboard.press('Escape');
        await page.getByText(/持续事项 41/).waitFor();
        await page.getByRole('button',{name:'查看原件'}).click();
        await page.getByText('原票 71 · 事项 41 · 票项 7').waitFor();
        await page.getByRole('button',{name:'打开原件 71 · v1'}).waitFor();
        await page.getByRole('button',{name:'返回审批'}).click();
        expect(await page.getByRole('button',{name:'查看原件'}).evaluate(el=>el===document.activeElement)).toBe(true);
        await page.getByText(/持续事项 41/).waitFor();
        permission=false;
        await page.getByRole('button',{name:'刷新',exact:true}).click();
        await page.getByText(/无权查看/).waitFor();
        expect(await page.locator('body').innerText()).not.toContain('出差报销');
        permission=true;
      }
      await page.unrouteAll({behavior:'wait'});
      expect(api).toHaveLength(0);
      role='finance';
      await page.setViewportSize({width:1440,height:900});
      await visit('/b/team');
      await heading('团队管理');
      expect(await page.evaluate(() => 'flowmate' in window)).toBe(false);
      await page.reload();
      await heading('团队管理');
      role = 'applicant';
      await page.evaluate(() => window.dispatchEvent(new Event('flowmate:session-change')));
      await heading('无法打开页面');
      await page.setViewportSize({ width: 1680, height: 960 });
      expect(await page.locator('body').innerText()).not.toContain('团队管理');
      await page.getByRole('link', { name: '返回工作台' }).click();
      await heading('我的待办');
      await page.getByRole('button', { name: '我的事项', exact: true }).click();
      await heading('我的事项');
      await page.goBack();
      await heading('我的待办');
      await visit('/c/unknown');
      await heading('无法打开页面');
      await page.setViewportSize({ width: 360, height: 800 });
      await visit('/c/');
      await page.getByRole('button', { name: '全部功能' }).tap();
      await page.getByRole('dialog').getByText('我的事项', { exact: true }).tap();
      await heading('我的事项');
      expect(await page.evaluate(() => document.activeElement?.tagName)).toBe('H1');
      await visit('/mobile/');
      await heading('我的待办');
      await page.evaluate(() => {
        localStorage.setItem('synthetic-history', 'Answer 71');
        localStorage.setItem('synthetic-memory-grants', '0');
      });
      await page.getByRole('button', { name: '我的', exact: true }).tap();
      await page.getByRole('button', { name: '深色' }).tap();
      await page.getByRole('switch').tap();
      await page.reload();
      await heading('我的');
      expect(await page.getByRole('switch').isChecked()).toBe(true);
      expect(await page.locator('.fm-frame').getAttribute('data-theme')).toBe('dark');
      expect(await page.evaluate(() => [localStorage.getItem('synthetic-history'), localStorage.getItem('synthetic-memory-grants')]))
        .toEqual(['Answer 71', '0']);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360);
      const folders=[{id:1,name:'月末复核',rev:1,sessionCount:1},{id:2,name:'项目票据',rev:1,sessionCount:1}];
      let memory='',writes=0;
      await page.route('**/api/v1/me',route=>route.fulfill({headers:{'X-Flowmate-CSRF':'test'},
        json:{userId:role,orgId:'synthetic',roles:[role],expiresAt:new Date(Date.now()+60000).toISOString()}}));
      await page.route('**/api/v1/me/folders/*/sessions?*',route=>route.fulfill({json:{items:[],next:null}}));
      await page.route('**/api/v1/me/folders**',route=>route.fulfill({json:{items:folders,next:null}}));
      await page.route('**/api/v1/me/folders/*/memory-policy',route=>route.fulfill({json:{
        enabled:true,allowRecall:true,providerForNewSessions:'native',rev:1
      }}));
      await page.route('**/api/v1/me/folders/*/memories**',route=>{
        const req=route.request();
        if(req.method()==='POST'){
          writes++;
          if(req.headers()['x-flowmate-csrf']!=='test'||!req.headers()['idempotency-key']||!req.postDataJSON().confirmed)
            return route.fulfill({status:403,json:{}});
          memory=req.postDataJSON().text;
          return route.fulfill({status:201,json:{}});
        }
        return route.fulfill({json:{items:memory&&req.url().includes('/folders/1/')?[
          {memoryId:7,rev:1,text:memory,source:{kind:'manual'},consentAt:'2026-12-22T00:00:00Z'}
        ]:[],next:null}});
      });
      const action=(name:string)=>page.getByRole('button',{name,exact:true});
      await visit('/mobile/memory');
      await page.getByLabel('偏好内容').fill('先显示总额');
      await page.getByLabel('仅在本人的当前文件夹中跨会话使用').check();
      await action('确认保存偏好').tap();
      await action('取消').tap();
      expect(writes).toBe(0);
      await action('确认保存偏好').tap();
      await action('确认保存').tap();
      await page.getByText('先显示总额',{exact:true}).waitFor();
      expect(writes).toBe(1);
      await action('项目票据 1 个会话').tap();
      await page.getByText('没有可见偏好。').waitFor();
      expect(await page.getByText('先显示总额',{exact:true}).count()).toBe(0);
      await page.route('**/api/v1/me/folders/1?confirm=true',route=>{
        if(route.request().method()!=='DELETE')return route.abort();
        folders.shift();writes++;
        return route.fulfill({json:{operationId:'cleanup-1'}});
      });
      await page.route('**/api/v1/me/cleanup/cleanup-1',route=>route.fulfill({json:{operationId:'cleanup-1',state:'done',remaining:0}}));
      await visit('/mobile/workspace');
      await action('删除文件夹').tap();
      await action('关闭').tap();
      expect(writes).toBe(1);
      await action('删除文件夹').tap();
      await action('确认删除').tap();
      await page.getByText(/清理完成/).waitFor();
      expect(writes).toBe(2);
      expect(await action('月末复核 1 个会话').count()).toBe(0);
      await page.unrouteAll({behavior:'wait'});
      await visit('/b/team?role=finance');
      await heading('无法打开页面');
      role = 'finance';
      await visit('/b/account');
      expect(await page.getByRole('switch').isChecked()).toBe(false);
      role = '';
      await page.reload();
      await heading('工作区访问受限');
      expect(await page.locator('body').ariaSnapshot()).not.toMatch(identityControls);
      expect(await page.getByRole('switch').count()).toBe(0);
      role = 'finance';
      await page.getByRole('button', { name: '重新检查' }).click();
      await heading('我的');
      role = '';
      await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
      await heading('工作区访问受限');
      expect(await page.getByRole('switch').count()).toBe(0);
      expect(await page.title()).not.toContain('我的');
      role = 'applicant';
      await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })));
      await heading('无法打开页面');
      expect(api.every(call => call === 'GET /api/v1/me')).toBe(true);
    } finally { await browser.close(); }
  } finally { await server.stop(true); }
}, 30000);
