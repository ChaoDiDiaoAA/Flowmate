import { expect, test } from 'bun:test';
import { join } from 'node:path';
import { PersonalAgentConfigurationSchema, type AcceptInvoiceCandidateRequest,
  type Result } from '@flowmate/contracts';
import { createPersonalAgentRepository } from '../../packages/core/src/personal-agent/agent-repository.ts';
import { createInvoiceWorkRepository, type InvoiceWorkRepository } from '../../packages/core/src/personal-agent/repository.ts';
import type { SqlDatabaseStore } from '../../packages/core/src/storage/database.ts';
import { createFileStore } from '../../packages/core/src/storage/file-store.ts';
import { createDocumentService } from '../../packages/data/src/documents.ts';
import { validateHumanInvoiceCandidate } from '../../packages/employee-invoice/src/validation.ts';
import { makeCurrentSelectedCandidate } from '../support/selected-candidate.ts';

function need<T>(result: Result<T>): T {
  if (!result.ok) throw Error(`${result.error.code}: ${result.error.message}`);
  return result.data;
}

async function fixture(memberCount = 2) {
  const database = await makeCurrentSelectedCandidate(true), at = database.stamp;
  const paths = { root: database.root, databaseFile: database.db.filename, artifactsDir: join(database.root, 'artifacts'),
    outputsDir: join(database.root, 'outputs'), logsDir: join(database.root, 'logs'), runtimeDir: join(database.root, 'runtime') };
  const files = createFileStore(paths, database);
  const documents = createDocumentService({ paths, files, allowedSourceRoot: database.root, now: () => at,
    transaction: operation => database.transaction(scope => operation({ repository: scope.documents,
      files: { read: (artifact, name) => files.read(artifact, name, scope.contents) } })) });
  const first = need(await database.read(scope => scope.documents.get(1)));
  const members = [first.documentRef];
  if (memberCount > 1) {
    const sourceText = 'Other invoice total 2.00';
    members.push(need(await documents.importPrepared({ contract: 'flowmate-prepared-invoice/v1', sample: 'other-work-invoice',
      original: { name: 'source.md', base64: Buffer.from(sourceText).toString('base64') }, sourceText,
      pages: [{ page: 1, blocks: [{ id: 'b1', kind: 'text', text: sourceText, sourceIndex: 0,
        sourceType: 'prepared-text', bbox: null }] }] })).documentRef);
  }
  const command = <T>(action: (repository: InvoiceWorkRepository, scope: SqlDatabaseStore) => T) =>
    database.transaction(scope => action(createInvoiceWorkRepository(scope.db), scope));
  const query = <T>(action: (repository: InvoiceWorkRepository, scope: SqlDatabaseStore) => T) =>
    database.read(scope => action(createInvoiceWorkRepository(scope.db), scope));
  const agent = need(await command((_repository, scope) => createPersonalAgentRepository(scope.db).ensureDefault(
    PersonalAgentConfigurationSchema.parse({ modelId: null, thinkingLevel: 'off', resources: { prompt: null, enabledSkills: [] },
      extensions: { enabledExtensions: [] }, tools: [], workingDirectory: null, preferences: '' }), at)));
  const created = need(await command(repository => repository.create({ personalAgentId: agent.personalAgentId,
    expectedAgentRevision: agent.revision, requestId: 'create-disposition-work', goal: 'Review this fixed invoice set.',
    documents: members }, { at, admission: { kind: 'queued' } })));
  const view = async () => {
    const result = need(await query(repository => repository.get({ view: 'work', workId: created.workId, limit: 100 })));
    if (result.view !== 'work') throw Error('Expected the original Work member page.');
    return result;
  };
  const acceptRequest: AcceptInvoiceCandidateRequest = { operationRef: JSON.stringify(['team','reviewer','decision-b']), jobId: database.jobId,
    candidateId: database.candidateId, expectedCandidateId: database.candidateId,
    expectedRevision: database.selectedWorkspace.revision, dirty: false };
  // This is the original component business record, not UI confirmation or native execution proof.
  const accept = () => command((_repository, scope) => scope.candidates.accept({ ...acceptRequest, at,
    validate: (draft, ref) => validateHumanInvoiceCandidate(draft, ref, {
      readParsedForWorkspace: id => documents.readParsedForWorkspace(id, { repository: scope.documents,
        files: { read: (artifact, name) => files.read(artifact, name, scope.contents) } }),
    }) }));
  return { database, at, members, command, query, agent, created, view, acceptRequest, accept };
}

import { createDispositionRoute } from '../../apps/web-api/src/disposition/handler.ts';

test('only a matching acceptance can be linked; duplicate commands retain one closure', async () => {
  const f = await fixture(), {work,items} = await f.view();
  const actor = {orgId:'team',userId:'reviewer',roles:['reviewer','finance']};
  let allowed = true;
  const route = createDispositionRoute(f.database, () => f.at, user => allowed && user.orgId === 'team');
  const url = 'https://workspace.test/api/v1/works/' + work.workId;
  const closure = async () => (await route(new Request(url+'/closure'),actor)).json();
  const post = (index:number,key:string,revision:number,decision:unknown,who=actor) => route(new Request(
    url+'/items/'+items[index]!.itemId+'/disposition',{method:'POST',body:JSON.stringify({decision}),
      headers:{'Content-Type':'application/json','Idempotency-Key':key,'If-Match':'"'+revision+'"'}}),who);
  const accepted = {kind:'accepted',decisionRef:'decision-b'};
  expect((await post(0,'none',work.revision,accepted)).status).toBe(404);
  need(await f.accept());
  expect(await closure()).toMatchObject({unresolved:2,closed:false});
  expect((await post(1,'wrong',work.revision,accepted)).status).toBe(409);
  expect((await post(0,'cross',work.revision,accepted,{...actor,userId:'another'})).status).toBe(404);
  expect((await post(1,'invalid',work.revision,{kind:'rejected',reason:' '})).status).toBe(422);
  expect((await post(0,'source',work.revision,{...accepted,candidateId:f.database.candidateId})).status).toBe(422);
  const result = await post(0,'link',work.revision,accepted);
  expect(result.status).toBe(200);
  const receipt = await result.json();
  expect(await route.lookup(actor,work.workId,items[0]!.itemId,'link')).toMatchObject({operation:'disposeItem',requestId:'link'});
  expect(await route.lookup(actor,work.workId,items[1]!.itemId,'link')).toBeNull();
  const receiptUrl=url+'/items/'+items[0]!.itemId+'/disposition?requestId=link';
  expect(await (await route(new Request(receiptUrl),actor)).json()).toMatchObject({operation:'disposeItem',requestId:'link'});
  expect((await route(new Request(receiptUrl),{...actor,roles:['finance']})).status).toBe(404);
  expect(receipt).toMatchObject({itemId:items[0]!.itemId,revision:work.revision+1,disposition:'accepted'});
  expect(await closure()).toMatchObject({unresolved:1,closed:false});
  const excluded = {kind:'excluded',reason:'不属于本批次'};
  expect((await post(1,'stale',work.revision,excluded)).status).toBe(412);
  const final = await post(1,'end',receipt.revision,excluded);
  expect(final.status).toBe(200);
  const ended = await closure();
  expect(ended).toEqual({unresolved:0,pendingWrites:0,closed:true});
  expect(await (await post(0,'link',work.revision,accepted)).json()).toEqual(receipt);
  expect((await post(1,'end',receipt.revision,{...excluded,reason:'改变理由'})).status).toBe(409);
  expect(await closure()).toEqual(ended);
  allowed = false;
  expect(await route.lookup(actor,work.workId,items[0]!.itemId,'link')).toBeNull();
  expect((await route(new Request(url+'/closure'),actor)).status).toBe(404);
  expect((await post(0,'link',work.revision,accepted)).status).toBe(404);
});

test('an open phase blocks closure even when the last item has been disposed', async () => {
  const f = await fixture(1), {work,items} = await f.view(), selected=items[0]!, attempt=f.created.execution.attempt!;
  need(await f.command(repository => repository.freezePhase({workId:work.workId,attemptId:attempt.attemptId,itemId:selected.itemId,
    requestId:'still-writing',kind:'prompt',at:f.at,basis:{contextSnapshotId:null,inputIds:[],documentRefs:[selected.documentRef],
      configurationRevision:f.agent.revision,itemRevision:selected.revision}})));
  need(await f.command(repository=>repository.disposeItem({workId:work.workId,itemId:selected.itemId,
    expectedRevision:work.revision,requestId:'exclude-last',decision:{kind:'excluded',reason:'非本次报销'}},{at:f.at})));
  const route = createDispositionRoute(f.database,()=>f.at,()=>true);
  const response = await route(new Request('https://workspace.test/api/v1/works/'+work.workId+'/closure'),
    {userId:'reviewer',orgId:'team',roles:['finance']});
  expect(await response.json()).toEqual({unresolved:0,pendingWrites:1,closed:false});
  expect((await f.view()).work.status).toBe('open');
});

test('browser links a decision separately and the other window sees closure only after the second disposition', async () => {
  const { chromium } = await import('playwright');
  const { database, at, view, accept } = await fixture();
  const { work, items } = await view();
  need(await accept());
  const source = `import {createRoot} from 'react-dom/client';import {DispositionPanel} from './apps/web/src/disposition/disposition-panel.tsx';
const params=new URLSearchParams(location.search);
createRoot(document.querySelector("main")).render(<DispositionPanel scope="team" csrf="qa" workId={Number(params.get("work"))} itemId={Number(params.get("item"))} revision={Number(params.get("rev"))} decisionRef={params.has('accept')?'decision-b':undefined}
canReadClosure={true} refresh={()=>{}} lookup={async()=>null}/>);`;
  const build = await Bun.build({entrypoints:['./trial.tsx'],files:{'./trial.tsx':source},target:'browser',
    minify:true,define:{'process.env.NODE_ENV':JSON.stringify('production')}});
  const js = await build.outputs.find(o=>o.path.endsWith('.js'))!.text();
  const css = await build.outputs.find(o=>o.path.endsWith('.css'))!.text();
  const actor = {userId:'reviewer',orgId:'team',roles:['finance','reviewer']};
  const route = createDispositionRoute(database,()=>at,()=>true);
  let posts = 0;
  const server = Bun.serve({hostname:'127.0.0.1',port:0,fetch(request) {
    const path = new URL(request.url).pathname;
    if (path === '/') return new Response('<!doctype html><meta charset="utf-8"><style>'+css+
      '</style><main></main><script type="module" src="/app.js"></script>',{headers:{'content-type':'text/html'}});
    if (path === '/app.js') return new Response(js,{headers:{'content-type':'text/javascript'}});
    if (request.method === 'POST') posts++;
    return route(request,actor);
  }});
  try {
    const browser = await chromium.launch({channel:'chrome'});
    try {
      const wide = await browser.newPage({viewport:{width:1440,height:900}});
      const phone = await browser.newPage({viewport:{width:390,height:844},hasTouch:true});
      wide.setDefaultTimeout(5000); phone.setDefaultTimeout(5000);
      const url = server.url.href+'?work='+work.workId+'&item=';
      await wide.goto(url+items[0]!.itemId+'&rev='+work.revision+'&accept');
      await wide.getByText('未处置 2',{exact:false}).waitFor();
      expect(posts).toBe(0);
      await wide.getByText('确认最终处置').press('Enter');
      await wide.getByText('未处置 1',{exact:false}).waitFor();
      await phone.goto(url+items[1]!.itemId+'&rev='+(work.revision+1));
      const submit = phone.getByText('确认最终处置');
      expect(await submit.isDisabled()).toBe(true);
      await phone.getByLabel('处置理由').fill('这张票不在本次报销范围内。');
      await submit.tap();
      await phone.getByText('已结项',{exact:false}).waitFor();
      await wide.getByText('刷新结项状态').click();
      await wide.getByText('已结项',{exact:false}).waitFor();
      expect(posts).toBe(2);
      expect(await phone.evaluate(()=>document.body.scrollWidth<=innerWidth)).toBe(true);
    } finally { await browser.close(); }
  } finally { server.stop(true); }
},30000);
