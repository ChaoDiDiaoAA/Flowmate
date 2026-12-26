import { expect, test } from 'bun:test';
import { calculateInvoiceAmounts } from '../../packages/employee-invoice/src/tools/calculate_invoice_amounts.ts';
import { supportsSellerTaxId } from '../../packages/employee-invoice/src/tools/save_invoice_candidate.ts';
import { admitInvoiceCheck, createInvoiceCheckRoute } from '../../apps/web-api/src/invoice-check/handler.ts';

test('tax calculation keeps decimal precision and never borrows the buyer tax number', () => {
  for (const [net, tax, amount] of [['100', '13', '113.00'], ['200', '26', '226.00'], ['0.10', '0.20', '0.30']] as const)
    expect(calculateInvoiceAmounts({ operation: 'sum', values: [net, tax], scale: 2 }).rounded).toBe(amount);
  expect(supportsSellerTaxId('购买方税号 BUY-100', 'BUY-100')).toBe(false);
  expect(supportsSellerTaxId('购买方税号 BUY-100 销售方税号 未载明', 'BUY-100')).toBe(false);
  expect(supportsSellerTaxId('销售方税号 SELL-200 购买方税号 BUY-100', 'BUY-100')).toBe(false);
  expect(supportsSellerTaxId('销售方税号 SELL-200 购买方税号 BUY-100', 'SELL-200')).toBe(true);
  expect(supportsSellerTaxId('销售方税号 SELL-2000', 'SELL-200')).toBe(false);
});

test('a check returns only the accepted input identity and lists only committed candidates', async () => {
  const actor = { orgId: 'one', userId: 'finance', roles: ['finance'] };
  let inputs = 0, saves = 0, committed = false;
  const accepted = { inputId: 301, sessionId: 83, runId: 501 };
  const saved = new Map<string, Parameters<Parameters<typeof admitInvoiceCheck>[2]['record']>[0]>();
  const route = createInvoiceCheckRoute({
    allowed: async (user, job, doc) => user.orgId === actor.orgId && job === 12 && (!doc || doc.id === 101 && doc.version === 'v1'),
    checkInvoice: async (user, input) => admitInvoiceCheck(user, input, {
      find: key => saved.get(key.requestId) ?? null,
      enqueue: command => { inputs++; if (command.goalMode === 'save-candidate') saves++; return accepted },
      record: row => saved.set(row.requestId, row)
    }),
    candidates: async () => ({ items: committed ? [{ candidateId: 12, jobId: 12, sequence: 1, state: 'pending', total: '113.00', currency: 'CNY' }] : [], next: null }),
  });
  const call = (mode: string, roles = ['finance'], id = 101) => route(new Request('https://example.invalid/api/v1/jobs/12/checks', {
    method: 'POST', headers: { 'Idempotency-Key': 'request-' + mode, 'Content-Type': 'application/json' },
    body: JSON.stringify({ document: { id, version: 'v1' }, goalMode: mode, question: '请复算含税金额' })
  }), { ...actor, roles });
  const list = () => route(new Request('https://example.invalid/api/v1/jobs/12/candidates'), actor);
  expect(await (await call('answer', ['applicant'])).json()).toEqual(accepted);
  expect((await call('save-candidate', ['applicant'])).status).toBe(403);
  expect((await call('save-candidate', ['finance'], 102)).status).toBe(404);
  expect(saves).toBe(0);
  expect(await (await call('save-candidate')).json()).toEqual(accepted);
  expect(await (await call('save-candidate')).json()).toEqual(accepted);
  expect((await (await list()).json()).items).toHaveLength(0);
  committed = true;
  expect((await (await list()).json()).items[0]).toMatchObject({ candidateId: 12, state: 'pending' });
  expect({ inputs, saves }).toEqual({ inputs: 2, saves: 1 });
});
