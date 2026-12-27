import {test,expect} from '@playwright/test';
import {readFileSync,readdirSync,writeFileSync,existsSync} from 'node:fs';
import {resolve} from 'node:path';
import {execFileSync} from 'node:child_process';
import {showcase} from '../support/finance-scenarios.ts';
import {controlCommand} from '../../packages/contracts/src/pa-control.ts';
import {releaseCheck,type Requirement,type Receipt} from './release-coverage/evidence.ts';

test.use({channel:'chrome'});
const version=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();

test('each planned scenario has one owner and an addressable issue and plan',()=>{
  const graph=readFileSync('docs/architecture/issue-dag.html','utf8').split(/\r?\n/)
    .filter(line=>line.startsWith('{"id":')).map(line=>JSON.parse(line.replace(/,$/,'')));
  expect(graph).toHaveLength(76);
  expect(new Set(graph.map(row=>row.githubNumber)).size).toBe(76);
  const totalEdges=graph.reduce((count,row)=>count+row.deps.length,0);
  expect(totalEdges).toBe(161);
  const gates=readFileSync('docs/architecture/DEVELOP.md','utf8').match(/^\| G\d+ ·/gm);
  expect(new Set(gates).size).toBe(17);
  const totals=[0,0,0];
  for(const row of graph){
    const issue='FM-'+String(row.id).padStart(3,'0');
    const spec=readFileSync(resolve('docs',row.path),'utf8');
    expect(spec).toContain('/issues/'+row.githubNumber);
    const plan=readFileSync(resolve('docs/architecture',row.plan.file),'utf8');
    expect(plan).toContain('/issues/'+row.githubNumber);
    expect(row.owner.trim()).toBeTruthy();
    const counts=[(plan.match(/^### U\d+/gm)??[]).length,...['AC','TC'].map(key=>
      new Set(plan.match(new RegExp('^\\| '+issue+'-'+key+'-\\d+','gm'))).size)];
    expect(counts).toEqual([row.plan.units,row.plan.ac,row.plan.tc]);
    counts.forEach((value,index)=>totals[index]+=value);
    if(row.id!==49){
      expect(row.result).toContain('issue-'+issue+'/');
      const record=readFileSync(resolve('docs/architecture',row.result),'utf8');
      expect(record).toContain(issue);
    }
  }
  expect(totals).toEqual([218,959,1432]);
  const assignments=graph.flatMap(row=>row.special.map((item:{id:string;task:number})=>[item.id,item.task===row.id]));
  expect(assignments.every(entry=>entry[1])).toBe(true);
  const commands=Object.entries({C:68,F:16,W:12,M:12,D:16}).flatMap(([prefix,n])=>
    Array.from({length:n},(_,i)=>prefix+String(i+1).padStart(2,'0')));
  expect(assignments.map(entry=>entry[0]).sort()).toEqual(commands.sort());
  expect(controlCommand.options.map(x=>x.shape.type.value).sort()).toEqual(
    ['pa.describe','pa.status','pa.enable','pa.reconcile','pa.continueSelected','pa.stop'].sort());
  expect(readdirSync('resources/skills').filter(name=>existsSync('resources/skills/'+name+'/SKILL.md'))).toHaveLength(17);
});

test('the gate identifies missing, old, unauthorized and incomplete receipts',async({},info)=>{
  const expected:Requirement[]=[
    {key:'FM-022/receipt',role:'applicant',kind:'live',surface:'mobile'},
    {key:'FM-075/feishu',role:'finance',kind:'native',surface:'feishu'},
    {key:'FM-075/dingtalk',role:'finance',kind:'native',surface:'dingtalk'},
  ];
  const fixture=expected.map((item,index)=>{
    const path=info.outputPath('counterexample-'+index+'.txt');
    const bytes=Buffer.from('controlled test fixture '+index);
    writeFileSync(path,bytes);
    return {...item,version,tenant:'isolated',path,bytes,cleaned:true,executed:1,
      exitCode:0,verified:true,instance:'fixture-'+index};
  });
  const verifyRelease=releaseCheck(expected,'isolated',fixture);
  const paths=fixture.map(item=>item.path);
  expect(verifyRelease(version,paths).outcome).toBe('clean');
  expect(verifyRelease(version,[]).outcome).toBe('blocked');
  expect(verifyRelease(version,[...paths,info.outputPath('unregistered')]).outcome).toBe('changed');
  expect(releaseCheck(expected,'other',fixture)(version,paths).covered).toBe(0);
  expect(releaseCheck(expected,'isolated',[...fixture,fixture[0]])(version,paths).outcome).toBe('blocked');
  expect(verifyRelease(version,paths.slice(1)).missing).toEqual(['FM-022/receipt']);
  expect(verifyRelease('older',paths).covered).toBe(0);
  for(const change of [{cleaned:false},{tenant:'other'},{executed:0},{exitCode:1},{verified:false},
    {kind:'static' as const},{instance:''},{role:'applicant'},{surface:'mobile'}]){
    const rows:Receipt[]=[fixture[0],{...fixture[1],...change},fixture[2]];
    expect(releaseCheck(expected,'isolated',rows)(version,paths).missing).toEqual(['FM-075/feishu']);
  }
  expect(verifyRelease(version,paths,new AbortController().signal).covered).toBe(3);
  expect(verifyRelease(version,paths,AbortSignal.abort()).outcome).toBe('blocked');
});

for(const surface of ['desktop','b','c','mobile'] as const){
  test(surface+' checks the sample catalogue and rejects a substituted screenshot',async({page},info)=>{
    test.setTimeout(150000);
    page.setDefaultTimeout(6000);
    await page.setViewportSize(surface==='mobile'?{width:390,height:844}:{width:1440,height:900});
    const demo=await showcase(page,surface,info);
    const team=surface==='desktop'||surface==='b';
    const requirement={key:'FM-002/'+surface,role:team?'finance':'applicant',surface,kind:'static' as const};
    const started=performance.now();
    let receipt:Receipt;
    try{
      expect(demo.menu).toHaveLength({desktop:14,b:14,c:10,mobile:15}[surface]);
      expect(demo.rows).toHaveLength(team?104:103);
      const ids=demo.rows.map(row=>Number(/^S(\d+) ·/.exec(row)?.[1]));
      expect(ids.includes(10235)).toBe(team);
      const bindings:Record<number,string>={98:'FM-231',99:'DT-832',100:'FM-233',101:'DT-834',102:'FM-240',103:'DT-841',10235:'FM-235'};
      async function open(id:number){
        if(surface==='mobile'&&!await page.locator('.record-name').first().isVisible()){
          await page.getByRole('button',{name:'返回详情'}).click();
          await page.locator('select:has(option[value=all])').selectOption('all');
        }
        await demo.openExample(id);
      }
      for(const id of ids){
        await open(id);
        if(bindings[id])await expect(demo.pane).toContainText(bindings[id]);
      }
      await open(57);
      const previous=await demo.captureBaseline(57,'before');
      await open(98);
      const current=await demo.captureBaseline(98,'current');
      const bytes=readFileSync(current.screenshot);
      const path=info.outputPath('review.png');
      writeFileSync(path,bytes);
      receipt={...requirement,version,tenant:'demo',path,bytes,executed:ids.length,exitCode:0,verified:true,cleaned:false};
      expect(releaseCheck([requirement],'demo',[receipt])(version,[path]).outcome).toBe('blocked');
      writeFileSync(path,readFileSync(previous.screenshot));
      if(surface==='mobile')await page.getByRole('button',{name:'返回详情'}).click();
      for(const name of demo.menu){
        if(surface==='mobile'){
          await page.getByRole('button',{name:'全部功能',exact:true}).click();
          await page.locator('.commands').getByText(name,{exact:true}).click();
          await expect(page.locator('.commands')).toBeHidden();
          const content=page.locator('main.mobilemain');
          await expect(content).toBeVisible();
          await expect(content).not.toHaveText(/正在打开|加载失败|^\s*$/);
        }else{
          const entry=demo.nav(name);
          await entry.click();
          if(surface==='desktop'&&name==='新建对话'){
            const dialog=page.getByRole('dialog',{name});
            await expect(dialog).toBeVisible();
            await dialog.getByRole('button',{name:'取消',exact:true}).click();
            await expect(demo.pane.getByText('S98',{exact:true})).toBeVisible();
          }else await expect(entry).toHaveAttribute('aria-current','page');
        }
      }
    }finally{await demo.cleanup();}
    const verifyRelease=releaseCheck([requirement],'demo',[{...receipt,cleaned:true}]);
    expect(verifyRelease(version,[receipt.path]).missing).toEqual([requirement.key]);
    writeFileSync(receipt.path,receipt.bytes);
    expect(verifyRelease(version,[receipt.path]).covered).toBe(1);
    console.log(surface,'static examples',receipt.executed,'elapsed ms',Math.round(performance.now()-started));
  });
}
