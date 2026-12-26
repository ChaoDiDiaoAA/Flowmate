import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { SubagentDetail, SubagentSummary } from '@flowmate/contracts';
import { SessionHistory } from './session-history.tsx';

const status = { created: '已接收', running: '处理中', completed: '已完成', failed: '失败', cancelled: '已停止' } as const;

type Props = { parentRunId: number; parentSessionId: number; hostEpoch: number; ready: boolean;
  refreshToken: string; compact?: boolean; busy?: boolean; presentation?: 'activity'; onObserve(runId: number, sessionId: number): void };

export function Subagents(props: Props) {
  const [items, setItems] = useState<readonly SubagentSummary[]>([]), [next, setNext] = useState<number | null>(null);
  const [selected, setSelected] = useState<number | null>(null), [detail, setDetail] = useState<SubagentDetail | null>(null);
  const [loading, setLoading] = useState(false), [detailLoading, setDetailLoading] = useState(false), [stopping, setStopping] = useState(false);
  const [error, setError] = useState<string | null>(null), [detailError, setDetailError] = useState<string | null>(null), [notice, setNotice] = useState<string | null>(null);
  const [history, setHistory] = useState(false);
  const [stopTarget, setStopTarget] = useState<SubagentDetail | null>(null);
  const stopDialog = useRef<HTMLDialogElement>(null);
  const stopOpener = useRef<HTMLButtonElement | null>(null);
  const [summaries, setSummaries] = useState<Record<number, SubagentDetail>>({});
  const alive = useRef(true), ready = useRef(props.ready), selection = useRef<number | null>(null);
  const reads = useRef({ list: 0, detail: 0, stop: 0 }); ready.current = props.ready;
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  useLayoutEffect(() => {
    if (!stopTarget) return;
    const dialog = stopDialog.current;
    dialog?.showModal();
    return () => {
      dialog?.close();
      requestAnimationFrame(() => { if (stopOpener.current?.isConnected) stopOpener.current.focus({ preventScroll: true }); });
    };
  }, [stopTarget]);
  async function readDetail(childRunId: number) {
    const token = ++reads.current.detail;
    const current = () => alive.current && ready.current && reads.current.detail === token && selection.current === childRunId;
    if (!ready.current) return;
    setDetailLoading(true); setDetailError(null);
    try {
      const result = await window.flowmate.querySubagent({ parentRunId: props.parentRunId, parentSessionId: props.parentSessionId, childRunId });
      if (!current()) return;
      if (result.ok) setDetail(result.data); else setDetailError('无法读取分工记录，请刷新后重试。');
    } catch { if (current()) setDetailError('无法读取分工记录，请刷新后重试。'); }
    finally { if (current()) setDetailLoading(false); }
  }
  async function load(beforeRunId?: number) {
    if (!ready.current) return;
    const token = ++reads.current.list, current = () => alive.current && ready.current && reads.current.list === token;
    setLoading(true); setError(null);
    try {
      const result = await window.flowmate.listSubagents({ parentRunId: props.parentRunId, parentSessionId: props.parentSessionId,
        ...(beforeRunId === undefined ? {} : { beforeRunId }), limit: 20 });
      if (!current()) return;
      if (result.ok) { setItems(prior => beforeRunId === undefined ? result.data.items : [...prior, ...result.data.items]); setNext(result.data.nextBeforeRunId);
        if (props.compact) {
          const details = await Promise.all(result.data.items.map(child => window.flowmate.querySubagent({ parentRunId: props.parentRunId,
            parentSessionId: props.parentSessionId, childRunId: child.childRunId }).catch(() => null)));
          if (current()) setSummaries(Object.fromEntries(details.flatMap((detail, index) => detail?.ok
            && detail.data.childRunId === result.data.items[index]?.childRunId ? [[detail.data.childRunId, detail.data]] : [])));
        }
      }
      else setError('无法读取分工列表，已保留已加载的记录。');
    } catch { if (current()) setError('分工列表暂不可用，请刷新后重试。'); }
    finally { if (current()) setLoading(false); }
  }
  function refresh() { void load(); if (selection.current !== null) void readDetail(selection.current); }
  useEffect(() => { if (props.ready) refresh(); else { reads.current.list++; reads.current.detail++; reads.current.stop++; setLoading(false); setDetailLoading(false); setStopping(false); } },
    [props.ready, props.refreshToken]);
  useEffect(() => { if (!props.compact || !props.busy || !props.ready) return;
    const timer = setInterval(refresh, 1000); return () => clearInterval(timer);
  }, [props.compact, props.busy, props.ready]);
  function select(childRunId: number) {
    selection.current = childRunId; reads.current.stop++; setSelected(childRunId); setDetail(null); setNotice(null); setStopping(false); setHistory(false);
    void readDetail(childRunId);
  }
  async function stop(childRunId = detail?.childRunId) {
    if (childRunId === undefined || stopping || !ready.current) return;
    const token = ++reads.current.stop;
    const current = () => alive.current && ready.current && reads.current.stop === token;
    setStopping(true); setNotice(null);
    try {
      const result = await window.flowmate.cancelSubagent({ parentRunId: props.parentRunId, childRunId });
      if (!current()) return;
      setNotice(result.ok ? result.data.accepted ? '已请求停止，正在核对结果。' : '未接受新的停止请求，请核对已保存的记录。'
        : result.error.code === 'operation_result_unknown' ? '停止结果待确认，请核对原记录后再重试。' : '未能接受停止请求。');
      await load(); if (selection.current === childRunId) await readDetail(childRunId);
    } catch { if (current()) { setNotice('停止结果待确认，请核对原记录后再重试。'); await readDetail(childRunId); } }
    finally { if (current()) setStopping(false); }
  }
  if ((props.compact || props.presentation === 'activity') && !items.length && !error) return null;
  const panelStyle = props.presentation === 'activity' ? 'activity-subagents' : 'panel';
  return <section className={`${panelStyle} ${props.compact ? 'chat-subagents' : ''}`} data-testid="subagents-panel"><div className="panel-head"><div><h2>分工</h2>
    </div>
    <button className="secondary-button" disabled={!props.ready || loading} onClick={refresh}>刷新分工</button></div>
    {!props.ready && <p className="notice bad" role="alert">连接不可用，记录未重新核对。</p>}
    {error && <p className="notice bad" role="alert">{error}</p>}
    {loading && <p role="status">正在读取分工…</p>}
    {!loading && !error && items.length === 0 && <p>还没有分工记录。</p>}
    <div className="activity-tools">{items.map(child => <article key={child.childRunId} className="subagent-card">
      <button className="route-row" aria-pressed={selected === child.childRunId} onClick={() => select(child.childRunId)}>
        <strong>{child.description}</strong><span>{status[child.status]}</span></button>
      {summaries[child.childRunId]?.output && <p>{String(summaries[child.childRunId]!.output!.text ?? '').slice(0,240)}</p>}
      {summaries[child.childRunId]?.error && <p role="status">分工未成功</p>}
      {props.compact && ['created','running'].includes(child.status) && <button className="secondary-button" type="button"
        disabled={!props.ready || stopping || child.cancelRequestedAt !== null} onClick={() => void stop(child.childRunId)}>停止分工</button>}
    </article>)}</div>
    {next !== null && <button className="secondary-button" disabled={!props.ready || loading} onClick={() => void load(next)}>更早的分工</button>}
    {detailError && <p className="notice bad" role="alert">{detailError}</p>}
    {detailLoading && <p role="status">正在读取分工记录…</p>}
    {detail && <div data-testid="subagent-detail"><h3>{detail.description}</h3><dl className="activity-facts">
      <div><dt>状态</dt><dd>{status[detail.status]}</dd></div>
      {detail.cancelRequestedAt && <div><dt>停止</dt><dd>{detail.stopConfirmed ? '已确认停止' : '停止结果待确认'}</dd></div>}
      <div><dt>预算占位</dt><dd>{detail.stopConfirmed ? '已释放' : '仍占用'}</dd></div>
      <div><dt>子报告</dt><dd>{detail.output?.text ? '已生成' : '未生成'}</dd></div>
      <div><dt>结果是否送达</dt><dd>{detail.delivery.state === 'request_observed' ? '已交给助手' : '送达待确认'}</dd></div>
    </dl>
      {detail.error && <p className="notice bad" role="status">这项分工未成功。</p>}
      {!detail.historyUsable && <p className="notice bad" role="status">暂时不能恢复这项分工。刷新只读取已保存的内容。</p>}
      {!detail.stopConfirmed && !['created', 'running'].includes(detail.status) && <p className="notice bad" role="status">停止结果待确认，可能暂时无法开始新的请求。</p>}
      <h4>已保存的分工结果</h4><pre>{typeof detail.output?.text === 'string' ? detail.output.text : '暂无可阅读的结果。'}</pre>
      {detail.output?.partial === true && <p role="status">只完成了一部分，已有结果已保存。</p>}
      <div className="button-row"><button className="secondary-button" onClick={() => props.onObserve(detail.childRunId, detail.childSessionId)}>查看分工活动</button>
        <button className="secondary-button" onClick={() => props.onObserve(props.parentRunId, props.parentSessionId)}>查看原请求活动</button>
        <button className="secondary-button" disabled={!props.ready || stopping || !!detailError || !['created', 'running'].includes(detail.status) || detail.cancelRequestedAt !== null}
          onClick={event => {
            if (props.presentation !== 'activity') { void stop(); return; }
            stopOpener.current = event.currentTarget;
            setStopTarget(detail);
          }}>停止分工</button>
        <button className="secondary-button" onClick={() => setHistory(value => !value)}>{history ? '收起分工历史' : '查看分工历史'}</button></div>
      {notice && <p role="status">{notice}</p>}
      {history && <div data-testid="subagent-history"><SessionHistory key={detail.childSessionId} sessionId={detail.childSessionId} hostEpoch={props.hostEpoch}
        navigationToken={detail.childRunId} hostReady={props.ready} readOnly onOwner={(sessionId, runId) => { if (sessionId === detail.childSessionId && runId === detail.childRunId) props.onObserve(runId, sessionId); }} /></div>}
    </div>}
    {stopTarget && <dialog ref={stopDialog} className="invoice-work-dialog" aria-labelledby="activity-stop-title"
      onCancel={event => { event.preventDefault(); setStopTarget(null); }}>
      <header><h2 id="activity-stop-title">停止分工</h2></header>
      <p>停止「{stopTarget.description}」？已保存的结果仍可回看。</p>
      <div className="button-row">
        <button type="button" className="secondary-button" autoFocus onClick={() => setStopTarget(null)}>取消</button>
        <button type="button" className="primary-button" disabled={!props.ready || stopping || !!detailError || detail?.childRunId !== stopTarget.childRunId
          || !['created', 'running'].includes(detail.status) || detail.cancelRequestedAt !== null}
          onClick={() => { setStopTarget(null); void stop(stopTarget.childRunId); }}>确认停止</button>
      </div>
    </dialog>}
  </section>;
}
