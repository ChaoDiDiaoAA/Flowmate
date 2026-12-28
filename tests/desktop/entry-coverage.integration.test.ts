import { expect, test } from 'bun:test';
import { buildSync } from 'esbuild';
import { chromium } from 'playwright';
import { openDesktop } from '../../apps/desktop/renderer/src/desktop-navigation/location-picker.tsx';

test('disconnect invalidates an open team receipt and the old shortcut', async () => {
  const output = buildSync({
    bundle: true, write: false, outdir: 'out', jsx: 'automatic', platform: 'browser',
    define: { 'process.env.NODE_ENV': '"production"' },
    stdin: { resolveDir: process.cwd(), loader: 'tsx', contents: `
      import {createRoot} from 'react-dom/client';
      import {ApprovalEntry} from './apps/desktop/renderer/src/desktop-navigation/approval-entry';
      const root = createRoot(document.querySelector('main'));
      window.calls = [];
      window.approvalQuery = async request => {
        if (!request) return {status: 200, scope: 'test'};
        window.calls.push(request.path);
        return {status: 200, body: {items: [{
          claimId: 'team', provider: 'feishu', purpose: '隔离团队单', state: 'PENDING', amountMinor: 500,
          revision: 1, stateSeq: 1, instanceId: 'test-instance', workId: '41', invoiceId: '71'
        }], next: null}};
      };
      function show(connected) {
        root.render(<ApprovalEntry mode="service" connected={connected} revision={3} onOpen={()=>{}}/>);
      }
      window.addEventListener('offline', () => show(false));
      show(true);` },
  });
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    const page = await browser.newPage();
    page.setDefaultTimeout(4000);
    await page.setContent('<main></main>');
    await page.addScriptTag({ content: output.outputFiles.find(file => file.path.endsWith('.js'))!.text });
    const shortcut = page.getByRole('button', { name: 'OA 审批', exact: true });
    await page.getByRole('button', { name: '快捷指令' }).click();
    await shortcut.click();
    await page.getByText('隔离团队单').waitFor();
    const requests = () => page.evaluate(() => Reflect.get(window, 'calls') as string[]);
    const before = await requests();
    expect(before.length).toBeGreaterThan(0);
    await page.evaluate(() => window.dispatchEvent(new Event('offline')));
    await page.getByText('隔离团队单').waitFor({ state: 'detached' });
    await page.keyboard.press('Control+k');
    await shortcut.waitFor();
    expect(await shortcut.isDisabled()).toBe(true);
    expect(await page.getByText('隔离团队单').count()).toBe(0);
    expect(await requests()).toEqual(before);
    expect(openDesktop('workspace-detail', 'service', 3,
      { mode: 'service', revision: 3, connected: false }).active).toBeNull();
  } finally { await browser.close(); }
}, 30000);
