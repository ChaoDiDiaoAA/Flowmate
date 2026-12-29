import { expect, test } from 'bun:test';
import { SQL } from 'bun';
import { randomUUID } from 'node:crypto';
import { migrateAuthority } from '../../packages/core/src/storage/self-hosted/migration.ts';
import { migrateControl } from '../../apps/pa-control/postgres.ts';
import { grantWorkRegistration } from '../../apps/web-api/src/works/handler.ts';
import { createAssignmentScope } from '../../packages/core/src/personal-agent/assignment-scope.ts';
import { createSupplementRoute } from '../../apps/web-api/src/supplement/handler.ts';
import { grantAttemptCommands } from '../../apps/web-api/src/attempts/hosted.ts';
import { createWebApi } from '../../apps/web-api/src/entry.ts';
import { openTestDatabase } from '../support/database.ts';
import { DurableInvoiceGovernor } from '../../packages/core/src/personal-agent/admission.ts';
import { ok, INVOICE_REVIEW_TOOL_NAMES, PersonalAgentConfigurationSchema } from '@flowmate/contracts';
import { invoiceWorkToolsFixture } from '../support/invoice-work-tools.ts';
import { PersonalTasksService } from '../../packages/core/src/personal-agent/tasks.ts';
import { InvoiceWorkService } from '../../packages/core/src/personal-agent/invoice-work.ts';
import { createAttemptRoute } from '../../apps/web-api/src/attempts/handler.ts';

test('a lost stop receipt and duplicate continue cannot produce a second successor', async () => {
  const configuration = PersonalAgentConfigurationSchema.parse({
    modelId:'controlled', thinkingLevel:'off', tools:INVOICE_REVIEW_TOOL_NAMES,
    resources:{prompt:null,enabledSkills:[]}, extensions:{enabledExtensions:[]}, workingDirectory:null,preferences:'',
  });
  const f = await invoiceWorkToolsFixture({ itemLane:true, configuration });
  const workId=f.created.workId, attemptId=f.attemptId, actor={ orgId:'org',userId:'owner',roles:['finance'] };
  const now = ()=>'2026-10-29T00:00:05.000Z';
  const original = new DurableInvoiceGovernor(f.database, now, () => false);
  try {
    expect(await original.remainingBudget(workId)).toMatchObject({ ok:true, data:{modelCalls:16} });
    for (let i = 0; i < 6; i++) {
      expect(await original.reserveModelRequest({workId, attemptId, sessionId:f.created.sessionId})).toMatchObject({ok:true});
    }
  } finally { await f.database.close(); }
  const started = performance.now();
  const reopened = openTestDatabase(f.paths);
  if (!reopened.ok) throw Error(reopened.error.code);
  f.database = reopened.data;
  const recovered = new DurableInvoiceGovernor(f.database, now, () => false);
  const checkRemaining = async () => {
    expect(await recovered.remainingBudget(workId)).toMatchObject({ok:true, data:{modelCalls:10}});
  };
  let confirmed=false, resumed=0, granted=true, allowed=false;
  const tasks = new PersonalTasksService({ database:f.database,now,
    runtime:{
      async stopAttempt({workId,sessionId,attemptId}) {
        return ok({workId,sessionId,attemptId,stopped:confirmed,reason:confirmed?'not-started' as const:'stop-unconfirmed' as const});
      },
      async getSubmission(){ return ok(null); }, async resumeAttempt(){ resumed++; return ok(undefined); }
    },
    phaseObserver:{ async reconcile(){return ok(null);} },
    async restoreAttempt(){return ok(undefined);}, async verifyModelUse(){return ok(undefined);}, onChanged(){} });
  const works = new InvoiceWorkService({ database:f.database,now,onChanged(){},assessExecution:() =>
    allowed ? ok({kind:'ready'}) : ok({kind:'waiting',reason:'需要原授权'}) });
  const route = createAttemptRoute(async (user,id) => granted && user.userId===actor.userId && id===workId ? {tasks,works} : null);
  const request = (path:string, key?:string, revision?:number, body?:unknown) => route(new Request(
    'https://workspace.test/api/v1/works/'+workId+path,{method:key?'POST':'GET',
      headers:key?{'Idempotency-Key':key,'If-Match':'"'+revision+'"',...(body ? {'Content-Type':'application/json'}:{})}:{},
      body:body ? JSON.stringify(body):undefined}),actor);
  const work = async () => {
    const result=await works.get({view:'work',workId});
    if (!result.ok) throw Error(result.error.code);
    return result.data.work;
  };
  const path = '/attempts/'+attemptId;
  try {
    await checkRemaining();
    console.log('Budget after restart, ms', Math.round(performance.now() - started));
    const before=await work();
    const lost=await request(path+'/stop','one',before.revision);
    expect(lost.status).toBe(202);
    await lost.body?.cancel();
    expect((await request(path+'/stop','one',before.revision)).status).toBe(202);
    expect((await request(path+'/stop','one',before.revision+1)).status).toBe(409);
    expect((await request(path+'/stop','another',before.revision)).status).toBe(412);
    const pending=await work();
    expect(pending.execution.stopUnconfirmed).toBe(true);
    const old = {expectedAttemptId:attemptId};
    expect((await request('/continue','immediate',pending.revision,old)).status).toBe(409);
    expect((await request('/continue','bad',pending.revision,{})).status).toBe(422);
    expect(await (await request(path)).json()).toEqual({attemptId,stopConfirmed:false,stoppedAt:null});
    confirmed=true;
    const stop=await tasks.reconcileStop({workId,attemptId});
    expect(stop).toMatchObject({ok:true,data:{closed:true}});
    expect(await (await request(path)).json()).toMatchObject({attemptId,stopConfirmed:true,stoppedAt:now()});
    const revision=(await work()).revision;
    expect(await (await request('/continue','no-grant',revision,old)).json()).toMatchObject({
      execution:{kind:'waiting',authorizationAccepted:false}});
    await checkRemaining();
    allowed=true;
    const next=await Promise.all([request('/continue','resume',revision,old),request('/continue','resume',revision,old)]);
    const accepted=await next[0]!.json();
    expect(accepted.execution.authorizationAccepted).toBe(true);
    expect(accepted.execution.attempt.attemptId).not.toBe(attemptId);
    expect(await next[1]!.json()).toEqual(accepted);
    await checkRemaining();
    expect((await request('/continue','resume',revision,{expectedAttemptId:null})).status).toBe(409);
    expect((await request('/continue','stale',revision,old)).status).toBe(412);
    expect((await request('/continue','old-attempt',accepted.revision,old)).status).toBe(412);
    expect((await request('/cancel','cancel',accepted.revision)).status).toBe(200);
    expect((await request('/cancel','cancel',accepted.revision)).status).toBe(200);
    expect((await request('/cancel','cancel',accepted.revision+1)).status).toBe(409);
    expect((await request('/cancel','expired',accepted.revision)).status).toBe(412);
    expect((await work()).status).toBe('cancelled');
    expect((await request('/continue','after-cancel',(await work()).revision,
      {expectedAttemptId:accepted.execution.attempt.attemptId})).status).toBe(409);
    expect((await request(path)).status).toBe(200);
    granted=false;
    expect((await request(path)).status).toBe(404);
    expect(resumed).toBe(0);
    expect(await f.database.read(s=>s.db.query('SELECT count(*) AS count FROM invoice_work_attempts').get())).toEqual({count:2});
  } finally { await f.database.close(); }
},30000);

test('delayed stop confirmation cannot enable the next attempt, and exit ends polling', async () => {
  const { chromium } = await import('playwright');
  const src = `import {createRoot} from 'react-dom/client';import {useState} from 'react';
import {AttemptActions} from './apps/web/src/attempts/attempt-actions.tsx';
function Controller(){
 const [attempt,setAttempt]=useState(1);
 return <><button onClick={()=>setAttempt(2)}>打开尝试 2</button>
 <AttemptActions scope="team" workId={45} attemptId={attempt} revision={attempt} stopRequested={false}
  stoppedAt={null} closed={false} csrf="test" reload={()=>{}} lookup={async()=>null}/></>
}
createRoot(document.querySelector('main')).render(<Controller/>);`;
  const bundle = await Bun.build({entrypoints:['./trial.tsx'],files:{'./trial.tsx':src},target:'browser',
    minify:true,define:{'process.env.NODE_ENV':JSON.stringify('production')}});
  const js=await bundle.outputs.find(o=>o.path.endsWith('.js'))!.text();
  const css=await bundle.outputs.find(o=>o.path.endsWith('.css'))!.text();
  const release = Promise.withResolvers<void>();
  let calls=0, writes=0, old=false, stopped=false, continued=0;
  const server = Bun.serve({hostname:'127.0.0.1',port:0,async fetch(req) {
    const path = new URL(req.url).pathname;
    if (path === '/') return new Response('<!doctype html><meta charset="utf-8"><style>'+css+
      '</style><main></main><script type="module" src="/app.js"></script>',{headers:{'content-type':'text/html'}});
    if (path === '/app.js') return new Response(js,{headers:{'content-type':'text/javascript'}});
    if (path.endsWith('/stop')) { writes++; return new Response(null,{status:503}); }
    if (path.endsWith('/continue')) {
      continued++;
      return Response.json({workId:45,revision:4,execution:{kind:'accepted',authorizationAccepted:true,attempt:{attemptId:2}}});
    }
    if (path.includes('/attempts/')) {
      calls++;
      if (old) await release.promise;
      return Response.json({attemptId:1,stopConfirmed:stopped,stoppedAt:stopped?'2026-12-26T10:00:00Z':null});
    }
    return new Response(null,{status:404});
  }});
  try {
    const browser=await chromium.launch({channel:'chrome'});
    try {
      const p=await browser.newPage({viewport:{width:390,height:844},hasTouch:true});
      p.setDefaultTimeout(5000);
      await p.goto(server.url.href);
      await p.getByText('停止本次').tap();
      await p.getByText('停止待确认，仍占用执行名额。').waitFor();
      const next=p.getByRole('button',{name:'继续处理'});
      expect(await next.isDisabled()).toBe(true);
      stopped=true;
      await p.getByText('查询停止状态').click();
      await p.getByText('原尝试已停稳。').waitFor();
      expect(await next.isEnabled()).toBe(true);
      await next.evaluate((b:HTMLButtonElement)=>{ b.click(); b.click(); });
      await p.getByText('已受理',{exact:true}).waitFor();
      expect(await next.count()).toBe(0);
      expect(continued).toBe(1);
      await p.reload();
      old=true;
      const sent=p.waitForRequest(req=>req.url().endsWith('/attempts/1'));
      await p.getByText('停止本次').click(); await sent;
      await p.getByText('打开尝试 2').click();
      release.resolve();
      await p.getByRole('heading',{name:'事项 W45 · 尝试 2'}).waitFor();
      expect(await next.isDisabled()).toBe(true);
      stopped=false;
      await p.getByText('停止本次').click();
      await p.getByText('未能确认停止，请重新查询。').waitFor();
      expect(await next.isDisabled()).toBe(true);
      old=false;
      await p.reload();
      await p.getByText('停止本次').click();
      await p.getByText('停止待确认，仍占用执行名额。').waitFor();
      await p.goto('about:blank');
      const last=calls;
      await Bun.sleep(1650);
      expect(calls).toBe(last);
      expect(writes).toBe(4);
    } finally { await browser.close(); }
  } finally { release.resolve(); server.stop(true); }
},30000);

const database = process.env.FM_TEST_DB;
test.skipIf(!database)('hosted stop survives loss after supplement and requires explicit continuation', async () => {
  if (!database || !/^flowmate_pa_test_[a-f0-9]{12}$/.test(database)) throw Error('test database required');
  const options = { adapter: 'postgres' as const, hostname: '127.0.0.1', port: 54321, database };
  const migration = new SQL({ ...options, username: database + '_migrator', password: process.env.FM_TEST_MIGRATOR! });
  const sql = new SQL({ ...options, username: database + '_app', password: process.env.FM_TEST_PASS! });
  const owner = { orgId: 'team', userId: 'finance', roles: ['finance'] };
  const a = { ...owner, userId: 'a', roles: ['applicant'] };
  const instanceId = randomUUID(), workspaceId = randomUUID();
  const members = new Set(['finance','a','b']);
  try {
    await migrateAuthority(migration, database);
    await migrateControl(migration, database, { instanceId, workspaceId, userId: owner.userId });
    await grantWorkRegistration(migration, database);
    await grantAttemptCommands(migration,database);
    await migration.begin(async tx => {
      await tx.unsafe('SET LOCAL ROLE ' + database + '_owner');
      const keys = tx`${instanceId},${workspaceId},7`;
      await tx`INSERT INTO pa.works VALUES(${keys},'team','finance',1,'open','{"current_attempt_id":3}')`;
      await tx`INSERT INTO pa.items VALUES(${keys},1,'unresolved','{"id":101,"version":"v1"}',null)`;
      await tx`INSERT INTO pa.attempts VALUES(${keys},3,'{"run_id":12,"stopped_at":null}')`;
      await tx`INSERT INTO pa.source_files VALUES(${keys},101,'v1','{}')`;
      await tx`INSERT INTO pa.todos VALUES(${keys},1,71,true,'{}')`;
    });
    const scope = await createAssignmentScope(sql, { instanceId, workspaceId, scope: owner },
      async (_tx, org, user) => org === owner.orgId && members.has(user));
    for (const [i,input] of [{member:'a',personal:true,mobile:true},{itemId:1,todoId:71,assigneeId:'a'}].entries())
      expect(await scope.change(owner,7,'assign'+i,i+1,input)).toMatchObject({revision:i+2});
    let checks = 0;
    const permits = async () => { checks++; return true; };
    const phone = createSupplementRoute(scope,'mobile',permits);


    const payload = { text:'销方税号见第 1 页',materials:[{id:101,version:'v1'}] };
    const base = 'http://localhost/api/v1/works/7';
    const post = (body: unknown = payload,key='SUP-07',rev=3) => new Request(base+'/items/1/todos/71/supplements',{
      method:'POST',headers:{'Content-Type':'application/json','If-Match':'"'+rev+'"','Idempotency-Key':key},body:JSON.stringify(body) });
    expect((await phone(post(),a)).ok).toBe(true);
    expect(checks).toBe(1);
    let admitted=0;
    const route=createAttemptRoute(async()=>({scope,async admit(){ admitted++; return true; }}));
    const source = `import {createRoot} from 'react-dom/client';
      import {AttemptActions} from './apps/web/src/attempts/attempt-actions.tsx';
      createRoot(document.querySelector('main')).render(<AttemptActions scope="team" workId={7} attemptId={3}
        revision={Number(location.search.slice(1))} stopRequested={location.search==='?5'}
        stoppedAt={null} closed={false} csrf="trial" reload={()=>{}} lookup={async()=>null}/>);`;
    const bundle=await Bun.build({entrypoints:['./host.tsx'],files:{'./host.tsx':source},target:'browser',
      minify:true,define:{'process.env.NODE_ENV':JSON.stringify('production')}});
    const js=await bundle.outputs.find(o=>o.path.endsWith('.js'))!.text();
    const css=await bundle.outputs.find(o=>o.path.endsWith('.css'))!.text();
    const token=randomUUID();
    const server=Bun.serve({hostname:'127.0.0.1',port:0,async fetch(req):Promise<Response>{
      const path=new URL(req.url).pathname;
      if (path==='/') return new Response('<!doctype html><meta charset="utf-8"><style>'+css+
        '</style><main></main><script type="module" src="/app.js"></script>',{headers:{'content-type':'text/html',
        'Set-Cookie':'__Host-flowmate='+token+'; Secure; Path=/; HttpOnly; SameSite=Strict'}});
      if(path==='/app.js') return new Response(js,{headers:{'content-type':'text/javascript'}});
      return api(req);
    }});
    const api=createWebApi({origin:server.url.origin,business:route,audit(){},
      operations:{async lookupOperation(){return null;},async waitForChange(){}},
      source:{async lookup(t){return t===token?{orgId:'team',userId:'finance',csrf:'trial',expiresAt:new Date(Date.now()+60000).toISOString()}:null;},
        async membership(){return {orgId:'team',roles:['finance']};},async memberships(){return {items:[],next:null};},
        async revoke(){},async redeem(){return null;},async rotate(){return null;}}});
    const {chromium}=await import('playwright');
    try {
      const browser=await chromium.launch({channel:'chrome'});
      try {
        const page=await browser.newPage();
        page.setDefaultTimeout(5000);
        await page.route('**/attempts/3/stop',async r=>{
          const result=await r.fetch();
          expect(result.status()).toBe(202);
          await r.abort();
        });
        await page.goto(server.url.href+'?4');
        await page.getByText('停止本次').click();
        await page.getByText('停止待确认，仍占用执行名额。').waitFor();
        await page.close();
        const phonePage=await browser.newPage({hasTouch:true,viewport:{width:390,height:844}});
        phonePage.setDefaultTimeout(5000);
        await phonePage.goto(server.url.href+'?5');
        await phonePage.getByText('停止待确认，仍占用执行名额。').waitFor();
        expect(await phonePage.getByText('继续处理').isDisabled()).toBe(true);
        const resume=(key:string)=>route(new Request(base+'/continue',{method:'POST',headers:{
          'Idempotency-Key':key,'If-Match':'"5"','Content-Type':'application/json'},body:'{"expectedAttemptId":3}'}),owner);
        expect((await resume('early')).status).toBe(409);
        expect(admitted).toBe(0);
        await scope.withWork(owner,'finance',7,async tx=>{
          await tx`UPDATE pa.attempts SET facts=facts||'{"stopped_at":"2026-12-23T12:00:00Z"}'::jsonb WHERE attempt_id=3`;
        });
        await phonePage.getByText('查询停止状态').tap();
        await phonePage.getByText('原尝试已停稳。').waitFor();
        await phonePage.getByText('继续处理').tap();
        await phonePage.getByText('已排队').waitFor();
        expect((await resume('late')).status).toBe(412);
        expect(admitted).toBe(1);
        const cancel=(key:string,revision:number)=>route(new Request(base+'/cancel',{method:'POST',
          headers:{'Idempotency-Key':key,'If-Match':'"'+revision+'"'}}),owner);
        expect((await cancel('end',6)).status).toBe(200);
        expect((await cancel('end',6)).status).toBe(200);
        expect((await cancel('end',7)).status).toBe(409);
        expect((await cancel('late-cancel',6)).status).toBe(412);
        expect((await route(new Request(base+'/attempts/3'),owner)).status).toBe(200);
        members.delete('finance');
        expect((await route(new Request(base+'/attempts/3'),owner)).status).toBe(404);
        members.add('finance');
        expect(await scope.withWork(owner,'finance',7,async tx=>(await tx`SELECT
          (SELECT count(*)::int FROM pa.inputs) inputs,(SELECT count(*)::int FROM pa.stop_requests) stops,
          (SELECT count(*)::int FROM pa.attempts) attempts`)[0])).toEqual({inputs:1,stops:1,attempts:2});
      } finally { await browser.close(); }
    } finally { server.stop(true); }
  } finally { await Promise.all([sql.close(),migration.close()]); }
},60000);
