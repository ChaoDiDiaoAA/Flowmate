import { expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';

// Each action is an ON_CLICK. N navigates, O opens an overlay, S swaps it,
// C closes it, B goes back and U opens another file at an explicit start.
type Frame = [id: string, section: string, group: string, name: string, actions: string];
type Prototype = { key: string; starts: string[]; frames: Frame[] };
const snapshot: Prototype[] = JSON.parse(readFileSync(
  'docs/verification/issue-FM-079/prototype-coverage/windows-20261228/frames.json', 'utf8'));
const businessGroup = /^(业务流程 · |连接管理 · 独立管理员情景|工作区访问与恢复|送审进度与版本回查|补料回执与待办更新)/;
const path = (file: string, id: string) => file + '/' + id;

function inspect(files: Prototype[]) {
  const frames = new Map<string, Frame>();
  const edges = new Map<string, string[]>();
  const ordinary = new Set<string>();
  const all = new Set<string>();
  const errors: string[] = [];
  const starts = new Map(files.map(file => [file.key, file.starts[0]]));
  const phone = files[3];
  const previewTargets = new Set(phone.frames.filter(frame =>
    ['浅色 · 16 全部功能', '浅色 · 11 结果', '浅色 · 14 助手', '浅色 · 15 我的'].includes(frame[3])
  ).map(frame => path(phone.key, frame[0])));
  let actions = 0;
  for (const file of files) {
    for (const frame of file.frames) {
      const [id, section, group, name] = frame;
      const source = path(file.key, id);
      if (!section || !group || !name || frames.has(source)) errors.push('Invalid frame ' + source);
      frames.set(source, frame);
    }
    for (const id of file.starts) {
      const start = path(file.key, id);
      all.add(start);
      if (!frames.has(start)) errors.push('Missing start ' + start);
      if (!frames.get(start)?.[2].includes('独立管理员')) ordinary.add(start);
    }
  }
  for (const file of files) {
    for (const [id, , , title, steps] of file.frames) {
      const source = path(file.key, id);
      const targets: string[] = [];
      edges.set(source, targets);
      for (const step of steps.split(' ').filter(Boolean)) {
        actions++;
        if (step === 'B' || step === 'C') continue;
        const [key, node, start] = step.slice(1).split('/');
        const external = step.startsWith('U');
        const target = external ? path(key, node) : path(file.key, key);
        const preview = title === '辅助 · 11 手机视口' && previewTargets.has(target);
        const valid = external
          ? node === start && key !== file.key && (starts.get(key) === node || preview)
          : /^[NOS]\d+:\d+$/.test(step);
        if (!frames.has(target) || !valid) {
          errors.push(source + ' → ' + step);
        }
        targets.push(target);
      }
    }
  }
  for (const reachable of [all, ordinary]) {
    for (const from of reachable) {
      for (const to of edges.get(from) ?? []) {
        if (reachable === ordinary && frames.get(to)?.[2].includes('独立管理员')) errors.push(from + ' → admin ' + to);
        reachable.add(to);
      }
    }
  }
  for (const key of frames.keys()) if (!all.has(key)) errors.push('Unreachable ' + key);
  for (const file of files) {
    const oa = frames.get(path(file.key, file.starts[3]));
    const find = (title: string) => file.frames.find(frame => frame[3] === '浅色 · ' + title)!;
    const requireStep = (frame: Frame, step: string) => {
      if (!frame[4].split(' ').includes(step)) errors.push(path(file.key, frame[0]) + ' missing ' + step);
    };
    if (oa?.[3].includes('OA 审批')) {
      const finance = file.frames.some(frame => frame[2].includes('独立管理员'));
      if (finance) {
        const verify = find('核验原单');
        requireStep(oa, 'O' + verify[0]);
        requireStep(verify, 'C');
      } else {
        const flow = ['南京项目住宿报销', '补充住宿明细', '补件已保存', '核对修订版本', '修订申请已受理', '修订申请已送达'].map(find);
        requireStep(oa, 'O' + flow[0][0]);
        for (let i = 1; i < flow.length; i++) requireStep(flow[i-1], 'S' + flow[i][0]);
        requireStep(flow.at(-1)!, 'N' + find('新版本 · 审批中')[0]);
        requireStep(flow.at(-1)!, 'S' + find('S102 原版记录')[0]);
      }
    } else errors.push('Missing OA start ' + file.key);
  }
  return { errors, actions };
}

test('four prototypes preserve scoped frame ownership, starts and OA transitions', () => {
  expect(new Set(snapshot.map(file => file.key)).size).toBe(4);
  expect(snapshot.map(file => {
    const business = file.frames.filter(frame => businessGroup.test(frame[2])).length;
    return [file.frames.length - business, business, new Set(file.starts).size];
  })).toEqual([[64,282,6], [62,254,6], [51,196,5], [67,218,5]]);
  expect(inspect(snapshot)).toEqual({ errors: [], actions: 9996 });
});

test('a broken external destination, lost revision return and admin shortcut identify the source', () => {
  const copy = structuredClone(snapshot);
  const [desktop, , , phone] = copy;
  const from = desktop.frames.find(f => f[4].includes('U' + phone.key + '/'))!;
  // The destination exists, but it is the revision result instead of the start.
  const broken = 'U' + phone.key + '/32:396/32:396';
  from[4] = from[4].replace(new RegExp('U' + phone.key + '/[^ ]+'), broken);
  const delivered = phone.frames.find(f => f[0] === '24:94')!;
  delivered[4] = delivered[4].replaceAll('N32:396', 'N24:64');
  const home = desktop.frames.find(f => f[0] === desktop.starts[2])!;
  home[4] += ' N' + desktop.starts[4];
  const { errors } = inspect(copy);
  expect(errors).toContain(path(desktop.key, from[0]) + ' → ' + broken);
  expect(errors).toContain(path(phone.key, delivered[0]) + ' missing N32:396');
  expect(errors).toContain(path(desktop.key, home[0]) + ' → admin ' + path(desktop.key, desktop.starts[4]));
  expect(inspect(snapshot).errors).toEqual([]);
});
