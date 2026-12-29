import { useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { CLOUD_WORK_TIMEOUT_MS_MAX, CloudDesktopConnectionSchema, CloudProgressEventSchema, CloudReviewAcceptReceiptSchema, compareInvoiceWorkTimelineCursor, ok, type CloudDesktopConnection, type DesktopBridge, type DesktopState, type DocumentSnapshot, type InvoiceWorkView, type InvoiceWorkItemView,
  type BrowserReadView, type BrowserTarget, type DesktopActionView, type InvoicePeerReviewView, type InvoiceWorkTodoView, type InvoiceWorkTimelinePage, type ModelProfile,
  type DocumentRef, type PersonalAgentSnapshot,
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
import './invoice-work.css';
import './pa-recovery/workspace.css';
import { PersonalCandidateFeedback, type AssociatedExecution } from './personal-candidate-feedback.tsx';

export type InvoiceWorkbenchEntry =
  | { kind: 'create'; document?: DocumentSnapshot }
  | { kind: 'settings' }
  | { kind: 'followup'; target?: PersonalReviewTarget; section?: string };

type Props = { ready: boolean; hostEpoch: number; models: readonly ModelProfile[];
  modelThinkingLevels: DesktopState['modelThinkingLevels']; settingsLeaveGuard: RefObject<(() => Promise<boolean>) | null>;
  location: ReactNode; sidebar: HTMLDivElement | null; onOpenDocuments(): void;
  onWorkspacePage?(page: 'chats' | 'activity' | 'openviking'): void;
  onModels(): void; onOpenInvoice(target: PersonalReviewTarget): Promise<void>;
  workbench?: true; workbenchEntry?: InvoiceWorkbenchEntry; onReturnToWorkbench?(settingsSaved?: boolean): void;
  onOpenWorkbenchFollowup?(section: string): void };
type WorkspaceProps = Props & { personal?: Pick<DesktopBridge, 'personalAgent' | 'invoiceWorks' | 'personalTasks'>;
  cloudWorkspaceId?: string; localReady?: boolean; cloudDesktopReady?: boolean;
  connectionButton?: ReactNode; review?: ReactNode;
  onConnectionLost?(): void };
function invoiceWorkProblem(error: { code: string; category: string }): string {
  switch (error.code) {
    case 'state_conflict': return '事项已变化，请刷新后重新核对。';
    case 'source_invalid': return '所选发票或原始材料已变化，请重新选用。';
    case 'invoice_work_closed': return '此事项已结束。';
    case 'invoice_work_busy': return '此事项正在处理，请稍后重试。';
    case 'invoice_work_item_not_found': return '此事项中的发票已不可用。';
    case 'personal_agent_model_unavailable': return '请先在助手设置中选择事项模型。';
  }
  if (error.category === 'provider') return '模型暂不可用，请核对连接和助手设置。';
  if (error.category === 'input') return '请核对发票和填写的内容后重试。';
  return '操作未完成，请刷新或检查原回执。';
}
function need<T>(result: Result<T>): T {
  if (!result.ok) throw Error(invoiceWorkProblem(result.error));
  return result.data;
}
function invoiceWorkNotice(cause: unknown, fallback: string): string {
  return cause instanceof Error && /^\p{Script=Han}/u.test(cause.message) ? cause.message : fallback;
}
const requestId = () => crypto.randomUUID();
const labels: Record<string, string> = { open: '进行中', completed: '已完成', cancelled: '已取消', unresolved: '待处理', accepted: '已通过', rejected: '已拒绝', excluded: '已排除', created: '已接收', running: '处理中', failed: '处理失败', queued: '等待处理', supplement: '补充材料', review: '复核', continue: '继续处理', repair: '修复资料', Invoices: '发票', Tasks: '处理记录', Timeline: '时间线', work_created: '创建事项', work_continued: '继续事项', supplement_received: '收到补充材料', work_cancelled: '取消事项', work_completed: '完成事项', item_disposed: '完成发票处置', todo_created: '新增待办', attempt_stop_requested: '已请求停止', attempt_stopped: '已停止处理', candidate_generated: '已生成发票结果', candidate_edited: '已保存发票修改', candidate_accepted: '已通过发票复核', candidate_rejected: '已拒绝发票结果', candidate_exported: '已导出发票结果', run_started: '开始处理', run_completed: '处理完成', run_failed: '处理失败', run_cancelled: '已停止处理', run_stop_confirmed: '已确认停止', approval_requested: '等待批准', approval_decided: '已处理审批' };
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
const workFilters = [['all', '全部'], ['open', '进行中'], ['completed', '已完成'], ['cancelled', '已取消']] as const;
type WorkFilter = typeof workFilters[number][0];
const dateTime = (value: string) => new Date(value).toLocaleString('zh-CN');

function approvedFields(shared: string) {
  try {
    const parsed = JSON.parse(shared) as { fields?: { field: string; raw: string | null; normalized: string | null; evidence?: { page: number; quote?: string | null } | null }[] };
    return Array.isArray(parsed?.fields) ? parsed.fields : null;
  } catch { return null; }
}

const supplementKey = (workId: number, itemId: number, todoId: number) => `${workId}:${itemId}:${todoId}`;

function InvoiceWorkDialog({ title, onClose, children }: { title: string; onClose(): void; children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current;
    const opener = document.activeElement;
    element?.showModal();
    return () => { element?.close(); if (opener instanceof HTMLElement && opener.isConnected) opener.focus({ preventScroll: true }); };
  }, []);
  return <dialog ref={dialog} className="invoice-work-dialog" aria-label={title} onCancel={event => { event.preventDefault(); onClose(); }}>
    <header><h2>{title}</h2><button type="button" className="text-button" onClick={onClose}>关闭</button></header>
    {children}
  </dialog>;
}

export function PersonalAgentPage(props: Omit<Props, 'location'> & { mode: 'local' | 'cloud' | undefined; onModeChange(mode: 'local' | 'cloud'): void }) {
  const [initialMode] = useState(() => {
    if (props.mode) return props.mode;
    const saved = readCloudConnection(localStorage);
    return saved.ok && !saved.data ? 'local' : 'cloud';
  });
  const mode = props.mode ?? initialMode;
  const location = <PersonalWorkspaceModes mode={mode} onModeChange={props.onModeChange} workbench={props.workbench} />;
  return mode === 'local' ? <PersonalAgentWorkspace {...props} location={location} /> : <CloudPersonalWorkspace {...props} location={location} />;
}

export function PersonalWorkspaceModes({ mode, onModeChange, workbench }: { mode: 'local' | 'cloud'; onModeChange(mode: 'local' | 'cloud'): void; workbench?: true }) {
  return <div className="invoice-work-segment" role="group" aria-label={workbench ? '工作区位置' : '事项位置'}>
    <button type="button" aria-pressed={mode === 'local'} onClick={() => onModeChange('local')}>本地工作区</button>
    <button type="button" aria-pressed={mode === 'cloud'} onClick={() => onModeChange('cloud')}>自托管工作区</button>
  </div>;
}

export function PersonalWorkspaceBar({ location, disabled = false, workbench }: { location: ReactNode; disabled?: boolean; workbench?: true }) {
  return <div className="personal-workspace-bar" data-agent={!workbench}>
    <strong>{workbench ? '工作区' : 'Personal Agent'}</strong>
    <fieldset className="invoice-location-control" disabled={disabled}>{location}</fieldset>
  </div>;
}

function ShortcutIcon({path}:{path:string}) {
  return <svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none"
    stroke="var(--home-accent)" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d={path}/></svg>;
}

function workNextStep(work: InvoiceWorkView) {
  if (work.execution.stopUnconfirmed) return '核对停止结果';
  if (work.status === 'completed') return '查看回执';
  if (work.status === 'cancelled') return '查看记录';
  if (work.execution.queued) return '等待处理';
  if (work.execution.runStatus === 'running') return '处理中';
  if (work.execution.requiresContinue) return '继续办理';
  return '查看详情';
}

function newCloudProfile(): CloudDesktopConnection {
  return { workspaceId: crypto.randomUUID(), target: { host: '', port: 22, username: 'flowmate-bridge', privateKeyPath: '', knownHostsPath: '' } };
}

function CloudPersonalWorkspace(props: Props) {
  const [saved] = useState(() => readCloudConnection(localStorage));
  const [profile, setProfile] = useState<CloudDesktopConnection>(saved.ok && saved.data ? saved.data : newCloudProfile());
  const [attemptedWorkspace, setAttemptedWorkspace] = useState(saved.ok ? saved.data?.workspaceId ?? null : null);
  const [unreadable, setUnreadable] = useState(!saved.ok);
  const [profileError, setProfileError] = useState<string | null>(saved.ok ? null : '无法读取已保存的连接设置。');
  const [connected, setConnected] = useState<string | null>(null), [busy, setBusy] = useState(false);
  const [retainedWorkspace, setRetainedWorkspace] = useState<string | null>(null);
  const [interrupted, setInterrupted] = useState(false);
  const [reviewTarget, setReviewTarget] = useState<PersonalReviewTarget | null>(null);
  const [connectionOpen, setConnectionOpen] = useState(false);
  const [checkedConnection, setCheckedConnection] = useState(false);
  const [desktopReady, setDesktopReady] = useState<boolean | null>(null);
  const [browserReady, setBrowserReady] = useState<boolean | null>(null);
  const [cloudDesktopReady, setCloudDesktopReady] = useState(false);
  const connecting = useRef(false), autoConnectStarted = useRef(false);
  const workspaceId = retainedWorkspace === profile.workspaceId ? retainedWorkspace : null;
  const online = workspaceId !== null && connected === workspaceId && !interrupted;
  const personal = useMemo(() => workspaceId ? createCloudPersonalBridge(window.flowmate.cloudDesktop, workspaceId) : null, [workspaceId]);
  useEffect(() => { let live = true; void window.flowmate.cloudDesktop.state().then(result => {
    if (!live) return;
    if (result.ok) {
      setConnected(result.data.workspaceId); setCloudDesktopReady(result.data.desktopReady === true);
      if (saved.ok && saved.data?.workspaceId === result.data.workspaceId) setRetainedWorkspace(result.data.workspaceId);
      if (result.data.workspaceId === null && saved.ok && saved.data && !autoConnectStarted.current) {
        autoConnectStarted.current = true; void connect();
      }
    } else setProfileError('无法查看云端连接。');
    setCheckedConnection(true);
  }).catch(() => { if (live) { setProfileError('无法查看云端连接。'); setCheckedConnection(true); } }); return () => { live = false; }; }, []);
  useEffect(() => {
    void window.flowmate.startDesktopUse().then(result => setDesktopReady(result.ok)).catch(() => setDesktopReady(false));
    void window.flowmate.startBrowserUse().then(result => setBrowserReady(result.ok)).catch(() => setBrowserReady(false));
  }, []);
  async function connect(replace = false) {
    if (busy || connecting.current || unreadable) return;
    const parsed = CloudDesktopConnectionSchema.safeParse(profile);
    if (!parsed.success) { setProfileError('请输入有效的工作区编号、非 root SSH 账户、主机、端口和密钥路径。'); return; }
    if (!saveCloudConnection(localStorage, parsed.data)) { setProfileError('无法保存云端连接设置。'); return; }
    setAttemptedWorkspace(parsed.data.workspaceId);
    connecting.current = true; setBusy(true);
    try {
      if (replace && connected === parsed.data.workspaceId) {
        const closed = await window.flowmate.cloudDesktop.disconnect({ workspaceId: connected });
        if (!closed.ok) { setProfileError('原连接尚未关闭，请重试。'); return; }
        setConnected(null);
      }
      const result = await window.flowmate.cloudDesktop.connect(parsed.data);
      if (result.ok && result.data.workspaceId === parsed.data.workspaceId) {
        setConnected(result.data.workspaceId); setRetainedWorkspace(result.data.workspaceId);
        setInterrupted(false); setProfileError(null); setConnectionOpen(false);
        const state = await window.flowmate.cloudDesktop.state(); setCloudDesktopReady(state.ok && state.data.desktopReady === true);
      }
      else setProfileError('连接失败，请核对连接设置后重试。');
    } catch { setProfileError('连接失败，请稍后重试。'); } finally { connecting.current = false; setBusy(false); }
  }
  async function disconnect() {
    if (!connected || busy) return; setBusy(true);
    try { const result = await window.flowmate.cloudDesktop.disconnect({ workspaceId: connected });
      if (result.ok) {
        setConnected(null); setRetainedWorkspace(null); setReviewTarget(null); setInterrupted(false);
        setConnectionOpen(false); setProfileError(null); setCloudDesktopReady(false);
      } else setProfileError('无法断开云端连接，请重试。');
    } catch { setProfileError('无法断开云端连接，请重试。'); } finally { setBusy(false); }
  }
  const update = (value: Partial<CloudDesktopConnection['target']>) => {
    setProfile(previous => ({ ...previous, target: { ...previous.target, ...value } }));
    // The same workspace number can be entered for a different SSH identity.
    setRetainedWorkspace(null); setReviewTarget(null);
    if (!unreadable) setProfileError(null);
  };
  const workspaceMismatch = connected !== null && connected !== profile.workspaceId;
  const configured = CloudDesktopConnectionSchema.safeParse(profile).success && !unreadable;
  const canReconnect = configured && !workspaceMismatch && (connected === null || interrupted);
  const connectionButton = <div className="cloud-workspace-access">
    <span className={online ? 'invoice-work-connected' : 'cloud-workspace-offline'} role="status">{online ? '云端工作区已连接' : '云端连接已中断'}</span>
    {canReconnect && <button type="button" disabled={busy} onClick={() => void connect(interrupted)}>重新连接</button>}
    <button type="button" onClick={() => setConnectionOpen(true)}>连接设置</button>
  </div>;
  const workspaceAvailable = workspaceId !== null && personal !== null && !workspaceMismatch;
  const isReconnect = !workspaceAvailable && canReconnect && attemptedWorkspace === profile.workspaceId;
  const connectionSettings = <>
    {connected && !cloudDesktopReady && <p role="status">云端桌面操作暂不可用，请先更新云端服务。</p>}
    <p>请使用专用的非 root SSH 账户，并选用已验证服务器密钥的 known_hosts 文件。这里不会保存密码。</p>
    {profileError && <p role="alert" className="notice bad">{profileError}</p>}
    {unreadable && <button type="button" onClick={() => { try { localStorage.removeItem(CLOUD_CONNECTION_KEY);
      setProfile(newCloudProfile()); setUnreadable(false); setProfileError(null); } catch { setProfileError('无法清除不可读取的连接设置。'); } }}>清除无法读取的连接设置</button>}
    <fieldset className="personal-connection-fields" disabled={busy || connected !== null || unreadable || !checkedConnection}>
      <label className="field"><span>云端工作区编号</span><input value={profile.workspaceId} onChange={event => { setProfile({ ...profile, workspaceId: event.target.value }); if (!unreadable) setProfileError(null); }} /></label>
      <label className="field personal-ssh-address"><span>SSH 主机</span><input value={profile.target.host} onChange={event => update({ host: event.target.value })} /></label>
      <label className="field personal-ssh-address"><span>SSH 端口</span><input type="number" min={1} max={65535} value={profile.target.port} onChange={event => update({ port: Number(event.target.value) })} /></label>
      <label className="field"><span>SSH 用户</span><input value={profile.target.username} onChange={event => update({ username: event.target.value })} /></label>
      <label className="field"><span>SSH 私钥路径</span><input value={profile.target.privateKeyPath} onChange={event => update({ privateKeyPath: event.target.value })} /></label>
      <label className="field"><span>已验证的 known_hosts 路径</span><input value={profile.target.knownHostsPath} onChange={event => update({ knownHostsPath: event.target.value })} /></label>
    </fieldset>
    <div className="personal-form-actions">
      {connected ? <button type="button" disabled={busy} onClick={() => void disconnect()}>断开云端连接</button>
        : <button type="button" className="primary-button" disabled={busy || unreadable || !checkedConnection} onClick={() => void connect()}>
          {isReconnect ? '重新连接' : '连接云端'}
        </button>}
    </div>
    {connected && workspaceMismatch && <p role="alert">当前连接与保存的工作区不同，请先断开后再选择。</p>}
    <div className="invoice-connection-capabilities" role="status">
      {desktopReady !== null && <p>{desktopReady ? '桌面操作已就绪。' : '本机桌面操作暂不可用。'}</p>}
      {browserReady !== null && <p>{browserReady ? '浏览器读取已就绪。' : '本机浏览器读取暂不可用。'}</p>}
    </div>
  </>;
  return <>
    {!workspaceAvailable && <PersonalWorkspaceBar location={props.location} disabled={busy} workbench={props.workbench} />}
    {!workspaceAvailable && <section className="page-content personal-agent-page personal-connect-page" aria-label="发票事项工作区">
      <header className="invoice-work-header"><div><h1>连接自托管工作区</h1>
        <p>执行位置为 Docker 自托管。通过 SSH 连接自己的实例。切换工作区不会迁移事项、队列或回执。</p></div></header>
      <p className="notice personal-cloud-state" role="status">{busy || !checkedConnection ? '正在连接云端工作区…'
        : workspaceMismatch ? '请先断开与保存工作区不匹配的连接。' : '尚未连接。连接后可读取对应工作区的事项。'}</p>
      <section className="personal-connection-settings" aria-label="云端连接设置" aria-busy={busy || !checkedConnection}>
        <h2>连接设置</h2>
        {connectionSettings}
      </section>
    </section>}
    {!workspaceAvailable && props.sidebar && createPortal(<aside className="invoice-work-followup" aria-label="事项跟进">
      <div className="invoice-sidebar-empty"><h3>等待云端连接</h3><p>连接后，打开事项查看待办、审批与回执。</p></div>
    </aside>, props.sidebar)}
    {workspaceAvailable && !online && profileError && <p role="alert" className="notice bad cloud-workspace-banner">{profileError}</p>}
    {workspaceAvailable && connectionOpen && <InvoiceWorkDialog title="云端连接" onClose={() => setConnectionOpen(false)}>
      {connectionSettings}
    </InvoiceWorkDialog>}
  {workspaceAvailable && <PersonalAgentWorkspace {...props} key={workspaceId} ready={online} localReady={props.ready} cloudWorkspaceId={workspaceId}
    cloudDesktopReady={cloudDesktopReady} personal={personal} onConnectionLost={() => setInterrupted(true)}
    connectionButton={connectionButton} review={reviewTarget && online && <CloudInvoiceReview workspaceId={workspaceId} target={reviewTarget}
      workbench={props.workbench} onConnectionLost={() => setInterrupted(true)} onClose={() => setReviewTarget(null)} onAcceptancePrepared={(target, request) => {
      const current = readPersonalDraft(localStorage, workspaceId); if (!current.ok) return false;
      const prior = current.data.review?.acceptRequest;
      if (prior && JSON.stringify(prior) !== JSON.stringify(request)) return false;
      return savePersonalDraft(localStorage, { ...current.data, selectedWorkId: target.workId, review: { target, acceptRequest: request } }, workspaceId);
    }} />}
      onOpenInvoice={async target => {
        const current = readPersonalDraft(localStorage, workspaceId); if (!current.ok) throw Error('无法读取事项草稿。');
        if (current.data.review?.acceptRequest && (current.data.review.target.workId !== target.workId || current.data.review.target.itemId !== target.itemId))
          throw Error('另一张发票的复核仍待确认，请先核对其原回执。');
        setReviewTarget(target);
      }} />}
  </>;
}

export function PersonalAgentWorkspace(props: WorkspaceProps) {
  const personal = props.personal ?? window.flowmate, cloud = props.cloudWorkspaceId;
  const [initial] = useState(() => readPersonalDraft(localStorage, cloud));
  const [draft, setDraft] = useState<PersonalDraft>(initial.ok ? initial.data : emptyPersonalDraft());
  const draftRef = useRef(draft);
  const [draftError, setDraftError] = useState(initial.ok ? null : '无法读取事项草稿。');
  const [agent, setAgent] = useState<PersonalAgentSnapshot | null>(null);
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
  const entrySection = props.workbenchEntry?.kind === 'followup' ? props.workbenchEntry.section : undefined;
  const [creating, setCreating] = useState(props.workbenchEntry?.kind === 'create');
  const [view, setView] = useState<'Invoices' | 'Tasks' | 'Timeline'>(entrySection === 'timeline' ? 'Timeline' : 'Invoices');
  const [settingsOpen, setSettingsOpen] = useState(props.workbenchEntry?.kind === 'settings');
  const workbenchEntryApplied = useRef(false);
  const [lastCloudReadAt, setLastCloudReadAt] = useState<number | null>(null);
  const settingsTrigger = useRef<HTMLButtonElement>(null);
  const settingsOrigin = useRef(0);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [disposition, setDisposition] = useState<'rejected' | 'excluded' | null>(null);
  const [followup, setFollowup] = useState<string | null>(entrySection ?? null);
  const [search, setSearch] = useState('');
  const [recoveryOnly, setRecoveryOnly] = useState(false);
  const [filter, setFilter] = useState<WorkFilter>('all');
  const filterRef = useRef<WorkFilter>('all'), listLoaded = useRef(false);
  const listPosition = useRef<{ workId: number | null; top: number } | null>(null);
  const pageRef = useRef<HTMLElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const itemHeading = useRef<HTMLHeadingElement>(null);
  const shouldFocusHeading = useRef(false);
  const [openingItem, setOpeningItem] = useState(false);
  const [decision, setDecision] = useState(''), [loading, setLoading] = useState(false), [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null), [message, setMessage] = useState<string | null>(null);
  const [receiptMissing, setReceiptMissing] = useState(false);
  const generation = useRef(0), itemGeneration = useRef(0), taskGeneration = useRef(0);
  const connectionEpoch = useRef(0);
  const operation = useRef(false), goalInput = useRef<HTMLTextAreaElement>(null);

  function persist(change: Partial<PersonalDraft>): boolean {
    const next = { ...draftRef.current, ...change };
    if (!savePersonalDraft(localStorage, next, cloud)) { setDraftError('无法保存草稿，未提交请求。'); return false; }
    draftRef.current = next; setDraft(next); setDraftError(null); return true;
  }
  function current(token: number) { return token === generation.current; }
  async function readItem(itemId: number, append = false, expectedDocument?: DocumentRef) {
    const workId = draftRef.current.selectedWorkId; if (workId === null) return;
    const token = ++itemGeneration.current;
    if (!append) { setOpeningItem(true); setDesktopActions([]); setDesktopCursor(null); setBrowserReads([]); setBrowserCursor(null);
      setDesktopOwner(previous => previous?.workId === workId && previous.itemId === itemId ? previous : null); }
    try {
      const page = need(await personal.invoiceWorks.get({ view: 'item', workId, itemId,
        ...(append && todoCursor !== null ? { afterTodoId: todoCursor } : { includePeerReview: true }), limit: 50 }));
      if (token !== itemGeneration.current || workId !== draftRef.current.selectedWorkId || page.view !== 'item') return;
      if (expectedDocument && (page.item.documentRef.id !== expectedDocument.id || page.item.documentRef.version !== expectedDocument.version))
        throw Error('原事项中的发票已变化。请从事项发票清单重新打开。');
      setWork(previous => previous?.workId === workId && previous.revision > page.work.revision ? previous : page.work);
      selectedItemRef.current = page.item; setSelectedItem(page.item);
      if (page.peerReview) setPeerReview({ workId, itemId, itemRevision: page.item.revision, view: page.peerReview });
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
    } catch { if (token === itemGeneration.current) setError('无法读取这张发票，请重试。'); }
    finally { if (token === itemGeneration.current) setOpeningItem(false); }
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
  async function readTask(attemptId: number) {
    const workId = draftRef.current.selectedWorkId; if (workId === null) return;
    const token = ++taskGeneration.current;
    try {
      const result = need(await personal.personalTasks.get({ workId, attemptId, limit: 1 }));
      if (token !== taskGeneration.current || workId !== draftRef.current.selectedWorkId) return;
      setTask(result);
      return result;
    } catch (cause) { if (token === taskGeneration.current) setError(invoiceWorkNotice(cause, '无法读取原处理记录。')); }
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
    } catch (cause) { if (token === taskGeneration.current) setError(invoiceWorkNotice(cause, '原处理记录不可用。')); }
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
    } catch (cause) { if (current(token)) setError(invoiceWorkNotice(cause, '无法读取已保存的时间线。')); }
  }
  function receiveAgent(snapshot: PersonalAgentSnapshot) {
    setAgent(previous => previous?.personalAgentId === snapshot.personalAgentId && previous.revision > snapshot.revision ? previous : snapshot);
  }

  async function refresh(workId = draftRef.current.selectedWorkId, reloadList = workId === null) {
    const token = ++generation.current; setLoading(true); setError(null);
    try {
      const [savedAgent, material] = await Promise.all([personal.personalAgent.get(), props.localReady === false
        ? Promise.resolve(ok({ items: [], nextBeforeId: null })) : window.flowmate.listDocuments({ limit: 50 })]);
      if (cloud && current(token) && !savedAgent.ok && ['cloud_workspace_unavailable', 'cloud_transport_result_unknown'].includes(savedAgent.error.code)) {
        props.onConnectionLost?.();
        return;
      }
      const assistant = need(savedAgent), docs = need(material);
      const status = filterRef.current;
      const list = (!props.onOpenWorkbenchFollowup && (reloadList || !listLoaded.current)) ? need(await personal.invoiceWorks.list({ personalAgentId: assistant.personalAgentId, limit: 30,
        ...(status === 'all' ? {} : { status }) })) : null;
      if (!current(token)) return;
      receiveAgent(assistant);
      if (list) {
        setWorks(list.items); setWorkCursor(list.nextBeforeId); listLoaded.current = true;
        if (cloud && workId === null) setLastCloudReadAt(Date.now());
      }
      const entry = props.workbenchEntry;
      const document = entry?.kind === 'create' && entry.document;
      setDocuments(document && !docs.items.some(item => item.documentRef.id === document.documentRef.id)
        ? [document, ...docs.items] : docs.items);
      setDocumentCursor(docs.nextBeforeId);
      if (workId === null) { setWork(null); setItems([]); setTasks([]); setTask(null); setTimeline(null); return; }
      const [saved, attempts, activity] = await Promise.all([personal.invoiceWorks.get({ view: 'work', workId, limit: 50 }),
        personal.personalTasks.list({ workId, limit: 30 }), personal.invoiceWorks.timeline({ workId, limit: 50 })]);
      if (current(token) && workId === draftRef.current.selectedWorkId && !saved.ok && saved.error.code === 'invoice_work_not_found') {
        showList();
        setMessage('先前打开的事项已不可用，请选择其他事项。');
        return;
      }
      const value = need(saved), executions = need(attempts), events = need(activity);
      if (!current(token) || workId !== draftRef.current.selectedWorkId || value.view !== 'work') return;
      setWork(previous => previous?.workId === workId && previous.revision > value.work.revision ? previous : value.work);
      setItems(value.items); setItemCursor(value.nextAfterItemId); setTasks(executions.items); setTaskCursor(executions.nextBeforeAttemptId); setTimeline(events);
      if (cloud) setLastCloudReadAt(Date.now());
      setWorks(previous => previous.flatMap(row => row.workId !== workId ? [row]
        : status === 'all' || value.work.status === status ? [value.work] : []));
      const resumedItem = selectedItemRef.current?.workId === workId ? selectedItemRef.current.itemId : null;
      if (resumedItem !== null) void readItem(resumedItem);
      let attemptId = value.work.execution.attempt?.attemptId ?? executions.items[0]?.attempt.attemptId;
      if (cloud && taskRef.current?.task.workId === workId) attemptId = taskRef.current.task.attempt.attemptId;
      else if (selectedAttempt.current?.workId === workId) attemptId = selectedAttempt.current.attemptId;
      if (attemptId !== undefined) void readTask(attemptId); else setTask(null);
    } catch (cause) { if (current(token)) setError(invoiceWorkNotice(cause, '无法读取发票事项。')); }
    finally { if (current(token)) setLoading(false); }
  }
  useEffect(() => {
    if (props.ready) {
      const entry = props.workbenchEntry;
      if (entry && !workbenchEntryApplied.current) {
        workbenchEntryApplied.current = true;
        const saved = draftRef.current;
        if (initial.ok && entry.kind === 'create' && entry.document && !saved.goal.trim()
          && !saved.documents.length && !saved.pending && !saved.source) persist({ documents: [entry.document.documentRef] });
        if (initial.ok && entry.kind === 'followup' && saved.selectedWorkId !== (entry.target?.workId ?? null))
          persist({ selectedWorkId: entry.target?.workId ?? null });
      }
      void refresh();
      const target = entry?.kind === 'followup' ? entry.target : draftRef.current.review?.target;
      if (entrySection !== 'timeline' && target && target.workId === draftRef.current.selectedWorkId)
        void readItem(target.itemId, false, target.documentRef);
    }
    setDesktopRebound(null); setBrowserRebound(null);
    setSelectedDesktop(null); setSelectedBrowser(null);
    return () => { connectionEpoch.current++; generation.current++; itemGeneration.current++; taskGeneration.current++; };
  }, [props.ready, props.hostEpoch]);
  const reviewing = Boolean(props.review);
  const wasReviewing = useRef(reviewing);
  useEffect(() => {
    if (!reviewing && wasReviewing.current) {
      const saved = readPersonalDraft(localStorage, cloud);
      if (saved.ok) { draftRef.current = saved.data; setDraft(saved.data); }
      void refresh();
      headingRef.current?.focus();
    }
    wasReviewing.current = reviewing;
  }, [reviewing]);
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
    let lastRevision = work?.revision, timer: number;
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
        if (page.work.revision !== lastRevision) {
          lastRevision = page.work.revision;
          void refreshTimeline(owner);
          const item = selectedItemRef.current;
          if (item?.workId === owner && pendingReviewItemId === undefined) void readItem(item.itemId);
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
        if (!result.ok) {
          if (['cloud_workspace_unavailable', 'cloud_transport_result_unknown'].includes(result.error.code)) props.onConnectionLost?.();
          setProgressError('云端进度暂不可用，请刷新或重新连接。');
          return;
        }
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
  useEffect(() => { if (creating && agent) goalInput.current?.focus(); }, [creating, agent?.personalAgentId]);
  useEffect(() => {
    const scroller = pageRef.current?.closest('main');
    if (creating) { if (scroller) scroller.scrollTop = 0; return; }
    if (draft.selectedWorkId === null && listPosition.current) {
      const position = listPosition.current;
      listPosition.current = null;
      const row = pageRef.current?.querySelector<HTMLButtonElement>(`[data-testid="invoice-work-${position.workId}"]`);
      const fallback = pageRef.current?.querySelector<HTMLButtonElement>('.invoice-work-list [aria-pressed="true"]');
      (row ?? fallback)?.focus({ preventScroll: true });
      if (scroller) scroller.scrollTop = position.top;
    } else if (shouldFocusHeading.current) {
      shouldFocusHeading.current = false;
      if (scroller) scroller.scrollTop = 0;
      headingRef.current?.focus({ preventScroll: true });
    }
  }, [creating, draft.selectedWorkId]);

  async function operate(action: () => Promise<unknown>) {
    if (operation.current) return; operation.current = true; setSaving(true); setError(null); setMessage(null);
    try { await action(); } catch (cause) { setError(invoiceWorkNotice(cause, '无法确认原操作。')); }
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
      itemGeneration.current++; taskGeneration.current++;
      setSelectedItem(null); setTodos([]); setDesktopActions([]); setDesktopCursor(null); setBrowserReads([]); setBrowserCursor(null); setDesktopOwner(null); setTask(null); setView('Invoices');
    }
    setReceiptMissing(false); setMessage(personalReceiptText(receipt)); setCreating(false);
    if ('operation' in receipt && receipt.operation === 'create') {
      listLoaded.current = false; persist({ goal: '', documents: [], source: undefined });
    }
    await refresh(receipt.workId);
    return true;
  }
  async function submit(raw: unknown) {
    if (!props.ready || draftRef.current.pending || draftError) return null;
    const epoch = connectionEpoch.current;
    let command = capturePersonalWrite(raw); if (!command) throw Error('发票请求内容不完整或超过上限。');
    if (cloud) {
      const prepared = await prepareCloudPersonalWrite(window.flowmate.cloudDesktop, cloud, command);
      if (epoch !== connectionEpoch.current) return null;
      if (!prepared.ok) {
        setError('发票资料上传尚未确认，未提交本次操作。已保留草稿。');
        return null;
      }
      command = prepared.data;
    }
    if (!persist({ pending: command })) return null;
    const result = await executePersonalWrite(personal, command);
    if (epoch !== connectionEpoch.current) return null;
    if (result.ok) return await acceptReceipt(result.data) ? result.data : null;
    if (['input_invalid', 'state_conflict', 'source_invalid', 'invoice_work_closed', 'invoice_work_busy'].includes(result.error.code)) persist({ pending: null });
    if (cloud && draftRef.current.pending) setError('提交结果待确认。请检查原回执，草稿已保留。');
    else setError(invoiceWorkProblem(result.error));
    setReceiptMissing(false);
    return null;
  }
  async function decideDesktopAction(action: DesktopActionView, decision: 'approve' | 'reject') {
    const epoch = connectionEpoch.current;
    if (!work || !selectedItem || (decision === 'approve' ? !action.canDecide : !action.canReject)
      || action.workId !== work.workId || action.itemId !== selectedItem.itemId) return;
    const receipt = await submit({ type: 'invoice_work_desktop_decide', input: { workId: action.workId, itemId: action.itemId,
      proposalId: action.proposalId, expectedRevision: work.revision, requestId: requestId(), decision,
      ...(decision === 'approve' ? { confirmedAction: action.action, confirmedTarget: action.target } : {}) } });
    if (decision !== 'approve' || action.resumeOriginal || !receipt || !('proposalId' in receipt)) return;
    const current = need(await personal.invoiceWorks.get({ view: 'work', workId: action.workId, limit: 1 }));
    if (epoch !== connectionEpoch.current || draftRef.current.selectedWorkId !== action.workId ||
      current.work.workId !== action.workId || current.work.status !== 'open' ||
      current.work.execution.attempt?.attemptId !== work.execution.attempt?.attemptId) return;
    await submit({ type: 'invoice_work_continue', input: { workId: action.workId, expectedRevision: current.work.revision,
      expectedAttemptId: current.work.execution.attempt?.attemptId ?? null, requestId: requestId() } });
  }
  async function decideBrowserRead(read: BrowserReadView, decision: 'approve' | 'reject') {
    const epoch = connectionEpoch.current;
    if (!work || !selectedItem || (decision === 'approve' ? !read.canDecide : !read.canReject)
      || read.workId !== work.workId || read.itemId !== selectedItem.itemId) return;
    const receipt = await submit({ type: 'invoice_work_browser_decide', input: { workId: read.workId, itemId: read.itemId,
      proposalId: read.proposalId, expectedRevision: work.revision, requestId: requestId(), decision,
      ...(decision === 'approve' ? { confirmedTarget: read.target } : {}) } });
    if (decision !== 'approve' || read.resumeOriginal || !receipt || !('proposalId' in receipt)) return;
    const current = need(await personal.invoiceWorks.get({ view: 'work', workId: read.workId, limit: 1 }));
    if (epoch !== connectionEpoch.current || draftRef.current.selectedWorkId !== read.workId ||
      current.work.workId !== read.workId || current.work.status !== 'open' ||
      current.work.execution.attempt?.attemptId !== work.execution.attempt?.attemptId) return;
    await submit({ type: 'invoice_work_continue', input: { workId: read.workId, expectedRevision: current.work.revision,
      expectedAttemptId: current.work.execution.attempt?.attemptId ?? null, requestId: requestId() } });
  }
  async function recover(retry = false) {
    const original = draftRef.current.pending; if (!original) return;
    const epoch = connectionEpoch.current;
    const receipt = await recoverPersonalWrite(personal, original);
    if (epoch !== connectionEpoch.current || draftRef.current.pending !== original) return;
    if (!receipt.ok) throw Error(invoiceWorkProblem(receipt.error));
    if (receipt.data) { await acceptReceipt(receipt.data); return; }
    setReceiptMissing(true); setMessage('没有找到已保存的回执，原请求和草稿仍保留。');
    if (retry) {
      const result = await executePersonalWrite(personal, original);
      if (epoch !== connectionEpoch.current || draftRef.current.pending !== original) return;
      if (!result.ok) throw Error(invoiceWorkProblem(result.error));
      await acceptReceipt(result.data);
    }
  }
  const wasConnected = useRef(props.ready);
  useEffect(() => {
    const restored = cloud && props.ready && !wasConnected.current;
    wasConnected.current = props.ready;
    if (restored && draftRef.current.pending) void operate(() => recover());
  }, [cloud, props.ready]);
  function rememberList(workId: number | null) {
    listPosition.current = { workId, top: pageRef.current?.closest('main')?.scrollTop ?? 0 };
  }
  function resetSelection() {
    setDesktopRebound(null); setBrowserRebound(null);
    setSelectedDesktop(null); setSelectedBrowser(null);
    itemGeneration.current++; taskGeneration.current++;
    selectedItemRef.current = null; setSelectedItem(null); setOpeningItem(false); setTodos([]); setPeerReview(null);
    setDesktopActions([]); setDesktopCursor(null); setBrowserReads([]); setBrowserCursor(null); setDesktopOwner(null);
    setTask(null); setMessage(null); setProgressError(null); setError(null); setView('Invoices'); setDecision(''); setFollowup(null);
  }
  async function selectWork(workId: number) {
    if (operation.current || !persist({ selectedWorkId: workId })) return;
    rememberList(workId); resetSelection(); setWork(null); setCreating(false); shouldFocusHeading.current = true;
    await refresh(workId);
  }
  function showList() {
    if (operation.current || !persist({ selectedWorkId: null })) return;
    generation.current++; resetSelection(); setWork(null); setItems([]); setTimeline(null); setLoading(false);
    if (!listLoaded.current) void refresh(null);
  }
  function openItem(itemId: number) {
    if (!props.ready || operation.current || reviewing) return;
    if (selectedItemRef.current?.itemId === itemId) { setView('Invoices'); return; }
    selectedItemRef.current = null; setSelectedItem(null); setTodos([]); setPeerReview(null);
    setView('Invoices'); setDecision(''); setError(null);
    void readItem(itemId);
  }
  function closeItem() {
    itemGeneration.current++; selectedItemRef.current = null; setSelectedItem(null); setOpeningItem(false);
    const itemId = selectedItem?.itemId;
    setTodos([]); setPeerReview(null); setError(null);
    requestAnimationFrame(() => pageRef.current?.querySelector<HTMLElement>(`[data-invoice-row="${itemId}"]`)?.focus({ preventScroll: true }));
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
  const selectedVersions = useMemo(() => new Map(draft.documents.map(ref => [ref.id, ref.version])), [draft.documents]);
  const changedSelection = !(cloud && draft.source) && eligible.some(doc => selectedVersions.has(doc.documentRef.id)
    && selectedVersions.get(doc.documentRef.id) !== doc.documentRef.version);
  const action = (kind: 'continue' | 'stop' | 'cancel') => work?.actions.find(value => value.kind === kind);
  function displayDocument(id: number): string {
    const name = cloud ? undefined : documents.find(document => document.documentRef.id === id)?.displayName;
    const position = items.findIndex(item => item.documentRef.id === id);
    return name ?? (position >= 0 ? `第 ${position + 1} 张发票` : '发票');
  }
  const selectedItemId = selectedItem?.itemId;
  const executionActions = work && <>
    {(action('continue')?.enabled || work.execution.requiresContinue) && <button type="button" disabled={writeDisabled || !action('continue')?.enabled}
      title={actionReasons[action('continue')?.reason ?? '']}
      onClick={() => void operate(() => submit({ type: 'invoice_work_continue', input: { workId: work.workId, expectedRevision: work.revision,
        expectedAttemptId: work.execution.attempt?.attemptId ?? null, requestId: requestId() } }))}>继续处理</button>}
    {action('stop')?.enabled && work.execution.attempt && <button type="button" disabled={writeDisabled}
      onClick={() => void operate(() => submit({ type: 'personal_task_stop', input: { workId: work.workId,
        attemptId: work.execution.attempt!.attemptId, expectedRevision: work.revision, requestId: requestId() } }))}>停止本次</button>}
  </>;
  const executionNotice = work && <>
    {work.execution.requiresContinue && <p>之前的处理已停止或失败。补充材料会保存。请在需要时继续处理。</p>}
    {work.execution.stopUnconfirmed && <p role="status">停止结果待确认，原请求及结果仍保留。</p>}
  </>;
  const sharedFields = peerReview?.view.kind === 'available' ? approvedFields(peerReview.view.approval.shared) : null;

  const showingList = !creating && draft.selectedWorkId === null;
  const query = search.trim().toLowerCase();
  const matchingWorks = !query && !recoveryOnly ? works : works.filter(row => {
    if (recoveryOnly && !row.execution.stopUnconfirmed && !(row.status === 'open' && row.execution.requiresContinue)) return false;
    return [row.goal, 'W' + row.workId, title(row.status), workNextStep(row)].some(text => text.toLowerCase().includes(query));
  });
  const handlingItem = selectedItem !== null || openingItem;
  const currentItemTodos = todos.filter(todo => todo.applicable && todo.actor === 'user');
  const pendingInput = draft.pending?.input;
  const pendingForCurrent = pendingInput && 'workId' in pendingInput && pendingInput.workId === work?.workId
    && (!('itemId' in pendingInput) || !selectedItem || pendingInput.itemId === selectedItem.itemId);
  const pendingApprovals = desktopActions.filter(value => value.status === 'waiting').length + browserReads.filter(value => value.status === 'waiting').length;
  const followupItems = items.filter(item => item.disposition === 'unresolved' && (item.todoCount > 0 || item.execution?.state === 'waiting_approval'));
  const receiptEntries = (timeline && timeline.workId === work?.workId ? timeline.entries : []).filter(entry => (selectedItemId === undefined || entry.itemId === null || entry.itemId === selectedItemId)
    && ['supplement_received', 'candidate_accepted', 'item_disposed', 'approval_decided', 'work_cancelled', 'work_completed', 'attempt_stopped'].includes(entry.kind)).slice(0, 4);
  useEffect(() => {
    if (selectedItemId === undefined || followup || reviewing) return;
    const scroller = pageRef.current?.closest('main');
    if (scroller) scroller.scrollTop = 0;
    itemHeading.current?.focus({ preventScroll: true });
  }, [selectedItemId]);
  function focusFollowup(target: string, destination: typeof view = 'Invoices') {
    if (props.onOpenWorkbenchFollowup) { props.onOpenWorkbenchFollowup(target); return; }
    setView(destination); setFollowup(target);
  }
  useEffect(() => {
    if (!followup || reviewing || openingItem || followup !== 'request' && !work) return;
    const target = pageRef.current?.querySelector<HTMLElement>(`[data-invoice-followup="${followup}"]`);
    const scroller = pageRef.current?.closest('main');
    if (target && scroller) {
      target.focus({ preventScroll: true });
      const bounds = target.getBoundingClientRect(), viewport = scroller.getBoundingClientRect();
      if (bounds.top < viewport.top || bounds.bottom > viewport.bottom) scroller.scrollTop += bounds.top - viewport.top - 12;
    }
    setFollowup(null);
  }, [followup, reviewing, openingItem, view, work?.workId]);

  const followupPanel = props.sidebar && createPortal(<aside className="invoice-work-followup" aria-label="事项跟进">
    {settingsOpen ? <section className="personal-sidebar-summary" aria-label="配置范围">
      <p>配置范围</p><h3>{cloud ? '云端工作区' : '本地工作区'}</h3><p>保存后用于此工作区的新建事项。</p>
      {agent && <dl>
        <dt>已保存技能</dt><dd>{agent.configuration.resources.enabledSkills.length} 项</dd>
        <dt>事项模型</dt><dd>{cloud ? '由云端工作区配置' : props.models.find(model => model.id === agent.configuration.modelId)?.name ?? '未选择'}</dd>
      </dl>}
    </section> : creating ? <section className="personal-sidebar-summary" aria-label="提交检查">
      <p>新建事项</p><h3>提交检查</h3>
      <dl><dt>目标工作区</dt><dd>{cloud ? '云端工作区' : '本地工作区'}</dd>
        <dt>已选发票</dt><dd>{draft.documents.length} 张</dd>
        <dt>事项模型</dt><dd>{cloud ? '由云端工作区配置' : props.models.find(model => model.id === agent?.configuration.modelId)?.name ?? '未选择'}</dd>
      </dl>
      {cloud && <p>提交后将已选资料交给当前云端工作区。</p>}
    </section> : !work ? <div className="invoice-sidebar-empty"><h3>选择一项发票事项</h3><p>打开事项即可查看它的待办、审批与回执。</p></div> : <>
      <div className="invoice-followup-context"><span>{selectedItem ? '当前发票' : '当前事项'}</span>
        <strong>{selectedItem ? displayDocument(selectedItem.documentRef.id) : work.goal}</strong></div>
      {!props.ready && <p className="personal-followup-stale" role="status">显示上次读取的事项记录。</p>}
      <section aria-label="待办"><h3>待办</h3>
        {selectedItem ? currentItemTodos.length > 0 ? currentItemTodos.map(todo => <button type="button" key={todo.todoId} disabled={reviewing || saving || settingsOpen}
          onClick={() => focusFollowup(`todo-${todo.todoId}`)}>{todoDescription(todo).field} · {title(todo.action)} <span aria-hidden="true">›</span></button>)
          : todoCursor ? <button type="button" disabled={!props.ready || reviewing || saving || settingsOpen} onClick={() => void readItem(selectedItem.itemId, true)}>查看更多待办</button>
          : <p>当前发票没有需你处理的待办。</p>
          : followupItems.length > 0 ? followupItems.map(item => <button key={item.itemId} type="button" disabled={!props.ready || saving || settingsOpen} onClick={() => openItem(item.itemId)}>
            {displayDocument(item.documentRef.id)} · {item.todoCount > 0 ? `${item.todoCount} 项待办` : '等待审批'} <span aria-hidden="true">›</span></button>)
          : <p>{itemCursor === null ? '当前事项没有已列出的待办。' : '更多发票可在事项详情中查看。'}</p>}
      </section>
      <section aria-label="审批"><h3>审批</h3>
        {selectedItem ? pendingApprovals > 0 ? <button type="button" disabled={reviewing || saving || settingsOpen} onClick={() => focusFollowup('approvals')}>查看 {pendingApprovals} 项待审批 <span aria-hidden="true">›</span></button>
          : <p>{openingItem ? '正在读取审批…' : '当前发票没有已列出的待审批请求。'}</p>
          : followupItems.some(item => item.execution?.state === 'waiting_approval')
          ? followupItems.filter(item => item.execution?.state === 'waiting_approval').map(item => <button key={item.itemId} type="button" disabled={!props.ready || saving || settingsOpen}
            onClick={() => { openItem(item.itemId); focusFollowup('approvals'); }}>{displayDocument(item.documentRef.id)} · 待审批 <span aria-hidden="true">›</span></button>)
          : <p>打开单张发票，查看对应的审批请求。</p>}
      </section>
      <section aria-label="回执"><h3>回执</h3>
        {pendingForCurrent && <button type="button" disabled={reviewing || settingsOpen} onClick={() => focusFollowup('request')}>原请求待确认 <span aria-hidden="true">›</span></button>}
        {draft.review?.acceptRequest && draft.review.target.workId === work.workId && <button type="button"
          disabled={reviewing || saving || settingsOpen || (!props.ready && draft.review.target.itemId !== selectedItemId)} onClick={() => {
          const target = draft.review?.target;
          if (target && selectedItem?.itemId !== target.itemId) openItem(target.itemId);
          focusFollowup('acceptance');
        }}>查看复核回执 <span aria-hidden="true">›</span></button>}
        {receiptEntries.length > 0 ? <ul>{receiptEntries.map(entry => <li key={entry.key}><strong>{title(entry.kind)}</strong><time dateTime={entry.occurredAt}>{dateTime(entry.occurredAt)}</time></li>)}</ul>
          : !pendingForCurrent && !(draft.review?.acceptRequest && draft.review.target.workId === work.workId) && <p>办理记录会在这里显示。</p>}
        <button type="button" disabled={reviewing || saving || settingsOpen} onClick={() => {
          if (props.onOpenWorkbenchFollowup) { props.onOpenWorkbenchFollowup('timeline'); return; }
          if (selectedItemRef.current || openingItem) closeItem();
          focusFollowup('timeline', 'Timeline');
          if (props.ready) void refreshTimeline(work.workId);
        }}>查看办理记录 <span aria-hidden="true">›</span></button>
      </section>
    </>}
  </aside>, props.sidebar);
  if (props.onOpenWorkbenchFollowup) return followupPanel;
  return <>
  {(!reviewing || props.workbench) && <PersonalWorkspaceBar location={props.location} disabled={saving || settingsOpen || reviewing} workbench={props.workbench} />}
  {followupPanel}
  {props.review}
  <section ref={pageRef} className="page-content personal-agent-page" aria-label="发票事项工作区" hidden={reviewing || settingsOpen}>
    {props.onReturnToWorkbench && <button type="button" className="text-button" disabled={saving} onClick={() => props.onReturnToWorkbench?.()}>‹ 返回工作区</button>}
    {showingList && !props.workbench && <section className="agent-runtime" aria-label="运行环境">
      <small>{cloud?'自托管模式　/　Docker':'本地模式　/　Pi Durable'}</small>
      <h2>{cloud?'自托管工作区':'桌面进程'}</h2>
      <p>{props.ready?'已连接':'连接中断'}　·　{agent?.configuration.modelId ?? '尚未配置模型'}</p>
      <dl>{[
        [filter==='all'?'已加载事项':'筛选结果',works.length],
        ['可继续',works.filter(row=>row.status==='open'&&row.execution.requiresContinue&&!row.execution.stopUnconfirmed).length],
        ['停止待核验',works.filter(row=>row.execution.stopUnconfirmed).length],
      ].map(([label,count])=><div key={label}><dt>{label}</dt><dd>{loading||error||!props.ready?'—':count}</dd></div>)}</dl>
    </section>}
    <header className="invoice-work-header" data-overview={showingList && !props.workbench}>
      <div><h1 ref={headingRef} tabIndex={-1}>发票事项</h1>
        {showingList && <p>查看需要处理的事项及处置进度。</p>}</div>
      <div className="button-row">
        {showingList && !props.workbench && <>
          <button type="button" aria-pressed={recoveryOnly} onClick={() => setRecoveryOnly(!recoveryOnly)}><ShortcutIcon path="M3 11a9 9 0 1 1 3 8M3 5v6h6m3-4v5l3 2"/>恢复中心</button>
          {!cloud && props.onWorkspacePage && <>
            <button type="button" onClick={() => props.onWorkspacePage?.('chats')}><ShortcutIcon path="M3 4h18v13H9l-6 4zM7 9h10M7 13h6"/>工作区会话</button>
            <button type="button" onClick={() => props.onWorkspacePage?.('openviking')}><ShortcutIcon path="M12 3l8 3v6q0 5-8 9-8-4-8-9V6zM8 12l3 3 5-6"/>授权记忆</button>
            <button type="button" onClick={() => props.onWorkspacePage?.('activity')}><ShortcutIcon path="M4 3h16v18H4zM8 8h8m-8 4h8m-8 4h4"/>运行记录</button>
          </>}
          {!cloud && <button type="button" onClick={props.onOpenDocuments}><ShortcutIcon path="M3 5h7l2 2h9v12H3zM3 10h18"/>发票资料</button>}
          {!cloud && <button type="button" onClick={props.onModels}><ShortcutIcon path="M4 7h6m4 0h6M4 17h10m4 0h2M10 4v6h4V4zM14 14v6h4v-6z"/>模型配置</button>}
        </>}
        <button type="button" className="text-button" title="刷新当前视图" disabled={!props.ready || saving || loading} onClick={() => { setProgressRetry(value => value + 1); void refresh(); }}>{showingList && !props.workbench && <ShortcutIcon path="M20 10a8 8 0 0 0-14-3L3 10m0-6v6h6m-5 4a8 8 0 0 0 14 3l3-3m0 6v-6h-6"/>}刷新事项</button>
        {props.connectionButton}
        <button ref={settingsTrigger} type="button" disabled={!agent || !props.ready || saving} onClick={() => {
          const scroller = pageRef.current?.closest('main');
          settingsOrigin.current = scroller?.scrollTop ?? 0;
          setSettingsOpen(true);
          if (scroller) scroller.scrollTop = 0;
        }}>{showingList && !props.workbench && <ShortcutIcon path="M4 5h16v14H4zM8 2v3m8-3v3M8 10v2m8-2v2m-6 3h4"/>}助手设置</button>
        {(showingList || props.workbench && !creating) && <button type="button" className="primary-button" disabled={writeDisabled || !agent} onClick={() => {
          rememberList(null); if (persist({ source: undefined })) setCreating(true); setError(null);
        }}>{draft.goal.trim() || draft.documents.length ? '继续草稿' : '新建事项'}</button>}
      </div>
    </header>
    {!showingList && !creating && <div className="invoice-work-path">
      <button type="button" className="text-button" disabled={saving} onClick={showList}>‹ 返回事项列表</button>
      {handlingItem && <button type="button" className="text-button" disabled={saving} onClick={closeItem}>{props.workbench && cloud ? '切换发票' : '‹ 返回事项详情'}</button>}
    </div>}
    {!props.ready && <p role="status" className="notice">{cloud
      ? lastCloudReadAt === null ? '连接已中断。已保存的草稿仍保留。'
        : `连接已中断。上次读取于 ${dateTime(new Date(lastCloudReadAt).toISOString())}。已保存的草稿仍保留。`
      : '连接未就绪，已保存的草稿仍保留。'}</p>}
    {draftError && <section className="notice bad"><p role="alert">{draftError}</p><button type="button" onClick={() => persist(emptyPersonalDraft())}>清除无法读取的本地草稿</button></section>}
    {error && !settingsOpen && <p role="alert" className="notice bad">{error}</p>}{message && <p role="status" className="notice">{message}</p>}
    {loading && <p role="status">正在读取已保存的事项…</p>}
    {draft.pending && <section className="panel personal-pending" aria-label="核对原请求" tabIndex={-1} data-invoice-followup="request"><h2>原请求待确认</h2>
      <p>原请求已保留。查询回执不会再次执行。</p>
      <div className="button-row"><button type="button" disabled={!props.ready || saving} onClick={() => void operate(() => recover())}>检查原回执</button>
        {receiptMissing && <button type="button" disabled={!props.ready || saving} onClick={() => void operate(() => recover(true))}>重试原请求</button>}</div></section>}
    {cloud && props.ready && progressError && <div className="notice" role="alert">{progressError} <button type="button" onClick={() => setProgressRetry(value => value + 1)}>重新读取进度</button></div>}
    {!cloud && progressError && <p role="alert" className="notice">{progressError}</p>}
    {creating && agent ? <form className="personal-create" onSubmit={event => { event.preventDefault(); void operate(async () => {
      if (changedSelection) throw Error('发票版本已变化，请重新选择。');
      const text = cloud ? draft.cloudTimeoutSeconds?.trim() : undefined, seconds = text ? Number(text) : undefined;
      if (text && (!/^\d+$/.test(text) || !Number.isSafeInteger(seconds) || seconds! < 1 || seconds! > CLOUD_WORK_TIMEOUT_MS_MAX / 1000))
        throw Error('云端执行时限须为 1 至 86400 之间的整数秒。');
      await submit({ type: 'invoice_work_create', input: { personalAgentId: agent.personalAgentId, expectedAgentRevision: agent.revision,
        requestId: requestId(), goal: draft.goal, documents: draft.documents, ...(seconds === undefined ? {} : { cloudTimeoutMs: seconds * 1000 }),
        ...(draft.source ? { source: { ...draft.source, items: draft.source.items.filter(item => draft.documents.some(ref => ref.id === item.documentRef.id && ref.version === item.documentRef.version)) } } : {}) } });
    }); }}>
      <h2>{draft.source ? '创建关联事项' : '新建事项'}</h2>
      <div className="personal-form-section"><label className="field"><span id="personal-work-goal-label">事项目标</span>
        <textarea ref={goalInput} aria-labelledby="personal-work-goal-label" required maxLength={22000} placeholder="例如：核对购买方名称和价税合计" value={draft.goal} onChange={event => persist({ goal: event.target.value })} /></label></div>
      {draft.source && <p>关联原事项。新事项需要单独确认处置与授权。</p>}
      <fieldset className="personal-document-choices" disabled={writeDisabled}><legend>选择已解析发票 <span>已选 {draft.documents.length} 张</span></legend>
        {cloud && draft.source ? draft.source.items.map((item, index) => <label key={item.itemId} className="personal-document-option"><input type="checkbox"
          checked={draft.documents.some(ref => ref.id === item.documentRef.id && ref.version === item.documentRef.version)} onChange={event => persist({ documents: event.target.checked
            ? [...draft.documents.filter(ref => ref.id !== item.documentRef.id), item.documentRef] : draft.documents.filter(ref => ref.id !== item.documentRef.id) })} />
          第 {index + 1} 张发票</label>) : eligible.map(document => <label key={document.documentRef.id} className="personal-document-option"><input type="checkbox"
          checked={selectedVersions.get(document.documentRef.id) === document.documentRef.version} onChange={event => persist({ documents: event.target.checked
            ? [...draft.documents.filter(ref => ref.id !== document.documentRef.id), document.documentRef] : draft.documents.filter(ref => ref.id !== document.documentRef.id) })} />
          {document.displayName}</label>)}
        {!eligible.length && !(cloud && draft.source) && <div className="invoice-work-empty compact"><p>还没有可选发票。</p>
        <button type="button" onClick={props.onOpenDocuments}>前往发票导入</button></div>}
      {documentCursor && !(cloud && draft.source) && <button type="button" className="text-button" disabled={loading || saving || !(props.localReady ?? props.ready)} onClick={() => void operate(async () => {
        const token = generation.current;
        const result = need(await window.flowmate.listDocuments({ beforeId: documentCursor, limit: 50 }));
        if (!current(token)) return;
        setDocuments(previous => [...previous, ...result.items.filter(item => !previous.some(saved => saved.documentRef.id === item.documentRef.id))]);
        setDocumentCursor(result.nextBeforeId);
      })}>更多发票</button>}</fieldset>
      <div className="invoice-work-scope"><h3>提交范围</h3>
        <p>{cloud ? '自托管工作区' : '本地工作区'} · {agent.configuration.modelId ?? '未选择模型'} · 思考级别 {agent.configuration.thinkingLevel}</p>
        <p>创建后固定发票版本和办理位置。新增发票需另建事项。</p>
        {changedSelection && <p role="alert">发票版本已变化，请重新选择。</p>}
        <p>{cloud ? `提交后会将选中的 ${draft.documents.length} 张发票交给当前自托管工作区。发票资料和处理反馈可能发送给所选模型。`
          : `将使用选中的 ${draft.documents.length} 张发票。所选模型将读取办理事项所需的发票资料。`}</p>
        {cloud && <details><summary>处理时限</summary><label className="field"><span>云端执行时限（秒）</span><input type="number" min={1} max={CLOUD_WORK_TIMEOUT_MS_MAX / 1000} step={1}
          placeholder="120" value={draft.cloudTimeoutSeconds ?? ''} disabled={writeDisabled} onChange={event => persist({ cloudTimeoutSeconds: event.target.value })} />
          <small>默认 120 秒，最多 24 小时。</small></label></details>}
      </div>
      <div className="personal-form-actions">
        <span>已选 {draft.documents.length} 张发票</span><div className="button-row">
          <button type="button" disabled={saving} onClick={() => { setCreating(false); if (props.workbenchEntry?.kind === 'create') props.onReturnToWorkbench?.(); }}>保留草稿并关闭</button>
          <button type="submit" className="primary-button" disabled={writeDisabled || changedSelection || !draft.goal.trim() || draft.documents.length === 0}>提交事项</button></div>
      </div></form> : null}
    {showingList && <section className="invoice-work-list" aria-label="事项列表" aria-busy={loading}>
      {!props.workbench && <div className="agent-work-search">
        <input type="search" aria-label="搜索已加载事项" placeholder="搜索已加载事项的名称、编号或状态"
          value={search} onChange={event => setSearch(event.target.value)} />
        {(query || recoveryOnly) && <button type="button" onClick={() => { setSearch(''); setRecoveryOnly(false); }}>清除筛选</button>}
      </div>}
      {recoveryOnly && <p>只显示当前列表中需要继续办理或核对停止结果的事项。打开事项后再确认是否继续。</p>}
      <div className="invoice-work-segment" role="group" aria-label="按事项状态筛选">{workFilters.map(([value, label]) => <button key={value} type="button"
        aria-pressed={filter === value} disabled={saving || !props.ready} onClick={() => {
          if (filterRef.current === value) return;
          filterRef.current = value; setFilter(value); setWorks([]); setWorkCursor(null); listLoaded.current = false;
          void refresh(null);
        }}>{label}</button>)}</div>
      {!matchingWorks.length && !loading && !error && (query || recoveryOnly) && <p role="status">没有符合条件的已加载事项。</p>}
      {!works.length && !loading && !error && !query && !recoveryOnly && <div className="invoice-work-empty"><h2>{filter === 'all' ? '还没有发票事项' : '这个状态下还没有事项'}</h2>
        <p>{filter === 'all' ? '新建事项，把需要补料、复核或处置的发票放在一起办理。' : '切换筛选条件查看其他事项。'}</p></div>}
      {matchingWorks.length > 0 && <div className="personal-work-table-wrap"><table className="personal-work-table" aria-label="发票事项">
        <thead><tr><th scope="col">事项</th><th scope="col">状态</th><th scope="col">已处置</th><th scope="col">下一步</th><th scope="col" className="personal-work-date">更新</th></tr></thead>
        <tbody>{matchingWorks.map(value => <tr key={value.workId}>
          <th scope="row"><button type="button" className="text-button personal-work-title" aria-label={`打开事项：${value.goal}`}
            data-testid={`invoice-work-${value.workId}`} disabled={!props.ready || saving || loading} onClick={() => void selectWork(value.workId)}>{value.goal}</button></th>
          <td><span className="invoice-work-badge" data-state={value.status}>{title(value.status)}</span></td>
          <td>{value.counts.total - value.counts.unresolved}/{value.counts.total} 张
            <progress max={value.counts.total} value={value.counts.total - value.counts.unresolved} aria-label="事项处置进度" /></td>
          <td>{workNextStep(value)}</td><td className="personal-work-date"><time dateTime={value.updatedAt}>{dateTime(value.updatedAt)}</time></td>
        </tr>)}</tbody>
      </table></div>}
      {workCursor !== null && agent && <button type="button" disabled={!props.ready || loading || saving} onClick={() => void operate(async () => {
        const token = generation.current, status = filterRef.current;
        const page = need(await personal.invoiceWorks.list({ personalAgentId: agent.personalAgentId, beforeId: workCursor, limit: 30,
          ...(status === 'all' ? {} : { status }) }));
        if (!current(token) || status !== filterRef.current) return;
        setWorks(previous => [...previous, ...page.items]); setWorkCursor(page.nextBeforeId);
      })}>更早的事项</button>}
    </section>}
    {!creating && !showingList && work?.workId === draft.selectedWorkId && <div className="personal-work-detail" data-testid={`invoice-work-detail-${work.workId}`} aria-busy={loading}>
      {!handlingItem && <>
          <section className="personal-work-progress-card" aria-label="事项概览">
          <header className="invoice-work-overview"><span className="invoice-work-badge" data-state={work.status}>{title(work.status)}</span><h2>{work.goal}</h2>
            <div className="invoice-work-progress"><span>已处置 {work.counts.total - work.counts.unresolved}/{work.counts.total} 张</span>
              <progress aria-label="事项处置进度" value={work.counts.total - work.counts.unresolved} max={work.counts.total} />
              <small>通过 {work.counts.accepted} 张 · 拒绝 {work.counts.rejected} 张 · 排除 {work.counts.excluded} 张 · 待处理 {work.counts.unresolved} 张</small></div></header>
          {(work.execution.runStatus || work.execution.queued) && <p>处理进度 · {title(work.execution.queued ? 'queued' : work.execution.runStatus)}</p>}
          {executionNotice}
          <div className="button-row">
            {executionActions}
            {action('cancel')?.enabled && <button type="button" className="invoice-work-danger" disabled={writeDisabled} onClick={() => setConfirmCancel(true)}>取消事项</button>}
            {work.status !== 'open' && <button type="button" disabled={writeDisabled} onClick={() => { if (persist({ goal: work.goal, documents: items.map(item => item.documentRef),
              source: { workId: work.workId, items: items.map(item => ({ itemId: item.itemId, documentRef: item.documentRef, candidateRef: item.candidateRef })) } })) setCreating(true); }}>创建关联事项</button>}
          </div>
          </section>
          <div className="invoice-work-segment invoice-work-detail-tabs" role="group" aria-label="事项视图">{(['Invoices', 'Tasks', 'Timeline'] as const).map(tab => <button type="button" key={tab} aria-pressed={view === tab}
            onClick={() => { setView(tab);
              if (!cloud && tab === 'Timeline') void refreshTimeline(work.workId);
              if (!cloud && tab === 'Tasks') {
                const attemptId = task?.task.workId === work.workId ? task.task.attempt.attemptId : work.execution.attempt?.attemptId;
                if (attemptId !== undefined && (!task?.children.length || task.task.attempt.runId === null)) void readTask(attemptId);
              } }}>{title(tab)}</button>)}</div>
          {view === 'Invoices' && <>
            <h3>发票清单</h3>
            {items.length > 0 ? <div className="personal-items personal-work-table-wrap"><table className="personal-work-table" aria-label="发票清单">
              <thead><tr><th scope="col">发票</th><th scope="col">处置状态</th><th scope="col">跟进</th></tr></thead>
              <tbody>{items.map(item => <tr key={item.itemId}>
                <th scope="row"><button type="button" className="text-button personal-work-title" data-invoice-row={item.itemId}
                  disabled={!props.ready || saving} onClick={() => openItem(item.itemId)}>{displayDocument(item.documentRef.id)}</button></th>
                <td><span className="invoice-work-badge" data-state={item.disposition}>{title(item.disposition)}</span></td>
                <td>{item.todoCount > 0 ? `${item.todoCount} 项待办`
                  : item.execution?.state === 'waiting_approval' ? '等待审批' : item.execution?.state === 'active' ? '处理中'
                    : item.disposition === 'unresolved' && item.candidateRef ? '有待核对的结果' : '—'}</td>
              </tr>)}</tbody></table></div> : !loading && <p>暂无可查看的发票。</p>}
            {itemCursor !== null && <button type="button" disabled={!props.ready || saving} onClick={() => void operate(async () => { const token = generation.current; const page = need(await personal.invoiceWorks.get({ view: 'work', workId: work.workId, afterItemId: itemCursor, limit: 50 })); if (current(token) && draftRef.current.selectedWorkId === work.workId && page.view === 'work') { setItems(previous => [...previous, ...page.items]); setWork(page.work); setItemCursor(page.nextAfterItemId); } })}>更多发票</button>}
          </>}
          </>}
          {handlingItem && !selectedItem && <p role="status">正在读取发票…</p>}
          {selectedItem && view === 'Invoices' && <section className="personal-item-detail" aria-label="选中的发票">
              <header className="invoice-work-overview"><span className="invoice-work-badge" data-state={selectedItem.disposition}>{title(selectedItem.disposition)}</span>
                <h2 ref={itemHeading} tabIndex={-1}>{displayDocument(selectedItem.documentRef.id)}</h2><p>{work.goal} · {title(work.status)}</p></header>
              {executionNotice}
              <div className="button-row"><button type="button" className="primary-button" disabled={!props.ready || saving} onClick={() => void operate(() => props.onOpenInvoice({ workId: work.workId, itemId: selectedItem.itemId,
                documentRef: selectedItem.documentRef, jobId: selectedItem.jobId, candidateRef: selectedItem.candidateRef }))}>查看原件并复核</button>
                {executionActions}
                {selectedItem.disposition === 'unresolved' && work.status === 'open' && <>
                  <button type="button" className="invoice-work-danger" disabled={writeDisabled} onClick={() => setDisposition('rejected')}>拒绝发票</button>
                  <button type="button" disabled={writeDisabled} onClick={() => setDisposition('excluded')}>排除发票</button>
                </>}
              </div>
              {selectedItem.decision && 'reason' in selectedItem.decision && <p>{selectedItem.decision.reason}</p>}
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
                  {peerReview.view.kind === 'completed' ? <p className="personal-readable-result">{peerReview.view.answer}</p>
                    : <p role="status">{peerReview.view.kind === 'pending' ? '已提交复核，等待可核对的结果。' : reviewReasons[peerReview.view.reason] ?? '暂时无法复核这张发票。'}</p>}
                </>}
              </section>}
              {todos.filter(todo => todo.applicable).map(todo => { const key = supplementKey(work.workId, selectedItem.itemId, todo.todoId), value = draft.supplements[key] ?? { text: '', materials: [] };
                const description = todoDescription(todo);
                return <article key={todo.todoId} className="personal-todo" tabIndex={-1} data-invoice-followup={`todo-${todo.todoId}`}><h4>{description.field} · {title(todo.action)}</h4><p>{description.problem}</p><p>需要：{description.needed}</p><p>完成条件：{description.satisfiedBy}</p>
                  {todo.basis.sourceRefs.length > 0 && <p>来源：{todo.basis.sourceRefs.map(source => `第 ${source.page} 页`).join('；')}</p>}
                  {todo.actor === 'user' && <form onSubmit={event => { event.preventDefault(); void operate(() => submit({ type: 'invoice_work_supplement', input: { workId: work.workId, itemId: selectedItem.itemId, todoId: todo.todoId,
                    expectedRevision: work.revision, requestId: requestId(), text: value.text, materials: value.materials } })); }}>
                    <label className="field"><span>补充说明</span><textarea data-testid={`invoice-supplement-${todo.todoId}`} maxLength={22000} value={value.text} disabled={writeDisabled || work.status !== 'open'} onChange={event => persist({ supplements: { ...draftRef.current.supplements, [key]: { ...value, text: event.target.value } } })} /></label>
                    <details className="invoice-work-material-picker"><summary>选用补充发票{value.materials.length > 0 && `（已选 ${value.materials.length} 张）`}</summary>
                    <fieldset disabled={writeDisabled || work.status !== 'open'}><legend>补充授权资料</legend>{eligible.map(document => <label className="personal-document-option" key={document.documentRef.id}><input type="checkbox" checked={value.materials.some(ref => ref.id === document.documentRef.id)} onChange={event => persist({ supplements: { ...draftRef.current.supplements, [key]: { ...value, materials: event.target.checked ? [...value.materials, document.documentRef] : value.materials.filter(ref => ref.id !== document.documentRef.id) } } })} />{document.displayName}</label>)}{eligible.length === 0 && <p>没有可选的补充发票。</p>}</fieldset></details>
                    <p>{work.execution.requiresContinue ? '本次只保存补充材料。之后可手动继续处理。' : '补充材料符合要求时，保存后会继续处理。'}</p>
                    <button type="submit" className="primary-button" disabled={writeDisabled || work.status !== 'open' || !value.text.trim() && value.materials.length === 0} data-testid={`save-invoice-supplement-${todo.todoId}`}>保存补充材料</button></form>}
                </article>; })}
              {todoCursor && <button type="button" onClick={() => void readItem(selectedItem.itemId, true)}>更多待办</button>}
              <section className="invoice-approval-section" aria-label="发票审批" tabIndex={-1} data-invoice-followup="approvals">
              {work.status === 'open' && selectedItem.disposition === 'unresolved' && desktopOwner?.workId === work.workId && desktopOwner.itemId === selectedItem.itemId &&
                <details className="invoice-work-material-picker"><summary>选用外部资料</summary>
              <PersonalDesktopWindow workId={work.workId} itemId={selectedItem.itemId} hostEpoch={props.hostEpoch} workspaceId={cloud}
                onSelected={window => { setDesktopRebound(null); setSelectedDesktop(window ? { workId: work.workId, itemId: selectedItem.itemId, hostEpoch: props.hostEpoch, workspaceId: cloud, window } : null); }}
                disabled={!props.ready || writeDisabled || !!cloud && !props.cloudDesktopReady} />
              <PersonalBrowserWindow workId={work.workId} itemId={selectedItem.itemId} hostEpoch={props.hostEpoch} workspaceId={cloud}
                onBound={target => { setBrowserRebound(null); setSelectedBrowser(target ? { workId: work.workId, itemId: selectedItem.itemId, hostEpoch: props.hostEpoch, workspaceId: cloud, target } : null); }}
                disabled={!props.ready || writeDisabled || !!cloud && !props.cloudDesktopReady} />
                </details>}
              <PersonalDesktopActions actions={desktopActions} disabled={writeDisabled || work.status !== 'open' || !!cloud && !props.cloudDesktopReady}
                selectedWindow={selectedDesktop?.workId === work.workId && selectedDesktop.itemId === selectedItem.itemId
                  && selectedDesktop.hostEpoch === props.hostEpoch && selectedDesktop.workspaceId === cloud ? selectedDesktop.window : null}
                reboundProposalId={desktopRebound?.workId === work.workId && desktopRebound.itemId === selectedItem.itemId
                  && desktopRebound.hostEpoch === props.hostEpoch && desktopRebound.workspaceId === cloud ? desktopRebound.proposalId : null}
                onDecision={(action, choice) => void operate(() => decideDesktopAction(action, choice))}
                onRebind={(action, resume) => void operate(async () => {
                  const epoch = connectionEpoch.current;
                  if (!selectedDesktop || selectedDesktop.workId !== action.workId || selectedDesktop.itemId !== action.itemId
                    || selectedDesktop.hostEpoch !== props.hostEpoch || selectedDesktop.workspaceId !== cloud) return;
                  need(await personal.invoiceWorks.rebindDesktopAction({ workId: action.workId, itemId: action.itemId, proposalId: action.proposalId,
                    confirmedAction: action.action, confirmedTarget: action.target, ...(resume ? { resume: true as const } : {}) }));
                  if (epoch !== connectionEpoch.current || draftRef.current.selectedWorkId !== action.workId ||
                    selectedItemRef.current?.itemId !== action.itemId) return;
                  setDesktopRebound(resume ? null : { workId: action.workId, itemId: action.itemId, proposalId: action.proposalId, hostEpoch: props.hostEpoch, workspaceId: cloud });
                  setMessage(resume ? '可以恢复原已批准的操作。' : '已确认窗口。选择继续可恢复原操作。'); await readItem(action.itemId);
                })}
                onDiscard={action => void operate(async () => { need(await personal.invoiceWorks.discardDesktopAction({
                  workId: action.workId, itemId: action.itemId, proposalId: action.proposalId })); await readItem(action.itemId); })} />
              {desktopCursor !== null && <button type="button" onClick={() => void operate(() => readMoreDesktopActions(selectedItem.itemId))}>更多桌面操作</button>}
              <PersonalBrowserReads reads={browserReads} cloud={!!cloud} disabled={writeDisabled || work.status !== 'open' || !!cloud && !props.cloudDesktopReady}
                selectedTarget={selectedBrowser?.workId === work.workId && selectedBrowser.itemId === selectedItem.itemId
                  && selectedBrowser.hostEpoch === props.hostEpoch && selectedBrowser.workspaceId === cloud ? selectedBrowser.target : null}
                reboundProposalId={browserRebound?.workId === work.workId && browserRebound.itemId === selectedItem.itemId
                  && browserRebound.hostEpoch === props.hostEpoch && browserRebound.workspaceId === cloud ? browserRebound.proposalId : null}
                onDecision={(read, choice) => void operate(() => decideBrowserRead(read, choice))}
                onRebind={(read, resume) => void operate(async () => {
                  const epoch = connectionEpoch.current;
                  if (!selectedBrowser || selectedBrowser.workId !== read.workId || selectedBrowser.itemId !== read.itemId
                    || selectedBrowser.hostEpoch !== props.hostEpoch || selectedBrowser.workspaceId !== cloud) return;
                  need(await personal.invoiceWorks.rebindBrowserRead({ workId: read.workId, itemId: read.itemId, proposalId: read.proposalId,
                    confirmedTarget: read.target, currentTarget: selectedBrowser.target, ...(resume ? { resume: true as const } : {}) }));
                  if (epoch !== connectionEpoch.current || draftRef.current.selectedWorkId !== read.workId ||
                    selectedItemRef.current?.itemId !== read.itemId) return;
                  setBrowserRebound(resume ? null : { workId: read.workId, itemId: read.itemId, proposalId: read.proposalId, hostEpoch: props.hostEpoch, workspaceId: cloud });
                  setMessage(resume ? '可以恢复原已批准的读取。' : '已确认标签页。选择继续可恢复原读取。'); await readItem(read.itemId);
                })}
                onRevoke={read => void operate(async () => {
                  need(await window.flowmate.revokeBrowserPage({ workId: read.workId, itemId: read.itemId, ...(cloud ? { workspaceId: cloud } : {}) }));
                  need(await personal.invoiceWorks.revokeBrowserRead({ workId: read.workId, itemId: read.itemId, proposalId: read.proposalId }));
                  await readItem(read.itemId);
                })} />
              {browserCursor !== null && <button type="button" onClick={() => void operate(() => readMoreBrowserReads(selectedItem.itemId))}>更多网页读取请求</button>}
              </section>
            </section>}
            {draft.review?.acceptRequest && draft.review.target.workId === work.workId && (selectedItem === null || selectedItem.itemId === draft.review.target.itemId) &&
              <section className="notice" tabIndex={-1} data-invoice-followup="acceptance"><p>核对原复核回执后，可确认该票的处置。</p>
              <div className="button-row"><button type="button" disabled={writeDisabled} onClick={() => void operate(checkAcceptance)}>检查原复核回执</button>
              {work.status === 'open' && <button type="button" disabled={writeDisabled} onClick={() => void operate(attachAcceptance)}>关联已确认的复核</button>}</div></section>}
          {!handlingItem && view === 'Tasks' && <section aria-label="执行记录"><h3>执行记录</h3>{tasks.map(value => <button type="button" key={value.attempt.attemptId} data-testid={`invoice-attempt-${value.attempt.attemptId}`} onClick={() => {
            selectedAttempt.current = { workId: work.workId, attemptId: value.attempt.attemptId };
            void readTask(value.attempt.attemptId);
          }}>{dateTime(value.createdAt)} · {title(value.queued ? 'queued' : value.runStatus)}</button>)}
            {taskCursor && <button type="button" onClick={() => void operate(async () => { const token = generation.current; const page = need(await personal.personalTasks.list({ workId: work.workId, beforeAttemptId: taskCursor, limit: 30 })); if (!current(token) || draftRef.current.selectedWorkId !== work.workId) return; setTasks(previous => [...previous, ...page.items]); setTaskCursor(page.nextBeforeAttemptId); })}>更早的执行</button>}
            {task?.task.workId === work.workId && <>
              <p>{title(task.task.runStatus)}{task.task.stoppedAt && ' · 已确认停止'}</p>
            </>}
          </section>}
          {!handlingItem && view === 'Timeline' && <section aria-label="事项时间线" data-invoice-followup="timeline" tabIndex={-1}><h3>事项时间线</h3>
            {timeline?.workId === work.workId && timeline.entries.filter(entry => labels[entry.kind]).map(entry => <article key={entry.key}>
              <h4>{title(entry.kind)}</h4><time dateTime={entry.occurredAt}>{dateTime(entry.occurredAt)}</time>
              {entry.refs.documentRef && <p>{displayDocument(entry.refs.documentRef.id)}</p>}
              {entry.itemId !== null && <button type="button" onClick={() => openItem(entry.itemId!)}>查看对应发票</button>}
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
    </div>}
    {props.ready && !creating && !showingList && cloud && work?.execution.attempt && (!work.execution.itemLanes || selectedItem?.workId === work.workId) && <details className="invoice-work-secondary"><summary>待处理指令</summary><CloudQueuePanel workspaceId={cloud} owner={work?.execution.attempt && (!work.execution.itemLanes || selectedItem?.workId === work.workId)
      ? { workId: work.workId, sessionId: work.sessionId, attemptId: work.execution.attempt.attemptId,
        ...(work.execution.itemLanes && selectedItem ? { itemId: selectedItem.itemId } : {}) } : null} refreshSignal={progressVersion} onChanged={() => void refresh()} /></details>}
    {props.ready && !creating && !showingList && cloud && work?.execution.attempt && <details className="invoice-work-secondary"><summary>结果送达</summary><CloudDeliveryPanel workspaceId={cloud} owner={work && (task?.task.attempt ?? work.execution.attempt) ? { workId: work.workId, sessionId: work.sessionId,
      attemptId: (task?.task.attempt ?? work.execution.attempt)!.attemptId } : null} refreshSignal={progressVersion} /></details>}
    {confirmCancel && work && <InvoiceWorkDialog title="取消事项" onClose={() => setConfirmCancel(false)}>
      <p>{work.goal}</p><p>确认后结束此事项。已保存的记录仍可查看。</p>
      <button type="button" className="invoice-work-danger" disabled={writeDisabled || !action('cancel')?.enabled} onClick={() => {
        setConfirmCancel(false);
        void operate(() => submit({ type: 'invoice_work_cancel', input: { workId: work.workId, expectedRevision: work.revision, requestId: requestId() } }));
      }}>确认取消事项</button>
    </InvoiceWorkDialog>}
    {disposition && selectedItem && work && <InvoiceWorkDialog title={disposition === 'rejected' ? '拒绝发票' : '排除发票'} onClose={() => setDisposition(null)}>
      <p>{displayDocument(selectedItem.documentRef.id)} · {work.goal}</p><p>确认后结束此事项对这张发票的处理。</p>
      <form onSubmit={event => {
        event.preventDefault(); if (!decision.trim() || writeDisabled || selectedItem.disposition !== 'unresolved' || work.status !== 'open') return;
        setDisposition(null);
        void operate(() => submit({ type: 'invoice_work_dispose_item', input: { workId: work.workId, itemId: selectedItem.itemId,
          expectedRevision: work.revision, requestId: requestId(), decision: { kind: disposition, reason: decision } } }));
      }}>
        <label className="field"><span>处置原因</span><textarea maxLength={2048} required value={decision} onChange={event => setDecision(event.target.value)} /></label>
        <button type="submit" className="invoice-work-danger" disabled={writeDisabled || !decision.trim()}>{disposition === 'rejected' ? '拒绝并结束处理' : '从此事项中排除'}</button>
      </form>
    </InvoiceWorkDialog>}
  </section>
  {settingsOpen && <PersonalConfiguration api={personal.personalAgent} models={props.models} modelThinkingLevels={props.modelThinkingLevels}
    cloudWorkspaceId={cloud} leaveGuard={props.settingsLeaveGuard} onRead={receiveAgent} onModels={props.onModels} onClose={saved => {
      if (saved) {
        receiveAgent(saved);
        setMessage('已保存助手设置，将用于新建事项。');
      }
      setSettingsOpen(false);
      if (props.workbenchEntry?.kind === 'settings') { props.onReturnToWorkbench?.(!!saved); return; }
      window.requestAnimationFrame(() => {
        const scroller = pageRef.current?.closest('main');
        if (scroller) scroller.scrollTop = settingsOrigin.current;
        settingsTrigger.current?.focus({ preventScroll: true });
      });
    }} />}
  </>;
}
