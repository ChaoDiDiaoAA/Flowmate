import { test, expect } from '@playwright/test';
import { showcase } from '../support/finance-scenarios.ts';

test.use({ channel: 'chrome', viewport: { width: 1440, height: 900 } });
test('desktop static replay keeps the selected invoice across navigation', async ({ page }, info) => {
  test.setTimeout(90000);
  const demo = await showcase(page, 'desktop', info);
  try {
    for (let id = 1; id <= 97; id++) await demo.openExample(id);
    for (const [id, source] of [[98, 'FM-231'], [99, 'DT-832'], [100, 'FM-233'], [101, 'DT-834'],
      [102, 'FM-240'], [103, 'DT-841'], [10235, 'FM-235']] as const) {
      await demo.openExample(id);
      await expect(demo.pane).toContainText(source);
    }
    for (const id of [85, 2]) {
      await demo.openExample(id);
      const chat = demo.pane.locator('.memorychat');
      const question = await chat.locator('.msg').innerText();
      if (id === 2) {
        await demo.nav('发票').click();
        await page.getByRole('button', { name: /演示文具店/ }).first().click();
        await demo.pane.getByRole('button', { name: '新对话' }).click();
        await page.getByText('取消', { exact: true }).click();
        await expect(chat).toContainText('B-002');
      }
      await demo.pane.locator('summary').filter({ hasText: '工具核验' }).click();
      await demo.nav('深度研究').click();
      await expect(chat.locator('.msg')).toHaveText(question);
      expect((await demo.captureBaseline(id, 'research')).messages).toBe(2);
      await demo.nav('工作区').click();
      await page.locator('select:has(option[value=all])').selectOption('all');
    }
  } finally { await demo.cleanup(); }
});

test('new synthetic approval keeps its own ticket, instance and conversation', async ({ page }, info) => {
  const demo = await showcase(page, 'desktop', info);
  const click = (name: string) => page.getByRole('button', { name, exact: true }).click();
  try {
    await demo.nav('发票').click();
    await click('上传发票');
    await click('使用样例发票');
    await page.getByRole('checkbox').check();
    await click('复核通过并创建持续事项');
    await click('查看持续事项');
    await click('发起审批');
    await expect(page.locator('body')).toContainText('W48 / FP-1001 / v1　¥113.00');
    await page.locator('textarea:visible').first().fill('合成样例核对');
    await click('生成飞书草稿');
    await click('核对并发起');
    await click('确认模拟提交');
    for (const key of ['S10236', 'FM-236', 'FS-836']) await expect(demo.pane).toContainText(key);
  } finally { await demo.cleanup(); }
});
