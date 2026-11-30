import { _electron as electron } from 'playwright';
import { expect, test } from '@playwright/test';
import { resolve } from 'node:path';
import type { DocumentSnapshot } from '@flowmate/contracts';
import { configure, environment, root, seed, stream } from './support/personal-agent-desktop.ts';
import { cleanupResources, closeDesktopFixture, createHttpProvider } from '../../tests/support/resources.ts';
import { scenario } from './report.ts';
import { scenarios } from './scenarios.ts';

test.afterEach(cleanupResources);

test('Personal Agent shows committed progress and connects candidate feedback to its original execution', scenario('desktop-progress', async ({ check, refs }) => {
  test.setTimeout(scenarios['desktop-progress'].timeoutMs);
  const userData = await seed();
  let document!: DocumentSnapshot;
  let calls = 0;
  const gate = Promise.withResolvers<void>();
  const provider = await createHttpProvider(async () => {
    if (++calls === 1) {
      await gate.promise;
      return stream({ document, id: calls });
    }
    return stream('Candidate saved.');
  });
  let app: Awaited<ReturnType<typeof electron.launch>> | undefined;
  try {
    app = await electron.launch({ executablePath: resolve(root, 'node_modules/electron/dist/electron.exe'),
      args: [resolve(root, 'out/main/index.js')], env: environment(userData), timeout: 30_000 });
    const page = await app.firstWindow();
    await configure(page, 'http://127.0.0.1:' + provider.port);
    const materials = await page.evaluate(() => window.flowmate.listDocuments({ limit: 10 }));
    if (!materials.ok || !materials.data.items[0]) throw Error('Synthetic invoice unavailable');
    document = materials.data.items[0];
    await page.getByRole('button', { name: '新建事项', exact: true }).click();
    await page.getByLabel('事项目标', { exact: true }).fill('Save the synthetic invoice candidate.');
    await page.locator('.personal-create input[type=checkbox]').first().check();
    await page.getByRole('button', { name: '提交事项', exact: true }).click();
    await expect.poll(() => calls).toBe(1);
    await page.reload();
    await page.getByTestId('workspace-sidebar').getByRole('button', { name: '发票事项', exact: true }).click();
    await page.getByRole('button', { name: '本地工作区', exact: true }).click();
    await expect(page.getByText('执行状态：处理中', { exact: true })).toBeVisible();
    await page.getByRole('tab', { name: '处理记录' }).click();
    await expect(page.getByRole('region', { name: '执行记录' }).getByText('处理中', { exact: true })).toBeVisible();
    check('calls-after-reload', 1, calls);
    gate.resolve();
    await expect(page.locator('.personal-work-detail > p').filter({ hasText: /执行状态：已完成/ })).toBeVisible({ timeout: 15_000 });
    await expect(page.getByRole('region', { name: '执行记录' }).getByText(/已确认停止/)).toBeVisible();
    await page.getByRole('tab', { name: '时间线' }).click();
    const candidate = page.getByRole('article').filter({ has: page.getByRole('heading', { name: '已生成发票结果', exact: true }) });
    await candidate.getByText('结果反馈', { exact: true }).click();
    await candidate.getByRole('button', { name: '有帮助', exact: true }).click();
    await candidate.getByRole('button', { name: '查看原处理记录' }).click();
    const execution = page.getByRole('region', { name: '执行记录', exact: true });
    await expect(execution).toBeVisible();
    await expect(execution).not.toContainText(/ToolCall|save_invoice_candidate/);
    const originalToolCall = await page.evaluate(async () => {
      const work = await window.flowmate.invoiceWorks.get({ view: 'work', workId: 1, limit: 10 });
      if (!work.ok || work.data.view !== 'work') return null;
      const item = work.data.items[0];
      if (!item?.candidateRef) return null;
      const feedback = await window.flowmate.invoiceWorkFeedback.get({ workId: 1, itemId: item.itemId,
        candidateId: item.candidateRef.id, candidateSequence: item.candidateRef.sequence });
      return feedback.ok && feedback.data?.association.status === 'associated' ? feedback.data.association.toolCallId : null;
    });
    if (originalToolCall !== null) refs.toolCallId = originalToolCall;
    check('original-tool-call', true, refs.toolCallId > 0);
    check('provider-calls', 2, calls);
  } finally {
    gate.resolve();
    try { if (app) await closeDesktopFixture(app, userData); }
    finally { await provider.stop(); }
  }
}));
