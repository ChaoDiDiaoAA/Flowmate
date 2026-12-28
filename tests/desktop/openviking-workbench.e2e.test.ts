import { _electron as electron, type ElectronApplication } from 'playwright';
import { expect, test } from '@playwright/test';
import { writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { cleanupResources, closeDesktopFixture, createHttpProvider, mkdtemp } from '../support/resources.ts';

test.afterEach(cleanupResources);
test.skip(process.platform !== 'win32', 'The secure desktop credential store uses Windows DPAPI.');

test('resource details preserve the directory filters, pagination, and keyboard focus', async ({}, testInfo) => {
  test.setTimeout(90000);
  const root = process.env.FLOWMATE_E2E_ROOT ?? resolve(import.meta.dirname, '../..');
  const userData = await mkdtemp(join(tmpdir(), 'flowmate-openviking-workbench-'));
  const file = join(userData, 'openviking-identity.json');
  const uri = 'viking://resources/handbook.md';
  const directory = 'viking://resources/deep-directory';
  const pages: Array<{ uri: string | null; limit: string | null; offset: string | null }> = [];
  let writes = 0;
  const server = await createHttpProvider(request => {
    const url = new URL(request.url);
    if (request.method !== 'GET') writes++;
    if (url.pathname === '/health') return Response.json({ status: 'ok', role: 'user', version: '0.4.23',
      auth_mode: 'api_key', account_id: 'team', user_id: 'alice' });
    if (url.pathname === '/api/v1/fs/ls') {
      const { searchParams } = url;
      pages.push({ uri: searchParams.get('uri'), limit: searchParams.get('limit'), offset: searchParams.get('offset') });
      const rows = pages.length === 1
        ? [{ name: '手册', uri, status: 'completed', api_key: 'synthetic-no-render' }]
        : searchParams.get('uri') === directory
          ? [{ name: '子目录资料', uri: directory + '/inner/notes.md' }]
          : [{ name: '下一份资源', uri: directory, isDir: true }];
      return Response.json({ status: 'ok', has_more: pages.length === 1, result: rows });
    }
    if (url.pathname === '/api/v1/content/read' && url.searchParams.get('uri') === uri) {
      return Response.json({ status: 'ok', result: '<b>这段手册按原文显示。</b>' });
    }
    return new Response('Unexpected request', { status: 404 });
  });
  writeFileSync(file, JSON.stringify({ role: 'P', endpoint: 'http://127.0.0.1:' + server.port,
    accountId: 'team', userId: 'alice', peerId: 'flowmate', apiKey: 'synthetic-test-identity' }));
  const env: Record<string, string> = {};
  for (const name of ['PATH', 'Path', 'SystemRoot', 'SYSTEMROOT', 'COMSPEC', 'PATHEXT', 'TEMP', 'TMP', 'WINDIR',
    'USERPROFILE', 'LOCALAPPDATA', 'APPDATA', 'FLOWMATE_BUN_EXECUTABLE'])
    if (process.env[name]) env[name] = process.env[name]!;
  let app: ElectronApplication | undefined;
  let failure: Error | undefined;
  try {
    app = await electron.launch({ executablePath: join(root, 'node_modules/electron/dist/electron.exe'),
      args: [join(root, 'out/main/index.js')], env: { ...env, FLOWMATE_TEST_MODE: '1', FLOWMATE_TEST_USER_DATA_ROOT: userData } });
    const page = await app.firstWindow();
    await app.evaluate(({ dialog }, identityFile) => {
      dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [identityFile] });
      dialog.showMessageBox = async () => ({ response: 1, checkboxChecked: false });
    }, file);
    await page.getByTestId('workspace-sidebar').getByRole('button', { name: '长期记忆', exact: true }).click();
    await page.getByRole('button',{name:'打开资源工作台',exact:true}).click();
    const panel = page.getByRole('region', { name: 'OpenViking 管理', exact: true });
    await panel.getByRole('button', { name: '选择管理身份' }).click();
    await expect(panel).toContainText('账户 team');
    const browseActions = panel.getByRole('group', { name: '查阅与查询', exact: true });
    const changeActions = panel.getByRole('group', { name: '管理操作', exact: true });
    await expect(browseActions.getByTestId('openviking-operation-ListPage')).toHaveAttribute('aria-pressed', 'true');
    await expect(changeActions.getByTestId('openviking-operation-AddResource')).toBeVisible();
    await expect(panel).not.toContainText(String(Number.MAX_SAFE_INTEGER));
    expect(pages).toHaveLength(0);
    await panel.getByRole('button', { name: '查询', exact: true }).click();
    const row = panel.getByRole('button', { name: '手册', exact: true });
    await expect(row).toBeVisible();
    expect(await panel.evaluate(element => {
      const result = element.querySelector('.ov-result'), form = element.querySelector('.ov-operation');
      return Boolean(result && form && (result.compareDocumentPosition(form) & Node.DOCUMENT_POSITION_FOLLOWING));
    })).toBe(true);
    await expect(panel).not.toContainText('synthetic-no-render');
    await row.focus();
    await page.keyboard.press('Enter');
    await expect(panel.getByRole('heading', { name: '手册', exact: true })).toBeFocused();
    await panel.getByTestId('openviking-operation-Read').click();
    await panel.getByRole('button', { name: '查询', exact: true }).click();
    await expect(panel.getByText('<b>这段手册按原文显示。</b>', { exact: true })).toBeVisible();
    await panel.getByRole('button', { name: '返回列表' }).click();
    await expect(row).toBeFocused();
    await panel.getByRole('button', { name: '下一页' }).click();
    await expect(panel.getByRole('button', { name: '下一份资源' })).toBeVisible();
    await panel.getByRole('button', { name: '下一份资源' }).click();
    await panel.getByRole('button', { name: '分页列出资源', exact: true }).click();
    await panel.getByRole('button', { name: '查询', exact: true }).click();
    await expect(panel.getByRole('button', { name: '子目录资料' })).toBeVisible();
    await panel.getByRole('button', { name: '返回列表' }).click();
    expect(pages).toEqual([
      { uri: 'viking://resources', limit: '25', offset: null },
      { uri: 'viking://resources', limit: '25', offset: '25' },
      { uri: directory, limit: '25', offset: null },
    ]);
    expect(writes).toBe(0);
    for (const [width, height] of [[1440, 900], [1280, 800], [980, 720]]) {
      await app.evaluate(({ BrowserWindow }, bounds) => BrowserWindow.getAllWindows()[0]?.setSize(...bounds), [width, height] as [number, number]);
      await expect(panel.getByRole('heading', { name: 'OpenViking', exact: true })).toBeVisible();
      await expect.poll(() => panel.evaluate(element => element.scrollWidth <= element.clientWidth)).toBe(true);
      await page.screenshot({ path: testInfo.outputPath('openviking-' + width + '.png') });
    }
    await page.emulateMedia({ colorScheme: 'dark' });
    await expect(panel.getByRole('heading', { name: 'OpenViking', exact: true })).toHaveCSS('color', 'rgb(238, 238, 238)');
    await page.screenshot({ path: testInfo.outputPath('openviking-dark.png') });
    await panel.getByRole('button', { name: '重置筛选', exact: true }).click();
    await panel.getByText('更多选项', { exact: true }).click();
    await expect(panel.getByRole('spinbutton', { name: '起始偏移' })).toHaveValue('');
    await expect(panel.getByRole('button', { name: '下一份资源' })).toHaveCount(0);
  } catch (error) { failure = error instanceof Error ? error : new Error(String(error)); throw failure; }
  finally { if (app) await closeDesktopFixture(app, userData, failure); await server.stop(); }
});
