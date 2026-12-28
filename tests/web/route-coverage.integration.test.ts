import { expect, test } from 'bun:test';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { chromium } from 'playwright';
import { mkdtempSync } from '../support/resources.ts';
import { menus, type Surface } from '../../apps/web/src/navigation/entries.ts';

test('direct Web entries expose their mounted content and reads without granting URL roles', async () => {
  const dist = mkdtempSync(join(tmpdir(), 'flowmate-entry-'));
  const build = Bun.spawn(['node', 'node_modules/vite/bin/vite.js', 'build', 'apps/web', '--outDir', dist],
    { stdout: 'ignore', stderr: 'inherit' });
  expect(await build.exited).toBe(0);
  let roles: string[] = [];
  let showTeamClaim = false;
  const identity = '/api/v1/me';
  const claims = '/api/v2/workspaces/demo/oa/claims';
  const folders = identity + '/folders';
  const assigned = [identity + '/todos', identity + '/works'];
  const server = Bun.serve({ hostname: '127.0.0.1', port: 0, fetch(request) {
    const path = new URL(request.url).pathname;
    if (request.method !== 'GET') return new Response(null, { status: 405 });
    if (path === identity) return Response.json({
      userId: 'synthetic', orgId: 'test', roles, expiresAt: new Date(Date.now() + 60000).toISOString(),
    }, { headers: { 'X-Flowmate-CSRF': 'fixture', 'X-Flowmate-Workspace': 'demo' } });
    if (path === claims && showTeamClaim) return Response.json({ items: [{
      claimId: 'team', provider: 'feishu', purpose: '隔离团队单', state: 'PENDING', amountMinor: 500, revision: 1,
      stateSeq: 1, instanceId: 'test-instance', workId: '41', invoiceId: '71',
    }], next: null });
    if ([claims, folders, ...assigned].includes(path)) return Response.json({ items: [], next: null });
    if (path.startsWith('/api/')) return new Response(null, { status: 404 });
    const asset = /^\/assets\/[\w.-]+$/.test(path) ? path : 'index.html';
    return new Response(Bun.file(join(dist, asset)));
  } });
  try {
    const browser = await chromium.launch({ channel: 'chrome' });
    try {
      const page = await browser.newPage();
      page.setDefaultTimeout(4000);
      const errors: string[] = [];
      page.on('pageerror', error => errors.push(error.message));
      const report = [];
      for (const surface of Object.keys(menus) as Surface[]) {
        roles = [surface === 'b' ? 'finance' : 'applicant'];
        await page.setViewportSize(surface === 'mobile' ? { width: 390, height: 844 } : { width: 1440, height: 930 });
        for (const { key, label } of menus[surface]) {
          const path = '/' + surface + '/' + key;
          await page.goto(server.url.origin + path);
          await page.getByRole('heading', { level: 1, name: label, exact: true }).waitFor();
          const content = page.locator('.work-content');
          const reads: string[] = [];
          let component = 'unavailable';
          // Assert known mounts individually. A newly implemented route may replace a placeholder.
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
          } else if (!await content.getByText('此功能尚未接入', { exact: true }).isVisible()) {
            component = 'new mount';
            expect((await content.innerText()).trim(), path).not.toBe(label);
          }
          const calls = await page.evaluate(() => performance.getEntriesByType('resource')
            .filter(entry => new URL(entry.name).pathname.startsWith('/api/'))
            .map(entry => ({ path: new URL(entry.name).pathname, ms: Math.round(entry.duration) })));
          if (component !== 'new mount') {
            expect(calls.map(call => call.path).sort(), path).toEqual([identity, ...reads].sort());
          }
          if (key === 'account') {
            const concise = content.getByRole('switch');
            const previous = await concise.isChecked();
            await concise.click();
            await page.reload();
            expect(await concise.isChecked(), path).toBe(!previous);
          }
          report.push({ path, label, component, calls });
        }
      }
      expect(new Set(report.map(row => row.path)).size).toBe(42);
      console.log('Controlled Web reads', JSON.stringify(report));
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
}, 30000);
