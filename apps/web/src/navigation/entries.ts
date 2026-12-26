export type Surface = 'b' | 'c' | 'mobile';

const labels = {
  home: '工作台', library: '资料库', invoices: '发票台账', work: '批量事项', oa: 'OA 审批',
  research: '深度研究', workspace: '工作区', runs: '运行透视', models: '模型', evaluation: '评测',
  prompts: '提示词', skills: '技能', extensions: '扩展', memory: '长期记忆', todos: '我的待办',
  matters: '我的事项', review: '票据复核', supplement: '补充材料', history: '运行记录',
  result: '处理结果', process: '处理', original: '原件', assistant: '助手', account: '我的', team: '团队管理',
};
export type EntryKey = keyof typeof labels;
const entries = (...keys: EntryKey[]) => keys.map(key => ({ key, label: labels[key] }));

export const menus = {
  b: entries('home', 'library', 'invoices', 'work', 'oa', 'research', 'workspace', 'runs', 'models',
    'evaluation', 'prompts', 'skills', 'extensions', 'memory', 'team', 'account'),
  c: entries('todos', 'matters', 'oa', 'review', 'supplement', 'workspace', 'research', 'history', 'result', 'memory', 'account'),
  mobile: entries('todos', 'invoices', 'library', 'matters', 'oa', 'process', 'original', 'workspace',
    'research', 'runs', 'result', 'memory', 'skills', 'assistant', 'account'),
} satisfies Record<Surface, { key: EntryKey; label: string }[]>;

export function resolveEntry(surface: Surface, roles: readonly string[], route: string) {
  const allowed = roles.includes(surface === 'b' ? 'finance' : 'applicant');
  const menu = menus[surface];
  const current = route ? menu.find(item => item.key === route) : menu[0];
  const view = allowed && current ? current.key : null;
  const returnTo = allowed ? '/' + surface + '/' : roles.includes('applicant') ? '/c/' : roles.includes('finance') ? '/b/' : '/';
  return { view, canEnter: view !== null, returnTo };
}

export function locationEntry(path: string) {
  const match = /^\/(b|c|mobile)(?:\/([^/]+))?\/?$/.exec(path);
  return match ? { surface: match[1] as Surface, route: match[2] ?? '' } : null;
}
