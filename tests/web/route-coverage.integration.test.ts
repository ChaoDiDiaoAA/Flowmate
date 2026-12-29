import { expect, test } from 'bun:test';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { chromium } from 'playwright';
import { mkdtempSync } from '../support/resources.ts';
import { menus, type Surface } from '../../apps/web/src/navigation/entries.ts';

const counts={b:16,c:11,mobile:15};
test('one Web build serves all 42 entries without granting URL roles', async () => {
  const dist = mkdtempSync(join(tmpdir(), 'flowmate-entry-'));
  const build = Bun.spawn(['node', 'node_modules/vite/bin/vite.js', 'build', 'apps/web', '--outDir', dist],
    { stdout: 'ignore', stderr: 'inherit' });
  expect(await build.exited).toBe(0);
  for(const surface of Object.keys(menus) as Surface[])await checkSurface(surface,dist);
},120000);

async function checkSurface(surface:Surface,dist:string){
  let roles: string[] = [];
  let showTeamClaim = false;
  let sessionPickerEnabled = false;
  let messageWrites=0;
  let historyVisible=true;
  const session={sessionId:98,rev:1,title:'核对票组',archived:false,updatedAt:'2026-12-20T00:00:00Z'};
  const identity = '/api/v1/me';
  const claims = '/api/v2/workspaces/demo/oa/claims';
  const folders = identity + '/folders';
  const assigned = [identity + '/todos', identity + '/works'];
  const server = Bun.serve({ hostname: '127.0.0.1', port: 0, fetch(request) {
    const path = new URL(request.url).pathname;
    if(request.method==='POST'&&path.endsWith('/messages'))messageWrites++;
    if (request.method !== 'GET') return new Response(null, { status: 405 });
    if (path === identity) return Response.json({
      userId: 'synthetic', orgId: 'test', roles, expiresAt: new Date(Date.now() + 60000).toISOString(),
    }, { headers: { 'X-Flowmate-CSRF': 'fixture', 'X-Flowmate-Workspace': 'demo' } });
    if (sessionPickerEnabled) {
      if (path===folders) return Response.json({items:[{id:1,name:'月末复核',rev:1,sessionCount:1}],next:null});
      if (path===folders+'/1/sessions') return Response.json({items:[session],next:null});
      if(path===folders+'/1/sessions/98/messages'){
        if(!historyVisible)return Response.json({},{status:403});
        return Response.json({items:[{messageId:71,sessionId:98,rev:1,role:'assistant',createdAt:session.updatedAt,
          model:'local',blocks:[{kind:'text',text:'原件第 1 版'}]}],next:null});
      }
      if (path===folders+'/1/sessions/98') return Response.json({session,provider:'native',referenceIds:[]});
    }
    if (path === claims && showTeamClaim) return Response.json({ items: [{
      claimId: 'team', provider: 'feishu', purpose: '隔离团队单', state: 'PENDING', amountMinor: 500, revision: 1,
      stateSeq: 1, instanceId: 'test-instance', workId: '41', invoiceId: '71',
    }], next: null });
    if (path==='/api/v1/model-profiles') return Response.json({items:[
      {purpose:new URL(request.url).searchParams.get('purpose'),model:'local',profile:'approved',rev:1}]});
    if (path==='/api/v1/prompts/invoice/versions')return Response.json({items:[{rev:1,version:'v1',body:'核对票据。'}],next:null});
    if (path==='/api/v1/extensions')return Response.json({items:[
      {extensionId:'invoice',enabled:true,rev:1,instanceId:'51000000-1000-4111-8111-000000000007',state:'running'}],next:null});
    const evaluation={executionId:'E-40',rev:5,datasetId:'tickets',datasetVersion:2,runner:'local',runnerVersion:4,
      scorer:'judge',scorerVersion:8,scoringVersion:1,state:'completed'};
    if(path==='/api/v1/evaluations')return Response.json({items:[evaluation],next:null});
    if(path==='/api/v1/evaluations/E-40')return Response.json({evaluation,gate:'passed',saved:true,
      metrics:[{name:'trialsPassed',value:1,state:'scored',numerator:40,denominator:40,unit:'trials',coverage:1,direction:'higher'}],details:[]});
    if (path==='/api/v1/ledger') return Response.json({
      totals:{currency:'CNY',invoice:'113.00',tax:'13.00',candidate:'0.00',deliverable:'0.00'},
      items:[{jobId:11,candidateId:null,invoice:'113.00',tax:'13.00',deliverable:'0.00'}],next:null,
    });
    if ([claims, folders, ...assigned,'/api/v1/activity','/api/v1/works','/api/v1/documents',
      '/api/v1/me/results','/api/v1/skills','/api/v1/research'].includes(path)) return Response.json({ items: [], next: null });
    if (path.startsWith('/api/')) return new Response(null, { status: 404 });
    const asset = /^\/assets\/[\w.-]+$/.test(path) ? path : 'index.html';
    return new Response(Bun.file(join(dist, asset)));
  } });
  try {
    const browser = await chromium.launch({ channel: 'chrome' });
    try {
      const page = await browser.newPage({isMobile:surface==='mobile',hasTouch:surface==='mobile'});
      page.setDefaultTimeout(4000);
      const errors: string[] = [];
      page.on('pageerror', error => errors.push(error.message));
      const report = [];
      roles = [surface === 'b' ? 'finance' : 'applicant'];
      await page.setViewportSize(surface === 'mobile' ? { width: 390, height: 844 } : { width: 1440, height: 930 });
      for (const { key, label } of menus[surface]) {
        const path = '/' + surface + '/' + key;
        await page.goto(server.url.origin + path);
        await page.getByRole('heading', { level: 1, name: label, exact: true }).waitFor();
        const content = page.locator('.work-content');
        const reads: string[] = [];
        let component: string;
        let checkReads = true;
        if (key === 'oa') {
          component = 'ApprovalWorkspace';
          reads.push(claims);
          await content.getByText(/暂无匹配的审批记录|本页暂无可查看的申请/).waitFor();
        } else if (key === 'workspace') {
          component = 'FolderPanel';
          reads.push(folders);
          await content.getByText(/还没有文件夹/).waitFor();
        } else if (surface !== 'b' && ['todos', 'matters', 'supplement', 'process'].includes(key)) {
          component = 'WorkHandoff';
          reads.push(...assigned);
          await content.getByText('暂无待办', { exact: true }).waitFor();
        } else if (key === 'account') {
          component = 'Preferences';
          await content.getByRole('switch').waitFor();
        } else if (key === 'assistant') {
          component = 'SessionAssistant';
          await page.getByText('请先在工作区打开会话。', { exact: true }).waitFor();
        } else {
          const targets:Record<string,string> = {
            home: '.business199 .qbill', library: surface==='b'?'input[aria-label="搜索资料"]':'[aria-label="本人办理范围"]',
            invoices: surface==='b'?'input[aria-label="事项编号"]':'[aria-label="本人办理范围"]',
            work: 'input[aria-label="搜索事项号"]', team: '.task-summary button',
            research:'input[aria-label="研究编号"]', memory:'.task-actions button',
            models:'.resources [role="alert"]', evaluation:'.resources [role="alert"]',
            extensions:'.resources [role="alert"]', prompts:'.resources [role="alert"]',
            runs:'input[aria-label="筛选记录"]', history:'input[aria-label="筛选记录"]',
            skills:'[aria-label="搜索技能"]', review:'[aria-label="本人办理范围"]',
            original:'[aria-label="本人办理范围"]',result:'.task-actions button',
          };
          const target=targets[key];
          if(!target) throw Error('Missing route assertion for '+path);
          component=target;
          await content.locator(target).first().waitFor();
          checkReads=false;
        }
        expect(await content.getByText('此功能尚未接入').count(),path).toBe(0);
        expect(await content.evaluate(el=>el.scrollWidth-el.clientWidth),path).toBeLessThanOrEqual(1);
        const calls = await page.evaluate(() => performance.getEntriesByType('resource')
          .filter(entry => new URL(entry.name).pathname.startsWith('/api/'))
          .map(entry => ({ path: new URL(entry.name).pathname, ms: Math.round(entry.duration) })));
        if (checkReads) {
          expect(calls.map(call => call.path).sort(), path).toEqual([identity, ...reads].sort());
        }
        if (key === 'account') {
          const concise = content.getByRole('switch');
          const previous = await concise.isChecked();
          await concise.click();
          await page.reload();
          expect(await concise.isChecked(), path).toBe(!previous);
        }
        if (path==='/b/home') {
          await page.getByRole('button',{name:'＋ 新对话',exact:true}).click();
          const picker=page.getByRole('dialog',{name:'选择工作区会话'});
          await picker.getByText(/还没有文件夹/).waitFor();
          await picker.getByRole('button',{name:'关闭'}).click();
        }
        if (path==='/mobile/assistant') {
          sessionPickerEnabled=true;
          const button=(name:string)=>page.getByRole('button',{name,exact:true});
          await page.locator('.phone-assistant-header .assistant-location').tap();
          await page.getByRole('button',{name:'核对票组',exact:true}).tap();
          await page.waitForURL('**/mobile/assistant');
          await page.locator('.phone-assistant-header .assistant-location').tap();
          await page.waitForURL('**/mobile/workspace');
          await page.getByText('当前会话 S98',{exact:true}).waitFor();
          await page.getByRole('button',{name:'核对票组',exact:true}).tap();
          await page.waitForURL('**/mobile/assistant');
          await button('＋ 新对话').click();
          const picker=page.getByRole('dialog',{name:'选择工作区会话'});
          await picker.getByRole('button',{name:'月末复核 1 个会话',exact:true}).click();
          await picker.getByRole('button',{name:'核对票组',exact:true}).click();
          await button('填入示例').click();
          const draft=page.getByLabel('消息',{exact:true});
          expect(await draft.inputValue()).toContain('对应原件');
          await draft.fill('保留待办 71 的草稿');
          await button('回答历史').tap();
          const history=page.getByRole('dialog',{name:'已保存的回答'});
          await history.getByText('原件第 1 版').waitFor();
          historyVisible=false;
          await history.getByRole('button',{name:'重新读取'}).tap();
          await history.getByText('记录或来源已不可见。').waitFor();
          expect(await history.getByText('原件第 1 版').count()).toBe(0);
          await history.getByRole('button',{name:'关闭'}).tap();
          await button('关闭助手').click();
          await page.getByRole('navigation',{name:'主要功能'}).getByRole('button',{name:'助手'}).click();
          expect(await draft.inputValue()).toBe('保留待办 71 的草稿');
          expect(messageWrites).toBe(0);
          roles=[];
          await page.evaluate(()=>window.dispatchEvent(new Event('flowmate:session-change')));
          await page.getByRole('heading',{name:'无法打开页面'}).waitFor();
          expect(await page.getByLabel('消息',{exact:true}).count()).toBe(0);
          expect(await page.locator('body').innerText()).not.toContain('保留待办 71 的草稿');
          expect(messageWrites).toBe(0);
          roles=['applicant'];
          sessionPickerEnabled=false;
        }
        const start=performance.now();
        await page.reload();
        await page.getByRole('heading',{level:1,name:label,exact:true}).waitFor();
        await content.locator(':scope > :visible').first().waitFor();
        if(component==='WorkHandoff')await content.getByText('暂无待办',{exact:true}).waitFor();
        if(component==='Preferences')await content.getByRole('switch').waitFor();
        expect(await content.getByText('此功能尚未接入').count(),path).toBe(0);
        report.push({path,label,component,calls,restoredMs:Math.round(performance.now()-start)});
      }
      expect(new Set(report.map(row => row.path)).size).toBe(counts[surface]);
      console.log('Controlled Web reads', JSON.stringify(report));
      expect(errors).toEqual([]);
      if(surface!=='b')return;
      roles=['finance','evaluator','configurator'];
      for(const route of ['models','prompts','evaluation','extensions']){
        await page.goto(server.url.origin+'/b/'+route);
        if(route==='models')await page.getByRole('combobox',{name:'模型',exact:true}).selectOption('approved');
        if(route==='prompts'){
          await page.getByText('编辑票据初审',{exact:true}).click();
          await page.getByRole('textbox',{name:'草稿'}).waitFor();
          expect(await page.getByRole('textbox',{name:'草稿'}).inputValue()).toBe('核对票据。');
        }
        if(route==='evaluation')await page.locator('.evaluation-summary').waitFor();
        if(route==='extensions')await page.locator('button.extension-row').waitFor();
        expect(await page.locator('.resources [role=alert]').count()).toBe(0);
      }
      expect(errors).toEqual([]);
      roles = ['finance'];
      showTeamClaim = true;
      await page.goto(server.url.origin + '/b/oa');
      await page.getByText('隔离团队单').waitFor();
      roles = [];
      await page.goto(server.url.origin + '/b/team?role=finance');
      await page.getByRole('heading', { name: '无法打开页面' }).waitFor();
      expect(await page.getByText('隔离团队单').count()).toBe(0);
      expect(await page.locator('.work-content, .work-nav, .oa-ledger').count()).toBe(0);
      expect(await page.evaluate(() => performance.getEntriesByType('resource')
        .map(entry => new URL(entry.name).pathname).filter(path => path.startsWith('/api/')))).toEqual([identity]);
      roles = ['applicant'];
      await page.goto(server.url.origin + '/c/todos');
      await page.getByText('暂无待办', { exact: true }).waitFor();
      expect(errors).toEqual([]);
    } finally { await browser.close(); }
  } finally { server.stop(true); }
}
