import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from 'bun:test';
import type { Result } from '@flowmate/contracts';
import { makeCurrentSelectedCandidate } from '../support/selected-candidate.ts';
import { createInvoiceEditService, formatInvoiceExport } from '../../packages/core/src/invoice-edit/service.ts';
import { createFileStore } from '../../packages/core/src/storage/file-store.ts';

function required<T>(result: Result<T>): T { if (!result.ok) throw new Error(result.error.code); return result.data; }
async function fixture() {
  const store = await makeCurrentSelectedCandidate();
  const paths = { root: store.root, databaseFile: join(store.root,'data','flowmate.sqlite'), artifactsDir: join(store.root,'artifacts'),
    logsDir: join(store.root,'logs'), outputsDir: join(store.root,'outputs'), runtimeDir: join(store.root,'runtime') };
  const files = createFileStore(paths, store);
  const edits = createInvoiceEditService({ database: store, files, now: () => store.stamp,
    validate: () => ({ ok: true, data: { checks: [], issues: [] } }) });
  return { ...store, edits, files };
}

import {createResults} from '../../apps/web-api/src/results/handler.ts';
import {createWebApi} from '../../apps/web-api/src/entry.ts';

test('only the assigned recipient can download the accepted version while the grant remains current',async()=>{
  const store=await fixture();
  const id=store.candidateId,base='http://localhost';
  const finance={userId:'finance',orgId:'team',roles:['finance']};
  const owner={userId:'owner',orgId:'team',roles:['applicant']};
  let granted=true;
  const {route,operations}=createResults({database:store,files:store.files,edits:store.edits,
    candidates(_store,user,action){
      if(user.orgId!=='team')return [];
      if(user.userId==='finance')return [id];
      return granted && user.userId==='owner' && action==='download'?[id]:[];
    }});
  const issue=(format:string,key=format)=>route(new Request(base+'/api/v1/candidates/'+id+'/exports',{
    method:'POST',headers:{'Content-Type':'application/json','Idempotency-Key':key},body:JSON.stringify({format})}),finance);
  const list=base+'/api/v1/me/results';
  const api=createWebApi({origin:base,business:route,operations,audit(){},source:{
    async lookup(key){return key==='trial'?{userId:owner.userId,orgId:owner.orgId,expiresAt:new Date(Date.now()+60000).toISOString(),csrf:'test'}:null;},
    async membership(){return {orgId:'team',roles:['applicant']};},async memberships(){return {items:[],next:null};},
    async redeem(){return null;},async rotate(){return null;},async revoke(){} }});
  const read=(url:string)=>api(new Request(url,{headers:{Cookie:'__Host-flowmate=trial'}}));
  expect((await issue('json','early')).status).not.toBe(201);
  expect((await (await read(list)).json()).items).toEqual([]);
  required(await store.edits.accept({operationRef:'accept',jobId:store.jobId,candidateId:id,expectedCandidateId:id,
    expectedRevision:store.selectedWorkspace.revision,dirty:false}));
  const accepted=required(await store.read(s=>s.candidates.readAccepted(id)));
  for(const format of ['json','csv','markdown'] as const){
    const result=await issue(format);
    expect(result.status).toBe(201);
    const artifact=await result.json();
    expect(artifact).not.toHaveProperty('relativePath');
    expect(await (await issue(format)).json()).toEqual(artifact);
    const path=list+'/'+artifact.artifactId+'/content?candidateId=';
    const file=await read(path+id);
    expect(file.status).toBe(200);
    const bytes=Buffer.from(await file.arrayBuffer());
    expect(bytes).toEqual(Buffer.from(formatInvoiceExport(accepted.candidate,accepted.documentRef,format)));
    expect(bytes.length).toBe(artifact.bytes);
    expect(file.headers.get('cache-control')).toContain('no-store');
    expect((await read(path+(id+1))).status).toBe(404);
    expect((await route(new Request(path+id),{...owner,userId:'other'})).status).toBe(404);
    expect((await route(new Request(path+id),{...owner,orgId:'other'})).status).toBe(404);
    granted=false;
    const revoked=await read(path+id);
    expect(revoked.status).toBe(404);
    expect(revoked.headers.get('content-disposition')).toBeNull();
    granted=true;
    expect(Buffer.from(await (await read(path+id)).arrayBuffer())).toEqual(bytes);
  }
  expect((await issue('csv','json')).status).toBe(409);
  const page=await (await read(list+'?limit=2')).json();
  expect(page.items.length).toBe(2);
  expect((await (await read(list+'?cursor='+page.next)).json()).items.length).toBe(1);
  expect(await store.read(s=>s.db.query("SELECT count(*) n FROM business_events WHERE type='candidate_exported'").get())).toEqual({n:3});
  const json=required(store.candidates.findExport({candidateId:id,operationRef:JSON.stringify(['team','finance','json']),format:'json'}))!;
  const path=join(store.root,json.relativePath);
  const copy=readFileSync(path);
  writeFileSync(path,Buffer.alloc(copy.length,0));
  expect((await read(list+'/'+json.artifactId+'/content?candidateId='+id)).status).toBe(404);
  expect(readFileSync(path)).not.toEqual(copy);
  await store.close();
},30000);

test('finance publishes once after reply loss, and desktop and touch recipients save only scoped files',async()=>{
  const store=await fixture();
  const id=store.candidateId;
  const finance={userId:'finance',orgId:'team',roles:['finance']};
  const owner={userId:'owner',orgId:'team',roles:['applicant']};
  let granted=true;
  const {route,operations}=createResults({database:store,files:store.files,edits:store.edits,
    candidates(_store,user,action){
      if(user.orgId!=='team')return [];
      if(user.userId==='finance')return [id];
      return granted && user.userId==='owner' && action==='download'?[id]:[];
    }});

  required(await store.edits.accept({operationRef:'accept',jobId:store.jobId,candidateId:id,expectedCandidateId:id,
    expectedRevision:store.selectedWorkspace.revision,dirty:false}));
  const accepted=required(await store.read(s=>s.candidates.readAccepted(id)));
  const {chromium}=await import('playwright');
  const src=`import {createRoot} from 'react-dom/client';
    import {DeliveryList} from './apps/web/src/results/delivery-list.tsx';
    const publish=location.pathname==='/finance'?{candidateId:${id},csrf:'fixture'}:undefined;
    createRoot(document.querySelector('main')).render(<DeliveryList publish={publish} scope={location.pathname}/>);`;
  const bundle=await Bun.build({entrypoints:['./delivery.tsx'],files:{'./delivery.tsx':src},target:'browser',
    minify:true,define:{'process.env.NODE_ENV':JSON.stringify('production')}});
  const js=await bundle.outputs.find(o=>o.path.endsWith('.js'))!.text();
  const css=await bundle.outputs.find(o=>o.path.endsWith('.css'))!.text();
  const server=Bun.serve({hostname:'127.0.0.1',port:0,fetch(req):Response|Promise<Response>{
    const path=new URL(req.url).pathname;
    if(path==='/finance'||path==='/owner')return new Response('<!doctype html><meta charset="utf-8"><style>'+css+
      '</style><main></main><script type="module" src="/app.js"></script>',{headers:{'content-type':'text/html',
      'Set-Cookie':'__Host-flowmate='+path.slice(1)+'; Secure; Path=/; HttpOnly; SameSite=Strict'}});
    if(path==='/app.js')return new Response(js,{headers:{'content-type':'text/javascript'}});
    return api(req);
  }});
  const api=createWebApi({origin:server.url.origin,business:route,operations,audit(){},source:{
    async lookup(token){return ['finance','owner'].includes(token)?{orgId:'team',userId:token,csrf:'fixture',
      expiresAt:new Date(Date.now()+60000).toISOString()}:null;},
    async membership(userId){return userId==='finance'?finance:owner;},
    async memberships(){return {items:[],next:null};},async redeem(){return null;},async rotate(){return null;},async revoke(){} }});
  try{
    const browser=await chromium.launch({channel:'chrome'});
    try{
      const publisher=await browser.newPage({viewport:{width:1440,height:900}});
      publisher.setDefaultTimeout(5000);
      await publisher.goto(server.url.origin+'/finance');
      await publisher.route('**/exports',async r=>{await r.fetch();await r.abort();},{times:1});
      await publisher.getByText('生成 JSON').evaluate((b:HTMLButtonElement)=>{b.click();b.click();});
      await publisher.getByText('核对原回执',{exact:true}).click();
      await publisher.getByText(/已生成，尚未确认领取/).waitFor();
      for(const name of ['CSV','Markdown']){
        const posted=publisher.waitForResponse(r=>r.request().method()==='POST');
        await publisher.getByText('生成 '+name).press('Enter');
        expect((await posted).status()).toBe(201);
      }
      for(const [width,height] of [[1280,800],[390,844],[360,800]] as const){
        granted=true;
        const p=await browser.newPage({viewport:{width,height},hasTouch:width<400,acceptDownloads:true});
        p.setDefaultTimeout(5000);
        await p.addInitScript(()=>{
          const create=URL.createObjectURL.bind(URL),revoke=URL.revokeObjectURL.bind(URL);
          const links=new Set<string>();
          URL.createObjectURL=value=>{const url=create(value);links.add(url);document.title=String(links.size);return url;};
          URL.revokeObjectURL=url=>{links.delete(url);document.title=String(links.size);revoke(url);};
        });
        await p.goto(server.url.origin+'/owner');
        for(const name of ['JSON','CSV','Markdown'] as const){
          const wait=p.waitForEvent('download');
          const btn=p.getByText('下载 '+name);
          if(width<400)await btn.tap();else await btn.press('Enter');
          const download=await wait;
          const fmt=name.toLowerCase() as 'json'|'csv'|'markdown';
          expect(readFileSync(await download.path(),'utf8')).toBe(formatInvoiceExport(accepted.candidate,accepted.documentRef,fmt));
          expect(await p.title()).toBe('0');
          await download.delete();
        }
        expect(await p.evaluate(()=>document.body.scrollWidth<=innerWidth)).toBe(true);
        granted=false;
        await p.getByText('下载 JSON').click();
        await p.getByRole('alert').waitFor();
        expect(await p.locator('article').count()).toBe(0);
        await p.close();
      }
    }finally{await browser.close();}
  }finally{server.stop(true);await store.close();}
},45000);
