import { useEffect, useRef, useState } from 'react';
import type { AgentRunSnapshot, BusinessEventSnapshot, DocumentSnapshot, JobSnapshot,
  RunSnapshot, RuntimeEvent, RuntimeState, RuntimeToolView, SessionSnapshot, ContextReference } from '@flowmate/contracts';
import type { EventViewState } from './event-state.ts';
import { Subagents } from './subagents.tsx';

const eventLabels: Partial<Record<RuntimeEvent['type'], string>> = {
  run_created: '已接收请求', run_started: '开始处理', run_completed: '处理完成', run_failed: '处理失败',
  run_cancelled: '已停止处理', run_cancel_requested: '已请求停止', input_state_changed: '消息发送状态已更新',
};
const businessLabels: Record<BusinessEventSnapshot['type'], string> = {
  document_imported: '已导入发票', task_started: '已提交处理', candidate_generated: '已生成结果',
  candidate_selected: '已选择结果', candidate_edited: '已保存修改', candidate_accepted: '已通过复核',
  candidate_rejected: '已拒绝结果', candidate_exported: '已登记导出',
};
const runLabels: Record<RunSnapshot['status'], string> = { created: '已接收', running: '处理中', completed: '已完成', failed: '失败', cancelled: '已停止' };
function dateTime(value: string): string { return new Date(value).toLocaleString('zh-CN'); }
function activityTime(value: string): string { return `${new Date(value).toLocaleString('zh-CN', { timeZone: 'UTC' })} UTC`; }
type Props = {
  hostEpoch: number; ready: boolean;
  sessions: readonly SessionSnapshot[]; selectedSessionId: number | null; jobs: readonly JobSnapshot[];
  documents: readonly DocumentSnapshot[]; currentRun: RunSnapshot | null; runtime: RuntimeState | null;
  view: EventViewState | null; snapshot: RunSnapshot | null; tools: readonly RuntimeToolView[];
  snapshotError: boolean; toolsError: boolean; toolsVerified: boolean;
  nextToolId: number | null; toolsLoading: boolean; onLoadMoreTools(): void;
  onClearObservation(): void;
  onObserve(runId: number, sessionId: number | null): void; onRefresh(): void;
  onSegment(after: number): void; onRetryPrefix(): void;
  onOpenInvoice(documentId: number): void; onOpenProcessing(jobId: number): void;
  onOpenEvaluationTrace(runId: number, sessionId: number | null): void;
  onOpenContextBasis(input: { sessionId: number; runId: number; context: ContextReference }): void;
};

export function ActivityPage(props: Props) {
  const [sessionId, setSessionId] = useState<number | null>(props.selectedSessionId);
  const [parentRunId, setParentRunId] = useState<number | null>(null);
  const [requests, setRequests] = useState<readonly AgentRunSnapshot[]>([]);
  const [nextRunId, setNextRunId] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [requestError, setRequestError] = useState<string | null>(null);
  const [businessError, setBusinessError] = useState<string | null>(null);
  const [filter, setFilter] = useState('');
  const [business, setBusiness] = useState<readonly BusinessEventSnapshot[]>([]);
  const [nextBusinessId, setNextBusinessId] = useState<number | null>(null);
  const generation = useRef(0);
  const businessGeneration = useRef(0);
  const businessReadPending = useRef(false);
  const [businessLoading, setBusinessLoading] = useState(false);
  async function reloadRequests(retain: boolean) {
    const sequence = ++generation.current;
    if (!retain) { setRequests([]); setNextRunId(null); }
    setRequestError(null);
    if (sessionId === null) { setLoading(false); return; }
    setLoading(true);
    try {
      const result = await window.flowmate.listSessionRuns({ sessionId, limit: 50 });
      if (sequence !== generation.current) return;
      if (result.ok) { setRequests(result.data.items); setNextRunId(result.data.nextBeforeRunId); }
      else setRequestError('无法读取处理请求，请刷新活动记录。');
    } catch { if (sequence === generation.current) setRequestError('处理请求暂不可用。'); }
    finally { if (sequence === generation.current) setLoading(false); }
  }
  async function reloadBusiness(retain: boolean) {
    const sequence = ++businessGeneration.current;
    if (!retain) { setBusiness([]); setNextBusinessId(null); }
    setBusinessError(null);
    if (!filter) { businessReadPending.current = false; setBusinessLoading(false); return; }
    businessReadPending.current = true; setBusinessLoading(true);
    const [kind, id] = filter.split(':');
    try {
      const result = await window.flowmate.listActivity({ ...(kind === 'invoice' ? { documentId: Number(id) } : { jobId: Number(id) }), limit: 50 });
      if (sequence !== businessGeneration.current) return;
      if (result.ok) { setBusiness(result.data.items); setNextBusinessId(result.data.nextBeforeId); }
      else setBusinessError('无法读取发票操作，请刷新活动记录。');
    } catch { if (sequence === businessGeneration.current) setBusinessError('发票操作暂不可用。'); }
    finally { if (sequence === businessGeneration.current) { businessReadPending.current = false; setBusinessLoading(false); } }
  }
  function refreshActivity() {
    void reloadRequests(true); void reloadBusiness(true); props.onRefresh();
  }
  useEffect(() => {
    void reloadRequests(false);
    return () => { generation.current++; };
  }, [sessionId]);
  useEffect(() => {
    void reloadBusiness(false);
    return () => { businessGeneration.current++; };
  }, [filter]);
  async function loadMoreRequests() {
    if (sessionId === null || nextRunId === null || loading) return;
    const sequence = generation.current; setLoading(true);
    try {
      const result = await window.flowmate.listSessionRuns({ sessionId, beforeRunId: nextRunId, limit: 50 });
      if (sequence !== generation.current) return;
      if (result.ok) { setRequests(current => [...current, ...result.data.items]); setNextRunId(result.data.nextBeforeRunId); }
      else setRequestError('无法读取更早的处理请求。');
    } catch { if (sequence === generation.current) setRequestError('更早的处理请求暂不可用。'); }
    finally { if (sequence === generation.current) setLoading(false); }
  }
  async function loadMoreBusiness() {
    if (nextBusinessId === null || !filter || businessReadPending.current) return;
    businessReadPending.current = true; setBusinessLoading(true);
    const sequence = businessGeneration.current; const [kind, id] = filter.split(':');
    try {
      const result = await window.flowmate.listActivity({ ...(kind === 'invoice' ? { documentId: Number(id) } : { jobId: Number(id) }), beforeId: nextBusinessId, limit: 50 });
      if (sequence !== businessGeneration.current) return;
      if (result.ok) { setBusiness(current => [...current, ...result.data.items]); setNextBusinessId(result.data.nextBeforeId); }
      else setBusinessError('无法读取更早的发票操作。');
    } catch { if (sequence === businessGeneration.current) setBusinessError('更早的发票操作暂不可用。'); }
    finally { if (sequence === businessGeneration.current) { businessReadPending.current = false; setBusinessLoading(false); } }
  }
  const snapshot = props.snapshot;
  const events = props.view ? [...props.view.events.values()].sort((a, b) => a.sequence - b.sequence)
    .filter(event => eventLabels[event.type] || 'committedCandidateId' in event.payload && event.payload.committedCandidateId !== null) : [];
  const basis = props.tools.find(tool => tool.context && (tool.committedCandidateId !== null || tool.formApplicationOutcome));
  const stopUnconfirmed = snapshot?.cleanup.lateObservationRequired === true
    || snapshot?.cleanup.stopped === false && snapshot?.cancelRequestedAt != null && snapshot.status !== 'running';
  return <section className="page-content activity-page" data-testid="activity-page">
    <div className="page-heading"><h1>活动记录</h1>
      <button className="secondary-button" disabled={loading || businessLoading} onClick={refreshActivity}>刷新活动记录</button></div>
    {[requestError, businessError].filter(Boolean).map(message => <p key={message} className="notice bad" role="alert">{message}</p>)}
    <section className="panel" aria-label="选择处理请求"><div className="activity-controls">
      <label>会话<select aria-label="选择会话" value={sessionId ?? ''} onChange={e => { props.onClearObservation(); setParentRunId(null); setSessionId(e.target.value ? Number(e.target.value) : null); }}>
        <option value="">选择会话</option>{props.sessions.map(s => <option key={s.sessionId} value={s.sessionId}>{s.title}</option>)}</select></label>
      <label>处理请求<select aria-label="处理请求" value={parentRunId ?? (props.view?.sessionId === sessionId ? props.view.runId : '')}
        onChange={e => { setParentRunId(e.target.value ? Number(e.target.value) : null); if (e.target.value && sessionId !== null) props.onObserve(Number(e.target.value), sessionId); else props.onClearObservation(); }}>
        <option value="">选择处理请求</option>{requests.map(run => <option key={run.runId} value={run.runId}>
          {dateTime(run.createdAt)} · {runLabels[run.status]} · {run.input.text.slice(0, 120)}</option>)}</select></label>
      {props.currentRun && <button className="secondary-button" onClick={() => { setSessionId(props.currentRun!.sessionId); setParentRunId(props.currentRun!.kind === 'agent' ? props.currentRun!.runId : null); props.onObserve(props.currentRun!.runId, props.currentRun!.sessionId); }}>查看最新请求</button>}
      {nextRunId !== null && <button className="secondary-button" disabled={loading} onClick={() => void loadMoreRequests()}>加载更早的请求</button>}
      <button className="text-button" disabled={parentRunId === null && !props.view} onClick={() => {
        const runId = parentRunId ?? props.view?.runId;
        if (runId !== undefined && runId !== null) props.onOpenEvaluationTrace(runId, sessionId);
      }}>查看关联评测</button>
    </div>{loading && <p className="activity-note" role="status">正在读取处理请求…</p>}</section>
    {props.view && <section className="panel" data-testid="processing-details"><div className="panel-head"><h2>处理记录</h2>
      <span role="status">{stopUnconfirmed ? '停止结果待确认' : snapshot?.cancelRequestedAt && ['created', 'running'].includes(snapshot.status) ? '正在停止' : snapshot ? runLabels[snapshot.status] : '读取中'}</span></div>
      {props.runtime?.blocked && <p className="notice bad" role="status">暂时无法发起新请求，已保存的处理记录仍可查看。</p>}
      {props.snapshotError && <p className="notice bad" role="alert">无法确认最新处理状态，已保留此前加载的记录。请刷新后重试。</p>}
      {snapshot?.error && <p role="status">处理未成功，请核对已保存的结果。</p>}
      <div className="button-row">
        {snapshot?.jobId && <button className="text-button" onClick={() => props.onOpenProcessing(snapshot.jobId!)}>查看处理结果</button>}
        {basis?.context && <button className="text-button" onClick={() => props.onOpenContextBasis({ sessionId: basis.sessionId, runId: basis.runId, context: basis.context! })}>查看所用资料</button>}
      </div>
      <div className="panel-head"><h3>时间线</h3><span>{props.view.context?.coverage === 'partial' ? '部分记录' : !props.view.context ? '记录待确认' : ''}</span></div>
      {props.view.needsRefresh && <p className="activity-note" role="status">正在更新活动记录…</p>}
      {props.view.error && <div className="notice bad" role="alert">{props.view.gap ? '部分活动记录缺失，已保留可以核对的记录。' : '无法读取完整活动记录。'}
        <div className="button-row"><button className="secondary-button" onClick={props.onRetryPrefix}>重新检查记录</button>
          {props.view.gap && <button className="secondary-button" onClick={() => props.onSegment(props.view!.gap!.continueAfterSequence)}>查看其后的可用记录</button>}</div></div>}
      {events.length === 0 ? <p className="activity-note" role="status">{props.view.needsRefresh ? '正在读取活动…' : '暂无可显示的处理记录。'}</p>
        : <ol className="activity-timeline">{events.map(event => <li key={event.eventId}><div>
          <strong>{event.type === 'run_cancelled' && event.payload.stopped !== true ? '停止结果待确认' : eventLabels[event.type] ?? '已保存结果'}</strong>
          <time dateTime={event.occurredAt}>{activityTime(event.occurredAt)}</time>
          {'committedCandidateId' in event.payload && event.payload.committedCandidateId !== null && snapshot?.jobId && <button className="text-button" onClick={() => props.onOpenProcessing(snapshot.jobId!)}>查看已保存结果</button>}
        </div></li>)}</ol>}
      {props.view.displayAfterSequence !== null && <button className="text-button" onClick={props.onRetryPrefix}>返回核对更早记录</button>}
    </section>}
    {parentRunId !== null && sessionId !== null && <Subagents key={`${props.hostEpoch}:${sessionId}:${parentRunId}`} parentRunId={parentRunId}
      parentSessionId={sessionId} hostEpoch={props.hostEpoch} ready={props.ready} refreshToken={`${props.view?.runId}:${props.view?.events.size}:${snapshot?.status}`}
      onObserve={props.onObserve} />}
    <section className="panel"><div className="panel-head"><h2>发票操作</h2></div><div className="activity-controls"><label>发票或处理记录
      <select aria-label="发票或处理记录" value={filter} onChange={e => setFilter(e.target.value)}><option value="">选择记录</option>
        {props.documents.map(d => <option key={`invoice:${d.documentRef.id}`} value={`invoice:${d.documentRef.id}`}>{d.displayName}</option>)}
        {props.jobs.map(j => <option key={`processing:${j.jobId}`} value={`processing:${j.jobId}`}>{j.goal}</option>)}</select></label></div>
      {business.length === 0 ? <p className="activity-note">{businessLoading ? '正在读取发票操作…' : filter ? '暂无已保存的操作。' : '选择发票或处理记录以查看操作。'}</p> : <ol className="activity-timeline">{business.map(action =>
        <li key={action.id}><div><strong>{businessLabels[action.type]}</strong><time dateTime={action.occurredAt}>{activityTime(action.occurredAt)}</time>
          {action.result === 'failed' && <p>操作未成功</p>}
          {action.documentId && <button className="text-button" onClick={() => props.onOpenInvoice(action.documentId!)}>查看发票</button>}
          {action.jobId && <button className="text-button" onClick={() => props.onOpenProcessing(action.jobId!)}>查看处理结果</button>}</div></li>)}</ol>}
      {nextBusinessId !== null && <button className="secondary-button" disabled={businessLoading} onClick={() => void loadMoreBusiness()}>加载更早的操作</button>}
    </section>
  </section>;
}
