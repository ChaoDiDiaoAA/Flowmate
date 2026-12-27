import { expect, test } from 'bun:test';
import { buildSync } from 'esbuild';
import { chromium } from 'playwright';

test('pane widths, independent scroll, focus and selected invoice survive workspace breakpoints', async () => {
  const assets = buildSync({
    bundle: true, outdir: 'out', write: false, platform: 'browser', jsx: 'automatic',
    define: { 'process.env.NODE_ENV': '"production"' },
    stdin: { resolveDir: process.cwd(), loader: 'tsx', contents: `
      import { createRoot } from 'react-dom/client';
      import { useState } from 'react';
      import { PanelFrame, SelectionPanel } from '@flowmate/ui';
      import { EntryMenu } from './apps/web/src/navigation/entry-icon.tsx';
      import { menus } from './apps/web/src/navigation/entries.ts';
      const entries = menus.mobile.map(item => item.key === 'library'
        ? {...item,label:'文档'.repeat(36)} : item);
      const list = Array.from({length:100},(_,i)=><p key={i}>记录 {i}</p>);
      window.calls = [];
      function Fixture() {
        const [selected,select] = useState(71);
        const [view,open] = useState('todos');
        return <PanelFrame navigation={<><EntryMenu items={entries} selected={view}
          onNavigate={key=>{window.calls.push(key);open(key)}}/>{list}</>}
          assistant={<><input aria-label="助手草稿"/>{list}</>}>
          <h1>{view}</h1>
          <SelectionPanel phase="ready" surface="c" selectedId={selected}
            items={[71,72].map(id=>({id,label:'票据 '+id,status:'待核对'}))}
            onSelect={id=>{window.calls.push(id);select(id)}}>
            <input aria-label="办理草稿"/>
            <div className="fm-table"><table><tbody><tr><td>{'A'.repeat(320)}</td></tr></tbody></table></div>
          </SelectionPanel>
          {list}
        </PanelFrame>
      }
      createRoot(document.querySelector('#root')).render(<Fixture/>);
    ` },
  }).outputFiles;
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 930 }, hasTouch: true });
    page.setDefaultTimeout(3500);
    await page.setContent('<style>html,body,#root{height:100%;margin:0}</style><div id="root"></div>');
    await page.addStyleTag({ path: 'packages/ui/src/theme/panels.css' });
    await page.addStyleTag({ content: assets.find(file => file.path.endsWith('.css'))!.text });
    await page.addScriptTag({ content: assets.find(file => file.path.endsWith('.js'))!.text });
    const resize = async (width: number, expected: number[]) => {
      await page.setViewportSize({ width, height: 930 });
      await page.waitForFunction(widths => ['nav', 'main', 'aside'].every((tag, i) =>
        document.querySelector<HTMLElement>(tag)?.offsetWidth === widths[i]), expected);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    };
    await resize(1440, [228,820,368]);
    await page.getByLabel('助手草稿').fill('未发送');
    await page.getByRole('button', { name: /票据 72/ }).click();
    await page.getByRole('button', { name: /票据 72/ }).click();
    await page.getByLabel('办理草稿').fill('保留');
    const positions = () => page.evaluate(() => ['nav','main','aside'].map(tag => document.querySelector(tag)?.scrollTop));
    await page.evaluate(() => ['nav','main','aside'].forEach((tag,i) => document.querySelector(tag)!.scrollTop = 60 * (i+1)));
    expect(await positions()).toEqual([60,120,180]);
    await resize(1200, [228,580,368]);
    await resize(1199, [64,755,380]);
    await resize(724, [64,360,300]);
    await resize(723, [0,723,0]);
    await resize(320, [0,320,0]);
    expect(await page.locator('.fm-table').evaluate(el => el.scrollWidth > el.clientWidth)).toBe(true);
    const button = (name: string) => page.getByRole('button', { name, exact: true });
    const menu = page.getByRole('dialog', { name: '全部功能' });
    const trigger = button('全部功能');
    async function restored() {
      await menu.waitFor({ state: 'hidden' });
      await page.waitForFunction(() => document.activeElement?.textContent === '全部功能');
    }
    await trigger.tap();
    await menu.waitFor();
    expect(await menu.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
    await page.keyboard.press('Tab');
    expect(await menu.evaluate(el => el.contains(document.activeElement))).toBe(true);
    await page.keyboard.press('Escape');
    await restored();
    await trigger.click();
    await page.mouse.click(3, 3);
    await restored();
    await button('助手').click();
    expect(await page.getByLabel('助手草稿').inputValue()).toBe('未发送');
    await trigger.click();
    await button('我的事项').click();
    await restored();
    await page.getByRole('heading', { name: 'matters' }).waitFor();
    await trigger.click();
    expect(await button('我的事项').getAttribute('aria-current')).toBe('page');
    await button('我的事项').click();
    await restored();
    await resize(1440, [228,820,368]);
    expect(await positions()).toEqual([60,120,180]);
    expect(await page.getByLabel('办理草稿').inputValue()).toBe('保留');
    expect(await page.getByRole('button',{name:/票据 72/}).getAttribute('aria-current')).toBe('true');
    await button('我的事项').focus();
    await resize(320, [0,320,0]);
    await restored();
    await trigger.click();
    await resize(1440, [228,820,368]);
    expect(await page.evaluate(() => document.activeElement?.getAttribute('aria-current'))).toBe('page');
    expect(await page.evaluate(() => Reflect.get(window,'calls'))).toEqual([72,'matters']);
  } finally { await browser.close(); }
}, 30000);
