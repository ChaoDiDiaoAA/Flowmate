import { _electron as electron } from 'playwright';
import { expect, test as it } from '@playwright/test';
import { join, resolve } from 'node:path';
import { writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { execFileSync } from 'node:child_process';
import type { ResourceCatalog } from '@flowmate/contracts';
import { cleanupResources, closeDesktopFixture, installReadGate, createHttpProvider, mkdtemp, Database } from '../support/resources.ts';

it.afterEach(cleanupResources);
const repository = resolve(import.meta.dirname, '../..');
it('displays Core readiness independently of enablement and adapts both Skills entry points', async () => {
  it.setTimeout(90_000);
  const userData = await mkdtemp(join(tmpdir(), 'flowmate-skills-display-'));
  const fixtureRoot = await mkdtemp(join(tmpdir(), 'flowmate-skills-catalog-'));
  const catalogs: Record<'full' | 'partial' | 'zero' | 'invalid' | 'updated', ResourceCatalog> = JSON.parse(execFileSync('bun',
    ['--no-env-file', join(repository, 'tests/support/skill-ui-catalog.ts'), fixtureRoot], { encoding: 'utf8' }));
  const env: Record<string, string> = {};
  for (const key of ['PATH', 'Path', 'SystemRoot', 'SYSTEMROOT', 'COMSPEC', 'PATHEXT', 'TEMP', 'TMP', 'WINDIR', 'USERPROFILE', 'HOME', 'LOCALAPPDATA', 'APPDATA'])
    if (process.env[key]) env[key] = process.env[key]!;
  const app = await electron.launch({ executablePath: join(repository, 'node_modules/electron/dist/electron.exe'),
    args: [join(repository, 'out/main/index.js')], env: { ...env, FLOWMATE_TEST_MODE: '1', FLOWMATE_TEST_USER_DATA_ROOT: userData }, timeout: 30_000 });
  let failure: Error | undefined;
  try {
    const page = await app.firstWindow(); await page.getByTestId('workspace-sidebar').getByRole('button', { name: '发票', exact: true }).click(); await page.getByRole('heading', { name: '发票', exact: true }).waitFor({ timeout: 20_000 });
    // DOM queries can succeed while Electron is minimized; capture also needs its native window ready to paint.
    const captureVisibleWindow = async (file: string) => {
      const nativeWindow = await app.browserWindow(page);
      try {
        await nativeWindow.evaluate(window => {
          if (window.isMinimized()) window.restore();
          window.show(); window.focus(); window.webContents.focus();
        });
        await expect.poll(() => nativeWindow.evaluate(window => ({ visible: window.isVisible(), minimized: window.isMinimized(),
          focused: window.isFocused(), webContentsFocused: window.webContents.isFocused() }))).toEqual({
          visible: true, minimized: false, focused: true, webContentsFocused: true });
      } finally { await nativeWindow.dispose(); }
      await page.screenshot({ path: it.info().outputPath(file) });
    };
    await page.getByRole('button', { name: '技能', exact: true }).click();
    await page.getByRole('switch', { name: '启用发票整理', exact: true }).click();
    await expect(page.getByRole('status').filter({ hasText: '已保存' })).toBeVisible();
    await expect(page.locator('.skill-row').filter({ has: page.getByRole('button', { name: '发票整理', exact: true }) }).locator('.skill-row-copy p')).toContainText('整理字段');
    await installReadGate(app, userData);
    let held = 0;
    async function display(catalog: ResourceCatalog) {
      await app.evaluate(() => Reflect.get(globalThis, 'contextReadGate').hold(1, 'list_resources'));
      await page.getByRole('button', { name: '刷新资源', exact: true }).click();
      await expect.poll(() => app.evaluate(() => Reflect.get(globalThis, 'contextReadGate').held.length)).toBe(held + 1);
      await app.evaluate((_electron, input) => {
        const gate = Reflect.get(globalThis, 'contextReadGate'), packet = JSON.parse(gate.held[input.index].toString());
        packet.value.data = { ...input.catalog, settingsRevision: packet.value.data.settingsRevision };
        gate.held[input.index] = Buffer.from(JSON.stringify(packet) + '\n'); gate.release(input.index);
      }, { catalog, index: held++ });
      await expect(page.getByRole('button', { name: '刷新资源', exact: true })).toBeEnabled();
    }
    const row = (id: string, version = 'v1') => page.locator(`.skill-row[data-skill="${id}"][data-resource-version="${version}"]`);
    await display(catalogs.zero);
    await expect(row('invoice').getByText('缺少依赖', { exact: true })).toBeVisible();
    await expect(row('invoice').locator('.skill-capability-mark')).toHaveClass(/partial/);
    await expect(row('invoice').getByRole('switch')).toBeEnabled();
    await expect(row('invoice-source-audit').getByRole('switch')).toBeDisabled();
    await display(catalogs.partial);
    await expect(row('invoice').getByText('缺少依赖', { exact: true })).toBeVisible();
    await expect(row('invoice').locator('.skill-capability-mark')).toHaveClass(/partial/);
    await expect(row('invoice').getByText('read_invoice_evidence')).toHaveCount(0);
    await row('invoice').getByRole('button', { name: '查看缺项', exact: true }).click();
    await expect(page.getByRole('region', { name: '资源内容' })).toContainText('所需工具不可用');
    await captureVisibleWindow('skills-partial.png');
    await page.getByRole('button', { name: '缺少依赖', exact: true }).click();
    await expect(row('invoice')).toBeVisible();
    expect(await page.locator('.skill-capability-count').allTextContents()).not.toContain('可用');
    await page.getByRole('button', { name: '已禁用', exact: true }).click(); await expect(row('invoice')).toHaveCount(0);
    await page.getByRole('button', { name: '已启用且可用', exact: true }).click(); await expect(page.getByRole('switch')).toHaveCount(0);
    await page.getByRole('button', { name: '全部', exact: true }).click();
    await expect(row('ui-no-requirements').getByText('已禁用', { exact: true })).toBeVisible();
    await expect(row('ui-no-requirements').getByRole('switch')).toBeEnabled();
    const mismatchedName = 'ui-skill-with-a-long-mismatched-name-preserved-for-accessibility';
    await expect(page.getByRole('button', { name: mismatchedName, exact: true })).toBeVisible();
    await expect(page.getByRole('switch', { name: `启用${mismatchedName}`, exact: true })).toBeDisabled();
    await display(catalogs.updated);
    await expect(row('invoice', 'v2').locator('.skill-row-copy p')).toHaveText('同一名称的新介绍不应套用旧译文。');
    await expect(row('invoice', 'v2').locator('.skill-row-copy p')).toHaveAttribute('title', '同一名称的新介绍不应套用旧译文。');
    await display(catalogs.invalid);
    await expect(row('invoice-source-audit').getByText('4/4 capabilities', { exact: true })).toHaveCount(0);
    await expect(row('invoice-source-audit').getByText('不可用', { exact: true })).toBeVisible();
    await expect(row('invoice-source-audit').getByRole('switch')).toBeDisabled();
    await display(catalogs.partial);
    await row('invoice').getByRole('switch').click();
    await expect(page.getByRole('status').filter({ hasText: '已保存' })).toBeVisible();
    expect(await page.evaluate(() => window.flowmate.listResources())).toMatchObject({ ok: true, data: { selection: { enabledSkills: [] } } });
    await app.evaluate(() => Reflect.get(globalThis, 'contextReadGate').restore());
    // Recovery clears both the Prompt and Skill selection in one real save.
    await page.getByRole('button', { name: '设置', exact: true }).click(); await page.getByRole('tab', { name: '模型', exact: true }).click();
    await page.locator('summary').filter({ hasText: /^业务指令$/ }).click(); await page.getByRole('button', { name: '选用 invoice v1', exact: true }).click();
    await page.getByRole('button', { name: '技能', exact: true }).click(); await page.getByRole('switch', { name: '启用发票整理', exact: true }).click();
    await expect(page.getByRole('status').filter({ hasText: '已保存' })).toBeVisible();
    await page.locator('summary').filter({ hasText: /^恢复资源设置$/ }).focus(); await page.keyboard.press('Enter');
    await page.getByRole('button', { name: '清除资源选择', exact: true }).click();
    await expect(page.getByRole('status').filter({ hasText: '已保存' })).toBeVisible();
    expect(await page.evaluate(() => window.flowmate.listResources())).toMatchObject({ ok: true, data: { selection: { prompt: null, enabledSkills: [] } } });
    if (await page.getByRole('button', { name: '收起助手', exact: true }).isVisible()) await page.getByRole('button', { name: '收起助手', exact: true }).click();
    await installReadGate(app, userData); held = 0;
    for (const theme of ['light', 'dark']) {
      await page.setViewportSize({ width: 1600, height: 1000 });
      await page.getByRole('button', { name: '设置', exact: true }).click(); await page.getByRole('tab', { name: '常规', exact: true }).click();
      await page.getByLabel('主题').selectOption(theme); await page.getByRole('button', { name: '保存外观', exact: true }).click();
      await page.getByRole('button', { name: '技能', exact: true }).click();
      await expect(page.locator('.desktop-shell')).toHaveClass(new RegExp(`theme-${theme}`));
      const name = row('invoice').getByRole('button', { name: '发票整理', exact: true });
      await name.focus(); await page.keyboard.press('Enter'); await expect(page.getByRole('region', { name: '资源内容' })).toBeVisible();
      await expect(page.getByRole('button', { name: '刷新资源', exact: true })).toBeEnabled();
      await page.getByRole('button', { name: '刷新资源', exact: true }).focus(); await expect(page.getByRole('button', { name: '刷新资源', exact: true })).toBeFocused();
      const copy = await row('invoice').locator('.skill-row-copy').boundingBox(), readiness = await row('invoice').locator('.skill-readiness').boundingBox();
      expect(readiness!.y).toBeLessThan(copy!.y + copy!.height);
      await captureVisibleWindow(`skills-${theme}.png`);
      await page.setViewportSize({ width: 850, height: 900 });
      const narrowCopy = await row('invoice').locator('.skill-row-copy').boundingBox(), narrowCount = await row('invoice').locator('.skill-readiness').boundingBox();
      expect(narrowCount!.y).toBeGreaterThanOrEqual(narrowCopy!.y + narrowCopy!.height);
      expect(await page.locator('main').evaluate(node => node.scrollWidth <= node.clientWidth)).toBe(true);
      await captureVisibleWindow(`skills-narrow-${theme}.png`);
      await page.getByRole('button', { name: '设置', exact: true }).click(); await page.getByRole('tab', { name: '技能', exact: true }).click();
      await expect(page.locator('.embedded-resources .skill-controls')).toBeVisible(); await expect(row('invoice').getByRole('switch')).toBeEnabled();
      await page.setViewportSize({ width: 1600, height: 1000 });
      await page.locator('.embedded-resources').evaluate(node => { (node as HTMLElement).style.maxWidth = '650px'; });
      const embeddedCopy = await row('invoice').locator('.skill-row-copy').boundingBox(), embeddedCount = await row('invoice').locator('.skill-readiness').boundingBox();
      expect(embeddedCount!.y).toBeGreaterThanOrEqual(embeddedCopy!.y + embeddedCopy!.height);
      expect(await row('invoice').locator('.skill-row-copy p').evaluate(node => getComputedStyle(node).whiteSpace)).toBe('nowrap');
      await captureVisibleWindow(`settings-skills-${theme}.png`);
      await display(catalogs.zero);
      await expect(row('invoice').getByRole('button', { name: '查看缺项', exact: true })).toHaveCount(1);
      expect(await row('invoice').evaluate(node => node.scrollWidth <= node.clientWidth)).toBe(true);
      await captureVisibleWindow(`settings-skills-missing-${theme}.png`);
      await display(catalogs.full);
      await page.getByRole('button', { name: '技能', exact: true }).click();
    }
  } catch (error) { failure = error instanceof Error ? error : new Error(String(error)); throw failure; }
  finally { await closeDesktopFixture(app, userData, failure); }
  const db = new Database(join(userData, 'data/app.sqlite'), { readonly: true });
  try { for (const table of ['runs', 'tool_calls', 'session_inputs']) expect(db.query(`SELECT COUNT(*) AS count FROM ${table}`).get()).toEqual({ count: 0 }); }
  finally { db.close(); }
});
it('manages fixed Prompt and Skill versions through real IPC without model or tool execution', async () => {
  it.setTimeout(60_000);
  const userData = await mkdtemp(join(tmpdir(), 'flowmate-p11-resources-ui-'));
  const env: Record<string, string> = {};
  for (const key of ['PATH', 'Path', 'SystemRoot', 'SYSTEMROOT', 'COMSPEC', 'PATHEXT', 'TEMP', 'TMP', 'WINDIR', 'USERPROFILE', 'HOME', 'LOCALAPPDATA', 'APPDATA'])
    if (process.env[key]) env[key] = process.env[key]!;
  const app = await electron.launch({ executablePath: join(repository, 'node_modules/electron/dist/electron.exe'),
    args: [join(repository, 'out/main/index.js')], env: { ...env, FLOWMATE_TEST_MODE: '1', FLOWMATE_TEST_USER_DATA_ROOT: userData }, timeout: 30_000 });
  let failure: Error | undefined;
  try {
    const page = await app.firstWindow(); await page.getByTestId('workspace-sidebar').getByRole('button', { name: '发票', exact: true }).click(); await page.getByRole('heading', { name: '发票', exact: true }).waitFor({ timeout: 20000 });
    const original = await page.evaluate(() => window.flowmate.readWorkspace());
    await expect(page.getByRole('button', { name: '提示词', exact: true })).toHaveCount(1, { timeout: 3000 });
    await page.getByRole('button', { name: '设置', exact: true }).click(); await page.getByRole('tab', { name: '模型', exact: true }).click(); await page.locator('summary').filter({ hasText: /^业务指令$/ }).click();
    await page.getByRole('button', { name: '查看 invoice v1', exact: true }).click();
    await expect(page.getByTestId('resource-file')).toContainText('缺失');
    await page.getByRole('button', { name: '选用 invoice v1', exact: true }).click();
    await expect(page.getByRole('status').filter({ hasText: '已保存' })).toBeVisible();
    expect(await page.evaluate(() => window.flowmate.listResources())).toMatchObject({ ok: true, data: { selection: { prompt: { id: 'invoice', version: 'v1' } } } });
    await page.getByRole('button', { name: '技能', exact: true }).click();
    await expect(page.getByRole('heading', { name: '技能', exact: true })).toBeVisible();
    await expect(page.getByRole('switch')).toHaveCount(17);
    const introductions = await page.locator('.skill-row-copy p').allTextContents();
    expect(introductions).toHaveLength(17);
    expect(introductions.every(text => text.length > 0 && /[\u3400-\u9fff]/.test(text))).toBe(true);
    for (const description of await page.locator('.skill-row-copy p').all())
      await expect(description).toHaveAttribute('title', await description.textContent() ?? '');
    await page.getByLabel('搜索技能').fill('用户显式要求保存');
    await expect(page.getByRole('switch', { name: '启用保存候选结果', exact: true })).toBeVisible();
    await expect(page.getByRole('switch')).toHaveCount(1);
    await page.getByLabel('搜索技能').fill('无法辨认');
    await expect(page.getByRole('button', { name: '发票整理', exact: true })).toBeVisible();
    await page.getByLabel('搜索技能').fill('');
    await expect(page.locator('.skill-controls').getByRole('button', { name: '刷新资源', exact: true })).toBeVisible();
    await expect(page.locator('.skill-row').filter({ has: page.getByRole('button', { name: '发票整理', exact: true }) }).getByText('已禁用', { exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: '清除资源选择', exact: true })).toBeHidden();
    await page.locator('summary').filter({ hasText: /^恢复资源设置$/ }).click();
    await expect(page.getByRole('button', { name: '清除资源选择', exact: true })).toBeVisible();
    await page.locator('summary').filter({ hasText: /^恢复资源设置$/ }).click();
    const library = await page.evaluate(() => window.flowmate.listResources());
    expect(library).toMatchObject({ ok: true, data: { selection: { enabledSkills: [] } } });
    if (!library.ok) throw new Error(library.error.code);
    expect(library.data.items.filter(item => item.ref.kind === 'skill')).toHaveLength(17);
    await page.getByLabel('搜索技能').fill('invoice-source-audit');
    await expect(page.getByRole('switch')).toHaveCount(1);
    await page.getByRole('switch', { name: '启用发票来源核对', exact: true }).click();
    await expect(page.getByRole('status').filter({ hasText: '已保存' })).toBeVisible();
    await page.getByRole('button', { name: '发票来源核对', exact: true }).click();
    await expect(page.getByRole('region', { name: '资源内容' })).toContainText('核验当前冻结材料');
    await expect(page.getByTestId('resource-file')).toContainText('check_invoice_sources');
    await page.getByRole('combobox', { name: '查看资源文件', exact: true }).selectOption('references/guide.md');
    await expect(page.getByTestId('resource-file')).toContainText('来源');
    const savedSelection = await page.evaluate(() => window.flowmate.listResources());
    await page.getByRole('button', { name: '设置', exact: true }).click(); await page.getByRole('tab', { name: '技能', exact: true }).click();
    await expect(page.locator('.embedded-resources .skill-row')).toHaveCount(17);
    const embeddedIntroductions = await page.locator('.embedded-resources .skill-row-copy p').allTextContents();
    expect(embeddedIntroductions).toEqual(introductions);
    expect(await page.evaluate(() => window.flowmate.listResources())).toEqual(savedSelection);
    await page.getByRole('button', { name: '技能', exact: true }).click();
    await page.getByLabel('搜索技能').fill('invoice-source-audit');
    await page.getByRole('switch', { name: '禁用发票来源核对', exact: true }).click();
    await expect(page.getByRole('status').filter({ hasText: '已保存' })).toBeVisible();
    await page.getByLabel('搜索技能').fill('invoice');
    await page.getByRole('button', { name: '已禁用', exact: true }).click();
    await expect(page.getByRole('switch', { name: '启用发票整理', exact: true })).toBeVisible();
    await page.getByRole('button', { name: '缺少依赖', exact: true }).click();
    await expect(page.getByText('找不到符合条件的资源。', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: '全部', exact: true }).click();
    await page.getByRole('switch', { name: '启用发票整理', exact: true }).click();
    await expect(page.getByRole('status').filter({ hasText: '已保存' })).toBeVisible();
    await page.getByRole('button', { name: '已启用且可用', exact: true }).click();
    await page.getByRole('button', { name: '发票整理', exact: true }).click();
    await expect(page.getByTestId('resource-file')).toContainText('发票');
    await page.getByRole('switch', { name: '禁用发票整理', exact: true }).click();
    await expect(page.getByRole('status').filter({ hasText: '已保存' })).toBeVisible();
    await page.getByRole('button', { name: '刷新资源', exact: true }).click();
    expect(await page.evaluate(() => window.flowmate.listResources())).toMatchObject({ ok: true, data: { selection: { enabledSkills: [] } } });
    await page.getByRole('button', { name: '全部', exact: true }).click();
    await installReadGate(app, userData);
    await app.evaluate(() => Reflect.get(globalThis, 'contextReadGate').hold(1, 'read_resource_file'));
    await page.getByRole('button', { name: '设置', exact: true }).click(); await page.getByRole('tab', { name: '模型', exact: true }).click(); await page.locator('summary').filter({ hasText: /^业务指令$/ }).click(); await page.getByRole('button', { name: '查看 invoice v1', exact: true }).click();
    await expect.poll(() => app.evaluate(() => Reflect.get(globalThis, 'contextReadGate').held.length)).toBe(1);
    await page.getByRole('button', { name: '技能', exact: true }).click(); await page.getByRole('button', { name: '发票整理', exact: true }).click();
    await app.evaluate(() => Reflect.get(globalThis, 'contextReadGate').release(0));
    await expect(page.getByTestId('resource-file')).toHaveCount(0); await expect(page.getByText('启用此技能后可查看文件。', { exact: true })).toBeVisible();
    await app.evaluate(() => { const gate = Reflect.get(globalThis, 'contextReadGate'); gate.hold(0, 'update_resource_selection'); gate.fail(); });
    await page.getByRole('switch', { name: '启用发票整理', exact: true }).click();
    await expect(page.getByText('请先刷新并确认原选择，再重试。', { exact: true })).toBeVisible();
    await expect(page.getByRole('switch', { name: '启用发票整理', exact: true })).toBeDisabled();
    expect(await page.evaluate(() => window.flowmate.listResources())).toMatchObject({ ok: true, data: { selection: { enabledSkills: [{ id: 'invoice', version: 'v1' }] } } });
    await page.getByRole('button', { name: '刷新资源', exact: true }).click();
    await expect(page.getByRole('switch', { name: '禁用发票整理', exact: true })).toBeEnabled();
    expect(await app.evaluate(() => Reflect.get(globalThis, 'contextReadGate').commands.filter((command: { type: string }) => command.type === 'update_resource_selection').length)).toBe(1);
    await app.evaluate(() => Reflect.get(globalThis, 'contextReadGate').restore());
    expect(await page.evaluate(() => window.flowmate.readWorkspace())).toEqual(original);
  } catch (error) { failure = error instanceof Error ? error : new Error(String(error)); throw failure; }
  finally { await closeDesktopFixture(app, userData, failure); }
  const db = new Database(join(userData, 'data/app.sqlite'), { readonly: true });
  try { for (const table of ['runs', 'tool_calls', 'session_inputs']) expect(db.query(`SELECT COUNT(*) AS count FROM ${table}`).get()).toEqual({ count: 0 }); }
  finally { db.close(); }
});

it('atomically clears multiple unavailable selected resources through visible controls without a Run or model request', async () => {
  it.setTimeout(60_000);
  const userData = await mkdtemp(join(tmpdir(), 'flowmate-p11-resource-recovery-'));
  const env: Record<string, string> = {};
  for (const key of ['PATH', 'Path', 'SystemRoot', 'SYSTEMROOT', 'COMSPEC', 'PATHEXT', 'TEMP', 'TMP', 'WINDIR', 'USERPROFILE', 'HOME', 'LOCALAPPDATA', 'APPDATA'])
    if (process.env[key]) env[key] = process.env[key]!;
  const launch = () => electron.launch({ executablePath: join(repository, 'node_modules/electron/dist/electron.exe'), args: [join(repository, 'out/main/index.js')],
    env: { ...env, FLOWMATE_TEST_MODE: '1', FLOWMATE_TEST_USER_DATA_ROOT: userData }, timeout: 30_000 });
  let app = await launch(), failure: Error | undefined;
  try {
    let page = await app.firstWindow(); await page.getByTestId('workspace-sidebar').getByRole('button', { name: '发票', exact: true }).click(); await page.getByRole('heading', { name: '发票', exact: true }).waitFor({ timeout: 20000 });
    const saved = await page.evaluate(async () => {
      const state = await window.flowmate.getState(), catalog = await window.flowmate.listResources();
      if (!state.ok || !catalog.ok) throw new Error('Fixture settings unavailable');
      const prompt = catalog.data.items.find(item => item.ref.kind === 'prompt' && item.ref.id === 'invoice')!.ref,
        skill = catalog.data.items.find(item => item.ref.kind === 'skill' && item.ref.id === 'invoice')!.ref;
      return { ...state.data.settings, revision: state.data.settings.revision + 1,
        resources: { prompt: { ...prompt, version: 'missing-prompt' }, enabledSkills: [{ ...skill, version: 'missing-skill' }] } };
    });
    await app.close();
    // Seed an isolated restart whose previously saved author versions are now unavailable. Recovery uses only real controls/IPC.
    await writeFile(join(userData, 'data', 'settings.json'), JSON.stringify(saved)); app = await launch();
    page = await app.firstWindow(); await page.getByTestId('workspace-sidebar').getByRole('button', { name: '发票', exact: true }).click(); await page.getByRole('heading', { name: '发票', exact: true }).waitFor({ timeout: 20000 });
    await page.getByRole('button', { name: '设置', exact: true }).click(); await page.getByRole('tab', { name: '模型', exact: true }).click(); await page.locator('summary').filter({ hasText: /^业务指令$/ }).click();
    await expect(page.getByText('已启用的资源不可用： invoice missing-skill', { exact: false })).toBeVisible();
    await expect(page.getByRole('button', { name: '清除资源选择', exact: true })).toHaveCount(1, { timeout: 3000 });
    await page.getByRole('button', { name: '停用业务指令', exact: true }).click();
    await expect(page.getByText('请先刷新并确认原选择，再重试。', { exact: true })).toBeVisible();
    expect(await page.evaluate(() => window.flowmate.listResources())).toMatchObject({ ok: true, data: { selection: saved.resources } });
    await page.getByRole('button', { name: '刷新资源', exact: true }).click();
    await page.getByRole('button', { name: '清除资源选择', exact: true }).click();
    await expect(page.getByRole('status').filter({ hasText: '已保存' })).toBeVisible();
    expect(await page.evaluate(() => window.flowmate.listResources())).toMatchObject({ ok: true, data: { selection: { prompt: null, enabledSkills: [] } } });
    expect(await page.evaluate(() => window.flowmate.getState())).toMatchObject({ ok: true, data: { settings: { models: saved.models, revision: saved.revision + 1 } } });
  } catch (error) { failure = error instanceof Error ? error : new Error(String(error)); throw failure; }
  finally { await closeDesktopFixture(app, userData, failure); }
  const db = new Database(join(userData, 'data/app.sqlite'), { readonly: true });
  try { for (const table of ['runs', 'tool_calls', 'session_inputs']) expect(db.query(`SELECT COUNT(*) AS count FROM ${table}`).get()).toEqual({ count: 0 }); }
  finally { db.close(); }
});


it('uses the desktop Prompt in real SDK and HTTP requests, rejects unavailable necessary Skill without losing the draft, and queries fixed history without replay', async () => {
  it.setTimeout(60_000);
  const userData = await mkdtemp(join(tmpdir(), 'flowmate-p11-request-ui-'));
  const payloads: Array<{ messages: Array<{ role: string; content: string }> }> = [];
  const provider = await createHttpProvider(async request => {
    payloads.push(await request.json());
    const chunk = (delta: unknown, finish: string | null) => 'data: ' + JSON.stringify({ id: 'p11-ui', choices: [{ index: 0, delta, finish_reason: finish }] }) + '\n\n';
    return new Response(chunk({ role: 'assistant', content: 'P11 controlled answer' }, null) + chunk({}, 'stop') + 'data: [DONE]\n\n', { headers: { 'content-type': 'text/event-stream' } });
  });
  const env: Record<string, string> = {};
  for (const key of ['PATH', 'Path', 'SystemRoot', 'SYSTEMROOT', 'COMSPEC', 'PATHEXT', 'TEMP', 'TMP', 'WINDIR', 'USERPROFILE', 'HOME', 'LOCALAPPDATA', 'APPDATA'])
    if (process.env[key]) env[key] = process.env[key]!;
  const app = await electron.launch({ executablePath: join(repository, 'node_modules/electron/dist/electron.exe'),
    args: [join(repository, 'out/main/index.js')], env: { ...env, FLOWMATE_TEST_MODE: '1', FLOWMATE_TEST_USER_DATA_ROOT: userData }, timeout: 30_000 });
  let failure: Error | undefined;
  try {
    const page = await app.firstWindow(); await page.getByTestId('workspace-sidebar').getByRole('button', { name: '发票', exact: true }).click(); await page.getByRole('heading', { name: '发票', exact: true }).waitFor({ timeout: 20000 });
    const sessionId = await page.evaluate(async baseUrl => {
      const state = await window.flowmate.getState(); if (!state.ok) throw new Error(state.error.code);
      const settings = await window.flowmate.saveSettings({ ...state.data.settings, models: [{ id: 'p11-ui', credentialRef: '00000000000000000000000000000031', name: 'P11 UI',
        kind: 'custom', providerId: null, baseUrl, model: 'p11-ui', api: 'openai-completions', contextWindow: 64000, maxTokens: 16384, reasoning: false }],
        defaultModelId: 'p11-ui' }, { modelId: 'p11-ui', apiKey: 'synthetic-p11-ui-key' });
      if (!settings.ok) throw new Error(settings.error.code);
      const session = await window.flowmate.createSession({ title: 'P11 real desktop request' }); if (!session.ok) throw new Error(session.error.code);
      const current = await window.flowmate.readWorkspace(); if (!current.ok) throw new Error(current.error.code);
      const selected = await window.flowmate.updateWorkspace({ expectedRevision: current.data.revision, change: { kind: 'session', sessionId: session.data.sessionId } });
      if (!selected.ok) throw new Error(selected.error.code); return session.data.sessionId;
    }, `http://127.0.0.1:${provider.port}/v1`);
    await page.reload(); await page.getByTestId('workspace-sidebar').getByRole('button', { name: '发票', exact: true }).click(); await page.getByRole('heading', { name: '发票', exact: true }).waitFor();
    await page.getByRole('button', { name: '设置', exact: true }).click(); await page.getByRole('tab', { name: '模型', exact: true }).click(); await page.locator('summary').filter({ hasText: /^业务指令$/ }).click(); await page.getByRole('button', { name: '选用 invoice v1', exact: true }).click();
    await expect(page.getByRole('status').filter({ hasText: '已保存' })).toBeVisible();
    await page.getByRole('button', { name: '技能', exact: true }).click(); await page.getByRole('switch', { name: '启用发票整理', exact: true }).click();
    await expect(page.getByRole('status').filter({ hasText: '已保存' })).toBeVisible();
    await page.getByRole('button', { name: '会话', exact: true }).click();
    if (await page.getByRole('button', { name: '打开助手', exact: true }).isVisible()) await page.getByRole('button', { name: '打开助手', exact: true }).click();
    const message = page.getByRole('textbox', { name: '消息输入框', exact: true }); await message.fill('/skill:invoice Keep my original P11 input');
    await page.getByRole('button', { name: '发送', exact: true }).click();
    await expect(page.getByRole('status').filter({ hasText: '所选技能缺少当前任务需要的工具，请检查技能配置。' })).toBeVisible();
    await expect(message).toHaveValue('/skill:invoice Keep my original P11 input');
    await expect.poll(() => page.evaluate(sessionId => window.flowmate.listSessionRuns({ sessionId }), sessionId)).toMatchObject({ ok: true, data: { items: [] } });
    expect(payloads).toHaveLength(0);
    await message.fill('Keep my original P11 input'); await page.getByRole('button', { name: '发送', exact: true }).click();
    await expect.poll(() => payloads.length).toBe(1);
    await expect.poll(() => page.evaluate(() => window.flowmate.queryRuntimeState())).toMatchObject({ ok: true, data: { active: null } });
    const runs = await page.evaluate(sessionId => window.flowmate.listSessionRuns({ sessionId }), sessionId);
    if (!runs.ok || !runs.data.items[0]) throw new Error('No saved Run'); const runId = runs.data.items[0].runId;
    expect(payloads[0].messages.find(item => item.role === 'system')?.content).toContain('缺失');
    expect(await page.evaluate(owner => window.flowmate.queryRunResources(owner), { sessionId, runId }))
      .toMatchObject({ ok: true, data: { frozen: { prompt: { id: 'invoice', version: 'v1' }, discoveredSkills: [] }, evidence: { requests: [
        { contentChecks: [{ scope: 'business-prompt', sdkInclusion: 'confirmed', wireInclusion: 'confirmed' },
          { scope: 'skill-readiness', ref: { id: 'invoice' }, sdkInclusion: 'confirmed', wireInclusion: 'confirmed' }] }] } } });
    await page.getByRole('button', { name: '会话详情', exact: true }).click();
    const panel = page.getByRole('dialog', { name: '会话详情', exact: true });
    await expect(panel.getByRole('heading', { name: '请求使用的资源', exact: true })).toBeVisible();
    await panel.getByRole('button', { name: '查看 invoice v1', exact: true }).click(); await expect(panel.getByTestId('resource-file')).toContainText('缺失');
    await panel.getByRole('button', { name: '刷新资源记录', exact: true }).click(); expect(payloads).toHaveLength(1);
    expect(await page.evaluate(() => window.flowmate.queryRunResources({ sessionId: 1, runId: 1, secret: 'forged' } as never)))
      .toMatchObject({ ok: false, error: { code: 'input_invalid' } });
    expect(payloads).toHaveLength(1);
  } catch (error) { failure = error instanceof Error ? error : new Error(String(error)); throw failure; }
  finally { await closeDesktopFixture(app, userData, failure); await provider.stop(); }
});
