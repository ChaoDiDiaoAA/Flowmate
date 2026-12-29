import { expect, test } from 'bun:test';
import { SQL } from 'bun';
import { randomUUID } from 'node:crypto';
import { migrateAuthority } from '../../packages/core/src/storage/self-hosted/migration.ts';
import { migrateControl } from '../../apps/pa-control/postgres.ts';
import { grantWorkRegistration } from '../../apps/web-api/src/works/handler.ts';
import { createAssignmentScope } from '../../packages/core/src/personal-agent/assignment-scope.ts';
import { createSupplementRoute } from '../../apps/web-api/src/supplement/handler.ts';
import { disconnectOnce } from '../support/supplement-disconnect.ts';

const database = process.env.FM_TEST_DB;
test.skipIf(!database)('a lost reply preserves one input and never grants a new attempt', async () => {
  if (!database || !/^flowmate_pa_test_[a-f0-9]{12}$/.test(database)) throw Error('test database required');
  const options = { adapter: 'postgres' as const, hostname: '127.0.0.1', port: Number(process.env.FM_TEST_PORT ?? 54321), database };
  const migration = new SQL({ ...options, username: database + '_migrator', password: process.env.FM_TEST_MIGRATOR! });
  const sql = new SQL({ ...options, username: database + '_app', password: process.env.FM_TEST_PASS! });
  const owner = { orgId: 'team', userId: 'finance', roles: ['finance'] };
  const a = { ...owner, userId: 'a', roles: ['applicant'] }, b = { ...a, userId: 'b' };
  const instanceId = randomUUID(), workspaceId = randomUUID();
  const members = new Set(['finance','a','b']);
  try {
    await migrateAuthority(migration, database);
    await migrateControl(migration, database, { instanceId, workspaceId, userId: owner.userId });
    await grantWorkRegistration(migration, database);
    await migration.begin(async tx => {
      await tx.unsafe('SET LOCAL ROLE ' + database + '_owner');
      const keys = tx`${instanceId},${workspaceId},7`;
      await tx`INSERT INTO pa.works VALUES(${keys},'team','finance',1,'open','{"current_attempt_id":3}')`;
      await tx`INSERT INTO pa.items VALUES(${keys},1,'unresolved','{"id":101,"version":"v1"}',null)`;
      await tx`INSERT INTO pa.attempts VALUES(${keys},3,'{"run_id":12,"stopped_at":"2026-12-23T12:00:00Z"}')`;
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
    const pc = createSupplementRoute(scope,'personal',permits);
    const finance = createSupplementRoute(scope,'finance',permits);
    const payload = { text:'销方税号见第 1 页',materials:[{id:101,version:'v1'}] };
    const base = 'http://localhost/api/v1/works/7';
    const post = (body: unknown = payload,key='sup-71',rev=3) => new Request(base+'/items/1/todos/71/supplements',{
      method:'POST',headers:{'Content-Type':'application/json','If-Match':'"'+rev+'"','Idempotency-Key':key},body:JSON.stringify(body) });
    const lookup = (key='sup-71',kind='supplement') => new Request(base+'/operations/'+key+'?operation='+kind);
    expect(await (await pc(lookup(),a)).json()).toEqual({receipt:null});
    expect((await phone(post({text:' ',materials:[]} ),a)).status).toBe(422);
    expect((await phone(post({ ...payload, materials:[{id:101,version:'v2'}] }),a)).status).toBe(404);
    expect((await phone(post(),b)).status).toBe(404);
    const before=await scope.read(a,'mobile','todos',71,null,1);
    expect(before).toMatchObject({todo:{todoId:71,revision:3,state:'open'},document:{id:101,version:'v1'}});
    const drop = disconnectOnce(req => phone(req,a));
    await expect(drop(post())).rejects.toThrow('response_lost');
    const { receipt } = await (await pc(lookup(),a)).json();
    expect(receipt).toMatchObject({operation:'supplement',workId:7,itemId:1,todoId:71,requestId:'sup-71',
      inputId:1,saved:true,revision:4,execution:{kind:'waiting',authorizationAccepted:false,attempt:null}});
    expect(await scope.read(a,'personal','todos',71,null,1)).toMatchObject({todo:{state:'submitted',revision:4}});
    expect(checks).toBe(0);
    expect(JSON.stringify(receipt)).not.toContain(payload.text);
    expect(await (await finance(lookup(),owner)).json()).toEqual({receipt});
    expect(await (await phone(post(),a)).json()).toEqual(receipt);
    expect(await scope.read(a,'mobile','todos',71,null,1)).toMatchObject({
      todo:{todoId:71,state:'submitted',revision:4},document:{id:101,version:'v1'}});
    expect((await phone(post({ ...payload,text:'替换税号' }),a)).status).toBe(409);
    expect((await phone(post(payload,'new'),a)).status).toBe(412);
    expect((await pc(lookup(),b)).status).toBe(404);
    expect(await (await finance(lookup('sup-71','cancelWork'),owner)).json()).toEqual({receipt:null});
    await scope.change(owner,7,'revoke',4,{member:'a',personal:true,mobile:false});
    expect((await phone(post(),a)).status).toBe(404);
    expect((await phone(lookup(),a)).status).toBe(404);
    expect(await (await pc(lookup(),a)).json()).toEqual({receipt});
    await sql.begin(async tx => {
      await tx`SELECT set_config('pa.instance',${instanceId},true),set_config('pa.workspace',${workspaceId},true)`;
      const [row] = await tx`SELECT (SELECT count(*)::int FROM pa.inputs) AS inputs,
        (SELECT facts->>'text' FROM pa.inputs) AS note,(SELECT count(*)::int FROM pa.attempts) AS attempts,
        (SELECT version FROM pa.source_files) AS version,(SELECT count(*)::int FROM pa.candidates) AS candidates`;
      expect(row).toEqual({inputs:1,note:payload.text,attempts:1,version:'v1',candidates:0});
    });
    await migration.begin(async tx => {
      await tx.unsafe('SET LOCAL ROLE '+database+'_owner');
      await tx`UPDATE pa.attempts SET facts='{"run_id":13,"stopped_at":null}' WHERE work_id=7`;
    });
    const active = await pc(post(payload,'second',5),a);
    expect(await active.json()).toMatchObject({inputId:2,saved:true,execution:{kind:'pending-boundary',
      attempt:{attemptId:3,runId:13},authorizationAccepted:true}});
    expect(checks).toBe(1);
    await migration.begin(async tx => {
      await tx.unsafe('SET LOCAL ROLE '+database+'_owner');
      await tx`UPDATE pa.attempts SET facts='{"run_id":13,"status":"failed"}' WHERE work_id=7`;
    });
    const failed = await pc(post(payload,'third',6),a);
    expect(await failed.json()).toMatchObject({saved:true,execution:{kind:'waiting',authorizationAccepted:false}});
    expect(checks).toBe(1);
  } finally { await Promise.all([sql.close(),migration.close()]); }
},30000);

test('double submission and a missing response keep the original key until a matching receipt arrives', async () => {
  const { chromium } = await import('playwright');
  const src = `import {createRoot} from 'react-dom/client';import {SupplementForm} from './apps/web/src/supplement/supplement-form.tsx';
const url=new URL(location.href);
createRoot(document.querySelector('main')).render(<SupplementForm scope="qa" csrf="fixture" readOnly={url.searchParams.has('finance')}
 todo={{workId:7,itemId:1,todoId:71,revision:Number(url.searchParams.get("rev"))||3}} materials={[{id:101,version:'v1'}]} refresh={()=>{}}/>);`;
  const bundle = await Bun.build({ entrypoints:['./trial.tsx'],files:{'./trial.tsx':src},target:'browser',
    minify:true,define:{'process.env.NODE_ENV':JSON.stringify('production')} });
  const js = await bundle.outputs.find(o => o.path.endsWith('.js'))!.text();
  const css = await bundle.outputs.find(o => o.path.endsWith('.css'))!.text();
  let requestId = '', posts = 0, reads = 0;
  const server = Bun.serve({hostname:'127.0.0.1',port:0,fetch(request) {
    const path = new URL(request.url).pathname;
    if (path === '/') return new Response('<!doctype html><meta charset="utf-8"><style>' + css +
      '</style><main></main><script type="module" src="/app.js"></script>',{headers:{'content-type':'text/html'}});
    if (path === '/app.js') return new Response(js,{headers:{'content-type':'text/javascript'}});
    if (path === '/api/v1/works/7/items/1/todos/71/supplements' && request.method === 'POST') {
      posts++; requestId = request.headers.get('Idempotency-Key') ?? '';
      return new Response(null,{status:503});
    }
    if (requestId && path === '/api/v1/works/7/operations/' + requestId && request.method === 'GET') {
      reads++;
      return Response.json({receipt: reads === 1 ? null : {workId:7,itemId:1,todoId:reads === 2 ? 72 : 71,
        operation:'supplement',requestId,inputId:301,revision:4,receivedAt:'2026-12-26T12:00:00Z',saved:true,
        execution:{kind:'waiting',authorizationAccepted:false,attempt:null}}});
    }
    return new Response(null,{status:404});
  }});
  try {
    const browser = await chromium.launch({channel:'chrome'});
    try {
      const page = await browser.newPage({viewport:{width:390,height:844},hasTouch:true});
      page.setDefaultTimeout(5000);
      await page.goto(server.url.href);
      await page.getByLabel('补充说明').fill('说明不会保存在查询凭证中');
      await page.locator('button[type=submit]').evaluate((btn: HTMLButtonElement) => { btn.click(); btn.click(); });
      await page.getByText('尚未查到保存结果，请按原请求号查询。').waitFor();
      await page.reload();
      const query = page.getByText('查询原回执',{exact:true});
      for (let i = 0; i < 2; i++) {
        await query.tap();
        await page.getByText('尚未查到保存结果，请按原请求号查询。').waitFor();
        expect(await page.locator('code').innerText()).toBe(requestId);
        expect(await page.locator('button[type=submit]').count()).toBe(0);
      }
      await query.tap();
      await page.getByText('已保存补件 301',{exact:false}).waitFor();
      expect({posts,reads}).toEqual({posts:1,reads:3});
    } finally { await browser.close(); }
  } finally { server.stop(true); }
},30000);
