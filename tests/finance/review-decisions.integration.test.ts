import { expect, test } from 'bun:test';
import { join } from 'node:path';
import { ok } from '@flowmate/contracts';
import { makeCurrentSelectedCandidate } from '../support/selected-candidate.ts';
import { createInvoiceEditService } from '../../packages/core/src/invoice-edit/service.ts';
import { createFileStore } from '../../packages/core/src/storage/file-store.ts';
import { createDecisionRoute } from '../../apps/web-api/src/candidate-decision/handler.ts';

for (const action of ['accept', 'reject', 'correct'] as const) test('two windows preserve one original decision for ' + action, async () => {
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
  expect(read.status).toBe(200); expect(read.headers.get('ETag')).toBe('"' + rev + '"');
  expect((await call(id, 'accept', { dirty: true }, rev)).status).toBe(422);
  expect((await call(id, 'accept', { dirty: false }, rev, 'missing-tax')).status).toBe(422);
  expect((await call(id, 'reject', { reason: '　' }, rev)).status).toBe(422);
  expect((await call(id, 'revisions', { draft: detail.draft }, rev, 'same')).status).toBe(200);
  const draft = structuredClone(detail.draft); draft.fields.sellerTaxId = 'TESTSELLER001'; draft.notes = ['人工按补充说明核对销方税号'];
  draft.fields.netAmount = '100.00'; draft.fields.taxAmount = '13.00';
  if (action === 'correct') {
    draft.fields.netAmount = '200.00'; draft.fields.taxAmount = '18.00'; draft.fields.totalAmount = '200.00';
    const wrong = await (await call(id, 'revisions', { draft }, rev, 'wrong-total')).json();
    expect((await call(wrong.candidate.candidateId, 'accept', { dirty: false }, wrong.revision, 'bad-amount')).status).toBe(422);
    draft.fields.totalAmount = '218.00';
    const fixed = await (await call(wrong.candidate.candidateId, 'revisions', { draft }, wrong.revision, 'fix-total')).json();
    const receipt = await (await call(fixed.candidate.candidateId, 'accept', { dirty: false }, fixed.revision, 'confirm-total')).json();
    expect(receipt.candidate).toMatchObject({ total: '218.00', state: 'accepted', sequence: 3 });
    return;
  }
  const write = await call(id, 'revisions', { draft }, rev, 'save-one');
  expect(write.status).toBe(201);
  const saved = await write.json();
  expect(saved.candidate.sequence).toBe(2);
  expect((await call(id, 'revisions', { draft }, rev, 'save-one')).status).toBe(201);
  expect((await call(id, 'accept', { dirty: false }, rev, 'stale')).status).toBe(412);
  expect((await call(id)).headers.get('X-Flowmate-Read-Only')).toBe('true');
  const version = saved.candidate.candidateId, body = action === 'accept' ? { dirty: false } : { reason: '人工拒绝原件' };
  const result = await call(version, action, body, saved.revision, 'decide');
  expect(result.status).toBe(200);
  const decision = await result.json();
  expect(decision.candidate.state).toBe(action === 'accept' ? 'accepted' : 'rejected');
  if (action === 'accept') expect(decision.decisionRef).toBe('decide');
  expect(await (await call(version, action, body, saved.revision, 'decide')).json()).toEqual(decision);
  expect((await call(version, action, body, saved.revision, 'other')).status).toBe(412);
  expect(store.db.query('select count(*) n from invoice_candidates').get()).toEqual({ n: 2 });
  expect(store.db.query("select count(*) n from business_events where type in ('candidate_accepted','candidate_rejected')").get()).toEqual({ n: 1 });
  allowed = false;
  expect((await call(version)).status).toBe(404);
  expect((await call(version, action, body, saved.revision, 'decide')).status).toBe(404);
});
