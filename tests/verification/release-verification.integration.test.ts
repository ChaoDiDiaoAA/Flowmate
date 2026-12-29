import {test,expect} from 'bun:test';
import {existsSync,readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {surfaceTasks,previousPlaceholders} from '../journeys/release-coverage/surface-matrix.ts';
import {releaseCheck} from '../journeys/release-coverage/evidence.ts';
import {scenes,webRoutes} from '../visual/surface-baselines/catalogue.ts';

test('the approved increment has its own graph, units, acceptance criteria and route coverage',()=>{
  const prior=new Set<number>();
  const ids=new Set<number>();
  for(const row of surfaceTasks){
    expect(prior.has(row.id)).toBe(false);
    expect(row.owner.trim()).toBeTruthy();
    expect(row.deps.every(id=>prior.has(id))).toBe(true);
    expect(new Set(row.deps).size).toBe(row.deps.length);
    expect(row.githubNumber).toBe(row.id+142);
    ids.add(row.githubNumber);
    prior.add(row.id);
  }
  expect(ids.size).toBe(36);
  expect(surfaceTasks.map(r=>r.id)).toEqual(Array.from({length:36},(_,i)=>i+77));
  expect(surfaceTasks.reduce((sum,row)=>sum+row.deps.length,0)).toBe(50);
  expect(Array.from(new Set(surfaceTasks.map(r=>r.wave)))).toEqual([10,11,12,13,14,15,16,17]);
  for(const [key,total] of [['units',72],['ac',72],['tc',144]] as const){
    expect(surfaceTasks.reduce((sum,row)=>sum+row[key],0)).toBe(total);
  }
  expect(scenes).toHaveLength(53);
  expect(webRoutes).toHaveLength(42);
  expect(new Set(previousPlaceholders).size).toBe(26);
  for(const path of previousPlaceholders)expect(webRoutes.some(route=>route.path===path)).toBe(true);
  expect(releaseCheck([],'isolated',[])('current',[]).outcome).toBe('blocked');
});

// The public checkout can carry the approved matrix without a local planning workspace.
const planningPresent=existsSync('docs/plans/v2.2/FM-077-PLAN.md')||
  readFileSync('docs/architecture/issue-dag.html','utf8').includes('{"source":"issue"');
test.skipIf(!planningPresent&&process.env.FM_APPROVED_PLANS!=='1')('a mounted planning workspace must match every approved task and its original plan',()=>{
  const base='docs/architecture';
  const graph=readFileSync(resolve(base,'issue-dag.html'),'utf8').split(/\r?\n/)
    .filter(line=>line.trimStart().startsWith('{"source":"issue"')).map(line=>JSON.parse(line.trim().replace(/,$/,'')));
  const develop=readFileSync(resolve(base,'DEVELOP.md'),'utf8');
  expect(graph).toHaveLength(surfaceTasks.length);
  for(const approved of surfaceTasks){
    const row=graph.find(task=>task.id===approved.id);
    const {units,ac,tc,...task}=approved;
    expect(row).toMatchObject(task);
    expect(row.plan).toMatchObject({units,ac,tc});
    const id='FM-'+String(row.id).padStart(3,'0');
    const issue=readFileSync(resolve('docs',row.path),'utf8');
    const plan=readFileSync(resolve(base,row.plan.file),'utf8');
    for(const text of [issue,plan,develop])expect(text.includes('/issues/'+row.githubNumber)).toBe(true);
    expect(develop.includes(id+'-PLAN.md')).toBe(true);
    expect((plan.match(/^### U\d+/gm)??[]).length).toBe(units);
    for(const [kind,count] of [['AC',ac],['TC',tc]] as const){
      const matches=plan.match(new RegExp('^\\| '+id+'-'+kind+'-\\d+','gm'))??[];
      expect(new Set(matches).size).toBe(count);
    }
    if(approved.id!==112){
      expect(row.state).toBe('已交付');
      expect(row.pr).toBeGreaterThan(0);
      expect(row.result).toContain('issue-'+id+'/');
      expect(readFileSync(resolve(base,row.result),'utf8').includes(id)).toBe(true);
    }
  }
});
