import { useEffect, useState, type ReactNode } from 'react';
import { z } from 'zod';
import { toDecimalString } from '../../../../packages/shared/src/decimal.ts';
import './ledger.css';

const money = z.string().regex(/^-?\d+(?:\.\d{1,6})?$/);
const id = z.number().int().positive().safe();
const response = z.object({
  totals:z.object({ currency:z.string(), invoice:money, tax:money, candidate:money, deliverable:money }),
  distribution:z.object({count:z.number().int().nonnegative().safe(),segments:z.array(z.object({
    state:z.enum(['waiting','pending','accepted']),amount:money,percent:z.number().min(0).max(100).nullable(),
  })).length(3)}).optional(),
  items:z.array(z.object({
    item:z.object({workId:id,itemId:id,revision:z.number().int().nonnegative().safe(),decisionRef:z.string().min(1).optional()}).optional(),
    name:z.string().optional(),accepted:z.boolean().optional(),jobId:id, candidateId:id.nullable(), invoice:money, tax:money, deliverable:money })),
  next:z.string().nullable(),
});
const labels = { invoice:'票面金额',tax:'税额',candidate:'当前候选',deliverable:'可交付金额' } as const;
// A sum can have more whole digits than the input limit for a single invoice.
function difference(totals: z.output<typeof response>['totals']) {
  const units = (value: string) => {
    const [whole, fraction = ''] = value.split('.');
    return BigInt(whole + fraction.padEnd(6,'0'));
  };
  const result = toDecimalString({ coefficient:units(totals.invoice) - units(totals.candidate), scale:6 });
  if (totals.currency !== 'CNY') return result;
  const [whole, fraction = ''] = result.split('.');
  return whole + '.' + fraction.padEnd(2,'0');
}
export type LedgerPage = z.output<typeof response>;
type Props = {
  scope: string; currency: string; workId?: number; openJob(jobId: number): void;
  selectedJob?: number | null;
  details?(item:LedgerPage['items'][number]): ReactNode;
  overview?(page: LedgerPage | null, notice: string, retry: () => void): ReactNode;
};
export function LedgerSummary(props: Props) {
  return <Summary key={JSON.stringify([props.scope,props.currency,props.workId])} {...props} />;
}

function Summary({currency,workId,openJob,overview,selectedJob,details}: Props) {
  const [status,setStatus] = useState<'all'|'waiting'|'candidate'|'accepted'>('all');
  const [query,setQuery] = useState('');
  const [filters,setFilters] = useState<{ q:string; cursors:string[] }>({ q:'',cursors:[] });
  const [page,setPage] = useState<z.output<typeof response> | null>(null);
  const [notice,setNotice] = useState('');
  const [denied,setDenied] = useState(false);
  useEffect(() => {
    if (denied) return;
    const controller = new AbortController();
    const clear = () => { controller.abort(); setPage(null); setDenied(true); };
    window.addEventListener('flowmate:session-change',clear);
    setPage(null); setNotice('正在核对台账…');
    const params = new URLSearchParams({currency,limit:'20'});
    if (workId !== undefined) params.set('workId', String(workId));
    if (filters.q) params.set('q',filters.q);
    const cursor = filters.cursors.at(-1);
    if (cursor) params.set('cursor',cursor);
    void (async () => {
      try {
        const result = await fetch('/api/v1/ledger?' + params, { cache:'no-store',redirect:'error',
          signal:AbortSignal.any([controller.signal,AbortSignal.timeout(10000)]) });
        if (controller.signal.aborted) return;
        if ([401,403,404].includes(result.status)) { clear(); return; }
        if (!result.ok) throw Error('query_failed');
        const next = response.parse(await result.json());
        if (controller.signal.aborted) return;
        if (next.totals.currency !== currency || new Set(next.items.map(item=>item.jobId)).size!==next.items.length) throw Error('currency_mismatch');
        setStatus('all'); setPage(next); setNotice(next.items.length ? '' : '当前筛选下没有发票。');
      } catch {
        if (!controller.signal.aborted) setNotice('台账金额暂时无法确认，请重新查询。');
      }
    })();
    return () => { controller.abort(); window.removeEventListener('flowmate:session-change',clear); };
  },[filters,denied,currency,workId]);
  if (denied) return <p role="alert">已无法查看当前台账。</p>;
  if (overview) return overview(page,notice,() => setFilters({q:'',cursors:[]}));
  const totals = page?.totals;
  function matches(row:LedgerPage['items'][number],filter:typeof status) {
    if(filter==='all')return true;
    if(filter==='waiting')return row.candidateId===null;
    if(filter==='accepted')return row.accepted===true;
    return row.candidateId!==null&&!row.accepted;
  }
  const shown = page?.items.filter(row=>matches(row,status)) ?? [];
  const current = shown.find(row=>row.jobId===selectedJob);
  const tabs = [['all','全部票据'],['waiting','未生成候选'],['candidate','候选待确认'],['accepted','已接受']] as const;
  return <section className="ledger-summary" aria-label="台账汇总">
    {totals && page && <div className="ledger-balance">
      <h2>筛选合计 · {currency}</h2>
      <dl>{(Object.keys(labels) as Array<keyof typeof labels>).map(key =>
        <div key={key}><dt>{labels[key]}</dt><dd>{totals[key]}</dd></div>)}</dl>
    </div>}
    {details && page && <div role="group" className="task-tabs" aria-label="本页候选筛选">
      {tabs.map(([key,label])=><button key={key} aria-pressed={status===key} onClick={()=>setStatus(key)}>
        {label} {page.items.filter(row=>matches(row,key)).length}
      </button>)}
    </div>}
    <form onSubmit={event => { event.preventDefault(); setFilters({q:query.trim(),cursors:[]}); }}>
      <input type="search" aria-label="筛选发票" placeholder="搜索票号或名称" value={query} onChange={e=>setQuery(e.target.value)} />
      <button type="submit">查询</button>
    </form>
    <p role="status">{notice}</p>
    {totals && page && <>
      {totals.invoice !== totals.candidate && <p>票面合计与当前候选合计相差 {difference(totals)} {currency}，含未生成候选的发票。</p>}
      {current && details?.(current)}
      {!shown.length && page.items.length>0 && <p>当前页无此类票据。</p>}
      <ul>{shown.map(row => <li key={row.jobId}>
        <button type="button" onClick={() => openJob(row.jobId)}>{row.name || '任务 '+row.jobId}</button>
        <span>票面 {row.invoice}</span><span>税额 {row.tax}</span><span>可交付 {row.deliverable}</span>
      </li>)}</ul>
      <footer>
        <button type="button" disabled={!filters.cursors.length} onClick={() =>
          setFilters({ ...filters, cursors:filters.cursors.slice(0,-1) })}>上一页</button>
        <span>第 {filters.cursors.length+1} 页</span>
        <button type="button" disabled={!page.next} onClick={() => {
          if (page.next) setFilters({...filters,cursors:[...filters.cursors,page.next]});
        }}>下一页</button>
      </footer>
    </>}
  </section>;
}
