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
      await visit('/b/team?role=finance');
      await heading('无法打开页面');
      role = 'finance';
      await visit('/b/account');
      expect(await page.getByRole('switch').isChecked()).toBe(false);
      role = '';
      await page.reload();
      await heading('请先登录');
      expect(api.every(call => call === 'GET /api/v1/me')).toBe(true);
    } finally { await browser.close(); }
  } finally { await server.stop(true); }
}, 30000);
