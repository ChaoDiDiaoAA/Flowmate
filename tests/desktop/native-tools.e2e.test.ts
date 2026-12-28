import { _electron as electron } from 'playwright';
import { expect, test as it } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { delimiter, dirname, join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { clickSidebarItem, cleanupResources, closeDesktopFixture, createHttpProvider, Database, mkdtemp, waitFor } from '../support/resources.ts';

it.setTimeout(60_000);
it.afterEach(cleanupResources);

type ToolCall = { name: string; args: unknown; id: string };
function streamResponse(text: string | ToolCall): Response {
  const chunk = (delta: unknown, finish_reason: string | null) => `data: ${JSON.stringify({ id: 'desktop-native', object: 'chat.completion.chunk', created: 1,
    model: 'desktop-native-model', choices: [{ index: 0, delta, finish_reason }] })}\n\n`;
  const delta = typeof text === 'string' ? { role: 'assistant', content: text } : { role: 'assistant', tool_calls: [
    { index: 0, id: text.id, type: 'function', function: { name: text.name, arguments: JSON.stringify(text.args) } },
  ] };
  return new Response(`${chunk(delta, null)}${chunk({}, typeof text === 'string' ? 'stop' : 'tool_calls')}data: [DONE]\n\n`,
    { headers: { 'content-type': 'text/event-stream' } });
}

it('ordinary desktop Send executes SDK tools, freezes each Run directory, restores history and confirms Stop', async () => {
  const userData = await mkdtemp(join(tmpdir(), 'flowmate-desktop-native-'));
  const directoryA = join(userData, 'selected-a');
  const directoryB = join(userData, 'selected-b');
  mkdirSync(directoryA); mkdirSync(directoryB);
  writeFileSync(join(directoryB, 'seed.txt'), 'SECOND_DIRECTORY');
  const calls: ToolCall[] = [
    { name: 'write', id: 'native-write', args: { path: 'created.txt', content: 'BEFORE_EDIT' } },
    { name: 'read', id: 'native-read', args: { path: 'created.txt' } },
    { name: 'edit', id: 'native-edit', args: { path: 'created.txt', edits: [{ oldText: 'BEFORE_EDIT', newText: 'AFTER_EDIT' }] } },
    { name: 'ls', id: 'native-ls', args: { path: '.' } },
    { name: 'find', id: 'native-find', args: { pattern: '*.txt', path: '.' } },
    { name: 'grep', id: 'native-grep', args: { pattern: 'AFTER_EDIT', path: '.', glob: '*.txt' } },
    { name: 'bash', id: 'native-bash', args: { command: "printf 'BASH_NATIVE_OK'" } },
    { name: 'powershell', id: 'native-powershell', args: { command: "Write-Output 'POWERSHELL_NATIVE_OK'" } },
  ];
  type Body = { tools?: Array<{ function: { name: string } }>; messages: Array<{ role: string; content: unknown; tool_call_id?: string }> };
  const requests: Body[] = [];
  let budgetRequests = 0;
  const server = await createHttpProvider(async request => {
    const body = await request.json() as Body; requests.push(body);
    const user = JSON.stringify(body.messages.filter(message => message.role === 'user').at(-1)?.content);
    const results = body.messages.filter(message => message.role === 'tool');
    if (user.includes('NATIVE_BUDGET')) return streamResponse({ name: 'read', id: `native-budget-${++budgetRequests}`,
      args: { path: 'seed.txt' } });
    if (user.includes('NATIVE_STOP')) return streamResponse({ name: 'powershell', id: 'native-stop',
      args: { command: "Set-Content -LiteralPath 'started.txt' -Value 'started'; Start-Sleep -Seconds 60; Set-Content -LiteralPath 'late.txt' -Value 'late'" } });
    if (user.includes('NATIVE_SECOND')) {
      if (!results.some(message => message.tool_call_id === 'native-second-read'))
        return streamResponse({ name: 'read', id: 'native-second-read', args: { path: 'seed.txt' } });
      return streamResponse('Second directory verified.');
    }
    const next = calls.find(call => !results.some(message => message.tool_call_id === call.id));
    return streamResponse(next ?? 'Native tools completed.');
  });
  const env: Record<string, string> = { FLOWMATE_TEST_MODE: '1', FLOWMATE_TEST_USER_DATA_ROOT: userData };
  for (const name of ['PATH', 'Path', 'SystemRoot', 'SYSTEMROOT', 'COMSPEC', 'PATHEXT', 'TEMP', 'TMP', 'WINDIR', 'USERPROFILE', 'HOME', 'APPDATA', 'LOCALAPPDATA'])
    if (process.env[name]) env[name] = process.env[name]!;
  // Use installed Git Bash on this test's PATH; Pi itself still discovers and runs the shell.
  let git: string | null = null;
  try { git = execFileSync('where.exe', ['git'], { encoding: 'utf8', windowsHide: true }).split(/\r?\n/).find(Boolean) ?? null; }
  catch { /* An absent installed Git leaves Pi's ordinary shell availability check intact. */ }
  const gitBin = git && resolve(dirname(git), '..', 'bin');
  if (gitBin && existsSync(join(gitBin, 'bash.exe'))) {
    const pathKey = env.PATH ? 'PATH' : 'Path';
    env[pathKey] = gitBin + delimiter + (env[pathKey] ?? '');
  }
  let app: Awaited<ReturnType<typeof electron.launch>> | null = null;
  let failure: Error | undefined;
  let checkpoint = 'launch';
  try {
    app = await electron.launch({ args: [resolve(import.meta.dirname, '../../out/main/index.js')], env, timeout: 30_000 });
    const page = await app.firstWindow();
    const revealDirectory = async () => {
      const panel = page.locator('.session-directory-menu').filter({ has: page.getByText('工作目录', { exact: true }) });
      if (await panel.getAttribute('open') === null) await panel.locator('summary').click();
      return panel;
    };
    checkpoint = 'ready invoice view and directory tools';
    const nav = page.getByRole('navigation', { name: '工作区导航' });
    await page.locator('.rail').getByRole('button', { name: '发票', exact: true }).click(); await page.getByRole('heading', { name: '发票', exact: true }).waitFor({ timeout: 20_000 });
    await nav.getByRole('button', { name: '工作区', exact: true }).click();
    const before = await page.evaluate(() => window.flowmate.readWorkspace());
    expect(await page.getByRole('button', { name: '新建本地任务', exact: true }).count()).toBe(0);
    await app.evaluate(({ dialog }, directory) => { dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [directory] }); }, directoryA);
    const workingDirectory = await revealDirectory();
    await page.getByRole('button', { name: '选择目录', exact: true }).click();
    await expect(workingDirectory).toContainText(directoryA);
    await page.getByRole('button', { name: '设置', exact: true }).click();
    await page.getByRole('tab', { name: '诊断', exact: true }).click();
    await expect(page.getByRole('region', { name: '诊断工具', exact: true }).getByText('powershell', { exact: true })).toHaveCount(0);
    expect(await page.evaluate(() => window.flowmate.queryNativeTools())).toMatchObject({ ok: true,
      data: expect.arrayContaining([expect.objectContaining({ name: 'powershell', available: true })]),
    });
    await nav.getByRole('button', { name: '工作区', exact: true }).click();
    expect(await page.evaluate(() => window.flowmate.readWorkspace())).toEqual(before);
    expect(await page.evaluate(() => window.flowmate.listSessions())).toMatchObject({ ok: true, data: { items: [] } });
    expect(requests).toHaveLength(0);
    const saved = await page.evaluate(async port => {
      const state = await window.flowmate.getState(); if (!state.ok) return state;
      return window.flowmate.saveSettings({ ...state.data.settings, models: [{ id: 'native-model', credentialRef: '00000000000000000000000000000028',
        name: 'Native fixture', kind: 'custom', providerId: null, baseUrl: `http://127.0.0.1:${port}/v1`, model: 'desktop-native-model',
        api: 'openai-completions', contextWindow: 64_000, maxTokens: 16_384, reasoning: false }], defaultModelId: 'native-model' },
        { modelId: 'native-model', apiKey: 'synthetic-desktop-native-key' });
    }, server.port);
    expect(saved.ok).toBe(true); expect(requests).toHaveLength(0);
    await page.getByRole('button', { name: '创建第一条对话', exact: true }).click();
    const creation = page.getByRole('dialog', { name: '新建会话' });
    await creation.getByLabel('会话标题').fill('原生工具验证');
    expect(await page.evaluate(() => window.flowmate.listSessions())).toMatchObject({ ok: true, data: { items: [] } });
    await creation.getByRole('button', { name: '确认创建' }).click();
    await expect(page.locator('.sidebar-chat.selected')).toContainText('原生工具验证');
    expect(requests).toHaveLength(0);
    checkpoint = 'native tool sequence';
    await page.getByRole('textbox', { name: '消息输入框' }).fill('NATIVE_ALL');
    await page.getByRole('button', { name: '发送', exact: true }).click();
    await page.getByText('Native tools completed.', { exact: true }).waitFor({ timeout: 25_000 });
    expect(readFileSync(join(directoryA, 'created.txt'), 'utf8')).toBe('AFTER_EDIT');
    const results = requests.at(-1)!.messages.filter(message => message.role === 'tool');
    expect(results.map(message => message.tool_call_id)).toEqual(calls.map(call => call.id));
    for (const [id, evidence] of [['native-read', 'BEFORE_EDIT'], ['native-find', 'created.txt'], ['native-grep', 'AFTER_EDIT'],
      ['native-bash', 'BASH_NATIVE_OK'], ['native-powershell', 'POWERSHELL_NATIVE_OK']])
      expect(JSON.stringify(results.find(message => message.tool_call_id === id)?.content)).toContain(evidence);
    const sessions = await page.evaluate(() => window.flowmate.listSessions());
    if (!sessions.ok) throw new Error('Sessions unavailable');
    const sessionId = sessions.data.items[0]!.sessionId;
    expect(sessions.data.items).toHaveLength(1);
    expect(sessions.data.items[0]).not.toHaveProperty('toolProfile');
    await app.evaluate(({ dialog }, directory) => { dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [directory] }); }, directoryB);
    await nav.getByRole('button', { name: '工作区', exact: true }).click();
    await revealDirectory();
    await page.getByRole('button', { name: '选择目录', exact: true }).click();
    await expect(workingDirectory).toContainText(directoryB);
    await clickSidebarItem(page, page.locator(`.sidebar-chat[data-session-id="${sessionId}"]`));
    expect(requests).toHaveLength(9);
    checkpoint = 'second Run directory and restored history';
    await page.getByRole('textbox', { name: '消息输入框' }).fill('NATIVE_SECOND');
    await page.getByRole('button', { name: '发送', exact: true }).click();
    await page.getByText('Second directory verified.', { exact: true }).waitFor({ timeout: 15_000 });
    expect(JSON.stringify(requests.at(-1)!.messages)).toContain('SECOND_DIRECTORY');
    expect(JSON.stringify(requests.at(-1)!.messages)).toContain('Native tools completed.');
    const requestCount = requests.length;
    await page.reload();
    await nav.getByRole('button', { name: '工作区', exact: true }).click();
    await page.locator(`.chat-directory-row[data-session-id="${sessionId}"] .chat-directory-open`).click();
    await page.getByRole('region', { name: '会话回看', exact: true }).getByText('Second directory verified.', { exact: true }).waitFor();
    expect(requests).toHaveLength(requestCount);
    await page.getByRole('button', { name: '返回会话', exact: true }).click();
    await app.evaluate(({ dialog }, directory) => { dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [directory] }); }, directoryB);
    await revealDirectory();
    await page.getByRole('button', { name: '选择目录', exact: true }).click();
    await expect(workingDirectory).toContainText(directoryB);
    await clickSidebarItem(page, page.locator(`.sidebar-chat[data-session-id="${sessionId}"]`));
    await page.getByRole('textbox', { name: '消息输入框' }).fill('NATIVE_STOP');
    checkpoint = 'real native Stop confirmation';
    await page.getByRole('button', { name: '发送', exact: true }).click();
    for (let attempt = 0; !existsSync(join(directoryB, 'started.txt')) && attempt < 100; attempt++) await new Promise(resolveWait => setTimeout(resolveWait, 100));
    expect(existsSync(join(directoryB, 'started.txt'))).toBe(true);
    await page.getByRole('button', { name: '停止', exact: true }).click();
    await waitFor(() => page.evaluate(async () => { const value = await window.flowmate.queryRuntimeState(); return value.ok && value.data.active === null && !value.data.blocked; }), 15_000);
    expect(existsSync(join(directoryB, 'late.txt'))).toBe(false);
    checkpoint = 'unusable Conversations row after confirmed Stop';
    const stoppedSession = await page.evaluate(id => window.flowmate.querySession(id), sessionId);
    if (!stoppedSession.ok || stoppedSession.data.availability !== 'unusable') throw new Error('The stopped fixture Session must be unusable.');
    await page.reload();
    await nav.getByRole('button', { name: '工作区', exact: true }).click();
    const stoppedRow = page.locator(`.chat-directory-row[data-session-id="${sessionId}"] .session-record-status`);
    await stoppedRow.waitFor({ state: 'visible' });
    expect(await stoppedRow.textContent()).toContain('无法继续');
    await page.locator(`.chat-directory-row[data-session-id="${sessionId}"] .chat-directory-open`).click();
    await expect(page.getByRole('region', { name: '会话回看', exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: '继续对话', exact: true })).toHaveCount(0);
    await expect(page.getByRole('textbox', { name: '消息输入框', exact: true })).toBeHidden();
    checkpoint = 'bounded model calls with visible cause and no unsafe-chat banner';
    await page.getByRole('button', { name: '新建对话', exact: true }).click();
    await page.getByRole('dialog', { name: '新建对话' }).getByRole('button', { name: '创建并打开' }).click();
    const budgetSessions = await page.evaluate(() => window.flowmate.listSessions());
    if (!budgetSessions.ok) throw new Error('Budget Session unavailable');
    const budgetSessionId = budgetSessions.data.items.find(item => item.sessionId !== sessionId)!.sessionId;
    await nav.getByRole('button', { name: '工作区', exact: true }).click();
    await app.evaluate(({ dialog }, directory) => { dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [directory] }); }, directoryB);
    await revealDirectory();
    await page.getByRole('button', { name: '选择目录', exact: true }).click();
    await expect(workingDirectory).toContainText(directoryB);
    await clickSidebarItem(page, page.locator(`.sidebar-chat[data-session-id="${budgetSessionId}"]`));
    await page.getByRole('textbox', { name: '消息输入框' }).fill('NATIVE_BUDGET');
    await page.getByRole('button', { name: '发送', exact: true }).click();
    // Wait for the sixteen real HTTP/storage turns before checking terminal presentation.
    await waitFor(async () => budgetRequests === 16 && page.evaluate(async () => {
      const value = await window.flowmate.queryRuntimeState(); return value.ok && value.data.active === null && !value.data.blocked;
    }), 25_000);
    await page.getByRole('log').getByText('助手达到请求上限，可到处理历史查看已有结果。', { exact: true })
      .waitFor({ timeout: 10_000 });
    expect(budgetRequests).toBe(16);
    expect(await page.getByRole('button', { name: '发送', exact: true }).isDisabled()).toBe(true);
    await expect(page.locator('.chat-config-hint')).toHaveCount(0);
    checkpoint = 'normal desktop close after confirmed Stop';
    await closeDesktopFixture(app, userData); app = null;
    checkpoint = 'persisted Run and tool facts';
    const db = new Database(join(userData, 'data', 'app.sqlite'), { readonly: true });
    try {
      const rows = db.query('SELECT status,job_id,scope_json,config_json FROM runs WHERE session_id=? ORDER BY id').all(sessionId) as Array<{ status: string; job_id: number | null; scope_json: string; config_json: string }>;
      expect(rows.map(row => row.status)).toEqual(['completed', 'completed', 'cancelled']);
      expect(rows.every(row => row.job_id === null)).toBe(true);
      expect(rows.map(row => JSON.parse(row.config_json).workingDirectory)).toEqual([directoryA, directoryB, directoryB]);
      for (const row of rows) {
        const scope = JSON.parse(row.scope_json);
        expect(scope.version).toBe(2); expect(scope).not.toHaveProperty('commandAccess'); expect(scope).not.toHaveProperty('allowedWritePaths');
      }
      expect(db.query('SELECT count(*) AS count FROM jobs').get()).toEqual({ count: 0 });
      expect(db.query('SELECT tool_name AS name,status FROM tool_calls WHERE session_id=? ORDER BY id').all(sessionId)).toEqual([
        ...calls.map(call => ({ name: call.name, status: 'succeeded' })), { name: 'read', status: 'succeeded' }, { name: 'powershell', status: 'cancelled' },
      ]);
      const budgetRun = db.query('SELECT id,status,config_json,error_json FROM runs WHERE session_id=?').get(budgetSessionId) as {
        id: number; status: string; config_json: string; error_json: string };
      expect(budgetRun.status).toBe('failed');
      expect(JSON.parse(budgetRun.config_json).agent.maxModelCalls).toBe(16);
      expect(JSON.parse(budgetRun.error_json).code).toBe('agent_model_call_budget');
      expect(db.query('SELECT count(*) AS count FROM tool_calls WHERE run_id=?').get(budgetRun.id)).toEqual({ count: 16 });
    } finally { db.close(); }
  } catch (error) {
    const page = app && await app.firstWindow();
    const detail = checkpoint === 'bounded model calls with visible cause and no unsafe-chat banner' && page
      ? JSON.stringify({ budgetRequests, runtime: await page.evaluate(() => window.flowmate.queryRuntimeState()),
        chat: await page.getByRole('log').innerText() }) : '';
    failure = new Error(`Native tools checkpoint ${checkpoint} ${detail}`, { cause: error });
    throw failure;
  } finally {
    try { if (app) await closeDesktopFixture(app, userData, failure); }
    finally { await server.stop(true); }
  }
});
