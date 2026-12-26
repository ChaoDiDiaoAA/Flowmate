import { existsSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { chromium, _electron } from 'playwright';
import { verificationEnvironment } from '../../tests/support/verification-environment.ts';
import { closeDesktopFixture, waitFor } from '../../tests/support/resources.ts';
import { entrances } from '../../tests/support/isolated-service.ts';

async function verifyDesktopAndPages(product: string, url: string) {
  const env: Record<string, string> = { FLOWMATE_TEST_MODE: '1', FLOWMATE_TEST_USER_DATA_ROOT: product };
  for (const name of ['PATH', 'SystemRoot', 'COMSPEC', 'PATHEXT', 'WINDIR', 'USERPROFILE']) {
    if (process.env[name]) env[name] = process.env[name]!;
  }
  // Chrome needs the real Windows profile to identify its default directory.
  // Playwright creates a new browser profile for this run.
  for (const name of ['TEMP', 'HOME', 'LOCALAPPDATA', 'APPDATA']) {
    env[name] = resolve(product, name);
    mkdirSync(env[name]);
  }
  env.TMP = env.TEMP;
  const desktop = await _electron.launch({
    executablePath: resolve('node_modules/electron/dist/electron.exe'),
    args: [resolve('out/main/index.js')], env, timeout: 30000,
  });
  try {
    const desktopPage = await desktop.firstWindow({ timeout: 15000 });
    await waitFor(() => desktopPage.evaluate(async () => {
      const result = await window.flowmate.getState();
      return result.ok && result.data.ready;
    }), 15000);
    const actual = await desktop.evaluate(({ app }) => app.getPath('userData'));
    if (actual !== product) throw Error('Unexpected desktop data root');
    console.log(JSON.stringify({ desktopPid: desktop.process().pid, ready: true, product: 'product' }));
    const browser = await chromium.launch({ channel: 'chrome', headless: true, env });
    try {
      for (const path of entrances) {
        const page = await browser.newPage({ viewport: { width: path === '/mobile/' ? 390 : 1440, height: 900 } });
        await page.goto(url + path, { timeout: 15000 });
        await page.getByText(/^OA 审批/).filter({ visible: true }).first().click({ timeout: 5000 });
        await page.getByText('平台回放', { exact: true }).first().waitFor({ timeout: 5000 });
        console.log(JSON.stringify({ path, title: await page.title(), staticOA: true }));
        await page.close();
      }
    } finally { await browser.close(); }
  } finally { await closeDesktopFixture(desktop, product); }
}

async function main() {
  const [mode = 'static', portText = '0'] = process.argv.slice(2);
  const port = Number(portText);
  if (!['static', 'desktop'].includes(mode) || !Number.isInteger(port) || port < 0 || port > 65535) {
    console.error('Use static or desktop and a loopback port (0 for automatic allocation).');
    return 2;
  }
  if (mode === 'desktop' && (!['out/main/index.js', 'node_modules/electron/dist/electron.exe'].every(existsSync)
    || ![process.env.ProgramFiles, process.env['ProgramFiles(x86)'], process.env.LOCALAPPDATA]
      .some(base => base && existsSync(resolve(base, 'Google/Chrome/Application/chrome.exe'))))) {
    console.error('Desktop build, Electron or Chrome missing');
    return 2;
  }
  const start = performance.now();
  let run: ReturnType<typeof verificationEnvironment>;
  try { run = verificationEnvironment(); }
  catch { console.error('Cannot allocate an isolated temporary directory'); return 2; }
  let interrupted = false;
  const interrupt = () => { interrupted = true; };
  process.on('SIGINT', interrupt);
  process.on('SIGTERM', interrupt);
  try {
    const launched = await run.verifyEnvironment('launch', port);
    console.log(JSON.stringify({ ...launched, node: process.version, formalService: false, ms: performance.now() - start }));
    if (launched.code !== 0) return launched.code;
    if (interrupted) return 1;
    const result = mode === 'desktop'
      ? await run.verifyEnvironment('doctor', 0, url => verifyDesktopAndPages(run.product, url))
      : await run.verifyEnvironment('doctor');
    console.log(JSON.stringify(result));
    return interrupted ? 1 : result.code;
  } finally {
    await run.verifyEnvironment('cleanup');
    console.log(JSON.stringify(await run.verifyEnvironment('cleanup')));
    process.off('SIGINT', interrupt);
    process.off('SIGTERM', interrupt);
  }
}
process.exitCode = await main();
