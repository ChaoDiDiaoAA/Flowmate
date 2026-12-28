import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { AgentRunSnapshot, BusinessEventSnapshot, DocumentSnapshot, JobSnapshot,
  RunSnapshot, RuntimeEvent, RuntimeState, RuntimeToolView, SessionSnapshot, ContextReference } from '@flowmate/contracts';
import { callDurations, type EventViewState } from './event-state.ts';
import { PersonalModelDiagnostics } from './model-timing.tsx';
import { Subagents } from './subagents.tsx';
import './activity-page.css';

const eventLabels: Partial<Record<RuntimeEvent['type'], string>> = {
  run_created: '已接收请求', run_started: '开始处理', run_completed: '处理完成', run_failed: '处理失败',
  run_cancelled: '已停止处理', run_cancel_requested: '已请求停止',
};
const businessLabels: Record<BusinessEventSnapshot['type'], string> = {
  document_imported: '已导入发票', task_started: '已提交处理', candidate_generated: '已生成结果',
  candidate_selected: '已选择结果', candidate_edited: '已保存修改', candidate_accepted: '已通过复核',
  candidate_rejected: '已拒绝结果', candidate_exported: '已登记导出',
};
const runLabels: Record<RunSnapshot['status'], string> = { created: '已接收', running: '处理中', completed: '已完成', failed: '失败', cancelled: '已停止' };
function dateTime(value: string): string { return new Date(value).toLocaleString('zh-CN'); }
function activityLabel(event: RuntimeEvent): string | null {
  if (event.type === 'input_state_changed') {
    if (event.payload.status === 'delivery_unknown') return '消息送达待确认';
    return event.payload.status === 'failed' ? '消息发送失败' : null;
  }
  if (event.type === 'run_cancelled' && event.payload.stopped !== true) return '停止结果待确认';
  if ('committedCandidateId' in event.payload && event.payload.committedCandidateId !== null) return '已保存结果';
  if (event.type === 'tool_succeeded') return '工具已完成';
  if (event.type === 'tool_failed') return '工具失败';
  if (event.type === 'tool_cancelled') return '工具已取消';
  return eventLabels[event.type] ?? null;
}
function sessionTitle(session: SessionSnapshot): string { return session.title === 'New Session' ? '新建对话' : session.title; }
function requestTitle(text: string): string {
  const summary = text.trim().replace(/\s+/gu, ' ');
  return summary.length > 120 ? `${summary.slice(0, 120)}…` : summary || '处理请求';
}
type RequestTarget = { runId: number; sessionId: number | null };
const activityTabs = ['requests', 'invoices'] as const;
type ActivityTab = typeof activityTabs[number];
type Props = {
  hostEpoch: number; ready: boolean;
  sessions: readonly SessionSnapshot[]; selectedSessionId: number | null; jobs: readonly JobSnapshot[];
  documents: readonly DocumentSnapshot[]; runtime: RuntimeState | null; target: RequestTarget | null;
  sidebar: HTMLElement | null; onShowActivity(): void;
  hasOlderSessions: boolean; onLoadOlderSessions(): Promise<boolean>;
  view: EventViewState | null; snapshot: RunSnapshot | null; tools: readonly RuntimeToolView[];
  snapshotError: boolean; toolsError: boolean; toolsVerified: boolean;
  nextToolId: number | null; toolsLoading: boolean; onLoadMoreTools(): void;
  onClearObservation(): void;
  onObserve(runId: number, sessionId: number | null): void; onRefresh(): void;
  onSegment(after: number): void; onRetryPrefix(): void;
  onOpenInvoice(documentId: number): void; onOpenProcessing(jobId: number): void;
  onOpenSession(sessionId: number): void;
  onOpenContextBasis(input: { sessionId: number; runId: number; context?: ContextReference }): void;
};

export function ActivityPage(props: Props) {
  const [tab, setTab] = useState<ActivityTab>('requests');
  const [sessionId, setSessionId] = useState<number | null>(props.selectedSessionId);
  const [parent, setParent] = useState<AgentRunSnapshot | null>(null);
  const [requests, setRequests] = useState<readonly AgentRunSnapshot[]>([]);
  const [nextRunId, setNextRunId] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [requestError, setRequestError] = useState<string | null>(null);
  const [businessError, setBusinessError] = useState<string | null>(null);
  const [filter, setFilter] = useState('');
  const [business, setBusiness] = useState<readonly BusinessEventSnapshot[]>([]);
  const [nextBusinessId, setNextBusinessId] = useState<number | null>(null);
  const [olderSessionsLoading, setOlderSessionsLoading] = useState(false), [olderSessionsError, setOlderSessionsError] = useState(false);
  const [materialsOwner, setMaterialsOwner] = useState<RequestTarget | null>(null);
  const sessionSelectionMade = useRef(false);
  const requestReturn = useRef<{ button: HTMLButtonElement; scroll: number } | null>(null);
  const listHeading = useRef<HTMLHeadingElement>(null), detailHeading = useRef<HTMLHeadingElement>(null);
  const generation = useRef(0);
  const businessGeneration = useRef(0);
  const businessReadPending = useRef(false);
  const [businessLoading, setBusinessLoading] = useState(false);
  useEffect(() => {
    if (!sessionSelectionMade.current && !props.target) setSessionId(props.selectedSessionId);
  }, [props.selectedSessionId, props.target]);
  useEffect(() => {
    if (!props.target) return;
    setTab('requests');
    props.onShowActivity();
    const main = detailHeading.current?.closest('main');
    if (main) main.scrollTop = 0;
    detailHeading.current?.focus({ preventScroll: true });
  }, [props.target?.runId, props.target?.sessionId]);
  useEffect(() => {
    setMaterialsOwner(null);
    const target = props.target, owner = target?.sessionId;
    if (!props.ready || !target || owner == null || props.snapshot?.kind !== 'agent'
      || props.snapshot.runId !== target.runId || props.snapshot.sessionId !== owner) return;
    let active = true;
    void window.flowmate.listContextSnapshots({ sessionId: owner, runId: target.runId, limit: 1 }).then(reply => {
      if (active && reply.ok && reply.data.sessionId === owner && reply.data.runId === target.runId
        && reply.data.items.some(item => item.sessionId === owner && item.runId === target.runId)) setMaterialsOwner(target);
    }).catch(() => {});
    return () => { active = false; };
  }, [props.ready, props.target?.runId, props.target?.sessionId, props.snapshot?.runId, props.snapshot?.sessionId, props.snapshot?.kind]);
  async function reloadRequests(retain: boolean) {
    const sequence = ++generation.current;
    if (!retain) { setRequests([]); setNextRunId(null); }
    setRequestError(null);
    if (!props.ready || sessionId === null) { setLoading(false); return; }
    setLoading(true);
    try {
      const result = await window.flowmate.listSessionRuns({ sessionId, limit: 50 });
      if (sequence !== generation.current) return;
      if (result.ok && result.data.items.every(item => item.sessionId === sessionId)) { setRequests(result.data.items); setNextRunId(result.data.nextBeforeRunId); }
      else setRequestError('无法读取处理请求，请刷新活动记录。');
    } catch { if (sequence === generation.current) setRequestError('处理请求暂不可用。'); }
    finally { if (sequence === generation.current) setLoading(false); }
  }
  async function reloadBusiness(retain: boolean) {
    const sequence = ++businessGeneration.current;
    if (!retain) { setBusiness([]); setNextBusinessId(null); }
    setBusinessError(null);
    if (!props.ready || !filter) { businessReadPending.current = false; setBusinessLoading(false); return; }
    businessReadPending.current = true; setBusinessLoading(true);
    const [kind, id] = filter.split(':');
    try {
      const result = await window.flowmate.listActivity({ ...(kind === 'invoice' ? { documentId: Number(id) } : { jobId: Number(id) }), limit: 50 });
      if (sequence !== businessGeneration.current) return;
      if (result.ok && result.data.items.every(item => kind === 'invoice' ? item.documentId === Number(id) : item.jobId === Number(id))) {
        setBusiness(result.data.items); setNextBusinessId(result.data.nextBeforeId);
      }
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
  }, [sessionId, props.ready]);
  useEffect(() => {
    void reloadBusiness(false);
    return () => { businessGeneration.current++; };
  }, [filter, props.ready]);
  async function loadMoreRequests() {
    if (sessionId === null || nextRunId === null || loading) return;
    const sequence = generation.current; setLoading(true);
    try {
      const result = await window.flowmate.listSessionRuns({ sessionId, beforeRunId: nextRunId, limit: 50 });
      if (sequence !== generation.current) return;
      if (result.ok && result.data.items.every(item => item.sessionId === sessionId && item.runId < nextRunId)) {
        setRequests(current => [...current, ...result.data.items.filter(item => !current.some(saved => saved.runId === item.runId))]); setNextRunId(result.data.nextBeforeRunId);
      }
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
      if (result.ok && result.data.items.every(item => item.id < nextBusinessId && (kind === 'invoice' ? item.documentId === Number(id) : item.jobId === Number(id)))) {
        setBusiness(current => [...current, ...result.data.items.filter(item => !current.some(saved => saved.id === item.id))]); setNextBusinessId(result.data.nextBeforeId);
      }
      else setBusinessError('无法读取更早的发票操作。');
    } catch { if (sequence === businessGeneration.current) setBusinessError('更早的发票操作暂不可用。'); }
    finally { if (sequence === businessGeneration.current) { businessReadPending.current = false; setBusinessLoading(false); } }
  }
  const target = props.target;
  const snapshot = target && props.snapshot?.runId === target.runId && props.snapshot.sessionId === target.sessionId ? props.snapshot : null;
  const view = target && props.view?.runId === target.runId && props.view.sessionId === target.sessionId ? props.view : null;
  const listedRequest = target ? requests.find(run => run.runId === target.runId && run.sessionId === target.sessionId) : undefined;
  const request = snapshot?.kind === 'agent' ? snapshot : listedRequest;
  const parentRequest = parent ?? request;
  const viewedSession = props.sessions.find(item => item.sessionId === target?.sessionId);
  const currentActive = props.runtime?.active;
  const currentRequest = sessionId !== null && currentActive?.kind === 'agent' && currentActive.sessionId === sessionId ? currentActive : null;
  const times = target && props.toolsVerified && !props.toolsError
    ? callDurations(target.runId,props.tools.filter(tool=>tool.sessionId===target.sessionId)) : null;
  const events = view ? [...view.events.values()].sort((a, b) => a.sequence - b.sequence).flatMap(event => {
    const label = activityLabel(event);
    return label ? [{ event, label }] : [];
  }) : [];
  const basis = snapshot && props.toolsVerified ? props.tools.find(tool => tool.context && tool.runId === snapshot.runId
    && tool.sessionId === snapshot.sessionId && (tool.committedCandidateId !== null || tool.formApplicationOutcome)) : undefined;
  const stopUnconfirmed = snapshot?.cleanup.lateObservationRequired === true
    || snapshot?.cleanup.stopped === false && snapshot?.cancelRequestedAt != null && snapshot.status !== 'running';
  let processingStatus = props.snapshotError ? '状态待确认' : '读取中';
  if (snapshot) processingStatus = runLabels[snapshot.status];
  if (snapshot?.cancelRequestedAt && ['created', 'running'].includes(snapshot.status)) processingStatus = '正在停止';
  if (stopUnconfirmed) processingStatus = '停止结果待确认';

  function openRequest(id: number, owner: number, button: HTMLButtonElement, item?: AgentRunSnapshot) {
    requestReturn.current = { button, scroll: button.closest('main')?.scrollTop ?? 0 };
    setParent(item ?? null);
    props.onObserve(id, owner);
  }

  function returnToRequests() {
    setParent(null);
    props.onClearObservation();
    requestAnimationFrame(() => {
      const location = requestReturn.current;
      const main = listHeading.current?.closest('main');
      if (main) main.scrollTop = location?.scroll ?? 0;
      if (location?.button.isConnected) location.button.focus({ preventScroll: true });
      else listHeading.current?.focus({ preventScroll: true });
    });
  }

  function changeTab(next: ActivityTab) {
    if (next === tab) return;
    if (target) { setParent(null); props.onClearObservation(); }
    setTab(next);
    props.onShowActivity();
  }

  function chooseSession(id: number | null) {
    sessionSelectionMade.current = true;
    if (sessionId === id) return;
    generation.current++;
    setRequests([]); setNextRunId(null); setRequestError(null);
    setSessionId(id);
  }

  function chooseBusinessFilter(value: string) {
    if (value === filter) return;
    businessGeneration.current++;
    setBusiness([]); setNextBusinessId(null); setBusinessError(null);
    setFilter(value);
  }

  async function loadSessions() {
    if (olderSessionsLoading) return;
    setOlderSessionsLoading(true); setOlderSessionsError(false);
    try { if (!await props.onLoadOlderSessions()) setOlderSessionsError(true); }
    catch { setOlderSessionsError(true); }
    finally { setOlderSessionsLoading(false); }
  }

  return <section className="page-content activity-page" data-testid="activity-page">
    <header className="activity-heading"><h1 ref={listHeading} tabIndex={-1}>活动记录</h1>
      <div className="activity-actions">
        {tab === 'requests' && !target && currentRequest && <button type="button" className="primary-button" disabled={!props.ready}
          onClick={event => openRequest(currentRequest.runId, sessionId!, event.currentTarget, requests.find(item => item.runId === currentRequest.runId))}>查看正在处理</button>}
        <button type="button" className="secondary-button" disabled={!props.ready || loading || businessLoading} onClick={refreshActivity}>刷新活动记录</button>
      </div>
    </header>
    <div className="activity-tabs" role="tablist" aria-label="活动类型">
      {activityTabs.map((key, index) => <button type="button" role="tab" id={`activity-tab-${key}`} key={key}
        aria-selected={key === tab} aria-controls={`activity-panel-${key}`} tabIndex={key === tab ? 0 : -1}
        onClick={() => changeTab(key)} onKeyDown={event => {
          if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
          const next = event.key === 'Home' ? 'requests' : event.key === 'End' ? 'invoices' : activityTabs[1 - index]!;
          event.preventDefault();
          changeTab(next);
          event.currentTarget.parentElement?.querySelector<HTMLButtonElement>(`#activity-tab-${next}`)?.focus();
        }}>{key === 'requests' ? '会话活动' : '发票操作'}</button>)}
    </div>
    {!props.ready && <p className="activity-note" role="status">暂时无法连接工作台。</p>}
    <div role="tabpanel" id="activity-panel-requests" aria-labelledby="activity-tab-requests" hidden={tab !== 'requests'}>
      <section aria-label="请求列表" hidden={target !== null} aria-busy={loading}>
        <div className="activity-controls">
          <label>会话<select aria-label="选择会话" value={sessionId ?? ''} disabled={!props.ready}
            onChange={e => chooseSession(e.target.value ? Number(e.target.value) : null)}>
            <option value="">选择会话</option>
            {sessionId !== null && !props.sessions.some(session => session.sessionId === sessionId) && <option value={sessionId}>当前会话</option>}
            {props.sessions.map(session => <option key={session.sessionId} value={session.sessionId}>
              {sessionTitle(session)}{session.status === 'archived' && ' · 已归档'}{session.historyState === 'legacy-read-only' && ' · 只读'}
              {session.historyState === 'invalid' && ' · 历史不可用'} · {dateTime(session.updatedAt)}
            </option>)}
          </select></label>
          {props.hasOlderSessions && <button type="button" className="secondary-button" disabled={!props.ready || olderSessionsLoading}
            onClick={() => void loadSessions()}>加载更早的会话</button>}
        </div>
        {olderSessionsError && <p className="activity-note" role="alert">无法读取更早的会话。 <button type="button" className="text-button" onClick={() => void loadSessions()}>重试</button></p>}
        {loading && <p className="activity-note" role="status">正在读取处理请求…</p>}
        {requestError && <p className="activity-note" role="alert">{requestError} <button type="button" className="text-button" onClick={() => void reloadRequests(true)}>重试</button></p>}
        {!loading && !requestError && <>{sessionId === null && <p className="activity-note">选择会话以查看请求。</p>}
          {sessionId !== null && requests.length === 0 && <p className="activity-note">此会话还没有处理请求。</p>}</>}
        {requests.length > 0 && <ul className="activity-request-rows">{requests.map(run =>
          <li key={run.runId}><button type="button" data-testid={`activity-request-${run.runId}`} disabled={!props.ready}
            onClick={event => openRequest(run.runId, run.sessionId, event.currentTarget, run)}>
            <strong>{requestTitle(run.input.text)}</strong><span>{runLabels[run.status]}</span><time dateTime={run.createdAt}>{dateTime(run.createdAt)}</time>
          </button></li>)}</ul>}
        {nextRunId !== null && <button type="button" className="secondary-button" disabled={!props.ready || loading}
          onClick={() => void loadMoreRequests()}>加载更早的请求</button>}
      </section>
      {target && <section data-testid="processing-details" aria-label="请求详情">
        <button type="button" className="text-button activity-back" onClick={returnToRequests}>返回请求列表</button>
        <header className="activity-detail-heading">
          <div><h2 ref={detailHeading} tabIndex={-1}>{request ? requestTitle(request.input.text) : '处理记录'}</h2>
            {viewedSession && <p className="activity-note">{sessionTitle(viewedSession)}</p>}
            <p className="activity-note">原运行 {target.runId}{target.sessionId !== null && <> · S{target.sessionId}</>} · 仅显示当前可查的记录</p></div>
          <span className="activity-badge" role="status">{processingStatus}</span>
        </header>
        {props.runtime?.blocked && <p className="activity-note" role="status">暂时无法发起新请求，已保存的处理记录仍可查看。</p>}
        {props.snapshotError && <p className="notice bad" role="alert">无法确认最新处理状态，已保留此前加载的记录。请刷新后重试。</p>}
        {snapshot?.error && <p className="activity-note" role="status">处理未成功，请核对已保存的结果。</p>}
        <section aria-label="时间线">
          <div className="activity-detail-heading"><h3>时间线</h3>
            {view?.context?.coverage === 'partial' && <span className="activity-badge">部分记录</span>}</div>
          {view && !view.error && <PersonalModelDiagnostics key={props.hostEpoch+':'+view.runId} runId={view.runId} />}
          {view?.needsRefresh && <p className="activity-note" role="status">正在更新活动记录…</p>}
          {view?.error && <div className="notice bad" role="alert">
            {view.gap ? '部分活动记录缺失，已保留可以核对的记录。' : '无法读取完整活动记录。'}
            <div className="activity-actions"><button type="button" className="secondary-button" onClick={props.onRetryPrefix}>重新检查记录</button>
              {view.gap && <button type="button" className="secondary-button" onClick={() => props.onSegment(view.gap!.continueAfterSequence)}>查看其后的可用记录</button>}
            </div>
          </div>}
          {events.length === 0 ? <p className="activity-note" role="status">{!view || view.needsRefresh ? '正在读取活动…' : '暂无可显示的处理记录。'}</p>
            : <ol className="activity-timeline">{events.map(({ event, label }) => <li key={event.eventId}><div>
              <strong>{label}</strong>
              {event.toolCallId !== null && 'toolName' in event.payload &&
                <span className="activity-call-time">调用 {event.toolCallId} · {event.payload.toolName} · {
                  (times?.get(event.toolCallId) ?? null) === null ? '耗时不可用' : times?.get(event.toolCallId)+' 毫秒'}</span>}
              <time dateTime={event.occurredAt}>{dateTime(event.occurredAt)}</time>
              {'committedCandidateId' in event.payload && event.payload.committedCandidateId !== null && snapshot?.jobId
                && <button type="button" className="text-button" onClick={() => props.onOpenProcessing(snapshot.jobId!)}>查看已保存结果</button>}
            </div></li>)}</ol>}
          {view && view.displayAfterSequence !== null && <button type="button" className="text-button" onClick={props.onRetryPrefix}>返回核对更早记录</button>}
        </section>
      </section>}
    </div>
    <section role="tabpanel" id="activity-panel-invoices" aria-labelledby="activity-tab-invoices" hidden={tab !== 'invoices'}>
      <div className="activity-controls"><label>发票或处理记录
        <select aria-label="发票或处理记录" value={filter} disabled={!props.ready} onChange={e => chooseBusinessFilter(e.target.value)}>
          <option value="">选择记录</option>
          <optgroup label="发票">{props.documents.map(document => <option key={document.documentRef.id} value={`invoice:${document.documentRef.id}`}>
            {document.displayName}{document.isHidden && ' · 只读'}</option>)}</optgroup>
          <optgroup label="处理记录">{props.jobs.map(job => <option key={job.jobId} value={`processing:${job.jobId}`}>
            {props.documents.find(document => document.documentRef.id === job.documentRef.id)?.displayName ?? '发票处理'} · {dateTime(job.createdAt)} · {job.goal}
          </option>)}</optgroup>
        </select>
      </label></div>
      {businessError && <p className="activity-note" role="alert">{businessError} <button type="button" className="text-button" onClick={() => void reloadBusiness(true)}>重试</button></p>}
      {businessLoading && <p className="activity-note" role="status">正在读取发票操作…</p>}
      {business.length === 0 && !businessLoading && !businessError && <p className="activity-note">{filter ? '暂无已保存的操作。' : '选择发票或处理记录以查看操作。'}</p>}
      {business.length > 0 && <ol className="activity-timeline">{business.map(action => <li key={action.id}><div>
        <strong>{businessLabels[action.type]}</strong><time dateTime={action.occurredAt}>{dateTime(action.occurredAt)}</time>
        {action.result === 'failed' && <span>操作未成功</span>}
        <div className="activity-actions">
          {action.documentId && <button type="button" className="text-button" onClick={() => props.onOpenInvoice(action.documentId!)}>查看发票</button>}
          {action.jobId && <button type="button" className="text-button" onClick={() => props.onOpenProcessing(action.jobId!)}>查看处理结果</button>}
        </div></div></li>)}</ol>}
      {nextBusinessId !== null && <button type="button" className="secondary-button" disabled={!props.ready || businessLoading} onClick={() => void loadMoreBusiness()}>加载更早的操作</button>}
    </section>
    {props.sidebar && createPortal(<section className="activity-followup" aria-label="本次活动">
      <h2>本次活动</h2>
      {tab === 'invoices' && <p>选择发票或处理记录，回看已保存的操作。</p>}
      {tab === 'requests' && !target && <p>打开一条请求，查看结果、资料和分工。</p>}
      {tab === 'requests' && target && <>
        <span className="activity-badge">{processingStatus}</span>
        <div className="activity-links">
          {(viewedSession || request) && target.sessionId !== null && <button type="button" className="secondary-button" onClick={() => props.onOpenSession(target.sessionId!)}>查看所属会话</button>}
          {snapshot?.jobId && <button type="button" className="text-button" onClick={() => props.onOpenProcessing(snapshot.jobId!)}>查看处理结果</button>}
          {basis?.context && <button type="button" className="text-button" onClick={() => props.onOpenContextBasis({ sessionId: basis.sessionId, runId: basis.runId, context: basis.context! })}>查看所用资料</button>}
          {!basis && materialsOwner === target && target.sessionId !== null && <button type="button" className="text-button"
            onClick={() => props.onOpenContextBasis({ sessionId: target.sessionId!, runId: target.runId })}>查看所用资料</button>}
          {!basis && materialsOwner !== target && props.nextToolId !== null && <button type="button" className="text-button" disabled={!props.ready || props.toolsLoading}
            onClick={props.onLoadMoreTools}>查找更早的资料</button>}
        </div>
        {props.toolsError && <p className="activity-note">暂时无法核对此请求的资料。</p>}
        {parentRequest && <Subagents key={`${props.hostEpoch}:${parentRequest.sessionId}:${parentRequest.runId}`} parentRunId={parentRequest.runId}
          parentSessionId={parentRequest.sessionId} hostEpoch={props.hostEpoch} ready={props.ready}
          presentation="activity" refreshToken={`${target.runId}:${view?.events.size}:${snapshot?.status}`}
          onObserve={(runId, owner) => { setParent(parentRequest); props.onObserve(runId, owner); }} />}
      </>}
    </section>, props.sidebar)}
  </section>;
}
