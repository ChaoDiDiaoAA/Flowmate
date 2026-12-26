import {expect,test} from 'bun:test';
import {InMemoryCredentialStore} from '@earendil-works/pi-ai';
import {join} from 'node:path';
import {mkdirSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {ok,type AgentRunEvent,type Result,type ProviderConfig,type ExtensionSelection} from '@flowmate/contracts';
import {openTestDatabase} from '../support/database.ts';
import {createApplication} from '../../apps/composition.ts';
import {resolveProductPaths} from '@flowmate/shared';
import {PiAgentAdapter} from '@flowmate/runtime-pi';
import {createHttpProvider,deferCleanup,mkdtempSync} from '../support/resources.ts';
import {createExtensionRoute} from '../../apps/web-api/src/extensions/handler.ts';

function need<T>(value:Result<T>):T{if(!value.ok)throw Error(value.error.code);return value.data;}

test('disabling changes the next assembly and a lost release reply only permits original instance queries',async()=>{
  const root = mkdtempSync(join(tmpdir(), 'flowmate-p12-business-')), paths = need(resolveProductPaths(join(root, 'product')));
  const sourceRoot = join(root, 'source'), source = join(sourceRoot, '000001'); mkdirSync(source, { recursive: true });
  const original = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/a54AAAAASUVORK5CYII=', 'base64');
  const contents = { 'original.png': original, 'content.json': Buffer.from(JSON.stringify([{ type: 'text', text: 'Total 113.00', bbox: [0, 0, 1, 1], page_idx: 0 }])),
    'pages.json': Buffer.from(JSON.stringify([{ pageNumber: 1, text: 'Total 113.00', blockCount: 1 }])) };
  for (const [name, bytes] of Object.entries(contents)) writeFileSync(join(source, name), bytes);
  writeFileSync(join(source, 'metadata.json'), JSON.stringify({ schemaVersion: 1, sampleId: '000001', datasetId: 'voxel51-hq-invoice-ocr',
    sourceRecordId: 'p12-source', datasetRevision: 'p12-fixture', qualityStatus: 'complete', allowedUsesClaim: ['local test'], licenseVerification: 'not_verified',
    files: Object.entries(contents).map(([path, content]) => ({ path, bytes: content.length })) }));
  let count=0,args:unknown;
  const selection:ExtensionSelection={enabledExtensions:[{id:'invoice-assist',version:'v1'}]};
  let settings={revision:7,selection:{prompt:null,enabledSkills:[]},extensions:selection};
  const server = await createHttpProvider(async () => {
    count++;
    const delta = count === 1 ? { role: 'assistant', tool_calls: [{ index: 0, id: 'p12-check', type: 'function',
      function: { name: 'check_invoice_sources', arguments: JSON.stringify(args) } }] } : { role: 'assistant', content: 'Sources verified.' };
    const chunk = (value: unknown, finish: string | null) => `data: ${JSON.stringify({ id: 'p12', choices: [{ index: 0, delta: value, finish_reason: finish }] })}\n\n`;
    return new Response(chunk(delta, null) + chunk({}, count === 1 ? 'tool_calls' : 'stop') + 'data: [DONE]\n\n', { headers: { 'content-type': 'text/event-stream' } });
  }); deferCleanup(() => server.stop());
  const app=need(await createApplication({paths,invoiceSourceRoot:sourceRoot,resourceDefaults:()=>ok(settings),
    saveExtensionSelection:async request=>{
      expect(request.expectedRevision).toBe(settings.revision);
      settings={...settings,revision:settings.revision+1,extensions:request.selection};
      return ok({revision:settings.revision,selection:settings.extensions});
    },
    agentFactory:tools=>new PiAgentAdapter({cwd:paths.runtimeDir,agentDir:paths.runtimeDir,tools,
      credentials:new InMemoryCredentialStore(),runtimeApiKey:'fixture'})}));
  deferCleanup(()=>app.close());
  const doc = need(await app.importInvoiceMaterial(source)), session = need(await app.createSession());
  const page = need(await app.readDocumentPage({ documentId: doc.documentRef.id, page: 1, afterBlockId: null, limit: 10 }));
  args = { documentId: doc.documentRef.id, sources: [{ documentId: doc.documentRef.id, version: doc.documentRef.version,
    artifactId: doc.parsedArtifactId, page: 1, blockId: page.blocks[0]!.id, quote: 'Total 113.00' }] };
  need(await app.updateWorkspace({ expectedRevision: 0, change: { kind: 'session', sessionId: session.sessionId } }));
  const current = need(await app.updateWorkspace({ expectedRevision: 1, change: { kind: 'document', documentId: doc.documentRef.id } }));
  const config: ProviderConfig = { version: 1, name: 'P12', revision: 1, modelRef: { provider: 'p12', model: 'p12' }, native: { authPath: join(root, 'auth.json'), modelsPath: null },
    connection: { baseUrl: `http://127.0.0.1:${server.port}/v1`, api: 'openai-completions', contextWindow: 64000, maxTokens: 16000 }, parameters: { maxRetries: 0, maxRetryDelayMs: 100 } };
  const request = { sessionId: session.sessionId, clientSequence: 1, mode: 'prompt' as const, text: 'Check the current invoice source', config,
    workspace: { revision: current.revision, sessionId: session.sessionId, documentRef: current.documentRef, jobId: current.jobId, candidateRef: current.candidateRef } };

  async function run(sequence = 1) {
    let finish!: (event: Extract<AgentRunEvent, { type: 'run_finished' }>) => void;
    const done = new Promise<Extract<AgentRunEvent, { type: 'run_finished' }>>(resolve => { finish = resolve; });
    const accepted = need(await app.submitInput({ ...request, clientSequence: sequence }, { onEvent: event => { if (event.type === 'run_finished') finish(event); } }));
    return { accepted, terminal: await done };
  }
  const first=await run();
  expect(first.terminal.result).toMatchObject({ok:true,data:{status:'completed'}});
  const sessionId=session.sessionId;
  const originalView=need(await app.querySessionExtensions({sessionId}));
  const instance=originalView.instances[0]!;
  expect(instance.state).toBe('active');
  const actor={userId:'owner',orgId:'team',roles:['configurator']};
  const db=need(openTestDatabase(need(resolveProductPaths(join(root,'receipts')))));
  deferCleanup(()=>db.close());
  let blocked=true,granted=true,disposals=0;
  const route=createExtensionRoute(async user=>granted && user.userId===actor.userId?{app,sessionId,receipts:db}:null);
  const catalog=app.listResources.bind(app);
  app.listResources=async()=>{
    const result=need(await catalog());
    if(!blocked)return ok(result);
    const item=result.items.find(i=>i.ref.kind==='skill'&&i.ref.id==='invoice')!;
    return ok({...result,items:[{...item,enabled:true,dependencies:[{kind:'extension',...instance.ref}]}]});
  };
  const dispose=app.disposeSessionExtensions.bind(app);
  app.disposeSessionExtensions=async input=>{
    disposals++;
    need(await dispose(input));
    throw Error('response lost');
  };
  const base='http://localhost/api/v1/extensions';
  const list=async()=>route(new Request(base),actor);
  const call=(key:string,rev:number,enabled?:boolean)=>route(new Request(base+'/invoice-assist'+
    (enabled===undefined?'/instances/'+instance.instanceId+'/dispose':''),{method:enabled===undefined?'POST':'PATCH',
    headers:{'If-Match':'"'+rev+'"','Idempotency-Key':key,'Content-Type':'application/json'},
    body:enabled===undefined?undefined:JSON.stringify({enabled})}),actor);
  expect((await (await list()).json()).items).toContainEqual({extensionId:'invoice-assist',enabled:true,
    state:'running',rev:7,instanceId:instance.instanceId});
  const denied=await call('dependency',7,false);
  expect(denied.status).toBe(409);
  expect(await denied.json()).toMatchObject({blockedBy:['invoice']});
  blocked=false;
  expect(await (await call('disable',7,false)).json()).toEqual({enabled:false,rev:8});
  expect(await (await call('disable',7,false)).json()).toEqual({enabled:false,rev:8});
  expect((await call('disable',7,true)).status).toBe(409);
  expect((await call('late',7,false)).status).toBe(412);
  expect(need(await app.querySessionExtensions({sessionId})).instances[0]?.state).toBe('active');
  expect(await (await call('release',8)).json()).toEqual({state:'stopping'});
  const inspect=app.querySessionExtensions.bind(app);
  app.querySessionExtensions=async()=>ok({...originalView,instances:[]});
  expect((await (await list()).json()).items).toContainEqual({extensionId:'invoice-assist',enabled:false,
    state:'stopping',rev:8,instanceId:instance.instanceId});
  app.querySessionExtensions=inspect;
  expect(await (await call('release',8)).json()).toEqual({state:'released'});
  expect((await call('release',9)).status).toBe(409);
  expect((await call('stale',7)).status).toBe(412);
  expect(disposals).toBe(1);
  expect((await (await list()).json()).items).toContainEqual({extensionId:'invoice-assist',enabled:false,
    state:'released',rev:8,instanceId:instance.instanceId});
  granted=false;
  expect((await list()).status).toBe(404);
  expect((await call('release',8)).status).toBe(404);
  expect((await run(2)).terminal.result).toMatchObject({ok:true,data:{status:'completed'}});
  expect(need(await app.querySessionExtensions({sessionId})).instances.filter(i=>i.state==='active')).toHaveLength(0);
},60000);
