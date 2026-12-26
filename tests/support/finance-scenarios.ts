import { expect, type Page, type TestInfo } from '@playwright/test';
import { verificationEnvironment } from './verification-environment.ts';

const menus = {
  desktop: '新建对话 Personal_Agent OA_审批 发票 原件工作台 处理历史 深度研究 工作区 模型 评测 提示词 技能 扩展 长期记忆',
  b: '工作台 资料库 发票台账 批量事项 OA_审批 深度研究 工作区 运行透视 模型 评测 提示词 技能 扩展 长期记忆',
  c: '我的待办 我的事项 OA_审批 票据复核 补充材料 工作区 深度研究 运行记录 处理结果 长期记忆',
  mobile: '待办 发票台账 资料库 我的事项 OA_审批 处理 原件 工作区 深度研究 运行透视 结果 长期记忆 技能 助手 我的',
};
type Surface = keyof typeof menus;

export function baselineErrors(surface: Surface, menu: string[], rows: string[]) {
  const errors: string[] = [];
  for (const key of menus[surface].split(' ').map(name => name.replace('_', ' '))) {
    if (menu.filter(name => name === key).length !== 1) errors.push(surface + ': ' + key);
  }
  const ids = Array.from({ length: 103 }, (_, index) => index + 1);
  if (surface === 'desktop' || surface === 'b') ids.push(10235);
  for (const id of ids) {
    const matches = rows.filter(row => row.startsWith('S' + id + ' ·'));
    if (matches.length !== 1 || !matches[0].endsWith(' · 2 条消息')) errors.push(surface + ': S' + id);
  }
  if (rows.length !== ids.length || menu.length !== menus[surface].split(' ').length) errors.push(surface + ': count');
  return errors;
}

export async function showcase(page: Page, surface: Surface, info: TestInfo) {
  const env = verificationEnvironment();
  const mobile = surface === 'mobile';
  const blocked: string[] = [];
  const pane = page.locator('.right, .assistant-pane');
  const records = page.locator('.record-name');
  const nav = (title: string) => page.locator('.navitem[title="' + title + '"]');
  async function workspace() {
    if (mobile) await page.getByRole('button', { name: '工作区', exact: true }).first().click();
    else await nav('工作区').click();
    await page.locator('select:has(option[value=all])').selectOption('all');
    await expect(records.first()).toBeVisible();
  }
  async function openExample(id: number) {
    await records.filter({ hasText: new RegExp('S' + id + ' ·') }).click();
    await expect(pane.getByText('S' + id, { exact: true })).toBeVisible();
    await expect(pane.locator('.memorychat .msg')).toBeVisible();
    if (id <= 97) {
      await expect(pane.locator('.memorychat .answer')).toBeVisible();
      await expect(pane.locator('.memorychat > .msg, .memorychat > .session-replay')).toHaveCount(2);
    }
  }
  async function captureBaseline(id: number, state: string) {
    const screenshot = info.outputPath(surface + '-S' + id + '-' + state + '.png');
    await page.screenshot({ path: screenshot, animations: 'disabled' });
    return { menu, messages: await pane.locator('.memorychat > .msg, .memorychat > .session-replay').count(), screenshot };
  }
  async function cleanup() {
    try { await page.close(); }
    finally { expect((await env.verifyEnvironment('cleanup')).state).toBe('clean'); }
    expect(blocked).toEqual([]);
  }
  let menu: string[] = [];
  try {
    const result = await env.verifyEnvironment('launch');
    expect(result.state).toBe('ready');
    expect((await env.verifyEnvironment('doctor')).state).toBe('ready');
    const origin = 'http://127.0.0.1:' + result.port;
    await page.route('**/*', route => {
      const request = route.request();
      if (new URL(request.url()).origin === origin && request.method() === 'GET') return route.continue();
      blocked.push(request.resourceType());
      return route.abort();
    });
    await page.goto(origin + (surface === 'desktop' ? '/' : '/' + surface + '/'));
    await expect(page).toHaveTitle(/v2\.2\.8/);
    if (mobile) {
      await page.getByRole('button', { name: '全部功能' }).click();
      menu = await page.locator('.commands button').allTextContents();
      await page.getByRole('button', { name: '关闭', exact: true }).click();
    } else {
      await expect(nav('工作区')).toBeVisible();
      menu = (await page.locator('.navitem').allTextContents()).filter(item => item !== '快捷指令');
    }
    await workspace();
    const rows = await records.locator('small:last-child').allTextContents();
    expect(baselineErrors(surface, menu, rows)).toEqual([]);
    return { rows, menu, openExample, captureBaseline, pane, nav, cleanup };
  } catch (error) {
    await cleanup();
    throw error;
  }
}
