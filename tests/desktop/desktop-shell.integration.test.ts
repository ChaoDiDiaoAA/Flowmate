import { expect, test } from 'bun:test';
import { buildSync } from 'esbuild';
import { chromium } from 'playwright';

test('desktop shortcuts retain the draft on return and close on a host change', async () => {
  const files = buildSync({
    bundle: true, write: false, outdir: 'out', platform: 'browser', jsx: 'automatic',
    define: { 'process.env.NODE_ENV': '"production"' },
    stdin: { resolveDir: process.cwd(), loader: 'tsx', contents: `
      import { createRoot } from 'react-dom/client';
      import { useState } from 'react';
      import { SettingsWorkbench } from './apps/desktop/renderer/src/settings-workbench.tsx';
      import { LocationPicker, openDesktop } from './apps/desktop/renderer/src/desktop-navigation/location-picker.tsx';
      const root = createRoot(document.querySelector('main'));
      function Shell({position}) {
        const [tab, select] = useState(null);
        const [draft, edit] = useState('');
        return <>
          <LocationPicker {...position} onOpen={(...args) => select(openDesktop(...args,position).active)}/>
          {tab ? <SettingsWorkbench tab={tab} heading="设置" onSelect={select} onBack={() => select(null)}>
            <output>{tab}</output>
          </SettingsWorkbench> : <textarea aria-label="草稿" value={draft} onChange={e => edit(e.target.value)}/>}
        </>;
      }
      window.host = (connected,revision) => root.render(<Shell position={{mode:'service',connected,revision}}/>);
      window.host(true,1);
    ` },
  }).outputFiles;
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    const page = await browser.newPage();
    page.setDefaultTimeout(4000);
    await page.setContent('<main></main>');
    for (const file of files) {
      if (file.path.endsWith('.css')) await page.addStyleTag({ content: file.text });
      else await page.addScriptTag({ content: file.text });
    }
    const draft = page.getByLabel('草稿');
    const dialog = page.getByRole('dialog');
    await draft.fill('未发送的草稿');
    await page.keyboard.press('Control+k');
    await dialog.getByRole('button', { name: '运行与后台' }).click();
    await page.getByRole('tab', { name: '运行与后台', selected: true }).press('End');
    await page.getByRole('tab', { name: '诊断', selected: true }).waitFor();
    expect(await page.locator('output').textContent()).toBe('Diagnostics');
    expect(await page.locator('body').ariaSnapshot()).not.toMatch(/登录|注册|退出业务账号|切换账号/);
    await page.getByRole('button', { name: '返回上一页' }).click();
    expect(await draft.inputValue()).toBe('未发送的草稿');
    await page.keyboard.press('Control+k');
    await dialog.waitFor();
    await page.evaluate(() => Reflect.get(window, 'host')(false, 2));
    await dialog.waitFor({ state: 'hidden' });
    await page.keyboard.press('Control+k');
    expect(await dialog.getByRole('button', { name: '工作区', exact: true }).isDisabled()).toBe(true);
    expect(await dialog.getByRole('button', { name: '诊断' }).isEnabled()).toBe(true);
    await page.evaluate(() => Reflect.get(window, 'host')(true, 3));
    await dialog.waitFor({ state: 'hidden' });
    expect(await draft.inputValue()).toBe('未发送的草稿');
  } finally { await browser.close(); }
}, 30000);
