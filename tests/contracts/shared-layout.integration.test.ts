import { expect, test } from 'bun:test';
import { chromium } from 'playwright';
type FixtureWindow = { change: (phase: string) => void; choose: (id: number) => void; events: unknown[] };
import { renderToStaticMarkup } from 'react-dom/server';
import { createElement, version } from 'react';
import { fitPanels, PanelFrame, SelectionPanel } from '@flowmate/ui';

test('shared frame keeps a 360px center or switches to one screen', () => {
  expect(version).toBe('19.3.0');
  for (const [width, sidebar, assistant] of [[1440, 240, 380], [1200, 240, 380], [1199, 64, 380],
    [724, 64, 300], [723, 0, 0], [390, 0, 0]]) {
    expect(fitPanels(width)).toEqual({ sidebar, assistant });
  }
  expect(fitPanels(1200, { sidebar: 740, assistant: 850 })).toEqual({ sidebar: 540, assistant: 300 });
  expect(fitPanels(1440, { sidebar: 0, assistant: 0 })).toEqual({ sidebar: 200, assistant: 300 });
});

test('desktop and Web consume the same controlled inputs without a host or credentials', () => {
  for (const surface of ['desktop', 'b', 'c', 'mobile'] as const) {
    const panel = createElement(SelectionPanel, { surface, phase: 'ready', selectedId: 71,
      items: [{ id: 71, label: 'A-001', status: '待补材料' }], onSelect: () => { throw Error('render dispatched'); } });
    const markup = renderToStaticMarkup(createElement(PanelFrame, { navigation: '菜单', assistant: '助手', children: panel }));
    expect(markup).toContain('A-001');
    expect(markup).toContain('待补材料');
    expect(markup).toContain('aria-current="true"');
  }
});

async function renderFixture() {
  const build = await Bun.build({
    entrypoints: ['fixture:panel'], target: 'browser', define: { 'process.env.NODE_ENV': '"development"' },
    plugins: [{ name: 'test-panel', setup(builder) {
      builder.onResolve({ filter: /^fixture:panel$/ }, () => ({ path: 'panel', namespace: 'fixture' }));
      builder.onLoad({ filter: /.*/, namespace: 'fixture' }, () => ({
        loader: 'tsx', resolveDir: process.cwd(), contents: `import { createRoot } from 'react-dom/client';
import { useState, Profiler } from 'react';
import { ConfirmAction, PanelFrame, SelectionPanel } from '@flowmate/ui';
window.events = [];
window.commits = 0;
function Fixture() {
  const [id, select] = useState(71);
  const [phase, change] = useState('ready');
  window.change = change;
  window.choose = select;
  return <PanelFrame navigation={<strong>工作区</strong>} assistant={<input aria-label="助手草稿" />}
    resizePanel={value => window.events.push(value)}>
    <SelectionPanel surface={window.surface} selectedId={id} phase={phase} onSelect={value => {
      window.events.push(value); select(value);
    }} items={[{ id:71,label:'A-001',status:'待补材料' },{ id:72,label:'B-002',status:'待复核' },
      { id:73,label:'C-003',status:'无权操作',disabled:true }]}>
      <input aria-label="草稿" />
      <ConfirmAction label="确认选择" onConfirm={() => window.events.push('confirm-'+id)}>确认当前票据？</ConfirmAction>
      <p>{'INV-'.repeat(80)}</p>
      <div className="fm-table"><table><tbody><tr>{Array.from({length:40},(_,i)=><td key={i}>测试列 {i}</td>)}</tr></tbody></table></div>
    </SelectionPanel>
  </PanelFrame>;
}
const root=createRoot(document.getElementById('root'));
root.render(<Profiler id="layout" onRender={() => window.commits++}><Fixture /></Profiler>);`,
      }));
    } }],
  });
  if (!build.success) throw Error(build.logs.join('\n'));
  return build.outputs[0].text();
}

test('Chrome preserves input, table scrolling and confirmation across layout changes', async () => {
  const script = await renderFixture();
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    page.setDefaultTimeout(3000);
    await page.setContent('<style>html,body,#root{height:100%;margin:0}</style><div id="root"></div>');
    await page.addStyleTag({ path: 'packages/ui/src/theme/panels.css' });
    await page.addScriptTag({ content: "window.surface='b';" + script });
    const input = page.getByLabel('草稿', { exact: true });
    await input.fill('仅供 A-001');
    for (const width of [1200, 1199, 724, 723, 390, 360, 724, 1440]) {
      await page.setViewportSize({ width, height: 800 });
      await page.waitForFunction(() => document.querySelector('.fm-frame')?.getAttribute('data-single') === String(innerWidth < 724));
      expect(await input.evaluate(element => document.activeElement === element)).toBe(true);
      expect(await page.evaluate(() => document.documentElement.scrollWidth === innerWidth)).toBe(true);
      expect(await page.locator('.fm-table').evaluate(box => box.scrollWidth > box.clientWidth)).toBe(true);
    }
    const trigger = page.getByRole('button', { name: '确认选择', exact: true });
    await trigger.click();
    await page.keyboard.press('Escape');
    expect(await trigger.evaluate(element => document.activeElement === element)).toBe(true);
    await page.getByText('B-002').click();
    expect(await input.inputValue()).toBe('');
    await trigger.click();
    await page.getByRole('button', { name: '确认', exact: true }).click();
    await page.getByText('C-003').locator('..').evaluate(button => (button as HTMLButtonElement).click());
    await trigger.click();
    await page.evaluate(() => (window as unknown as FixtureWindow).choose(73));
    await trigger.waitFor({ state: 'detached' });
    expect(await page.locator('dialog[open]').count()).toBe(0);
    await page.evaluate(() => (window as unknown as FixtureWindow).choose(71));
    for (const phase of ['loading', 'empty', 'error', 'forbidden']) {
      await page.evaluate(value => (window as unknown as FixtureWindow).change(value), phase);
      const message = { loading: '正在加载…', empty: '暂无记录', error: '加载失败', forbidden: '没有查看权限' };
      await page.getByText(message[phase as keyof typeof message], { exact: true }).waitFor();
      expect(await trigger.count()).toBe(0);
    }
    expect(await page.evaluate(() => (window as unknown as FixtureWindow).events)).toEqual([72, 'confirm-72']);
    await page.evaluate(() => (window as unknown as FixtureWindow).change('ready'));
    await trigger.waitFor();
    const divider = page.getByRole('separator', { name: '导航宽度' });
    await divider.press('Home');
    const bounds = await divider.boundingBox();
    if (!bounds) throw Error('Missing divider');
    await page.mouse.move(bounds.x + 4, 120);
    await page.mouse.down();
    await page.mouse.move(bounds.x + 84, 120, { steps: 8 });
    await page.mouse.up();
    expect(await page.evaluate(() => (window as unknown as FixtureWindow).events)).toEqual([
      72, 'confirm-72', { sidebar: 200, assistant: 380 }, { sidebar: 280, assistant: 380 },
    ]);
  } finally { await browser.close(); }
}, 30000);
