import { expect, test } from 'bun:test';
import { existsSync, readFileSync } from 'node:fs';
import { createWebApi } from '../../apps/web-api/src/entry.ts';
import { menus } from '../../apps/web/src/navigation/entries.ts';
import { baselineErrors } from '../support/finance-scenarios.ts';

const read = (file: string) => readFileSync(file, 'utf8');
type Contract = {
  screens: {scene: string; file: string; frames: string[]; entry: string; state: string; label: string;
    owner: number; actor: string; source: string[]; revoke: string; proof: string; accept: string; problem: string}[];
  merged: [string, string, string, string][];
  api: {id: string; action: string; method: string; path: string; actor: string; handler: string;
    scenes: string[]; primary: string; assert: string}[];
  ipc: {name: string; command: string; scene: string}[];
  demo: {action: string; contract: string | null}[];
};
const map: Contract = JSON.parse(read('docs/verification/issue-FM-080/scope-gate/windows-20261228/contracts.json'));
const prototypes: {key:string; frames:string[][]}[] = JSON.parse(read(
  'docs/verification/issue-FM-079/prototype-coverage/windows-20261228/frames.json'));
const routes = read('docs/verification/issue-FM-078/entry-coverage/windows-20261228/results.md');
const catalogue = read('docs/verification/issue-FM-077/reference-catalogue/windows-20261228/results.md');
const preload = read('apps/desktop/preload/index.ts');
const history = read('docs/architecture/issue-dag.html').split(/\r?\n/)
  .filter(line => line.startsWith('{"id":')).map(line => JSON.parse(line.replace(/,$/, '')) as {
    contract:{web:{operation:string;method:string;path:string;access:string}[]; ipc:{name:string;command:string}[]}
  });
const operations = history.flatMap(item => item.contract.web);
const channels = history.flatMap(item => item.contract.ipc);

function inspect(input: Contract) {
  const errors: string[] = [];
  const scenes = new Map(input.screens.map(s => [s.scene, s]));
  const frames = new Map(prototypes.flatMap(p => p.frames.map(f => [p.key + '/' + f[0], f] as const)));
  const entries = new Set<string>();
  for (const screen of input.screens) {
    const {scene, actor, entry, owner, source, proof, file} = screen;
    if (!actor || !screen.revoke || !screen.problem || !screen.accept) errors.push('access ' + scene);
    if (!source.length || source.some(f => !existsSync(f))) errors.push('source ' + scene);
    if (owner < 91 || owner > 104 || !proof.startsWith('FM-' + String(owner).padStart(3,'0') + '-TC-')) errors.push('owner ' + scene);
    if (entries.has(entry)) errors.push('duplicate ' + entry);
    entries.add(entry);
    const group = scene.split('-')[1];
    for (const [i, id] of screen.frames.entries()) {
      const frame = frames.get(file + '/' + id);
      if (!frame || !frame[1].startsWith(group + ' ') || !frame[3].startsWith(i % 2 ? '深色' : '浅色')) errors.push(scene + ' → ' + id);
    }
    if (screen.frames.length !== 4) errors.push('themes ' + scene);
    if (entry.startsWith('/')) {
      const row = routes.split('\n').find(line => line.startsWith('| ' + entry + ' |'));
      if (!row || row.includes(' | 占位 |') !== (screen.state === '占位')) errors.push('mount ' + entry);
    }
  }
  for (const [entry, scene, id] of input.merged) {
    const target = scenes.get(scene);
    if (!target || !frames.has(target.file + '/' + id) || entries.has(entry)
        || !routes.includes('| ' + entry + ' |')) errors.push('alias ' + entry);
    entries.add(entry);
  }
  for (const [surface, menu] of Object.entries(menus)) {
    for (const {key} of menu) {
      const url = '/' + surface + '/' + key;
      if (!entries.has(url)) errors.push('route ' + url);
    }
  }
  for (const item of input.demo) if (item.contract !== null) errors.push('demo ' + item.action);
  for (const op of operations) {
    const records = input.api.filter(row => row.id === op.operation);
    if (records.length !== 1) { errors.push('ownership ' + op.operation); continue; }
    const item = records[0];
    if (item.scenes.filter(id => id === item.primary).length !== 1 || item.scenes.some(id =>
        id === 'identity' ? !op.operation.startsWith('FM-008.') : !scenes.has(id))
        || item.method !== op.method || item.path !== op.path || item.actor !== op.access
        || !item.assert || !existsSync(item.handler)) errors.push('contract ' + op.operation);
  }
  for (const {name,command} of [...channels, {name:'approvalQuery',command:'flowmate:approval-query'}]) {
    const rows = input.ipc.filter(row => row.command === command);
    if (rows.length !== 1 || name !== rows[0].name || !scenes.has(rows[0].scene)
        || !preload.includes(name.split('.').at(-1)!)
        || !(preload.includes(command) || preload.includes(command.slice('flowmate:'.length).replaceAll('-', '_')))) {
      errors.push('bridge ' + command);
    }
  }
  return errors;
}

test('W10 maps the reference catalogue to authorized frames, routes, handlers and proof', () => {
  expect(catalogue).toContain('S98');
  expect(catalogue).toContain('S102');
  for (const [prefix, surface] of [['DT','desktop'],['B','b'],['C','c'],['M','mobile']] as const) {
    const labels = map.screens.filter(s => s.scene.startsWith(prefix + '-')).map(s => s.label);
    const ids = Array.from({length:103}, (_, i) => i + 1);
    if (surface === 'desktop' || surface === 'b') ids.push(10235);
    expect(baselineErrors(surface, labels, ids.map(id => 'S' + id + ' · 2 条消息'))).toEqual([]);
  }
  expect(new Set(map.screens.map(s => s.scene)).size).toBe(53);
  expect(map.merged).toHaveLength(3);
  expect(operations).toHaveLength(132);
  expect(map.api).toHaveLength(operations.length);
  expect(map.api.filter(op => op.path.startsWith('/api/v2/'))).toHaveLength(22);
  expect(inspect(map)).toEqual([]);
});

test('demo writes, missing IPC, missing revocation and duplicate owners block the gate', () => {
  const copy = structuredClone(map);
  copy.demo[0].contract = 'POST /approve';
  copy.ipc = copy.ipc.filter(row => row.name !== 'approvalQuery');
  copy.screens.find(row => row.scene === 'C-03')!.revoke = '';
  copy.api.push(copy.api.find(op => op.id === 'FM-068.03')!);
  const errors = inspect(copy);
  expect(errors).toContain('demo 审批通过');
  expect(errors).toContain('bridge flowmate:approval-query');
  expect(errors).toContain('access C-03');
  expect(errors).toContain('ownership FM-068.03');
  expect(inspect(map)).toEqual([]);
});

test('the real Web dispatcher isolates OA writes, original files and inbox reads after revocation', async () => {
  const origin = 'https://workspace.test';
  let active = true;
  const calls: string[] = [];
  const observe = (name: string) => async (request: Request) => {
    calls.push(name);
    return new Response(null, {status: request.headers.has('Cookie') ? 500 : 204});
  };
  const api = createWebApi({ origin, audit() {}, operations: {async lookupOperation(){return null;}, async waitForChange(){}},
    source: {
      async lookup() {return {orgId:'test',userId:'member',csrf:'fixture',expiresAt:new Date(Date.now()+60000).toISOString()};},
      async membership() {return active ? {orgId:'test',roles:['applicant']} : null;},
      async memberships(){return {items:[],next:null};}, async redeem(){return null;}, async rotate(){return null;}, async revoke(){},
    },
    business:observe('business'),workspace:observe('workspace'),
    approvals:{workspaceId:'demo',allowed:actor=>actor.orgId==='test',drafts:observe('drafts'),history:observe('history'),
      connections:observe('connections'),operations:observe('operations'),reconcile:observe('reconcile')},
  });
  for (const operation of map.api.filter(o => o.path.startsWith('/api/v2/') || ['FM-014.01','FM-021.01'].includes(o.id))) {
    const url = origin + operation.path.replace('{workspaceId}','demo').replace(/\{[^}]+\}/g,'1');
    const send = (csrf: string) => api(new Request(url,{method:operation.method,
      headers:{origin,Cookie:'__Host-flowmate=fixture','X-Flowmate-CSRF':csrf}}));
    const before = calls.length;
    if (operation.method !== 'GET') expect((await send('invalid')).status, operation.id).toBe(403);
    expect((await send('fixture')).status, operation.id).toBe(204);
    const handler = operation.handler.split('/').at(-1)!.split('.')[0];
    const expected = operation.path.startsWith('/api/v1/') ? 'business' : handler === 'invoices' ? 'workspace' : handler;
    expect(calls.at(-1), operation.id).toBe(expected);
    active = false;
    expect((await send('fixture')).status, operation.id).toBe(401);
    expect(calls.length, operation.id).toBe(before + 1);
    active = true;
  }
});
