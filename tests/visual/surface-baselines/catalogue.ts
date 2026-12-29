import { menus } from '../../../apps/web/src/navigation/entries.ts';

// FM-113 reference order. Keep the three extra Web routes separate from the design count.
const files: Record<string,string> = {
  "DT": "I0aEQqt9iP4GguDhPQSEhW",
  "B": "EvXldtFdiXMDDzQD4T1WkB",
  "C": "W3mHI4t48rKn5o4AT23qw0",
  "M": "kCbYqKO8ZR1PgwUPIE1OaZ"
};
const frames = [
  ['DT-01', '新建对话', 'Electron', '31:45', '31:46'],
  ['DT-08', '工作区', 'Electron', '31:218', '31:219'],
  ['DT-02', 'Personal Agent', 'Electron', '31:68', '31:69'],
  ['DT-03', 'OA 审批', 'Electron', '31:109', '31:110'],
  ['DT-04', '发票', 'Electron', '31:164', '31:165'],
  ['DT-05', '原件工作台', 'Electron', '31:199', '31:200'],
  ['DT-06', '处理历史', 'Electron', '31:202', '31:203'],
  ['DT-07', '深度研究', 'Electron', '31:205', '31:206'],
  ['DT-14', '长期记忆', 'Electron', '31:318', '31:319'],
  ['DT-09', '模型', 'Electron', '31:255', '31:256'],
  ['DT-10', '评测', 'Electron', '31:266', '31:267'],
  ['DT-11', '提示词', 'Electron', '31:283', '31:284'],
  ['DT-12', '技能', 'Electron', '31:294', '31:295'],
  ['DT-13', '扩展', 'Electron', '31:303', '31:304'],
  ['B-01', '工作台', '/b/home', '24:45', '24:46'],
  ['B-02', '资料库', '/b/library', '24:64', '24:65'],
  ['B-03', '发票台账', '/b/invoices', '24:69', '24:70'],
  ['B-04', '批量事项', '/b/work', '24:94', '24:95'],
  ['B-05', 'OA 审批', '/b/oa', '24:127', '24:128'],
  ['B-06', '深度研究', '/b/research', '24:182', '24:183'],
  ['B-07', '工作区', '/b/workspace', '24:195', '24:196'],
  ['B-08', '运行透视', '/b/runs', '24:226', '24:227'],
  ['B-14', '长期记忆', '/b/memory', '24:294', '24:295'],
  ['B-09', '模型', '/b/models', '24:231', '24:232'],
  ['B-10', '评测', '/b/evaluation', '24:242', '24:243'],
  ['B-11', '提示词', '/b/prompts', '24:259', '24:260'],
  ['B-12', '技能', '/b/skills', '24:270', '24:271'],
  ['B-13', '扩展', '/b/extensions', '24:279', '24:280'],
  ['C-01', '我的待办', '/c/todos', '25:37', '25:38'],
  ['C-02', '我的事项', '/c/matters', '25:56', '25:57'],
  ['C-04', '票据复核', '/c/review', '25:124', '25:125'],
  ['C-05', '补充材料', '/c/supplement', '25:147', '25:148'],
  ['C-09', '处理结果', '/c/result', '25:205', '25:206'],
  ['C-03', 'OA 审批', '/c/oa', '25:59', '25:60'],
  ['C-06', '工作区', '/c/workspace', '25:156', '25:157'],
  ['C-07', '深度研究', '/c/research', '25:187', '25:188'],
  ['C-08', '运行记录', '/c/history', '25:200', '25:201'],
  ['C-10', '长期记忆', '/c/memory', '25:208', '25:209'],
  ['M-01', '待办', '/mobile/todos', '24:48', '24:49'],
  ['M-02', '发票台账', '/mobile/invoices', '24:53', '24:54'],
  ['M-03', '资料库', '/mobile/library', '24:56', '24:57'],
  ['M-04', '我的事项', '/mobile/matters', '24:61', '24:62'],
  ['M-06', '处理', '/mobile/process', '24:129', '24:130'],
  ['M-07', '原件', '/mobile/original', '24:160', '24:161'],
  ['M-05', 'OA 审批', '/mobile/oa', '24:64', '24:65'],
  ['M-08', '工作区', '/mobile/workspace', '24:163', '24:164'],
  ['M-09', '深度研究', '/mobile/research', '24:194', '24:195'],
  ['M-10', '运行透视', '/mobile/runs', '24:207', '24:208'],
  ['M-11', '结果', '/mobile/result', '24:212', '24:213'],
  ['M-12', '长期记忆', '/mobile/memory', '24:215', '24:216'],
  ['M-13', '技能', '/mobile/skills', '24:230', '24:231'],
  ['M-14', '助手', '/mobile/assistant', '24:239', '24:240'],
  ['M-15', '我的', '/mobile/account', '24:242', '24:243'],
] as const;

export const scenes = frames.map(([id,title,path,light,dark]) => ({
  id, title, path, fileKey:files[id.split('-')[0]!]!, light, dark
}));
export const webRoutes = Object.entries(menus).flatMap(([surface,entries]) =>
  entries.map(({key,label}) => ({path:'/'+surface+'/'+key, label, surface})));

export type ClaimReading = { id:string; amount:string; visible:boolean; unobstructed:boolean };
export function checkClaims(rows:ClaimReading[], errorVisible:boolean) {
  const failures:string[] = [];
  if (!errorVisible) failures.push('missing warning');
  for (const [index,id] of ['FM-240','FM-231'].entries()) {
    const row=rows[index];
    if (!row || row.id!==id) failures.push('wrong application');
    if (row?.amount!=='¥1,286.00') failures.push('wrong amount');
    if (!row?.visible || !row.unobstructed) failures.push('blocked control');
  }
  return failures;
}
