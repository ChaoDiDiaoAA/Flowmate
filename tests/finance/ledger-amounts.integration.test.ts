import { expect, test } from 'bun:test';
import { join } from 'node:path';
import { ok } from '@flowmate/contracts';
import { makeCurrentSelectedCandidate } from '../support/selected-candidate.ts';
import { createInvoiceEditService } from '../../packages/core/src/invoice-edit/service.ts';
import { createFileStore } from '../../packages/core/src/storage/file-store.ts';
import { createDecisionRoute } from '../../apps/web-api/src/candidate-decision/handler.ts';

import { createLedgerRoute } from '../../apps/web-api/src/ledger/handler.ts';
import { createInvoiceLedger, summarize, type LedgerFact } from '../../packages/core/src/jobs/invoice-ledger.ts';

const finance = { orgId:'one',userId:'reviewer',roles:['finance'] };
const original: LedgerFact = { jobId:11, workId:7, documentId:101, version:'v1', name:'A-001', currency:'CNY',
  invoice:'113.00', tax:'13.00', candidate:null, canDeliver:true };
const second: LedgerFact = { ...original, jobId:12, documentId:102, name:'B-002', invoice:'226.00', tax:'26.00',
  candidate:{id:41,amount:'226.00',accepted:false} };
test('fixed point totals use the entire visible cohort before paging and never reveal hidden facts', async () => {
  let granted = true, accepted = false;
  const route = createLedgerRoute(async actor => {
    if (actor.orgId !== 'one') return null;
    const rows = [original,{ ...second, candidate:{ ...second.candidate!,accepted } },
      { ...original,jobId:13,documentId:103,currency:'USD',invoice:'500.11' }];
    return granted ? rows : rows.slice(0,1);
  });
  const call = (params: string, actor = finance) => route(new Request('https://workspace.test/api/v1/ledger?' + params),actor);
  const page = await (await call('currency=CNY&workId=7&limit=1')).json();
  expect(page.items).toHaveLength(1);
  expect(page.totals).toEqual({currency:'CNY',invoice:'339.00',tax:'39.00',candidate:'226.00',deliverable:'0.00'});
  const next = await (await call('workId=7&currency=CNY&limit=1&cursor='+page.next)).json();
  expect(next.totals).toEqual(page.totals);
  expect(next.distribution).toEqual(page.distribution);
  expect(page.distribution.count).toBe(2);
  expect(page.distribution.segments.map((entry:{amount:string})=>entry.amount)).toEqual(['113.00','226.00','0.00']);
  expect(next.items[0].name).toBe('A-001');
  expect(summarize([{...original,invoice:'-113.00'}],'CNY').distribution.segments.every(s=>s.percent===null)).toBe(true);
  expect(next.items[0].jobId).not.toBe(page.items[0].jobId);
  expect(next.next).toBeNull();
  expect((await call('currency=CNY&cursor='+page.next,{...finance,userId:'other'})).status).toBe(422);
  expect((await call('currency=USD&cursor='+page.next)).status).toBe(422);
  expect((await call('currency=CNY&limit=101')).status).toBe(422);
  expect((await call('currency=CNY',{...finance,roles:[]})).status).toBe(404);
  expect((await call('currency=CNY',{...finance,orgId:'two'})).status).toBe(404);
  expect((await (await call('currency=USD')).json()).totals.invoice).toBe('500.11');
  accepted = true;
  expect((await (await call('currency=CNY')).json()).totals.deliverable).toBe('226.00');
  granted = false;
  expect((await (await call('currency=CNY&q=B-002')).json()).items).toEqual([]);
  expect((await (await call('currency=CNY')).json()).totals.invoice).toBe('113.00');
  expect(summarize([original,original],'CNY').totals.invoice).toBe('113.00');
  expect(summarize([{ ...original, invoice:'9999999999999999.99' },{ ...second,invoice:'0.01' }],'CNY').totals.invoice)
    .toBe('10000000000000000.00');
});

test('SQLite reads the pinned candidate and the actual acceptance event, then removes revoked delivery', async () => {
  const store = await makeCurrentSelectedCandidate(true);
  const files = createFileStore({
    root: store.root, databaseFile: store.db.filename, artifactsDir: join(store.root, 'artifacts'), outputsDir: join(store.root, 'outputs'),
    logsDir: join(store.root, 'logs'), runtimeDir: join(store.root, 'runtime')
  }, store);
  const service = createInvoiceEditService({ database: store, files, now: () => store.stamp, validate: () => ok({ checks: [], issues: [] }) });
  let allowed = true;
  const route = createDecisionRoute(service, actor => allowed && actor.orgId === 'one' && actor.userId === 'reviewer' ? 'CNY' : null);
  const actor = { orgId: 'one', userId: 'reviewer', roles: ['reviewer'] };
  const call = (id: number, kind = '', body?: unknown, rev = 0, key = 'op') => route(new Request('https://test.invalid/api/v1/jobs/' + store.jobId + '/candidates/' + id + (kind ? '/' + kind : ''), {
    method: kind ? 'POST' : 'GET', headers: { 'Content-Type': 'application/json', 'Idempotency-Key': key, 'If-Match': '"' + rev + '"' }, body: kind ? JSON.stringify(body) : undefined
  }), actor);
  const id = store.candidateId;
  const read = await call(id), detail = await read.json(), rev = detail.revision;

  const ledger = createInvoiceLedger(store, (subject,job) => job.jobId === store.jobId && subject.orgId === 'one'
    ? { name:'批次 07',currency:'CNY',invoice:'226.00',tax:'26.00',canDeliver:allowed } : null);
  const check = async () => (await ledger.summarize(finance,'CNY')).totals;
  expect(await check()).toMatchObject({invoice:'226.00',candidate:'113.00',deliverable:'0.00'});
  const draft = structuredClone(detail.draft);
  Object.assign(draft.fields,{ sellerTaxId:'TESTSELLER001',netAmount:'200.00',taxAmount:'26.00',totalAmount:'226.00' });
  const saved = await (await call(id,'revisions',{ draft },rev,'edit')).json();
  expect(saved.candidate.sequence).toBe(2);
  expect(await check()).toMatchObject({invoice:'226.00',candidate:'226.00',deliverable:'0.00'});
  const decision = await call(saved.candidate.candidateId,'accept',{dirty:false},saved.revision,'accepted');
  expect(decision.status).toBe(200);
  expect(await check()).toMatchObject({invoice:'226.00',tax:'26.00',candidate:'226.00',deliverable:'226.00'});
  allowed = false;
  expect(await check()).toMatchObject({invoice:'226.00',candidate:'226.00',deliverable:'0.00'});
});

test('a late page cannot replace a new filter, and revocation clears the monetary projection', async () => {
  const { chromium } = await import('playwright');
  const src = `import { createRoot } from 'react-dom/client';
    import { LedgerSummary } from './apps/web/src/ledger/ledger-summary.tsx';
    createRoot(document.querySelector('main')).render(<LedgerSummary scope="one" currency="CNY"
      openJob={id=>document.title=String(id)} />);`;
  const bundle = await Bun.build({ entrypoints:['./trial.tsx'],files:{'./trial.tsx':src},target:'browser',
    minify:true,define:{'process.env.NODE_ENV':JSON.stringify('production')} });
  const js = await bundle.outputs.find(o=>o.path.endsWith('.js'))!.text();
  const css = await bundle.outputs.find(o=>o.path.endsWith('.css'))!.text();
  let granted = true, calls = 0;
  const gate = Promise.withResolvers<void>();
  const route = createLedgerRoute(async () => granted ? [original,second] : null);
  const server = Bun.serve({hostname:'127.0.0.1',port:0,async fetch(req) {
    const url = new URL(req.url);
    if (url.pathname === '/') return new Response('<!doctype html><meta charset="utf-8"><style>' + css +
      '</style><main></main><script type="module" src="/app.js"></script>',{headers:{'content-type':'text/html'}});
    if (url.pathname === '/app.js') return new Response(js,{headers:{'content-type':'text/javascript'}});
    if (url.pathname !== '/api/v1/ledger') return new Response(null,{status:404});
    calls++;
    if (url.searchParams.get('q') === 'A-001') await gate.promise;
    return route(req,finance);
  } });
  try {
    const browser = await chromium.launch({ channel:'chrome' });
    try {
      const page = await browser.newPage({viewport:{width:360,height:800},hasTouch:true});
      page.setDefaultTimeout(5000);
      await page.goto(server.url.href);
      await page.getByText('339.00',{exact:true}).waitFor();
      expect(await page.locator('dd').allTextContents()).toEqual(['339.00','39.00','226.00','0.00']);
      expect(await page.locator('.ledger-summary').innerText()).toContain('113.00 CNY');
      const search = page.getByRole('searchbox');
      const sent = page.waitForRequest(r => r.url().includes('q=A-001'));
      await search.fill('A-001'); await search.press('Enter'); await sent;
      await search.fill('B-002'); await search.press('Enter');
      await page.getByText('26.00',{exact:true}).waitFor(); gate.resolve();
      await page.getByRole('button',{name:'B-002',exact:true}).tap();
      expect(await page.title()).toBe('12');
      expect(await page.locator('li').count()).toBe(1);
      expect(await page.evaluate(() => document.body.scrollWidth<=innerWidth)).toBe(true);
      granted = false;
      await page.getByRole('button',{name:'查询',exact:true}).click();
      await page.getByRole('alert').waitFor();
      expect(await page.locator('dd').count()).toBe(0);
      expect(calls).toBe(4);
    } finally { await browser.close(); }
  } finally { gate.resolve(); server.stop(true); }
},30000);
