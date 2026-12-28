import { _electron as electron, type ElectronApplication } from 'playwright';
import { expect, test } from '@playwright/test';
import { existsSync, mkdirSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { randomUUID } from 'node:crypto';
import type { IpcMainInvokeEvent } from 'electron';
import { cleanupResources, closeDesktopFixture, createHttpProvider, Database, mkdtemp } from '../support/resources.ts';
import { manifest, tasks, material } from '../../agent-eval/tests/fixtures/minimal-dataset.ts';
import { observationRowsFromOtlp } from '../../agent-eval/tests/langfuse/otlp-fixture.ts';
import { require as loadTypeScript } from 'tsx/cjs/api';
import type { LocalReport } from '../../agent-eval/src/reports/store.ts';

// Match the Worker's TypeScript/JSON loader when fixtures call its source services from Node.
const { readFeedbackRecords } = loadTypeScript('../../agent-eval/src/review/local.ts', import.meta.url) as typeof import('../../agent-eval/src/review/local.ts');
const { createArchive, archiveReference, snapshotReference, writeArchivePart } = loadTypeScript('../../agent-eval/src/reports/archive.ts', import.meta.url) as typeof import('../../agent-eval/src/reports/archive.ts');
const { readReport, reportPath, saveReport } = loadTypeScript('../../agent-eval/src/reports/store.ts', import.meta.url) as typeof import('../../agent-eval/src/reports/store.ts');
const { markCodexExecutionModels } = loadTypeScript('../../apps/desktop/main/evaluation-codex-models.ts', import.meta.url) as typeof import('../../apps/desktop/main/evaluation-codex-models.ts');

test.afterEach(cleanupResources);
const repository = resolve(import.meta.dirname, '../..');
function evaluationFixture(userData: string) {
  const root = join(userData, 'evaluation-fixture'), dataset = join(root, 'agent-eval/src/datasets/facility-test');
  mkdirSync(join(dataset, 'cases'), { recursive: true });
  writeFileSync(join(dataset, 'dataset.json'), JSON.stringify(manifest));
  for (const task of tasks) writeFileSync(join(dataset, 'cases', task.id + '.json'), JSON.stringify(task));
  const source = join(root, 'data/invoices/voxel51/000001'); mkdirSync(source, { recursive: true });
  writeFileSync(join(source, 'content.md'), material); writeFileSync(join(source, 'metadata.json'), '{}');
  return root;
}
function desktopEnvironment(userData: string) {
  const env: Record<string, string> = {};
  for (const key of ['PATH', 'Path', 'SystemRoot', 'SYSTEMROOT', 'COMSPEC', 'PATHEXT', 'TEMP', 'TMP', 'WINDIR', 'USERPROFILE', 'HOME', 'LOCALAPPDATA', 'APPDATA'])
    if (process.env[key]) env[key] = process.env[key]!;
  return { ...env, FLOWMATE_TEST_MODE: '1', FLOWMATE_TEST_USER_DATA_ROOT: userData };
}
async function failNextDesktopRead(app: ElectronApplication, channel: 'flowmate:get-state' | 'flowmate:query-evaluation-result', message: string) {
  await app.evaluate(({ ipcMain }, fault) => {
    const handlers = Reflect.get(ipcMain, '_invokeHandlers') as Map<string, (event: IpcMainInvokeEvent, input: unknown) => Promise<unknown>>;
    const original = handlers.get(fault.channel); if (!original) throw Error('Actual read handler is unavailable');
    let remaining = 1; ipcMain.removeHandler(fault.channel);
    ipcMain.handle(fault.channel, (event, input) => remaining-- > 0
      ? { ok: false, error: { code: 'synthetic_read_failed', category: 'storage', retryable: true, message: fault.message } }
      : original(event, input));
  }, { channel, message });
}

async function killOwnedEvaluationWorker(app: ElectronApplication, root: string) {
  await app.evaluate(async (_electron, root) => {
    const handles = (process as typeof process & { _getActiveHandles(): unknown[] })._getActiveHandles();
    const child = handles.find(value => value && typeof value === 'object' && 'spawnargs' in value && Array.isArray(value.spawnargs)
      && value.spawnargs.includes(root) && value.spawnargs.some(argument => typeof argument === 'string'
        && argument.replaceAll('\\', '/').endsWith('/agent-eval/src/desktop/worker.ts'))) as import('node:child_process').ChildProcess | undefined;
    if (!child) throw Error('Actual owned Evaluation Worker is missing');
    const exited = new Promise<void>(done => child.once('exit', () => done())); child.kill(); await exited;
  }, root);
}

test('Evaluation opens the registered catalog and reviews a Case without running a model or creating an Execution', async ({}, testInfo) => {
  test.setTimeout(60_000);
  const userData = await mkdtemp(join(tmpdir(), 'flowmate-p16-page-')), root = evaluationFixture(userData);
  const app = await electron.launch({ executablePath: join(repository, 'node_modules/electron/dist/electron.exe'),
    args: [join(repository, 'out/main/index.js')], env: desktopEnvironment(userData), timeout: 30_000 });
  let failure: Error | undefined;
  try {
    const page = await app.firstWindow(); await page.getByTestId('workspace-sidebar').getByRole('button', { name: '发票', exact: true }).click(); await page.getByRole('heading', { name: '发票', exact: true }).waitFor();
    await page.getByRole('button', { name: '评测', exact: true }).focus();
    await page.getByRole('button', { name: '评测', exact: true }).press('Enter');
    await expect(page.getByRole('heading', { name: '评测中心', exact: true })).toBeVisible();
    await expect(page.getByTestId('evaluation-maintenance')).toHaveCount(0);
    await expect(page.getByText('维护评测样本与实验', { exact: true })).toHaveCount(0);
    await expect(page.getByText('暂无评测记录。', { exact: true })).toBeVisible();
    await expect(page.getByRole('region', { name: '评测跟进', exact: true })).toBeVisible();
    const sidebar = page.getByRole('group', { name: '评测右栏视图', exact: true });
    await sidebar.getByRole('button', { name: 'Agent Copilot', exact: true }).click();
    const composer = page.getByRole('textbox', { name: '消息输入框', exact: true });
    await composer.fill('保留普通对话草稿');
    await sidebar.getByRole('button', { name: '评测跟进', exact: true }).click();
    await expect(composer).toBeHidden();
    await sidebar.getByRole('button', { name: 'Agent Copilot', exact: true }).click();
    await expect(composer).toHaveValue('保留普通对话草稿');
    await sidebar.getByRole('button', { name: '评测跟进', exact: true }).click();
    await expect(page.getByRole('combobox', { name: '评测集', exact: true })).toHaveValue('facility-test/v1');
    const metrics = page.getByRole('region', { name: '评测分指标', exact: true });
    const groups = metrics.getByRole('group', { name: '指标类别' }).getByRole('button');
    await expect(groups).toHaveCount(9);
    let metricCount = 0;
    for (const group of await groups.all()) {
      await group.click();
      const rows = metrics.getByRole('table').getByRole('row');
      const metricButtons = metrics.getByRole('table').getByRole('button');
      const count = await metricButtons.count();
      metricCount += count;
      for (let index = 0; index < count; index++) {
        const metric = metricButtons.nth(index), name = (await metric.textContent())!;
        await expect(rows.nth(index + 1)).toContainText('未测');
        await metric.press('Enter');
        await expect(metrics.getByRole('heading', { name, exact: true })).toBeFocused();
        await expect(metrics.getByRole('heading', { name: '计分口径', exact: true })).toBeVisible();
        await expect(page.getByRole('region', { name: '评测跟进', exact: true })).toContainText(name);
        await metrics.getByRole('button', { name: '返回类别', exact: true }).click();
        await expect(metric).toBeFocused();
      }
    }
    expect(metricCount).toBe(39);
    await metrics.getByRole('button', { name: 'Claim F1', exact: true }).click();
    await metrics.getByRole('button', { name: 'Claim Precision', exact: true }).click();
    await expect(metrics.getByRole('heading', { name: 'Claim Precision', exact: true })).toBeVisible();
    await metrics.getByRole('button', { name: '返回类别', exact: true }).click();
    await page.getByRole('tab', { name: '用例', exact: true }).click();
    await page.getByRole('searchbox', { name: '查找用例' }).fill('Synthetic row');
    const originalCase = page.getByRole('button', { name: /Synthetic row task/ });
    await originalCase.click();
    await expect(page.getByRole('region', { name: '用例内容' })).toContainText('任务要求');
    await page.getByRole('button', { name: '返回列表', exact: true }).click();
    await expect(originalCase).toBeFocused();
    await expect(page.getByRole('searchbox', { name: '查找用例' })).toHaveValue('Synthetic row');
    if (!await page.getByLabel('数据集', { exact: true }).isVisible()) await page.getByRole('button', { name: '新建评测', exact: true }).click();
    await page.getByLabel('数据集', { exact: true }).selectOption('facility-test');
    await page.getByLabel('范围', { exact: true }).selectOption('case');
    await page.getByLabel('用例', { exact: true }).selectOption('test-lines');
    await page.getByRole('button', { name: '查看用例', exact: true }).click();
    await expect(page.getByRole('region', { name: '用例内容', exact: true }).getByRole('heading', { name: 'Synthetic row task', exact: true })).toBeVisible();
    await page.getByRole('region', { name: '用例内容' }).getByLabel('复核人', { exact: true }).fill('synthetic-page-reviewer');
    await page.getByRole('region', { name: '用例内容' }).getByLabel('反馈说明', { exact: true }).fill('Synthetic UI review, not formal acceptance.');
    await page.getByRole('button', { name: '保存用例反馈', exact: true }).click();
    await expect(page.getByText('反馈已保存。', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: '返回评测设置', exact: true }).click();
    await expect(page.getByText('运行选项', { exact: true })).toHaveCount(0);
    await page.getByRole('button', { name: '预览评测', exact: true }).click();
    await expect(page.getByRole('region', { name: '评测预览', exact: true })).toBeVisible({ timeout: 30_000 });
    await expect(page.getByRole('button', { name: '预览评测', exact: true })).toBeEnabled();
    await expect(page.getByText('当前评测设置有待处理的问题。请核对所选用例和评测模型。', { exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: '开始评测', exact: true })).toBeDisabled();
    await expect(page.getByRole('region', { name: '评测预览' })).not.toContainText('synthetic-local');
    expect(readFeedbackRecords(root)[0])
      .toMatchObject({ reviewer: 'synthetic-page-reviewer', caseId: 'test-lines' });
    expect(existsSync(join(root, 'agent-eval/runs'))).toBe(false);
    for (const size of [{ width: 1440, height: 900 }, { width: 1280, height: 800 }, { width: 980, height: 720 }]) {
      await page.setViewportSize(size);
      await expect(page.getByRole('region', { name: '评测跟进', exact: true })).toBeVisible();
      const workspace = await page.locator('.workspace').evaluate(element => ({ width: element.clientWidth, content: element.scrollWidth }));
      expect(workspace.content).toBeLessThanOrEqual(workspace.width + 1);
    }
    await page.emulateMedia({ colorScheme: 'light' });
    const light = await page.locator('.evaluation-page .panel').first().evaluate(element => getComputedStyle(element).backgroundColor);
    await page.emulateMedia({ colorScheme: 'dark' });
    await expect.poll(() => page.locator('.evaluation-page .panel').first().evaluate(element => getComputedStyle(element).backgroundColor)).not.toBe(light);
    await page.screenshot({ path: testInfo.outputPath('evaluation-case.png') });
  } catch (error) { failure = error as Error; }
  finally { await closeDesktopFixture(app, userData, failure); }
  if (failure) throw failure;
  const db = new Database(join(userData, 'data/app.sqlite'), { readonly: true });
  try { expect(db.query('SELECT count(*) AS count FROM runs').get()).toMatchObject({ count: 0 }); } finally { db.close(); }
});

test('Smoke is a separate desktop evaluation scope with its original cases, runs and preview', async () => {
  const userData = await mkdtemp(join(tmpdir(), 'flowmate-smoke-scope-')), root = evaluationFixture(userData);
  const benchmarkCases = [
    { dataset: 'flowmate-agent-v1', cases: ['FM-001', 'FM-002', 'FM-027', 'FM-033', 'FM-046'] },
    { dataset: 'flowmate-research-v1', cases: ['FM-051', 'FM-055'] },
  ];
  for (const { dataset, cases } of benchmarkCases) {
    const directory = join(root, 'agent-eval/src/datasets', dataset);
    const members = [...cases, dataset + '-full-case'];
    mkdirSync(join(directory, 'cases'), { recursive: true });
    writeFileSync(join(directory, 'dataset.json'), JSON.stringify({ ...manifest, id: dataset,
      members: members.map(caseId => 'cases/' + caseId + '.json'), smoke: cases,
      scoring: { ...manifest.scoring, judges: [] } }));
    for (const caseId of members) {
      writeFileSync(join(directory, 'cases', caseId + '.json'), JSON.stringify({ ...tasks[1], id: caseId, name: caseId }));
    }
  }
  for (const [executionId, selection, datasetId] of [['saved-smoke', 'smoke', 'flowmate-agent-v1'],
    ['saved-research-smoke', 'smoke', 'flowmate-research-v1'], ['saved-full', 'full', 'flowmate-agent-v1'], ['saved-custom-smoke', 'smoke', 'facility-test']] as const) {
    const archive = createArchive(root, { selection }), reference = archiveReference(archive.file, 'executions', executionId);
    const run: LocalReport = { contract: 'flowmate-agent-run/v1', executionId, dataset: { id: datasetId, version: 1, subject: 'agent' },
      selection, environment: 'isolated', repeat: 1, startedAt: '2026-10-28T00:00:00.000Z', endedAt: '2026-10-28T00:00:01.000Z',
      executionComplete: false, scoring: 'pending', manualReview: 'none', formalAcceptance: 'not-assessed',
      scoringConfiguration: { version: 1, judgeMode: 'off' }, export: { backend: 'local', status: 'disabled' }, trials: [] };
    if (executionId === 'saved-smoke') {
      run.contract = 'flowmate-agent-run/v2';
      run.executionComplete = true;
      run.scoring = 'complete';
      run.trials.push({ trialId: 'saved-smoke-trial', caseId: 'FM-001', caseVersion: 1, caseName: '发票字段检查', category: 'test',
        partition: 'smoke', repetition: 1, traceId: '1'.repeat(32), status: 'FAIL', reason: '实际结果未通过',
        execution: { identity: { executionId, trialId: 'saved-smoke-trial', caseId: 'FM-001', caseVersion: 1 },
          input: { prompt: 'Synthetic smoke.', materials: [] }, answer: 'Synthetic output', observations: [], artifacts: [], evidence: {},
          configuration: {}, usage: {}, startedAt: run.startedAt, endedAt: run.endedAt, started: true, endpointReached: true, status: 'completed' },
        counts: { FAIL: 1 }, scores: [], judgeCalls: [], feedback: 'none',
        metricPlan: [{ metricId: 'task-success', unit: 'Trial', version: 1, denominator: 1 }] });
    }
    writeArchivePart(snapshotReference(reference), { configuration: { model: executionId } });
    saveReport(reference, run);
  }

  const app = await electron.launch({ executablePath: join(repository, 'node_modules/electron/dist/electron.exe'),
    args: [join(repository, 'out/main/index.js')], env: desktopEnvironment(userData), timeout: 30_000 });
  let failure: Error | undefined;
  try {
    const page = await app.firstWindow();
    await page.getByTestId('workspace-sidebar').getByRole('button', { name: '评测', exact: true }).click();
    const selector = page.getByRole('combobox', { name: '评测集', exact: true });
    await selector.selectOption({ label: 'Smoke' }, { timeout: 7_000 });
    await expect(page.getByRole('region', { name: '评测概览', exact: true }).locator('dd').first()).toHaveText('7');
    const selectedRun = page.getByRole('combobox', { name: '指标运行' });
    const metrics = page.getByRole('region', { name: '评测分指标', exact: true });
    await selectedRun.selectOption('saved-smoke');
    await metrics.getByRole('button', { name: '任务成功率', exact: true }).click();
    await expect(metrics.getByRole('region', { name: '对应证据', exact: true })).toContainText('0 / 1 Trial');
    const evidence = metrics.getByRole('button', { name: '发票字段检查 · 第 1 次', exact: true });
    await evidence.click();
    await expect(page.getByRole('region', { name: '当前试验', exact: true })).toContainText('发票字段检查');
    await page.getByRole('button', { name: '返回列表', exact: true }).click();
    await expect(evidence).toBeVisible();
    await selectedRun.selectOption('saved-research-smoke');
    await expect(evidence).toHaveCount(0);
    await expect(metrics.getByRole('region', { name: '对应证据', exact: true })).toContainText('暂无该指标的归档证据');
    await metrics.getByRole('button', { name: '返回类别', exact: true }).click();
    await page.getByRole('tab', { name: '用例', exact: true }).click();
    const cases = page.getByRole('region', { name: '评测用例', exact: true });
    await expect(cases.getByRole('listitem')).toHaveCount(7);
    await expect(cases).toContainText('FM-055');
    await expect(cases).not.toContainText('full-case');
    await page.getByRole('tab', { name: '运行记录', exact: true }).click();
    const history = page.getByRole('table', { name: '评测运行记录', exact: true });
    await expect(history.getByRole('button', { name: 'saved-smoke', exact: true })).toBeVisible();
    await expect(history.getByRole('button', { name: 'saved-full', exact: true })).toHaveCount(0);
    await expect(history.getByRole('button', { name: 'saved-custom-smoke', exact: true })).toHaveCount(0);
    await page.getByRole('button', { name: '新建评测', exact: true }).click();
    const setup = page.getByRole('region', { name: '评测设置', exact: true });
    await expect(setup.getByRole('combobox', { name: '数据集', exact: true }).locator('option:checked')).toHaveText('Smoke');
    await expect(setup.getByRole('combobox', { name: '范围', exact: true })).toHaveValue('smoke');
    await expect(setup.getByRole('spinbutton', { name: '每个用例的次数', exact: true })).toBeHidden();
    await setup.getByRole('button', { name: '预览评测', exact: true }).click();
    await expect(page.getByRole('region', { name: '评测预览', exact: true })).toContainText('7 个用例，计划 14 次试验。');
    await expect(page.getByRole('table', { name: '快速检查来源', exact: true })).toContainText('深度研究');
    await expect(page.getByRole('region', { name: '启动检查', exact: true })).toContainText('14 次');
    await page.getByRole('button', { name: '配置评测模型', exact: true }).click();
    const roles = page.getByRole('tablist', { name: '评测模型角色', exact: true });
    await roles.getByRole('tab', { name: '评分模型', exact: true }).click();
    await expect(page.getByRole('form', { name: '评测评分模型设置', exact: true })).toBeVisible();
    await page.getByRole('button', { name: '返回评测设置', exact: true }).click();
    await expect(setup.getByRole('combobox', { name: '数据集', exact: true }).locator('option:checked')).toHaveText('Smoke');
    await page.getByRole('button', { name: '快速检查', exact: true }).click();
    await expect(page.getByRole('region', { name: '评测预览', exact: true })).toContainText('7 个用例，计划 14 次试验。');
    await expect.poll(() => page.evaluate(() => window.flowmate.queryEvaluationControl())).toMatchObject({ ok: true, data: { state: 'idle' } });
  } catch (error) { failure = error instanceof Error ? error : new Error(String(error)); throw failure; }
  finally { await closeDesktopFixture(app, userData, failure); }
});

test('Evaluation compares two saved models in a history-only dataset and opens the paired answer', async ({}, testInfo) => {
  const userData = await mkdtemp(join(tmpdir(), 'flowmate-history-model-pair-')), root = evaluationFixture(userData);
  const archive = createArchive(root, { selection: 'full' });
  for (const [model, grade] of [['baseline-model', 'FAIL'], ['candidate-model', 'PASS']] as const) {
    const identity = { executionId: model, trialId: model + '-trial', caseId: 'saved-case', caseVersion: 1 };
    const at = '2026-10-28T00:00:00.000Z', end = '2026-10-28T00:00:01.000Z';
    const dataset = { id: 'history-only', version: 1, subject: 'agent' as const };
    const report: LocalReport = { contract: 'flowmate-agent-run/v1', executionId: model, executionKind: 'controlled',
      dataset, selection: 'full', environment: 'test', startedAt: at, endedAt: end, repeat: 1, executionComplete: true,
      scoring: 'complete', manualReview: 'none', formalAcceptance: 'not-assessed', scoringConfiguration: { version: 1, judgeMode: 'off' },
      export: { backend: 'local', status: 'disabled' }, trials: [{ trialId: identity.trialId, caseId: identity.caseId,
        caseVersion: identity.caseVersion, caseName: '已保存测试用例', category: 'test', partition: 'smoke',
        caseConditions: { task: { id: identity.caseId, version: 1 } }, repetition: 1,
        traceId: grade === 'PASS' ? '1'.repeat(32) : '2'.repeat(32), status: grade, reason: 'Synthetic comparison',
        counts: { [grade]: 1 }, execution: { identity, started: true, status: 'completed', endpointReached: true,
          input: { prompt: 'Synthetic input', materials: [] }, answer: '原始回答来自 ' + model, artifacts: [],
          observations: [], evidence: {}, configuration: { model }, usage: {}, startedAt: at, endedAt: end },
        scores: [{ metricId: 'task-result', name: '任务终点', version: 1, method: 'deterministic', required: true,
          value: grade === 'PASS' ? 1 : 0, status: grade, reason: 'Synthetic recorded outcome', evidence: [] }], judgeCalls: [], feedback: 'none' }] };
    const reference = archiveReference(archive.file, 'executions', model);
    writeArchivePart(snapshotReference(reference), { dataset: dataset.id, repeat: 1, cases: [{ id: identity.caseId, version: 1 }], scoring: {},
      configuration: { model, api: 'openai-completions', baseUrl: 'https://synthetic.invalid/v1', reasoning: 'low' },
      runtimeSource: { runtime: { node: 'synthetic', platform: 'win32', arch: 'x64' }, files: [{ path: 'fixture', text: 'isolated' }] } });
    saveReport(reference, report);
  }
  const app = await electron.launch({ executablePath: join(repository, 'node_modules/electron/dist/electron.exe'),
    args: [join(repository, 'out/main/index.js')], env: desktopEnvironment(userData), timeout: 30_000 });
  let failure: Error | undefined;
  try {
    const page = await app.firstWindow();
    await page.getByTestId('workspace-sidebar').getByRole('button', { name: '评测', exact: true }).click();
    await page.getByRole('combobox', { name: '评测集', exact: true }).selectOption('history-only/v1');
    await expect(page.getByRole('combobox', { name: '评测集', exact: true }).locator('option:checked')).toContainText('仅可回看');
    await expect(page.getByRole('button', { name: '新建评测', exact: true })).toBeDisabled();
    const overview = page.getByRole('region', { name: '最近运行', exact: true });
    await expect(overview.getByRole('region', { name: '本次评测指标', exact: true })).toContainText('门禁通过率');
    await expect(overview).toContainText('综合质量得分');
    await page.getByRole('tab', { name: '运行记录', exact: true }).click();
    const runs = page.getByRole('table', { name: '评测运行记录', exact: true });
    await expect(runs.getByRole('columnheader', { name: '执行模型', exact: true })).toBeVisible();
    await expect(runs.getByRole('button', { name: 'candidate-model', exact: true })).toBeVisible();
    await runs.getByRole('button', { name: 'baseline-model', exact: true }).click();
    const quality = page.getByRole('region', { name: '本次评测指标', exact: true });
    await expect(quality).toContainText('0.0 分');
    await expect(quality).toContainText('0 / 1 次');
    for (const colorScheme of ['light', 'dark'] as const) {
      await page.emulateMedia({ colorScheme });
      for (const size of [{ width: 1440, height: 900 }, { width: 1280, height: 800 }, { width: 980, height: 720 }]) {
        await page.setViewportSize(size);
        const width = await quality.evaluate(element => ({ client: element.clientWidth, scroll: element.scrollWidth }));
        expect(width.scroll).toBeLessThanOrEqual(width.client + 1);
      }
    }
    await page.screenshot({ path: testInfo.outputPath('evaluation-quality.png') });
    await quality.getByRole('button', { name: /任务未达标/ }).press('Enter');
    await expect(page.getByRole('combobox', { name: '复盘运行', exact: true })).toHaveValue('baseline-model');
    await expect(page.getByRole('region', { name: '待复盘用例', exact: true })).toContainText('已保存测试用例');
    await expect(page.getByRole('combobox', { name: '失败类别', exact: true })).toHaveValue('task');
    await page.getByRole('button', { name: '已保存测试用例 · 第 1 次', exact: true }).click();
    await expect(page.getByRole('cell', { name: '任务终点', exact: true })).toBeVisible();
    await expect(page.getByRole('region', { name: '当前试验', exact: true })).toContainText('已保存测试用例 · 第 1 次');
    await page.getByRole('tab', { name: '模型对比', exact: true }).click();
    await page.getByLabel('基准结果', { exact: true }).selectOption('baseline-model');
    await page.getByLabel('对照结果', { exact: true }).selectOption('candidate-model');
    await page.getByRole('button', { name: '查看对比', exact: true }).click();
    const metric = page.getByRole('row').filter({ has: page.getByRole('cell', { name: '任务终点', exact: true }) });
    const delta = metric.getByRole('cell', { name: /\+100\.0 个百分点/ });
    await expect(delta).toBeVisible();
    await expect(page.getByRole('columnheader', { name: /candidate-model.*对照结果/ })).toBeVisible();
    await expect(page.getByText(/受控测试结果/)).toBeVisible();
    await page.getByRole('button', { name: '已保存测试用例 · 第 1 次', exact: true }).click();
    await expect(page.getByRole('region', { name: '两边用例证据', exact: true })).toBeVisible();
    await page.screenshot({ path: testInfo.outputPath('evaluation-model-comparison.png') });
    await page.getByRole('button', { name: '查看对照用例结果', exact: true }).click();
    await page.getByLabel('结果视图', { exact: true }).selectOption('answer');
    await expect(page.getByRole('region', { name: '原回答', exact: true })).toContainText('原始回答来自 candidate-model');
    await page.getByRole('button', { name: '返回列表', exact: true }).click();
    await expect(delta).toBeVisible();
    await expect.poll(() => page.evaluate(() => window.flowmate.queryEvaluationControl())).toMatchObject({ ok: true, data: { state: 'idle' } });
  } catch (error) { failure = error instanceof Error ? error : new Error(String(error)); throw failure; }
  finally { await closeDesktopFixture(app, userData, failure); }
});

test('Evaluation runs the real isolated Agent with zero Judge and keeps global control while another page is open', async ({}, testInfo) => {
  // Three isolated starts, upload recovery and an app restart share this deadline; each operation keeps its own timeout.
  test.setTimeout(150_000);
  const userData = await mkdtemp(join(tmpdir(), 'flowmate-p16-run-')), root = evaluationFixture(userData);
  // This independent deterministic fixture retains every required check and has no semantic requirement.
  writeFileSync(join(root, 'agent-eval/src/datasets/facility-test/dataset.json'), JSON.stringify({ ...manifest, scoring: { ...manifest.scoring, judges: [] } }));
  let requests = 0, release!: () => void, releaseSecond!: () => void;
  const held = new Promise<void>(done => { release = done; });
  const secondHeld = new Promise<void>(done => { releaseSecond = done; });
  const server = await createHttpProvider(async () => {
    requests++; await (requests === 1 ? held : secondHeld);
    const chunk = (delta: unknown, finish_reason: string | null) => 'data: ' + JSON.stringify({ id: 'synthetic-evaluation-reply',
      object: 'chat.completion.chunk', created: 1, model: 'openai/gpt-4o-mini', choices: [{ index: 0, delta, finish_reason }],
      ...(finish_reason ? { usage: { prompt_tokens: 10, completion_tokens: 5, total_tokens: 15 } } : {}) }) + '\n\n';
    return new Response(chunk({ role: 'assistant', content: 'one 2.00; two 3.00' }, null) + chunk({}, 'stop') + 'data: [DONE]\n\n',
      { headers: { 'content-type': 'text/event-stream' } });
  });
  let partial = true, projectQueries = 0, uploadExecution = '', releaseUpload!: () => void;
  const uploadHeld = new Promise<void>(done => { releaseUpload = done; });
  const batches: string[][] = [], observations: Array<{ id: string; traceId: string; parentObservationId?: string | null; metadata: { localObservationId: string } }> = [];
  const scores: Array<{ id: string; traceId: string; name: string; value: number; source: string }> = [];
  let observationReads = 0;
  const platform = await createHttpProvider(async request => {
    const url = new URL(request.url);
    if (url.pathname.endsWith('/projects')) {
      projectQueries++;
      return Response.json({ data: [{ id: 'synthetic-ui-project', name: 'Synthetic', organization: { id: 'synthetic-org', name: 'Synthetic' }, metadata: {} }] });
    }
    if (url.pathname.endsWith('/v2/observations')) {
      observationReads++; return Response.json({ data: partial ? observations.filter(row => !row.parentObservationId) : observations, meta: {} });
    }
    if (url.pathname.endsWith('/v3/scores')) return Response.json({ data: partial ? [] : scores.map(score => ({ ...score, subject: { kind: 'trace', id: score.traceId } })), meta: {} });
    if (url.pathname.endsWith('/scores') && request.method === 'POST') {
      console.log('Synthetic score POST received');
      try {
        const score = await request.json() as typeof scores[number]; scores.push(score); return Response.json({ id: score.id });
      } catch (error) { console.log('Synthetic score POST parse error:', String(error)); throw error; }
    }
    if (!url.pathname.endsWith('/otel/v1/traces')) return new Response(null, { status: 404 });
    expect(request.headers.get('x-langfuse-ingestion-version')).toBe('4');
    const body = await request.json() as { resourceSpans: Array<{ scopeSpans: Array<{ spans: Array<{ spanId: string; traceId: string;
      attributes: Array<{ key: string; value: { stringValue: string } }> }> }> }> };
    const target = readReport(reportPath(root, uploadExecution)).export.target;
    expect(target).toMatchObject({ projectId: 'synthetic-ui-project' });
    const rows = observationRowsFromOtlp(body);
    const ids = rows.map(row => { expect(row.metadata.executionId).toBe(uploadExecution); return row.metadata.localObservationId as string; });
    observations.push(...rows);
    batches.push(ids);
    if (batches.length === 1) await uploadHeld;
    return Response.json({});
  });
  mkdirSync(join(root, 'agent-eval/configs'), { recursive: true });
  writeFileSync(join(root, 'agent-eval/configs/.env'), [`LANGFUSE_BASE_URL=http://127.0.0.1:${platform.port}`,
    'LANGFUSE_PUBLIC_KEY=synthetic-ui-platform-public', 'LANGFUSE_SECRET_KEY=synthetic-ui-platform-secret', ''].join('\n'));
  let app = await electron.launch({ executablePath: join(repository, 'node_modules/electron/dist/electron.exe'),
    args: [join(repository, 'out/main/index.js')], env: desktopEnvironment(userData), timeout: 30_000 });
  let failure: Error | undefined, closed = false;
  try {
    const page = await app.firstWindow(); await page.getByTestId('workspace-sidebar').getByRole('button', { name: '发票', exact: true }).click(); await page.getByRole('heading', { name: '发票', exact: true }).waitFor();
    await page.getByRole('button', { name: '模型', exact: true }).click();
    await page.getByRole('tab', { name: '评测执行模型', exact: true }).click();
    const form = page.getByRole('form', { name: '评测执行模型设置' });
    await form.getByLabel('服务地址', { exact: true }).fill(`http://127.0.0.1:${server.port}/v1`);
    await form.getByLabel('模型标识', { exact: true }).fill('openai/gpt-4o-mini');
    await form.getByLabel('API 密钥', { exact: true }).fill('synthetic-run-agent-key');
    await form.getByRole('button', { name: '保存执行模型', exact: true }).click();
    await expect(form.getByText('密钥已安全保存。', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: '评测', exact: true }).click();
    if (!await page.getByLabel('数据集', { exact: true }).isVisible()) await page.getByRole('button', { name: '新建评测', exact: true }).click();
    await page.getByLabel('数据集', { exact: true }).selectOption('facility-test');
    await page.getByLabel('范围', { exact: true }).selectOption('case');
    await page.getByLabel('用例', { exact: true }).selectOption('test-lines');
    await page.getByRole('button', { name: '预览评测', exact: true }).click();
    await expect(page.getByText('1 个用例，计划 1 次试验。', { exact: true })).toBeVisible({ timeout: 30_000 });
    await page.getByRole('button', { name: '开始评测', exact: true }).click({ trial: true });
    const updated = await page.evaluate(async () => {
      const state = await window.flowmate.getState();
      const agent = state.ok ? state.data.settings.evaluation?.agent : null;
      if (!state.ok || !agent || !('credentialRef' in agent)) throw Error('Synthetic Agent config unavailable');
      const { credentialRef, ...connection } = agent;
      const saved = await window.flowmate.saveEvaluationSettings({ expectedRevision: state.data.settings.revision, role: 'agent', connection });
      if (!saved.ok) throw Error(saved.error.message); return window.flowmate.getState();
    });
    if (!updated.ok) throw Error('Updated synthetic settings unavailable');
    await app.evaluate(({ BrowserWindow }, state) => BrowserWindow.getAllWindows()[0]?.webContents.send('flowmate:event', { type: 'host_state', state }), updated.data);
    await expect(page.getByText('评测模型设置已变化，请重新预览。', { exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: '开始评测', exact: true })).toBeDisabled();
    await page.getByRole('button', { name: '预览评测', exact: true }).click();
    await app.evaluate(({ ipcMain }) => {
      const channel = 'flowmate:start-evaluation';
      const handlers = Reflect.get(ipcMain, '_invokeHandlers') as Map<string, (event: IpcMainInvokeEvent, input: unknown) => Promise<unknown>>;
      const original = handlers.get(channel); if (!original) throw Error('Actual start handler is unavailable');
      let release!: () => void, held = false, remaining = 1;
      const barrier = new Promise<void>(done => { release = done; });
      ipcMain.removeHandler(channel);
      ipcMain.handle(channel, async (event, input) => {
        const result = await original(event, input);
        if (remaining) { remaining--; held = true; await barrier; }
        return result;
      });
      Reflect.set(globalThis, 'evaluationStartReplyGate', { release, held: () => held });
    });
    await page.getByRole('button', { name: '开始评测', exact: true }).click();
    await expect.poll(() => requests, { timeout: 30_000 }).toBe(1);
    await expect.poll(() => app.evaluate(() => Reflect.get(globalThis, 'evaluationStartReplyGate').held())).toBe(true);
    await page.getByTestId('workspace-sidebar').getByRole('button', { name: '发票', exact: true }).click();
    await expect(page.getByRole('region', { name: '全局评测控制' }).getByRole('button', { name: '停止评测', exact: true })).toBeEnabled();
    release();
    await expect(page.getByRole('button', { name: '评测：已结束', exact: true })).toBeVisible({ timeout: 30_000 });
    await page.getByRole('button', { name: '评测', exact: true }).click();
    const control = await page.evaluate(() => window.flowmate.queryEvaluationControl());
    expect(control).toMatchObject({ ok: true, data: { state: 'finished', stop: 'confirmed', executionIds: [expect.any(String)] } });
    if (!control.ok) throw Error('Synthetic control unavailable');
    const executionId = control.data.executionIds[0]!;
    await app.evaluate(({ BrowserWindow }, control) => BrowserWindow.getAllWindows()[0]?.webContents.send('flowmate:event', {
      type: 'evaluation_event', value: { version: 1, sessionId: control.sessionId, sequence: 1_000_000,
        control: { ...control, state: 'interrupted', errors: ['Unexpected injected event'] }, apiKey: 'synthetic-invalid-event-key' },
    }), control.data);
    await page.evaluate(() => new Promise<void>(done => requestAnimationFrame(() => requestAnimationFrame(() => done()))));
    await expect(page.getByRole('button', { name: '评测：已结束', exact: true })).toBeVisible();
    await page.getByTestId(`evaluated-${executionId}`).click();
    const result = page.getByRole('region', { name: '已保存的评测' });
    await expect(result.getByText('评分：已完成', { exact: true })).toBeVisible();
    await expect(result.getByRole('cell', { name: '已完成', exact: true })).toBeVisible();
    await expect(result).not.toContainText(executionId);
    await result.getByLabel('试验', { exact: true }).selectOption(await page.evaluate(async executionId => {
      const report = await window.flowmate.queryEvaluationResult({ executionId, view: 'summary' });
      if (!report.ok) throw Error('Synthetic report unavailable'); return report.data.trials[0]!.trialId;
    }, executionId));
    await result.getByLabel('复核人', { exact: true }).fill('synthetic-run-reviewer');
    await result.getByLabel('反馈说明', { exact: true }).fill('The synthetic task executed; automatic quality remains independent.');
    await result.getByRole('button', { name: '保存试验反馈', exact: true }).click();
    await expect(result.getByText('反馈已保存。', { exact: true })).toBeVisible();
    await result.getByRole('button', { name: '刷新结果', exact: true }).click();
    expect(requests).toBe(1);
    expect(projectQueries).toBe(0); expect(batches).toEqual([]);
    uploadExecution = executionId;
    await result.getByText('报告导出', { exact: true }).click();
    await app.evaluate(() => {
      const schedule = globalThis.setTimeout; let remaining = 1;
      Reflect.set(globalThis, 'restoreEvaluationUploadTimer', () => { globalThis.setTimeout = schedule; });
      globalThis.setTimeout = new Proxy(schedule, { apply(target, receiver, args) {
        return Reflect.apply(target, receiver, args[1] === 10_000 && remaining-- > 0 ? [args[0], 100, ...args.slice(2)] : args);
      } });
    });
    await result.getByRole('button', { name: '上传或重发报告', exact: true }).click();
    await expect(result.getByText(/评测响应未知/)).toBeVisible({ timeout: 15_000 });
    await app.evaluate(() => Reflect.get(globalThis, 'restoreEvaluationUploadTimer')());
    await expect(result.getByRole('button', { name: '上传或重发报告', exact: true })).toBeDisabled();
    await expect.poll(() => batches.length).toBe(1); expect(requests).toBe(1);
    releaseUpload();
    // Read in the Worker so this poll cannot hold the archive open during its atomic replacement.
    // The exporter writes partial receipts before individual submissions as well.
    await expect.poll(() => page.evaluate(async executionId => {
      const response = await window.flowmate.queryEvaluationResult({ executionId, view: 'quality' });
      return response.ok ? response.data.summary.export : response;
    }, executionId)).toMatchObject({
      status: 'partial', error: expect.stringMatching(/^Remote visibility unconfirmed/),
    });
    const firstExport = readReport(reportPath(root, executionId)).export;
    console.log('Synthetic first export receipt:', JSON.stringify({
      status: firstExport.status, error: firstExport.error, progress: firstExport.progress,
      postedScores: scores.length, observationReads, batches: batches.length,
    }));
    await result.getByRole('button', { name: '刷新结果', exact: true }).click();
    await expect(result.getByText('导出状态：部分完成', { exact: true })).toBeVisible();
    const firstBatches = batches.length, originalIds = new Set(batches.flat()), firstReads = observationReads; partial = false;
    await failNextDesktopRead(app, 'flowmate:query-evaluation-result', 'Synthetic saved receipt refresh failed.');
    const upload = result.getByRole('button', { name: '上传或重发报告', exact: true });
    const response = result.getByText(/暂无法确认结果|评测正在运行、导出、关闭/);
    await expect.poll(async () => {
      await upload.click();
      await expect(response).toBeVisible();
      return (await response.textContent())?.includes('暂无法确认结果');
    }).toBe(true);
    await expect(result.getByRole('button', { name: '上传或重发报告', exact: true })).toBeDisabled();
    await result.getByRole('button', { name: '刷新结果', exact: true }).click();
    await expect(result.getByText('导出状态：已完成', { exact: true })).toBeVisible();
    expect(batches.slice(firstBatches)).toEqual([]);
    expect(observationReads).toBeGreaterThan(firstReads);
    expect(observations.every(row => originalIds.has(row.metadata.localObservationId))).toBe(true);
    expect(scores.length).toBeGreaterThan(0);
    expect(scores.every(score => score.source === 'API' && observations.some(row => row.traceId === score.traceId) && Number.isFinite(score.value))).toBe(true);
    const completedBatches = batches.length;
    await result.getByRole('button', { name: '上传或重发报告', exact: true }).click();
    await expect.poll(() => projectQueries).toBe(3);
    // The previous complete receipt can remain visible while this upload is still running.
    await expect(result.getByText('已刷新导出状态。', { exact: true })).toBeVisible();
    await expect(result.getByText('导出状态：已完成', { exact: true })).toBeVisible();
    expect(batches).toHaveLength(completedBatches); expect(requests).toBe(1);
    await page.screenshot({ path: testInfo.outputPath('evaluation-result.png') });
    if (!await page.getByLabel('数据集', { exact: true }).isVisible()) await page.getByRole('button', { name: '新建评测', exact: true }).click();
    await page.getByLabel('数据集', { exact: true }).selectOption('facility-test');
    await page.getByLabel('范围', { exact: true }).selectOption('case');
    await page.getByLabel('用例', { exact: true }).selectOption('test-lines');
    await page.getByText('本次细节', { exact: true }).click();
    await page.getByLabel('每个用例的次数', { exact: true }).fill('2');
    await page.getByRole('button', { name: '预览评测', exact: true }).click();
    await page.getByRole('button', { name: '开始评测', exact: true }).click();
    await expect.poll(() => requests, { timeout: 30_000 }).toBe(2);
    await app.evaluate(() => Reflect.get(globalThis, 'evaluationStartReplyGate').release());
    await page.evaluate(async () => { await window.flowmate.getState(); await new Promise<void>(done => requestAnimationFrame(() => requestAnimationFrame(() => done()))); });
    await expect(page.getByRole('button', { name: '评测：处理中', exact: true })).toBeVisible();
    await page.setViewportSize({ width: 980, height: 420 });
    await expect(page.getByText('运行选项', { exact: true })).toHaveCount(0);
    const scrolled = await page.locator('.workspace').evaluate(element => { element.scrollTop = element.scrollHeight; return element.scrollTop; });
    expect(scrolled).toBeGreaterThan(0);
    await expect(page.getByRole('region', { name: '全局评测控制' }).getByRole('button', { name: '停止评测', exact: true })).toBeInViewport();
    await page.getByRole('region', { name: '全局评测控制' }).getByRole('button', { name: '停止评测', exact: true }).focus();
    await expect(page.getByRole('region', { name: '全局评测控制' }).getByRole('button', { name: '停止评测', exact: true })).toBeFocused();
    await page.getByTestId('workspace-sidebar').getByRole('button', { name: '发票', exact: true }).click();
    await page.getByRole('region', { name: '全局评测控制' }).getByRole('button', { name: '停止评测', exact: true }).click();
    await expect(page.getByRole('button', { name: '评测：已结束', exact: true })).toBeVisible({ timeout: 30_000 });
    const stopped = await page.evaluate(() => window.flowmate.queryEvaluationControl());
    expect(stopped).toMatchObject({ ok: true, data: { outcome: 'cancelled', stop: 'confirmed', executionIds: [expect.any(String)] } });
    if (!stopped.ok) throw Error('Synthetic cancellation unavailable');
    const cancelledId = stopped.data.executionIds[0]!; expect(cancelledId).not.toBe(executionId);
    await page.getByRole('button', { name: '评测', exact: true }).click();
    await page.getByTestId(`evaluated-${cancelledId}`).click();
    const cancelled = await page.evaluate(executionId => window.flowmate.queryEvaluationResult({ executionId, view: 'summary' }), cancelledId);
    expect(cancelled).toMatchObject({ ok: true, data: { summary: { executionComplete: false }, trials: [expect.anything(), { executionStatus: 'not-started', judgeGenerations: 0 }] } });
    await page.getByRole('button', { name: '返回列表', exact: true }).click();
    await page.getByRole('tab', { name: '模型对比', exact: true }).click();
    await page.getByLabel('基准结果', { exact: true }).selectOption(executionId);
    await page.getByLabel('对照结果', { exact: true }).selectOption(cancelledId);
    await page.getByRole('button', { name: '查看对比', exact: true }).click();
    await expect(page.getByText(/仅并列查看/)).toBeVisible();
    expect(requests).toBe(2); expect(batches).toHaveLength(completedBatches);
    const originalReport = JSON.stringify(readReport(reportPath(root, executionId)));
    await killOwnedEvaluationWorker(app, root);
    if (!await page.getByLabel('数据集', { exact: true }).isVisible()) await page.getByRole('button', { name: '新建评测', exact: true }).click();
    await page.getByLabel('数据集', { exact: true }).selectOption('facility-test');
    await page.getByLabel('范围', { exact: true }).selectOption('case');
    await page.getByLabel('用例', { exact: true }).selectOption('test-lines');
    await page.getByRole('button', { name: '预览评测', exact: true }).click();
    await expect(page.getByRole('button', { name: '开始评测', exact: true })).toBeEnabled({ timeout: 30_000 });
    await expect(page.getByRole('region', { name: '全局评测控制' })).toHaveCount(0);
    await page.getByRole('button', { name: '开始评测', exact: true }).click();
    await expect.poll(() => requests, { timeout: 30_000 }).toBe(3);
    const quitting = await page.evaluate(() => window.flowmate.queryEvaluationControl());
    if (!quitting.ok) throw Error('Synthetic active control unavailable');
    const quitExecution = quitting.data.executionIds[0]!;
    await closeDesktopFixture(app, userData); closed = true;
    const quitReport = readReport(reportPath(root, quitExecution));
    expect(quitReport.endedAt).not.toBeNull();
    expect(quitReport.trials[0]!.execution?.evidence.cleanup).toMatchObject({ present: true, actual: { closed: true, stopped: true } });
    app = await electron.launch({ executablePath: join(repository, 'node_modules/electron/dist/electron.exe'),
      args: [join(repository, 'out/main/index.js')], env: desktopEnvironment(userData), timeout: 30_000 }); closed = false;
    const reopened = await app.firstWindow(); await reopened.getByTestId('workspace-sidebar').getByRole('button', { name: '发票', exact: true }).click(); await reopened.getByRole('heading', { name: '发票', exact: true }).waitFor();
    await reopened.getByRole('button', { name: '评测', exact: true }).click();
    const restored = await reopened.evaluate(executionId => window.flowmate.queryEvaluationResult({ executionId, view: 'summary' }), quitExecution);
    expect(restored).toMatchObject({ ok: true, data: { summary: { executionComplete: false } } });
    expect(await reopened.evaluate(() => window.flowmate.queryEvaluationControl())).toMatchObject({ ok: true, data: { state: 'idle', executionIds: [] } });
    expect(requests).toBe(3); expect(batches).toHaveLength(completedBatches);
    expect(JSON.stringify(readReport(reportPath(root, executionId)))).toBe(originalReport);
  } catch (error) {
    failure = error as Error;
    if (!closed) console.log('Synthetic evaluation control:', await (await app.firstWindow()).evaluate(() => window.flowmate.queryEvaluationControl()));
    if (!closed) console.log('Synthetic visible status:', await (await app.firstWindow()).getByRole('status').allTextContents());
  }
  finally { release(); releaseSecond(); releaseUpload(); if (!closed) await closeDesktopFixture(app, userData, failure); await server.stop(); await platform.stop(); }
  if (failure) {
    // File diagnostics must wait for the existing shutdown to finish any export writes.
    if (uploadExecution) {
      const savedReport = readReport(reportPath(root, uploadExecution)), saved = savedReport.export;
      const expectedScores = savedReport.trials.flatMap(trial =>
        trial.scores.filter(score => score.value !== null).map(score => ({
          id: [trial.traceId, score.metricId, score.version].join(':'),
          traceId: trial.traceId,
          name: score.name,
          value: score.value,
          timestamp: savedReport.endedAt,
          source: 'API',
        })),
      );
      console.log('Synthetic export progress:', JSON.stringify({
        partial, projectQueries, observationReads, postedScores: scores.length, batches: batches.length,
        status: saved.status, error: saved.error, export: saved, expectedScores,
        fixtureScoreRows: scores.map(score => ({ ...score, subject: { kind: 'trace', id: score.traceId } })),
      }, null, 2));
    }
    throw failure;
  }
  const db = new Database(join(userData, 'data/app.sqlite'), { readonly: true });
  try { expect(db.query('SELECT count(*) AS count FROM runs').get()).toMatchObject({ count: 0 }); } finally { db.close(); }
});

test('an active Worker crash preserves partial evidence and stopping uncertainty across a read-only channel recovery', async () => {
  test.setTimeout(90_000);
  const userData = await mkdtemp(join(tmpdir(), 'flowmate-p16-crash-')), root = evaluationFixture(userData);
  writeFileSync(join(root, 'agent-eval/src/datasets/facility-test/dataset.json'), JSON.stringify({ ...manifest, scoring: { ...manifest.scoring, judges: [] } }));
  let release!: () => void, requests = 0;
  const held = new Promise<void>(done => { release = done; });
  const server = await createHttpProvider(async () => { requests++; await held; return Response.json({ error: 'Synthetic interrupted request' }, { status: 503 }); });
  const app = await electron.launch({ executablePath: join(repository, 'node_modules/electron/dist/electron.exe'),
    args: [join(repository, 'out/main/index.js')], env: desktopEnvironment(userData), timeout: 30_000 });
  let failure: Error | undefined, closeAttempted = false;
  try {
    const page = await app.firstWindow(); await page.getByTestId('workspace-sidebar').getByRole('button', { name: '发票', exact: true }).click(); await page.getByRole('heading', { name: '发票', exact: true }).waitFor();
    await expect.poll(async () => { const state = await page.evaluate(() => window.flowmate.getState()); return state.ok && state.data.ready; }).toBe(true);
    const configured = await page.evaluate(async baseUrl => {
      const state = await window.flowmate.getState(); if (!state.ok) throw Error('Synthetic desktop not ready');
      return window.flowmate.saveEvaluationSettings({ expectedRevision: state.data.settings.revision, role: 'agent',
        connection: { api: 'openai-completions', baseUrl, model: 'openai/gpt-4o-mini' }, apiKey: 'synthetic-crash-agent-key' });
    }, `http://127.0.0.1:${server.port}/v1`);
    expect(configured.ok).toBe(true);
    await page.getByRole('button', { name: '评测', exact: true }).click();
    if (!await page.getByLabel('数据集', { exact: true }).isVisible()) await page.getByRole('button', { name: '新建评测', exact: true }).click();
    await page.getByLabel('数据集', { exact: true }).selectOption('facility-test');
    await page.getByLabel('范围', { exact: true }).selectOption('case');
    await page.getByLabel('用例', { exact: true }).selectOption('test-lines');
    await page.getByRole('button', { name: '预览评测', exact: true }).click();
    await page.getByRole('button', { name: '开始评测', exact: true }).click();
    await expect.poll(() => requests, { timeout: 30_000 }).toBe(1);
    const active = await page.evaluate(() => window.flowmate.queryEvaluationControl()); if (!active.ok) throw Error('Synthetic active control missing');
    const executionId = active.data.executionIds[0]!;
    await killOwnedEvaluationWorker(app, root);
    await expect(page.getByRole('button', { name: '评测：已中断', exact: true })).toBeVisible();
    const interrupted = await page.evaluate(() => window.flowmate.queryEvaluationControl());
    expect(interrupted).toMatchObject({ ok: true, data: { batchId: active.data.batchId, state: 'interrupted', stop: 'unconfirmed' } });
    const original = JSON.stringify(readReport(reportPath(root, executionId)));
    const result = await page.evaluate(executionId => window.flowmate.queryEvaluationResult({ executionId, view: 'summary' }), executionId);
    expect(result).toMatchObject({ ok: true, data: { summary: { executionComplete: false, scoring: 'pending' } } });
    expect(await page.evaluate(() => window.flowmate.queryEvaluationControl())).toEqual(interrupted);
    expect(await page.evaluate(() => window.flowmate.startEvaluation({ previewId: 'synthetic-unaccepted-preview', requestId: 'synthetic-after-crash' })))
      .toMatchObject({ ok: false, error: { code: 'evaluation_busy' } });
    expect(requests).toBe(1); expect(JSON.stringify(readReport(reportPath(root, executionId)))).toBe(original);
    const desktop = app.process();
    closeAttempted = true;
    await closeDesktopFixture(app, userData);
    expect(desktop.exitCode).toBe(0);
    expect(requests).toBe(1);
    expect(JSON.stringify(readReport(reportPath(root, executionId)))).toBe(original);
  } catch (error) { failure = error as Error; throw error; }
  finally {
    release();
    try { if (!closeAttempted) await closeDesktopFixture(app, userData, failure); }
    finally { await server.stop(); }
  }
});

test('P16 Main and Preload save dedicated credentials without model calls and retain them through business settings saves', async () => {
  test.setTimeout(90_000);
  const userData = await mkdtemp(join(tmpdir(), 'flowmate-p16-desktop-')); let requests = 0;
  evaluationFixture(userData);
  const server = await createHttpProvider(() => { requests++; return Response.json({ error: 'Synthetic unexpected call' }, { status: 500 }); });
  const app = await electron.launch({ executablePath: join(repository, 'node_modules/electron/dist/electron.exe'),
    args: [join(repository, 'out/main/index.js')], env: desktopEnvironment(userData), timeout: 30_000 });
  let failure: Error | undefined;
  try {
    const page = await app.firstWindow(); await page.getByTestId('workspace-sidebar').getByRole('button', { name: '发票', exact: true }).click(); await page.getByRole('heading', { name: '发票', exact: true }).waitFor({ timeout: 20_000 });
    expect(await page.evaluate(() => typeof Reflect.get(window.flowmate, 'saveEvaluationSettings'))).toBe('function');
    const result = await page.evaluate(async ({ baseUrl, missingId }) => {
      const original = await window.flowmate.getState(); if (!original.ok) return original;
      const saved = await window.flowmate.saveEvaluationSettings({ expectedRevision: original.data.settings.revision,
        role: 'agent', connection: { api: 'openai-completions', baseUrl, model: 'synthetic-desktop-model' }, apiKey: 'synthetic-p16-desktop-key' });
      if (!saved.ok) return saved;
      const configured = await window.flowmate.getState(); if (!configured.ok) return configured;
      const { evaluation: omitted, ...business } = configured.data.settings;
      const changed = await window.flowmate.saveSettings({ ...business, profile: { ...business.profile, displayName: 'Synthetic P16 user' } });
      const control = await window.flowmate.queryEvaluationControl();
      const missing = await window.flowmate.queryEvaluationResult({ executionId: missingId, view: 'summary' });
      const compared = await window.flowmate.compareEvaluation({ left: missingId, right: missingId });
      const invalidList = await window.flowmate.listEvaluationExecutions({ offset: -1 });
      return { original, saved, configured, changed, control, missing, compared, invalidList };
    }, { baseUrl: `http://127.0.0.1:${server.port}/v1`, missingId: 'synthetic-p16-missing-' + randomUUID() });
    expect(result).toMatchObject({ saved: { ok: true, data: { role: 'agent', credentials: { agent: 'configured', judge: 'missing' } } },
      configured: { ok: true, data: { evaluationCredentials: { agent: 'configured', judge: 'missing' } } },
      changed: { ok: true, data: { defaultModelId: null, evaluation: { agent: { model: 'synthetic-desktop-model' }, judge: null } } },
      control: { ok: true, data: { state: 'idle', executionIds: [] } },
      missing: { ok: false, error: { code: 'evaluation_report_invalid' } },
      compared: { ok: false, error: { code: 'evaluation_not_comparable' } },
      invalidList: { ok: false, error: { code: 'input_invalid' } } });
    expect(JSON.stringify(result)).not.toContain('synthetic-p16-desktop-key');
    expect(readFileSync(join(userData, 'data/settings.json'), 'utf8')).not.toContain('synthetic-p16-desktop-key');
    expect(requests).toBe(0);
  } catch (error) { failure = error as Error; throw error; }
  finally { await closeDesktopFixture(app, userData, failure); await server.stop(); }
  const db = new Database(join(userData, 'data/app.sqlite'), { readonly: true });
  try { expect(db.query('SELECT count(*) AS count FROM runs').get()).toMatchObject({ count: 0 }); } finally { db.close(); }
});

test('P16 public desktop operations inspect and review an isolated Case while missing-report upload performs no platform writes', async () => {
  test.setTimeout(90_000);
  const userData = await mkdtemp(join(tmpdir(), 'flowmate-p16-case-desktop-')), root = evaluationFixture(userData);
  unlinkSync(join(root, 'data/invoices/voxel51/000001/content.md'));
  let requests = 0;
  const server = await createHttpProvider(() => { requests++; return Response.json({ error: 'Synthetic unexpected platform request' }, { status: 500 }); });
  mkdirSync(join(root, 'agent-eval/configs'), { recursive: true });
  writeFileSync(join(root, 'agent-eval/configs/.env'), [
    `LANGFUSE_BASE_URL=http://127.0.0.1:${server.port}`, 'LANGFUSE_PUBLIC_KEY=synthetic-electron-platform-public',
    'LANGFUSE_SECRET_KEY=synthetic-electron-platform-secret', '',
  ].join('\n'));
  const app = await electron.launch({ executablePath: join(repository, 'node_modules/electron/dist/electron.exe'),
    args: [join(repository, 'out/main/index.js')], env: desktopEnvironment(userData), timeout: 30_000 });
  let failure: Error | undefined;
  try {
    const page = await app.firstWindow(); await page.getByTestId('workspace-sidebar').getByRole('button', { name: '发票', exact: true }).click(); await page.getByRole('heading', { name: '发票', exact: true }).waitFor({ timeout: 20_000 });
    const result = await page.evaluate(async () => {
      const catalog = await window.flowmate.queryEvaluationCatalog({ view: 'list' });
      if (!catalog.ok || catalog.data.view !== 'list' || catalog.data.page.total !== 3) return { catalog };
      const selected = await window.flowmate.queryEvaluationCatalog({ view: 'case', datasetId: 'facility-test', caseId: 'test-fields', limit: 500 });
      if (!selected.ok || selected.data.view !== 'case') return { catalog, selected };
      const target = { kind: 'case-quality' as const, datasetId: 'facility-test', caseId: 'test-fields', caseViewId: selected.data.caseViewId };
      const saved = await window.flowmate.addEvaluationFeedback({ target, operationId: 'synthetic-electron-feedback',
        reviewer: 'synthetic-reviewer', verdict: 'bad', note: 'Synthetic material is missing.' });
      const feedback = await window.flowmate.queryEvaluationFeedback({ target: { kind: target.kind, datasetId: target.datasetId, caseId: target.caseId },
        operationId: 'synthetic-electron-feedback' });
      const uploaded = await window.flowmate.exportEvaluation({ executionId: 'synthetic-missing-report', operationId: 'synthetic-electron-upload' });
      const control = await window.flowmate.queryEvaluationControl();
      return { catalog, selected, saved, feedback, uploaded, control };
    });
    expect(result).toMatchObject({ catalog: { ok: true, data: { view: 'list', page: { total: 3 } } },
      selected: { ok: true, data: { caseId: 'test-fields', gaps: [{ path: 'voxel51/000001/content.md', reason: 'missing' }] } },
      saved: { ok: true, data: { operationId: 'synthetic-electron-feedback', record: { reviewer: 'synthetic-reviewer' } } },
      feedback: { ok: true, data: { operation: { id: 'synthetic-electron-feedback', validity: 'current' }, formalAcceptance: 'pending' } },
      uploaded: { ok: false, error: { code: 'evaluation_export_failed' } }, control: { ok: true, data: { state: 'idle', executionIds: [] } } });
    expect(requests).toBe(0); expect(JSON.stringify(result)).not.toContain('synthetic-electron-platform-secret');
    expect(readFeedbackRecords(root)).toHaveLength(1);
  } catch (error) { failure = error as Error; throw error; }
  finally { await closeDesktopFixture(app, userData, failure); await server.stop(); }
  const db = new Database(join(userData, 'data/app.sqlite'), { readonly: true });
  try { expect(db.query('SELECT count(*) AS count FROM runs').get()).toMatchObject({ count: 0 }); } finally { db.close(); }
});

test('Models selects local Codex execution and scoring models independently without running them', async () => {
  test.setTimeout(90_000);
  const userData = await mkdtemp(join(tmpdir(), 'flowmate-codex-models-'));
  evaluationFixture(userData);
  const codexHome = join(userData, 'codex-account-fixture');
  mkdirSync(codexHome);
  const claims = Buffer.from(JSON.stringify({ exp: 4_102_444_800 })).toString('base64url');
  const token = `synthetic.${claims}.fixture`;
  writeFileSync(join(codexHome, 'auth.json'), JSON.stringify({ auth_mode: 'chatgpt', tokens: { access_token: token } }));
  const catalogPath = join(codexHome, 'catalog.json');
  writeFileSync(catalogPath, JSON.stringify({ models: [{ slug: 'gpt-6.2-astra', context_window: 272000,
    input_modalities: ['text'], supported_reasoning_levels: [{ effort: 'medium' }, { effort: 'max' }] }] }));
  const codexCatalog = markCodexExecutionModels({ executable: 'C:/synthetic/codex.exe', catalogPath, models: [
    { id: 'codex-default', name: 'Codex 默认测试模型', isDefault: true, efforts: ['low', 'high'], defaultEffort: 'low' },
    { id: 'gpt-6.2-astra', name: 'GPT-6.2 Astra', isDefault: false, efforts: ['medium', 'max'], defaultEffort: 'medium' },
  ] }, []);
  const app = await electron.launch({ executablePath: join(repository, 'node_modules/electron/dist/electron.exe'),
    args: [join(repository, 'out/main/index.js')], env: { ...desktopEnvironment(userData), CODEX_HOME: codexHome }, timeout: 30_000 });
  let failure: Error | undefined;
  try {
    const page = await app.firstWindow();
    await app.evaluate(({ ipcMain }, codexCatalog) => {
      const channel = 'flowmate:list-evaluation-codex-models';
      ipcMain.removeHandler(channel);
      ipcMain.handle(channel, () => ({ ok: true, data: codexCatalog }));
    }, codexCatalog);
    page.setDefaultTimeout(10_000);
    await page.getByTestId('workspace-sidebar').getByRole('button', { name: '发票', exact: true }).click();
    await expect.poll(() => page.evaluate(() => window.flowmate.getState()), { timeout: 20_000 })
      .toMatchObject({ ok: true, data: { ready: true } });
    await page.getByRole('button', { name: '模型', exact: true }).click();
    await page.getByRole('tab', { name: '评测执行模型', exact: true }).click();
    const agent = page.getByRole('form', { name: '评测执行模型设置' });
    await agent.getByRole('combobox', { name: '接口类型', exact: true }).selectOption('codex-cli', { timeout: 5_000 });
    const agentModel = agent.getByRole('combobox', { name: 'Codex 模型', exact: true });
    await expect(agentModel).toHaveValue('gpt-6.2-astra');
    await expect(agentModel.locator('option[value="codex-default"]')).toHaveCount(0);
    await expect(agent.getByRole('combobox', { name: '思考强度', exact: true })).toHaveValue('medium');
    await agent.getByRole('combobox', { name: '思考强度', exact: true }).selectOption('max');
    await agent.getByRole('button', { name: '保存执行模型', exact: true }).click();
    await expect(agent.getByText('执行模型配置已保存。')).toBeVisible();
    await page.getByRole('tab',{name:'评分模型',exact:true}).click();
    const judge = page.getByRole('form', { name: '评测评分模型设置' });
    await judge.getByRole('combobox', { name: '接口类型', exact: true }).selectOption('codex-cli');
    const model = judge.getByRole('combobox', { name: 'Codex 模型', exact: true });
    const effort = judge.getByRole('combobox', { name: '思考强度', exact: true });
    await expect(model).toHaveValue('codex-default', { timeout: 5_000 });
    await expect(effort).toHaveValue('low');
    await effort.selectOption('high');
    await judge.getByRole('button', { name: '保存评分模型', exact: true }).click();
    await expect(judge.getByText('评分模型配置已保存。')).toBeVisible();
    await expect.poll(() => page.evaluate(() => window.flowmate.getState())).toMatchObject({ ok: true, data: {
      evaluationCredentials: { agent: 'configured', judge: 'configured' },
      settings: { evaluation: { agent: { provider: 'codex-cli', model: 'gpt-6.2-astra', reasoningEffort: 'max', catalogPath },
        judge: { provider: 'codex-cli', model: 'codex-default', reasoningEffort: 'high',
          executable: 'C:/synthetic/codex.exe', catalogPath } } },
    } });
    expect(JSON.stringify(await page.evaluate(() => window.flowmate.getState()))).not.toContain(token);
  } catch (error) { failure = error instanceof Error ? error : new Error(String(error)); throw failure; }
  finally { await closeDesktopFixture(app, userData, failure); }
});

test('Models configures independent Evaluation Agent and Judge credentials without contacting either model', async ({}, testInfo) => {
  test.setTimeout(90_000);
  const userData = await mkdtemp(join(tmpdir(), 'flowmate-p16-models-ui-')); evaluationFixture(userData);
  let requests = 0;
  const server = await createHttpProvider(() => { requests++; return Response.json({ error: 'Synthetic unexpected model request' }, { status: 500 }); });
  const app = await electron.launch({ executablePath: join(repository, 'node_modules/electron/dist/electron.exe'),
    args: [join(repository, 'out/main/index.js')], env: desktopEnvironment(userData), timeout: 30_000 });
  let failure: Error | undefined;
  try {
    const page = await app.firstWindow(); await page.getByTestId('workspace-sidebar').getByRole('button', { name: '发票', exact: true }).click(); await page.getByRole('heading', { name: '发票', exact: true }).waitFor({ timeout: 20_000 });
    await page.getByRole('button', { name: '模型', exact: true }).click();
    await page.getByRole('tab', { name: '评测执行模型', exact: true }).click();
    const originalState = await page.evaluate(() => window.flowmate.getState()); expect(originalState.ok).toBe(true);
    const agent = page.getByRole('form', { name: '评测执行模型设置' }), judge = page.getByRole('form', { name: '评测评分模型设置' });
    const executionTab=page.getByRole('tab',{name:'评测执行模型',exact:true});
    const scoringTab=page.getByRole('tab',{name:'评分模型',exact:true});
    await expect(agent).toBeVisible({ timeout: 5000 });
    await expect(judge).toBeHidden();
    await executionTab.press('ArrowRight');
    await expect(scoringTab).toBeFocused();
    await expect(judge).toBeVisible();
    await expect(agent).toBeHidden();
    await scoringTab.press('ArrowLeft');
    await expect(executionTab).toBeFocused();
    const baseUrl = `http://127.0.0.1:${server.port}/v1`;
    await agent.getByLabel('服务地址', { exact: true }).fill(baseUrl);
    await agent.getByLabel('模型标识', { exact: true }).fill('gpt-4o-mini');
    await agent.getByLabel('API 密钥', { exact: true }).fill('synthetic-p16-agent-ui-key');
    await agent.getByRole('button', { name: '保存执行模型', exact: true }).click();
    await expect(agent.getByText('密钥已安全保存。', { exact: true })).toBeVisible();
    await expect(agent.getByLabel('API 密钥', { exact: true })).toHaveValue('');
    await page.getByRole('tab',{name:'评分模型',exact:true}).click();
    await expect(judge.getByLabel('超时时间（毫秒）', { exact: true })).toHaveValue('180000');
    await judge.getByLabel('服务地址', { exact: true }).fill(baseUrl);
    await judge.getByLabel('模型标识', { exact: true }).fill('gpt-4o-mini');
    await judge.getByLabel('API 密钥', { exact: true }).fill('synthetic-p16-judge-ui-key');
    await judge.getByRole('button', { name: '保存评分模型', exact: true }).click();
    await expect(judge.getByText('密钥已安全保存。', { exact: true })).toBeVisible();
    await failNextDesktopRead(app, 'flowmate:get-state', 'Synthetic saved settings refresh failed.');
    await judge.getByRole('button', { name: '刷新评分模型配置', exact: true }).click();
    await expect(judge.getByText('暂无法刷新配置。', { exact: true })).toBeVisible();
    const saved = await page.evaluate(() => window.flowmate.getState());
    expect(saved).toMatchObject({ ok: true, data: { settings: { defaultModelId: null, models: [], evaluation: {
      agent: { model: 'gpt-4o-mini' }, judge: { model: 'gpt-4o-mini', timeoutMs: 180000 } } },
      evaluationCredentials: { agent: 'configured', judge: 'configured' } } });
    if (saved.ok) {
      const agentProfile = saved.data.settings.evaluation?.agent, judgeProfile = saved.data.settings.evaluation?.judge;
      expect(agentProfile && 'credentialRef' in agentProfile).toBe(true);
      expect(judgeProfile && 'credentialRef' in judgeProfile).toBe(true);
      if (agentProfile && 'credentialRef' in agentProfile && judgeProfile && 'credentialRef' in judgeProfile)
        expect(agentProfile.credentialRef).not.toBe(judgeProfile.credentialRef);
    }
    expect(JSON.stringify(saved)).not.toContain('synthetic-p16-agent-ui-key');
    expect(JSON.stringify(saved)).not.toContain('synthetic-p16-judge-ui-key');
    await expect(judge.getByRole('button', { name: '保存评分模型', exact: true })).toBeEnabled();
    if (originalState.ok && saved.ok) {
      await app.evaluate(({ BrowserWindow }, previous) => {
        BrowserWindow.getAllWindows()[0]?.webContents.send('flowmate:event', { type: 'host_state', state: { ...previous, ready: false } });
      }, originalState.data);
      await expect(page.getByRole('heading',{name:'暂时无法打开工作区'})).toBeVisible();
      for(const role of ['执行','评分']){
        const form=page.locator('form[aria-label="评测'+role+'模型设置"]');
        await expect(form).toBeHidden();
        await expect(form.locator('button[type="submit"]')).toBeDisabled();
        await expect(form).toContainText('密钥已安全保存。');
      }
      await app.evaluate(({ BrowserWindow }, current) => {
        BrowserWindow.getAllWindows()[0]?.webContents.send('flowmate:event', { type: 'host_state', state: current });
      }, saved.data);
      await expect(judge.getByText('密钥已安全保存。',{exact:true})).toBeVisible();
    }
    await executionTab.click();
    await expect(agent.getByText('密钥已安全保存。',{exact:true})).toBeVisible();
    await agent.getByLabel('服务地址', { exact: true }).fill(baseUrl + '/changed-target');
    await agent.getByRole('button', { name: '保存执行模型', exact: true }).click();
    await expect(agent.getByText('请为此模型配置 API 密钥。', { exact: true })).toBeVisible();
    await scoringTab.click();
    await expect(judge.getByText('密钥已安全保存。', { exact: true })).toBeVisible();
    await executionTab.click();
    await expect(agent.getByLabel('服务地址',{exact:true})).toHaveValue(baseUrl+'/changed-target');
    await agent.getByRole('button', { name: '清除执行模型', exact: true }).click();
    await expect(agent.getByText('尚未保存连接。', { exact: true })).toBeVisible();
    const cleared = await page.evaluate(() => window.flowmate.getState());
    expect(cleared).toMatchObject({ ok: true, data: { settings: { defaultModelId: null, evaluation: { agent: null, judge: { model: 'gpt-4o-mini' } } },
      evaluationCredentials: { agent: 'missing', judge: 'configured' } } });
    expect(requests).toBe(0);
    await page.screenshot({ path: testInfo.outputPath('models.png') });
  } catch (error) { failure = error as Error; throw error; }
  finally { await closeDesktopFixture(app, userData, failure); await server.stop(); }
});
