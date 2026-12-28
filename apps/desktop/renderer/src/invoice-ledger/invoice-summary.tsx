import type { CandidateJobDetail } from '@flowmate/contracts';
import { addDecimal, parseDecimal } from '../../../../../packages/shared/src/decimal.ts';
import './invoice-review.css';

type Candidate = CandidateJobDetail['candidate'];

function total(rows: Candidate[], field: 'totalAmount' | 'taxAmount', currency: string) {
  const values: string[] = [];
  for (const item of rows) {
    const value = item.fields[field];
    const amount = value?.state === 'present' && value.normalized ? parseDecimal(value.normalized) : null;
    if (!amount || (currency === 'CNY' && amount.scale > 2)) return '待核对';
    values.push(value.normalized!);
  }
  const [whole, fraction = ''] = values.length ? addDecimal(values).split('.') : ['0'];
  return (currency === 'CNY' ? '¥' : currency+' ') + whole + '.' + fraction.padEnd(2,'0');
}

// The desktop catalog has candidates, not release permissions. Keep accepted amounts separate.
export function InvoiceSummary({ rows, loading }: { rows: (Candidate | null)[]; loading: boolean }) {
  const groups = new Map<string, Candidate[]>();
  let missing = 0;
  for (const row of rows) {
    const currency = row?.fields.currency;
    const code = currency?.state === 'present' ? currency.normalized : null;
    if (!row || !code || !/^[A-Z]{3}$/.test(code)) { missing++; continue; }
    const items = groups.get(code) ?? [];
    items.push(row);
    groups.set(code, items);
  }
  return <section className="invoice-summary" aria-label="本页金额" aria-live="polite" aria-busy={loading}>
    {loading ? <p>正在核对本页金额…</p> : <>
      {[...groups].map(([currency, items]) => <dl key={currency}>
        <div><dt>票面合计</dt><dd>{total(items,'totalAmount',currency)}</dd></div>
        <div><dt>税额合计</dt><dd>{total(items,'taxAmount',currency)}</dd></div>
        <div><dt>已接受金额</dt><dd>{total(items.filter(row => row.status === 'accepted'),'totalAmount',currency)}</dd></div>
      </dl>)}
      {missing > 0 && <p>{missing} 张票据尚无可核对的金额或币种，未计入本页合计。</p>}
    </>}
  </section>;
}
