import { useState } from 'react';
import type { LedgerPage } from '../../../ledger/ledger-summary';
import type { EntryKey } from '../../../navigation/entries';
import { EntryIcon } from '../../../navigation/entry-icon';

type Props = {
  page: LedgerPage | null; notice: string; retry(): void;
  navigate(key: EntryKey): void; openJob(id: number): void;
  batchId?: number; clearBatch(): void; createBatch(): void;
};
const labels = { waiting: '未生成候选', pending: '候选待确认', accepted: '已接受' };
const shortcuts = [['library', '资料库'], ['runs', '运行透视'], ['research', '深度研究']] as const;

export function FinanceHome({page, notice, retry, navigate, openJob, createBatch, batchId, clearBatch}: Props) {
  const [filter, setFilter] = useState('');
  const rows = (page?.items ?? []).map(row => ({
    ...row, status: row.accepted ? labels.accepted : row.candidateId === null ? labels.waiting : labels.pending,
  }));
  const statuses = [...new Set(rows.map(row => row.status))];
  const active = statuses.includes(filter) ? filter : '';
  const segments = page?.distribution?.segments ?? [];
  const count = page?.distribution?.count ?? (page?.next ? undefined : page?.items.length);
  const money = (value: string) => (page?.totals.currency === 'CNY' ? '¥' : '') + value;
  return <div className="home199 business199">
    <div className="space"><h2 className="home-title">团队复核概览</h2>
      <button onClick={() => navigate('work')}>{batchId ? '批次 ' + String(batchId).padStart(2, '0') : '批量事项'} ↗</button></div>
    {batchId && <button className="home-route" onClick={clearBatch}>返回全部批次</button>}
    <section className="funds" aria-label="团队金额">
      <div><small>票面总额 · {page?.totals.currency ?? '待核对'}</small>
        <strong>{page ? money(page.totals.invoice) : '—'}</strong>
        <p>可交付金额　<b>{page ? money(page.totals.deliverable) : '—'}</b></p>
      </div>
      <div className="donut" aria-label="按复核状态汇总票面金额">
        <svg viewBox="0 0 120 120" fill="none" aria-hidden="true">
          <circle cx="60" cy="60" r="49" stroke="var(--ring)" />
          {segments.map(({state, percent}, index) => percent !== null && percent > 0 && <circle key={state}
            cx="60" cy="60" r="49" stroke={'var(--ink' + index + ')'} pathLength="100"
            strokeDasharray={percent + ' 100'} strokeDashoffset={-segments.slice(0, index).reduce((sum, item) => sum + (item.percent ?? 0), 0)}
            transform="rotate(-90 60 60)"/>)}
        </svg>
        <b>{count === undefined ? '—' : count + ' 张'}</b>
      </div>
      {page?.distribution && <div className="legend199">{segments.map(({state, amount}, index) =>
        <span key={state}><i style={{background:'var(--ink' + index + ')'}}/>{labels[state]}　<b>{money(amount)}</b></span>)}</div>}
    </section>
    <div className="quick-actions">
      <button onClick={createBatch}>创建事项 ↗</button>
      <button onClick={() => navigate('oa')}>办理与审批 ↗</button>
      <button onClick={() => navigate('invoices')}>复核与导出 ↗</button>
    </div>
    {notice && <p role="status">{notice} {notice.includes('重新查询') && <button onClick={retry}>重新查询</button>}</p>}
    <section className="queue199">
      <div className="space"><h2>复核队列</h2><button onClick={() => navigate('invoices')}>完整台账 ↗</button></div>
      <div className="qfilter" role="group" aria-label="队列筛选">{['', ...statuses].map(status =>
        <button key={status} aria-pressed={active === status} onClick={() => setFilter(status)}>
          {status || '全部'} {status ? rows.filter(item => item.status === status).length : rows.length}
        </button>)}</div>
      {rows.filter(row => !active || row.status === active).map(row =>
        <button className="qbill" key={row.jobId} onClick={() => openJob(row.jobId)}>
          <i><EntryIcon name="invoices" /></i>
          <span><b>{row.name || '任务 ' + row.jobId}</b><small>税额 {money(row.tax)}</small></span>
          <span><b>{money(row.invoice)}</b><small>{row.status}</small></span>
          <span aria-hidden="true">›</span>
        </button>)}
    </section>
    <h2>团队协作</h2>
    <div className="launch199">{shortcuts.map(([key, label]) =>
      <button key={key} onClick={() => navigate(key)}><EntryIcon name={key} />{label}</button>)}</div>
  </div>;
}
