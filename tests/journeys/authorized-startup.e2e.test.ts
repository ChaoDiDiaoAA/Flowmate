import { expect, test } from '@playwright/test';
import { _electron, chromium, type Page } from 'playwright';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { createInterface } from 'node:readline';
import { closeDesktopFixture } from '../support/resources.ts';
import { testIdentity, verificationEnvironment, type surfaces } from '../support/verification-environment.ts';

test('four product surfaces require the current member and cannot use the demo as a service', async ({}, info) => {
  test.setTimeout(90000);
  const run = verificationEnvironment();
  const env: Record<string, string> = {};
  for (const name of ['PATH', 'SystemRoot', 'COMSPEC', 'PATHEXT', 'TEMP', 'TMP', 'WINDIR', 'USERPROFILE', 'HOME', 'LOCALAPPDATA', 'APPDATA']) {
    if (process.env[name]) env[name] = process.env[name]!;
  }
  const web = spawn('bun', ['--no-env-file', 'tests/support/verification-environment.ts', run.run],
    { env, windowsHide: true, stdio: ['pipe', 'pipe', 'inherit'] });
  const exited = once(web, 'exit');
  try {
    const lines = createInterface({ input: web.stdout });
    const port = Number((await lines[Symbol.asyncIterator]().next()).value);
    const origin = 'http://127.0.0.1:' + port;
    const demo = await run.verifyEnvironment('launch');
    expect(demo).toMatchObject({ formalService: false, state: 'ready' });
    console.log({ run: run.run, pid: web.pid, port, staticPort: demo.port });
    async function capture(page: Page, label: string) {
      expect(await page.locator('body').ariaSnapshot()).not.toMatch(/登录|注册账号|退出登录|切换账号|切换组织/);
      await page.screenshot({ path: info.outputPath(label + '.png') });
    }
    async function revoke(surface: typeof surfaces[number]) {
      const token = testIdentity(run.run, surface).token;
      const response = await fetch(origin + '/api/v1/auth/session', {
        method: 'DELETE', redirect: 'error', headers: { Origin: origin, 'X-Flowmate-CSRF': run.run, Cookie: '__Host-flowmate=' + token },
      });
      expect(response.status).toBe(204);
      expect(await run.checkWebService(port, surface)).toMatchObject({ formalService: false, reason: 'http-401' });
    }
    const started = Date.now();
    expect(await run.checkWebService(port, 'desktop')).toMatchObject({ formalService: true, role: 'finance' });
    const desktop = await _electron.launch({
      executablePath: resolve('node_modules/electron/dist/electron.exe'), args: [resolve('out/main/index.js')],
      env: { ...env, FLOWMATE_TEST_MODE: '1', FLOWMATE_TEST_USER_DATA_ROOT: run.product, FLOWMATE_OA_ORIGIN: origin },
    });
    try {
      const page = await desktop.firstWindow();
      const root = await desktop.evaluate(async ({ app, session }, cookie) => {
        await session.defaultSession.cookies.set(cookie);
        return app.getPath('userData');
      }, { url: origin.replace('http:', 'https:') + '/', name: '__Host-flowmate',
        value: testIdentity(run.run, 'desktop').token, secure: true, httpOnly: true, path: '/' });
      expect(root).toBe(run.product);
      const shortcut = page.getByRole('button', { name: '快捷指令' });
      await shortcut.waitFor({ timeout: 15000 });
      expect(await page.evaluate(async () => {
        const state = await window.flowmate.getState();
        return state.ok && state.data.ready && (await window.flowmate.readWorkspace()).ok;
      })).toBe(true);
      console.log({ desktop: desktop.process().pid, firstWindowMs: Date.now() - started });
      await capture(page, 'desktop-start');
      const scope = await page.evaluate(async () => (await window.approvalQuery?.())?.scope);
      expect(scope).toBeTruthy();
      await shortcut.click();
      await page.getByRole('button', { name: 'OA 审批', exact: true }).click({ timeout: 5000 });
      await expect(page.getByText('暂无匹配的审批记录')).toBeVisible();
      const platforms=page.getByRole('dialog',{name:'团队审批台账'}).locator('nav');
      await expect(platforms).toHaveCSS('flex-direction','row');
      await capture(page, 'desktop-allowed');
      await revoke('desktop');
      await page.getByRole('button', { name: '刷新', exact: true }).click();
      await expect(page.getByRole('dialog', { name: '团队审批台账' })).toHaveCount(0);
      expect(await page.evaluate(async scope => (await window.approvalQuery?.({ scope, path: 'claims' }))?.status, scope!)).toBe(403);
      await shortcut.click();
      await expect(page.getByText('当前工作区未授予财务权限。')).toBeVisible();
      await expect(page.getByRole('button', { name: 'OA 审批', exact: true })).toBeDisabled();
      await capture(page, 'desktop-revoked');
    } finally { await closeDesktopFixture(desktop, run.product); }

    const browser = await chromium.launch({ channel: 'chrome', env });
    try {
      for (const [surface, title, path, content] of [
        ['b', '工作台', '/b/oa', '暂无匹配的审批记录'],
        ['c', '我的待办', '/c/todos', '暂无待办'],
        ['mobile', '我的待办', '/mobile/workspace', '还没有文件夹'],
      ] as const) {
        const actor = testIdentity(run.run, surface);
        expect(await run.checkWebService(port, surface)).toMatchObject({ formalService: true, role: actor.role });
        const page = await browser.newPage({ viewport: { width: surface === 'mobile' ? 390 : 1440, height: 900 } });
        await page.context().addCookies([{ url: origin.replace('http:', 'https:') + '/', name: '__Host-flowmate',
          value: actor.token, secure: true, httpOnly: true }]);
        const calls: number[] = [];
        page.on('response', response => { if (response.url() === origin + '/api/v1/me') calls.push(response.status()); });
        const start = Date.now();
        await page.goto(origin + '/' + surface + '/');
        await expect(page.getByRole('heading', { level: 1, name: title, exact: true })).toBeVisible();
        const firstMs = Date.now() - start;
        await capture(page, surface + '-start');
        const deep = Date.now();
        await page.goto(origin + path);
        await expect(page.getByText(content).first()).toBeVisible();
        console.log({ surface, firstMs, deepMs: Date.now() - deep });
        await capture(page, surface + '-allowed');
        await revoke(surface);
        await page.evaluate(() => window.dispatchEvent(new Event('flowmate:session-change')));
        await expect(page.getByText('工作区访问受限')).toBeVisible();
        await expect(page.getByText(content)).toHaveCount(0);
        expect(calls).toEqual([200, 200, 401, 401]);
        await capture(page, surface + '-revoked');
        await page.route(origin + '/api/v1/me', route => route.fulfill({ contentType: 'text/html', body: '<html>Demo</html>' }));
        await page.reload();
        await expect(page.getByText('暂时无法连接工作区')).toBeVisible();
        await expect(page.getByText(content)).toHaveCount(0);
        await capture(page, surface + '-html');
        await page.context().close();
      }
    } finally { await browser.close(); }
    web.stdin.end();
    expect((await exited)[0]).toBe(0);
    expect(await run.checkWebService(port, 'b')).toMatchObject({ formalService: false, reason: 'unreachable' });
    expect(await run.verifyEnvironment('doctor')).toMatchObject({ state: 'ready', formalService: false });
  } finally {
    web.stdin.end();
    await exited;
    await run.verifyEnvironment('cleanup');
    expect(existsSync(run.root)).toBe(false);
  }
});
