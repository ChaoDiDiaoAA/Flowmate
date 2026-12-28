import { _electron as electron, type Page } from 'playwright';
import { expect, test as it } from '@playwright/test';
import { join, resolve } from 'node:path';
import { mkdirSync, writeFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { tmpdir } from 'node:os';
import { cleanupResources, closeDesktopFixture, createHttpProvider, installReadGate, mkdtemp, Database } from '../support/resources.ts';

it.afterEach(cleanupResources);
const repository = resolve(import.meta.dirname, '../..');
function environment() {
  const env: Record<string, string> = {};
  for (const key of ['PATH', 'Path', 'SystemRoot', 'SYSTEMROOT', 'COMSPEC', 'PATHEXT', 'TEMP', 'TMP', 'WINDIR', 'USERPROFILE', 'HOME', 'LOCALAPPDATA', 'APPDATA'])
    if (process.env[key]) env[key] = process.env[key]!;
  return env;
}
const launch = (userData: string, sourceRoot?: string) => electron.launch({
  executablePath: join(repository, 'node_modules/electron/dist/electron.exe'), args: [join(repository, 'out/main/index.js')],
  env: { ...environment(), FLOWMATE_TEST_MODE: '1', FLOWMATE_TEST_USER_DATA_ROOT: userData,
    ...(sourceRoot ? { FLOWMATE_TEST_INVOICE_SOURCE_ROOT: sourceRoot } : {}) }, timeout: 30_000,
});

async function waitForHost(page: Page) {
  await expect.poll(() => page.evaluate(() => window.flowmate.getState()), { timeout: 20_000 })
    .toMatchObject({ ok: true, data: { ready: true } });
}
it('[F12-15/19/24/25] enables the extension, executes a real invoice tool, diagnoses, stops, releases and reads history after restart', async () => {
  it.setTimeout(90_000);
  const userData = await mkdtemp(join(tmpdir(), 'flowmate-p12-ui-')), sourceRoot = await mkdtemp(join(tmpdir(), 'flowmate-p12-ui-source-'));
  const dir = join(sourceRoot, '000001'); mkdirSync(dir);
  const contents = { 'original.png': Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/a54AAAAASUVORK5CYII=', 'base64'),
    'content.json': Buffer.from(JSON.stringify([{ type: 'text', text: 'Total 113.00', bbox: [0, 0, 1, 1], page_idx: 0 }])),
    'pages.json': Buffer.from(JSON.stringify([{ pageNumber: 1, text: 'Total 113.00', blockCount: 1 }])) };
  for (const [name, bytes] of Object.entries(contents)) writeFileSync(join(dir, name), bytes);
  writeFileSync(join(dir, 'metadata.json'), JSON.stringify({ schemaVersion: 1, sampleId: '000001', datasetId: 'voxel51-hq-invoice-ocr',
    sourceRecordId: 'p12-ui', datasetRevision: 'p12-ui-v1', qualityStatus: 'complete', allowedUsesClaim: ['local test'], licenseVerification: 'not_verified',
    files: Object.entries(contents).map(([path, bytes]) => ({ path, bytes: bytes.length })) }));
  // Seed real imported material and a Session through Composition. No Run, result or SDK proof is fabricated.
  const script = `import { createApplication } from './apps/composition.ts'; import { resolveProductPaths } from '@flowmate/shared';
    const need=r=>{if(!r.ok)throw new Error(r.error.code);return r.data;}; const input=JSON.parse(await Bun.stdin.text());
    const app=need(await createApplication({paths:need(resolveProductPaths(input.userData)),invoiceSourceRoot:input.sourceRoot}));
    try {const doc=need(await app.importInvoiceMaterial(input.sourceRoot+'/000001'));const session=need(await app.createSession({title:'P12 invoice'}));
      const other=need(await app.createSession({title:'P12 empty'}));
      let w=need(await app.readWorkspace());w=need(await app.updateWorkspace({expectedRevision:w.revision,change:{kind:'session',sessionId:session.sessionId}}));
      need(await app.updateWorkspace({expectedRevision:w.revision,change:{kind:'document',documentId:doc.documentRef.id}}));
      const page=need(await app.readDocumentPage({documentId:doc.documentRef.id,page:1,afterBlockId:null,limit:10}));
      console.log(JSON.stringify({sessionId:session.sessionId,otherSessionId:other.sessionId,args:{documentId:doc.documentRef.id,sources:[{documentId:doc.documentRef.id,version:doc.documentRef.version,
        artifactId:doc.parsedArtifactId,page:1,blockId:page.blocks[0].id,quote:'Total 113.00'}]}}));
    } finally {need(await app.close());}`;
  const child = spawn('bun', ['--no-env-file', '--eval', script], { cwd: repository, env: environment(), windowsHide: true, stdio: 'pipe' });
  let stdout = '', stderr = ''; child.stdout.on('data', value => { stdout += value; }); child.stderr.on('data', value => { stderr += value; });
  child.stdin.end(JSON.stringify({ userData, sourceRoot }));
  const exit = await new Promise<number | null>((resolveExit, reject) => { child.on('error', reject); child.on('exit', resolveExit); });
  expect(exit, stderr).toBe(0); const seed = JSON.parse(stdout.trim().split('\n').at(-1)!);
  const payloads: any[] = []; let unblock!: () => void;
  const barrier = new Promise<void>(resolveBarrier => { unblock = resolveBarrier; });
  const provider = await createHttpProvider(async request => {
    payloads.push(await request.json()); if (payloads.length === 3) await barrier;
    const tool = payloads.length === 1;
    const delta = tool ? { role: 'assistant', tool_calls: [{ index: 0, id: 'p12-ui-source', type: 'function',
      function: { name: 'check_invoice_sources', arguments: JSON.stringify(seed.args) } }] } : { role: 'assistant', content: 'P12 controlled answer.' };
    const chunk = (value: unknown, finish: string | null) => `data: ${JSON.stringify({ id: 'p12-ui', choices: [{ index: 0, delta: value, finish_reason: finish }] })}\n\n`;
    return new Response(chunk(delta, null) + chunk({}, tool ? 'tool_calls' : 'stop') + 'data: [DONE]\n\n', { headers: { 'content-type': 'text/event-stream' } });
  });
  let app = await launch(userData, sourceRoot), failure: Error | undefined;
  try {
    let page = await app.firstWindow(); await waitForHost(page);
    const saved = await page.evaluate(async baseUrl => {
      const state = await window.flowmate.getState(); if (!state.ok) throw new Error(state.error.code);
      return window.flowmate.saveSettings({ ...state.data.settings, models: [{ id: 'p12-ui', credentialRef: '00000000000000000000000000000012', name: 'P12 UI',
        kind: 'custom', providerId: null, baseUrl, model: 'p12-ui', api: 'openai-completions', contextWindow: 64000, maxTokens: 16384, reasoning: false }],
        defaultModelId: 'p12-ui' }, { modelId: 'p12-ui', apiKey: 'synthetic-p12-ui-key' });
    }, `http://127.0.0.1:${provider.port}/v1`); expect(saved.ok).toBe(true);
    await page.reload(); await waitForHost(page);
    await page.getByRole('button', { name: '扩展', exact: true }).click();
    await expect(page.getByRole('heading', { name: '扩展与权限', exact: true })).toBeVisible();
    await page.getByRole('region', { name: '扩展配置', exact: true }).getByRole('switch', { name: '启用发票核对', exact: true }).click(); await expect(page.getByRole('status').filter({ hasText: '已保存' })).toBeVisible();
    await page.getByRole('region', { name: '扩展配置', exact: true }).getByRole('button', { name: '发票核对', exact: true }).click();
    await expect(page.getByRole('combobox', { name: '会话', exact: true })).toHaveValue(String(seed.sessionId));
    await expect(page.getByText('该会话暂未加载扩展。', { exact: false })).toBeVisible();
    await page.getByRole('button', { name: '普通对话', exact: true }).click();
    await page.getByRole('textbox', { name: '消息输入框', exact: true }).fill('Check the selected invoice');
    await page.getByRole('button', { name: '发送', exact: true }).click();
    await expect.poll(() => payloads.length).toBe(2);
    await page.getByRole('button', { name: '会话扩展状态', exact: true }).click();
    await expect.poll(() => page.evaluate(() => window.flowmate.queryRuntimeState())).toMatchObject({ ok: true, data: { active: null } });
    await page.getByRole('button', { name: '刷新扩展', exact: true }).click();
    await expect(page.getByTestId('extension-instance')).toContainText('可用');
    await page.screenshot({ path: it.info().outputPath('extension-session-loaded.png') });
    const actual = await page.evaluate(sessionId => window.flowmate.querySessionExtensions({ sessionId }), seed.sessionId);
    if (!actual.ok || !actual.data.instances[0]) throw new Error('Actual instance missing'); const firstId = actual.data.instances[0].instanceId;
    const runs = await page.evaluate(sessionId => window.flowmate.listSessionRuns({ sessionId }), seed.sessionId);
    if (!runs.ok || !runs.data.items[0]) throw new Error('Actual Run missing'); const runId = runs.data.items[0].runId;
    const feedback = payloads[1].messages.find((message: any) => message.role === 'tool'); expect(JSON.parse(feedback.content)).toMatchObject({ results: [{ status: 'valid' }] });
    await page.getByRole('button', { name: '检查发票核对扩展', exact: true }).click();
    await expect(page.getByRole('status').filter({ hasText: '发票核对扩展检查通过。' })).toBeVisible(); expect(payloads).toHaveLength(2);
    await installReadGate(app, userData);
    await app.evaluate(() => Reflect.get(globalThis, 'contextReadGate').fail(1, 'execute_extension_command'));
    await page.getByRole('button', { name: '检查发票核对扩展', exact: true }).click();
    await expect(page.getByRole('status').filter({ hasText: '检查结果待确认' })).toBeVisible();
    await page.screenshot({ path: it.info().outputPath('extension-check-unconfirmed.png') });
    await app.evaluate(() => Reflect.get(globalThis, 'contextReadGate').restore());
    // A held S1 runtime response must not start an S1 read after the page has selected S2.
    await installReadGate(app, userData);
    await app.evaluate(() => Reflect.get(globalThis, 'contextReadGate').hold(1, 'query_runtime_state'));
    await page.getByRole('button', { name: '刷新扩展', exact: true }).click();
    await expect.poll(() => app.evaluate(() => Reflect.get(globalThis, 'contextReadGate').held.length)).toBe(1);
    await app.evaluate(() => Reflect.get(globalThis, 'contextReadGate').hold(1, 'query_session_extensions'));
    await page.getByRole('region', { name: '扩展配置', exact: true }).getByRole('button', { name: '发票核对', exact: true }).click();
    await page.getByRole('combobox', { name: '会话', exact: true }).selectOption(String(seed.otherSessionId));
    await expect.poll(() => app.evaluate(() => Reflect.get(globalThis, 'contextReadGate').held.length)).toBe(2);
    await app.evaluate(() => Reflect.get(globalThis, 'contextReadGate').release(0));
    await app.evaluate(() => Reflect.get(globalThis, 'contextReadGate').release(1));
    await expect(page.getByTestId('extension-session-pending')).toHaveCount(0);
    await expect(page.getByTestId('extension-instance')).toHaveCount(0);
    await app.evaluate(() => Reflect.get(globalThis, 'contextReadGate').restore());
    await page.getByRole('region', { name: '扩展配置', exact: true }).getByRole('button', { name: '发票核对', exact: true }).click();
    await page.getByRole('combobox', { name: '会话', exact: true }).selectOption(String(seed.sessionId));
    await expect(page.getByTestId('extension-instance')).not.toContainText(firstId);
    expect(await page.evaluate(sessionId => window.flowmate.querySessionExtensions({ sessionId }), seed.sessionId)).toMatchObject({ ok: true, data: { instances: [{ instanceId: firstId }] } });
    expect(await page.evaluate(owner => window.flowmate.queryRunExtensions(owner), { sessionId: seed.sessionId, runId })).toMatchObject({ ok: true, data: { assembly: { instances: [{ instanceId: firstId }] } } });
    await page.getByRole('button', { name: '普通对话', exact: true }).click();
    await page.getByRole('textbox', { name: '消息输入框', exact: true }).fill('Run until stopped'); await page.getByRole('button', { name: '发送', exact: true }).click();
    await expect.poll(() => payloads.length).toBe(3); await page.getByRole('button', { name: '会话扩展状态', exact: true }).click(); await page.getByRole('button', { name: '刷新扩展', exact: true }).click();
    await expect(page.getByRole('button', { name: '释放会话运行资源', exact: true })).toBeDisabled();
    await page.getByRole('region', { name: '扩展配置', exact: true }).getByRole('switch', { name: '禁用发票核对', exact: true }).click(); await expect(page.getByRole('status').filter({ hasText: '已保存' })).toBeVisible();
    const active = await page.evaluate(() => window.flowmate.queryRuntimeState()); if (!active.ok || !active.data.active) throw new Error('Active Run missing');
    expect(await page.evaluate(owner => window.flowmate.queryRunExtensions(owner), { sessionId: seed.sessionId, runId: active.data.active.runId! }))
      .toMatchObject({ ok: true, data: { frozen: { included: [{ ref: { id: 'invoice-assist' } }] } } });
    await page.getByRole('button', { name: '停止本次处理', exact: true }).click(); unblock();
    await expect.poll(() => page.evaluate(() => window.flowmate.queryRuntimeState())).toMatchObject({ ok: true, data: { active: null } });
    await page.getByRole('button', { name: '刷新扩展', exact: true }).click();
    await page.getByRole('button', { name: '释放会话运行资源', exact: true }).click();
    const releaseDialog = page.getByRole('dialog', { name: '释放会话运行资源', exact: true });
    await expect(releaseDialog).toContainText('已加载的扩展');
    await page.screenshot({ path: it.info().outputPath('extension-release-confirmation.png') });
    await installReadGate(app, userData);
    await app.evaluate(() => Reflect.get(globalThis, 'contextReadGate').fail(1, 'dispose_session_extensions'));
    await releaseDialog.getByRole('button', { name: '确认释放', exact: true }).click();
    await expect(page.getByRole('alert').filter({ hasText: '释放结果待确认' })).toBeVisible();
    await expect(page.getByTestId('extension-instance')).toContainText('已释放');
    await page.getByRole('button', { name: '刷新会话状态', exact: true }).click();
    await expect(page.getByRole('status').filter({ hasText: '已确认会话运行资源已释放' })).toBeVisible();
    expect(await app.evaluate(() => Reflect.get(globalThis, 'contextReadGate').commands
      .filter((command: { type: string }) => command.type === 'dispose_session_extensions').length)).toBe(1);
    await app.evaluate(() => Reflect.get(globalThis, 'contextReadGate').restore());
    await closeDesktopFixture(app, userData); app = await launch(userData, sourceRoot); page = await app.firstWindow();
    await waitForHost(page); await page.getByRole('button', { name: '扩展', exact: true }).click();
    await page.getByRole('region', { name: '扩展配置', exact: true }).getByRole('button', { name: '发票核对', exact: true }).click();
    await page.getByRole('combobox', { name: '会话', exact: true }).selectOption(String(seed.sessionId));
    await expect(page.getByTestId('extension-instance')).toHaveCount(0);
    expect(await page.evaluate(owner => window.flowmate.queryRunExtensions(owner), { sessionId: seed.sessionId, runId })).toMatchObject({ ok: true, data: { assembly: { instances: [{ instanceId: firstId }] } } });
    await page.getByRole('region', { name: '扩展配置', exact: true }).getByRole('switch', { name: '启用发票核对', exact: true }).click();
    // P8 deliberately blocks the conversation whose request was interrupted. Releasing an extension cannot clear that fact.
    expect(await page.evaluate(sessionId => window.flowmate.querySession(sessionId), seed.sessionId)).toMatchObject({ ok: true, data: { availability: 'unusable' } });
    const nextSession = await page.evaluate(async () => {
      const session = await window.flowmate.createSession({ title: 'P12 after restart' }); if (!session.ok) throw new Error(session.error.code);
      const w = await window.flowmate.readWorkspace(); if (!w.ok) throw new Error(w.error.code);
      const selected = await window.flowmate.updateWorkspace({ expectedRevision: w.data.revision, change: { kind: 'session', sessionId: session.data.sessionId } });
      if (!selected.ok) throw new Error(selected.error.code); return session.data.sessionId;
    });
    await page.reload(); await waitForHost(page); await page.getByRole('button', { name: '扩展', exact: true }).click();
    await page.getByRole('region', { name: '扩展配置', exact: true }).getByRole('button', { name: '发票核对', exact: true }).click();
    await page.getByRole('combobox', { name: '会话', exact: true }).selectOption(String(nextSession));
    await page.getByRole('button', { name: '普通对话', exact: true }).click();
    await page.getByRole('textbox', { name: '消息输入框', exact: true }).fill('New Host assembly'); await page.getByRole('button', { name: '发送', exact: true }).click();
    await expect.poll(() => payloads.length).toBe(4);
    await page.getByRole('button', { name: '会话扩展状态', exact: true }).click();
    await expect.poll(() => page.evaluate(() => window.flowmate.queryRuntimeState())).toMatchObject({ ok: true, data: { active: null } });
    await page.getByRole('button', { name: '刷新扩展', exact: true }).click();
    await expect(page.getByTestId('extension-instance')).toContainText('可用'); await expect(page.getByTestId('extension-instance')).not.toContainText(firstId);
  } catch (error) { failure = error instanceof Error ? error : new Error(String(error)); throw failure; }
  finally { unblock(); await app.evaluate(() => Reflect.get(globalThis, 'contextReadGate')?.restore()).catch(() => {}); await closeDesktopFixture(app, userData, failure); await provider.stop(); }
  const db = new Database(join(userData, 'data/app.sqlite'), { readonly: true });
  try { expect(db.query('SELECT count(*) AS n FROM runs').get()).toEqual({ n: 3 });
    expect(db.query('SELECT status,result_json FROM tool_calls').all()).toEqual([expect.objectContaining({ status: 'succeeded', result_json: expect.stringContaining('parsed_quote_matched') })]); }
  finally { db.close(); }
});

it('[F12-03/24] confirms a lost save receipt by rereading real settings and ignores an older catalog response', async () => {
  it.setTimeout(60_000);
  const userData = await mkdtemp(join(tmpdir(), 'flowmate-p12-ui-order-')); const app = await launch(userData); let failure: Error | undefined;
  try {
    const page = await app.firstWindow(); await waitForHost(page);
    await installReadGate(app, userData); await page.getByRole('button', { name: '扩展', exact: true }).click();
    await expect(page.getByRole('region', { name: '扩展配置', exact: true }).getByRole('switch', { name: '启用发票核对', exact: true })).toBeVisible();
    const directory = page.getByRole('region', { name: '扩展配置', exact: true });
    const details = page.getByRole('region', { name: '扩展详情', exact: true });
    await expect(details).toHaveCount(0);
    await directory.getByRole('button', { name: '发票核对', exact: true }).click({ timeout: 3000 });
    await expect(details.getByRole('heading', { name: '发票核对', exact: true })).toBeVisible();
    await expect(page.getByRole('region', { name: '会话扩展状态', exact: true })).toBeVisible();
    await details.getByRole('button', { name: '关闭扩展详情', exact: true }).click();
    await expect(details).toHaveCount(0);
    // An older real catalog response cannot confirm a write whose receipt was lost.
    await app.evaluate(() => Reflect.get(globalThis, 'contextReadGate').hold(1, 'list_extensions'));
    await page.getByRole('button', { name: '刷新扩展', exact: true }).click();
    await expect.poll(() => app.evaluate(() => Reflect.get(globalThis, 'contextReadGate').held.length)).toBe(1);
    await app.evaluate(() => { const gate = Reflect.get(globalThis, 'contextReadGate'); gate.hold(100, 'get_state'); gate.fail(1, 'update_extension_selection'); });
    await page.getByRole('region', { name: '扩展配置', exact: true }).getByRole('switch', { name: '启用发票核对', exact: true }).click();
    await expect(page.getByText('请先刷新并确认原选择，再重试。', { exact: true })).toBeVisible();
    await app.evaluate(() => Reflect.get(globalThis, 'contextReadGate').release(0));
    await page.locator('.extensions-menu summary').click();
    await expect(page.getByRole('button', { name: '清除扩展选择', exact: true })).toBeDisabled();
    await page.locator('.extensions-menu summary').click();
    expect(await app.evaluate(() => Reflect.get(globalThis, 'contextReadGate').commands.filter((command: { type: string }) => command.type === 'update_extension_selection').length)).toBe(1);
    await expect(page.getByText('请先刷新并确认原选择，再重试。', { exact: true })).toBeVisible();
    expect(await page.evaluate(() => window.flowmate.listExtensions())).toMatchObject({ ok: true, data: { revision: 1, selection: { enabledExtensions: [{ id: 'invoice-assist' }] } } });
    await app.evaluate(() => Reflect.get(globalThis, 'contextReadGate').hold(0, 'get_state'));
    await page.getByRole('button', { name: '刷新扩展', exact: true }).click(); await expect(page.getByRole('region', { name: '扩展配置', exact: true }).getByRole('switch', { name: '禁用发票核对', exact: true })).toBeEnabled();
    await app.evaluate(() => Reflect.get(globalThis, 'contextReadGate').restore()); await installReadGate(app, userData);
    await app.evaluate(() => Reflect.get(globalThis, 'contextReadGate').hold(1, 'list_extensions'));
    await page.getByRole('button', { name: '刷新扩展', exact: true }).click();
    await expect.poll(() => app.evaluate(() => Reflect.get(globalThis, 'contextReadGate').held.length)).toBe(1);
    await page.getByRole('region', { name: '扩展配置', exact: true }).getByRole('switch', { name: '禁用发票核对', exact: true }).click(); await expect(page.getByRole('status').filter({ hasText: '已保存' })).toBeVisible();
    await expect(page.getByRole('region', { name: '扩展配置', exact: true }).getByRole('switch', { name: '启用发票核对', exact: true })).toBeVisible();
    await app.evaluate(() => Reflect.get(globalThis, 'contextReadGate').release(0));
    await expect(page.getByRole('region', { name: '扩展配置', exact: true }).getByRole('switch', { name: '启用发票核对', exact: true })).toBeVisible();
    expect(await page.evaluate(() => window.flowmate.listExtensions())).toMatchObject({ ok: true, data: { revision: 2, selection: { enabledExtensions: [] } } });
    expect(await page.evaluate(() => window.flowmate.queryRuntimeState())).toMatchObject({ ok: true, data: { active: null } });
    // The write really commits; unavailable catalog reads must still recover its original settings receipt.
    await app.evaluate(() => { const gate = Reflect.get(globalThis, 'contextReadGate'); gate.hold(0, 'update_extension_selection'); gate.fail(); gate.fail(100, 'list_extensions'); });
    await page.locator('.extensions-menu summary').click();
    await page.getByRole('button', { name: '清除扩展选择', exact: true }).click();
    await page.getByRole('dialog', { name: '清除扩展选择', exact: true }).getByRole('button', { name: '确认清除选择', exact: true }).click();
    await expect(page.getByRole('alert').filter({ hasText: '暂无法读取扩展状态，请刷新后重试。' })).not.toHaveCount(0);
    await page.getByRole('button', { name: '刷新扩展', exact: true }).click();
    await page.locator('.extensions-menu summary').click();
    await expect(page.getByRole('button', { name: '清除扩展选择', exact: true })).toBeEnabled();
    await expect(page.getByRole('region', { name: '扩展配置', exact: true }).getByRole('switch', { name: '启用发票核对', exact: true })).toBeEnabled();
    await expect(page.getByText('请先刷新并确认原选择，再重试。', { exact: true })).toHaveCount(0);
    await expect(page.getByRole('alert').filter({ hasText: '暂无法读取扩展状态，请刷新后重试。' })).toHaveCount(1);
    expect(await page.evaluate(() => window.flowmate.getState())).toMatchObject({ ok: true, data: { settings: { revision: 3, extensions: { enabledExtensions: [] } } } });
  } catch (error) { failure = error instanceof Error ? error : new Error(String(error)); throw failure; }
  finally { await app.evaluate(() => Reflect.get(globalThis, 'contextReadGate')?.restore()).catch(() => {}); await closeDesktopFixture(app, userData, failure); }
});
