import {test,expect} from 'bun:test';
import {Database} from 'bun:sqlite';
import {createDatabaseCoordinator} from '../../packages/core/src/storage/write-coordinator.ts';
import {delegationView,readOnlyChildScope} from '../../packages/core/src/subagents.ts';
import {createDelegationRoute,installDelegationReceipts} from '../../apps/web-api/src/delegation/handler.ts';

const actor={orgId:'team',userId:'owner',roles:['finance']};
const children=Array.from({length:4},(_,i)=>({
  childRunId:i+1,parentRunId:501,originToolCallId:20+i,description:'查证 '+(i+1),
  stoppedAt:i===3?null:'2026-12-26T10:00:00Z',cleanup:{stopped:i!==3},status:'completed' as const,
  cancelRequestedAt:null,output:{text:'report',privateThought:'internal'},delivery:{state:i===0?'request_observed':'pending'},
  revision:1,
}));

test('only inherited read permissions survive and an unconfirmed child keeps its slot',()=>{
  const scope=readOnlyChildScope({allowedTools:['Agent','save_invoice_candidate','read_invoice_document','bash'],
    allowedDocumentIds:[1,2],allowedArtifactIds:[4],allowedResourcePaths:['approved']},
    {allowedTools:['Agent','save_invoice_candidate','read_invoice_document'],allowedDocumentIds:[2,3],
      allowedArtifactIds:[8],allowedResourcePaths:['other']});
  expect(scope).toEqual({allowedTools:['read_invoice_document'],allowedDocumentIds:[2],allowedArtifactIds:[],allowedResourcePaths:[]});
  const items=children.map(child=>delegationView(child));
  expect(items.filter(v=>v.occupied)).toHaveLength(1);
  expect(items[0]).toMatchObject({generated:true,received:true});
  expect(items[3]).toMatchObject({occupied:true,received:false});
  expect(JSON.stringify(items)).not.toContain('privateThought');
});

test('an owned stop request is checked once, and polling cannot release a pending child',async()=>{
  const db=new Database(':memory:');
  installDelegationReceipts(db);
  const database=createDatabaseCoordinator(db);
  let calls=0,revoked=false;
  const route=createDelegationRoute({database,authorized:(_db,user,parent)=>!revoked&&parent===501&&user.userId==='owner',
    children:()=>children,
    cancel:async()=>{calls++;return {accepted:true,cancelRequestedAt:'2026-12-27T01:00:00Z'};}});
  const call=(path='',key='stop',revision=1)=>route(new Request('http://localhost/api/v1/runs/501/delegations'+path,
    {method:path.endsWith('/stop')?'POST':'GET',headers:{'Idempotency-Key':key,'If-Match':'"'+revision+'"'}}),actor);
  try{
    const list=await (await call('?limit=2')).json();
    expect(list.items).toHaveLength(2);
    expect(list.occupied).toBe(1);
    expect((await call('/4/stop','stale',3)).status).toBe(412);
    expect((await call('/7/stop')).status).toBe(404);
    expect((await call('/4/stop')).status).toBe(202);
    expect(await (await call('/4/stop')).json()).toEqual({state:'stopping'});
    expect(calls).toBe(1);
    expect((await call('/3/stop')).status).toBe(409);
    expect((await (await call()).json()).occupied).toBe(1);
    children[3]!.stoppedAt='2026-12-27T01:00:01Z';
    children[3]!.cleanup.stopped=true;
    expect((await (await call()).json()).occupied).toBe(0);
    revoked=true;
    expect((await call()).status).toBe(404);
    expect((await call('/4/stop')).status).toBe(404);
  }finally{await database.close();}
});

test('finance can inspect the report without treating cancellation as a free slot',async()=>{
  const {chromium}=await import('playwright');
  const file=new Database(':memory:');
  installDelegationReceipts(file);
  const db=createDatabaseCoordinator(file);
  const rows=children.map((child,i)=>({...child,stoppedAt:i===3?null:child.stoppedAt,cleanup:{stopped:i!==3},cancelRequestedAt:null as null|string}));
  let calls=0,granted=true;
  const route=createDelegationRoute({database:db,authorized:()=>granted,children:()=>rows,cancel:async()=>{
    calls++;rows[3]!.cancelRequestedAt=new Date().toISOString();return {accepted:true,cancelRequestedAt:rows[3]!.cancelRequestedAt};
  }});
  const src=`import {createRoot} from 'react-dom/client';
    import {ChildRunTree} from './apps/web/src/delegation/child-run-tree.tsx';
    createRoot(document.querySelector('main')).render(<ChildRunTree runId={501} scope="qa" csrf="trial"/>);`;
  const build=await Bun.build({entrypoints:['./assistant.tsx'],files:{'./assistant.tsx':src},target:'browser',
    define:{'process.env.NODE_ENV':'"production"'},minify:true});
  if(!build.success)throw Error('delegation client build failed');
  const script=await build.outputs.find(f=>f.path.endsWith('.js'))!.text();
  const css=await build.outputs.find(f=>f.path.endsWith('.css'))!.text();
  const server=Bun.serve({hostname:'127.0.0.1',port:0,fetch(req){
    const path=new URL(req.url).pathname;
    if(path==='/client.js')return new Response(script,{headers:{'Content-Type':'text/javascript'}});
    if(!path.startsWith('/api/'))return new Response('<meta charset="utf-8"><meta name="viewport" content="width=device-width"><style>'+css+
      '</style><main></main><script src="/client.js"></script>',{headers:{'Content-Type':'text/html'}});
    if(req.method!=='GET'){
      if(req.headers.get('origin')!==server.url.origin||req.headers.get('X-Flowmate-CSRF')!=='trial')return new Response(null,{status:403});

    }
    return route(req,actor);
  }});
  const browser=await chromium.launch({channel:'chrome'});
  try{

    const page=await browser.newPage({viewport:{width:1440,height:900}});
    page.setDefaultTimeout(6000);
    await page.goto(server.url.href);
    await page.getByText('已占用 1 个名额').waitFor();
    const marks=await page.evaluate(async()=>{
      const nodes=Array.from(document.querySelectorAll('summary'));
      const samples=[];
      for(let i=0;i<21;i++){
        const start=performance.now();
        nodes[i%4]!.click();await new Promise<void>(resolve=>requestAnimationFrame(()=>resolve()));
        samples.push(Math.round((performance.now()-start)*1000));
      }
      return samples;
    });
    console.log('Four reports, microseconds',JSON.stringify(marks));
    expect(calls).toBe(0);
    const detail=page.locator('details').first();
    await detail.evaluate((node:HTMLDetailsElement)=>{node.open=true;});
    expect(await detail.innerText()).toContain('父任务未确认接收');
    await detail.getByText('停止分工').press('Enter');
    await detail.getByText('正在停止').waitFor();
    expect(calls).toBe(1);
    expect(await detail.innerText()).toContain('仍占用名额');
    granted=false;
    await page.getByText('刷新分工').click();
    await page.getByText('分工记录不可见。').waitFor();
    expect(await page.locator('details').count()).toBe(0);
  }finally{await browser.close();server.stop(true);await db.close();}
},30000);
