import {expect,test} from 'bun:test';
import {InMemoryCredentialStore} from '@earendil-works/pi-ai';
import {PiProviderAdapter} from '@flowmate/runtime-pi';
import {createApplication} from '../../apps/composition.ts';
import {createHttpProvider} from '../support/resources.ts';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {resolveProductPaths} from '@flowmate/shared';
import type {ProviderConfig,Principal} from '@flowmate/contracts';
import {mkdtempSync,deferCleanup} from '../support/resources.ts';
import {openTestDatabase} from '../support/database.ts';
import {createModelProfiles} from '../../apps/web-api/src/model-profiles/handler.ts';
import {resolveProfile,type Purpose} from '../../packages/core/src/configuration/service.ts';

function fixture(check?:(config:ProviderConfig)=>Promise<boolean>,port=47001){
  const root=mkdtempSync(join(tmpdir(),'flowmate-profile-'));
  const paths=resolveProductPaths(root);
  if(!paths.ok)throw Error();
  const db=openTestDatabase(paths.data);
  if(!db.ok)throw Error();
  deferCleanup(()=>db.data.close());
  const actor={orgId:'team',userId:'editor',roles:['configurator']};
  let allowed=true,version=1;
  const catalog=(user:Principal,purpose:Purpose)=>{
    if(!allowed || user.userId!==actor.userId || user.orgId!==actor.orgId) return null;
    return ['first','second'].map(name=>{
      const config:ProviderConfig={version:1,revision:version,name,modelRef:{provider:'trial',model:purpose+'-'+name},
        native:{authPath:join(root,'private.json'),modelsPath:null},credentialRef:'reference_for_'+name,
        connection:{baseUrl:'http://127.0.0.1:'+port+'/v1',api:'openai-completions',contextWindow:64000,maxTokens:2048},
        parameters:{maxRetries:0,maxRetryDelayMs:100}};
      return {profile:name,config};
    });
  };
  const calls:string[]=[];
  let unknown=false,recovered=false;
  const service=createModelProfiles({database:db.data,catalog,async probe(config){
    calls.push(config.modelRef.model);
    if(unknown)throw Error('do not project provider diagnostics');
    if(check) return check(config);
    return !config.modelRef.model.startsWith('scoring');
  },async recover(){return recovered?false:null;}});
  const base='http://localhost/api/v1/model-profiles';
  const list=(purpose:Purpose)=>service.route(new Request(base+'?purpose='+purpose),actor);
  const send=(method:'PUT'|'POST',purpose:Purpose,key:string,profile='second',revision=1)=>{
    const path=method==='PUT'?purpose:'probe';
    return service.route(new Request(base+'/'+path,{method,headers:{'Content-Type':'application/json',
      'Idempotency-Key':key,...(method==='PUT'?{'If-Match':'"'+revision+'"'}:{})},
      body:JSON.stringify(method==='PUT'?{profile,model:purpose+'-'+profile}:{purpose,profile})}),actor);
  };
  return {actor,service,base,list,send,calls,resolve:(purpose:Purpose)=>db.data.read(store=>resolveProfile(store,actor,purpose,catalog)),
    revoke(){allowed=false;}, change(){version++;},interrupt(){unknown=true;},recover(){unknown=false;recovered=true;}};
}

test('only the checked purpose advances and an old run retains its configuration',async()=>{
  const f=fixture();
  const old=await f.resolve('chat');
  const visible=await (await f.list('chat')).text();
  expect(JSON.parse(visible).items[0]).toEqual({profile:'first',model:'chat-first',purpose:'chat',rev:1});
  expect(visible).not.toMatch(/private|reference_for_|127\.0\.0\.1/);
  expect((await f.send('PUT','chat','without-check')).status).toBe(409);
  expect(await (await f.send('POST','scoring','score')).json()).toMatchObject({available:false});
  expect((await f.send('PUT','scoring','bad')).status).toBe(409);
  const lost=await f.send('POST','chat','probe');
  await lost.body?.cancel();
  expect(await (await f.send('POST','chat','probe')).json()).toMatchObject({available:true});
  expect((await f.send('POST','execution','probe')).status).toBe(409);
  const saved=await f.send('PUT','chat','publish');
  expect(await saved.json()).toEqual({active:{model:'chat-second',profile:'second',purpose:'chat',rev:2}});
  expect((await f.send('PUT','chat','publish')).status).toBe(200);
  expect((await f.send('PUT','chat','publish','first')).status).toBe(409);
  expect((await f.send('PUT','chat','old')).status).toBe(412);
  expect(old?.modelRef.model).toBe('chat-first');
  expect((await f.resolve('chat'))?.modelRef.model).toBe('chat-second');
  expect((await f.resolve('execution'))?.modelRef.model).toBe('execution-first');
  expect((await f.resolve('scoring'))?.modelRef.model).toBe('scoring-first');
  expect(f.calls).toEqual(['scoring-second','chat-second']);
  f.change();
  expect(await f.resolve('chat')).toBeNull();
  f.revoke();
  expect((await f.send('POST','chat','probe')).status).toBe(404);
  expect(await f.resolve('chat')).toBeNull();
});

test('an interrupted probe stays blocked until the original host confirms a failure',async()=>{
  const f=fixture();f.interrupt();
  expect((await f.send('POST','execution','interrupted')).status).toBe(503);
  expect((await f.send('POST','execution','interrupted')).status).toBe(503);
  expect((await f.send('POST','execution','next')).status).toBe(409);
  expect(f.calls).toHaveLength(1);
  f.recover();
  expect(await (await f.send('POST','execution','interrupted')).json()).toMatchObject({available:false});
  expect(await (await f.send('POST','execution','fresh')).json()).toMatchObject({available:true});
  f.change();
  expect((await f.send('PUT','execution','changed')).status).toBe(409);
  expect(f.calls).toHaveLength(2);
});

test('a late diagnostic cannot enable a different purpose or repeat a paid probe',async()=>{
  const f=fixture();
  const {chromium}=await import('playwright');
  const source=`import {createRoot} from 'react-dom/client';
    import {ProfileProbe} from './apps/web/src/model-settings/profile-probe.tsx';
    createRoot(document.querySelector('main')).render(<ProfileProbe scope="team" csrf="test"/>);`;
  const bundle=await Bun.build({entrypoints:['./trial.tsx'],files:{'./trial.tsx':source},target:'browser',
    minify:true,define:{'process.env.NODE_ENV':JSON.stringify('production')}});
  const js=await bundle.outputs.find(o=>o.path.endsWith('.js'))!.text();
  const css=await bundle.outputs.find(o=>o.path.endsWith('.css'))!.text();
  const server=Bun.serve({hostname:'127.0.0.1',port:0,async fetch(req){
    const path=new URL(req.url).pathname;
    if(path==='/') return new Response('<!doctype html><meta charset="utf-8"><style>'+css+
      '</style><main></main><script type="module" src="/app.js"></script>',{headers:{'content-type':'text/html'}});
    if(path==='/app.js') return new Response(js,{headers:{'content-type':'text/javascript'}});
    return f.service.route(req,f.actor);
  }});
  const sent=Promise.withResolvers<void>(),release=Promise.withResolvers<void>();
  try{
    const browser=await chromium.launch({channel:'chrome'});
    try{
      const p=await browser.newPage({viewport:{width:1280,height:800}});
      p.setDefaultTimeout(5000);
      await p.route('**/model-profiles/probe',async route=>{
        const saved=await route.fetch();
        sent.resolve();
        await release.promise;
        await route.fulfill({response:saved}).catch(()=>{});
      },{times:1});
      await p.goto(server.url.href);
      const model=p.getByRole('combobox',{name:'模型'}),kind=p.getByRole('combobox',{name:'用途'});
      await model.selectOption('second');
      await p.getByText('检查连接',{exact:true}).evaluate((b:HTMLButtonElement)=>{b.click();b.click();});
      await sent.promise;
      await kind.selectOption('scoring');
      await model.selectOption('second');
      release.resolve();
      const apply=p.getByRole('button',{name:'设为默认'});
      expect(await apply.isDisabled()).toBe(true);
      await p.getByText('检查连接',{exact:true}).click();
      await p.getByText('连接不可用，默认配置未更改。').waitFor();
      expect(await apply.isDisabled()).toBe(true);
      await kind.selectOption('chat');
      await model.selectOption('second');
      await p.getByText('核对原请求',{exact:true}).click();
      await p.getByText('连接可用。',{exact:true}).waitFor();
      await apply.click();
      await p.getByText('已保存，仅对后续请求生效。').waitFor();
      expect(f.calls).toEqual(['chat-second','scoring-second']);
      expect((await f.resolve('chat'))?.modelRef.model).toBe('chat-second');
      expect(await p.locator('body').innerText()).not.toMatch(/private|reference_for_|127\.0\.0\.1/);
      f.revoke();
      await p.getByText('刷新配置').press('Enter');
      await p.getByRole('alert').waitFor();
      expect(await model.count()).toBe(0);
    } finally {release.resolve();await browser.close();}
  }finally{server.stop(true);}
},30000);

test('three trusted provider bindings dispatch once each and only the scoring credential fails',async()=>{
  const models:string[]=[];
  const endpoint=await createHttpProvider(async request=>{
    const {model}=await request.json() as {model:string};
    models.push(model);
    if(model==='scoring-second')return Response.json({error:{message:'invalid credential'}},{status:401});
    const chunk=(content:string,finish:string|null)=>'data: '+JSON.stringify({id:'test',model,
      choices:[{index:0,delta:{role:'assistant',content},finish_reason:finish}]})+'\n\n';
    return new Response(chunk('ready',null)+chunk('','stop')+'data: [DONE]\n\n',{headers:{'content-type':'text/event-stream'}});
  });
  deferCleanup(()=>endpoint.stop());
  const root=mkdtempSync(join(tmpdir(),'flowmate-profile-adapter-'));
  const paths=resolveProductPaths(root);
  if(!paths.ok)throw Error();
  const app=await createApplication({paths:paths.data,provider:new PiProviderAdapter({
    credentials:new InMemoryCredentialStore(),runtimeApiKey:'fixture'})});
  if(!app.ok) throw Error(app.error.code);
  deferCleanup(()=>app.data.close());
  const f=fixture(async config=>{
    const result=await app.data.callProvider({goal:'诊断受控端点',text:'',config,timeoutMs:5000,stopGraceMs:500});
    return result.ok && result.data.status==='completed';
  },endpoint.port);
  for(const purpose of ['chat','scoring','execution'] as const){
    const probe=()=>f.send('POST',purpose,'provider-'+purpose);
    const result=await (await probe()).json();
    expect(result.available).toBe(purpose!=='scoring');
    expect(await (await probe()).json()).toEqual(result);
    expect(JSON.stringify(result)).not.toMatch(/127\.0|fixture|credential|private/);
  }
  expect(models).toEqual(['chat-second','scoring-second','execution-second']);
},30000);
