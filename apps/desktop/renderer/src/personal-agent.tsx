import { useEffect, useMemo, useRef, useState } from 'react';
import { CLOUD_WORK_TIMEOUT_MS_MAX, CloudChildReportSchema, CloudDesktopConnectionSchema, CloudProgressEventSchema, CloudReviewAcceptReceiptSchema, compareInvoiceWorkTimelineCursor, ok, type CloudDesktopConnection, type DesktopBridge, type DocumentSnapshot, type InvoiceWorkView, type InvoiceWorkItemView,
  type BrowserReadView, type BrowserTarget, type DesktopActionView, type InvoicePeerReviewView, type InvoiceWorkTodoView, type InvoiceWorkTimelinePage, type ModelProfile, type PersonalAgentConfiguration,
  type PersonalAgentSnapshot, type PersonalHistoryPage, type PersonalHistoryEntry, type PersonalHistoryTarget,
  type PersonalTaskView, type PersonalTaskGetResult, type Result } from '@flowmate/contracts';
import { capturePersonalWrite, emptyPersonalDraft, executePersonalWrite, readPersonalDraft, recoverPersonalWrite,
  savePersonalDraft, personalReceiptText, type PersonalDraft, type PersonalReviewTarget, type PersonalWriteCommand,
  type PersonalWriteReceipt } from './personal-state.ts';
import { PersonalConfiguration } from './personal-configuration.tsx';
import { PersonalDesktopActions, PersonalDesktopWindow } from './personal-desktop-actions.tsx';
import { PersonalBrowserReads, PersonalBrowserWindow } from './personal-browser-actions.tsx';
import { createCloudPersonalBridge, prepareCloudPersonalWrite } from './cloud-personal-bridge.ts';
import { CLOUD_CONNECTION_KEY, readCloudConnection, saveCloudConnection } from './cloud-connection-state.ts';
import { CloudInvoiceReview } from './cloud-invoice-review.tsx';
import { CloudQueuePanel } from './cloud-queue.tsx';
import { CloudDeliveryPanel } from './cloud-delivery.tsx';
import { invoiceFieldLabels } from './workspace-state.ts';
import './business-pages.css';
import { PersonalCandidateFeedback, type AssociatedExecution } from './personal-candidate-feedback.tsx';

type Props = { ready: boolean; hostEpoch: number; models: readonly ModelProfile[];
  onModels(): void; onOpenInvoice(target: PersonalReviewTarget): Promise<void> };
type WorkspaceProps = Props & { personal?: Pick<DesktopBridge, 'personalAgent' | 'invoiceWorks' | 'personalTasks'>;
  cloudWorkspaceId?: string; localReady?: boolean; cloudDesktopReady?: boolean };
function need<T>(result: Result<T>): T { if (!result.ok) throw Error(result.error.message); return result.data; }
const requestId = () => crypto.randomUUID();
const labels: Record<string, string> = { open: '进行中', completed: '已完成', cancelled: '已取消', unresolved: '待处理', accepted: '已通过', rejected: '已拒绝', excluded: '已排除', created: '已接收', running: '处理中', failed: '处理失败', queued: '等待处理', user: '用户', agent: '助手', system: '系统', supplement: '补充材料', review: '复核', continue: '继续处理', repair: '修复资料', Invoices: '发票', Tasks: '处理记录', History: '历史', Timeline: '时间线', work_created: '创建事项', work_continued: '继续事项', supplement_received: '收到补充材料', work_cancelled: '取消事项', work_completed: '完成事项', item_disposed: '完成发票处置', todo_created: '新增待办', todo_superseded: '待办已更新', attempt_stop_requested: '已请求停止', attempt_stopped: '已停止处理', candidate_generated: '已生成发票结果', candidate_edited: '已保存发票修改', candidate_accepted: '已通过发票复核', candidate_rejected: '已拒绝发票结果', candidate_exported: '已导出发票结果', run_started: '开始处理', run_completed: '处理完成', run_failed: '处理失败', run_cancelled: '已停止处理', run_stop_confirmed: '已确认停止', child_result_recorded: '已保存分工结果', approval_requested: '等待批准', approval_decided: '已处理审批' };
const title = (value: string | null | undefined) => (value && labels[value]) || '待确认';
const reviewReasons: Readonly<Record<string, string>> = {
  'A saved initial candidate is required.': '请先生成并保存发票结果。',
  'The reviewed invoice is no longer current.': '发票已变化，请查看当前发票。',
  'No review answer was verified. The original outcome could not be confirmed.': '没有可核对的复核结果。',
  'The review was stopped.': '复核已停止。',
  'The invoice or its original material is no longer available for review.': '发票或原始材料已不可用。',
  'The original Session or its material authorization is unavailable.': '原会话或材料授权不可用。',
  'Wait for the initial Work attempt to close.': '请等待首次处理结束后再复核。',
  'A candidate field refers to material outside the original invoice.': '有字段参考了原发票以外的材料。',
  'The candidate has no verified initial review source.': '该结果缺少可核对的原始依据。',
  'The invoice preview exceeds the review limit.': '将分享的发票内容超过复核上限。',
};
const actionReasons: Readonly<Record<string, string>> = {
  'There is no unstopped original attempt.': '没有需要停止的处理。',
  'The original stop request is awaiting confirmation.': '原停止请求待确认。',
  'Original execution stop must be confirmed.': '请先确认之前的处理已停止。',
};

function todoDescription(todo: InvoiceWorkTodoView) {
  const field = todo.fieldPath ? invoiceFieldLabels[todo.fieldPath.split(/[./]/).at(-1)!] ?? '所选字段' : '发票复核';
  if (todo.basis.origin !== 'rule') return { field, problem: todo.problem, needed: todo.needed, satisfiedBy: todo.satisfiedBy };
  if (todo.needed.startsWith('Provide the missing value')) return {
    field, problem: `${field}缺失。`, needed: `请补充${field}或提供清晰的原始材料。`, satisfiedBy: '核对新结果，或明确处置这张发票。',
  };
  if (todo.needed.startsWith('Review the competing original sources')) return {
    field, problem: `${field}的依据不一致。`, needed: `请核对原始资料并确认${field}。`, satisfiedBy: '核对补充说明和新结果，或明确处置这张发票。',
  };
  const amounts = /: saved (.+); .+ expects (.+)\.$/.exec(todo.needed);
  if (amounts) return {
    field, problem: `${field}未通过核算。`, needed: `请核对原件。保存值：${amounts[1]}，核算值：${amounts[2]}。`, satisfiedBy: '核对新结果，或明确处置这张发票。',
  };
  if (todo.problem === 'An original invoice candidate awaits human review.') return {
    field, problem: '发票结果待复核。', needed: '请将已保存结果与发票原件核对。', satisfiedBy: '确认处置或补充说明。',
  };
  return { field, problem: todo.problem, needed: todo.needed, satisfiedBy: todo.satisfiedBy };
}
const dateTime = (value: string) => new Date(value).toLocaleString('zh-CN');

function approvedFields(shared: string) {
  try {
    const parsed = JSON.parse(shared) as { fields?: { field: string; raw: string | null; normalized: string | null; evidence?: { page: number; quote?: string | null } | null }[] };
    return Array.isArray(parsed?.fields) ? parsed.fields : null;
  } catch { return null; }
}

function historyText(raw: string): string | null {
  try {
    const entry = JSON.parse(raw) as { model?: { role?: string; content?: string | { type?: string; text?: string }[] }[] };
    return (entry.model ?? []).filter(message => message.role === 'user' || message.role === 'assistant')
      .flatMap(message => typeof message.content === 'string' ? [message.content] : Array.isArray(message.content)
        ? message.content.filter(part => part.type === 'text' && typeof part.text === 'string').map(part => part.text!) : [])
      .join('\n') || null;
  } catch { return null; }
}
const supplementKey = (workId: number, itemId: number, todoId: number) => `${workId}:${itemId}:${todoId}`;

export function PersonalAgentPage(props: Props & { mode: 'local' | 'cloud'; onModeChange(mode: 'local' | 'cloud'): void }) {
  const { mode, onModeChange } = props;
  return <><header className="page-content personal-workspace-heading"><div className="page-heading"><h1>发票事项</h1><div className="button-row" role="group" aria-label="事项位置">
    <button type="button" aria-pressed={mode === 'local'} onClick={() => onModeChange('local')}>本地工作区</button>
    <button type="button" aria-pressed={mode === 'cloud'} onClick={() => onModeChange('cloud')}>云端工作区</button>
  </div></div></header>{mode === 'local' ? <PersonalAgentWorkspace {...props} /> : <CloudPersonalWorkspace {...props} />}</>;
}

function newCloudProfile(): CloudDesktopConnection {
  return { workspaceId: crypto.randomUUID(), target: { host: '', port: 22, username: 'flowmate-bridge', privateKeyPath: '', knownHostsPath: '' } };
}

function CloudPersonalWorkspace(props: Props) {
  const [saved] = useState(() => readCloudConnection(localStorage));
  const [profile, setProfile] = useState<CloudDesktopConnection>(saved.ok && saved.data ? saved.data : newCloudProfile());
  const [unreadable, setUnreadable] = useState(!saved.ok);
  const [profileError, setProfileError] = useState<string | null>(saved.ok ? null : saved.error.message);
  const [connected, setConnected] = useState<string | null>(null), [busy, setBusy] = useState(false);
  const [reviewTarget, setReviewTarget] = useState<PersonalReviewTarget | null>(null);
  const [desktopStatus, setDesktopStatus] = useState('正在连接本机桌面操作…');
  const [browserStatus, setBrowserStatus] = useState('正在连接本机浏览器…');
  const [cloudDesktopReady, setCloudDesktopReady] = useState(false);
  const connecting = useRef(false), autoConnectStarted = useRef(false);
  const personal = useMemo(() => connected ? createCloudPersonalBridge(window.flowmate.cloudDesktop, connected) : null, [connected]);
  useEffect(() => { let live = true; void window.flowmate.cloudDesktop.state().then(result => {
    if (!live) return;
    if (result.ok) {
      setConnected(result.data.workspaceId); setCloudDesktopReady(result.data.desktopReady === true);
      if (result.data.workspaceId === null && saved.ok && saved.data && !autoConnectStarted.current) {
        autoConnectStarted.current = true; void connect();
      }
    } else setProfileError(result.error.message);
  }); return () => { live = false; }; }, []);
  useEffect(() => { let live = true; void window.flowmate.startDesktopUse().then(result => {
    if (live) setDesktopStatus(result.ok ? '桌面操作已就绪。' : result.error.message);
  }).catch(() => { if (live) setDesktopStatus('本机桌面操作暂不可用。'); }); return () => { live = false; }; }, []);
  useEffect(() => { let live = true; void window.flowmate.startBrowserUse().then(result => {
    if (live) setBrowserStatus(result.ok ? '浏览器读取已就绪。' : result.error.message);
  }).catch(() => { if (live) setBrowserStatus('本机浏览器读取暂不可用。'); }); return () => { live = false; }; }, []);
  async function connect() {
    if (busy || connecting.current || unreadable) return;
    const parsed = CloudDesktopConnectionSchema.safeParse(profile);
    if (!parsed.success) { setProfileError('请输入有效的工作区编号、非 root SSH 账户、主机、端口和密钥路径。'); return; }
    if (!saveCloudConnection(localStorage, parsed.data)) { setProfileError('无法保存云端连接设置。'); return; }
    connecting.current = true; setBusy(true);
    try { const result = await window.flowmate.cloudDesktop.connect(parsed.data);
      if (result.ok) {
        setConnected(result.data.workspaceId); setProfileError(null);
        const state = await window.flowmate.cloudDesktop.state(); setCloudDesktopReady(state.ok && state.data.desktopReady === true);
      }
      else setProfileError(result.error.message);
    } finally { connecting.current = false; setBusy(false); }
  }
  async function disconnect() {
    if (!connected || busy) return; setBusy(true);
    try { const result = await window.flowmate.cloudDesktop.disconnect({ workspaceId: connected });
      if (result.ok) { setConnected(null); setReviewTarget(null); setProfileError(null); setCloudDesktopReady(false); } else setProfileError(result.error.message);
    } finally { setBusy(false); }
  }
  const update = (value: Partial<CloudDesktopConnection['target']>) => { setProfile(previous => ({ ...previous, target: { ...previous.target, ...value } }));
    if (!unreadable) setProfileError(null); };
  return <><section className="page-content" aria-label="云端连接"><div className="panel"><h2>云端连接</h2>
    <p role="status">{desktopStatus}</p>
    <p role="status">{browserStatus}</p>
    {connected && !cloudDesktopReady && <p role="status">云端桌面操作暂不可用，请先更新云端服务。</p>}
    <p>请使用专用的非 root SSH 账户，并选用已验证服务器密钥的 known_hosts 文件。这里不会保存密码。</p>
    {profileError && <p role="alert" className="notice bad">{profileError}</p>}
    {unreadable && <button type="button" onClick={() => { try { localStorage.removeItem(CLOUD_CONNECTION_KEY);
      setProfile(newCloudProfile()); setUnreadable(false); setProfileError(null); } catch { setProfileError('无法清除不可读取的连接设置。'); } }}>清除无法读取的连接设置</button>}
    <fieldset disabled={busy || connected !== null || unreadable}>
      <label className="field"><span>云端工作区编号</span><input value={profile.workspaceId} onChange={event => { setProfile({ ...profile, workspaceId: event.target.value }); if (!unreadable) setProfileError(null); }} /></label>
      <label className="field"><span>SSH 主机</span><input value={profile.target.host} onChange={event => update({ host: event.target.value })} /></label>
      <label className="field"><span>SSH 端口</span><input type="number" min={1} max={65535} value={profile.target.port} onChange={event => update({ port: Number(event.target.value) })} /></label>
      <label className="field"><span>SSH 用户</span><input value={profile.target.username} onChange={event => update({ username: event.target.value })} /></label>
      <label className="field"><span>SSH 私钥路径</span><input value={profile.target.privateKeyPath} onChange={event => update({ privateKeyPath: event.target.value })} /></label>
      <label className="field"><span>已验证的 known_hosts 路径</span><input value={profile.target.knownHostsPath} onChange={event => update({ knownHostsPath: event.target.value })} /></label>
    </fieldset>
    {connected ? <><p role="status">云端工作区已连接</p><button type="button" disabled={busy} onClick={() => void disconnect()}>断开云端连接</button>
      {connected !== profile.workspaceId && <p role="alert">当前连接与保存的工作区不同，请先断开后再选择。</p>}</>
      : <button type="button" disabled={busy || unreadable} onClick={() => void connect()}>连接云端</button>}
  </div></section>
  {connected && connected === profile.workspaceId && personal && (reviewTarget
    ? <CloudInvoiceReview workspaceId={connected} target={reviewTarget} onClose={() => setReviewTarget(null)} onAcceptancePrepared={(target, request) => {
      const current = readPersonalDraft(localStorage, connected); if (!current.ok) return false;
      const prior = current.data.review?.acceptRequest;
      if (prior && JSON.stringify(prior) !== JSON.stringify(request)) return false;
      return savePersonalDraft(localStorage, { ...current.data, selectedWorkId: target.workId, review: { target, acceptRequest: request } }, connected);
    }} />
    : <PersonalAgentWorkspace {...props} key={connected} ready={true} localReady={props.ready} cloudWorkspaceId={connected} cloudDesktopReady={cloudDesktopReady} personal={personal}
      onOpenInvoice={async target => {
        const current = readPersonalDraft(localStorage, connected); if (!current.ok) throw Error(current.error.message);
        if (current.data.review?.acceptRequest && (current.data.review.target.workId !== target.workId || current.data.review.target.itemId !== target.itemId))
          throw Error('另一张发票的复核仍待确认，请先核对其原回执。');
        setReviewTarget(target);
      }} />)}
  </>;
}

export function PersonalAgentWorkspace(props: WorkspaceProps) {
  const personal = props.personal ?? window.flowmate, cloud = props.cloudWorkspaceId;
  const [initial] = useState(() => readPersonalDraft(localStorage, cloud));
  const [draft, setDraft] = useState<PersonalDraft>(initial.ok ? initial.data : emptyPersonalDraft());
  const draftRef = useRef(draft);
  const [draftError, setDraftError] = useState(initial.ok ? null : initial.error.message);
  const [agent, setAgent] = useState<PersonalAgentSnapshot | null>(null);
  const [configuration, setConfiguration] = useState<{ revision: number; value: PersonalAgentConfiguration } | null>(null);
  const [works, setWorks] = useState<readonly InvoiceWorkView[]>([]), [workCursor, setWorkCursor] = useState<number | null>(null);
  const [work, setWork] = useState<InvoiceWorkView | null>(null), [items, setItems] = useState<readonly InvoiceWorkItemView[]>([]);
  const [progressVersion, setProgressVersion] = useState(0), [progressRetry, setProgressRetry] = useState(0), [progressError, setProgressError] = useState<string | null>(null);
  const [itemCursor, setItemCursor] = useState<number | null>(null), [selectedItem, setSelectedItem] = useState<InvoiceWorkItemView | null>(null);
  const selectedItemRef = useRef(selectedItem);
  useEffect(() => { selectedItemRef.current = selectedItem; }, [selectedItem]);
  const [peerReview, setPeerReview] = useState<{ workId: number; itemId: number; itemRevision: number; view: InvoicePeerReviewView } | null>(null);
  const [todos, setTodos] = useState<readonly InvoiceWorkTodoView[]>([]), [todoCursor, setTodoCursor] = useState<number | null>(null);
  const [desktopActions, setDesktopActions] = useState<readonly DesktopActionView[]>([]), [desktopCursor, setDesktopCursor] = useState<number | null>(null);
  const [selectedDesktop, setSelectedDesktop] = useState<{ workId: number; itemId: number; hostEpoch: number; workspaceId?: string; window: DesktopActionView['target']['window'] } | null>(null);
  const [desktopRebound, setDesktopRebound] = useState<{ workId: number; itemId: number; proposalId: number; hostEpoch: number; workspaceId?: string } | null>(null);
  const [browserReads, setBrowserReads] = useState<readonly BrowserReadView[]>([]), [browserCursor, setBrowserCursor] = useState<number | null>(null);
  const [selectedBrowser, setSelectedBrowser] = useState<{ workId: number; itemId: number; hostEpoch: number; workspaceId?: string; target: BrowserTarget } | null>(null);
  const [browserRebound, setBrowserRebound] = useState<{ workId: number; itemId: number; proposalId: number; hostEpoch: number; workspaceId?: string } | null>(null);
  const [desktopOwner, setDesktopOwner] = useState<{ workId: number; itemId: number } | null>(null);
  const [documents, setDocuments] = useState<DocumentSnapshot[]>([]), [documentCursor, setDocumentCursor] = useState<number | null>(null);
  const [tasks, setTasks] = useState<readonly PersonalTaskView[]>([]), [taskCursor, setTaskCursor] = useState<number | null>(null);
  const [task, setTask] = useState<PersonalTaskGetResult | null>(null);
  const selectedAttempt = useRef<{ workId: number; attemptId: number } | null>(null);
  const taskRef = useRef(task);
  useEffect(() => { taskRef.current = task; }, [task]);
  const [timeline, setTimeline] = useState<InvoiceWorkTimelinePage | null>(null);
  const [history, setHistory] = useState<PersonalHistoryPage | null>(null), [historyDetail, setHistoryDetail] = useState<{ entryId: number; text: string } | null>(null);
  const [creating, setCreating] = useState(false), [view, setView] = useState<'Invoices' | 'Tasks' | 'History' | 'Timeline'>('Invoices');
  const [decision, setDecision] = useState(''), [loading, setLoading] = useState(false), [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null), [message, setMessage] = useState<string | null>(null);
  const [report, setReport] = useState<string | null>(null), [receiptMissing, setReceiptMissing] = useState(false);
  const generation = useRef(0), itemGeneration = useRef(0), taskGeneration = useRef(0), historyGeneration = useRef(0);
  const operation = useRef(false), goalInput = useRef<HTMLTextAreaElement>(null);

  function persist(change: Partial<PersonalDraft>): boolean {
    const next = { ...draftRef.current, ...change };
    if (!savePersonalDraft(localStorage, next, cloud)) { setDraftError('无法保存草稿，未提交请求。'); return false; }
    draftRef.current = next; setDraft(next); setDraftError(null); return true;
  }
  function current(token: number) { return token === generation.current; }
  async function readItem(itemId: number, append = false) {
    const workId = draftRef.current.selectedWorkId; if (workId === null) return;
    const token = ++itemGeneration.current;
    if (!append) { setDesktopActions([]); setDesktopCursor(null); setBrowserReads([]); setBrowserCursor(null);
      setDesktopOwner(previous => previous?.workId === workId && previous.itemId === itemId ? previous : null); }
    try {
      const page = need(await personal.invoiceWorks.get({ view: 'item', workId, itemId,
        ...(append && todoCursor !== null ? { afterTodoId: todoCursor } : { includePeerReview: true }), limit: 50 }));
      if (token !== itemGeneration.current || workId !== draftRef.current.selectedWorkId || page.view !== 'item') return;
      setWork(page.work); setSelectedItem(page.item);
      if (page.peerReview) setPeerReview({ workId, itemId, itemRevision: page.item.revision, view: page.peerReview });
      if (!cloud || selectedItemRef.current?.workId !== workId || selectedItemRef.current.itemId !== itemId) setDecision('');
      setTodos(previous => append ? [...previous, ...page.todos] : page.todos); setTodoCursor(page.nextAfterTodoId);
      if (!append) {
        const [result, browser] = await Promise.all([personal.invoiceWorks.listDesktopActions({ workId, itemId, limit: 50 }),
          personal.invoiceWorks.listBrowserReads({ workId, itemId, limit: 50 })]);
        if (token !== itemGeneration.current || workId !== draftRef.current.selectedWorkId) return;
        if (!result.ok && result.error.code === 'invoice_work_item_not_found') { setDesktopOwner(null); return; }
        const actions = need(result);
        setDesktopOwner({ workId, itemId }); setDesktopActions(actions.items); setDesktopCursor(actions.nextAfterProposalId);
        const reads = need(browser); setBrowserReads(reads.items); setBrowserCursor(reads.nextAfterProposalId);
      }
    } catch (cause) { if (token === itemGeneration.current) setError(cause instanceof Error ? cause.message : '无法读取原发票。'); }
  }
  async function readMoreDesktopActions(itemId: number) {
    const workId = draftRef.current.selectedWorkId, cursor = desktopCursor, token = itemGeneration.current;
    if (workId === null || cursor === null) return;
    const page = need(await personal.invoiceWorks.listDesktopActions({ workId, itemId, afterProposalId: cursor, limit: 50 }));
    if (token !== itemGeneration.current || workId !== draftRef.current.selectedWorkId || selectedItemRef.current?.itemId !== itemId) return;
    setDesktopActions(previous => [...previous, ...page.items]); setDesktopCursor(page.nextAfterProposalId);
  }
  async function readMoreBrowserReads(itemId: number) {
    const workId = draftRef.current.selectedWorkId, cursor = browserCursor, token = itemGeneration.current;
    if (workId === null || cursor === null) return;
    const page = need(await personal.invoiceWorks.listBrowserReads({ workId, itemId, afterProposalId: cursor, limit: 50 }));
    if (token !== itemGeneration.current || workId !== draftRef.current.selectedWorkId || selectedItemRef.current?.itemId !== itemId) return;
    setBrowserReads(previous => [...previous, ...page.items]); setBrowserCursor(page.nextAfterProposalId);
  }
  async function readTask(attemptId: number, append = false) {
    const workId = draftRef.current.selectedWorkId; if (workId === null) return;
    const token = ++taskGeneration.current;
    try {
      const result = need(await personal.personalTasks.get({ workId, attemptId,
        ...(append && task?.nextAfterChildRunId ? { afterChildRunId: task.nextAfterChildRunId } : {}), limit: 50 }));
      if (token !== taskGeneration.current || workId !== draftRef.current.selectedWorkId) return;
      setTask(previous => append && previous?.task.attempt.attemptId === attemptId
        ? { ...result, children: [...previous.children, ...result.children] } : result);
      if (!cloud || taskRef.current?.task.workId !== workId || taskRef.current.task.attempt.attemptId !== attemptId) setReport(null);
      return result;
    } catch (cause) { if (token === taskGeneration.current) setError(cause instanceof Error ? cause.message : '无法读取原处理记录。'); }
  }
  async function openFeedbackOrigin(work: InvoiceWorkView, execution: AssociatedExecution) {
    const taskRequest = readTask(execution.attemptId), token = taskGeneration.current;
    try {
      const [toolResult, originalTask] = await Promise.all([window.flowmate.queryRunToolCall({
        runId: execution.runId, sessionId: work.sessionId, toolCallId: execution.toolCallId,
      }), taskRequest]);
      if (token !== taskGeneration.current || draftRef.current.selectedWorkId !== work.workId) return;
      if (originalTask?.task.attempt.runId !== execution.runId || originalTask.task.sessionId !== work.sessionId)
        throw Error('原处理记录不可用。');
      need(toolResult);
      selectedAttempt.current = { workId: work.workId, attemptId: execution.attemptId };
      setView('Tasks');
    } catch (cause) { if (token === taskGeneration.current) setError(cause instanceof Error ? cause.message : '原处理记录不可用。'); }
  }

  async function refreshTimeline(workId: number) {
    const token = generation.current;
    try {
      const page = need(await personal.invoiceWorks.timeline({ workId, limit: 50 }));
      if (!current(token) || draftRef.current.selectedWorkId !== workId) return;
      setTimeline(previous => {
        if (previous?.workId !== workId) return page;
        const merged = new Map(previous.entries.map(entry => [entry.key, entry]));
        // Without an overlap the pages may have a gap. Start paging from the latest facts.
        if (!page.entries.some(entry => merged.has(entry.key))) return page;
        for (const entry of page.entries) merged.set(entry.key, entry);
        return { ...page, nextBefore: previous.nextBefore,
          entries: [...merged.values()].sort((a, b) => compareInvoiceWorkTimelineCursor(b, a)) };
      });
    } catch (cause) { if (current(token)) setError(cause instanceof Error ? cause.message : '无法读取已保存的时间线。'); }
  }
  async function refresh(workId = draftRef.current.selectedWorkId) {
    const token = ++generation.current; setLoading(true); setError(null);
    try {
      const [savedAgent, material] = await Promise.all([personal.personalAgent.get(), props.localReady === false
        ? Promise.resolve(ok({ items: [], nextBeforeId: null })) : window.flowmate.listDocuments({ limit: 50 })]);
      const assistant = need(savedAgent), docs = need(material);
      const list = need(await personal.invoiceWorks.list({ personalAgentId: assistant.personalAgentId, limit: 30 }));
      if (!current(token)) return;
      setAgent(assistant); setConfiguration(previous => previous ?? { revision: assistant.revision, value: structuredClone(assistant.configuration) });
      setWorks(list.items); setWorkCursor(list.nextBeforeId); setDocuments(docs.items); setDocumentCursor(docs.nextBeforeId);
      if (workId === null) { setWork(null); setItems([]); setTasks([]); setTask(null); setTimeline(null); return; }
      const [saved, attempts, activity] = await Promise.all([personal.invoiceWorks.get({ view: 'work', workId, limit: 50 }),
        personal.personalTasks.list({ workId, limit: 30 }), personal.invoiceWorks.timeline({ workId, limit: 50 })]);
      const value = need(saved), executions = need(attempts), events = need(activity);
      if (!current(token) || workId !== draftRef.current.selectedWorkId || value.view !== 'work') return;
      setWork(value.work); setItems(value.items); setItemCursor(value.nextAfterItemId); setTasks(executions.items); setTaskCursor(executions.nextBeforeAttemptId); setTimeline(events);
      if (selectedItem?.workId === workId) void readItem(selectedItem.itemId);
      let attemptId = value.work.execution.attempt?.attemptId ?? executions.items[0]?.attempt.attemptId;
      if (cloud && taskRef.current?.task.workId === workId) attemptId = taskRef.current.task.attempt.attemptId;
      else if (selectedAttempt.current?.workId === workId) attemptId = selectedAttempt.current.attemptId;
      if (attemptId !== undefined) void readTask(attemptId); else setTask(null);
    } catch (cause) { if (current(token)) setError(cause instanceof Error ? cause.message : '无法读取发票事项。'); }
    finally { if (current(token)) setLoading(false); }
  }
  useEffect(() => { if (props.ready) void refresh(); return () => { generation.current++; itemGeneration.current++; taskGeneration.current++; historyGeneration.current++; }; }, [props.ready, props.hostEpoch]);
  const refreshRef = useRef(refresh);
  useEffect(() => { refreshRef.current = refresh; });
  const workId = work?.workId;
  const currentAttemptId = work?.execution.attempt?.attemptId;
  const polledAttemptId = view === 'Tasks' && task?.task.workId === workId && task?.task.attempt.attemptId === currentAttemptId
    ? currentAttemptId : undefined;
  const pendingReviewItemId = peerReview?.view.kind === 'pending' && peerReview.workId === workId && peerReview.itemId === selectedItem?.itemId
    ? peerReview.itemId : undefined;
  const localWorkActive = !!work && (work.execution.queued || work.execution.stopUnconfirmed
    || work.execution.runStatus === 'created' || work.execution.runStatus === 'running');
  useEffect(() => {
    if (cloud || !props.ready || loading || workId === undefined || !localWorkActive && pendingReviewItemId === undefined) return;
    let active = true;
    const token = generation.current;
    const owner = workId;
    let timer: number;
    async function poll() {
      try {
        const taskToken = taskGeneration.current, itemToken = itemGeneration.current;
        const [workResult, taskResult, itemResult] = await Promise.all([
          personal.invoiceWorks.get({ view: 'work', workId: owner, limit: 50 }),
          polledAttemptId === undefined ? null : personal.personalTasks.get({ workId: owner, attemptId: polledAttemptId, limit: 1 }),
          pendingReviewItemId === undefined ? null : personal.invoiceWorks.get({ view: 'item', workId: owner,
            itemId: pendingReviewItemId, includePeerReview: true, limit: 1 }),
        ]);
        const page = need(workResult);
        if (!active || !current(token) || draftRef.current.selectedWorkId !== owner || page.view !== 'work') return;
        setWork(previous => previous?.workId === owner && previous.revision <= page.work.revision ? page.work : previous);
        const updated = new Map(page.items.map(item => [item.itemId, item]));
        setItems(previous => previous.map(item => {
          const next = updated.get(item.itemId);
          return next && next.revision >= item.revision ? next : item;
        }));
        if (taskResult?.ok && taskToken === taskGeneration.current) {
          const next = taskResult.data.task;
          setTask(previous => previous?.task.workId === owner && previous.task.attempt.attemptId === next.attempt.attemptId
            ? { ...previous, task: next } : previous);
          setTasks(previous => previous.map(item => item.attempt.attemptId === next.attempt.attemptId ? next : item));
        }
        if (itemResult?.ok && itemResult.data.view === 'item' && itemResult.data.peerReview && itemToken === itemGeneration.current) {
          const { item, peerReview: latestReview } = itemResult.data;
          setSelectedItem(previous => previous?.workId === owner && previous.itemId === item.itemId && previous.revision <= item.revision ? item : previous);
          setPeerReview({ workId: owner, itemId: item.itemId, itemRevision: item.revision, view: latestReview });
        }
        setProgressError(taskResult?.ok === false || itemResult?.ok === false ? '部分事项进度暂未刷新。' : null);
      } catch {
        if (active && current(token) && draftRef.current.selectedWorkId === owner) setProgressError('无法刷新已保存的事项进度。');
      } finally {
        if (active && current(token) && draftRef.current.selectedWorkId === owner) timer = window.setTimeout(() => void poll(), 2000);
      }
    }
    setProgressError(null);
    timer = window.setTimeout(() => void poll(), 2000);
    return () => { active = false; window.clearTimeout(timer); };
  }, [personal, cloud, props.ready, props.hostEpoch, loading, localWorkActive, workId, polledAttemptId, pendingReviewItemId]);
  useEffect(() => {
    if (!cloud || !props.ready || !work) return;
    let active = true, cursor: { generation: string; sequence: number } | null = null, idle = 0;
    const owner = { workId: work.workId, sessionId: work.sessionId };
    setProgressError(null);
    void (async () => {
      while (active) {
        const result = await window.flowmate.cloudDesktop.request({ workspaceId: cloud, command: { type: 'cloud_progress_wait', input: { ...owner, cursor } } });
        if (!active) return;
        if (!result.ok) { setProgressError('云端进度暂不可用，请刷新或重新连接。'); return; }
        const parsed = CloudProgressEventSchema.safeParse(result.data);
        if (!parsed.success || parsed.data.workId !== owner.workId || parsed.data.sessionId !== owner.sessionId) {
          setProgressError('无法核验云端进度，请刷新或重新连接。'); return;
        }
        const event = parsed.data; cursor = event.cursor;
        if (event.snapshotChanged || event.resync || !event.changed && ++idle >= 5) {
          idle = 0; await refreshRef.current(owner.workId);
          if (active) setProgressVersion(value => value + 1);
        }
      }
    })();
    return () => { active = false; };
  }, [cloud, props.ready, work?.workId, work?.sessionId, work?.execution.attempt?.attemptId, progressRetry]);
  useEffect(() => { if (creating) goalInput.current?.focus(); }, [creating]);

  async function operate(action: () => Promise<unknown>) {
    if (operation.current) return; operation.current = true; setSaving(true); setError(null); setMessage(null);
    try { await action(); } catch (cause) { setError(cause instanceof Error ? cause.message : '无法确认原操作。'); }
    finally { operation.current = false; setSaving(false); }
  }
  async function acceptReceipt(receipt: PersonalWriteReceipt) {
    const originalWorkId = draftRef.current.selectedWorkId;
    const supplements = { ...draftRef.current.supplements };
    if ('operation' in receipt && receipt.operation === 'supplement') delete supplements[supplementKey(receipt.workId, receipt.itemId, receipt.todoId)];
    let review = draftRef.current.review;
    if ('operation' in receipt && receipt.operation === 'disposeItem' && receipt.disposition === 'accepted'
      && review?.target.workId === receipt.workId && review.target.itemId === receipt.itemId) review = { ...review, acceptRequest: null };
    if (!persist({ pending: null, selectedWorkId: receipt.workId, supplements, review })) return false;
    if (originalWorkId !== receipt.workId) {
      itemGeneration.current++; taskGeneration.current++; historyGeneration.current++;
      setSelectedItem(null); setTodos([]); setDesktopActions([]); setDesktopCursor(null); setBrowserReads([]); setBrowserCursor(null); setDesktopOwner(null); setTask(null); setHistory(null); setHistoryDetail(null); setReport(null); setView('Invoices');
    }
    setReceiptMissing(false); setMessage(personalReceiptText(receipt)); setCreating(false);
    await refresh(receipt.workId);
    return true;
  }
  async function submit(raw: unknown) {
    if (draftRef.current.pending || draftError) return null;
    let command = capturePersonalWrite(raw); if (!command) throw Error('发票请求内容不完整或超过上限。');
    if (cloud) command = need(await prepareCloudPersonalWrite(window.flowmate.cloudDesktop, cloud, command));
    if (!persist({ pending: command })) return null;
    const result = await executePersonalWrite(personal, command);
    if (result.ok) return await acceptReceipt(result.data) ? result.data : null;
    if (['input_invalid', 'state_conflict', 'source_invalid', 'invoice_work_closed', 'invoice_work_busy'].includes(result.error.code)) persist({ pending: null });
    setError(result.error.message); setReceiptMissing(false);
    return null;
  }
  async function decideDesktopAction(action: DesktopActionView, decision: 'approve' | 'reject') {
    if (!work || !selectedItem || (decision === 'approve' ? !action.canDecide : !action.canReject)
      || action.workId !== work.workId || action.itemId !== selectedItem.itemId) return;
    const receipt = await submit({ type: 'invoice_work_desktop_decide', input: { workId: action.workId, itemId: action.itemId,
      proposalId: action.proposalId, expectedRevision: work.revision, requestId: requestId(), decision,
      ...(decision === 'approve' ? { confirmedAction: action.action, confirmedTarget: action.target } : {}) } });
    if (decision !== 'approve' || action.resumeOriginal || !receipt || !('proposalId' in receipt)) return;
    const current = need(await personal.invoiceWorks.get({ view: 'work', workId: action.workId, limit: 1 }));
    if (draftRef.current.selectedWorkId !== action.workId || current.work.status !== 'open') return;
    await submit({ type: 'invoice_work_continue', input: { workId: action.workId, expectedRevision: current.work.revision,
      expectedAttemptId: current.work.execution.attempt?.attemptId ?? null, requestId: requestId() } });
  }
  async function decideBrowserRead(read: BrowserReadView, decision: 'approve' | 'reject') {
    if (!work || !selectedItem || (decision === 'approve' ? !read.canDecide : !read.canReject)
      || read.workId !== work.workId || read.itemId !== selectedItem.itemId) return;
    const receipt = await submit({ type: 'invoice_work_browser_decide', input: { workId: read.workId, itemId: read.itemId,
      proposalId: read.proposalId, expectedRevision: work.revision, requestId: requestId(), decision,
      ...(decision === 'approve' ? { confirmedTarget: read.target } : {}) } });
    if (decision !== 'approve' || read.resumeOriginal || !receipt || !('proposalId' in receipt)) return;
    const current = need(await personal.invoiceWorks.get({ view: 'work', workId: read.workId, limit: 1 }));
    if (draftRef.current.selectedWorkId !== read.workId || current.work.status !== 'open') return;
    await submit({ type: 'invoice_work_continue', input: { workId: read.workId, expectedRevision: current.work.revision,
      expectedAttemptId: current.work.execution.attempt?.attemptId ?? null, requestId: requestId() } });
  }
  async function recover(retry = false) {
    const original = draftRef.current.pending; if (!original) return;
    const receipt = await recoverPersonalWrite(personal, original);
    if (!receipt.ok) throw Error(receipt.error.message);
    if (receipt.data) { await acceptReceipt(receipt.data); return; }
    setReceiptMissing(true); setMessage('没有找到已保存的回执，原请求和草稿仍保留。');
    if (retry) { const result = await executePersonalWrite(personal, original); if (!result.ok) throw Error(result.error.message); await acceptReceipt(result.data); }
  }
  async function selectWork(workId: number) {
    if (!persist({ selectedWorkId: workId })) return;
    itemGeneration.current++; taskGeneration.current++; historyGeneration.current++;
    setSelectedItem(null); setTodos([]); setDesktopActions([]); setDesktopCursor(null); setBrowserReads([]); setBrowserCursor(null); setDesktopOwner(null); setTask(null); setHistory(null); setHistoryDetail(null); setCreating(false); setReport(null); setMessage(null);
    await refresh(workId);
  }
  async function readHistory(target: PersonalHistoryTarget, append = false) {
    const token = ++historyGeneration.current;
    try {
      const page = need(await personal.personalTasks.history({ target, limit: 30,
        ...(append && history?.nextBeforeEntryId ? { throughEntryId: history.throughEntryId, beforeEntryId: history.nextBeforeEntryId } : {}) }));
      if (token !== historyGeneration.current || target.workId !== draftRef.current.selectedWorkId) return;
      setHistory(previous => append && previous?.owner.sessionId === page.owner.sessionId && previous.owner.itemId === page.owner.itemId
        && previous.owner.childRunId === page.owner.childRunId && previous.throughEntryId === page.throughEntryId
        ? { ...page, entries: [...previous.entries, ...page.entries] } : page);
      setHistoryDetail(null); setView('History');
    } catch (cause) { if (token === historyGeneration.current) setError(cause instanceof Error ? cause.message : '无法读取历史记录。'); }
  }
  async function readEntry(entryId: number) {
    if (!history) return;
    const token = ++historyGeneration.current;
    const target = { workId: history.owner.workId, ...(history.owner.childRunId === null ? {} : { childRunId: history.owner.childRunId }),
      ...(history.owner.itemId === undefined ? {} : { itemId: history.owner.itemId }) };
    const chunks: string[] = [];
    let offset: number | null = 0;
    do {
      const detail: PersonalHistoryEntry = need(await personal.personalTasks.historyEntry({ target, entryId, throughEntryId: history.throughEntryId, offset, limit: 16384 }));
      if (token !== historyGeneration.current || target.workId !== draftRef.current.selectedWorkId) return;
      chunks.push(detail.text);
      offset = detail.nextOffset;
    } while (offset !== null);
    setHistoryDetail({ entryId, text: historyText(chunks.join('')) ?? '这条记录没有可阅读的对话内容。' });
  }
  async function originalAcceptance(review: NonNullable<PersonalDraft['review']>) {
    if (!review.acceptRequest) throw Error('无法读取原复核请求。');
    if (cloud) {
      const result = need(await window.flowmate.cloudDesktop.request({ workspaceId: cloud, command: { type: 'cloud_review_query_accept',
        input: { workId: review.target.workId, itemId: review.target.itemId, documentRef: review.target.documentRef, request: review.acceptRequest } } }));
      const receipt = CloudReviewAcceptReceiptSchema.safeParse(result);
      if (!receipt.success) throw Error('云端原复核结果待确认。');
      return { candidate: { candidateId: receipt.data.candidateId, sequence: receipt.data.sequence, status: receipt.data.status }, job: { jobId: receipt.data.jobId } };
    }
    const original = need(await window.flowmate.queryInvoiceCandidateOperation({ kind: 'accept', request: review.acceptRequest }));
    if (!original || !('candidate' in original) || !('job' in original) || original.candidate.status !== 'accepted'
      || original.candidate.candidateId !== review.acceptRequest.candidateId || original.job.jobId !== review.acceptRequest.jobId)
      throw Error('原复核结果待确认，请先在原发票中核对。');
    return original;
  }
  async function checkAcceptance() {
    const review = draftRef.current.review; if (!review?.acceptRequest) return;
    const token = generation.current;
    await originalAcceptance(review);
    if (!current(token)) return;
    const saved = need(await personal.invoiceWorks.get({ view: 'item', workId: review.target.workId, itemId: review.target.itemId, limit: 1 }));
    if (!current(token)) return;
    if (saved.view !== 'item' || saved.item.documentRef.id !== review.target.documentRef.id || saved.item.documentRef.version !== review.target.documentRef.version)
      throw Error('事项中的原发票已变更。');
    if (saved.work.status === 'open' && saved.item.disposition === 'unresolved') {
      setMessage('已确认原复核，可将结果关联到待处理发票。'); return;
    }
    const currentReview = draftRef.current.review;
    if (currentReview?.target.workId !== review.target.workId || currentReview.target.itemId !== review.target.itemId
      || currentReview.acceptRequest?.operationRef !== review.acceptRequest.operationRef) return;
    if (persist({ review: null })) setMessage('已确认原复核，相关复核窗口已关闭。');
  }
  async function attachAcceptance() {
    const review = draftRef.current.review; if (!review?.acceptRequest || !work || work.workId !== review.target.workId) return;
    const original = await originalAcceptance(review);
    const item = need(await personal.invoiceWorks.get({ view: 'item', workId: work.workId, itemId: review.target.itemId, limit: 1 }));
    if (item.view !== 'item' || item.item.documentRef.id !== review.target.documentRef.id || item.item.documentRef.version !== review.target.documentRef.version)
      throw Error('事项中的原发票已变更。');
    await submit({ type: 'invoice_work_dispose_item', input: { workId: work.workId, itemId: item.item.itemId,
      requestId: requestId(), expectedRevision: item.work.revision, decision: { kind: 'accepted',
        candidateRef: { id: original.candidate.candidateId, sequence: original.candidate.sequence }, acceptRequest: review.acceptRequest } } });
  }
  const writeDisabled = !props.ready || saving || loading || draft.pending !== null || draftError !== null;
  const eligible = documents.filter(document => !document.isHidden && document.status === 'available');
  const action = (kind: 'continue' | 'stop' | 'cancel') => work?.actions.find(value => value.kind === kind);
  function displayDocument(id: number): string {
    const name = cloud ? undefined : documents.find(document => document.documentRef.id === id)?.displayName;
    const position = items.findIndex(item => item.documentRef.id === id);
    return name ?? (position >= 0 ? `第 ${position + 1} 张发票` : '发票');
  }
  const selectedItemId = selectedItem?.itemId;
  const sharedFields = peerReview?.view.kind === 'available' ? approvedFields(peerReview.view.approval.shared) : null;
  const visibleHistory = history?.entries.filter(entry => entry.role === 'user' || entry.role === 'assistant') ?? [];

  return <section className="page-content personal-agent-page" aria-label="发票事项工作区">
    <header className="page-heading"><p>跟进每张发票的补料、复核与处置。</p>
      <div className="button-row"><button type="button" className="text-button" disabled={!props.ready || saving} onClick={() => void refresh()}>刷新事项</button>
        <button type="button" className="primary-button" disabled={writeDisabled || !agent} onClick={() => { if (persist({ source: undefined })) setCreating(true); setError(null); }}>新建事项</button></div></header>
    {!props.ready && <p role="status" className="notice">连接未就绪，已保存的草稿仍保留。</p>}
    {draftError && <section className="notice bad"><p role="alert">{draftError}</p><button type="button" onClick={() => persist(emptyPersonalDraft())}>清除无法读取的本地草稿</button></section>}
    {error && <p role="alert" className="notice bad">{error}</p>}{message && <p role="status" className="notice">{message}</p>}
    {loading && <p role="status">正在读取已保存的事项…</p>}
    {draft.pending && <section className="panel personal-pending" aria-label="核对原请求"><h2>原请求待确认</h2>
      <p>原请求已保留。查询回执不会再次执行。</p>
      <div className="button-row"><button type="button" disabled={!props.ready || saving} onClick={() => void operate(() => recover())}>检查原回执</button>
        {receiptMissing && <button type="button" disabled={!props.ready || saving} onClick={() => void operate(() => recover(true))}>重试原请求</button>}</div></section>}
    {cloud && <p className="notice">选定的发票资料与处理反馈可能发送给 DeepSeek。</p>}
    {cloud && progressError && <div className="notice" role="alert">{progressError} <button type="button" onClick={() => setProgressRetry(value => value + 1)}>重新读取进度</button></div>}
    {!cloud && progressError && <p role="alert" className="notice">{progressError}</p>}
    {creating && agent ? <form className="panel personal-create" onSubmit={event => { event.preventDefault(); void operate(async () => {
      const text = cloud ? draft.cloudTimeoutSeconds?.trim() : undefined, seconds = text ? Number(text) : undefined;
      if (text && (!/^\d+$/.test(text) || !Number.isSafeInteger(seconds) || seconds! < 1 || seconds! > CLOUD_WORK_TIMEOUT_MS_MAX / 1000))
        throw Error('云端执行时限须为 1 至 86400 之间的整数秒。');
      await submit({ type: 'invoice_work_create', input: { personalAgentId: agent.personalAgentId, expectedAgentRevision: agent.revision,
        requestId: requestId(), goal: draft.goal, documents: draft.documents, ...(seconds === undefined ? {} : { cloudTimeoutMs: seconds * 1000 }),
        ...(draft.source ? { source: { ...draft.source, items: draft.source.items.filter(item => draft.documents.some(ref => ref.id === item.documentRef.id && ref.version === item.documentRef.version)) } } : {}) } });
    }); }}>
      <h2>{draft.source ? '创建关联事项' : '新建事项'}</h2><label className="field"><span id="personal-work-goal-label">事项目标</span>
        <textarea ref={goalInput} aria-labelledby="personal-work-goal-label" required maxLength={22000} value={draft.goal} onChange={event => persist({ goal: event.target.value })} /></label>
      {cloud && <label className="field"><span>云端执行时限（秒）</span><input type="number" min={1} max={CLOUD_WORK_TIMEOUT_MS_MAX / 1000} step={1}
        placeholder="120" value={draft.cloudTimeoutSeconds ?? ''} disabled={writeDisabled} onChange={event => persist({ cloudTimeoutSeconds: event.target.value })} />
        <small>默认 120 秒，最多 24 小时。</small></label>}
      <p>提交后事项使用所选发票，每张发票仍需明确处置。</p>
      {draft.source && <p>关联原事项。新事项需要单独确认处置与授权。</p>}
      <fieldset disabled={writeDisabled}><legend>已选 {draft.documents.length} 张已解析发票</legend>
        {cloud && draft.source ? draft.source.items.map((item, index) => <label key={item.itemId} className="personal-document-option"><input type="checkbox"
          checked={draft.documents.some(ref => ref.id === item.documentRef.id && ref.version === item.documentRef.version)} onChange={event => persist({ documents: event.target.checked
            ? [...draft.documents.filter(ref => ref.id !== item.documentRef.id), item.documentRef] : draft.documents.filter(ref => ref.id !== item.documentRef.id) })} />
          第 {index + 1} 张发票</label>) : eligible.map(document => <label key={document.documentRef.id} className="personal-document-option"><input type="checkbox"
          checked={draft.documents.some(ref => ref.id === document.documentRef.id)} onChange={event => persist({ documents: event.target.checked
            ? [...draft.documents.filter(ref => ref.id !== document.documentRef.id), document.documentRef] : draft.documents.filter(ref => ref.id !== document.documentRef.id) })} />
          {document.displayName}</label>)}
        {!eligible.length && !(cloud && draft.source) && <p>没有可选发票，请先在「发票」中导入并解析。</p>}</fieldset>
      {documentCursor && !(cloud && draft.source) && <button type="button" disabled={loading || saving} onClick={() => void operate(async () => { const token = generation.current; const page = need(await window.flowmate.listDocuments({ beforeId: documentCursor, limit: 50 })); if (!current(token)) return; setDocuments(previous => [...previous, ...page.items]); setDocumentCursor(page.nextBeforeId); })}>更多发票</button>}
      <div className="button-row"><button type="submit" className="primary-button" disabled={writeDisabled || !draft.goal.trim() || draft.documents.length === 0}>提交事项</button>
        <button type="button" disabled={saving} onClick={() => setCreating(false)}>保留草稿并关闭</button></div></form> : null}
    <div className="personal-layout">
      <aside className="panel personal-work-list" aria-label="事项列表"><h2>已保存事项</h2>
        {!works.length && !loading && <p>还没有发票事项。</p>}{works.map(value => <button type="button" key={value.workId} className={work?.workId === value.workId ? 'active' : ''} aria-label={`打开事项：${value.goal}`} data-testid={`invoice-work-${value.workId}`}
          aria-current={work?.workId === value.workId ? 'true' : undefined} onClick={() => void selectWork(value.workId)}><strong>{value.goal}</strong>
          <span>{title(value.status)} · 已处置 {value.counts.total - value.counts.unresolved}/{value.counts.total} 张</span></button>)}
        {workCursor && agent && <button type="button" disabled={loading || saving} onClick={() => void operate(async () => { const token = generation.current; const page = need(await personal.invoiceWorks.list({ personalAgentId: agent.personalAgentId, beforeId: workCursor, limit: 30 })); if (!current(token)) return; setWorks(previous => [...previous, ...page.items]); setWorkCursor(page.nextBeforeId); })}>更早的事项</button>}
      </aside>
      <div className="panel personal-work-detail" aria-busy={loading}>
        {!work ? <p>选择一个已有事项，或创建新事项。</p> : <>
          <header><h2>{work.goal}</h2><p><strong>{title(work.status)}</strong> · 通过 {work.counts.accepted} 张 · 拒绝 {work.counts.rejected} 张 · 排除 {work.counts.excluded} 张 · 待处理 {work.counts.unresolved} 张</p></header>
          {(work.execution.runStatus || work.execution.queued) && <p>执行状态：{title(work.execution.queued ? 'queued' : work.execution.runStatus)}</p>}
          {work.execution.waitingReason && !work.execution.stopUnconfirmed && <p role="status">{work.execution.waitingReason}</p>}
          {work.execution.requiresContinue && <p>之前的处理已停止或失败。补充材料会保存，请选择继续处理以重新授权。</p>}
          {work.execution.stopUnconfirmed && <p role="status">停止结果待确认，原请求及结果仍保留。</p>}
          <div className="button-row">
            <button type="button" disabled={writeDisabled || !action('continue')?.enabled} title={actionReasons[action('continue')?.reason ?? '']} onClick={() => void operate(() => submit({ type: 'invoice_work_continue', input: { workId: work.workId, expectedRevision: work.revision, expectedAttemptId: work.execution.attempt?.attemptId ?? null, requestId: requestId() } }))}>继续处理</button>
            <button type="button" disabled={writeDisabled || !action('stop')?.enabled || !work.execution.attempt} title={actionReasons[action('stop')?.reason ?? '']} onClick={() => void operate(() => submit({ type: 'personal_task_stop', input: { workId: work.workId, attemptId: work.execution.attempt!.attemptId, expectedRevision: work.revision, requestId: requestId() } }))}>停止本次执行</button>
            <button type="button" disabled={writeDisabled || !action('cancel')?.enabled} title={actionReasons[action('cancel')?.reason ?? '']} onClick={() => void operate(() => submit({ type: 'invoice_work_cancel', input: { workId: work.workId, expectedRevision: work.revision, requestId: requestId() } }))}>取消整个事项</button>
            {work.status !== 'open' && <button type="button" disabled={writeDisabled} onClick={() => { if (persist({ goal: work.goal, documents: items.map(item => item.documentRef),
              source: { workId: work.workId, items: items.map(item => ({ itemId: item.itemId, documentRef: item.documentRef, candidateRef: item.candidateRef })) } })) setCreating(true); }}>创建关联事项</button>}
          </div>
          <div className="tabs" role="tablist" aria-label="事项视图">{(['Invoices', 'Tasks', 'History', 'Timeline'] as const).map(tab => <button type="button" key={tab} role="tab" aria-selected={view === tab}
            onClick={() => { setView(tab); if (tab === 'History') void readHistory({ workId: work.workId });
              if (!cloud && tab === 'Timeline') void refreshTimeline(work.workId);
              if (!cloud && tab === 'Tasks') {
                const attemptId = task?.task.workId === work.workId ? task.task.attempt.attemptId : work.execution.attempt?.attemptId;
                if (attemptId !== undefined && (!task?.children.length || task.task.attempt.runId === null)) void readTask(attemptId);
              } }}>{title(tab)}</button>)}</div>
          {view === 'Invoices' && <>
            <ul className="personal-items">{items.map(item => <li key={item.itemId}><button type="button" aria-pressed={selectedItemId === item.itemId} onClick={() => void readItem(item.itemId)}>
              {displayDocument(item.documentRef.id)} · {title(item.disposition)}{item.todoCount > 0 ? ` · ${item.todoCount} 项待办` : ''}</button>
              {item.disposition === 'unresolved' && <span>{item.execution?.state === 'waiting_approval' ? '等待批准' : item.execution?.state === 'ready' ? '等待处理'
                : item.execution?.state === 'active' ? '处理中' : item.candidateRef ? '有待核对的结果' : ''}</span>}</li>)}</ul>
            {itemCursor && <button type="button" onClick={() => void operate(async () => { const token = generation.current; const page = need(await personal.invoiceWorks.get({ view: 'work', workId: work.workId, afterItemId: itemCursor, limit: 50 })); if (current(token) && draftRef.current.selectedWorkId === work.workId && page.view === 'work') { setItems(previous => [...previous, ...page.items]); setWork(page.work); setItemCursor(page.nextAfterItemId); } })}>更多发票</button>}
            {selectedItem && <section className="personal-item-detail" aria-label="选中的发票"><h3>{displayDocument(selectedItem.documentRef.id)}</h3><p>{title(selectedItem.disposition)}</p>
              <button type="button" onClick={() => void readHistory({ workId: work.workId, itemId: selectedItem.itemId })}>查看发票历史</button>
              <button type="button" disabled={!props.ready || saving} onClick={() => void operate(() => props.onOpenInvoice({ workId: work.workId, itemId: selectedItem.itemId,
                documentRef: selectedItem.documentRef, jobId: selectedItem.jobId, candidateRef: selectedItem.candidateRef }))}>查看原件并复核</button>
              {peerReview?.itemId === selectedItem.itemId && peerReview.workId === work.workId
                && peerReview.itemRevision === selectedItem.revision && <section aria-label="独立复核">
                <h4>独立复核</h4>
                {peerReview.view.kind === 'available' ? <details key={selectedItem.revision}>
                  <summary>邀请复核</summary>
                  <p>复核助手将收到以下发票字段及证据，你仍可自行决定是否接受。</p>
                  {sharedFields ? <dl>{sharedFields.map(field => <div key={field.field}><dt>{invoiceFieldLabels[field.field] ?? '发票字段'}</dt>
                    <dd>{field.normalized ?? field.raw ?? '缺失'}{field.raw && field.normalized && field.raw !== field.normalized && ` · 原文：${field.raw}`}
                      {field.evidence && ` · 第 ${field.evidence.page} 页${field.evidence.quote ? ` · ${field.evidence.quote}` : ''}`}</dd></div>)}</dl>
                    : <p role="alert">无法核对将分享的内容，请刷新后重试。</p>}
                  <button type="button" disabled={writeDisabled || sharedFields === null} onClick={() => {
                    const preview = peerReview.view;
                    if (preview.kind !== 'available') return;
                    void operate(() => submit({ type: 'invoice_work_continue', input: {
                      workId: work.workId, expectedRevision: work.revision,
                      expectedAttemptId: work.execution.attempt?.attemptId ?? null, requestId: requestId(), peerReview: preview.approval,
                    } }));
                  }}>确认并开始复核</button>
                </details> : <>
                  {peerReview.view.kind === 'completed' ? <pre>{peerReview.view.answer}</pre>
                    : <p role="status">{peerReview.view.kind === 'pending' ? '已提交复核，等待可核对的结果。' : reviewReasons[peerReview.view.reason] ?? '暂时无法复核这张发票。'}</p>}
                </>}
              </section>}
              {todos.map(todo => { const key = supplementKey(work.workId, selectedItem.itemId, todo.todoId), value = draft.supplements[key] ?? { text: '', materials: [] };
                const description = todoDescription(todo);
                return <article key={todo.todoId} className="personal-todo"><h4>{description.field} · {title(todo.action)}</h4><p>{description.problem}</p><p>需要：{description.needed}</p><p>完成条件：{description.satisfiedBy}</p>
                  {todo.basis.sourceRefs.length > 0 && <p>来源：{todo.basis.sourceRefs.map(source => `第 ${source.page} 页`).join('；')}</p>}
                  {todo.applicable && todo.actor === 'user' && <form onSubmit={event => { event.preventDefault(); void operate(() => submit({ type: 'invoice_work_supplement', input: { workId: work.workId, itemId: selectedItem.itemId, todoId: todo.todoId,
                    expectedRevision: work.revision, requestId: requestId(), text: value.text, materials: value.materials } })); }}>
                    <label className="field"><span>补充说明</span><textarea data-testid={`invoice-supplement-${todo.todoId}`} maxLength={22000} value={value.text} disabled={writeDisabled || work.status !== 'open'} onChange={event => persist({ supplements: { ...draftRef.current.supplements, [key]: { ...value, text: event.target.value } } })} /></label>
                    <fieldset disabled={writeDisabled || work.status !== 'open'}><legend>补充授权资料</legend>{eligible.map(document => <label className="personal-document-option" key={document.documentRef.id}><input type="checkbox" checked={value.materials.some(ref => ref.id === document.documentRef.id)} onChange={event => persist({ supplements: { ...draftRef.current.supplements, [key]: { ...value, materials: event.target.checked ? [...value.materials, document.documentRef] : value.materials.filter(ref => ref.id !== document.documentRef.id) } } })} />{document.displayName}</label>)}</fieldset>
                    <p>满足条件时保存后会继续处理。若上次已停止或失败，请保存后手动继续。</p>
                    <button type="submit" disabled={writeDisabled || work.status !== 'open' || !value.text.trim() && value.materials.length === 0} data-testid={`save-invoice-supplement-${todo.todoId}`}>保存补充材料</button></form>}
                </article>; })}
              {todoCursor && <button type="button" onClick={() => void readItem(selectedItem.itemId, true)}>更多待办</button>}
              {desktopOwner?.workId === work.workId && desktopOwner.itemId === selectedItem.itemId && <PersonalDesktopWindow workId={work.workId} itemId={selectedItem.itemId} hostEpoch={props.hostEpoch} workspaceId={cloud}
                onSelected={window => { setDesktopRebound(null); setSelectedDesktop(window ? { workId: work.workId, itemId: selectedItem.itemId, hostEpoch: props.hostEpoch, workspaceId: cloud, window } : null); }}
                disabled={!props.ready || writeDisabled || work.status !== 'open' || selectedItem.disposition !== 'unresolved' || !!cloud && !props.cloudDesktopReady} />}
              <PersonalDesktopActions actions={desktopActions} disabled={writeDisabled || work.status !== 'open' || !!cloud && !props.cloudDesktopReady}
                selectedWindow={selectedDesktop?.workId === work.workId && selectedDesktop.itemId === selectedItem.itemId
                  && selectedDesktop.hostEpoch === props.hostEpoch && selectedDesktop.workspaceId === cloud ? selectedDesktop.window : null}
                reboundProposalId={desktopRebound?.workId === work.workId && desktopRebound.itemId === selectedItem.itemId
                  && desktopRebound.hostEpoch === props.hostEpoch && desktopRebound.workspaceId === cloud ? desktopRebound.proposalId : null}
                onDecision={(action, choice) => void operate(() => decideDesktopAction(action, choice))}
                onRebind={(action, resume) => void operate(async () => {
                  if (!selectedDesktop || selectedDesktop.workId !== action.workId || selectedDesktop.itemId !== action.itemId
                    || selectedDesktop.hostEpoch !== props.hostEpoch || selectedDesktop.workspaceId !== cloud) return;
                  need(await personal.invoiceWorks.rebindDesktopAction({ workId: action.workId, itemId: action.itemId, proposalId: action.proposalId,
                    confirmedAction: action.action, confirmedTarget: action.target, ...(resume ? { resume: true as const } : {}) }));
                  setDesktopRebound(resume ? null : { workId: action.workId, itemId: action.itemId, proposalId: action.proposalId, hostEpoch: props.hostEpoch, workspaceId: cloud });
                  setMessage(resume ? '可以恢复原已批准的操作。' : '已确认窗口。选择继续可恢复原操作。'); await readItem(action.itemId);
                })}
                onDiscard={action => void operate(async () => { need(await personal.invoiceWorks.discardDesktopAction({
                  workId: action.workId, itemId: action.itemId, proposalId: action.proposalId })); await readItem(action.itemId); })} />
              {desktopCursor !== null && <button type="button" onClick={() => void operate(() => readMoreDesktopActions(selectedItem.itemId))}>更多桌面操作</button>}
              {desktopOwner?.workId === work.workId && desktopOwner.itemId === selectedItem.itemId && <PersonalBrowserWindow workId={work.workId} itemId={selectedItem.itemId} hostEpoch={props.hostEpoch} workspaceId={cloud}
                onBound={target => { setBrowserRebound(null); setSelectedBrowser(target ? { workId: work.workId, itemId: selectedItem.itemId, hostEpoch: props.hostEpoch, workspaceId: cloud, target } : null); }}
                disabled={!props.ready || writeDisabled || work.status !== 'open' || selectedItem.disposition !== 'unresolved' || !!cloud && !props.cloudDesktopReady} />}
              <PersonalBrowserReads reads={browserReads} cloud={!!cloud} disabled={writeDisabled || work.status !== 'open' || !!cloud && !props.cloudDesktopReady}
                selectedTarget={selectedBrowser?.workId === work.workId && selectedBrowser.itemId === selectedItem.itemId
                  && selectedBrowser.hostEpoch === props.hostEpoch && selectedBrowser.workspaceId === cloud ? selectedBrowser.target : null}
                reboundProposalId={browserRebound?.workId === work.workId && browserRebound.itemId === selectedItem.itemId
                  && browserRebound.hostEpoch === props.hostEpoch && browserRebound.workspaceId === cloud ? browserRebound.proposalId : null}
                onDecision={(read, choice) => void operate(() => decideBrowserRead(read, choice))}
                onRebind={(read, resume) => void operate(async () => {
                  if (!selectedBrowser || selectedBrowser.workId !== read.workId || selectedBrowser.itemId !== read.itemId
                    || selectedBrowser.hostEpoch !== props.hostEpoch || selectedBrowser.workspaceId !== cloud) return;
                  need(await personal.invoiceWorks.rebindBrowserRead({ workId: read.workId, itemId: read.itemId, proposalId: read.proposalId,
                    confirmedTarget: read.target, currentTarget: selectedBrowser.target, ...(resume ? { resume: true as const } : {}) }));
                  setBrowserRebound(resume ? null : { workId: read.workId, itemId: read.itemId, proposalId: read.proposalId, hostEpoch: props.hostEpoch, workspaceId: cloud });
                  setMessage(resume ? '可以恢复原已批准的读取。' : '已确认标签页。选择继续可恢复原读取。'); await readItem(read.itemId);
                })}
                onRevoke={read => void operate(async () => {
                  need(await window.flowmate.revokeBrowserPage({ workId: read.workId, itemId: read.itemId, ...(cloud ? { workspaceId: cloud } : {}) }));
                  need(await personal.invoiceWorks.revokeBrowserRead({ workId: read.workId, itemId: read.itemId, proposalId: read.proposalId }));
                  await readItem(read.itemId);
                })} />
              {browserCursor !== null && <button type="button" onClick={() => void operate(() => readMoreBrowserReads(selectedItem.itemId))}>更多网页读取请求</button>}
              {selectedItem.disposition === 'unresolved' && work.status === 'open' && <fieldset disabled={writeDisabled}><legend>最终处置</legend>
                <p>在发票页拒绝一个结果后，此项仍待处理。下方操作将结束本事项对此票的处理。</p>
                <label className="field"><span>处置原因</span><input maxLength={2048} value={decision} onChange={event => setDecision(event.target.value)} /></label>
                {(['rejected', 'excluded'] as const).map(kind => <button key={kind} type="button" disabled={!decision.trim()} onClick={() => void operate(() => submit({ type: 'invoice_work_dispose_item', input: { workId: work.workId, itemId: selectedItem.itemId,
                  expectedRevision: work.revision, requestId: requestId(), decision: { kind, reason: decision } } }))}>{kind === 'rejected' ? '拒绝并结束处理' : '从此事项中排除'}</button>)}
              </fieldset>}
            </section>}
            {draft.review?.acceptRequest && draft.review.target.workId === work.workId && <section className="notice"><p>原复核操作已保留。确认原回执后可完成处置或关闭复核。</p>
              <button type="button" disabled={writeDisabled} onClick={() => void operate(checkAcceptance)}>检查原复核回执</button>
              {work.status === 'open' && <button type="button" disabled={writeDisabled} onClick={() => void operate(attachAcceptance)}>关联已确认的复核</button>}</section>}
          </>}
          {view === 'Tasks' && <section aria-label="执行记录"><h3>执行记录</h3>{tasks.map(value => <button type="button" key={value.attempt.attemptId} data-testid={`invoice-attempt-${value.attempt.attemptId}`} onClick={() => {
            selectedAttempt.current = { workId: work.workId, attemptId: value.attempt.attemptId };
            void readTask(value.attempt.attemptId);
          }}>{dateTime(value.createdAt)} · {title(value.queued ? 'queued' : value.runStatus)}</button>)}
            {taskCursor && <button type="button" onClick={() => void operate(async () => { const token = generation.current; const page = need(await personal.personalTasks.list({ workId: work.workId, beforeAttemptId: taskCursor, limit: 30 })); if (!current(token) || draftRef.current.selectedWorkId !== work.workId) return; setTasks(previous => [...previous, ...page.items]); setTaskCursor(page.nextBeforeAttemptId); })}>更早的执行</button>}
            {task?.task.workId === work.workId && <>
              <p>{title(task.task.runStatus)}{task.task.stoppedAt && ' · 已确认停止'}</p>
              {task.children.length === 0 && <p>暂无保存的分工结果。</p>}
              {task.children.map(child => <article className="personal-child" key={child.childRunId}><h4>证据核对</h4><p>{title(child.runStatus)}{child.resultRecorded && ' · 已保存结果'}{!child.stopConfirmed && (work.execution.stopUnconfirmed || !['created', 'running'].includes(child.runStatus)) && ' · 停止结果待确认'}</p>
                <div className="button-row"><button type="button" onClick={() => void readHistory({ workId: work.workId, childRunId: child.childRunId })}>查看分工历史</button>
                  <button type="button" onClick={() => void operate(async () => { const token = taskGeneration.current;
                    if (cloud) {
                      const result = CloudChildReportSchema.parse(need(await window.flowmate.cloudDesktop.request({ workspaceId: cloud, command: { type: 'cloud_child_report',
                        input: { workId: work.workId, sessionId: work.sessionId, attemptId: task.task.attempt.attemptId, childRunId: child.childRunId, originToolCallId: child.originToolCallId } } })));
                      if (token === taskGeneration.current && draftRef.current.selectedWorkId === work.workId) setReport(result.output?.text || '暂无已保存的结果。'); return;
                    }
                    const run = need(await window.flowmate.queryRun(child.childRunId));
                    if (run.runId !== child.childRunId || run.kind !== 'subagent' || !('runtimeKind' in run) || run.runtimeKind !== 'durable'
                      || run.scope.workId !== work.workId || run.scope.attemptId !== task.task.attempt.attemptId || run.originToolCallId !== child.originToolCallId)
                      throw Error('分工结果与所选执行不一致。');
                    if (token === taskGeneration.current && draftRef.current.selectedWorkId === work.workId) setReport(typeof run.output?.text === 'string' && run.output.text ? run.output.text : '暂无已保存的结果。'); })}>查看分工结果</button></div></article>)}
              {task.nextAfterChildRunId && <button type="button" onClick={() => void readTask(task.task.attempt.attemptId, true)}>更多分工结果</button>}{report && <pre>{report}</pre>}</>}
          </section>}
          {view === 'History' && <section aria-label="事项历史"><div className="button-row"><h3>{history?.owner.childRunId ? '分工历史'
            : history?.owner.itemId !== undefined ? '发票历史' : '事项历史'}</h3><button type="button" onClick={() => void readHistory({ workId: work.workId })}>查看事项历史</button></div>
            {visibleHistory.length === 0 && <p>没有可显示的历史对话。</p>}
            {visibleHistory.map(entry => <article key={entry.entryId}><button type="button" onClick={() => void operate(() => readEntry(entry.entryId))}>{title(entry.role)}{entry.createdAt && ` · ${dateTime(entry.createdAt)}`}</button>
              {historyDetail?.entryId === entry.entryId && <p className="personal-readable-result">{historyDetail.text}</p>}
            </article>)}
            {history?.nextBeforeEntryId && <button type="button" onClick={() => void readHistory({ workId: history.owner.workId,
              ...(history.owner.childRunId === null ? {} : { childRunId: history.owner.childRunId }),
              ...(history.owner.itemId === undefined ? {} : { itemId: history.owner.itemId }) }, true)}>更早的历史</button>}
          </section>}
          {view === 'Timeline' && <section aria-label="事项时间线"><h3>事项时间线</h3>
            {timeline?.workId === work.workId && timeline.entries.filter(entry => labels[entry.kind]).map(entry => <article key={entry.key}>
              <h4>{title(entry.kind)}</h4><time dateTime={entry.occurredAt}>{dateTime(entry.occurredAt)}</time>
              {entry.refs.documentRef && <p>{displayDocument(entry.refs.documentRef.id)}</p>}
              {entry.itemId !== null && <button type="button" onClick={() => void readHistory({ workId: work.workId, itemId: entry.itemId! })}>查看发票历史</button>}
              {!cloud && entry.kind === 'candidate_generated' && entry.itemId !== null && entry.refs.candidateRef &&
                <PersonalCandidateFeedback key={props.hostEpoch} target={{ workId: work.workId, itemId: entry.itemId,
                  candidateId: entry.refs.candidateRef.id, candidateSequence: entry.refs.candidateRef.sequence }}
                  onOpen={execution => void openFeedbackOrigin(work, execution)} />}
              {entry.evidence.stopConfirmed && <p>已确认停止。</p>}
            </article>)}
            {timeline?.nextBefore && <button type="button" onClick={() => void operate(async () => { const token = generation.current; const page = need(await personal.invoiceWorks.timeline({ workId: work.workId, before: timeline.nextBefore!, limit: 50 }));
              if (!current(token) || draftRef.current.selectedWorkId !== work.workId) return;
              setTimeline(previous => ({ ...page, entries: [...new Map([...(previous?.entries ?? []), ...page.entries].map(entry => [entry.key, entry])).values()].sort((a, b) => compareInvoiceWorkTimelineCursor(b, a)) })); })}>更早的记录</button>}
          </section>}
        </>}
      </div>
    </div>
    {cloud && <CloudQueuePanel workspaceId={cloud} owner={work?.execution.attempt && (!work.execution.itemLanes || selectedItem?.workId === work.workId)
      ? { workId: work.workId, sessionId: work.sessionId, attemptId: work.execution.attempt.attemptId,
        ...(work.execution.itemLanes && selectedItem ? { itemId: selectedItem.itemId } : {}) } : null} refreshSignal={progressVersion} onChanged={() => void refresh()} />}
    {cloud && <CloudDeliveryPanel workspaceId={cloud} owner={work && (task?.task.attempt ?? work.execution.attempt) ? { workId: work.workId, sessionId: work.sessionId,
      attemptId: (task?.task.attempt ?? work.execution.attempt)!.attemptId } : null} refreshSignal={progressVersion} />}
    <PersonalConfiguration ready={props.ready} hostEpoch={props.hostEpoch} disabled={writeDisabled} models={props.models} configuration={configuration} cloud={!!cloud}
      onModels={props.onModels} onChange={value => { if (configuration) setConfiguration({ ...configuration, value }); }} onSave={() => void operate(async () => {
        if (!configuration) return;
        if (cloud) for (const ref of [...(configuration.value.resources.prompt ? [configuration.value.resources.prompt] : []), ...configuration.value.resources.enabledSkills])
          need(await window.flowmate.cloudDesktop.uploadResource({ workspaceId: cloud, ref }));
        if (!agent) return; const saved = need(await personal.personalAgent.update({ personalAgentId: agent.personalAgentId,
          expectedRevision: configuration.revision, configuration: configuration.value }));
        setAgent(saved); setConfiguration({ revision: saved.revision, value: structuredClone(saved.configuration) }); setMessage('已保存助手设置，已有事项仍按原设置执行。');
      })} onReload={() => void operate(async () => { const saved = need(await personal.personalAgent.get()); setAgent(saved); setConfiguration({ revision: saved.revision, value: structuredClone(saved.configuration) }); })} />
  </section>;
}
