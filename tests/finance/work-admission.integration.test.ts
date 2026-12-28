import { expect, test } from 'bun:test';
import { SQL } from 'bun';
import { randomUUID } from 'node:crypto';
import { InvoiceWorkCreateRequestSchema, type Principal } from '@flowmate/contracts';
import { migrateAuthority } from '../../packages/core/src/storage/self-hosted/migration.ts';
import { migrateControl } from '../../apps/pa-control/postgres.ts';
import { createWorkRoute, grantWorkRegistration } from '../../apps/web-api/src/works/handler.ts';

const actor = { orgId: 'team', userId: 'owner', roles: ['finance'] };
const documents = Array.from({ length: 100 }, (_, i) => ({ id: i + 1, version: 'v1' }));
const intent = { personalAgentId: 1, expectedAgentRevision: 2, goal: '核对票据', documents: documents.slice(0, 2) };
test('draft cannot supply an execution grant or duplicate a document', () => {
  const input = { ...intent, requestId: 'one' };
  expect(InvoiceWorkCreateRequestSchema.safeParse({ ...input, documents }).success).toBe(true);
  for (const patch of [{ documents: [] }, { goal: ' ' }, { runPermit: true }, { documents: [documents[0], documents[0]] }])
    expect(InvoiceWorkCreateRequestSchema.safeParse({ ...input, ...patch }).success).toBe(false);
});

const database = process.env.FM_TEST_DB;
test.skipIf(!database)('finance registers a fixed group once, without dispatch, and can safely rename it', async () => {
  if (!database || !/^flowmate_pa_test_[a-f0-9]{12}$/.test(database)) throw Error('test database required');
  const options = { adapter: 'postgres' as const, hostname: '127.0.0.1', port: Number(process.env.FM_TEST_PORT ?? 54321), database };
  const migrator = new SQL({ ...options, username: database + '_migrator', password: process.env.FM_TEST_MIGRATOR! });
  const sql = new SQL({ ...options, username: database + '_app', password: process.env.FM_TEST_PASS! });
  const binding = { instanceId: randomUUID(), workspaceId: randomUUID(), scope: actor };
  let allowed = true, revision = 2, budget = 100;
  let tools: string[] = [];
  try {
    await migrateAuthority(migrator, database);
    await migrateControl(migrator, database, { ...binding, userId: actor.userId });
    await grantWorkRegistration(migrator, database);
    const route = await createWorkRoute(sql, binding, async (_tx, _user, agentId, refs) =>
      allowed && agentId === 1 && refs.every(ref => documents.some(d => d.id === ref.id && d.version === ref.version))
        ? { revision, modelId: 'original', thinkingLevel: 'off', skills: ['review-v2'], tools, budget, childLimit: 2 } : null);
    const send = (method: string, path = '', body?: unknown, key = 'one', user: Principal = actor, match = '"1"') =>
      route(new Request('http://localhost/api/v1/works' + path, { method, headers: body ? {
        'content-type': 'application/json', 'Idempotency-Key': key, ...(method === 'PATCH' ? { 'If-Match': match } : {}) } : {},
        body: body ? JSON.stringify(body) : undefined }), user);
    const create = (body: unknown, key = 'one') => send('POST', '', body, key);
    const profile = await send('GET','/profile?personalAgentId=1');
    expect(profile.status).toBe(200);
    expect(await profile.json()).toEqual({personalAgentId:1,location:'自托管工作区',revision:2,model:'original',
      thinking:'off',skills:['review-v2'],budget:100,childLimit:2});
    expect((await send('GET','/profile?personalAgentId=2')).status).toBe(404);
    expect((await send('GET','/profile?personalAgentId=1&role=finance')).status).toBe(422);
    const results = await Promise.all([create(intent), create(intent)]);
    expect(results.map(r => r.status)).toEqual([201, 201]);
    const first = await results[0]!.json();
    expect(first).toMatchObject({ workId: 1, revision: 1, execution: { kind: 'waiting', authorizationAccepted: false, attempt: null } });
    expect(await results[1]!.json()).toEqual(first);
    expect(await route.operations(1).lookupOperation(actor, 'one')).toMatchObject({ operation: { state: 'committed', resourceId: '1' } });
    expect(await route.operations(2).lookupOperation(actor, 'one')).toBeNull();
    budget = 0;
    expect(await (await create(intent, 'budget')).json()).toMatchObject({ code: 'budget_exhausted' });
    budget = 100;
    for (const name of ['personal_fill_invoice_form', 'candidate_feedback', 'desktop_execute_approved']) {
      tools = [name];
      expect((await create(intent, 'capability')).status).toBe(422);
    }
    tools = [];
    for (const extra of [{ workingDirectory: 'local' }, { modelId: 'unknown' }, { feedback: true }])
      expect((await create({ ...intent, ...extra }, 'injected')).status).toBe(422);
    revision++;
    expect(await (await create(intent)).json()).toEqual(first);
    expect((await create(intent, 'stale')).status).toBe(412);
    expect((await create({ ...intent, documents })).status).toBe(409);
    expect((await create({ ...intent, documents: [{ id: 1, version: 'v2' }] })).status).toBe(409);
    expect((await create({ ...intent, expectedAgentRevision: revision, documents: [{ id: 101, version: 'v1' }] }, 'unknown')).status).toBe(404);
    expect((await create({ ...intent, source: { workId: 1, items: [] } })).status).toBe(422);
    const get = await send('GET', '/1');
    expect(get.headers.get('ETag')).toBe('"1"');
    expect(await get.json()).toMatchObject({ items: intent.documents.map((document, i) => ({ document, itemId: i+1, state: 'waiting' })) });
    const rename = () => send('PATCH', '/1', { title: '新标题' }, 'rename');
    expect(await (await rename()).json()).toEqual({ title: '新标题', revision: 2 });
    expect(await (await rename()).json()).toEqual({ title: '新标题', revision: 2 });
    expect((await send('PATCH', '/1', { title: '旧标题' }, 'rename')).status).toBe(409);
    expect((await send('PATCH', '/1', { title: '旧标题' }, 'another')).status).toBe(412);
    expect((await send('GET', '/1', undefined, '', { ...actor, orgId: 'other' })).status).toBe(404);
    expect((await send('POST', '', intent, 'forbidden', { ...actor, roles: [] })).status).toBe(404);
    expect((await create({ ...intent, expectedAgentRevision: revision, documents }, 'hundred')).status).toBe(201);
    const page = await (await send('GET', '?limit=1')).json();
    expect(page.items).toMatchObject([{ workId: 2 }]);
    expect(typeof page.next).toBe('string');
    expect((await send('GET', '?cursor=2')).status).toBe(422);
    expect(await (await send('GET', '?cursor=' + page.next)).json()).toMatchObject({ items: [{ workId: 1 }], next: null });
    expect((await (await send('GET', '/2')).json()).items).toHaveLength(100);
    allowed = false;
    expect(await route.operations(1).lookupOperation(actor, 'one')).toBeNull();
    expect((await send('GET', '/1')).status).toBe(404);
    expect((await create(intent)).status).toBe(404);
    await sql.begin(async tx => {
      await tx`SELECT set_config('pa.instance',${binding.instanceId},true),set_config('pa.workspace',${binding.workspaceId},true)`;
      const [counts] = await tx`SELECT (SELECT count(*)::int FROM pa.works) AS works,(SELECT count(*)::int FROM pa.items) AS items,
        (SELECT count(*)::int FROM pa.attempts) AS attempts,(SELECT count(*)::int FROM pa.operations) AS commands`;
      expect(counts).toEqual({ works: 2, items: 102, attempts: 0, commands: 3 });
      const [saved] = await tx`SELECT facts FROM pa.works WHERE work_id=1`;
      expect(saved.facts).toMatchObject({ goal: intent.goal, title: '新标题', configuration: { revision: 2, skills:['review-v2'] } });
    });
  } finally { await Promise.all([sql.close(), migrator.close()]); }
}, 30000);

test('a scoped draft survives reload, then a lost create response uses only the original receipt', async () => {
  const { chromium } = await import('playwright');
  const src=`import React from "react";import {createRoot} from "react-dom/client";import {WorkComposer,WorkProgress} from "./apps/web/src/works/work-composer.tsx";
  const root=createRoot(document.getElementById('app'));const docs=Array.from({length:100},(_,i)=>({id:i+1,name:'发票 '+(i+1),version:'v1'}));
  const config={location:'财务组 · 自托管',personalAgentId:1,revision:2,model:'原模型',thinking:'off',budget:100,childLimit:1,skills:['v2']};
  if(location.search==='?mobile')root.render(<WorkProgress workId={41} items={docs.map((d,i)=>({itemId:d.id,document:d,state:i<60?'disposed':i<70?'waiting':'pending'}))}/>);
  else root.render(<WorkComposer scope="qa" profile={config} documents={docs} csrf="controlled" refreshProfile={()=>{}}/>);`;
  const result=await Bun.build({entrypoints:["./live.tsx"],files:{"./live.tsx":src},target:'browser',minify:true,define:{"process.env.NODE_ENV":JSON.stringify("production")},throw:false});
  if (!result.success) throw Error("Work composer build failed");
  const js=await result.outputs.find(o=>o.path.endsWith(".js"))!.text(),css=await result.outputs.find(o=>o.path.endsWith(".css"))!.text();
  let posts = 0, original = '';
  const server = Bun.serve({ hostname: '127.0.0.1', port: 0, fetch(request) {
    const path = new URL(request.url).pathname;
    if (path === '/') return new Response('<!doctype html><meta charset="utf-8"><style>' + css +
      '</style><div id="app"></div><script type="module" src="/entry.js"></script>', { headers: { 'content-type': 'text/html' } });
    if (path === '/entry.js') return new Response(js, { headers: { 'content-type': 'text/javascript' } });
    if (path === '/api/v1/works' && request.method === 'POST') {
      posts++;
      original = request.headers.get('Idempotency-Key') ?? '';
      return new Response(null, { status: 503 });
    }
    if (original && path === '/api/v1/operations/' + original && request.method === 'GET')
      return Response.json({ operation: { requestId: original, resourceId: '41', state: 'committed' } });
    return new Response(null, { status: 404 });
  } });
  try {
    const browser = await chromium.launch({ channel: 'chrome' });
    try {
      const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
      page.setDefaultTimeout(5000);
      await page.goto(server.url.href);
      await page.getByRole('textbox').fill('保存一百张票');
      await page.getByText('全选', { exact: true }).click();
      await page.getByText('保存事项草稿').click();
      await page.reload();
      expect(await page.getByRole('textbox').inputValue()).toBe('保存一百张票');
      expect(await page.locator('input:checked').count()).toBe(100);
      expect(posts).toBe(0);
      await page.getByText('确认创建事项').click();
      const review=page.getByRole('dialog',{name:'新建票据事项'});
      await review.getByText('100 张 · 不重复').waitFor();
      await review.getByRole('button',{name:'返回修改'}).click();
      expect(posts).toBe(0);
      await page.getByText('确认创建事项').click();
      await review.getByRole('button',{name:'确认创建',exact:true}).click();
      await page.getByText('尚未确认结果，请查询原回执。').waitFor();
      await page.reload();
      await page.getByText('查询原回执').click();
      await page.getByText('事项 W41 已登记。执行需要另行授权。').waitFor();
      expect(posts).toBe(1);
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto(server.url.href + '?mobile');
      await page.getByText('30 张可继续，10 张待处理').waitFor();
      await page.getByRole('checkbox').check();
      expect(await page.locator('li').count()).toBe(40);
      expect(await page.getByRole('button').count()).toBe(0);
      expect(await page.evaluate(() => document.body.scrollWidth <= innerWidth)).toBe(true);
    } finally { await browser.close(); }
  } finally { server.stop(true); }
}, 30000);
