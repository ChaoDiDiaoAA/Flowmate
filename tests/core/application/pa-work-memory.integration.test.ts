import {createWebApi} from '../../../apps/web-api/src/entry.ts';
import {SQL} from 'bun';
import {expect,test} from 'bun:test';
import {migrateAuthority} from '../../../packages/core/src/storage/self-hosted/migration.ts';
import {createOpenVikingService} from '../../../packages/core/src/openviking/service.ts';
import {migrateWorkMemory,openWorkMemory,phaseReader} from '../../../packages/core/src/self-hosted/work-memory/store.ts';
import {createWorkMemoryRoute} from '../../../apps/web-api/src/work-memory/handler.ts';
import {openVikingUserHealth} from '../../support/openviking.ts';

const database=process.env.FM_TEST_DB;
const actor={orgId:'org',userId:'member',roles:['finance']};
const consent={phaseId:17,itemId:71,confirmed:true,text:'显示未决项',scope:'work'};
test.skipIf(!database)('a lost receipt reconciles against the original location without repeating the write',async()=>{
  if(!database||!/^flowmate_pa_test_[a-f0-9]{12}$/.test(database))throw Error('test database required');
  const config={adapter:'postgres' as const,hostname:'127.0.0.1',port:54321,database,max:3};
  const migrator=new SQL({...config,username:database+'_migrator',password:process.env.FM_TEST_MIGRATOR!});
  const sql=new SQL({...config,username:database+'_app',password:process.env.FM_TEST_PASS!});
  const instanceId=crypto.randomUUID(),workspaceId=crypto.randomUUID();
  const contents=new Map<string,string>();
  let writes=0,removes=0,permitted=true,lost=true;
  const server=Bun.serve({hostname:'127.0.0.1',port:0,async fetch(req){
    const health=openVikingUserHealth(req);if(health)return health;
    const {pathname,searchParams}=new URL(req.url);
    if(pathname==='/api/v1/content/write'){
      const {uri,content}=await req.json();contents.set(uri,content);writes++;
      if(lost){lost=false;return new Response(null,{status:503});}
      return Response.json({status:'ok',result:{uri,mode:'create',context_type:'memory',content_updated:true,vector_status:'complete'}});
    }
    const uri=searchParams.get('uri')!;
    if(req.method==='DELETE'){removes++;return Response.json({status:'ok',result:{uri,semantic_status:'complete'}});}
    if(pathname==='/api/v1/content/read'&&contents.has(uri))return Response.json({status:'ok',result:contents.get(uri)});
    return new Response(null,{status:404});
  }});
  try{
    await migrateAuthority(migrator,database);
    await migrateWorkMemory(migrator,database);
    await migrator.begin(async tx=>{
      await tx.unsafe('SET LOCAL ROLE '+database+'_owner');
      for(const work of [41,42]){
        await tx`INSERT INTO pa.works VALUES(${instanceId},${workspaceId},${work},'org','member',1,'open','{}')`;
        await tx`INSERT INTO pa.items VALUES(${instanceId},${workspaceId},${work},71,'unresolved','{"document_id":9,"document_version":"v1"}',NULL)`;
        await tx`INSERT INTO pa.source_files VALUES(${instanceId},${workspaceId},${work},9,'v1','{}')`;
      }
    });
    const remote=createOpenVikingService({endpoint:server.url.origin,apiKey:'trial',owner:{accountId:'account',userId:'alice',peerId:'flowmate.alice.agent'}});
    const options={sql,instanceId,workspaceId,scope:actor,remote,backend:'fixture-a',account:'alice',
      authorizedPhase:async(work:number,item:number,phase:number)=>permitted&&work===41&&item===71&&phase===17};
    const store=await openWorkMemory(options);
    const route=createWorkMemoryRoute(store);
    const call=(part:string,body?:object,key?:string,revision=1,user=actor)=>route(new Request('https://trial.test/api/v1/works/'+part,{
      method:body?part.endsWith('policy')?'PATCH':'POST':key?'DELETE':'GET',
      headers:{'Content-Type':'application/json','Idempotency-Key':key??'read','If-Match':'"'+revision+'"'},body:JSON.stringify(body),
    }),user);
    expect((await call('41/memories',{...consent,confirmed:false},'unconfirmed')).status).toBe(422);
    expect((await call('41/memories',{...consent,phaseId:18},'other')).status).toBe(404);
    expect((await call('41/memories',{...consent,text:'审批意见：同意'},'private')).status).toBe(422);
    expect(writes).toBe(0);
    const accepted=await call('41/memories',consent,'remember');
    expect(accepted.status).toBe(202);
    const receipt=await accepted.json();
    expect(await (await call('41/memories',consent,'remember')).json()).toEqual(receipt);
    expect(writes).toBe(1);
    expect((await call('41/memories',{...consent,text:'other'},'remember')).status).toBe(409);
    expect((await store.list(actor,41,'未决')).items).toHaveLength(0);
    const reopened=await openWorkMemory(options);
    expect(await reopened.reconcile(actor,41,receipt.operationId)).toBe('saved');
    expect(writes).toBe(1);
    const saved=await (await call('41/memories?q=未决')).json();
    expect(saved.items).toHaveLength(1);
    expect(JSON.stringify(saved)).not.toMatch(/viking:|fixture-a|alice/);
    expect((await store.list(actor,42,'未决')).items).toEqual([]);
    expect((await call('41/memories',undefined,undefined,1,{...actor,userId:'other'})).status).toBe(404);
    const other=await openWorkMemory({...options,backend:'fixture-b'});
    expect((await other.list(actor,41,'未决')).items).toEqual([]);
    await expect(other.change(actor,41,'retarget',2,{kind:'remember',input:{
      phaseId:17,itemId:71,confirmed:true,text:'不可改绑',scope:'work'}})).rejects.toThrow('scope_denied');
    expect(writes).toBe(1);
    permitted=false;
    expect((await store.list(actor,41,'未决')).items).toEqual([]);
    permitted=true;
    const policy=await (await call('41/memory-policy')).json();
    expect((await call('41/memory-policy',{allowRecall:false},'pause',policy.rev)).status).toBe(200);
    expect((await store.list(actor,41,'未决')).items).toEqual([]);
    expect((await call('41/memory-policy',{allowRecall:true},'resume',policy.rev+1)).status).toBe(200);
    const row=saved.items[0];
    const remove=()=>call('41/memories/'+row.memoryId,undefined,'forget',row.rev);
    expect((await remove()).status).toBe(202);
    expect((await remove()).status).toBe(202);
    expect(removes).toBe(1);
    expect(contents.size).toBe(1);
    expect((await reopened.list(actor,41,'未决')).items).toEqual([]);
    expect((await call('41/memories',{...consent,scope:'location'},'shared',2)).status).toBe(202);
    expect((await store.list(actor,42,'未决')).items).toHaveLength(1);
    const isolated=await openWorkMemory({...options,instanceId:crypto.randomUUID()});
    await expect(isolated.list(actor,41,'未决')).rejects.toThrow('scope_denied');
    const times=[];
    for(let i=0;i<21;i++){
      const start=performance.now();
      const view=await store.list(actor,42,'未决');
      times.push(Math.round((performance.now()-start)*1000));
      expect(view.items.map(row=>row.scope)).toEqual(['location']);
    }
    console.log('authorized list us',JSON.stringify(times));
    if(process.platform==='win32')await verifyBrowser(route,()=>{permitted=false;});
    permitted=false;
    expect((await store.list(actor,42,'未决')).items).toEqual([]);
    expect(writes).toBe(2);
  }finally{server.stop(true);await sql.close();await migrator.close();}
},60000);

test.skipIf(!!database)('the original Volume and Phase must agree with the Work document version',async()=>{
  const {invoiceWorkToolsFixture}=await import('../../support/invoice-work-tools.ts');
  const runtime='11111111-1111-4111-8111-111111111111',workspace='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  const f=await invoiceWorkToolsFixture({itemLane:true,durableRuntimeId:runtime});
  try{
    const read=phaseReader(f.database,workspace,runtime);
    const args=[f.created.workId,f.itemId,f.phase.phaseId,1,'v1'] as const;
    expect(await read(...args)).toBe(true);
    expect(await phaseReader(f.database,crypto.randomUUID(),runtime)(...args)).toBe(false);
    expect(await phaseReader(f.database,workspace,crypto.randomUUID())(...args)).toBe(false);
    expect(await read(f.created.workId,f.itemId,f.phase.phaseId+1,1,'v1')).toBe(false);
    expect(await read(f.created.workId,f.itemId,f.phase.phaseId,1,'v2')).toBe(false);
  }finally{await f.database.close();}
});

async function verifyBrowser(route:ReturnType<typeof createWorkMemoryRoute>,revoke:()=>void){
  const {chromium}=await import('playwright');
  const src=`import {createRoot} from 'react-dom/client';
    import {WorkMemoryConsent} from './apps/web/src/work-memory/work-memory.tsx';
    createRoot(document.querySelector('main')).render(<WorkMemoryConsent location="自托管" workspace="test"
      csrf="unused" workId={41} itemId={71} phaseId={17} revision={3} operation={async()=> 'pending'}/>);`;
  const build=await Bun.build({entrypoints:['./replay.tsx'],files:{'./replay.tsx':src},target:'browser',minify:true,
    define:{'process.env.NODE_ENV':'"production"'}});
  if(!build.success)throw Error('Work build failed');
  const script=await build.outputs.find(output=>output.path.endsWith('.js'))!.text();
  const server:Bun.Server<undefined>=Bun.serve({hostname:'127.0.0.1',port:0,fetch(request){
    const path=new URL(request.url).pathname;

    if(path==='/client.js')return new Response(script,{headers:{'Content-Type':'text/javascript'}});
    if(path.startsWith('/api/'))return api(request);
    return new Response('<meta charset="utf-8"><meta name="viewport" content="width=device-width"><main></main><script src="/client.js"></script>',{headers:{'Content-Type':'text/html'}});
  }});
  const api=createWebApi({origin:server.url.origin,audit:()=>{},
    operations:{async lookupOperation(){return null;},async waitForChange(){}},
    source:{
      async lookup(token){return token==='trial'?{orgId:actor.orgId,userId:actor.userId,csrf:'unused',
        expiresAt:new Date(Date.now()+60000).toISOString()}:null;},
      async membership(_,orgId){return {orgId,roles:actor.roles};},
      async memberships(){return {items:[],next:null};},
      async redeem(){return null;},async rotate(){return null;},async revoke(){},
    },business:route,
  });
  const browser=await chromium.launch({channel:'chrome'});
  try{
    for(const width of [1440,1024,390]){
      const page=await browser.newPage({viewport:{width,height:850},hasTouch:width===390});
      page.setDefaultTimeout(6000);
      await page.context().addCookies([{name:'__Host-flowmate',value:'trial',url:server.url.href.replace('http:','https:'),secure:true,httpOnly:true}]);
      await page.goto(server.url.href);
      await page.getByText('显示未决项').waitFor();
      expect(await page.getByText('确认保存').isDisabled()).toBe(true);
      await page.getByText('暂停召回').click();
      await page.getByText('暂无可见记忆。').waitFor();
      await page.getByText('恢复召回').click();
      await page.getByText('显示未决项').waitFor();
      expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
      if(width===390){
        revoke();
        await page.getByText('查询',{exact:true}).tap();
        await page.getByText('暂无可见记忆。').waitFor();
        expect(await page.locator('li').count()).toBe(0);
      }
      await page.close();
    }
  }finally{await browser.close();server.stop(true);}
}
