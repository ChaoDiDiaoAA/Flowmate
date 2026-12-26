import { memo, useCallback, useEffect, useRef, useState } from 'react';
import { z } from 'zod';
import type { ItemProgress } from '../../../../packages/core/src/personal-agent/coordination.ts';
import './work-item-page.css';

const id = z.number().int().positive().safe();
const progress = z.object({
  item: z.object({ itemId: id, document: z.object({ id, version: z.string().min(1) }),
    state: z.enum(['pending', 'running', 'waiting', 'review', 'disposed']) }),
  attemptId: id.nullable(), reason: z.string().nullable(),
});
const states = { pending: '可继续', running: '办理中', waiting: '等待处理', review: '待复核', disposed: '已处置' };
type Props = {
  scope: string; workId: number; items: readonly ItemProgress[];
  selected: number | null; pickItem(itemId: number): void;
};
const ItemRow = memo(function ItemRow({ value, selected, pick, refresh, busy }: {
  value: ItemProgress; selected: boolean; pick(itemId: number): void; refresh(itemId: number): void; busy: boolean;
}) {
  const { item, reason, attemptId } = value;
  return <li data-item={item.itemId}>
    <button type="button" aria-pressed={selected} onClick={() => pick(item.itemId)}>
      <strong>发票 {item.document.id} · {item.document.version}</strong>
      <span>{states[item.state]}{attemptId !== null ? ' · 尝试 ' + attemptId : ''}</span>
      {reason && <small>{reason}</small>}
    </button>
    <button type="button" aria-label={'刷新发票 ' + item.document.id} disabled={busy}
      onClick={() => refresh(item.itemId)}>{busy ? '读取中' : '刷新'}</button>
  </li>;
});

export function WorkItemPage(props: Props) {
  return <ProgressPage key={JSON.stringify([props.scope, props.workId])} {...props} />;
}
function ProgressPage({ workId, items, selected, pickItem }: Props) {
  const [page, setPage] = useState(0);
  const [filter, setFilter] = useState('open');
  const [denied, setDenied] = useState(false);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState<number | null>(null);
  const [fresh, setFresh] = useState(new Map<number, ItemProgress>());
  const active = useRef<AbortController | null>(null);
  const unavailable = useCallback(() => {
    active.current?.abort(); setDenied(true); setFresh(new Map());
  }, []);
  useEffect(() => {
    window.addEventListener('flowmate:session-change', unavailable);
    return () => { active.current?.abort(); window.removeEventListener('flowmate:session-change', unavailable); };
  }, [unavailable]);
  const refresh = useCallback(async (itemId: number) => {
    const original = items.find(value => value.item.itemId === itemId);
    if (!original) return;
    active.current?.abort();
    const controller = new AbortController();
    active.current = controller;
    setBusy(itemId); setMessage('');
    try {
      const res = await fetch('/api/v1/works/' + workId + '/items/' + itemId + '/progress',
        { cache: 'no-store', redirect: 'error', signal: AbortSignal.any([controller.signal, AbortSignal.timeout(10000)]) });
      if (controller.signal.aborted) return;
      if ([401, 403, 404].includes(res.status)) { unavailable(); return; }
      if (!res.ok) throw Error('read_failed');
      const next = progress.parse(await res.json());
      if (controller.signal.aborted) return;
      if (next.item.itemId !== itemId || next.item.document.id !== original.item.document.id
        || next.item.document.version !== original.item.document.version) throw Error('wrong_item');
      setFresh(old => {
        const last = old.get(itemId);
        if (last && (last.item.state === 'disposed' || (last.attemptId ?? 0) > (next.attemptId ?? 0)
          || last.item.document.id !== next.item.document.id || last.item.document.version !== next.item.document.version)) return old;
        return new Map(old).set(itemId, next);
      });
    } catch {
      if (!controller.signal.aborted) setMessage('读取进度失败，请刷新原票。');
    } finally {
      if (!controller.signal.aborted) setBusy(null);
    }
  }, [workId, unavailable, items]);
  if (denied) return <p role="alert">已无法读取当前票组，请返回事项列表。</p>;
  const visible = items.map(original => {
    const next = fresh.get(original.item.itemId);
    if (!next || next.item.document.id !== original.item.document.id || next.item.document.version !== original.item.document.version
      || (next.attemptId ?? 0) < (original.attemptId ?? 0) || original.item.state === 'disposed') return original;
    return next;
  }).filter(({ item }) => filter === 'open' ? item.state !== 'disposed' : filter === 'all' || item.state === filter);
  const pages = Math.max(1, Math.ceil(visible.length / 8)), current = Math.min(page, pages - 1);
  return <section aria-label="逐票进度" className="invoice-progress">
    <header><strong>逐票进度 · {visible.length} 张</strong>
      <select aria-label="按状态筛选" value={filter} onChange={e => { setFilter(e.target.value); setPage(0); }}>
        <option value="open">未处置</option><option value="all">全部</option>
        {Object.entries(states).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
      </select>
    </header>
    {message && <p role="alert">{message}</p>}
    {!visible.length && <p role="status">当前筛选下没有发票。</p>}
    <ul>{visible.slice(current * 8, current * 8 + 8).map(value => <ItemRow key={value.item.itemId} value={value}
      selected={selected === value.item.itemId} busy={busy === value.item.itemId} pick={pickItem} refresh={refresh} />)}</ul>
    <footer><button type="button" disabled={!current} onClick={() => setPage(current - 1)}>上一页</button>
      <span>{current + 1} / {pages}</span>
      <button type="button" disabled={current + 1 >= pages} onClick={() => setPage(current + 1)}>下一页</button></footer>
  </section>;
}
