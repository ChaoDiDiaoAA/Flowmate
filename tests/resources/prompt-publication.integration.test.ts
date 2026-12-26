import { expect, test } from 'bun:test';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolveProductPaths } from '@flowmate/shared';
import { createResourceService } from '../../packages/core/src/index.ts';
import { openTestDatabase as openDatabase } from '../support/database.ts';
import { inspectNativeResources } from '../../packages/runtime-pi/src/index.ts';
import { mkdtempSync, deferCleanup } from '../support/resources.ts';
import { createPromptRoute, promptOperations } from '../../apps/web-api/src/prompts/handler.ts';
import { queryOperation } from '../../apps/web-api/src/dispatch.ts';

test('one publisher advances the prompt while the original run retains its instructions',async()=>{
  const root = mkdtempSync(join(tmpdir(), 'flowmate-flat-prompt-'));
  const author = join(root, 'author'), dir = join(author, 'prompts', 'invoice');
  mkdirSync(dir, { recursive: true });
  const original = join(import.meta.dir, '../../resources/prompts/invoice');
  const manifestText = readFileSync(join(original, 'resource.json'), 'utf8');
  const body = readFileSync(join(original, 'prompt.md'));
  writeFileSync(join(dir, 'resource.json'), manifestText); writeFileSync(join(dir, 'prompt.md'), body);
  const paths = resolveProductPaths(join(root, 'product')); if (!paths.ok) throw new Error(paths.error.code);
  const storage = openDatabase(paths.data); if (!storage.ok) throw new Error(storage.error.code); deferCleanup(() => storage.data.close());
  const importedResourceRoot=join(root,"imported");
  const service = createResourceService({ importedResourceRoot, contents: storage.data.contents, resourceRoot: author, bundleRoot: join(root, 'bundles'), registeredToolNames: [], inspectNativeResources });
  const catalog = service.catalog({ revision: 0, selection: { prompt: null, enabledSkills: [] } });
  expect(catalog.ok).toBe(true); if (!catalog.ok) throw new Error(catalog.error.code);
  expect(catalog.data.diagnostics).toEqual([]); expect(catalog.data.items).toHaveLength(1);
  const ref = catalog.data.items[0]!.ref;
  expect(ref).toMatchObject({ id: 'invoice', version: 'v1', kind: 'prompt' });
  const frozen = service.freeze({ settingsRevision: 0, selection: { prompt: ref, enabledSkills: [] }, activeToolNames: [], requiredSkill: null });
  expect(frozen.ok).toBe(true); if (!frozen.ok || !frozen.data) throw new Error('missing flat prompt');
  expect(readFileSync(join(frozen.data.bundleDirectory, 'prompts/invoice/v1/prompt.md'))).toEqual(body);
  expect(service.verifyFrozen(frozen.data).ok).toBe(true);
  const actor={userId:'one',orgId:'team',roles:['configurator']};
  let allowed=true,dependencies=true;
  const authorize:Parameters<typeof createPromptRoute>[2]=(store,user,id)=>{
    if(!allowed || user.orgId!=='team' || id!=='invoice') return null;
    const catalog=service.catalog({revision:0,selection:{prompt:ref,enabledSkills:[]}},store.contents);
    if(!catalog.ok) throw Error(catalog.error.code);
    return {original:ref.version,available:(version:string)=>dependencies &&
      catalog.data.items.some(item=>item.ref.kind==='prompt' && item.ref.id===id && item.ref.version===version && item.available),
      count:catalog.data.items.length};
  };
  const build=()=>createPromptRoute(storage.data,importedResourceRoot,authorize);
  let route=build();
  const url='http://localhost/api/v1/prompts/invoice/';
  const draft={base:ref.version,body:'请复算发票含税金额，并说明缺失材料。'};
  const send=(key:string,content=draft,user=actor,revision=1)=>route(new Request(url+(key?'versions':'preview'),{
    method:'POST',headers:{'content-type':'application/json','Idempotency-Key':key,'If-Match':'"'+revision+'"'},
    body:JSON.stringify(content)}),user);
  const list=(query='')=>route(new Request(url+'versions'+query),actor);
  expect((await send('bad',{...draft,body:' '})).status).toBe(422);
  expect((await send('large',{...draft,body:'票'.repeat(21667)})).status).toBe(422);
  expect((await send('no',draft,{...actor,roles:['finance']})).status).toBe(404);
  dependencies=false;
  expect((await send('missing')).status).toBe(409);
  dependencies=true;
  expect(await (await send('')).json()).toEqual({before:body.toString(),after:draft.body});
  expect(await (await list()).json()).toEqual({items:[{version:'v1',body:body.toString(),rev:1}],next:null});
  const results=await Promise.all([send('edit'),send('second',{...draft,body:'other draft'},{...actor,userId:'two'})]);
  expect(results.map(r=>r.status)).toEqual([201,412]);
  const receipt=await results[0]!.json();
  expect(receipt.rev).toBe(2);
  route=build();
  expect(await (await send('edit')).json()).toEqual(receipt);
  expect((await send('edit',{...draft,body:'another intent'})).status).toBe(409);
  const page=await (await list('?limit=1')).json();
  expect(page.items).toEqual([{...receipt,body:draft.body}]);
  expect((await (await list('?cursor='+page.next)).json()).items[0].version).toBe('v1');
  const next=service.freeze({settingsRevision:2,selection:{prompt:{...ref,version:receipt.version},enabledSkills:[]},
    activeToolNames:[],requiredSkill:null});
  if(!next.ok || !next.data) throw Error('published version unavailable');
  expect(readFileSync(join(next.data.bundleDirectory,'prompts/invoice',receipt.version,'prompt.md'),'utf8')).toBe(draft.body);
  expect(service.verifyFrozen(frozen.data).ok).toBe(true);
  expect(readFileSync(join(frozen.data.bundleDirectory,'prompts/invoice/v1/prompt.md'))).toEqual(body);
  const { chromium }=await import('playwright');
  const src=`import {createRoot} from 'react-dom/client';
    import {PromptVersions} from './apps/web/src/prompts/prompt-versions.tsx';
    createRoot(document.querySelector('main')).render(<PromptVersions scope="team" promptId="invoice" csrf="test"/>);`;
  const bundle=await Bun.build({entrypoints:['./prompt.tsx'],files:{'./prompt.tsx':src},target:'browser',
    minify:true,define:{'process.env.NODE_ENV':JSON.stringify('production')}});
  const js=await bundle.outputs.find(o=>o.path.endsWith('.js'))!.text();
  const css=await bundle.outputs.find(o=>o.path.endsWith('.css'))!.text();
  let writes=0;
  const operations=promptOperations(storage.data,importedResourceRoot,authorize);
  const server=Bun.serve({hostname:'127.0.0.1',port:0,async fetch(req){
    const path=new URL(req.url).pathname;
    if(path==='/') return new Response('<!doctype html><meta charset="utf-8"><style>'+css+
      '</style><main></main><script type="module" src="/app.js"></script>',{headers:{'content-type':'text/html'}});
    if(path==='/app.js') return new Response(js,{headers:{'content-type':'text/javascript'}});
    if(path.startsWith('/api/v1/operations/')) return queryOperation(req,actor,operations,async()=>allowed);
    if(path.endsWith('/versions') && req.method==='POST') writes++;
    return route(req,actor);
  }});
  try {
    const browser=await chromium.launch({channel:'chrome'});
    try {
      const first=await browser.newPage({viewport:{width:1440,height:900}});
      const second=await browser.newPage({viewport:{width:1280,height:800}});
      for(const p of [first,second]){
        p.setDefaultTimeout(4000);
        await p.goto(server.url.href);
        await p.getByText('业务指令 · 第 2 版').waitFor();
        await p.getByLabel('草稿').fill(p===first?'请列出缺件及补交方式。':'保留本次未发布的补件说明。');
        await p.getByText('预览差异').press('Enter');
        await p.getByText('确认发布新版').waitFor();
        expect(await p.locator('pre').innerText()).toBe(draft.body);
      }
      expect(writes).toBe(0);
      await first.route('**/versions',async r=>{await r.fetch();await r.abort();});
      await first.getByText('确认发布新版').evaluate((button:HTMLButtonElement)=>{button.click();button.click();});
      await first.getByText('查询原回执').click();
      await first.getByText('业务指令 · 第 3 版').waitFor();
      expect(writes).toBe(1);
      await second.route('**/versions?limit=1',r=>r.abort(),{times:1});
      await second.getByText('确认发布新版').click();
      await second.getByText(/读取新版失败/).waitFor();
      expect(await second.getByText('查询原回执').count()).toBe(0);
      await second.getByRole('button',{name:'重新读取'}).click();
      await second.getByText('业务指令 · 第 3 版').waitFor();
      expect(await second.getByLabel('草稿').inputValue()).toBe('保留本次未发布的补件说明。');
      await second.getByText('撤销草稿').click();
      expect(await second.getByLabel('草稿').inputValue()).toBe('请列出缺件及补交方式。');
      expect((await (await list()).json()).items).toHaveLength(3);
      expect(service.verifyFrozen(frozen.data).ok).toBe(true);
      allowed=false;
      await second.getByLabel('草稿').fill('失权输入');
      await second.getByText('预览差异').click();
      await second.getByRole('alert').waitFor();
      expect(await second.locator('textarea').count()).toBe(0);
    } finally {await browser.close();}
  } finally {server.stop(true);}
  expect((await send('edit')).status).toBe(404);
  expect((await list()).status).toBe(404);
},30000);
