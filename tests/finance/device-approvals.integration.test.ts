import { expect, test } from 'bun:test';
import type { Result } from '@flowmate/contracts';
import { invoiceWorkToolsFixture } from '../support/invoice-work-tools.ts';
import { createApprovalStatusRoute } from '../../apps/web/src/approval-status/server.ts';

function need<T>(result: Result<T>): T { if (!result.ok) throw Error(result.error.code); return result.data; }

test('finance can read the original attempt but cannot approve from Web or replay a decision', async () => {
  const at = '2026-11-06T00:00:00.000Z';
  const f = await invoiceWorkToolsFixture({ at, configuration: { modelId: 'browser-model', thinkingLevel: 'off',
    tools: ['browser_request_read', 'browser_read_approved'], resources: { prompt: null, enabledSkills: [] },
    extensions: { enabledExtensions: [] }, workingDirectory: null, preferences: '' } });
  const target = { connectionId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    bindingId: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', origin: 'https://example.test' };
  const proposal = await f.database.transaction(scope => {
    const call = need(scope.toolCalls.request({ context: null, invoiceWorkScope: f.product.scope, runId: f.runId,
      sessionId: f.created.sessionId, nativeToolCallId: 'durable-task:browser-request', toolName: 'browser_request_read',
      toolVersion: '1', effect: 'LOCAL_WRITE', rawArguments: {}, requestedAt: at }));
    need(scope.toolCalls.fixArguments({ toolCallId: call.toolCallId, finalArguments: {} }));
    need(scope.toolCalls.start({ toolCallId: call.toolCallId, startedAt: at }));
    const created = need(scope.invoiceWorkBrowserReads.propose({ workId: f.created.workId, itemId: f.itemId,
      proposalToolCallId: call.toolCallId, target, at }));
    need(scope.toolCalls.finish({ toolCallId: call.toolCallId, result: { version: 1, committedCandidateId: null,
      status: 'succeeded', data: { proposalId: created.proposalId } },
      cleanup: { version: 1, stopped: true, stopReason: 'tool-completed', errors: [] }, endedAt: at, stoppedAt: at }));
    need(scope.invoiceWorks.linkPhase({ workId: f.created.workId, attemptId: f.attemptId, phaseId: f.phase.phaseId,
      nativeConversationId: 101, nativeSubmissionId: 201, at }));
    scope.db.query('UPDATE invoice_work_tool_calls SET feedback_native_entry_id=?,feedback_bytes=? WHERE tool_call_id=?').run(301, 100, call.toolCallId);
    scope.db.query('UPDATE invoice_work_phases SET closed_at=? WHERE id=?').run(at, f.phase.phaseId);
    return created;
  });
  const work = need(await f.database.read(scope => scope.invoiceWorks.get({ view: 'work', workId: f.created.workId })));
  const actor = {orgId:'team',userId:'owner',roles:['finance']};
  let granted=true;
  const route=createApprovalStatusRoute(async (user,id)=>granted && user.userId===actor.userId && id===f.created.workId ? f.database : null,()=>at);
  const url='http://localhost/api/v1/works/'+f.created.workId+'/approvals';
  const read=(query='',method='GET',user=actor)=>route(new Request(url+query,{method}),user);
  try {
    expect((await read('?limit=101')).status).toBe(422);
    expect((await read('?cursor=foreign')).status).toBe(422);
    expect((await read('','POST')).status).toBe(404);
    expect((await read('','GET',{...actor,roles:['applicant']})).status).toBe(404);
    const item={kind:'browser',attemptId:f.attemptId,actionId:proposal.proposalId,state:'pending'};
    expect(await (await read('?limit=1')).json()).toEqual({items:[item],next:null});
    const decide=()=>f.database.transaction(scope=>scope.invoiceWorkBrowserReads.decide({workId:f.created.workId,
      itemId:f.itemId,proposalId:proposal.proposalId,expectedRevision:work.work.revision,requestId:'desktop-1',
      decision:'approve',confirmedTarget:target},at));
    const approved=need(await decide());
    expect(need(await decide())).toEqual(approved);
    expect(await (await read()).json()).toEqual({items:[{...item,state:'approved'}],next:null});
    granted=false;
    expect((await read()).status).toBe(404);
    expect(await f.database.read(s=>s.db.query('SELECT execution_tool_call_id AS dispatched FROM invoice_work_browser_reads').get()))
      .toEqual({dispatched:null});
  } finally { await f.database.close(); }
});

test('desktop and touch show the original approval status without device controls',async()=>{
  const {chromium}=await import('playwright');
  const src=`import {createRoot} from 'react-dom/client';
    import {ApprovalStatus} from './apps/web/src/approval-status/approval-status.tsx';
    createRoot(document.querySelector('main')).render(<ApprovalStatus scope="team" workId={7}/>);`;
  const bundle=await Bun.build({entrypoints:['./trial.tsx'],files:{'./trial.tsx':src},target:'browser',
    minify:true,define:{'process.env.NODE_ENV':JSON.stringify('production')}});
  const js=await bundle.outputs.find(o=>o.path.endsWith('.js'))!.text();
  const css=await bundle.outputs.find(o=>o.path.endsWith('.css'))!.text();
  let revoked=false,requests=0,writes=0;
  const server=Bun.serve({hostname:'127.0.0.1',port:0,fetch(req){
    const url=new URL(req.url);
    if(url.pathname==='/') return new Response('<!doctype html><meta charset="utf-8"><style>'+css+
      '</style><main></main><script type="module" src="/app.js"></script>',{headers:{'content-type':'text/html'}});
    if(url.pathname==='/app.js') return new Response(js,{headers:{'content-type':'text/javascript'}});
    if(req.method!=='GET') writes++;
    if(url.pathname!=='/api/v1/works/7/approvals' || revoked) return new Response(null,{status:404});
    requests++;
    const second=url.searchParams.has('cursor');
    return Response.json({items:[{actionId:1,attemptId:3,kind:'desktop',state:second?'expired':'pending'}],
      next:second?null:'older'});
  }});
  try {
    const browser=await chromium.launch({channel:'chrome'});
    try {
      for(const [width,height] of [[1440,900],[1280,800],[390,844],[360,800]] as const){
        revoked=false;
        const page=await browser.newPage({viewport:{width,height},hasTouch:width<400});
        page.setDefaultTimeout(4000);
        await page.goto(server.url.href);
        await page.getByText(/请在原设备审批/).waitFor();
        expect(await page.getByRole('button').allTextContents()).toEqual(['刷新状态','下一页']);
        expect(await page.evaluate(()=>document.body.scrollWidth<=innerWidth)).toBe(true);
        const more=page.getByText('下一页');
        if(width<400) await more.tap(); else await more.press('Enter');
        await page.getByText(/授权已失效/).waitFor();
        await page.evaluate(()=>window.dispatchEvent(new Event('online')));
        await page.getByText(/请在原设备审批/).waitFor();
        revoked=true;
        await page.getByText('刷新状态').click();
        await page.getByRole('alert').waitFor();
        expect(await page.locator('li').count()).toBe(0);
        await page.close();
      }
      expect({requests,writes}).toEqual({requests:12,writes:0});
    } finally {await browser.close();}
  } finally {server.stop(true);}
},30000);
