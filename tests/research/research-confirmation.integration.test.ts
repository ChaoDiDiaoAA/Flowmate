import {expect,test} from 'bun:test';
import {Database} from 'bun:sqlite';
import {createDatabaseCoordinator} from '../../packages/core/src/storage/write-coordinator.ts';
import {installResearchReview} from '../../packages/core/src/research/workflow.ts';
import {createResearchPlans} from '../../apps/web-api/src/research-plans/handler.ts';

const author={orgId:'team',userId:'researcher',roles:['researcher']};
const documents=[{id:1,version:'v1'},{id:2,version:'v1'},{id:3,version:'policy-1'}];
const proposal={question:'核对两张票据的税额',documents,web:false};
const edit={steps:['核对政策','对照票面'],documents,web:true};

function fixture(){
  const file=new Database(':memory:');
  installResearchReview(file);
  file.exec('CREATE TABLE accepted_runs(id INTEGER PRIMARY KEY, plan_id INTEGER NOT NULL UNIQUE)');
  const database=createDatabaseCoordinator(file);
  const active=new Map(documents.map(d=>[d.id,d.version]));
  const route=createResearchPlans({database,allowed:(_db,user,doc)=>user.userId===author.userId&&
    user.orgId===author.orgId&&active.get(doc.id)===doc.version,
    admit:(db,_user,plan)=>Number(db.query('INSERT INTO accepted_runs(plan_id) VALUES(?)').run(plan.planId).lastInsertRowid)});
  const call=(path:string,method='GET',body?:unknown,key='trial',rev=1,user=author)=>route(new Request(
    'https://localhost/api/v1/research'+path,{method,headers:{'Content-Type':'application/json','If-Match':'"'+rev+'"',
      'Idempotency-Key':key},body:JSON.stringify(body)}),user);
  return {database,call,route,active,runs:()=>database.read(sql=>sql.all('SELECT * FROM accepted_runs'))};
}
test('two windows cannot confirm an obsolete or revoked plan or enqueue it twice',async()=>{
  const {database,call,active,runs}=fixture();
  try{
    const start=await call('','POST',proposal,'one');
    expect(start.status).toBe(201);
    const first=await start.json(),path='/'+first.researchId+'/plan';
    expect(await (await call('','POST',proposal,'one')).json()).toEqual(first);
    expect((await call('','POST',{...proposal,web:true},'one')).status).toBe(409);
    expect((await call('','POST',{...proposal,documents:[]},'empty')).status).toBe(422);
    expect((await call(path,'GET',undefined,'read',1,{...author,userId:'other'})).status).toBe(404);
    expect((await call(path,'GET',undefined,'read',1,{...author,orgId:'other'})).status).toBe(404);
    const update=()=>call(path,'PATCH',edit,'revise',first.revision);
    const current=await (await update()).json();
    expect(current.revision).toBe(first.revision+1);
    const summary={researchId:first.researchId,planId:current.planId,revision:current.revision};
    expect(await (await call('')).json()).toEqual({items:[{...summary,question:proposal.question,confirmed:false,sourceCount:3}],next:null});
    const list=(user:typeof author)=>call('','GET',undefined,'list',1,user).then(response=>response.json());
    expect(await list({...author,roles:['applicant']})).toEqual({items:[summary],next:null});
    expect((await list({...author,userId:'another'})).items).toEqual([]);
    expect((await list({...author,orgId:'another'})).items).toEqual([]);
    expect((await call('?cursor=1&cursor=2')).status).toBe(422);
    expect(await (await update()).json()).toEqual(current);
    expect((await call(path,'PATCH',{...edit,web:false},'revise',first.revision)).status).toBe(409);
    expect((await call(path,'PATCH',edit,'late',first.revision)).status).toBe(412);
    const confirm=(plan:typeof first,key:string,user=author)=>call(path+'/confirm','POST',{planId:plan.planId},key,plan.revision,user);
    expect((await confirm(first,'stale')).status).toBe(412);
    expect((await confirm(current,'denied',{...author,roles:['applicant']})).status).toBe(404);
    active.delete(2);
    expect((await list(author)).items).toEqual([]);
    expect((await confirm(current,'revoked')).status).toBe(404);
    active.set(2,'v2');
    expect((await confirm(current,'replaced')).status).toBe(404);
    expect(await runs()).toEqual([]);
    active.set(2,'v1');
    expect(await (await call(path)).json()).toMatchObject({...edit,planId:current.planId});
    const [a,b]=await Promise.all([confirm(current,'confirm'),confirm(current,'confirm')]);
    expect([a.status,b.status]).toEqual([202,202]);
    expect(await a.json()).toEqual(await b.json());
    expect((await confirm(current,'new-key')).status).toBe(409);
    expect(await runs()).toHaveLength(1);
    active.delete(3);
    expect((await confirm(current,'confirm')).status).toBe(404);
    expect((await call(path)).status).toBe(404);
  }finally{await database.close();}
});

test('the editor cancels and reorders locally, blocks a stale tab and keeps a phone read-only',async()=>{
  const {chromium}=await import('playwright');
  const {call,database,route,runs}=fixture();
  const saved=await (await call('','POST',proposal,'session')).json();
  const steps=Array.from({length:97},(_,i)=>'材料核验 '+(i+1));
  expect((await call('/'+saved.researchId+'/plan','PATCH',{...edit,web:false,steps},'long')).status).toBe(200);
  const src=`import {createRoot} from 'react-dom/client';
    import {ResearchPlan} from './apps/web/src/research-plan/plan-editor.tsx';
    createRoot(document.querySelector('main')).render(<ResearchPlan scope="synthetic" csrf="trial"
      documents={${JSON.stringify(documents)}} canConfirm={location.pathname!=='/phone'} researchId={${saved.researchId}}/>);`;
  const build=await Bun.build({entrypoints:['./research.tsx'],files:{'./research.tsx':src},target:'browser',
    define:{'process.env.NODE_ENV':'"production"'},minify:true});
  if(!build.success)throw Error('research client build failed');
  const script=await build.outputs.find(f=>f.path.endsWith('.js'))!.text();
  const css=await build.outputs.find(f=>f.path.endsWith('.css'))!.text();
  let writes=0;
  const server=Bun.serve({hostname:'127.0.0.1',port:0,fetch(req){
    const path=new URL(req.url).pathname;
    if(path==='/client.js')return new Response(script,{headers:{'Content-Type':'text/javascript'}});
    if(!path.startsWith('/api/'))return new Response('<meta charset="utf-8"><meta name="viewport" content="width=device-width"><style>'+css+
      '</style><main></main><script src="/client.js"></script>',{headers:{'Content-Type':'text/html'}});
    if(req.method!=='GET'){
      if(req.headers.get('origin')!==server.url.origin||req.headers.get('X-Flowmate-CSRF')!=='trial')return new Response(null,{status:403});
      writes++;
    }
    const phone=req.headers.get('X-Test-Surface')==='phone';
    return route(req,phone?{...author,roles:['applicant']}:author);
  }});
  const browser=await chromium.launch({channel:'chrome'});
  try{
    const original=await browser.newPage({viewport:{width:1440,height:900}});
    const editor=await browser.newPage({viewport:{width:1280,height:800}});
    for(const page of [original,editor]){
      page.setDefaultTimeout(6000);
      await page.goto(server.url.href);
      await page.getByText('确认并开始').waitFor();
    }
    const first=editor.locator('ol li').first();
    await first.getByText('下移').press('Enter');
    expect(await first.textContent()).toContain('材料核验 2');
    await editor.getByText('取消修改').click();
    await editor.getByText('确认并开始').waitFor();
    expect(await first.textContent()).toContain('材料核验 1');
    expect(writes).toBe(0);
    const samples=await editor.evaluate(async()=>{
      const source=document.querySelector('ul')!;
      let mutations=0;
      const observer=new MutationObserver(records=>{mutations+=records.length;});
      observer.observe(source,{childList:true,subtree:true,characterData:true});
      const timings=[];
      for(let i=0;i<21;i++){
        const start=performance.now();
        (document.querySelector('ol li button:last-child') as HTMLButtonElement).click();
        await new Promise<void>(done=>requestAnimationFrame(()=>done()));
        timings.push(Math.round((performance.now()-start)*1000));
      }
      observer.disconnect();
      return {timings,mutations,retained:source===document.querySelector('ul')};
    });
    expect(samples.mutations).toBe(0);
    expect(samples.retained).toBe(true);
    console.log('97 steps, microseconds',JSON.stringify(samples.timings));
    expect(await runs()).toHaveLength(0);
    await editor.getByText('保存新版').click();
    await editor.getByText(/版本 3/).waitFor();
    await original.getByText('确认并开始').click();
    await original.getByText(/计划已变化/).waitFor();
    expect(await runs()).toHaveLength(0);
    await editor.route('**/confirm',async r=>{await r.fetch();await r.abort();},{times:1});
    await editor.getByText('确认并开始').click();
    await editor.getByRole('button',{name:'按原请求重试',exact:true}).click();
    await editor.getByText('已受理运行 1').waitFor();
    expect(await runs()).toHaveLength(1);
    await original.getByText('刷新计划').click();
    await original.getByText('此版本已受理').waitFor();
    expect(await original.getByText('确认并开始').count()).toBe(0);
    for(const width of [390,360]){
      const phone=await browser.newPage({viewport:{width,height:800},hasTouch:true,isMobile:true,extraHTTPHeaders:{'X-Test-Surface':'phone'}});
      phone.setDefaultTimeout(5000);
      await phone.goto(new URL('/phone',server.url).href);
      await phone.getByText('只读摘要').waitFor();
      expect(await phone.getByText('确认并开始').count()).toBe(0);
      expect(await phone.getByText(/材料核验/).count()).toBe(0);
      expect(await phone.evaluate(()=>document.body.scrollWidth<=innerWidth)).toBe(true);
      await phone.close();
    }
  }finally{await browser.close();server.stop(true);await database.close();}
},45000);
