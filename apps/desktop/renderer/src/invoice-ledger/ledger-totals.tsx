import type { Totals } from '../../../../../packages/core/src/jobs/invoice-ledger.ts';

export function LedgerTotals({ totals, openLedger }: { totals: Totals; openLedger(): void }) {
  return <section className="panel" aria-label="工作台发票汇总">
    <h2>发票汇总 · {totals.currency}</h2>
    <dl>
      <dt>票面金额</dt><dd>{totals.invoice}</dd>
      <dt>税额</dt><dd>{totals.tax}</dd>
      <dt>当前候选</dt><dd>{totals.candidate}</dd>
      <dt>可交付金额</dt><dd>{totals.deliverable}</dd>
    </dl>
    <button type="button" onClick={openLedger}>打开同一筛选的台账</button>
  </section>;
}
