import { test, expect } from '@playwright/test';
import { baselineErrors, showcase } from '../support/finance-scenarios.ts';

test.use({ channel: 'chrome' });
for (const surface of ['desktop', 'b', 'c', 'mobile'] as const) {
  test(surface + ' keeps equal totals bound to separate source documents', async ({ page }, info) => {
    await page.setViewportSize(surface === 'mobile' ? { width: 390, height: 844 } : { width: 1440, height: 930 });
    const demo = await showcase(page, surface, info);
    try {
      for (const [id, state] of [[98, 'source'], [102, 'source'], [98, 'return']] as const) {
        await demo.openExample(id);
        await demo.captureBaseline(id, state);
      }
    } finally { await demo.cleanup(); }
  });
}
for (const surface of ['desktop', 'b', 'c', 'mobile'] as const) {
  test(surface + ' static sample index and evidence replay', async ({ page }, info) => {
    const mobile = surface === 'mobile';
    await page.setViewportSize(mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 });
    const demo = await showcase(page, surface, info);
    try {
      const id = { desktop: 10, b: 28, c: 36, mobile: 50 }[surface];
      const menu = demo.menu.filter(name => name !== '我的事项');
      const rows = demo.rows.map(row => row.replace(/^S2 · .*$/, 'S2 · B-002 · 4 条消息'));
      rows.push(demo.rows.find(row => row.startsWith('S10 ·'))!);
      const errors = baselineErrors(surface, menu, rows);
      expect(errors).toContain(surface + ': S2');
      expect(errors).toContain(surface + ': S10');
      if (mobile || surface === 'c') expect(errors).toContain(surface + ': 我的事项');
      await demo.openExample(id);
      await demo.captureBaseline(id, 'initial');
      if (surface === 'c') {
        await demo.pane.getByRole('button', { name: /A-001\.pdf/ }).click();
        await expect(page.getByRole('heading', { name: '票据原件' })).toBeVisible();
        await demo.captureBaseline(id, 'evidence');
        await page.getByRole('button', { name: '返回工作区', exact: true }).click();
        await expect(demo.pane.getByText('S36', { exact: true })).toBeVisible();
      } else {
        const evidence = demo.pane.locator('summary').filter({ hasText: surface === 'b' ? '评分明细' : '审核记录' });
        await evidence.click();
        const panel = evidence.locator('..');
        if (surface === 'b') await expect(panel.locator('.score-group')).toHaveCount(9);
        else await expect(panel).toContainText('原文区间');
        await evidence.evaluate(element => element.scrollIntoView({ block: 'start' }));
        await demo.captureBaseline(id, 'evidence');
        await evidence.click();
      }
      const tools = demo.pane.locator('summary').filter({ hasText: '工具核验' });
      await tools.click();
      await expect(tools.locator('..').locator('.tool-label').first()).toBeVisible();
      await tools.evaluate(element => element.scrollIntoView({ block: 'start' }));
      await demo.captureBaseline(id, 'tools');
      await tools.click();
      await expect(demo.pane.locator('details[open]')).toHaveCount(0);
      await demo.captureBaseline(id, 'collapsed');
      if (mobile) {
        await page.getByRole('button', { name: '返回详情' }).click();
        await page.getByRole('button', { name: '助手', exact: true }).click();
      } else await demo.nav('深度研究').click();
      await expect(demo.pane.getByText('S' + id, { exact: true })).toBeVisible();
      expect((await demo.captureBaseline(id, 'return')).messages).toBe(2);
      if (mobile) {
        await page.getByRole('button', { name: '全部功能' }).click();
        await page.locator('.commands').getByText('我的事项', { exact: true }).click();
        await expect(page.getByText('12 月票据复核', { exact: true })).toBeVisible();
      }
      if (surface === 'c') {
        await demo.nav('我的事项').click();
        await page.getByRole('button', { name: /12 月票据复核/ }).click();
        await page.getByRole('button', { name: /A-001/ }).first().click();
        await page.getByRole('button', { name: '填入样例', exact: true }).click();
        await page.getByRole('button', { name: '保存补件' }).click();
        await expect(page.locator('body')).toContainText('SUP-7-A-001-1');
        await page.setViewportSize({ width: 360, height: 800 });
        await page.goto(new URL('/mobile/', page.url()).href);
        await page.getByRole('button', { name: '我的事项', exact: true }).click();
        await page.getByRole('button', { name: '刷新回执' }).click();
        await page.getByRole('button', { name: /A-001/ }).first().click();
        await page.getByRole('button', { name: '查询补件回执' }).click();
        await page.getByRole('button', { name: '证据与回执' }).click();
        await expect(page.getByText(/^SUP-7-A-001-1 ·/)).toHaveCount(1);
      }
    } finally { await demo.cleanup(); }
  });
}
