import { _electron as electron } from 'playwright';
import { expect, test as it } from '@playwright/test';
import { join, resolve } from 'node:path';
import { writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { execFileSync } from 'node:child_process';
import type { ResourceCatalog } from '@flowmate/contracts';
import { clickSidebarItem, cleanupResources, closeDesktopFixture, installReadGate, createHttpProvider, mkdtemp, Database } from '../support/resources.ts';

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
    const skillsList = page.getByRole('region', { name: '技能列表', exact: true });
    const skillDetails = page.getByRole('region', { name: '技能详情', exact: true });
    const navigation = page.getByTestId('workspace-sidebar');
    await expect(skillsList).toBeVisible({ timeout: 3000 });
    await expect(skillDetails).toHaveCount(0);
    const fullList = await skillsList.boundingBox();
    const invoiceSummary = skillsList.locator('.skill-row[data-skill="invoice"][data-resource-version="v1"] .skill-row-copy p');
    await expect(invoiceSummary).toBeVisible();
    await captureVisibleWindow('skills-list-only.png');
    const summaryBox = (await invoiceSummary.boundingBox())!;
    await page.mouse.click(summaryBox.x + 6, summaryBox.y + 6);
    await expect(skillDetails.getByRole('heading', { name: '发票整理', exact: true })).toBeVisible();
    await expect(skillDetails.getByText('技能契约详情', { exact: true })).toBeVisible();
    await expect(skillDetails.getByRole('region', { name: '必需能力', exact: true })).toContainText('读取发票依据');
    await expect(skillDetails.getByRole('region', { name: '可选增强能力', exact: true })).toContainText('未声明');
    const safety = skillDetails.getByRole('region', { name: '安全边界', exact: true });
    await expect(safety).toContainText('已登记的文件');
    await expect(safety).toContainText('当前任务允许的工具和资料');
    await expect(safety).toContainText('需要确认的操作');
    await expect(page.getByRole('region', { name: '技能使用', exact: true })).toContainText('发票整理');
    const [listBox, detailsBox] = await Promise.all([skillsList.boundingBox(), skillDetails.boundingBox()]);
    expect(listBox!.width).toBeLessThan(fullList!.width);
    expect(listBox!.x + listBox!.width).toBeLessThanOrEqual(detailsBox!.x + 1);
    await page.getByRole('button', { name: '普通对话', exact: true }).click();
    const composer = page.getByRole('textbox', { name: '消息输入框', exact: true });
    await composer.fill('保留技能页草稿');
    await expect(skillDetails).toBeVisible();
    await page.getByRole('button', { name: '技能使用', exact: true }).click();
    await skillsList.getByRole('button', { name: '发票来源核对', exact: true }).click();
    await expect(skillDetails.getByRole('heading', { name: '发票来源核对', exact: true })).toBeVisible();
    await page.getByRole('button', { name: '普通对话', exact: true }).click();
    await expect(composer).toHaveValue('保留技能页草稿');
    await skillsList.getByRole('button', { name: '发票整理', exact: true }).click();
    await expect(page.getByRole('region', { name: '技能使用', exact: true })).toContainText('发票整理');
    await skillDetails.getByRole('button', { name: '关闭技能详情', exact: true }).click();
    await expect(skillsList.getByRole('button', { name: '发票整理', exact: true })).toBeFocused();
    await expect(skillDetails).toHaveCount(0);
    expect((await skillsList.boundingBox())!.width).toBeCloseTo(fullList!.width, 0);
    const optionalCapabilities = skillDetails.getByRole('region', { name: '可选增强能力', exact: true });
    const invoiceVersions = await skillsList.locator('.skill-row').evaluateAll(rows => rows.map(row => row.getAttribute('data-skill')));
    const firstInvoice = invoiceVersions.indexOf('invoice');
    expect(invoiceVersions[firstInvoice + 1]).toBe('invoice');
    await skillsList.getByRole('button', { name: '发票整理（表格增强）', exact: true }).click();
    await expect(optionalCapabilities).toContainText('列出发票表格');
    await expect(optionalCapabilities).toContainText('已就绪');
    await skillDetails.getByRole('button', { name: '关闭技能详情', exact: true }).click();
    await page.getByRole('switch', { name: '启用发票整理', exact: true }).click();
    await expect(page.getByRole('status').filter({ hasText: '已保存' })).toBeVisible();
    await expect(skillDetails).toHaveCount(0);
    await expect(page.locator('.skill-row').filter({ has: page.getByRole('button', { name: '发票整理', exact: true }) }).locator('.skill-row-copy p')).toContainText('整理字段');
    for (const [name, version] of [['发票整理（表格增强）', 'v2'], ['发票整理', 'v1']] as const) {
      await skillsList.getByRole('switch', { name: '启用' + name, exact: true }).click();
      const versionDialog = page.getByRole('dialog', { name: '更换技能版本', exact: true });
      await expect(versionDialog).toContainText(version);
      await versionDialog.getByRole('button', { name: '确认更换', exact: true }).click();
      await expect(skillsList.getByRole('switch', { name: '停用' + name, exact: true })).toBeEnabled();
      expect(await page.evaluate(() => window.flowmate.listResources())).toMatchObject({ ok: true, data: {
        selection: { enabledSkills: [{ kind: 'skill', id: 'invoice', version }] },
      } });
    }
    await installReadGate(app, userData);
    let held = 0;
    async function display(catalog: ResourceCatalog) {
      await app.evaluate(() => Reflect.get(globalThis, 'contextReadGate').hold(1, 'list_resources'));
      await page.getByRole('button', { name: '刷新技能', exact: true }).click();
      await expect.poll(() => app.evaluate(() => Reflect.get(globalThis, 'contextReadGate').held.length)).toBe(held + 1);
      await app.evaluate((_electron, input) => {
        const gate = Reflect.get(globalThis, 'contextReadGate'), packet = JSON.parse(gate.held[input.index].toString());
        packet.value.data = { ...input.catalog, settingsRevision: packet.value.data.settingsRevision };
        gate.held[input.index] = Buffer.from(JSON.stringify(packet) + '\n'); gate.release(input.index);
      }, { catalog, index: held++ });
      await expect(page.getByRole('button', { name: '刷新技能', exact: true })).toBeEnabled();
    }
    const row = (id: string, version = 'v1') => page.locator(`.skill-row[data-skill="${id}"][data-resource-version="${version}"]`);
    await display(catalogs.zero);
    await row('invoice', 'v2').getByRole('button', { name: '发票整理（表格增强）', exact: true }).click();
    await expect(optionalCapabilities).toContainText('未就绪');
    await skillDetails.getByRole('button', { name: '关闭技能详情', exact: true }).click();
    await expect(row('invoice').getByText('缺少条件', { exact: true })).toBeVisible();
    await expect(row('invoice').getByText('已启用', { exact: true })).toBeVisible();
    await expect(row('invoice').getByRole('switch')).toBeEnabled();
    await expect(row('invoice-source-audit').getByRole('switch')).toBeDisabled();
    await display(catalogs.partial);
    await expect(row('invoice').getByText('缺少条件', { exact: true })).toBeVisible();
    await expect(row('invoice').getByText('read_invoice_evidence')).toHaveCount(0);
    await row('invoice').getByRole('button', { name: '发票整理', exact: true }).click();
    const required = skillDetails.getByRole('region', { name: '必需能力', exact: true });
    await expect(required.getByRole('listitem').filter({ hasText: '读取本地资料' })).toContainText('已就绪');
    await expect(required.getByRole('listitem').filter({ hasText: '读取发票依据' })).toContainText('未就绪');
    await expect(skillDetails).not.toContainText('read_invoice_evidence');
    await captureVisibleWindow('skills-partial.png');
    await page.getByRole('button', { name: '需处理', exact: true }).click();
    await expect(row('invoice')).toBeVisible();
    await page.getByRole('button', { name: '已停用', exact: true }).click(); await expect(row('invoice')).toHaveCount(0);
    await page.getByRole('button', { name: '已启用', exact: true }).click(); await expect(skillsList.getByRole('switch')).toHaveCount(1);
    await page.getByRole('button', { name: '全部', exact: true }).click();
    await expect(row('ui-no-requirements').getByText('已停用', { exact: true })).toBeVisible();
    await expect(row('ui-no-requirements').getByRole('switch')).toBeEnabled();
    const mismatchedName = 'ui-skill-with-a-long-mismatched-name-preserved-for-accessibility';
    await expect(page.getByRole('button', { name: mismatchedName, exact: true })).toBeVisible();
    await expect(page.getByRole('switch', { name: `启用${mismatchedName}`, exact: true })).toBeDisabled();
    await display(catalogs.updated);
    await expect(row('invoice', 'v3').locator('.skill-row-copy p')).toHaveText('同一名称的新介绍不应套用旧译文。');
    await expect(row('invoice', 'v3').locator('.skill-row-copy p')).toHaveAttribute('title', '同一名称的新介绍不应套用旧译文。');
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
    await page.getByRole('button', { name: '管理业务指令', exact: true }).click(); await page.getByRole('button', { name: '发票整理指令', exact: true }).click(); await page.getByRole('button', { name: '采用指令', exact: true }).click();
    await page.getByRole('button', { name: '技能', exact: true }).click(); await page.getByRole('switch', { name: '启用发票整理', exact: true }).click();
    await expect(page.getByRole('status').filter({ hasText: '已保存' })).toBeVisible();
    await page.locator('.skills-menu summary').focus(); await page.keyboard.press('Enter');
    await page.getByRole('button', { name: '恢复资源设置', exact: true }).click();
    const restore = page.getByRole('dialog', { name: '恢复资源设置', exact: true });
    await expect(restore).toContainText('清除当前业务指令');
    await captureVisibleWindow('skills-restore.png');
    await restore.getByRole('button', { name: '确认清除选择', exact: true }).click();
    await expect(page.getByRole('status').filter({ hasText: '已保存' })).toBeVisible();
    expect(await page.evaluate(() => window.flowmate.listResources())).toMatchObject({ ok: true, data: { selection: { prompt: null, enabledSkills: [] } } });
    for (const theme of ['light', 'dark']) {
      await page.setViewportSize({ width: 1600, height: 1000 });
      await page.getByRole('button', { name: '设置', exact: true }).click(); await page.getByRole('tab', { name: '常规', exact: true }).click();
      await page.getByLabel('主题').selectOption(theme); await page.getByRole('button', { name: '保存外观', exact: true }).click();
      await page.getByRole('tab', { name: '技能', exact: true }).click();
      await page.getByRole('button', { name: '管理技能', exact: true }).click();
      await expect(page.locator('.desktop-shell')).toHaveClass(new RegExp(`theme-${theme}`));
      const name = row('invoice', 'v2').getByRole('button', { name: '发票整理（表格增强）', exact: true });
      await name.focus(); await page.keyboard.press('Enter');
      await expect(skillDetails.getByRole('heading', { name: '发票整理（表格增强）', exact: true })).toBeVisible();
      for (const [width, height] of [[1440, 900], [1280, 800], [980, 720]] as const) {
        await page.setViewportSize({ width, height });
        const usage = page.getByRole('region', { name: '技能使用', exact: true });
        const [left, list, detail, right] = await Promise.all([navigation.boundingBox(), skillsList.boundingBox(), skillDetails.boundingBox(), usage.boundingBox()]);
        expect(left!.x + left!.width).toBeLessThanOrEqual(list!.x + 1);
        expect(list!.x + list!.width).toBeLessThanOrEqual(detail!.x + 1);
        expect(detail!.x + detail!.width).toBeLessThanOrEqual(right!.x + 1);
        expect(await page.locator('main').evaluate(node => node.scrollWidth <= node.clientWidth)).toBe(true);
        await captureVisibleWindow(`skills-${theme}-${width}.png`);
      }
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
    await page.getByRole('button', { name: '提示词', exact: true }).click();
    await page.getByRole('tab', { name: '业务指令', exact: true }).click();
    const usage = page.getByRole('region', { name: '指令使用', exact: true });
    await expect(usage).toContainText('尚未采用业务指令');
    await page.getByRole('button', { name: '发票整理指令', exact: true }).click();
    await expect(page.getByTestId('resource-file')).toContainText('缺失');
    const stored=await page.getByTestId('resource-file').innerText();
    await page.getByRole('button',{name:'编辑草稿',exact:true}).click();
    const preview=page.getByRole('dialog',{name:'业务指令草稿'});
    await preview.getByRole('textbox').fill('缺少票据时，先列出需要补交的原件。');
    await preview.getByRole('button',{name:'预览新版本'}).click();
    await expect(preview.locator('pre').first()).toContainText('缺失');
    await expect(preview.locator('pre').last()).toContainText('先列出需要补交的原件');
    await preview.getByRole('button',{name:'返回编辑'}).click();
    await expect(preview.getByRole('textbox')).toHaveValue('缺少票据时，先列出需要补交的原件。');
    await preview.getByRole('button',{name:'取消'}).click();
    await expect(page.getByTestId('resource-file')).toHaveText(stored);
    await page.getByRole('button', { name: '采用指令', exact: true }).click();
    await expect(page.getByRole('status').filter({ hasText: '已保存' })).toBeVisible();
    await expect(usage).toContainText('发票整理指令');
    expect(await page.evaluate(() => window.flowmate.listResources())).toMatchObject({ ok: true, data: { selection: { prompt: { id: 'invoice', version: 'v1' } } } });
    await page.getByRole('button', { name: '普通对话', exact: true }).click();
    await page.getByRole('textbox', { name: '消息输入框', exact: true }).fill('业务指令草稿检查');
    await page.getByRole('button', { name: '指令使用', exact: true }).click();
    await expect(usage).toBeVisible();
    await page.getByRole('button', { name: '普通对话', exact: true }).click();
    await expect(page.getByRole('textbox', { name: '消息输入框', exact: true })).toHaveValue('业务指令草稿检查');
    await page.getByRole('button', { name: '指令使用', exact: true }).click();
    await page.getByRole('button', { name: /返回指令列表/ }).click();
    await expect(page.getByRole('button', { name: '发票整理指令', exact: true })).toBeFocused();
    await page.getByLabel('搜索指令', { exact: true }).fill('不存在的业务指令');
    await expect(page.getByText('没有符合条件的指令。', { exact: true })).toBeVisible();
    await page.getByLabel('搜索指令', { exact: true }).fill('');
    await page.getByRole('button', { name: '技能', exact: true }).click();
    await expect(page.getByRole('heading', { name: '技能中心', exact: true })).toBeVisible();
    await expect(page.getByRole('switch')).toHaveCount(18);
    const introductions = await page.locator('.skill-row-copy p').allTextContents();
    expect(introductions).toHaveLength(18);
    expect(introductions.every(text => text.length > 0 && /[\u3400-\u9fff]/.test(text))).toBe(true);
    for (const description of await page.locator('.skill-row-copy p').all())
      await expect(description).toHaveAttribute('title', await description.textContent() ?? '');
    await page.getByLabel('搜索技能').fill('用户显式要求保存');
    await expect(page.getByRole('switch', { name: '启用保存候选结果', exact: true })).toBeVisible();
    await expect(page.getByRole('switch')).toHaveCount(1);
    await page.getByLabel('搜索技能').fill('无法辨认');
    await expect(page.getByRole('button', { name: '发票整理', exact: true })).toBeVisible();
    await page.getByLabel('搜索技能').fill('');
    await expect(page.getByRole('button', { name: '刷新技能', exact: true })).toBeVisible();
    await expect(page.locator('.skill-row').filter({ has: page.getByRole('button', { name: '发票整理', exact: true }) }).getByText('已停用', { exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: '恢复资源设置', exact: true })).toBeHidden();
    await page.locator('.skills-menu summary').click();
    await expect(page.getByRole('button', { name: '恢复资源设置', exact: true })).toBeVisible();
    await page.locator('.skills-menu summary').click();
    const library = await page.evaluate(() => window.flowmate.listResources());
    expect(library).toMatchObject({ ok: true, data: { selection: { enabledSkills: [] } } });
    if (!library.ok) throw new Error(library.error.code);
    expect(library.data.items.filter(item => item.ref.kind === 'skill')).toHaveLength(18);
    await page.getByLabel('搜索技能').fill('invoice-source-audit');
    await expect(page.getByRole('switch')).toHaveCount(1);
    await page.getByRole('switch', { name: '启用发票来源核对', exact: true }).click();
    await expect(page.getByRole('status').filter({ hasText: '已保存' })).toBeVisible();
    await page.getByRole('button', { name: '发票来源核对', exact: true }).click();
    await expect(page.getByRole('region', { name: '技能详情' })).toContainText('核验当前冻结材料');
    await expect(page.getByTestId('resource-file')).toHaveCount(0);
    await page.locator('.skills-contract-reading summary').click();
    await expect(page.getByTestId('resource-file')).toContainText('check_invoice_sources');
    await page.getByRole('combobox', { name: '阅读内容', exact: true }).selectOption('references/guide.md');
    await expect(page.getByTestId('resource-file')).toContainText('来源');
    const savedSelection = await page.evaluate(() => window.flowmate.listResources());
    await page.getByRole('button', { name: '设置', exact: true }).click(); await page.getByRole('tab', { name: '技能', exact: true }).click();
    await expect(page.locator('.skill-row')).toHaveCount(0);
    await page.getByRole('button', { name: '管理技能', exact: true }).click();
    await expect(page.getByRole('region', { name: '技能列表', exact: true }).locator('.skill-row')).toHaveCount(18);
    const linkedIntroductions = await page.locator('.skill-row-copy p').allTextContents();
    expect(linkedIntroductions).toEqual(introductions);
    expect(await page.evaluate(() => window.flowmate.listResources())).toEqual(savedSelection);
    await page.getByRole('button', { name: '技能', exact: true }).click();
    await page.getByLabel('搜索技能').fill('invoice-source-audit');
    await page.getByRole('switch', { name: '停用发票来源核对', exact: true }).click();
    await expect(page.getByRole('status').filter({ hasText: '已保存' })).toBeVisible();
    await page.getByLabel('搜索技能').fill('invoice');
    await page.getByRole('button', { name: '已停用', exact: true }).click();
    await expect(page.getByRole('region', { name: '技能列表', exact: true }).getByRole('switch', { name: '启用发票整理', exact: true })).toBeVisible();
    await page.getByRole('button', { name: '需处理', exact: true }).click();
    await expect(page.getByText('没有符合条件的技能。', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: '全部', exact: true }).click();
    await page.getByRole('region', { name: '技能列表', exact: true }).getByRole('switch', { name: '启用发票整理', exact: true }).click();
    await expect(page.getByRole('status').filter({ hasText: '已保存' })).toBeVisible();
    await page.getByRole('button', { name: '已启用', exact: true }).click();
    await page.getByRole('button', { name: '发票整理', exact: true }).click();
    await page.locator('.skills-contract-reading summary').click();
    await expect(page.getByTestId('resource-file')).toContainText('发票');
    await page.getByRole('region', { name: '技能列表', exact: true }).getByRole('switch', { name: '停用发票整理', exact: true }).click();
    await expect(page.getByRole('status').filter({ hasText: '已保存' })).toBeVisible();
    await page.getByRole('button', { name: '刷新技能', exact: true }).click();
    expect(await page.evaluate(() => window.flowmate.listResources())).toMatchObject({ ok: true, data: { selection: { enabledSkills: [] } } });
    await page.getByRole('button', { name: '全部', exact: true }).click();
    await installReadGate(app, userData);
    await app.evaluate(() => Reflect.get(globalThis, 'contextReadGate').hold(1, 'read_resource_file'));
    await page.getByRole('button', { name: '设置', exact: true }).click(); await page.getByRole('tab', { name: '模型', exact: true }).click(); await page.getByRole('button', { name: '管理业务指令', exact: true }).click(); await page.getByRole('button', { name: '发票整理指令', exact: true }).click();
    await expect.poll(() => app.evaluate(() => Reflect.get(globalThis, 'contextReadGate').held.length)).toBe(1);
    await page.getByRole('button', { name: '技能', exact: true }).click(); await page.getByRole('button', { name: '发票整理', exact: true }).click();
    await page.locator('.skills-contract-reading summary').click();
    await app.evaluate(() => Reflect.get(globalThis, 'contextReadGate').release(0));
    await expect(page.getByTestId('resource-file')).toHaveCount(0); await expect(page.getByText('启用此技能后可查看文件。', { exact: true })).toBeVisible();
    await app.evaluate(() => { const gate = Reflect.get(globalThis, 'contextReadGate'); gate.hold(0, 'update_resource_selection'); gate.fail(); });
    await page.getByRole('region', { name: '技能列表', exact: true }).getByRole('switch', { name: '启用发票整理', exact: true }).click();
    await expect(page.getByRole('alert').filter({ hasText: '保存结果待确认' })).toBeVisible();
    await expect(page.getByRole('region', { name: '技能列表', exact: true }).getByRole('switch', { name: '启用发票整理', exact: true })).toBeDisabled();
    expect(await page.evaluate(() => window.flowmate.listResources())).toMatchObject({ ok: true, data: { selection: { enabledSkills: [{ id: 'invoice', version: 'v1' }] } } });
    await page.getByRole('button', { name: '刷新技能', exact: true }).click();
    await expect(page.getByRole('region', { name: '技能列表', exact: true }).getByRole('switch', { name: '停用发票整理', exact: true })).toBeEnabled();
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
    await page.getByRole('button', { name: '设置', exact: true }).click(); await page.getByRole('tab', { name: '模型', exact: true }).click(); await page.getByRole('button', { name: '管理业务指令', exact: true }).click();
    await expect(page.getByRole('region', { name: '指令使用', exact: true })).toContainText('当前指令不可用');
    await expect(page.getByRole('button', { name: '恢复资源设置', exact: true })).toHaveCount(0);
    await page.getByRole('button', { name: '停用指令', exact: true }).click();
    await expect(page.getByRole('alert').filter({ hasText: '保存结果待确认' })).toBeVisible();
    expect(await page.evaluate(() => window.flowmate.listResources())).toMatchObject({ ok: true, data: { selection: saved.resources } });
    await page.getByRole('button', { name: '刷新指令', exact: true }).click(); await page.getByRole('button', { name: '技能', exact: true }).click(); await page.locator('.skills-menu summary').click();
    await page.getByRole('button', { name: '恢复资源设置', exact: true }).click();
    await page.getByRole('dialog', { name: '恢复资源设置', exact: true }).getByRole('button', { name: '确认清除选择', exact: true }).click();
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
    await page.getByRole('button', { name: '设置', exact: true }).click(); await page.getByRole('tab', { name: '模型', exact: true }).click(); await page.getByRole('button', { name: '管理业务指令', exact: true }).click(); await page.getByRole('button', { name: '发票整理指令', exact: true }).click(); await page.getByRole('button', { name: '采用指令', exact: true }).click();
    await expect(page.getByRole('status').filter({ hasText: '已保存' })).toBeVisible();
    await page.getByRole('button', { name: '技能', exact: true }).click(); await page.getByRole('switch', { name: '启用发票整理', exact: true }).click();
    await expect(page.getByRole('status').filter({ hasText: '已保存' })).toBeVisible();
    await clickSidebarItem(page, page.getByTestId('workspace-sidebar').getByRole('button', { name: '打开会话 P11 real desktop request', exact: true }));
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

it('private folder preferences use an authorized folder ID and stop after a member change', async () => {
  it.setTimeout(45000);
  const userData=await mkdtemp(join(tmpdir(),'flowmate-private-folders-'));
  let member='first', allowRecall=true;
  const stored:string[]=[];
  const changes:string[]=[];
  const policy=()=>({enabled:true,allowRecall,providerForNewSessions:'native',rev:allowRecall?1:2});
  const server=await createHttpProvider(async request=>{
    const {pathname}=new URL(request.url);
    const reply=Response.json.bind(Response);
    if(pathname==='/api/v1/me')return reply({orgId:'test',userId:member,roles:['applicant'],
      expiresAt:new Date(Date.now()+60000).toISOString()},{headers:{'X-Flowmate-Workspace':'team','X-Flowmate-CSRF':'test-only'}});
    if(member!=='first')return new Response(null,{status:403});
    const path='/api/v1/me/folders';
    if(pathname===path)return reply({items:[11,12].map(id=>({id,name:'月末',rev:1,sessionCount:1})),next:null});
    if(request.method==='GET'){
      if(pathname.endsWith('/memory-policy'))return reply(policy());
      if(pathname.endsWith('/memories'))return reply({items:pathname===path+'/11/memories'?stored.map(text=>({
        memoryId:1,rev:1,text,consentAt:new Date().toISOString(),source:{kind:'manual'},
      })):[],next:null});
    }
    if(!request.headers.get('Idempotency-Key')||request.headers.get('X-Flowmate-CSRF')!=='test-only')
      return new Response(null,{status:403});
    changes.push(request.method+' '+pathname);
    if(request.method==='POST'&&pathname===path+'/11/memories'){
      const body=await request.json() as {confirmed:boolean;text:string;source:{kind:string}};
      if(!body.confirmed||body.source.kind!=='manual')return new Response(null,{status:422});
      stored.push(body.text);
      return reply({memoryId:1,rev:1,consentAt:new Date().toISOString()},{status:201});
    }
    if(request.method==='PATCH'&&pathname===path+'/11/memory-policy'&&request.headers.get('If-Match')==='"1"'){
      allowRecall=(await request.json() as {allowRecall:boolean}).allowRecall;
      return reply(policy());
    }
    return new Response(null,{status:404});
  });
  const env:Record<string,string>={};
  for(const name of ['PATH','Path','SystemRoot','SYSTEMROOT','COMSPEC','PATHEXT','TEMP','TMP','WINDIR','USERPROFILE','HOME','LOCALAPPDATA','APPDATA'])
    if(process.env[name])env[name]=process.env[name]!;
  let app:Awaited<ReturnType<typeof electron.launch>>|undefined;
  try{
    app=await electron.launch({executablePath:join(repository,'node_modules/electron/dist/electron.exe'),
      args:[join(repository,'out/main/index.js')],env:{...env,FLOWMATE_TEST_MODE:'1',FLOWMATE_TEST_USER_DATA_ROOT:userData,
        FLOWMATE_OA_ORIGIN:'http://127.0.0.1:'+server.port}});
    const page=await app.firstWindow();
    page.setDefaultTimeout(7500);
    await expect.poll(()=>page.evaluate(async()=>{const state=await window.flowmate.getState();return state.ok&&state.data.ready})).toBe(true);
    await page.getByTestId('workspace-sidebar').getByRole('button',{name:'长期记忆',exact:true}).click();
    const folders=page.getByRole('region',{name:'目录偏好'});
    const choose=folders.getByRole('combobox');
    await choose.selectOption('11');
    const editor=folders.getByRole('textbox',{name:'偏好内容'});
    await editor.fill('月末先列合计');
    const save=folders.getByRole('button',{name:'确认保存偏好'});
    await expect(save).toBeDisabled();
    await folders.getByRole('checkbox').check();
    await save.click();
    await expect(folders.getByText('月末先列合计',{exact:true})).toBeVisible();
    await folders.getByRole('button',{name:'暂停召回'}).click();
    await expect(folders.getByRole('button',{name:'恢复召回'})).toBeVisible();
    expect(allowRecall).toBe(false);
    await choose.selectOption('12');
    await expect(editor).toBeEnabled();
    await expect(folders).not.toContainText('月末先列合计');
    await choose.selectOption('11');
    await expect(folders.getByText('月末先列合计',{exact:true})).toBeVisible();
    member='second';
    await folders.getByRole('button',{name:'恢复召回'}).click();
    await expect(folders).toContainText('当前目录的偏好已不可用');
    await expect(folders).not.toContainText('月末先列合计');
    expect(changes).toEqual(['POST /api/v1/me/folders/11/memories','PATCH /api/v1/me/folders/11/memory-policy']);
  }finally{
    try{if(app)await closeDesktopFixture(app,userData)}finally{await server.stop()}
  }
});

it('the desktop preserves a rejected instruction draft and reads a lost publication by its original key',async()=>{
  it.setTimeout(45000);
  const userData=await mkdtemp(join(tmpdir(),'flowmate-instruction-editions-'));
  let current={version:'v1',rev:1,body:'先列票据。'};
  let saved='',writes=0;
  const service=await createHttpProvider(async request=>{
    const url=new URL(request.url);
    if(url.pathname==='/api/v1/me')return Response.json({orgId:'team',userId:'editor',roles:['configurator','applicant','finance'],
      expiresAt:new Date(Date.now()+60000).toISOString()},{headers:{'X-Flowmate-Workspace':'one','X-Flowmate-CSRF':'fixture'}});
    if(url.pathname==='/api/v2/workspaces/one/oa/claims'&&request.method==='GET')
      return Response.json({items:[],next:null,view:request.headers.get('X-Flowmate-View')});
    const base='/api/v1/prompts/invoice/';
    if(request.method==='GET'&&url.pathname===base+'versions')return Response.json({items:[current],next:null});
    if(request.method==='GET'&&saved&&url.pathname==='/api/v1/operations/'+saved)
      return Response.json({operation:{requestId:saved,resourceId:'invoice',operationId:current.version,state:'committed'}});
    if(!url.pathname.startsWith(base)||request.method!=='POST'||request.headers.get('X-Flowmate-CSRF')!=='fixture')
      return new Response(null,{status:403});
    const input=await request.json() as {base:string;body:string};
    if(input.base!==current.version)return new Response(null,{status:412});
    if(url.pathname===base+'preview')return Response.json({before:current.body,after:input.body});
    if(url.pathname!==base+'versions'||request.headers.get('If-Match')!=='"2"')return new Response(null,{status:412});
    saved=request.headers.get('Idempotency-Key')??'';
    writes++;
    current={version:'v3',rev:3,body:input.body};
    return new Response(null,{status:503});
  });
  const env:Record<string,string>={};
  for(const name of ['PATH','Path','SystemRoot','SYSTEMROOT','COMSPEC','PATHEXT','TEMP','TMP','WINDIR','USERPROFILE','HOME','LOCALAPPDATA','APPDATA'])
    if(process.env[name])env[name]=process.env[name]!;
  let app:Awaited<ReturnType<typeof electron.launch>>|undefined;
  try{
    app=await electron.launch({executablePath:join(repository,'node_modules/electron/dist/electron.exe'),
      args:[join(repository,'out/main/index.js')],env:{...env,FLOWMATE_TEST_MODE:'1',FLOWMATE_TEST_USER_DATA_ROOT:userData,
        FLOWMATE_OA_ORIGIN:'http://127.0.0.1:'+service.port}});
    const page=await app.firstWindow();
    page.setDefaultTimeout(8000);
    await expect.poll(()=>page.evaluate(async()=>{const state=await window.flowmate.getState();return state.ok&&state.data.ready})).toBe(true);
    const button=(name:string)=>page.getByRole('button',{name,exact:true});
    await button('提示词').click();
    await button('发票整理指令').click();
    const result=await page.evaluate(async()=>{
      const grant=await window.approvalQuery?.();
      if(!grant?.scope)return;
      return window.approvalQuery?.({scope:grant.scope,path:'claims'});
    });
    expect(result).toMatchObject({status:200,body:{view:'finance'}});
    await button('管理工作区版本').click();
    const editor=page.getByRole('region',{name:'业务指令发布'});
    const draft=editor.getByRole('textbox');
    await expect(draft).toHaveValue('先列票据。');
    await draft.fill('先核实缺件。');
    await button('预览差异').click();
    await expect(editor.getByText('先列票据。',{exact:true})).toBeVisible();
    current={version:'v2',rev:2,body:'先对照原件。'};
    await button('确认发布新版').click();
    await expect(editor).toContainText('版本已更新，已保留草稿');
    await expect(draft).toHaveValue('先核实缺件。');
    expect(writes).toBe(0);
    await button('预览差异').click();
    await expect(editor.getByText('先对照原件。',{exact:true})).toBeVisible();
    await button('确认发布新版').click();
    await button('查询原回执').click();
    await expect(editor).toContainText('已查到发布版本 v3');
    expect(saved).not.toBe('');
    expect(writes).toBe(1);
    expect(current.body).toBe('先核实缺件。');
  }finally{
    try{if(app)await closeDesktopFixture(app,userData)}finally{await service.stop()}
  }
});
