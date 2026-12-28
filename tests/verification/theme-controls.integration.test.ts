import { expect, test } from 'bun:test';
import { buildSync } from 'esbuild';
import { chromium } from 'playwright';

test('primary and secondary actions preserve theme, accessible states and single confirmation', async () => {
  const fixture = buildSync({
    bundle: true, write: false, outdir: 'out', platform: 'browser', jsx: 'automatic',
    define: { 'process.env.NODE_ENV': '"production"' },
    stdin: { resolveDir: process.cwd(), loader: 'tsx', contents: `
      import { createRoot } from 'react-dom/client';
      import { ConfirmAction } from '@flowmate/ui';
      const root = createRoot(document.querySelector('main'));
      window.count = 0;
      window.show = (surface, theme) => root.render(
        <div className="fm-frame" style={{display:'block'}} data-theme={theme}>
          {['primary','secondary'].map(variant =>
            <section key={variant}>
              {['default','selected','disabled','loading'].map(state =>
                <ConfirmAction key={state} variant={variant} surface={surface}
                  label={variant==='primary'?'核对申请':'返回修改'} loadingLabel="正在核对…"
                  selected={state==='selected'} disabled={state==='disabled'}
                  disabledReason="缺少财务权限" loading={state==='loading'}
                  onConfirm={()=>{ window.count++; return new Promise((resolve,reject)=>{
                    window.finish=resolve; window.fail=reject;
                  }); }}>
                  确认核对这笔申请？
                </ConfirmAction>)}
            </section>)}
        </div>);
    ` },
  }).outputFiles;
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    const page = await browser.newPage({ hasTouch: true, reducedMotion: 'reduce' });
    page.setDefaultTimeout(3000);
    await page.setContent('<style>button:disabled {opacity:.48}</style><main></main>');
    await page.addStyleTag({ path: 'packages/ui/src/theme/panels.css' });
    for (const file of fixture) {
      if (file.path.endsWith('.css')) await page.addStyleTag({ content: file.text });
      else await page.addScriptTag({ content: file.text });
    }
    for (const surface of ['desktop', 'b', 'c', 'mobile']) {
      await page.setViewportSize({ width: surface === 'mobile' ? 390 : 1440, height: 900 });
      for (const theme of ['light','dark']) {
        await page.evaluate(([surface, theme]) => Reflect.get(window, 'show')(surface, theme), [surface, theme]);
        await page.locator('[data-theme="' + theme + '"] button[data-action-surface="' + surface + '"]').first().waitFor();
        const dark = theme === 'dark';
        const desktop = surface === 'desktop';
        const accent = desktop ? ['rgb(2, 132, 199)', 'rgb(76, 141, 255)'] : ['rgb(0, 102, 204)', 'rgb(74, 163, 255)'];
        for (const variant of ['primary','secondary']) {
          await page.mouse.move(0, 0);
          const buttons = page.locator('section > button[data-variant="' + variant + '"]');
          const normal = buttons.first();
          const styles = await buttons.evaluateAll(nodes => nodes.map(node => {
            const css = getComputedStyle(node);
            return { fill: css.backgroundColor, text: css.color, weight: css.fontWeight, radius: css.borderRadius,
              height: css.height, width: css.width, border: css.borderColor, opacity: css.opacity };
          }));
          expect(styles).toHaveLength(4);
          for (const style of styles) expect(style).toMatchObject({ height: '44px', width: '168px', radius: '11px', weight: '500' });
          const fill = variant === 'primary' ? ['rgb(0, 102, 204)', 'rgb(34, 109, 208)'] : ['rgb(255, 255, 255)', 'rgb(24, 28, 36)'];
          expect(styles[0].fill).toBe(fill[Number(dark)]);
          expect(styles[1].border).toBe(accent[Number(dark)]);
          expect(styles[1].fill).not.toBe(styles[0].fill);
          expect(styles[2].opacity).toBe('0.64');
          expect(await buttons.nth(2).isDisabled()).toBe(true);
          expect(await buttons.nth(2).getAttribute('aria-description')).toBe('缺少财务权限');
          expect(await buttons.nth(3).getAttribute('aria-busy')).toBe('true');
          expect(await buttons.nth(3).isDisabled()).toBe(true);
          expect(styles[3].fill).toBe(styles[0].fill);
          expect(styles[3].text).toBe(styles[0].text);
          expect(styles[3].opacity).toBe('1');
          await normal.hover();
          expect(await normal.evaluate(node => getComputedStyle(node).borderWidth)).toBe('2px');
        }
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      }
    }
    const trigger = page.locator('section > button').first();
    await page.keyboard.press('Tab');
    expect(await trigger.evaluate(node => node.matches(':focus-visible') && getComputedStyle(node).outlineWidth === '2px')).toBe(true);
    await page.keyboard.press('Space');
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => document.activeElement?.textContent === '核对申请');
    await trigger.tap();
    await page.getByRole('button', { name: '确认', exact: true }).click();
    const box = await trigger.boundingBox();
    if (!box) throw Error('Missing action');
    await page.mouse.dblclick(box.x + 10, box.y + 10);
    await page.keyboard.press('Space');
    await page.touchscreen.tap(box.x + 10, box.y + 10);
    expect(await page.locator('dialog[open]').count()).toBe(0);
    expect(await page.evaluate(() => Reflect.get(window, 'count'))).toBe(1);
    await page.evaluate(() => Reflect.get(window, 'fail')());
    await page.getByRole('alert').waitFor();
    expect(await page.getByRole('alert').evaluate(node => getComputedStyle(node).color)).toBe('rgb(247, 206, 116)');
    await trigger.click();
    await page.getByRole('button', { name: '确认', exact: true }).press('Enter');
    await page.evaluate(() => Reflect.get(window, 'finish')());
    await page.waitForFunction(() => !document.querySelector('section > button')?.matches(':disabled'));
    expect(await page.evaluate(() => Reflect.get(window, 'count'))).toBe(2);
  } finally { await browser.close(); }
}, 30000);
