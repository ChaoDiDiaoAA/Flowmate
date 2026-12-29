import {test,expect} from '@playwright/test';
import {readFileSync,readdirSync,writeFileSync,existsSync} from 'node:fs';
import {resolve} from 'node:path';
import {execFileSync} from 'node:child_process';
import {reviewServer} from '../visual/surface-baselines/review-server.ts';
import {webRoutes} from '../visual/surface-baselines/catalogue.ts';
import {previousPlaceholders} from './release-coverage/surface-matrix.ts';
import {approvalState} from '../../packages/contracts/src/oa-state.ts';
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

test('the product replaces all former placeholders and keeps nine approval states separate',async({browser},info)=>{
  test.setTimeout(120000);
  const states=['DRAFT','QUEUED','SENDING','PENDING','UNKNOWN','HOLD','APPROVED','REJECTED','CANCELED'];
  const labels=['草稿','等待发送','发送中','审批中','待查原单','待核验','已通过','已驳回','已撤回'];
  expect(approvalState.options).toEqual(states);
  const rows=states.map((state,i)=>({
    claimId:'FM-'+(300+i),sessionId:'S'+(300+i),workId:String(300+i),invoiceId:String(91+i),
    provider:'feishu',revision:2,stateSeq:2,state,purpose:'差旅核对 '+i,amountMinor:128600,
    instanceId:'FS-'+(300+i),checkedAt:'2026-12-03T08:00:00Z',
  }));
  const required:Requirement[]=[];
  const receipts:Receipt[]=[];
  const visited:string[]=[];
  const errors:string[]=[];
  const server=await reviewServer();
  try{
    for(const surface of ['b','c','mobile'] as const){
      server.select(surface);
      const mobile=surface==='mobile';
      const page=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1440,height:930},
        isMobile:mobile,hasTouch:mobile,deviceScaleFactor:mobile?2:1});
      page.setDefaultTimeout(7000);
      page.on('pageerror',error=>errors.push(error.message));
      const prior=webRoutes.filter(r=>r.surface===surface&&previousPlaceholders.includes(r.path));
      const role=surface==='b'?'finance':'applicant';
      const requirement:Requirement={key:'FM-112/'+surface,role,surface,kind:'live'};
      required.push(requirement);
      try{
        for(const {path,label} of prior){
          await page.goto(server.origin+path);
          await page.getByRole('heading',{level:1,name:label,exact:true}).waitFor();
          const content=page.locator('.work-content');
          await expect(content).not.toContainText(/此功能尚未接入|当前工作区没有可用的办理权限/);
          await expect(content.locator(':is(button,input,select):enabled:visible').first(),path).toBeVisible();
          visited.push(path);
        }
        await page.route('**/oa/claims*',route=>{
          const request=route.request();
          if(request.method()!=='GET'||new URL(request.url()).origin!==server.origin){
            errors.push(surface+' issued an unexpected approval request');
            return route.abort();
          }
          const view=surface==='b'?'finance':'personal';
          if(request.headers()['x-flowmate-view']!==view)errors.push(surface+' used the wrong approval scope');
          return route.fulfill({json:{items:rows,next:null}});
        });
        await page.goto(server.origin+'/'+surface+'/oa');
        for(const [i,row] of rows.entries()){
          const control=page.locator('[data-claim="'+row.claimId+'"]');
          await expect(control).toContainText(row.claimId);
          await expect(control.locator('[data-state="'+row.state+'"]')).toHaveText(labels[i]!);
        }
        await expect(page.locator('[data-claim]')).toHaveCount(9);
        if(surface!=='b')await expect(page.getByRole('button',{name:'核验原单'})).toHaveCount(0);
        const path=info.outputPath(surface+'-states.png');
        const bytes=await page.screenshot({path,scale:'css'});
        receipts.push({...requirement,version,tenant:'team',path,bytes,exitCode:0,
          verified:true,cleaned:false,executed:prior.length+rows.length});
      }finally{await page.close()}
    }
    expect(visited.sort()).toEqual([...previousPlaceholders].sort());
    expect(errors).toEqual([]);
    expect(server.writes).toEqual([]);
  }finally{await server.stop()}
  for(const receipt of receipts)receipt.cleaned=true;
  const paths=receipts.map(row=>row.path);
  const validate=(items:Receipt[])=>releaseCheck(required,'team',items)(version,paths);
  expect(validate(receipts)).toMatchObject({outcome:'clean',covered:3});
  for(const invalid of [{executed:0},{cleaned:false},{role:'applicant'},{version:'previous'}]){
    const sample=receipts.map(row=>row.surface==='b'?{...row,...invalid}:row);
    expect(validate(sample).missing).toEqual(['FM-112/b']);
  }
  const first=receipts[0]!;
  try{
    writeFileSync(first.path,receipts[1]!.bytes);
    expect(validate(receipts).missing).toEqual(['FM-112/b']);
  }finally{writeFileSync(first.path,first.bytes)}
  expect(validate(receipts).outcome).toBe('clean');
  writeFileSync(info.outputPath('surface-checks.json'),JSON.stringify({version,visited,states,
    receipts:receipts.map(({bytes,path,...record})=>({...record,path:record.surface+'-states.png'}))}));
});
