import { _electron as electron } from 'playwright';
import { expect, test } from '@playwright/test';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { cleanupResources, closeDesktopFixture, createHttpProvider, installReadGate, mkdtemp } from '../support/resources.ts';

test.afterEach(cleanupResources);
const repository = resolve(import.meta.dirname, '../..');
async function launch(existingUserData?: string) {
  const userData = existingUserData ?? await mkdtemp(join(tmpdir(), 'flowmate-ui-workbench-'));
  const env: Record<string, string> = {};
  for (const key of ['PATH', 'Path', 'SystemRoot', 'SYSTEMROOT', 'COMSPEC', 'PATHEXT', 'TEMP', 'TMP', 'WINDIR', 'USERPROFILE', 'HOME', 'LOCALAPPDATA', 'APPDATA'])
    if (process.env[key]) env[key] = process.env[key]!;
  const app = await electron.launch({ executablePath: join(repository, 'node_modules/electron/dist/electron.exe'),
    args: [join(repository, 'out/main/index.js')], env: { ...env, FLOWMATE_TEST_MODE: '1', FLOWMATE_TEST_USER_DATA_ROOT: userData }, timeout: 30_000 });
  const page = await app.firstWindow();
  await expect(page.locator('.rail').getByRole('button', { name: '设置', exact: true })).toBeEnabled({ timeout: 20_000 });
  return { app, page, userData };
}
const stream = (text: string) => new Response('data: ' + JSON.stringify({ id: 'ui-optimizer', choices: [{ index: 0,
  delta: { role: 'assistant', content: text }, finish_reason: null }] }) + '\n\ndata: ' + JSON.stringify({ id: 'ui-optimizer',
  choices: [{ index: 0, delta: {}, finish_reason: 'stop' }] }) + '\n\ndata: [DONE]\n\n', { headers: { 'content-type': 'text/event-stream' } });

test('keeps the workbench in the center and one right-side composer across new and recent conversations', async () => {
  test.setTimeout(60_000);
  let requests = 0;
  const replyGate = Promise.withResolvers<void>();
  const provider = await createHttpProvider(async () => {
    requests++;
    await replyGate.promise;
    return stream('已收到工作台消息。');
  });
  const { app, page, userData } = await launch(); let failure: Error | undefined;
  try {
    await page.setViewportSize({ width: 1500, height: 950 });
    const main = page.getByTestId('main-content');
    const workbench = main.getByRole('heading', { name: '工作台', exact: true });
    const chat = page.getByRole('complementary', { name: '助手', exact: true });
    await expect(workbench).toBeVisible();
    await expect(chat.getByRole('heading', { name: '复核助手', exact: true })).toBeVisible();
    await expect(page.getByRole('navigation', { name: '工作区导航' }).getByRole('button').first()).toHaveAccessibleName('Personal Agent');
    const shortcuts = page.getByTestId('assistant-start-actions');
    await expect(main.locator(shortcuts)).toBeVisible();
    await expect(shortcuts.getByRole('button', { name: '打开 Personal Agent', exact: true })).toBeVisible();
    await expect(shortcuts.getByRole('button', { name: '打开发票', exact: true })).toBeVisible();
    await expect(shortcuts.getByRole('button', { name: '打开深度研究', exact: true })).toBeVisible();
    await expect(main.getByRole('textbox', { name: '消息输入框', exact: true })).toHaveCount(0);
    await expect(chat.getByRole('textbox', { name: '消息输入框', exact: true })).toBeVisible();
    await expect(page.locator('.agent-chat-panel')).toHaveCount(1);
    await expect(page.getByRole('separator', { name: '调整助手宽度', exact: true })).toBeVisible();
    await expect(page.getByRole('complementary', { name: '助手', exact: true }).getByRole('button', { name: '前往模型设置', exact: true })).toBeVisible();
    await expect.poll(() => page.evaluate(() => window.flowmate.getState())).toMatchObject({ ok: true, data: { ready: true, host: 'ready' } });
    await page.screenshot({ path: test.info().outputPath('main-conversation-empty.png') });
    expect(await page.evaluate(() => window.flowmate.listSessions())).toMatchObject({ ok: true, data: { items: [] } });
    expect(await page.evaluate(() => window.flowmate.queryRuntimeState())).toMatchObject({ ok: true, data: { active: null } });
    expect(await page.evaluate(async baseUrl => {
      const state = await window.flowmate.getState(); if (!state.ok) return state;
      return window.flowmate.saveSettings({ ...state.data.settings, defaultModelId: 'home', models: [{ id: 'home',
        credentialRef: '00000000000000000000000000000037', name: 'Home fixture', kind: 'custom', providerId: null, baseUrl,
        model: 'home', api: 'openai-completions', contextWindow: 64000, maxTokens: 4096, reasoning: false }] },
        { modelId: 'home', apiKey: 'synthetic-home-key' });
    }, `http://127.0.0.1:${provider.port}/v1`)).toMatchObject({ ok: true });
    await installReadGate(app, userData);
    const input = page.getByRole('textbox', { name: '消息输入框', exact: true });
    const composer = (await input.elementHandle())!;
    await input.click(); await expect(input).toBeFocused();
    await input.fill('保留输入');
    await page.getByRole('button',{name:'填入示例',exact:true}).click();
    await expect(input).toHaveValue(/^保留输入\n\n请按原件/);
    await page.getByRole('button',{name:'示例问题',exact:true}).click();
    await expect(input).toHaveValue(/请标注原件和页码。$/);
    await page.getByRole('button',{name:'选技能',exact:true}).click();
    await input.press('Escape');
    await expect(input).toHaveValue(/^保留输入/);
    await expect(page.getByRole('listbox',{name:'快捷命令'})).toHaveCount(0);
    expect(await page.evaluate(() => window.flowmate.queryRuntimeState())).toMatchObject({ok:true,data:{active:null}});
    await input.fill('');
    await input.pressSequentially('Keep this unsent home draft.');
    await expect(input).toHaveValue('Keep this unsent home draft.');
    await page.screenshot({ path: test.info().outputPath('main-conversation-draft.png') });
    await page.getByRole('button', { name: '模型', exact: true }).click();
    const modelSidebar = page.getByRole('group', { name: '模型右栏视图', exact: true });
    await expect(modelSidebar.getByRole('button', { name: '使用状态', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByRole('group', { name: '助手工具栏', exact: true })).toBeVisible();
    await modelSidebar.getByRole('button', { name: '普通对话', exact: true }).click();
    await expect(page.getByRole('complementary', { name: '助手', exact: true })).toBeVisible();
    await expect(page.getByRole('separator', { name: '调整助手宽度', exact: true })).toBeVisible();
    await expect(input).toHaveValue('Keep this unsent home draft.');
    expect(await composer.evaluate(element => element === document.querySelector('[aria-label="消息输入框"]'))).toBe(true);
    await page.getByTestId('workspace-sidebar').getByRole('button', { name: 'Personal Agent', exact: true }).click();
    await expect(page.getByRole('heading', { name: '发票事项', exact: true })).toBeVisible();
    await expect(page.getByRole('region',{name:'运行环境'})).toContainText('Pi Durable');
    await expect(page.getByRole('button', { name: '事项跟进', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await expect(input).toBeHidden();
    await page.getByRole('button', { name: '普通对话', exact: true }).click();
    await expect(input).toBeVisible();
    await expect(page.locator('[aria-label="消息输入框"]')).toHaveCount(1);
    expect(await composer.evaluate(element => element.isConnected)).toBe(true);
    await expect(input).toHaveValue('Keep this unsent home draft.');
    await page.getByRole('button', { name: '新建对话', exact: true }).click();
    const creation = page.getByRole('dialog', { name: '新建对话' });
    await expect(creation.getByText('关联工作区原件')).toBeVisible();
    const sessionCount = await page.locator('.sidebar-chat').count();
    await creation.getByRole('button', {name:'取消'}).click();
    await expect(page.locator('.sidebar-chat')).toHaveCount(sessionCount);
    await expect(input).toHaveValue('Keep this unsent home draft.');
    await page.getByRole('button', { name: '新建对话', exact: true }).click();
    await creation.getByLabel('对话名称').fill('原件复核');
    await page.getByRole('dialog', { name: '新建对话' }).getByRole('button', { name: '创建并打开' }).click();
    await expect(workbench).toBeVisible();
    await expect(input).toBeFocused();
    await expect.poll(() => page.evaluate(async () => {
      const result = await window.flowmate.listSessions(); return result.ok ? result.data.items.length : -1;
    })).toBe(1);
    await input.click(); await expect(input).toBeFocused();
    await input.press('ControlOrMeta+A'); await input.press('Backspace');
    await input.pressSequentially('Keep this conversation draft.');
    await expect(input).toHaveValue('Keep this conversation draft.');
    const recent = page.locator('.sidebar-chat').first();
    const sessionId = await recent.getAttribute('data-session-id');
    await page.locator('.rail').getByRole('button', { name: '发票', exact: true }).click();
    await expect(page.getByRole('heading', { name: '发票', exact: true })).toBeVisible();
    await page.getByRole('button', { name: '普通对话', exact: true }).click();
    await expect(input).toHaveValue('Keep this conversation draft.');
    await page.screenshot({ path: test.info().outputPath('invoices.png') });
    await page.locator(`.sidebar-chat[data-session-id="${sessionId}"]`).click();
    await expect(workbench).toBeVisible();
    await expect(input).toHaveValue('Keep this conversation draft.');
    expect(await composer.evaluate(element => element === document.querySelector('[aria-label="消息输入框"]'))).toBe(true);
    await expect(page.getByRole('separator', { name: '调整助手宽度', exact: true })).toBeVisible();
    await page.getByRole('button', { name: '工作区', exact: true }).click();
    await expect(page.getByRole('heading', { name: '会话', exact: true })).toBeVisible();
    const sessionRow = page.locator(`.chat-directory-row[data-session-id="${sessionId}"] .chat-directory-open`);
    await sessionRow.click();
    const sessionPreview = page.getByRole('region', { name: '会话回看', exact: true });
    await expect(sessionPreview).toBeVisible();
    const renameSession = sessionPreview.getByRole('button', { name: '重命名', exact: true });
    const deleteSession = sessionPreview.getByRole('button', { name: '永久删除会话', exact: true });
    await expect(renameSession).toBeVisible();
    await expect(deleteSession).toBeVisible();
    await renameSession.click();
    const renameDialog = page.getByRole('dialog', { name: '重命名会话', exact: true });
    await renameDialog.getByRole('textbox', { name: '会话名称', exact: true }).fill('会话重命名验证');
    await renameDialog.getByRole('button', { name: '保存', exact: true }).click();
    await expect(sessionPreview.getByRole('heading', { name: '会话重命名验证', exact: true })).toBeVisible();
    await deleteSession.click();
    const deleteDialog = page.getByRole('dialog', { name: '永久删除会话', exact: true });
    await expect(deleteDialog).toContainText('会话重命名验证');
    await page.keyboard.press('Escape');
    await expect(deleteDialog).toBeHidden();
    await expect(deleteSession).toBeFocused();
    await expect(page.getByRole('region', { name: '会话详情', exact: true })).toBeVisible();
    await expect(input).toBeHidden();
    for (const theme of ['light', 'dark'] as const) {
      expect(await page.evaluate(async theme => {
        const state = await window.flowmate.getState(); if (!state.ok) return state;
        return window.flowmate.saveSettings({ ...state.data.settings, profile: { ...state.data.settings.profile, theme } });
      }, theme)).toMatchObject({ ok: true });
      for (const [width, height] of [[1440, 900], [1280, 800], [980, 720]] as const) {
        await page.setViewportSize({ width, height });
        await expect(page.locator('.desktop-shell')).toHaveClass(new RegExp(`theme-${theme}`));
        for (const pane of [page.getByTestId('workspace-sidebar'), page.getByRole('region', { name: '会话回看', exact: true }), page.getByRole('region', { name: '会话详情', exact: true })])
          await expect(pane).toBeVisible();
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
        await page.screenshot({ path: test.info().outputPath(`session-${width}x${height}-${theme}.png`) });
      }
    }
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.getByRole('button', { name: '返回会话', exact: true }).click();
    await expect(sessionRow).toBeFocused();
    await sessionRow.press('Enter');
    await page.getByRole('button', { name: '继续对话', exact: true }).click();
    await expect(workbench).toBeVisible();
    await expect(input).toHaveValue('Keep this conversation draft.');
    await page.getByRole('button', { name: '设置', exact: true }).click();
    await expect(page.getByRole('tab', { name: '常规', exact: true })).toBeVisible();
    await page.screenshot({ path: test.info().outputPath('settings.png') });
    await page.locator(`.sidebar-chat[data-session-id="${sessionId}"]`).click();
    await page.setViewportSize({ width: 1380, height: 720 });
    await expect(page.locator('.rail').getByRole('button', { name: '设置', exact: true })).toBeInViewport();
    await page.setViewportSize({ width: 980, height: 720 });
    await expect(main).toBeVisible();
    await expect(workbench).toBeVisible();
    expect(await main.evaluate(element => getComputedStyle(element).position)).not.toBe('fixed');
    await expect(input).toBeVisible(); await expect(input).toHaveValue('Keep this conversation draft.');
    expect(await composer.evaluate(element => element === document.querySelector('[aria-label="消息输入框"]'))).toBe(true);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
    await expect(page.getByRole('separator', { name: '调整助手宽度', exact: true })).toBeVisible();
    const navigation = page.getByRole('button', { name: '展开导航', exact: true });
    await navigation.click(); await expect(page.locator('.rail-toggle')).toHaveAttribute('aria-expanded', 'true');
    await page.keyboard.press('Escape'); await expect(navigation).toBeFocused();
    await expect(page.locator('.rail-toggle')).toHaveAttribute('aria-expanded', 'false');
    await page.screenshot({ path: test.info().outputPath('main-conversation-narrow.png') });
    expect(await app.evaluate(() => Reflect.get(globalThis, 'contextReadGate').commands.filter((command: { type: string }) =>
      ['submit_input', 'call_provider', 'start_run', 'start_agent_run'].includes(command.type)).length)).toBe(0);
    expect(requests).toBe(0);
    await app.evaluate(() => Reflect.get(globalThis, 'contextReadGate').restore());
    await input.press('Enter');
    await expect.poll(() => requests).toBe(1);
    await expect(chat.getByRole('button', { name: '停止', exact: true })).toBeEnabled();
    await expect(workbench).toBeVisible();
    await expect(main.getByText('Keep this conversation draft.', { exact: true })).toHaveCount(0);
    replyGate.resolve();
    await expect(chat.getByText('已收到工作台消息。', { exact: true })).toBeVisible();
    await expect(workbench).toBeVisible();
    for (const [width, height] of [[1440, 900], [1280, 800], [980, 720]] as const) {
      await page.setViewportSize({ width, height });
      await expect(chat.getByText('已收到工作台消息。', { exact: true })).toBeVisible();
      await expect(workbench).toBeVisible();
      await expect(input).toBeVisible();
      await page.screenshot({ path: test.info().outputPath(`conversation-replied-${width}x${height}.png`) });
    }
    expect(requests).toBe(1);
  } catch (error) { failure = error instanceof Error ? error : new Error(String(error)); throw failure; }
  finally { replyGate.resolve(); try { await closeDesktopFixture(app, userData, failure); } finally { await provider.stop(); } }
});

test('keeps directory and settings usable while hiding technical composer controls', async () => {
  test.setTimeout(60_000);
  const { app, page, userData } = await launch(); let failure: Error | undefined;
  page.setDefaultTimeout(10_000);
  let checkpoint = 'directory and hidden controls';
  try {
    await page.getByRole('button', { name: '工作区', exact: true }).click();
    await page.getByText('工作目录', { exact: true }).click();
    await expect(page.getByRole('button', { name: '选择目录', exact: true })).toBeVisible();
    await expect(page.getByText('Tools on this device', { exact: true })).toHaveCount(0);
    await expect(page.getByText('General conversation', { exact: true })).toHaveCount(0);
    await expect(page.getByLabel('Required Skill for next input', { exact: true })).toHaveCount(0);
    await expect(page.getByText('Next Run limits', { exact: true })).toHaveCount(0);
    await page.getByRole('button', { name: '设置', exact: true }).click();
    for (const name of ['常规', '模型', '连接', '长期记忆', '技能', '运行与后台', '诊断'])
      await expect(page.getByRole('tab', { name, exact: true })).toBeVisible();
    await page.getByRole('tab', { name: '常规', exact: true }).focus();
    await page.keyboard.press('End');
    await expect(page.getByRole('tab', { name: '诊断', exact: true })).toBeFocused();
    await expect(page.getByRole('tab', { name: '诊断', exact: true })).toHaveAttribute('aria-selected', 'true');
    await page.keyboard.press('Home');
    await expect(page.getByRole('tab', { name: '常规', exact: true })).toBeFocused();
    await page.getByRole('tab', { name: '模型', exact: true }).click();
    await page.getByRole('button', { name: '打开评测模型', exact: true }).click();
    await expect(page.getByRole('tab', { name: '评测执行模型', exact: true })).toHaveAttribute('aria-selected', 'true');
    await page.getByRole('button', { name: '设置', exact: true }).click();
    await expect(page.getByRole('tab', { name: '模型', exact: true })).toHaveAttribute('aria-selected', 'true');
    await page.getByRole('button', { name: '添加模型', exact: true }).click();
    await expect(page.getByRole('button', { name: '检查连接', exact: true })).toBeVisible();
    await page.getByRole('button', { name: '管理业务指令', exact: true }).click();
    await expect(page.getByRole('tab', { name: '业务指令', exact: true })).toHaveAttribute('aria-selected', 'true');
    await page.getByRole('tab', { name: '提示词优化', exact: true }).click();
    await page.getByRole('button', { name: '设置', exact: true }).click();
    await page.getByRole('tab', { name: '运行与后台', exact: true }).click();
    await expect(page.getByRole('heading', { name: '运行状态', exact: true })).toBeVisible();
    await page.getByLabel('默认 模型请求数', { exact: true }).fill('9');
    await page.getByRole('button', { name: '保存运行限制', exact: true }).click();
    await expect.poll(() => page.evaluate(() => window.flowmate.getState())).toMatchObject({ ok: true,
      data: { settings: { runtime: { budget: { maxModelCalls: 9 } } } } });
    const savedLimits = await page.evaluate(() => window.flowmate.getState());
    await page.getByLabel('默认 模型请求数', { exact: true }).fill('65');
    await page.getByRole('button', { name: '保存运行限制', exact: true }).click();
    await expect(page.getByRole('status').filter({ hasText: '请在所示范围内输入整数。' })).toBeVisible();
    expect(await page.evaluate(() => window.flowmate.getState())).toEqual(savedLimits);
    await page.getByLabel('默认 模型请求数', { exact: true }).fill('9');
    await page.getByRole('tab', { name: '诊断', exact: true }).click();
    await expect(page.getByRole('button', { name: '收集诊断', exact: true })).toBeVisible();
    await page.getByRole('tab', { name: '长期记忆', exact: true }).click();
    await page.getByRole('region', { name: '长期记忆', exact: true }).getByRole('tab', { name: '记忆库', exact: true }).click();
    await page.getByRole('button', { name: '打开 OpenViking', exact: true }).click();
    await expect(page.getByTestId('workspace-sidebar').getByRole('button', { name: '长期记忆', exact: true })).toHaveAttribute('aria-current', 'page');
    await expect(page.getByRole('button', { name: '管理跟进', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await page.getByRole('button', { name: '返回长期记忆', exact: true }).click();
    await expect(page.getByRole('tab', { name: '长期记忆', exact: true })).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByRole('tab', { name: '记忆库', exact: true })).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByRole('button', { name: '打开 OpenViking', exact: true })).toBeFocused();
    await expect(page.getByRole('button', { name: 'Refresh tools', exact: true })).toHaveCount(0);
    await page.getByRole('button', { name: '提示词', exact: true }).click();
    await page.getByRole('tab',{name:'提示词优化',exact:true}).click();
    await expect(page.getByRole('button', { name: '开始优化', exact: true })).toBeDisabled();
    await page.getByLabel('原提示词', { exact: true }).fill('Keep this original prompt');
    await page.getByRole('button', { name: '技能', exact: true }).click();
    for (const name of ['全部', '已启用', '已停用', '需处理']) await expect(page.getByRole('button', { name, exact: true })).toBeVisible();
    await page.getByRole('button', { name: '扩展', exact: true }).click();
    await expect(page.getByRole('switch', { name: '启用发票核对', exact: true })).toBeVisible();
    for (const hooks of await page.getByText('Hooks:', { exact: false }).all()) await expect(hooks).toBeHidden();
    await page.getByRole('button', { name: '提示词', exact: true }).click();
    await expect(page.getByLabel('原提示词', { exact: true })).toHaveValue('Keep this original prompt');
    expect(await page.evaluate(() => window.flowmate.listSessions())).toMatchObject({ ok: true, data: { items: [] } });
    for (const theme of ['light', 'dark']) {
      checkpoint = `${theme} appearance`;
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.getByRole('button', { name: '设置', exact: true }).click();
      await page.getByRole('tab', { name: '常规', exact: true }).click();
      await page.getByLabel('主题').selectOption(theme);
      await page.getByRole('button', { name: '保存外观', exact: true }).click();
      await page.getByRole('button', { name: '提示词', exact: true }).click();
      await expect(page.locator('.desktop-shell')).toHaveClass(new RegExp(`theme-${theme}`));
      await page.screenshot({ path: test.info().outputPath(`prompts-${theme}.png`) });
      checkpoint = `${theme} narrow layout`;
      await page.setViewportSize({ width: 980, height: 720 });
      await expect(page.getByRole('complementary', { name: '助手', exact: true })).toBeVisible();
      await expect(page.getByLabel('原提示词', { exact: true })).toBeVisible();
      expect(await page.locator('main').evaluate(node => node.scrollWidth <= node.clientWidth)).toBe(true);
      await page.screenshot({ path: test.info().outputPath(`prompts-narrow-${theme}.png`) });
    }
    checkpoint = 'normal desktop close';
  } catch (error) { failure = new Error(`UI workbench checkpoint ${checkpoint}`, { cause: error }); throw failure; }
  finally { await closeDesktopFixture(app, userData, failure); }
});

for (const viewport of [{ width: 1380, height: 900 }, { width: 1008, height: 682 }]) test(`optimizes through a real Provider run and copies or appends only to the chat draft at ${viewport.width}px`, async () => {
  test.setTimeout(60_000);
  const payloads: unknown[] = [];
  const provider = await createHttpProvider(async request => { payloads.push(await request.json()); return stream('优化后的提示词：保留约束。'); });
  const { app, page, userData } = await launch(); let failure: Error | undefined;
  try {
    await page.setViewportSize(viewport);
    expect(await page.evaluate(async baseUrl => {
      const state = await window.flowmate.getState(); if (!state.ok) return state;
      return window.flowmate.saveSettings({ ...state.data.settings, defaultModelId: 'optimizer', models: [{ id: 'optimizer',
        credentialRef: '00000000000000000000000000000036', name: 'Optimizer fixture', kind: 'custom', providerId: null, baseUrl,
        model: 'optimizer', api: 'openai-completions', contextWindow: 64000, maxTokens: 16384, reasoning: false }] },
        { modelId: 'optimizer', apiKey: 'synthetic-optimizer-key' });
    }, `http://127.0.0.1:${provider.port}/v1`)).toMatchObject({ ok: true });
    await page.getByRole('textbox', { name: '消息输入框', exact: true }).fill('Existing draft');
    await page.getByRole('button', { name: '提示词', exact: true }).click();
    await expect(page.getByRole('tab',{name:'业务指令',exact:true})).toHaveAttribute('aria-selected','true');
    await page.getByRole('tab',{name:'提示词优化',exact:true}).click();
    await page.getByLabel('原提示词', { exact: true }).fill('请核对发票，不能猜测缺失值。');
    await page.locator('.prompt-requirements summary').click();
    await page.getByLabel('优化要求', { exact: true }).fill('更清楚地说明输出格式');
    expect(payloads).toHaveLength(0);
    await page.getByRole('button', { name: '开始优化', exact: true }).click();
    await expect(page.getByLabel('优化结果', { exact: true })).toHaveValue('优化后的提示词：保留约束。', { timeout: 20_000 });
    await expect.poll(() => page.evaluate(() => window.flowmate.queryRuntimeState())).toMatchObject({ ok: true, data: { active: null } });
    expect(payloads).toHaveLength(1);
    expect(JSON.stringify(payloads[0])).toContain('请核对发票');
    await page.getByLabel('优化结果', { exact: true }).fill('Edited optimized prompt');
    // Verify the selected text at the write boundary without using the shared system clipboard.
    await page.evaluate(() => {
      Object.defineProperty(navigator.clipboard, 'writeText', { value: async (text: string) => {
        Reflect.set(window, 'copiedPrompt', text);
      } });
    });
    await page.getByRole('button', { name: '复制', exact: true }).click();
    await expect(page.getByRole('status').filter({ hasText: '已复制优化结果。' })).toBeVisible();
    expect(await page.evaluate(() => Reflect.get(window, 'copiedPrompt'))).toBe('Edited optimized prompt');
    await page.getByRole('button', { name: '加入对话草稿', exact: true }).click();
    await expect(page.getByRole('textbox', { name: '消息输入框', exact: true })).toHaveValue('Existing draft\n\nEdited optimized prompt');
    await page.getByRole('textbox', { name: '消息输入框', exact: true }).fill('');
    await page.getByRole('button', { name: '加入对话草稿', exact: true }).click();
    await expect(page.getByRole('textbox', { name: '消息输入框', exact: true })).toHaveValue('Edited optimized prompt');
    await expect(page.locator('.chat-transcript')).not.toContainText('优化后的提示词');
    expect(await page.evaluate(() => window.flowmate.listSessions())).toMatchObject({ ok: true, data: { items: [] } });
    await page.getByRole('button', { name: '模型', exact: true }).click();
    await expect(page.getByText('连接通过，模型已就绪。', { exact: true })).toHaveCount(0);
    await page.getByRole('button', { name: '提示词', exact: true }).click();
    await expect(page.getByLabel('优化结果', { exact: true })).toHaveValue('Edited optimized prompt');
    await expect(page.getByRole('tabpanel', { name: '提示词优化', exact: true })).toBeVisible();
    const originalEditor = page.getByRole('group', { name: '提示词编辑区', exact: true }).getByRole('button', { name: '原提示词', exact: true });
    if (await originalEditor.isVisible()) await originalEditor.click();
    await page.getByLabel('原提示词', { exact: true }).fill('中'.repeat(22000));
    await expect(page.getByRole('button', { name: '开始优化', exact: true })).toBeDisabled();
    expect(payloads).toHaveLength(1);
  } catch (error) { failure = error instanceof Error ? error : new Error(String(error)); throw failure; }
  finally { await closeDesktopFixture(app, userData, failure); await provider.stop(); }
});

test('handles early completion, failure, stop and late results without losing prompt drafts', async () => {
  test.setTimeout(60_000);
  let calls = 0, mode = 'success', release!: () => void;
  const held = new Promise<void>(resolve => { release = resolve; });
  const provider = await createHttpProvider(async () => {
    calls++;
    if (mode === 'failure') return new Response(JSON.stringify({ error: { message: 'Controlled optimization failure' } }), { status: 400 });
    if (mode === 'hold') await held;
    return stream('Saved optimization');
  });
  const { app, page, userData } = await launch(); let failure: Error | undefined;
  try {
    expect(await page.evaluate(async baseUrl => {
      const state = await window.flowmate.getState(); if (!state.ok) return state;
      return window.flowmate.saveSettings({ ...state.data.settings, defaultModelId: 'optimizer', models: [{ id: 'optimizer',
        credentialRef: '00000000000000000000000000000036', name: 'Optimizer fixture', kind: 'custom', providerId: null, baseUrl,
        model: 'optimizer', api: 'openai-completions', contextWindow: 64000, maxTokens: 16384, reasoning: false }] },
        { modelId: 'optimizer', apiKey: 'synthetic-optimizer-key' });
    }, `http://127.0.0.1:${provider.port}/v1`)).toMatchObject({ ok: true });
    await page.getByRole('button', { name: '提示词', exact: true }).click();
    await page.getByRole('tab',{name:'提示词优化',exact:true}).click();
    await expect(page.getByRole('button', { name: '开始优化', exact: true })).toBeDisabled();
    await page.getByLabel('原提示词', { exact: true }).fill('Preserve my task and constraints');
    await page.locator('.prompt-requirements summary').click();
    await page.getByLabel('优化要求', { exact: true }).fill('Keep the language');
    await installReadGate(app, userData);
    // Delay only the accepted receipt from the actual Host, allowing completion to arrive first.
    await app.evaluate(() => Reflect.get(globalThis, 'contextReadGate').hold(1, 'call_provider'));
    await page.getByRole('button', { name: '开始优化', exact: true }).click();
    await expect.poll(() => app.evaluate(() => Reflect.get(globalThis, 'contextReadGate').held.length)).toBe(1);
    await expect.poll(() => page.evaluate(() => window.flowmate.queryRuntimeState())).toMatchObject({ ok: true, data: { active: null } });
    const accepted = await app.evaluate(() => JSON.parse(Reflect.get(globalThis, 'contextReadGate').held[0].toString()).value);
    await app.evaluate(() => Reflect.get(globalThis, 'contextReadGate').release(0));
    await expect(page.getByLabel('优化结果', { exact: true })).toHaveValue('Saved optimization');
    await app.evaluate(() => Reflect.get(globalThis, 'contextReadGate').restore());
    mode = 'failure';
    await page.getByRole('button', { name: '开始优化', exact: true }).click();
    await expect(page.locator('.prompt-optimizer > .prompt-notice')).toContainText('优化失败，草稿已保留。请检查模型连接后重试。');
    await expect(page.getByRole('button', { name: '开始优化', exact: true })).toBeEnabled();
    await expect(page.getByLabel('优化结果', { exact: true })).toHaveValue('Saved optimization');
    mode = 'hold';
    await installReadGate(app, userData);
    await app.evaluate(() => Reflect.get(globalThis, 'contextReadGate').hold(1, 'call_provider'));
    await page.getByRole('button', { name: '开始优化', exact: true }).click();
    await expect.poll(() => calls).toBe(3);
    await app.evaluate(({ BrowserWindow }, accepted) => BrowserWindow.getAllWindows()[0]?.webContents.send('flowmate:event', {
      type: 'provider_finished', requestId: accepted.data.requestId, runId: accepted.data.runId,
      result: { ok: true, data: { runId: accepted.data.runId, status: 'completed', text: 'STALE result', error: null, stopped: true, cleanupErrors: [] } },
    }), accepted);
    // The Main receipt expires after 15s; correlated Host admission must recover Stop without resubmission.
    await expect(page.getByRole('button', { name: '停止优化', exact: true })).toBeEnabled({ timeout: 25_000 });
    await page.getByRole('button', { name: '停止优化', exact: true }).click();
    await expect(page.getByRole('button', { name: '开始优化', exact: true })).toBeEnabled({ timeout: 20_000 });
    release();
    await app.evaluate(() => Reflect.get(globalThis, 'contextReadGate').restore());
    await expect(page.getByLabel('原提示词', { exact: true })).toHaveValue('Preserve my task and constraints');
    await expect(page.getByLabel('优化要求', { exact: true })).toHaveValue('Keep the language');
    await expect(page.getByLabel('优化结果', { exact: true })).toHaveValue('Saved optimization');
    await expect.poll(() => page.evaluate(() => window.flowmate.queryRuntimeState())).toMatchObject({ ok: true, data: { active: null } });
    expect(calls).toBe(3);
    expect(await page.evaluate(() => window.flowmate.listSessions())).toMatchObject({ ok: true, data: { items: [] } });
  } catch (error) { failure = error instanceof Error ? error : new Error(String(error)); throw failure; }
  finally { release(); await closeDesktopFixture(app, userData, failure); await provider.stop(); }
});

test('the assistant header sends the chosen model and thinking level while keeping the active request fixed', async () => {
  test.setTimeout(60_000);
  const requests: Array<{ model: string; reasoning_effort?: string }> = [];
  let release!: () => void;
  const providerResponse = new Promise<void>(resolve => { release = resolve; });
  const provider = await createHttpProvider(async (request) => {
    requests.push(await request.json() as (typeof requests)[number]);
    await providerResponse;
    return stream('已完成受控回复。');
  });
  const initial = await launch();
  let app = initial.app;
  const { page, userData } = initial;
  let failure: Error | undefined;
  try {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.getByTestId('assistant-start-actions').getByRole('button', { name: '打开发票', exact: true }).click();
    await expect(page.getByRole('heading', { name: '发票', exact: true })).toBeVisible();
    expect(requests).toEqual([]);
    expect(await page.evaluate(async (baseUrl) => {
      const state = await window.flowmate.getState(); if (!state.ok) return state;
      const normal = { id: 'ordinary', credentialRef: '00000000000000000000000000000081', name: '标准测试模型',
        kind: 'custom' as const, providerId: null, baseUrl, model: 'ordinary-model', api: 'openai-completions',
        contextWindow: 64000, maxTokens: 4096, reasoning: false };
      const reasoning = { ...normal, id: 'reasoning', credentialRef: '00000000000000000000000000000082',
        name: '推理测试模型', model: 'isolated-reasoning-model', reasoning: true };
      const first = await window.flowmate.saveSettings({ ...state.data.settings, models: [normal], defaultModelId: normal.id },
        { modelId: normal.id, apiKey: 'synthetic-normal-key' });
      if (!first.ok) return first;
      const current = await window.flowmate.getState(); if (!current.ok) return current;
      return window.flowmate.saveSettings({ ...current.data.settings, models: [...current.data.settings.models, reasoning] },
        { modelId: reasoning.id, apiKey: 'synthetic-reasoning-key' });
    }, `http://127.0.0.1:${provider.port}/v1`)).toMatchObject({ ok: true });
    const ordinaryChat = page.getByRole('button', { name: '普通对话', exact: true });
    if (await ordinaryChat.isVisible()) await ordinaryChat.click();
    const model = page.getByRole('combobox', { name: '模型', exact: true });
    const thinking = page.getByRole('combobox', { name: '思考强度', exact: true });
    await expect(model).toHaveValue('ordinary');
    await expect(thinking).toBeDisabled();
    await model.selectOption('reasoning');
    await thinking.selectOption('high');
    const toolbar = page.getByRole('group', { name: '助手工具栏', exact: true });
    await expect(toolbar.getByRole('heading', { name: '复核助手', exact: true })).toBeVisible();
    await expect(thinking.locator('option:checked')).toHaveText('推理：High');
    const assertSingleRow = async () => {
      const boxes = await Promise.all([toolbar.getByRole('heading').boundingBox(), model.boundingBox(), thinking.boundingBox()]);
      expect(boxes.every(box => box !== null)).toBe(true);
      const centers = boxes.map(box => box!.y + box!.height / 2);
      expect(Math.max(...centers) - Math.min(...centers)).toBeLessThan(3);
      expect(boxes[1]!.x + boxes[1]!.width).toBeLessThan(boxes[2]!.x);
    };
    await assertSingleRow();
    await page.setViewportSize({ width: 980, height: 720 });
    const separator = page.getByRole('separator', { name: '调整助手宽度', exact: true });
    await separator.press('Shift+ArrowRight');
    await separator.press('Shift+ArrowRight');
    await expect(separator).toHaveAttribute('aria-valuenow', '300');
    await assertSingleRow();
    await expect(model).toHaveValue('reasoning');
    await expect(thinking).toHaveValue('high');
    await separator.press('Home');
    await page.setViewportSize({ width: 1440, height: 900 });
    const composer = page.getByRole('textbox', { name: '消息输入框', exact: true });
    await composer.fill('使用当前模型和思考强度回答。');
    await page.getByTestId('workspace-sidebar').getByRole('button', { name: '设置', exact: true }).click();
    await page.getByTestId('workspace-sidebar').getByRole('button', { name: '发票', exact: true }).click();
    await ordinaryChat.click();
    await expect(composer).toHaveValue('使用当前模型和思考强度回答。');
    await expect(thinking).toHaveValue('high');
    await page.screenshot({ path: test.info().outputPath('assistant-model-and-thinking.png') });
    await page.getByRole('button', { name: '发送', exact: true }).click();
    await expect.poll(() => requests).toEqual([expect.objectContaining({ model: 'isolated-reasoning-model', reasoning_effort: 'high' })]);
    await expect(model).toBeDisabled();
    await expect(thinking).toBeDisabled();
    await expect(page.getByRole('button', { name: '停止', exact: true })).toBeEnabled();
    await page.setViewportSize({ width: 980, height: 720 });
    await expect(model).toBeDisabled();
    await expect(thinking).toBeDisabled();
    await expect(page.getByRole('button', { name: '停止', exact: true })).toBeEnabled();
    release();
    await expect(page.getByText('已完成受控回复。', { exact: true })).toBeVisible();
    await expect(model).toBeEnabled();
    const reply = page.locator('.chat-assistant-message').filter({ hasText: '已完成受控回复。' });
    await expect(reply.locator('.copilot-message-meta')).toContainText('isolated-reasoning-model');
    await reply.getByText('工具活动', { exact: false }).click();
    await expect(reply.getByText('本轮没有工具调用。')).toBeVisible();
    await reply.getByText('来源检查器', { exact: false }).click();
    await expect(reply.getByText('本轮无可核验来源。')).toBeVisible();
    await page.setViewportSize({ width: 1440, height: 900 });
    const firstSessionId = await page.locator('.sidebar-chat.selected').getAttribute('data-session-id');
    await page.getByRole('button', { name: '新建对话', exact: true }).click();
    await page.getByRole('dialog', { name: '新建对话' }).getByRole('button', { name: '创建并打开' }).click();
    await expect(model).toHaveValue('ordinary');
    await expect(thinking).toHaveValue('off');
    await page.locator(`.sidebar-chat[data-session-id="${firstSessionId}"]`).click();
    await expect(model).toHaveValue('reasoning');
    await expect(thinking).toHaveValue('high');
    await closeDesktopFixture(app, userData);
    const restored = await launch(userData);
    app = restored.app;
    const restoredPage = restored.page;
    await restoredPage.setViewportSize({ width: 1440, height: 900 });
    await restoredPage.locator(`.sidebar-chat[data-session-id="${firstSessionId}"]`).click();
    const restoredModel = restoredPage.getByRole('combobox', { name: '模型', exact: true });
    const restoredThinking = restoredPage.getByRole('combobox', { name: '思考强度', exact: true });
    await expect(restoredModel).toHaveValue('reasoning');
    await expect(restoredThinking).toHaveValue('high');
    const sidebar = restoredPage.getByTestId('workspace-sidebar');
    await sidebar.getByRole('button', { name: '模型', exact: true }).click();
    const ordinaryRow = restoredPage.getByRole('button', { name: /标准测试模型.*新对话默认/ });
    await ordinaryRow.focus();
    await ordinaryRow.press('Enter');
    const usage = restoredPage.getByRole('region', { name: '模型使用状态', exact: true });
    await expect(usage).toContainText('会话模型推理测试模型');
    await expect(usage).toContainText('正在查看标准测试模型');
    await restoredPage.getByRole('button', { name: '返回模型列表', exact: true }).click();
    await expect(ordinaryRow).toBeFocused();
    const reasoningRow = restoredPage.getByRole('button', { name: /推理测试模型.*已保存凭据/ });
    await reasoningRow.click();
    await restoredPage.getByRole('button', { name: '移除模型', exact: true }).click();
    const removal = restoredPage.getByRole('dialog', { name: '移除模型', exact: true });
    await removal.press('Escape');
    await expect(restoredPage.getByRole('button', { name: '移除模型', exact: true })).toBeFocused();
    await restoredPage.getByRole('button', { name: '普通对话', exact: true }).click();
    const restoredDraft = restoredPage.getByRole('textbox', { name: '消息输入框', exact: true });
    await restoredDraft.fill('保留模型失效前的草稿');
    await restoredPage.getByRole('button', { name: '移除模型', exact: true }).click();
    await removal.getByRole('button', { name: '确认移除', exact: true }).click();
    await expect(restoredPage.getByText('此会话选择的模型已不可用，请重新选择。草稿已保留。')).toBeVisible();
    await expect(restoredDraft).toHaveValue('保留模型失效前的草稿');
    await expect(restoredPage.getByRole('button', { name: '发送', exact: true })).toBeDisabled();
    await restoredModel.selectOption('ordinary');
    await expect(restoredThinking).toBeDisabled();
    await expect(restoredThinking).toHaveValue('off');
    expect(await restoredPage.evaluate(() => window.flowmate.getState())).toMatchObject({ ok: true, data: { settings: { defaultModelId: 'ordinary' } } });
    expect(requests).toHaveLength(1);
  } catch (error) { failure = error instanceof Error ? error : new Error(String(error)); throw failure; }
  finally { release(); try { await closeDesktopFixture(app, userData, failure); } finally { await provider.stop(); } }
});

test('each desktop route fits its content at all acceptance sizes and restores the last opened page', async () => {
  test.setTimeout(90_000);
  const { app, page, userData } = await launch();
  let failure: Error | undefined;
  try {
    const destinations = ['Personal Agent', '发票', '原件工作台', '处理历史', '工作区', '深度研究', '活动记录', '模型', '评测', '提示词', '技能', '扩展', '长期记忆', '设置'];
    await expect(page.locator('html')).toHaveAttribute('lang', 'zh-CN');
    const nav = page.getByTestId('workspace-sidebar');
    const assistant = page.getByRole('complementary', { name: '助手', exact: true });
    async function expectThreeColumns() {
      const rightColumn = page.locator('.invoice-work-sidebar').or(assistant).first();
      const [left, center, right] = await Promise.all([nav.boundingBox(), page.getByRole('main').boundingBox(), rightColumn.boundingBox()]);
      expect(left && center && right).toBeTruthy();
      expect(left!.x + left!.width).toBeCloseTo(center!.x, 0);
      expect(center!.x + center!.width).toBeCloseTo(right!.x, 0);
      const inset=await page.evaluate(()=>matchMedia('(min-width:1200px)').matches ? 12 : 0);
      expect(right!.y).toBeCloseTo(center!.y + inset, 0);
      expect(right!.height).toBeCloseTo(center!.height - inset * 2, 0);
      expect(right!.width).toBeGreaterThanOrEqual(300);
    }
    const main = page.getByTestId('main-content');
    const composer = page.getByRole('textbox', { name: '消息输入框', exact: true });
    const shortcuts = page.getByTestId('assistant-start-actions');
    const sizes = [{ width: 1440, height: 900 }, { width: 1280, height: 800 }, { width: 980, height: 720 }];
    const shortcutTargets = [{ name: '打开 Personal Agent', heading: '发票事项', page: 'personal' },
      { name: '打开发票', heading: '我的发票', page: 'workspace' }, { name: '打开深度研究', heading: '深度研究', page: 'research' }];
    for (const [index, size] of sizes.entries()) {
      await page.setViewportSize(size);
      await expect(shortcuts).toBeVisible();
      await expectThreeColumns();
      await expect(page.getByRole('separator', { name: '调整助手宽度', exact: true }))
        .toHaveAttribute('aria-valuenow', '380');
      await composer.focus();
      await expect(composer).toBeFocused();
      await page.screenshot({ path: test.info().outputPath(`${size.width}-00.png`) });
      const target = shortcutTargets[index]!;
      await shortcuts.getByRole('button', { name: target.name, exact: true }).press('Enter');
      await expect(main.getByRole('heading', { name: target.heading, exact: true, level: 1 })).toBeVisible();
      await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('flowmate.workspace-focus.v1') ?? '{}').page)).toBe(target.page);
      await page.evaluate(() => localStorage.removeItem('flowmate.workspace-focus.v1'));
      await page.reload();
    }
    const expand = nav.getByRole('button', { name: '展开导航', exact: true });
    for (const size of sizes) {
      await page.setViewportSize(size);
      for (const [index, name] of destinations.entries()) {
        if (size.width < 1200) { await expand.press('Enter'); await expectThreeColumns(); }
        const target = nav.getByRole('button', { name, exact: true });
        await target.focus();
        await expect(target).toBeFocused();
        await target.press('Enter');
        await expect(target).toHaveAttribute('aria-current', 'page');
        const heading = name === 'Personal Agent' ? '发票事项' : name === '发票' ? '我的发票' : name === '原件工作台' ? '工作区原件' : name === '工作区' ? '会话' : name === '处理历史' ? '票据处理记录' : name === '评测' ? '评测中心' : name === '模型' ? '模型管理' : name === '技能' ? '技能中心' : name === '扩展' ? '扩展与权限' : name === '提示词' ? '业务指令' : name;
        await expect(main.getByRole('heading', { name: heading, exact: true, level: 1 })).toBeVisible();
        await expectThreeColumns();
        if (name === '发票') await expect(main.getByRole('region', { name: '发票列表', exact: true })).toBeVisible();
        expect(await main.evaluate(el => el.scrollWidth <= el.clientWidth + 1), `${name} at ${size.width}px`).toBe(true);
        await page.screenshot({ path: test.info().outputPath(`${size.width}-${String(index + 1).padStart(2, '0')}.png`) });
      }
    }
    await page.reload();
    await expect(nav.getByRole('button', { name: '设置', exact: true })).toHaveAttribute('aria-current', 'page');
    await nav.getByRole('button', { name: '长期记忆', exact: true }).press('Enter');
    await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('flowmate.workspace-focus.v1') ?? '{}').page)).toBe('openviking');
    await page.reload();
    await expect(nav.getByRole('button', { name: '长期记忆', exact: true })).toHaveAttribute('aria-current', 'page');
    await expect(main.getByRole('heading',{name:'长期记忆',exact:true})).toBeVisible();
    await expect(main.getByRole('button',{name:'选择管理身份',exact:true})).toHaveCount(0);
    await main.getByRole('button',{name:'打开资源工作台',exact:true}).click();
    await expect(main.getByRole('button', { name: '选择管理身份', exact: true })).toBeVisible();
    await main.getByRole('button',{name:'返回长期记忆',exact:true}).click();
    await expect(main.getByRole('heading',{name:'长期记忆',exact:true})).toBeVisible();
    expect(await page.evaluate(() => window.flowmate.listSessions())).toMatchObject({ ok: true, data: { items: [] } });

    for (const theme of ['light', 'dark']) {
      await page.setViewportSize(sizes[0]!);
      await nav.getByRole('button', { name: '设置', exact: true }).click();
      await page.getByRole('tab', { name: '常规', exact: true }).click();
      await page.getByLabel('主题').selectOption(theme);
      await page.getByRole('button', { name: '保存外观', exact: true }).click();
      await expect(page.locator('.desktop-shell')).toHaveClass(new RegExp(`theme-${theme}`));
      for (const size of sizes) {
        await page.setViewportSize(size);
        for (const category of ['常规', '模型', '连接', '长期记忆', '技能', '运行与后台', '诊断']) {
          await page.getByRole('tab', { name: category, exact: true }).click();
          await expect(page.getByRole('tabpanel', { name: category, exact: true })).toBeVisible();
          await expectThreeColumns();
          expect(await main.evaluate(el => el.scrollWidth <= el.clientWidth + 1), `${category} in ${theme} at ${size.width}px`).toBe(true);
          if (size.width === 980) await page.screenshot({ path: test.info().outputPath(`settings-${category}-${theme}-980.png`) });
        }
      }
      await page.setViewportSize(sizes[0]!);
      await nav.getByRole('button', { name: '模型', exact: true }).click();
      await main.getByRole('button', { name: '添加模型', exact: true }).press('Enter');
      await main.getByRole('button', { name: '自定义模型', exact: true }).click();
      for (const size of sizes) {
        await page.setViewportSize(size);
        await expectThreeColumns();
        await expect(main.getByRole('combobox', { name: 'API 协议', exact: true })).toBeVisible();
        await expect(page.getByRole('region', { name: '模型使用状态', exact: true })).toBeVisible();
        expect(await main.evaluate(el => el.scrollWidth <= el.clientWidth + 1), `models in ${theme} at ${size.width}px`).toBe(true);
        await page.screenshot({ path: test.info().outputPath(`model-editor-${theme}-${size.width}.png`) });
      }
    }
  } catch (error) { failure = error instanceof Error ? error : new Error(String(error)); throw failure; }
  finally { await closeDesktopFixture(app, userData, failure); }
});
