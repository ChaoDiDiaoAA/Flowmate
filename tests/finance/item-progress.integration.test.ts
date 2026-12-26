import { expect, test } from 'bun:test';
import { invoiceWorkToolsFixture } from '../support/invoice-work-tools.ts';
import { createItemProgressRoute } from '../../apps/personal-agent.ts';
import { readProgress } from '../../packages/core/src/personal-agent/coordination.ts';
import { invoiceCandidateTodos } from '../../packages/core/src/personal-agent/invoice-todos.ts';
import type { CandidateSnapshot } from '@flowmate/contracts';

test('repeated missing-field diagnostics ask for the same fact only once', () => {
  const missing = { origin: 'rule', code: 'required_header_missing', fieldPaths: ['/fields/sellerTaxId'], message: '请补充销方税号' };
  const candidate = { candidateId: 11, sequence: 1, fields: { sellerTaxId: { state: 'missing', sources: [] } },
    checks: [], lines: [], issues: [missing, { ...missing }] } as unknown as CandidateSnapshot;
  const todos = invoiceCandidateTodos({ candidate, documentRefs: [{ id: 1, version: 'v1' }], inputIds: [] });
  expect(todos).toHaveLength(1);
  expect(todos[0]).toMatchObject({ fieldPath: 'fields.sellerTaxId', action: 'supplement' });
});

test('the original phase and active todo belong to A, reads do not advance B', async () => {
  const f = await invoiceWorkToolsFixture({ itemLane: true });
  const actor = { orgId: 'team', userId: 'reviewer', roles: ['finance'] };
  const workId = f.created.workId, a = f.itemId, b = a + 1;
  let granted = true;
  const route = createItemProgressRoute((user, work, id) => f.database.read(store =>
    granted && user.orgId === actor.orgId && work === workId ? readProgress(store, work, id) : null));
  const get = (id: number, user = actor, work = workId) =>
    route(new Request('http://localhost/api/v1/works/' + work + '/items/' + id + '/progress'), user);
  try {
    expect(await (await get(a)).json()).toMatchObject({ attemptId: f.attemptId, item: { state: 'running' } });
    const independent = await (await get(b)).json();
    expect(independent).toMatchObject({ attemptId: null, item: { state: 'pending', document: { id: 2 } } });
    await f.database.transaction(store => {
      const current = store.invoiceWorks.get({ view: 'item', workId, itemId: a });
      if (!current.ok || current.data.view !== 'item') throw Error('Missing original item');
      const result = store.invoiceWorks.replaceTodos({ workId, itemId: a, expectedRevision: current.data.item.revision,
        at: '2026-10-29T00:00:01.000Z', todos: [{ actor: 'user', action: 'supplement', fieldPath: 'fields.sellerTaxId',
          problem: '税号缺失', needed: '请补充销方税号', satisfiedBy: '核实原件',
          basis: { origin: 'rule', candidateRef: null, documentRefs: [current.data.item.documentRef], inputIds: [], sourceRefs: [] } }] });
      expect(result.ok).toBe(true);
    });
    const response = await get(a);
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(await response.json()).toMatchObject({ item: { state: 'waiting', itemId: a }, reason: '请补充销方税号' });
    expect(await (await get(b)).json()).toEqual(independent);
    expect((await get(a, actor, workId+1)).status).toBe(404);
    expect((await get(a, { ...actor, roles: [] })).status).toBe(404);
    expect((await get(a, { ...actor, orgId: 'other' })).status).toBe(404);
    granted = false;
    expect((await get(a)).status).toBe(404);
    expect(await f.database.read(store => store.db.query('SELECT count(*) AS n FROM invoice_work_todos').get())).toEqual({ n: 1 });
  } finally { await f.database.close(); }
});

test('one page reads eight registered items and rejects old attempts, lost access and late navigation', async () => {
  const { chromium } = await import('playwright');
  const src = `import { createRoot } from 'react-dom/client';
  import { useState } from 'react';
  import { WorkItemPage } from './apps/web/src/item-progress/work-item-page.tsx';
  import { InvoiceProgress } from './apps/desktop/renderer/src/item-progress/invoice-progress.tsx';
  const items=Array.from({length:100},(_,i)=>({item:{itemId:i+1,document:{id:i+1,version:'v1'},state:'pending'},attemptId:3,reason:null}));
  function Trial(){
    const [selected,pick]=useState(null),[work,setWork]=useState(7);
    return <><button onClick={()=>setWork(8)}>切换事项</button><output>{selected}</output>
      {location.search==='?desktop' ? <InvoiceProgress progress={items[0]} active={selected===1} open={pick}/>
        : <WorkItemPage scope="qa" workId={work} items={items} selected={selected} pickItem={pick}/>}</>;
  }
  createRoot(document.getElementById("app")).render(<Trial/>);`;
  const bundle = await Bun.build({ entrypoints: ['./progress.tsx'], files: { './progress.tsx': src }, target: 'browser',
    minify: true, define: { 'process.env.NODE_ENV': JSON.stringify('production') } });
  const js = await bundle.outputs.find(asset => asset.path.endsWith('.js'))!.text();
  const css = await bundle.outputs.find(asset => asset.path.endsWith('.css'))!.text();
  let status = 200, attemptId = 2, calls = 0;
  const release = Promise.withResolvers<void>();
  const server = Bun.serve({ hostname: '127.0.0.1', port: 0, async fetch(request) {
    const path = new URL(request.url).pathname;
    if (path === '/') return new Response('<!doctype html><meta charset="utf-8"><style>' + css +
      '</style><div id="app"></div><script type="module" src="/progress.js"></script>', { headers: { 'content-type': 'text/html' } });
    if (path === '/progress.js') return new Response(js, { headers: { 'content-type': 'text/javascript' } });
    if (!path.endsWith('/progress') || request.method !== 'GET') return new Response(null, { status: 404 });
    calls++;
    const itemId = Number(path.split('/')[6]);
    if (itemId === 2) await release.promise;
    return Response.json({ item: { itemId, document: { id: itemId, version: 'v1' }, state: 'waiting' }, attemptId, reason: '税号缺失' }, { status });
  } });
  try {
    const browser = await chromium.launch({ channel: 'chrome' });
    try {
      const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true });
      page.setDefaultTimeout(5000);
      await page.goto(server.url.href);
      const click = (name: string) => page.getByRole('button', { name, exact: true }).click();
      await page.getByText('1 / 13').waitFor();
      expect(await page.locator('li').count()).toBe(8);
      await page.locator('li button').first().press('Enter');
      expect(await page.locator('output').innerText()).toBe('1');
      await click('下一页'); await page.getByText('2 / 13').waitFor(); await click('上一页');
      const refresh = async () => {
        await click('刷新发票 1');
        await page.getByRole('button', { name: '刷新发票 1' }).evaluate(async button => {
          while (button.hasAttribute('disabled')) await new Promise(resolve => requestAnimationFrame(resolve));
        });
      };
      await refresh();
      expect(await page.getByText('税号缺失').count()).toBe(0);
      status = 503; await refresh(); await page.getByRole('alert').waitFor();
      status = 200; attemptId = 4; await refresh(); await page.getByText('税号缺失').waitFor();
      attemptId = 3; await refresh();
      expect(await page.locator('li').first().innerText()).toContain('尝试 4');
      expect(await page.getByRole('alert').count()).toBe(0);
      await page.getByRole('combobox').selectOption('waiting');
      expect(await page.locator('li').count()).toBe(1);
      await page.getByRole('combobox').selectOption('disposed');
      await page.getByText('当前筛选下没有发票。').waitFor();
      await page.getByRole('combobox').selectOption('all');
      const sent = page.waitForRequest(r => r.url().endsWith('/2/progress'));
      await click('刷新发票 2'); await sent;
      await click('切换事项'); release.resolve();
      await page.getByText('1 / 13').waitFor();
      expect(await page.getByText('税号缺失').count()).toBe(0);
      status = 404; await click('刷新发票 1'); await page.getByRole('alert').waitFor();
      expect(await page.locator('li').count()).toBe(0);
      expect(calls).toBe(6);
      await page.goto(server.url.href + '?desktop');
      await page.getByText('发票 1 · v1').click();
      expect(await page.locator('output').innerText()).toBe('1');
    } finally { await browser.close(); }
  } finally { release.resolve(); server.stop(true); }
}, 30000);
