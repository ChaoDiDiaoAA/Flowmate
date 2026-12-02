import { invoiceFieldLabels } from './workspace-state.ts';
import { useEffect, useRef, useState } from 'react';
import type { CandidateJobDetail, ContextReference, ContextSnapshotDetail, ContextSnapshotsPage,
  ContextRequestsPage, SessionRunsPage } from '@flowmate/contracts';
import { useRead, type ContextIdentity } from './context-state.ts';
import { RunResources } from './prompt.tsx';
import { SessionHistory } from './session-history.tsx';
import { SessionCompaction } from './session-compaction.tsx';
import type { ForkSessionRequest, ForkSessionResult } from '@flowmate/contracts';

export type ContextBasis = Readonly<{ sessionId: number; runId: number; context: ContextReference }>;
type Props = { sessionId: number; hostEpoch: number; hostReady: boolean; navigationToken: number; inline?: boolean; messageLabels?: ReadonlyMap<string, string>;
  onReturnFromSource?: () => void;
  modelId: string | null; models: readonly { id: string; name: string }[]; onModelChange(id: string): void;
  initialForkRequest: ForkSessionRequest | null; onForkRequest(request: ForkSessionRequest | null): void;
  historySelectionToken: number; captureHistorySelection(): () => boolean;
  initialRunId?: number | null;
  initialSnapshotId?: number | null;
  onHistoryBranch(sessionId: number): void;
  onHistoryFork(result: ForkSessionResult, current: () => boolean): Promise<boolean>;
  onOpenOwner(sessionId: number, runId: number | null, context?: ContextReference, snapshotId?: number): void;
  basis: ContextBasis | null; refreshToken: number; sourceError: string | null; onRunChange(runId: number | null): void; onClose(): void;
  onOpenCandidateBasis(candidate: CandidateJobDetail['candidate']): void };

const invoiceFieldName = (path: string) => invoiceFieldLabels[path.split('.').at(-1) ?? ''] ?? '发票字段';
const processingNames: Record<string, string> = { created: '待开始', running: '处理中', completed: '已完成', failed: '失败', cancelled: '已取消' };
const shownAt = (time: string) => new Date(time).toLocaleString('zh-CN');

function ReadIssue({ error, pending }: { error: string | null; pending: boolean }) {
  return <>{error && <p className="notice bad" role="alert">无法读取已保存的资料，请刷新后重试。</p>}{pending && <p role="status">正在加载资料…</p>}</>;
}
export function ContextRequestFacts({ request, onSnapshot, onRequestBasis }: { request: ContextRequestsPage['items'][number];
  onSnapshot(runId: number, snapshotId: number): void; onRequestBasis(runId: number, context: ContextReference): void }) {
  const { binding, boundAt } = request;
  return <article className="context-request" data-testid="context-request" data-request-sequence={binding.requestSequence}>
    <h4>{shownAt(boundAt)} 使用的资料</h4>
    <div className="context-bindings"><button className="text-button" onClick={() => onRequestBasis(binding.runId,
      { snapshotId: binding.snapshotId, requestSequence: binding.requestSequence })}>查看本次使用的资料</button>
      {binding.includedBindings.map((input, index) => input.snapshotId === null || input.originRunId === null
        ? <p key={`input-${index}`}>早期消息的来源记录不可用。</p>
        : <button key={`input-${index}`} className="text-button" onClick={() => onSnapshot(input.originRunId!, input.snapshotId!)}>查看相关消息的资料 {index + 1}</button>)}
      {binding.includedToolResults.map((tool, index) => tool.context === null || tool.originRunId === null ? null
        : <button key={`result-${index}`} className="text-button" onClick={() => onRequestBasis(tool.originRunId!, tool.context!)}>查看相关结果的来源 {index + 1}</button>)}
    </div>
  </article>;
}

export function ContextCollectionNotice({ page }: { page: ContextRequestsPage }) {
  return <>{page.collection === 'not-collected' && <p>早期处理没有保留资料记录。</p>}
    {page.collection === 'collected' && page.items.length === 0 && <p>暂无资料记录。</p>}</>;
}

export function ContextSnapshotFacts({ detail, pendingCandidate, canQueryCandidate, onInspectCandidate, businessOnly = false }: {
  detail: ContextSnapshotDetail; pendingCandidate: boolean; canQueryCandidate: boolean; onInspectCandidate(): void; businessOnly?: boolean;
}) {
  const { snapshot: saved, input } = detail, projection = saved.json.modelProjection;
  return <section data-testid="context-snapshot-detail" className="context-snapshot-detail"><h4>{shownAt(saved.createdAt)} 使用的资料</h4>
    {!businessOnly && <p>{saved.json.text}</p>}
    {projection.taskGoal && <p>任务目标：{projection.taskGoal}</p>}
    {saved.json.layers?.researchPreferences?.text && <p>研究偏好：{saved.json.layers.researchPreferences.text}</p>}
    {input.error && <p role="alert">本次处理遇到问题，已保留当时使用的资料。</p>}
    {projection.candidate && <div><h4>当时使用的发票结果</h4>
      {projection.candidate.values.map(value => <p key={value.fieldPath}>{invoiceFieldName(value.fieldPath)}：{value.value.normalized ?? value.value.raw ?? '—'}</p>)}
      <button className="text-button" disabled={pendingCandidate || !canQueryCandidate} onClick={onInspectCandidate}>查看原发票结果</button></div>}
    {projection.fragments.map(fragment => <article key={`${fragment.artifactId}:${fragment.page}:${fragment.blockId}`} className="context-fragment"><h4>第 {fragment.page} 页</h4>
      {fragment.truncated && <p>以下为当时使用的摘录。</p>}
      {fragment.windows.map(window => <pre key={`${window.start}:${window.end}`}>{window.text}</pre>)}
      {fragment.sources.map((source, index) => source.quote && <blockquote key={index}>第 {source.page} 页：{source.quote}</blockquote>)}</article>)}
    {projection.issues.length > 0 && (businessOnly ? <p>此请求的部分资料需要核对。</p>
      : <><h4>问题与冲突</h4><ul>{projection.issues.map((issue, index) => <li key={index}>{issue.message}</li>)}</ul></>)}
    {projection.gaps.length > 0 && <p>部分材料未用于此请求。</p>}
  </section>;
}

export function SessionDetails(props: Props) {
  const [tab, setTab] = useState<'materials' | 'branches'>(props.inline && props.initialRunId === undefined && props.initialForkRequest ? 'branches' : 'materials');
  const inlineTabs = useRef<HTMLDivElement>(null);
  const [runId, setRunId] = useState<number | null>(props.basis?.runId ?? props.initialRunId ?? null);
  const [snapshotId, setSnapshotId] = useState<number | null>(props.basis?.context.snapshotId ?? props.initialSnapshotId ?? null);
  const [requestBasis, setRequestBasis] = useState<Pick<ContextBasis, 'runId' | 'context'> | null>(props.basis);
  const token = useRef(0), identityKey = `${props.hostEpoch}:${props.sessionId}:${props.navigationToken}:${runId}`;
  const priorIdentity = useRef('');
  if (priorIdentity.current !== identityKey) { priorIdentity.current = identityKey; token.current++; }
  const identity: ContextIdentity = { hostEpoch: props.hostEpoch, sessionId: props.sessionId, runId, selectionToken: token.current };
  const runs = useRead<SessionRunsPage>({ ...identity, runId: null, selectionToken: props.navigationToken });
  const snapshots = useRead<ContextSnapshotsPage>(identity), detail = useRead<ContextSnapshotDetail>(identity, String(snapshotId));
  const requests = useRead<ContextRequestsPage>(identity), candidate = useRead<CandidateJobDetail>(identity, String(snapshotId));
  const refreshBusy = useRef<string | null>(null), refreshPending = useRef(false), lastRefresh = useRef(0);
  const refreshIdentity = `${identityKey}:${snapshotId}`;
  const closeButton = useRef<HTMLButtonElement | null>(null), latest = useRef(refreshIdentity);
  const dialog = useRef<HTMLElement | null>(null);
  const ownerRequest = useRef(0), ownerAlive = useRef(true);
  const [ownerError, setOwnerError] = useState<string | null>(null);
  useEffect(() => { ownerAlive.current = true; return () => { ownerAlive.current = false; ownerRequest.current++; }; }, []);
  latest.current = refreshIdentity;
  useEffect(() => { if (props.inline) return; const previous = document.activeElement; closeButton.current?.focus();
    return () => { if (previous instanceof HTMLElement && previous.isConnected) previous.focus(); }; }, []);
  useEffect(() => {
    if (props.inline) return;
    const keydown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { event.stopPropagation(); props.onClose(); }
      if (event.key === 'Tab' && !dialog.current?.contains(document.activeElement)) { event.preventDefault(); closeButton.current?.focus(); }
    };
    document.addEventListener('keydown', keydown);
    return () => document.removeEventListener('keydown', keydown);
  }, [props.onClose]);
  function selectRun(id: number) { setRunId(id); setSnapshotId(null); setRequestBasis(null); props.onRunChange(id); }
  function selectSnapshot(originRunId: number, id: number) {
    setRunId(originRunId); setSnapshotId(id); setRequestBasis(null); props.onRunChange(originRunId);
  }
  function selectRequestBasis(originRunId: number, context: ContextReference) {
    setRunId(originRunId); setSnapshotId(context.snapshotId); setRequestBasis({ runId: originRunId, context }); props.onRunChange(originRunId);
  }
  async function openOwner(sessionId: number | null, originRunId: number | null, context?: ContextReference, snapshotId?: number) {
    const captured = latest.current, request = ++ownerRequest.current;
    const current = () => ownerAlive.current && latest.current === captured && ownerRequest.current === request;
    setOwnerError(null);
    try {
      if (originRunId === null) { if (sessionId !== null) props.onOpenOwner(sessionId, null); return; }
      const result = await window.flowmate.queryRun(originRunId);
      if (!current()) return;
      if (!result.ok || result.data.kind !== 'agent' || result.data.runId !== originRunId || !Number.isSafeInteger(result.data.sessionId)
        || typeof result.data.sessionId !== 'number' || result.data.sessionId < 1 || sessionId !== null && result.data.sessionId !== sessionId) throw new Error('Unverified owner');
      props.onOpenOwner(result.data.sessionId, originRunId, context, snapshotId);
    } catch { if (current()) setOwnerError('The original context owner could not be verified.'); }
  }
  async function loadRuns(beforeRunId?: number) {
    const page = await runs.read(`runs:${beforeRunId ?? 'first'}:20`, () => window.flowmate.listSessionRuns({ sessionId: props.sessionId, limit: 20,
      ...(beforeRunId === undefined ? {} : { beforeRunId }) }), value => value.items.every(item => item.sessionId === props.sessionId && (beforeRunId === undefined || item.runId < beforeRunId)),
      beforeRunId === undefined ? undefined : (previous, next) => ({ ...next, items: [...(previous?.items ?? []), ...next.items] }));
    if (page && runId === null && page.items[0]) selectRun(page.items[0].runId);
  }
  async function loadSnapshots(beforeId?: number) {
    if (runId === null) return;
    const page = await snapshots.read(`snapshots:${runId}:${beforeId ?? 'first'}:20`, () => window.flowmate.listContextSnapshots({ sessionId: props.sessionId, runId,
      limit: 20, ...(beforeId === undefined ? {} : { beforeId }) }), value => value.sessionId === props.sessionId && value.runId === runId
        && value.items.every(item => item.runId === runId && item.sessionId === props.sessionId && (beforeId === undefined || item.id < beforeId)),
      beforeId === undefined ? undefined : (previous, next) => ({ ...next, items: [...(previous?.items ?? []), ...next.items] }));
    if (page && page.items[0]) {
      const initialId = page.items[0].id;
      setSnapshotId(current => current ?? initialId);
    }
  }
  async function loadRequests(beforeRequestSequence?: number) {
    if (runId === null) return;
    return requests.read(`requests:${runId}:${beforeRequestSequence ?? 'first'}:20`, () => window.flowmate.listContextRequests({ sessionId: props.sessionId, runId,
      limit: 20, ...(beforeRequestSequence === undefined ? {} : { beforeRequestSequence }) }), value => value.sessionId === props.sessionId && value.runId === runId
        && value.items.every(item => item.binding.sessionId === props.sessionId && item.binding.runId === runId
          && (beforeRequestSequence === undefined || item.binding.requestSequence < beforeRequestSequence)),
      beforeRequestSequence === undefined ? undefined : (previous, next) => ({ ...next, items: [...(previous?.items ?? []), ...next.items] }));
  }
  async function loadDetail() {
    if (runId === null || snapshotId === null) return;
    await detail.read(`detail:${runId}:${snapshotId}`, () => window.flowmate.queryContextSnapshot({ sessionId: props.sessionId, runId, snapshotId }),
      value => value.snapshot.id === snapshotId && value.snapshot.sessionId === props.sessionId && value.snapshot.runId === runId
        && value.input.sessionId === props.sessionId && value.input.runId === runId);
  }
  async function refresh() {
    if (!props.hostReady || runId === null) return;
    const captured = refreshIdentity;
    if (refreshBusy.current === captured) { refreshPending.current = true; return; }
    refreshBusy.current = captured; refreshPending.current = false;
    try { await Promise.all([loadSnapshots(), loadRequests(), loadDetail()]); }
    finally { if (latest.current === captured && refreshBusy.current === captured) {
      refreshBusy.current = null; const again = refreshPending.current; refreshPending.current = false; if (again) void refresh();
    } }
  }
  useEffect(() => { if (props.hostReady) void loadRuns(); }, [props.hostEpoch, props.sessionId, props.navigationToken, props.hostReady]);
  useEffect(() => { if (props.hostReady && runId !== null) { void loadSnapshots(); void loadRequests(); } }, [identityKey, props.hostReady]);
  useEffect(() => { if (props.hostReady) void loadDetail(); }, [identityKey, snapshotId, props.hostReady]);
  useEffect(() => { if (props.refreshToken !== lastRefresh.current) { lastRefresh.current = props.refreshToken; void refresh(); } }, [props.refreshToken]);
  useEffect(() => {
    const wanted = requestBasis?.runId === runId ? requestBasis.context.requestSequence : null;
    const page = requests.state.data;
    if (wanted && page && !requests.state.pending && !requests.state.error && !page.items.some(item => item.binding.requestSequence === wanted)
      && page.nextBeforeRequestSequence !== null) void loadRequests(page.nextBeforeRequestSequence);
    else if (wanted && page?.items.some(item => item.binding.requestSequence === wanted))
      document.getElementById(`context-request-${props.navigationToken}-${wanted}`)?.scrollIntoView({ block: 'nearest' });
  }, [requests.state.data, requests.state.pending, requestBasis, runId, props.navigationToken]);
  const saved = detail.state.data?.snapshot, projection = saved?.json.modelProjection;
  async function inspectCandidate() {
    if (!saved?.jobId || !projection?.candidate) return;
    await candidate.read(`candidate:${saved.jobId}:${projection.candidate.id}:${projection.candidate.sequence}`,
      () => window.flowmate.queryJobCandidate({ jobId: saved.jobId!, candidateId: projection.candidate!.id }), value => value.candidate.jobId === saved.jobId
        && value.candidate.candidateId === projection.candidate!.id && value.candidate.sequence === projection.candidate!.sequence);
  }
  const history = <SessionHistory sessionId={props.sessionId} hostEpoch={props.hostEpoch} navigationToken={props.navigationToken} hostReady={props.hostReady} compact={props.inline} messageLabels={props.messageLabels}
      initialForkRequest={props.initialForkRequest} onForkRequest={props.onForkRequest} captureSelection={props.captureHistorySelection} selectionToken={props.historySelectionToken}
      onBranch={props.onHistoryBranch} onFork={props.onHistoryFork} onOwner={(sessionId, runId) => void openOwner(sessionId, runId)} />;
  const materials = <>
    <h3>当时使用的资料</h3>
    {props.sourceError && <p className="notice bad" role="alert">原资料不可用，请核对原记录。</p>}
    {!props.hostReady && <p className="notice bad" role="alert">工作台暂不可用，请重新连接后查看已保存资料。</p>}
    <ReadIssue error={runs.state.error} pending={runs.state.pending} />
    {(!props.inline || runId !== null || !!runs.state.data?.items.length) && <div className="context-controls"><label>{props.inline ? '对话请求' : '处理记录'}<select aria-label={props.inline ? '对话请求' : '处理记录'} value={runId ?? ''} onChange={event => selectRun(Number(event.target.value))}>
      {runId === null && <option value="" disabled>{props.inline ? '选择对话请求' : '选择处理记录'}</option>}{runId !== null && !runs.state.data?.items.some(item => item.runId === runId)
        && <option value={runId}>当前记录</option>}{runs.state.data?.items.map(run => <option key={run.runId} value={run.runId}>
          {props.inline && typeof run.input.text === 'string' && run.input.text.trim() ? `${run.input.text.trim().slice(0, 38)} · ` : ''}
          {shownAt(run.createdAt)} · {processingNames[run.status] ?? '待确认'}</option>)}</select></label>
      <button className="secondary-button" disabled={!props.hostReady || runId === null} onClick={() => void refresh()}>刷新</button>
      {runs.state.data?.nextBeforeRunId != null && <button className="text-button" disabled={runs.state.pending} onClick={() => void loadRuns(runs.state.data!.nextBeforeRunId!)}>更早的处理记录</button>}</div>}
    {props.inline && runs.state.error && <button type="button" className="text-button" disabled={!props.hostReady || runs.state.pending} onClick={() => void loadRuns()}>重试读取对话请求</button>}
    {runs.state.data?.items.length === 0 && <p>这条会话还没有资料记录。</p>}
    <ReadIssue error={snapshots.state.error} pending={snapshots.state.pending} />
    <div className="context-snapshots">{snapshots.state.data?.items.map(snapshot => <button key={snapshot.id} className="secondary-button" data-testid={`context-snapshot-option-${snapshot.id}`} aria-pressed={snapshotId === snapshot.id}
      onClick={() => selectSnapshot(snapshot.runId, snapshot.id)}>查看 {shownAt(snapshot.createdAt)} 的资料</button>)}</div>
    {snapshots.state.data?.items.length === 0 && <p>此处理暂无资料记录。</p>}
    {snapshots.state.data?.nextBeforeId != null && <button className="text-button" disabled={snapshots.state.pending} onClick={() => void loadSnapshots(snapshots.state.data!.nextBeforeId!)}>更早的资料</button>}
    <ReadIssue error={detail.state.error} pending={detail.state.pending} />
    {detail.state.data && <ContextSnapshotFacts detail={detail.state.data} pendingCandidate={candidate.state.pending} businessOnly={props.inline}
      canQueryCandidate={props.hostReady} onInspectCandidate={() => void inspectCandidate()} />}
    <ReadIssue error={candidate.state.error} pending={candidate.state.pending} />
    {candidate.state.data && <section className="context-candidate"><h4>原发票结果</h4>
      {Object.entries(candidate.state.data.candidate.fields).map(([name, value]) => <p key={name}>{invoiceFieldName(name)}：{value.normalized ?? value.raw ?? '—'}</p>)}
      <button className="text-button" onClick={() => props.onOpenCandidateBasis(candidate.state.data!.candidate)}>查看原资料依据</button></section>}
    {!props.inline && <RunResources identity={identity} ready={props.hostReady} refreshToken={props.refreshToken} />}
    {(!props.inline || !!requests.state.data?.items.length) && <h3>相关资料记录</h3>}
    <ReadIssue error={requests.state.error} pending={requests.state.pending} />
    {requests.state.data && <ContextCollectionNotice page={requests.state.data} />}
    {requests.state.data?.items.map(request => <div id={`context-request-${props.navigationToken}-${request.binding.requestSequence}`} key={request.binding.requestSequence}>
      <ContextRequestFacts request={request} onSnapshot={(originRunId, id) => {
        if (originRunId === runId) selectSnapshot(originRunId, id); else void openOwner(null, originRunId, undefined, id);
      }} onRequestBasis={(originRunId, context) => {
        if (originRunId === runId) selectRequestBasis(originRunId, context); else void openOwner(null, originRunId, context);
      }} /></div>)}
    {requests.state.data?.nextBeforeRequestSequence != null && <button className="text-button" disabled={requests.state.pending} onClick={() => void loadRequests(requests.state.data!.nextBeforeRequestSequence!)}>更早的资料记录</button>}
  </>;
  if (props.inline) return <section className="session-directory-sidebar" aria-label="会话详情">
    <h2>会话详情</h2>
    {props.onReturnFromSource ? <button type="button" className="text-button session-source-back" onClick={props.onReturnFromSource}>返回本会话资料</button>
      : <div className="session-detail-tabs" role="tablist" aria-label="会话详情内容" ref={inlineTabs}>
      {(['materials', 'branches'] as const).map(value => <button type="button" key={value} role="tab"
        id={`session-detail-${value}`} aria-controls="session-detail-pane" aria-selected={tab === value} tabIndex={tab === value ? 0 : -1}
        onClick={() => setTab(value)} onKeyDown={event => {
          if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
          event.preventDefault();
          const next = event.key === 'Home' || event.key !== 'End' && value === 'branches' ? 'materials' : 'branches';
          setTab(next);
          inlineTabs.current?.querySelector<HTMLButtonElement>(`#session-detail-${next}`)?.focus();
        }}>{value === 'materials' ? '资料' : '分支'}</button>)}
    </div>}
    {ownerError && <p role="alert">无法打开原资料所属的会话。</p>}
    {props.onReturnFromSource ? materials : <div role="tabpanel" id="session-detail-pane" aria-labelledby={`session-detail-${tab}`} tabIndex={0}>
      {tab === 'materials' ? materials : history}
    </div>}
  </section>;
  return <div className="context-dialog-backdrop"><section ref={dialog} className="panel session-details" role="dialog" aria-modal="true" aria-label="会话详情"
    onKeyDown={event => {
      if (event.key === 'Escape') { event.stopPropagation(); props.onClose(); }
      if (event.key === 'Tab') {
        const controls = [...event.currentTarget.querySelectorAll<HTMLElement>('button:not([disabled]), input:not([disabled]), select:not([disabled]), a[href], [tabindex="0"]')]
          .filter(element => element.getClientRects().length > 0);
        const first = controls[0], last = controls.at(-1);
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
      }
    }}>
    <div className="panel-head"><div><h2>会话详情</h2></div>
      <button ref={closeButton} className="secondary-button" onClick={props.onClose}>关闭详情</button></div>
    {history}
    <SessionCompaction identity={identity} hostReady={props.hostReady} refreshToken={props.refreshToken}
      models={props.models} modelId={props.modelId} onModelChange={props.onModelChange} />
    {ownerError && <p role="alert">无法打开原资料所属的会话。</p>}
    {materials}
  </section></div>;
}
