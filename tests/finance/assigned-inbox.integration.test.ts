import { expect, test } from 'bun:test';
import { SQL } from 'bun';
import { randomUUID } from 'node:crypto';
import { migrateAuthority } from '../../packages/core/src/storage/self-hosted/migration.ts';
import { migrateControl } from '../../apps/pa-control/postgres.ts';
import { grantWorkRegistration } from '../../apps/web-api/src/works/handler.ts';
import { createAssignmentScope } from '../../packages/core/src/personal-agent/assignment-scope.ts';
import { createAssignmentRoute } from '../../apps/web-api/src/assignments/handler.ts';

const database = process.env.FM_TEST_DB;
test.skipIf(!database)('transfer preserves the original todo and removes access on both terminals', async () => {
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
      await tx`INSERT INTO pa.works VALUES(${keys},'team','finance',1,'open','{}')`;
      await tx`INSERT INTO pa.items VALUES(${keys},1,'unresolved','{"id":101,"version":"v1","job_id":11,"candidate_id":14,"candidate_sequence":2}',null)`;
      const fields_json=JSON.stringify({values:{invoiceNumber:{normalized:'A-001'},sellerName:{normalized:'文具店'},
        totalAmount:{normalized:'113.00'},currency:{normalized:'CNY'},sellerTaxId:{normalized:'private'}}});
      await tx`INSERT INTO pa.candidates VALUES(${keys},1,14,2,${JSON.stringify({job_id:11,fields_json})}::text::jsonb)`;
      await tx`INSERT INTO pa.todos VALUES(${keys},1,71,true,'{}')`;
    });
    const scope = await createAssignmentScope(sql, { instanceId, workspaceId, scope: owner },
      async (_tx, org, user) => org === owner.orgId && members.has(user));
    const pc = createAssignmentRoute(scope, 'personal'), phone = createAssignmentRoute(scope, 'mobile');
    const finance = createAssignmentRoute(scope, 'finance');
    const access='http://localhost/api/v1/works/7/access';
    expect(await (await finance(new Request(access),owner)).json()).toEqual({
      workId:7,revision:1,targets:[{itemId:1,todoId:71}]});
    expect((await pc(new Request(access),owner)).status).toBe(404);
    expect((await finance(new Request(access),a)).status).toBe(404);
    const write = (key: string, revision: number, input: object, actor = owner) => {
      const grant = 'member' in input;
      return finance(new Request('http://localhost/api/v1/works/7/' + (grant ? 'access' : 'items/1/todos/71'), {
        method: grant ? 'PUT' : 'PATCH', body: JSON.stringify(input),
        headers: { 'content-type':'application/json', 'If-Match':'"' + revision + '"', 'Idempotency-Key':key }
      }), actor);
    };
    const read = (actor: typeof a, path: string, route = pc) => route(new Request('http://localhost/api/v1/me/' + path), actor);
    const grant = { member:'a', personal:true, mobile:true };
    expect((await write('access',1,grant,a)).status).toBe(404);
    expect(await (await write('access',1,grant)).json()).toEqual({ revision:2 });
    expect(await (await write('access',1,grant)).json()).toEqual({ revision:2 });
    expect((await write('access',1,{ ...grant, mobile:false })).status).toBe(409);
    expect((await write('assign',2,{assigneeId:'a'})).status).toBe(200);
    expect(await (await finance(new Request(access+'/operations/assign'),owner)).json())
      .toEqual({workId:7,requestId:'assign',revision:3});
    expect((await write('invalid',3,{assigneeId:'unknown'})).status).toBe(404);
    expect((await (await read(a,'todos')).json()).items[0].invoice)
      .toEqual({invoiceNumber:'A-001',sellerName:'文具店',currency:'CNY',total:'113.00'});
    expect((await (await read(a,'todos/71')).json()).candidate).toEqual({jobId:11,candidateId:14,sequence:2});
    expect((await read(a,'todos/71',phone)).headers.get('ETag')).toBe('"3"');
    expect(await (await read(a,'works/7')).json()).toMatchObject({items:[{itemId:1}]});
    expect((await read({ ...a, orgId:'elsewhere' },'todos/71')).status).toBe(404);
    expect((await write('grant-b',3,{ ...grant, member:'b', mobile:false })).status).toBe(200);
    expect((await write('old',3,{assigneeId:'b'})).status).toBe(412);
    const results = await Promise.all([write('transfer',4,{assigneeId:'b'}),write('transfer',4,{assigneeId:'b'})]);
    expect(await results[0]!.json()).toEqual(await results[1]!.json());
    expect(await scope.receipt(owner,7,'transfer')).toMatchObject({ revision:5, todo: { todoId:71 } });
    expect(await scope.receipt(a,7,'transfer')).toBeNull();
    for (const terminal of [pc,phone]) {
      expect(await (await read(a,'todos',terminal)).json()).toEqual({ items:[], next:null });
      expect((await read(a,'todos/71',terminal)).status).toBe(404);
      expect(await (await read(a,'works/7',terminal)).json()).toEqual({ items:[], next:null });
    }
    let writes = 0;
    const attempt = (user: typeof a) => scope.withTodo(user,'personal',{workId:7,itemId:1,todoId:71},async () => ++writes);
    expect(await attempt(a)).toBeNull();
    expect(writes).toBe(0);
    expect(await attempt(b)).toBe(1);
    const check = (user: typeof a) => scope.withWork(user,'personal',7,async (_tx,assigned) => assigned(1,71));
    expect(await check(a)).toBe(false);
    expect(await check(b)).toBe(true);
    expect(await scope.withWork(b,'finance',7,async () => true)).toBeNull();
    expect(await (await read(b,'todos/71')).json()).toMatchObject({todo:{todoId:71,revision:5},document:{id:101,version:'v1'}});
    expect((await read(b,'todos/71',phone)).status).toBe(404);
    expect((await write('remove',5,{member:'b',personal:false,mobile:false})).status).toBe(200);
    expect(await (await read(b,'works')).json()).toEqual({items:[],next:null});
    expect((await read(b,'works/7')).status).toBe(404);
    expect(await attempt(b)).toBeNull();
    expect(await check(b)).toBeNull();
    members.delete('a');
    expect((await read(a,'works/7')).status).toBe(404);
    await sql.begin(async tx => {
      await tx`SELECT set_config('pa.instance',${instanceId},true),set_config('pa.workspace',${workspaceId},true)`;
      const [counts] = await tx`SELECT (SELECT count(*)::int FROM pa.todos) AS todos,(SELECT count(*)::int FROM pa.events) AS changes`;
      expect(counts).toEqual({ todos:1, changes:5 });
    });
  } finally { await Promise.all([sql.close(),migration.close()]); }
},30000);

test('returning to the foreground discards stale details and counts, and recovers without a write', async () => {
  const { chromium } = await import('playwright');
  const source = `import {createRoot} from 'react-dom/client';
    import {useState} from 'react';
    import {AssignedWorks} from './apps/web/src/inbox/assigned-works.tsx';
    function Page() {
      const [current,setCurrent] = useState(null);
      return <><AssignedWorks scope="team/a" openTodo={setCurrent} clearDetail={()=>setCurrent(null)} />
        {current && <div>原件 {current.document.id}</div>}</>;
    }
    createRoot(document.querySelector('main')).render(<Page/>);`;
  const build = await Bun.build({ target: 'browser', entrypoints: ['./inbox.tsx'], files: { './inbox.tsx':source },
    minify: true, define: { 'process.env.NODE_ENV': JSON.stringify('production') } });
  const js = await build.outputs.find(o => o.path.endsWith('.js'))!.text();
  const css = await build.outputs.find(o => o.path.endsWith('.css'))!.text();
  const todo = { workId:7, itemId:1, todoId:71, revision:2, state:'open' };
  let visible = true, writes = 0;
  const server = Bun.serve({ hostname:'127.0.0.1', port:0, fetch(request) {
    const path = new URL(request.url).pathname;
    if (request.method !== 'GET') writes++;
    if (path === '/') return new Response('<!doctype html><meta charset="utf-8"><style>' + css +
      '</style><main></main><script type="module" src="/app.js"></script>',{headers:{'content-type':'text/html'}});
    if (path === '/app.js') return new Response(js,{headers:{'content-type':'text/javascript'}});
    if (path === '/api/v1/me/todos/71' && visible) return Response.json({todo,document:{id:101,version:'v1'}});
    if (path === '/api/v1/me/todos') return Response.json({ items:visible ? [todo] : [],next:null });
    if (path === '/api/v1/me/works') return Response.json({ items:[],next:null });
    return new Response(null,{status:404});
  } });
  try {
    const browser = await chromium.launch({ channel:'chrome' });
    try {
      const page = await browser.newPage({ viewport:{width:360,height:800}, hasTouch:true });
      page.setDefaultTimeout(5000);
      await page.goto(server.url.href);
      const entry = page.getByRole('button',{name:/待办 71/});
      await entry.tap();
      await page.getByText('原件 101').waitFor();
      visible = false;
      await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
      await page.getByText('暂无待办').waitFor();
      expect(await page.getByText('原件 101').count()).toBe(0);
      expect(await entry.count()).toBe(0);
      expect(await page.getByText('我的待办 · 0').count()).toBe(1);
      visible = true;
      await page.getByText('重新加载').press('Enter');
      await entry.waitFor();
      await page.evaluate(() => window.dispatchEvent(new Event('flowmate:session-change')));
      expect(await entry.count()).toBe(0);
      expect(writes).toBe(0);
    } finally { await browser.close(); }
  } finally { server.stop(true); }
},30000);
