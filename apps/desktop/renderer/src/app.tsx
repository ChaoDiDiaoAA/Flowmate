import { useEffect, useLayoutEffect, useRef, useState, type RefObject, type ReactNode } from 'react';
import { usePanelLayout } from './panel-layout.tsx';
import { ResearchPage } from './research.tsx';
import { PersonalAgentPage } from './personal-agent.tsx';
import { MemorySettingsPanel } from './memory.tsx';
import { readPersonalDraft, savePersonalDraft, type PersonalReviewTarget } from './personal-state.ts';
import { EvaluationModels } from './evaluation-models.tsx';
import { EvaluationPage } from './evaluation.tsx';
import { applyEvaluationControl, applyEvaluationEvent, createEvaluationView, evaluationBusy } from './evaluation-state.ts';
import type { EvaluationControlState } from '../../../../packages/contracts/src/evaluation.ts';
import type { ResearchTask, ResearchIntent, ResearchPlanBody } from '@flowmate/contracts';
import type { DiagnosticsSnapshot } from '@flowmate/contracts';
import type { BackgroundServiceActivationView, BackgroundServiceEnableRequest } from '@flowmate/contracts';
import { InvoiceFormBridgeRequestSchema, InvoiceFormTargetSchema, StoredCandidateDraftSchema,
  MAX_INVOICE_FIELD_CHARS, MAX_INVOICE_LINES, MAX_INVOICE_NOTES, MAX_INVOICE_NOTE_CHARS, MAX_INVOICE_BLOCKS_PER_PAGE } from '../../../../packages/contracts/src/invoice.ts';
import { serializeDesktopPromptRequest } from '../../../../packages/contracts/src/settings.ts';
import { RuntimeBudgetOverridesSchema, RuntimeRequestOverridesSchema } from '../../../../packages/contracts/src/runtime.ts';
import { RUNTIME_CONFIG } from '../../../../packages/contracts/src/runtime-config.ts';
import type { ForkSessionRequest, ForkSessionResult, HistoryCommitState, RuntimeRequestOverrides, Result, SourceRef, WorkspaceSelection, WorkspaceView } from '@flowmate/contracts';
import { WorkspaceContextSchema } from '../../../../packages/contracts/src/workspace.ts';
import type { AssistantThinkingLevel, DesktopInvoiceFormRunRequest, DesktopSessionInputRequest, InvoiceCandidateOperationQuery, InvoiceFormApplicationReceipt, InvoiceFormDraft, SaveInvoiceCandidateResponse, SessionInputSnapshot } from '@flowmate/contracts';
import { applyInvoiceForm, bindInvoiceFormRun, cancelInvoiceFormRun, createInvoiceFormState, editInvoiceForm, invalidateInvoiceForm,
  invoiceHeaderFields, invoiceLineFields, queryInvoiceFormApplication, type InvoiceFormState } from './invoice-form.ts';
import type { AgentRunEvent, AgentRunSnapshot, BusinessEventSnapshot, CandidateJobDetail, CandidateSummary, DesktopEvent, DesktopState, DocumentOriginalImage, DocumentSnapshot, InvoiceToolOutput, JobSnapshot, ModelCatalogProvider, ModelProfile, ProductSettings, RunSnapshot, RuntimeState, SessionCursor, SessionMessageView, SessionSnapshot, WorkspaceChange, WorkspaceSnapshot } from '@flowmate/contracts';
import { applyMessageUpsert, mergeSavedHistory, messageViewsForDisplay, type MessageViewState } from './message-state.ts';
import { ResourcePage } from './prompt.tsx';
import { PromptOptimizer } from './prompt-optimizer.tsx';
import { ExtensionsPage } from './extensions.tsx';
import { InputCommands } from './input-commands.tsx';
import { Subagents } from './subagents.tsx';
import { ActivityPage } from './activity.tsx';
import { WorkspacePage, InvoiceFieldDetails } from './workspace.tsx';
import { SessionDetails, type ContextBasis } from './session-details.tsx';
import { hasNewContextEvents } from './context-state.ts';
import { createWorkspaceState, beginWorkspaceRequest, acceptWorkspaceSnapshot, failWorkspaceRequest,
  resetWorkspaceHost, sameWorkspaceBasis, sameWorkspaceSelection, selectionLabel, invoiceFieldLabels, workspaceReady, readWorkspaceFocus, saveWorkspaceFocus, type WorkspaceState } from './workspace-state.ts';
import { createEventView, bindEventSubscription, applyEventWake, applyEventRead, eventReadRequest,
  selectEventSegment, retryEventPrefix, enqueueEventRead, drainEventReadQueue, type EventViewState } from './event-state.ts';
import type { RuntimeEventsWake, RuntimeToolView } from '@flowmate/contracts';

type Page = 'conversation' | 'workspace' | 'workspace-detail' | 'tasks' | 'chats' | 'research' | 'personal' | 'activity' | 'models' | 'evaluation' | 'settings' | 'prompts' | 'skills' | 'extensions';
const pageLabels: Record<Page, string> = {
  conversation: '对话', workspace: '发票', 'workspace-detail': '工作区', tasks: '处理历史', chats: '会话', research: '深度研究', personal: '发票事项',
  activity: '活动记录', models: '模型', evaluation: '评测', settings: '设置', prompts: '提示词', skills: '技能', extensions: '扩展',
};
const thinkingLabels: Record<AssistantThinkingLevel, string> = {
  off: '关闭', minimal: '最低', low: '低', medium: '中', high: '高', xhigh: '很高', max: '最高',
};
const settingsLabels: Record<string, string> = { General: '常规', LLM: '模型', Connections: '连接', Skills: '技能', Performance: '性能' };

function NavigationIcon({ name }: { name: Exclude<Page, 'conversation'> | 'new-chat' }) {
  const paths = {
    'new-chat': 'M12 5v14M5 12h14',
    workspace: 'M6 3h12v18l-3-2-3 2-3-2-3 2V3Zm3 5h6m-6 4h6',
    'workspace-detail': 'M3 4h18v16H3V4Zm6 0v16m0-10h12',
    tasks: 'M4 6h16M4 12h10M4 18h10m3-5 4 4-4 4',
    chats: 'M4 4h16v12H9l-5 4V4Zm4 5h8m-8 3h5',
    research: 'M10.5 3a7.5 7.5 0 1 0 0 15 7.5 7.5 0 0 0 0-15Zm5.5 13 5 5',
    personal: 'M12 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM5 21v-3a7 7 0 0 1 14 0v3M5 21h14',
    activity: 'M3 12h4l3-8 4 16 3-8h4',
    models: 'm12 3 9 5-9 5-9-5 9-5Zm-9 9 9 5 9-5M3 16l9 5 9-5',
    evaluation: 'M4 4h16v16H4V4Zm4 12v-4m4 4V8m4 8v-6',
    prompts: 'M5 4h14v16H5V4Zm4 5h6m-6 4h6m-6 4h3',
    skills: 'm12 3 2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5L12 3Z',
    extensions: 'M4 4h6v6H4V4Zm10 0h6v6h-6V4ZM4 14h6v6H4v-6Zm13 0v6m-3-3h6',
    settings: 'm9 3-.5 3-2 1-3-.5L2 10l2.5 2L4 15l2.5 2 2.5-1 2 2 .5 3h4l.5-3 2-1 3 .5L22 14l-2.5-2L20 9l-2.5-2-2.5 1-2-2-.5-3H9Zm3 6a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z',
  };
  return <svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor"
    strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d={paths[name]} /></svg>;
}
type EventObservation = { view: EventViewState; wanted: boolean; opening: boolean; through?: number;
  pendingWake: RuntimeEventsWake | null; snapshot: RunSnapshot | null; tools: readonly RuntimeToolView[];
  nextToolId: number | null; toolsExpanded: boolean; toolsLoading: boolean;
  snapshotError: boolean; toolsError: boolean; toolsVerified: boolean };
type Notice = { tone: 'good' | 'bad' | 'info'; message: string } | null;
type ProfileDraft = { displayName: string; theme: 'system' | 'light' | 'dark' };
const runtimeLimitFields = [
  { key: 'maxModelCalls', label: '模型请求数', ...RUNTIME_CONFIG.ranges.maxModelCalls },
  { key: 'maxToolCalls', label: '工具调用数', ...RUNTIME_CONFIG.ranges.maxToolCalls },
  { key: 'toolTimeoutMs', label: '单次工具时限（毫秒）', ...RUNTIME_CONFIG.ranges.toolTimeoutMs },
  { key: 'timeoutMs', label: '请求总时限（毫秒）', ...RUNTIME_CONFIG.ranges.timeoutMs },
  { key: 'stopGraceMs', label: '停止等待时限（毫秒）', ...RUNTIME_CONFIG.ranges.stopGraceMs },
] as const;
type RuntimeLimitDraft = Record<(typeof runtimeLimitFields)[number]['key'], string>;
function runtimeLimitsDraft(value: RuntimeRequestOverrides): RuntimeLimitDraft {
  return Object.fromEntries(runtimeLimitFields.map(({ key }) => [key, String((key === 'timeoutMs' || key === 'stopGraceMs'
    ? value[key] : value.budget?.[key]) ?? '')])) as RuntimeLimitDraft;
}
function parseRuntimeLimits(value: RuntimeLimitDraft) {
  const numbers = Object.fromEntries(runtimeLimitFields.filter(({ key }) => value[key].trim() !== '').map(({ key }) => [key, Number(value[key])]));
  const { timeoutMs, stopGraceMs, ...budget } = numbers;
  return RuntimeRequestOverridesSchema.safeParse({ ...(Object.keys(budget).length ? { budget } : {}),
    ...(timeoutMs === undefined ? {} : { timeoutMs }), ...(stopGraceMs === undefined ? {} : { stopGraceMs }) });
}
function RuntimeLimitFields({ value, onChange, prefix, disabled }: { value: RuntimeLimitDraft;
  onChange(value: RuntimeLimitDraft): void; prefix: string; disabled?: boolean }) {
  return <div className="runtime-limit-fields">{runtimeLimitFields.map(({ key, label, min, max }) => <label className="field" key={key}>
    <span>{prefix} {label}</span><input type="number" min={min} max={max} step={1} value={value[key]} disabled={disabled}
      placeholder={`${min}–${max}`} onChange={event => onChange({ ...value, [key]: event.target.value })} />
  </label>)}</div>;
}
type ChatTurn = {
  id: string;
  sessionId: number;
  runId: number | null;
  prompt: string;
  response: string | null;
  error: string | null;
  status: 'sending' | 'completed' | 'failed' | 'cancelled';
  progress?: string | null;
  clientSequence?: number;
  inputId?: number;
};
type RunFeedback = { runId: number; status: 'completed' | 'failed' | 'cancelled'; error: string | null; limits?: string };

function emptyMessageState(sessionId: number): MessageViewState {
  return { sessionId, byEntryId: new Map(), liveByRun: new Map(), lastSequenceByMessage: new Map(),
    aliases: new Map(), highestSeenSequenceByRun: new Map(), closedRuns: new Set() };
}

function newId(): string { return crypto.randomUUID().replaceAll('-', ''); }

function sameInputWorkspace(expected: DesktopSessionInputRequest['workspace'], saved: SessionInputSnapshot['content']['workspaceContext']): boolean {
  if (expected === undefined || saved === null) return expected === undefined && saved === null;
  return expected.sessionId === saved.sessionId && expected.revision === saved.revision && expected.jobId === saved.jobId
    && (expected.documentRef === null || saved.documentRef === null ? expected.documentRef === saved.documentRef
      : expected.documentRef.id === saved.documentRef.id && expected.documentRef.version === saved.documentRef.version)
    && (expected.candidateRef === null || saved.candidateRef === null ? expected.candidateRef === saved.candidateRef
      : expected.candidateRef.id === saved.candidateRef.id && expected.candidateRef.sequence === saved.candidateRef.sequence);
}

async function identifyOriginalInput(original: DesktopSessionInputRequest, saved: SessionInputSnapshot): Promise<'same' | 'conflict' | 'unknown'> {
  if (original.sessionId !== saved.sessionId || original.clientSequence !== saved.clientSequence) return 'unknown';
  if (original.mode !== saved.mode) return 'conflict';
  if (original.mode === 'prompt') {
    if (saved.content.version !== 2 || !saved.content.desktopRequestIdentity) return 'unknown';
    try {
      return serializeDesktopPromptRequest(original, saved.content.requestIdentityVersion) === saved.content.desktopRequestIdentity ? 'same' : 'conflict';
    } catch { return 'unknown'; }
  }
  if (saved.content.version !== 2) return 'unknown';
  return original.runId === saved.runId && original.text === saved.content.text && sameInputWorkspace(original.workspace, saved.content.workspaceContext)
    ? 'same' : 'conflict';
}
function chatTitle(title: string): string { return title === 'New Session' ? '新建对话' : title; }

function blankModel(): ModelProfile {
  return { id: newId(), credentialRef: newId(), name: '常用模型', kind: 'catalog', providerId: null,
    baseUrl: '', model: '', api: '', contextWindow: null, maxTokens: null, reasoning: false };
}

function errorMessage(value: unknown): string {
  if (value && typeof value === 'object' && 'error' in value) {
    const error = (value as { error?: { message?: unknown; code?: unknown; category?: unknown } }).error;
    if (error?.code === 'agent_goal_not_met') return '无法确认处理结果，可到处理历史查看已保存内容。';
    if (error?.code === 'agent_model_call_budget') return '助手达到请求上限，可到处理历史查看已有结果。';
    if (error?.code === 'operation_result_unknown') return '操作结果待确认，请先检查原回执。';
    if (error?.code === 'resource_dependency_missing') return '所选技能缺少当前任务需要的工具，请检查技能配置。';
    if (error?.code === 'agent_thinking_level_unsupported') return '此模型不支持所选思考强度，请更换档位后再试。';
    if (error?.code === 'tool_budget_exceeded') return '助手达到操作上限，可到处理历史查看已有结果。';
    if (error?.code === 'session_scope_revoked') return '此发票的模型访问权限已撤销，请新建对话。';
    if (error?.code === 'state_conflict') return '发票内容发生变化，请重新核对后发送。';
    if (error?.code === 'workspace_recovery_blocked') return '无法恢复工作区，请检查已保存发票材料的访问权限后刷新。';
    if (error && typeof error.message === 'string' && /[\u3400-\u9fff]/u.test(error.message)) return error.message;
    if (error?.category === 'provider') return '模型请求失败，请检查连接与模型设置。';
    if (error?.category === 'storage') return '无法保存更改，请重试。';
    if (error?.category === 'input') return '无法处理请求，请检查选中的资料和消息。';
    if (error?.category === 'session') return '此会话无法继续，请新建对话。';
  }
  return '操作未完成，请重试。';
}

function runtimeMessage(state: RuntimeState | null, readFailed: boolean, hostReady: boolean): string {
  if (!hostReady) return '工作台尚未连接，暂时无法发送请求。';
  if (readFailed) return '运行状态待确认，请重新检查后再发送。';
  if (!state) return '正在检查运行状态…';
  if (state.blocked) return '上一次请求的停止或保存结果待确认，请先检查状态。';
  if (state.active) return '已有请求正在处理，完成后可以发送新消息。';
  return '可以发送新消息。';
}

export function App() {
  const [initialFocus] = useState(() => readWorkspaceFocus(localStorage));
  const [page, setPage] = useState<Page>(initialFocus?.page ?? 'conversation');
  const [personalMode, setPersonalMode] = useState<'local' | 'cloud'>('cloud');
  const pageRef = useRef(page); pageRef.current = page;
  const [focusRestored, setFocusRestored] = useState(false);
  const [settingsTab, setSettingsTab] = useState('General');
  const [state, setState] = useState<DesktopState | null>(null);
  const [evaluationView, setEvaluationView] = useState(createEvaluationView);
  const [evaluationTraceTarget, setEvaluationTraceTarget] = useState<{ runId: number; sessionId: number | null } | null>(null);
  const evaluationViewRef = useRef(evaluationView);
  function receiveEvaluationControl(control: EvaluationControlState, revision: number) {
    const next = applyEvaluationControl(evaluationViewRef.current, control, revision);
    evaluationViewRef.current = next; setEvaluationView(next);
  }
  async function stopEvaluation() {
    const current = evaluationViewRef.current, batchId = current.control?.batchId;
    if (!batchId) return;
    try {
      const result = await window.flowmate.cancelEvaluation({ batchId });
      if (result.ok) receiveEvaluationControl(result.data, current.revision);
      else setNotice({ tone: 'bad', message: errorMessage(result) });
    } catch { setNotice({ tone: 'bad', message: '无法确认是否停止，请检查原评测批次。' }); }
  }
  const [runtimeState, setRuntimeState] = useState<RuntimeState | null>(null);
  const [runtimeReadFailed, setRuntimeReadFailed] = useState(false);
  const [draft, setDraft] = useState<ModelProfile>(blankModel);
  const [catalog, setCatalog] = useState<readonly ModelCatalogProvider[]>([]);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [profileDraft, setProfileDraft] = useState<ProfileDraft>({ displayName: 'Local user', theme: 'system' });
  const [researchPreferencesDraft, setResearchPreferencesDraft] = useState('');
  const [selectedModelId, setSelectedModelId] = useState<string | null>(null);
  const [assistantModelChoiceId, setAssistantModelChoiceId] = useState<string | null>(null);
  const [assistantThinking, setAssistantThinking] = useState<AssistantThinkingLevel | undefined>();
  const [assistantModelNotice, setAssistantModelNotice] = useState<string | null>(null);
  const [assistantPreparing, setAssistantPreparing] = useState(false);
  const assistantPreparingRef = useRef(false);
  const [apiKey, setApiKey] = useState('');
  const [chatInput, setChatInput] = useState('');
  const [workingDirectory, setWorkingDirectory] = useState('');
  const [diagnostics, setDiagnostics] = useState<DiagnosticsSnapshot | null>(null);
  const [diagnosticsError, setDiagnosticsError] = useState<string | null>(null);
  const [diagnosticsBusy, setDiagnosticsBusy] = useState<'refresh' | 'export' | 'recheck' | null>(null);
  const [activationBusy, setActivationBusy] = useState<'prepare' | 'enable' | 'query' | null>(null);
  const [activationView, setActivationView] = useState<BackgroundServiceActivationView | null>(null);
  const activationRequest = useRef<BackgroundServiceEnableRequest | null>(null);
  const [chatTurns, setChatTurns] = useState<ChatTurn[]>([]);
  const [messageState, setMessageState] = useState<MessageViewState | null>(null);
  const [messageCursor, setMessageCursor] = useState<string | null>(null);
  const [inputReadError, setInputReadError] = useState<string | null>(null);
  const [queuedInputCount, setQueuedInputCount] = useState(0);
  const [inputSubmitting, setInputSubmitting] = useState(false);
  const [unknownInput, setUnknownInput] = useState<{ sessionId: number; clientSequence: number } | null>(null);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [runFeedbacks, setRunFeedbacks] = useState<RunFeedback[]>([]);
  const [sessions, setSessions] = useState<SessionSnapshot[]>([]);
  const [sidebarRenameId, setSidebarRenameId] = useState<number | null>(null);
  const [sidebarRenameTitle, setSidebarRenameTitle] = useState('');
  const [selectedSessionId, setSelectedSessionId] = useState<number | null>(null);
  const [researchTask, setResearchTask] = useState<ResearchTask | null>(null);
  const [researchRestoreError, setResearchRestoreError] = useState<string | null>(null);
  const [researchSessionLoading, setResearchSessionLoading] = useState(false);
  const [selectedSession, setSelectedSession] = useState<SessionSnapshot | null>(null);
  const [sessionDetails, setSessionDetails] = useState<{ sessionId: number; basis: ContextBasis | null; token: number; initialRunId?: number | null; initialSnapshotId?: number } | null>(null);
  const [contextRefresh, setContextRefresh] = useState(0);
  const [contextSourceError, setContextSourceError] = useState<string | null>(null);
  const contextNavigation = useRef(0);
  const contextTarget = useRef<{ sessionId: number; runId: number | null } | null>(null);
  const [workspace, setWorkspace] = useState<WorkspaceSnapshot | null>(null);
  const [workspaceState, setWorkspaceState] = useState(createWorkspaceState);
  const [workspacePending, setWorkspacePending] = useState(0);
  const [workspaceCandidate, setWorkspaceCandidate] = useState<CandidateJobDetail | null>(null);
  const [workspaceCandidateLoading, setWorkspaceCandidateLoading] = useState(false);
  const [workspaceCandidateError, setWorkspaceCandidateError] = useState<string | null>(null);
  const [documents, setDocuments] = useState<DocumentSnapshot[]>([]);
  const [historicalDocuments, setHistoricalDocuments] = useState<Record<number, DocumentSnapshot>>({});
  const [historicalInvoice, setHistoricalInvoice] = useState<DocumentSnapshot | null>(null);
  const [historicalInvoiceView, setHistoricalInvoiceView] = useState<'original' | 'parsed' | 'candidate'>('original');
  const [historicalJobs, setHistoricalJobs] = useState<Record<number, JobSnapshot>>({});
  const [jobs, setJobs] = useState<JobSnapshot[]>([]);
  const [historyJobId, setHistoryJobId] = useState<number | null>(null);
  const [hidingDocumentId, setHidingDocumentId] = useState<number | null>(null);
  const [candidateSummaries, setCandidateSummaries] = useState<CandidateSummary[]>([]);
  const [candidateDetail, setCandidateDetail] = useState<CandidateJobDetail | null>(null);
  const [sourceReview, setSourceReview] = useState<{ source: SourceRef; text: string | null; loading: boolean; error: string | null } | null>(null);
  const sourceReviewGeneration = useRef(0);
  const [invoiceForm, setInvoiceForm] = useState<InvoiceFormState | null>(null);
  const [formFeedback, setFormFeedback] = useState('');
  const [formPreparing, setFormPreparing] = useState(false);
  const [formLeavePrompt, setFormLeavePrompt] = useState(false);
  const [formSubmitting, setFormSubmitting] = useState(false);
  const [formOutcomeUnknown, setFormOutcomeUnknown] = useState(false);
  const [humanOperationUnknown, setHumanOperationUnknown] = useState(false);
  const [rejectPrompt, setRejectPrompt] = useState(false);
  const [rejectReason, setRejectReason] = useState('');
  const [personalReview, setPersonalReview] = useState<PersonalReviewTarget | null>(() => {
    const saved = readPersonalDraft(localStorage); return saved.ok ? saved.data.review?.target ?? null : null;
  });
  const [activity, setActivity] = useState<BusinessEventSnapshot[]>([]);
  const [parsedPage, setParsedPage] = useState<InvoiceToolOutput<'read_invoice_document'> | null>(null);
  const [originalImage, setOriginalImage] = useState<DocumentOriginalImage | null>(null);
  const [materialLoading, setMaterialLoading] = useState(false);
  const [materialError, setMaterialError] = useState<string | null>(null);
  const [parsedIndex, setParsedIndex] = useState<InvoiceToolOutput<'list_invoice_pages'> | null>(null);
  const [localWorkspaceView, setLocalWorkspaceView] = useState<WorkspaceView | null>(null);
  const [taskGoal, setTaskGoal] = useState('');
  const [goalMode, setGoalMode] = useState<'answer' | 'save-candidate'>('answer');
  const [runtimeDefaultsDraft, setRuntimeDefaultsDraft] = useState(() => runtimeLimitsDraft({}));
  const [activeAgentRunId, setActiveAgentRunId] = useState<number | null>(null);
  const [activeAgentSessionId, setActiveAgentSessionId] = useState<number | null>(null);
  const [activeRunModel, setActiveRunModel] = useState<{ id: string; name: string; model: string } | null>(null);
  const [sessionCursor, setSessionCursor] = useState<SessionCursor | null>(null);
  const [runCursor, setRunCursor] = useState<number | null>(null);
  const [sessionLoading, setSessionLoading] = useState(false);
  const [sessionMutating, setSessionMutating] = useState(false);
  const [revokingAccess, setRevokingAccess] = useState(false);
  const chatPresentation = page === 'conversation' ? 'main' : 'sidebar';
  const [navOpen, setNavOpen] = useState(false);
  const panels = usePanelLayout(navOpen);
  const [run, setRun] = useState<RunSnapshot | null>(null);
  const [runId, setRunId] = useState<number | null>(null);
  const [activeRequestId, setActiveRequestId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [cancelPending, setCancelPending] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);
  const [activityTarget, setActivityTarget] = useState<{ runId: number; sessionId: number | null } | null>(null);
  const [activityView, setActivityView] = useState<EventViewState | null>(null);
  const [activitySnapshot, setActivitySnapshot] = useState<RunSnapshot | null>(null);
  const [activityTools, setActivityTools] = useState<readonly RuntimeToolView[]>([]);
  const [activityToolCursor, setActivityToolCursor] = useState<number | null>(null);
  const [activityToolsLoading, setActivityToolsLoading] = useState(false);
  const [activitySnapshotError, setActivitySnapshotError] = useState(false);
  const [activityToolsError, setActivityToolsError] = useState(false);
  const [activityToolsVerified, setActivityToolsVerified] = useState(false);
  const activityTargetRef = useRef<typeof activityTarget>(null);
  const activityVisibleRef = useRef(false);
  const activityFocusedRef = useRef(!document.hidden && document.hasFocus());
  const eventObservations = useRef(new Map<number, EventObservation>());
  const eventReadQueue = useRef<string[]>([]);
  const eventReadBusy = useRef(false);
  const runtimeReadsInFlight = useRef(0);
  const eventReadTimer = useRef<number | null>(null);
  const eventViewGeneration = useRef(0);
  const eventCoordinatorAlive = useRef(true);
  const observedActiveRef = useRef<RuntimeState['active']>(null);
  const taskDetailsGeneration = useRef(0);
  const documentReadGeneration = useRef(0);
  const historyJobIdRef = useRef<number | null>(null);
  useEffect(() => {
    let active = true;
    void window.flowmate.listModelCatalog().then((result) => {
      if (!active) return;
      if (result.ok) {
        setCatalog(result.data);
        setCatalogError(result.data.length ? null : '暂无可用的模型供应商，请重新加载。');
      } else setCatalogError(errorMessage(result));
    }).catch(() => {
      if (active) setCatalogError('无法加载模型供应商，请重试。');
    }).finally(() => {
      if (active) setCatalogLoading(false);
    });
    return () => { active = false; };
  }, []);
  const latestFinished = useRef(new Map<string, Extract<DesktopEvent, { type: 'provider_finished' }>>());
  const connectionStarting = useRef(false);
  const activeRequestIdRef = useRef<string | null>(null);
  const activeChatTurnId = useRef<string | null>(null);
  const activeChatSessionId = useRef<number | null>(null);
  const chatDrafts = useRef(new Map<string, string>());
  const chatInputRef = useRef('');
  const eventSequences = useRef(new Map<number, number>());
  const messageStates = useRef(new Map<number, MessageViewState>());
  const messageCursors = useRef(new Map<number, string | null>());
  const inputReads = useRef(new Map<number, { epoch: number; selection: number; pending: boolean; promise: Promise<void> }>());
  const unknownInputs = useRef(new Map<number, DesktopSessionInputRequest & { submittedDraft?: string }>());
  const inputSubmittingRef = useRef(false);
  const historyPositions = useRef(new Map<number, HistoryCommitState>());
  const historyForkRequests = useRef(new Map<number, ForkSessionRequest>());
  const nativeSessionIds = useRef(new Map<number, string>());
  const knownRunSessions = useRef(new Map<number, number>());
  const historyQueries = useRef(new Map<number, { epoch: number; selection: number; refreshPending: boolean; beforeEntryId?: string }>());
  const activeAgentRunIdRef = useRef<number | null>(null);
  const agentStopRequested = useRef(false);
  const selectedSessionIdRef = useRef<number | null>(null);
  const workspaceRef = useRef<WorkspaceSnapshot | null>(null);
  const workspaceStateRef = useRef(createWorkspaceState());
  const workspacePendingRef = useRef(0);
  const workspaceToken = useRef(0);
  const workspaceHostEpoch = useRef(0);
  const workspaceCandidateGeneration = useRef(0);
  const materialReadLease = useRef<{ generation: number; epoch: number; token: number } | null>(null);
  const candidateReadLease = useRef<{ generation: number; epoch: number; token: number } | null>(null);
  const workspaceDetailsToReload = useRef({ material: false, candidate: false });
  const workspaceChanges = useRef<Promise<void>>(Promise.resolve());
  const sessionCursorRef = useRef<SessionCursor | null>(null);
  const sessionLoadSequence = useRef(0);
  const allowInitialSessionSelection = useRef(true);
  const focusComposerWhenReady = useRef(false);
  const chatComposerRef = useRef<HTMLTextAreaElement | null>(null);
  const navToggleRef = useRef<HTMLButtonElement | null>(null);
  const latestAgentFinished = useRef(new Map<number, Extract<AgentRunEvent, { type: 'run_finished' }>>());
  const chatTranscriptRef = useRef<HTMLDivElement | null>(null);
  const revisionLoaded = useRef<number | null>(null);
  const runtimeQuerySequence = useRef(0);
  const hostStateSequence = useRef(0);
  const settingsRevision = useRef(-1);
  const hostReadyRef = useRef(false);
  const invoiceFormRef = useRef<InvoiceFormState | null>(null);
  const pendingFill = useRef<DesktopInvoiceFormRunRequest | null>(null);
  const pendingPersonalFill = useRef<{ formInstanceId: string; workId: number; itemId: number } | null>(null);
  const formLastCall = useRef<{ runId: number; toolCallId: number } | null>(null);
  const formLeaveResolve = useRef<((leave: boolean) => void) | null>(null);
  const candidateQuerySequence = useRef(0);

  function publishEventObservation(observation: EventObservation) {
    if (!eventCoordinatorAlive.current || activityTargetRef.current?.runId !== observation.view.runId) return;
    setActivityView(observation.view); setActivitySnapshot(observation.snapshot); setActivityTools(observation.tools);
    setActivityToolCursor(observation.nextToolId); setActivityToolsLoading(observation.toolsLoading);
    setActivitySnapshotError(observation.snapshotError); setActivityToolsError(observation.toolsError);
    setActivityToolsVerified(observation.toolsVerified);
  }
  function queueEventRead(observation: EventObservation) {
    const id = observation.view.subscriptionId;
    if (!id || !observation.wanted || !hostReadyRef.current || !eventCoordinatorAlive.current) return;
    eventReadQueue.current = enqueueEventRead(eventReadQueue.current, id);
    void drainEventReads();
  }
  async function drainEventReads() {
    if (eventReadBusy.current) return;
    eventReadBusy.current = true;
    try {
      await drainEventReadQueue(() => eventReadQueue.current.shift(),
        () => eventCoordinatorAlive.current && hostReadyRef.current, async id => {
        const observation = [...eventObservations.current.values()].find(item => item.view.subscriptionId === id && item.wanted);
        if (!observation) return;
        const generation = observation.view.generation;
        const request = eventReadRequest(observation.view, observation.through);
        try {
          const [result, snapshot, tools] = await Promise.all([
            window.flowmate.queryRuntimeEvents(request), window.flowmate.queryRun(request.runId),
            window.flowmate.listRunToolCalls({ runId: request.runId, sessionId: request.sessionId, limit: 50 }),
          ]);
          if (!observation.wanted || generation !== observation.view.generation || observation.view.subscriptionId !== id) return;
          const previousView = observation.view;
          observation.view = applyEventRead(observation.view, result, request, generation);
          if (contextTarget.current && hasNewContextEvents(previousView, observation.view, contextTarget.current)) setContextRefresh(value => value + 1);
          observation.snapshotError = !snapshot.ok || snapshot.data.runId !== request.runId || snapshot.data.sessionId !== request.sessionId;
          if (snapshot.ok && !observation.snapshotError) observation.snapshot = snapshot.data;
          observation.toolsError = !tools.ok;
          if (tools.ok) {
            observation.toolsVerified = true;
            const byId = new Map(observation.tools.map(tool => [tool.toolCallId, tool]));
            for (const tool of tools.data.items) byId.set(tool.toolCallId, tool);
            observation.tools = [...byId.values()].sort((a, b) => b.toolCallId - a.toolCallId);
            if (!observation.toolsExpanded) observation.nextToolId = tools.data.nextBeforeId;
          }
          publishEventObservation(observation);
          if (!result.ok && result.error.code === 'event_subscription_invalid') {
            observation.view = { ...observation.view, subscriptionId: null };
            observation.through = undefined;
            void openEventObservation(observation);
          } else if (result.ok && !observation.view.error) {
            const completedHandoff = observation.through !== undefined && !result.data.hasMore;
            if (completedHandoff) observation.through = undefined;
            if (completedHandoff || observation.view.needsRefresh) {
              // One page per FIFO round. A hot request goes behind other waiting observations.
              eventReadQueue.current = enqueueEventRead(eventReadQueue.current, id);
            }
          }
        } catch {
          if (generation !== observation.view.generation) return;
          observation.view = { ...observation.view, error: { code: 'storage_read_failed', category: 'storage',
            message: '无法读取活动记录，请刷新后重试。', retryable: true }, needsRefresh: false };
          observation.snapshotError = true; observation.toolsError = true;
          publishEventObservation(observation);
        }
      });
    } finally { eventReadBusy.current = false; }
  }
  async function openEventObservation(observation: EventObservation) {
    if (observation.opening || observation.view.subscriptionId || !observation.wanted || !hostReadyRef.current) return;
    observation.opening = true;
    const generation = ++eventViewGeneration.current;
    observation.view = { ...observation.view, generation };
    try {
      const opened = await window.flowmate.subscribeRuntimeEvents({ runId: observation.view.runId,
        sessionId: observation.view.sessionId, cursor: observation.view.cursor });
      if (!observation.wanted || generation !== observation.view.generation || !eventCoordinatorAlive.current) {
        if (opened.ok) await window.flowmate.unsubscribeRuntimeEvents(opened.data.subscriptionId).catch(() => {});
        return;
      }
      if (!opened.ok) { observation.view = { ...observation.view, error: opened.error, needsRefresh: false }; publishEventObservation(observation); return; }
      observation.view = bindEventSubscription(observation.view, opened.data, generation);
      observation.through = opened.data.highWatermark;
      if (observation.pendingWake) observation.view = applyEventWake(observation.view, observation.pendingWake, generation);
      observation.pendingWake = null;
      publishEventObservation(observation); queueEventRead(observation);
    } catch {
      if (generation === observation.view.generation) {
        observation.view = { ...observation.view, error: { code: 'storage_read_failed', category: 'storage',
          retryable: true, message: '活动记录不可用，请刷新后重试。' }, needsRefresh: false };
        publishEventObservation(observation);
      }
    } finally {
      if (generation === observation.view.generation) observation.opening = false;
    }
  }
  function releaseEventObservation(observation: EventObservation) {
    const id = observation.view.subscriptionId;
    observation.wanted = false; observation.opening = false;
    observation.view = { ...observation.view, generation: ++eventViewGeneration.current, subscriptionId: null };
    observation.pendingWake = null; observation.through = undefined;
    if (id) { eventReadQueue.current = eventReadQueue.current.filter(item => item !== id);
      void window.flowmate.unsubscribeRuntimeEvents(id).catch(() => {}); }
  }
  function reconcileEventObservations() {
    const wanted = new Map<number, number | null>();
    if (hostReadyRef.current && eventCoordinatorAlive.current) {
      if (observedActiveRef.current && observedActiveRef.current.kind !== 'compaction')
        wanted.set(observedActiveRef.current.runId, observedActiveRef.current.sessionId);
      if (activityVisibleRef.current && activityFocusedRef.current && activityTargetRef.current)
        wanted.set(activityTargetRef.current.runId, activityTargetRef.current.sessionId);
    }
    for (const observation of eventObservations.current.values()) if (!wanted.has(observation.view.runId) && observation.wanted) releaseEventObservation(observation);
    for (const [id, sessionId] of wanted) {
      let observation = eventObservations.current.get(id);
      if (!observation || observation.view.sessionId !== sessionId) {
        observation = { view: createEventView(id, sessionId, ++eventViewGeneration.current), wanted: true,
          opening: false, pendingWake: null, snapshot: null, tools: [], nextToolId: null, toolsExpanded: false, toolsLoading: false,
          snapshotError: false, toolsError: false, toolsVerified: false };
        eventObservations.current.set(id, observation);
      }
      observation.wanted = true;
      publishEventObservation(observation);
      if (observation.view.subscriptionId) queueEventRead(observation); else void openEventObservation(observation);
    }
    if (wanted.size && eventReadTimer.current === null) eventReadTimer.current = window.setInterval(pollEventObservations, 2000);
    else if (!wanted.size && eventReadTimer.current !== null) { window.clearInterval(eventReadTimer.current); eventReadTimer.current = null; }
  }
  function observeActivity(runId: number, sessionId: number | null) {
    const target = { runId, sessionId };
    taskDetailsGeneration.current++;
    activityTargetRef.current = target; setActivityTarget(target);
    setActivityView(null); setActivitySnapshot(null); setActivityTools([]);
    setActivityToolCursor(null); setActivityToolsLoading(false);
    setActivitySnapshotError(false); setActivityToolsError(false); setActivityToolsVerified(false);
    reconcileEventObservations();
  }
  function clearActivityObservation() {
    taskDetailsGeneration.current++;
    activityTargetRef.current = null; setActivityTarget(null);
    setActivityView(null); setActivitySnapshot(null); setActivityTools([]);
    setActivityToolCursor(null); setActivityToolsLoading(false);
    setActivitySnapshotError(false); setActivityToolsError(false); setActivityToolsVerified(false);
    reconcileEventObservations();
  }
  function refreshObservedActivity() {
    for (const observation of eventObservations.current.values()) if (observation.wanted) {
      observation.through = undefined;
    }
    reconcileEventObservations();
  }
  async function loadEarlierActivityTools() {
    const observation = activityTargetRef.current ? eventObservations.current.get(activityTargetRef.current.runId) : undefined;
    if (!observation || observation.toolsLoading || observation.nextToolId === null) return;
    const generation = observation.view.generation;
    observation.toolsLoading = true; publishEventObservation(observation);
    try {
      const result = await window.flowmate.listRunToolCalls({ runId: observation.view.runId, sessionId: observation.view.sessionId,
        beforeId: observation.nextToolId, limit: 50 });
      if (generation !== observation.view.generation) return;
      if (result.ok) {
        const byId = new Map(observation.tools.map(tool => [tool.toolCallId, tool]));
        for (const tool of result.data.items) byId.set(tool.toolCallId, tool);
        observation.tools = [...byId.values()].sort((a, b) => b.toolCallId - a.toolCallId);
        observation.nextToolId = result.data.nextBeforeId; observation.toolsExpanded = true;
      } else setNotice({ tone: 'bad', message: '无法读取较早的活动，当前位置已保留。' });
    } catch {
      if (generation === observation.view.generation) setNotice({ tone: 'bad', message: '无法读取较早的活动，请重试。' });
    } finally {
      observation.toolsLoading = false; if (generation === observation.view.generation) publishEventObservation(observation);
    }
  }
  function chooseActivitySegment(after: number | null) {
    const observation = activityTargetRef.current ? eventObservations.current.get(activityTargetRef.current.runId) : undefined;
    if (!observation) return;
    if (after === null && observation.view.error?.code === 'event_cursor_invalid') {
      const { runId, sessionId } = observation.view;
      releaseEventObservation(observation);
      observation.view = createEventView(runId, sessionId, ++eventViewGeneration.current);
      observation.wanted = true; publishEventObservation(observation); void openEventObservation(observation); return;
    }
    observation.view = after === null ? retryEventPrefix(observation.view) : selectEventSegment(observation.view, after);
    observation.through = undefined; publishEventObservation(observation); queueEventRead(observation);
  }
  useEffect(() => {
    activityVisibleRef.current = page === 'activity';
    if (runtimeState !== null) observedActiveRef.current = runtimeState.active;
    reconcileEventObservations();
  }, [page, activityTarget, runtimeState, state?.ready]);
  function pollEventObservations() {
      if (!hostReadyRef.current) return;
      for (const observation of eventObservations.current.values()) if (observation.wanted) {
        if (observation.view.subscriptionId) queueEventRead(observation); else void openEventObservation(observation);
      }
      if (observedActiveRef.current && runtimeReadsInFlight.current === 0) {
        runtimeReadsInFlight.current++;
        const generation = hostStateSequence.current;
        const sequence = ++runtimeQuerySequence.current;
        void window.flowmate.queryRuntimeState().then(result => {
          if (generation !== hostStateSequence.current || sequence !== runtimeQuerySequence.current || !eventCoordinatorAlive.current) return;
          if (result.ok) { setRuntimeState(result.data); setRuntimeReadFailed(false); }
          else setRuntimeReadFailed(true);
        }).catch(() => { if (generation === hostStateSequence.current && sequence === runtimeQuerySequence.current && eventCoordinatorAlive.current) setRuntimeReadFailed(true); })
          .finally(() => { runtimeReadsInFlight.current--; });
      }
  }
  useEffect(() => {
    eventCoordinatorAlive.current = true;
    const focus = () => { activityFocusedRef.current = !document.hidden && document.hasFocus();
      reconcileEventObservations(); };
    document.addEventListener('visibilitychange', focus);
    window.addEventListener('focus', focus); window.addEventListener('blur', focus);
    return () => {
      eventCoordinatorAlive.current = false;
      if (eventReadTimer.current !== null) { window.clearInterval(eventReadTimer.current); eventReadTimer.current = null; }
      document.removeEventListener('visibilitychange', focus); window.removeEventListener('focus', focus); window.removeEventListener('blur', focus);
      for (const observation of eventObservations.current.values()) releaseEventObservation(observation);
      eventReadQueue.current = [];
    };
  }, []);

  function receiveDesktopState(next: DesktopState): boolean {
    if (next.ready && next.settings.revision < settingsRevision.current) return false;
    if (hostReadyRef.current !== next.ready) {
      workspaceHostEpoch.current++;
      publishWorkspaceState(resetWorkspaceHost(workspaceStateRef.current, workspaceHostEpoch.current));
      documentReadGeneration.current++;
      candidateQuerySequence.current++;
      workspaceCandidateGeneration.current++;
      setMaterialLoading(false); setWorkspaceCandidateLoading(false);
    }
    settingsRevision.current = Math.max(settingsRevision.current, next.settings.revision);
    hostReadyRef.current = next.ready;
    if (!evaluationViewRef.current.control && next.evaluationControl) receiveEvaluationControl(next.evaluationControl, evaluationViewRef.current.revision);
    setState(current => current && next.settings.revision < current.settings.revision
      ? { ...next, settings: current.settings, modelCredentials: current.modelCredentials, evaluationCredentials: current.evaluationCredentials } : next);
    return true;
  }
  const formSubmittingRef = useRef(false);
  const lastHumanOperation = useRef<InvoiceCandidateOperationQuery | null>(null);

  function publishInvoiceForm(next: InvoiceFormState | null) {
    invoiceFormRef.current = next;
    setInvoiceForm(next);
    if (next) void window.flowmate.setInvoiceFormDirty(next.formInstanceId, next.dirty, next.revision);
  }

  async function discardForm() {
    const current = invoiceFormRef.current;
    if (current) {
      await window.flowmate.setInvoiceFormDirty(current.formInstanceId, false, current.revision);
      await window.flowmate.invalidateInvoiceFormTarget(current.formInstanceId);
    }
    pendingFill.current = null;
    pendingPersonalFill.current = null;
    formLastCall.current = null;
    publishInvoiceForm(null);
    setFormFeedback('');
    setFormOutcomeUnknown(false);
  }

  async function discardInvoiceChanges() {
    const form = invoiceFormRef.current;
    if (!form || formSubmittingRef.current || busy || formPreparing || humanOperationUnknown) return;
    const epoch = workspaceHostEpoch.current, token = workspaceStateRef.current.requestToken;
    const basis = workspaceRef.current, sequence = ++candidateQuerySequence.current;
    const currentPreview = () => epoch === workspaceHostEpoch.current && token === workspaceStateRef.current.requestToken
      && sequence === candidateQuerySequence.current && sameWorkspaceBasis(basis, workspaceRef.current) && hostReadyRef.current;
    setFormPreparing(true);
    try {
      await discardForm(); // Invalidate the old owner before registering another instance.
      if (!currentPreview()) return;
      const [current, runtime, detail] = await Promise.all([window.flowmate.readWorkspace(), window.flowmate.queryRuntimeState(),
        window.flowmate.queryJobCandidate({ jobId: form.basis.jobId, candidateId: form.basis.candidateId })]);
      if (!currentPreview()) return;
      if (detail.ok) setCandidateDetail(detail.data);
      if (!current.ok || !runtime.ok || !detail.ok || !hostReadyRef.current || current.data.invalidReferences.length
        || current.data.jobId !== form.basis.jobId || current.data.candidateRef?.id !== form.basis.candidateId
        || current.data.candidateRef.sequence !== form.basis.candidateSequence || current.data.documentRef?.id !== form.basis.documentRef.id
        || current.data.documentRef.version !== form.basis.documentRef.version || detail.data.candidate.status === 'accepted'
        || runtime.data.active !== null || runtime.data.blocked) {
        setNotice({ tone: 'info', message: '已放弃本地更改。已保存的结果仍可查看，请选择可编辑的结果继续。' });
        return;
      }
      acceptWorkspace(current.data);
      const next = await prepareInvoiceForm('edit', detail.data);
      if (next) setFormFeedback('已放弃本地更改，并重新打开已保存结果。');
      else setNotice({ tone: 'bad', message: '已放弃本地更改。已保存的结果仍可查看，暂时无法打开编辑表单。' });
    } finally { setFormPreparing(false); }
  }

  async function confirmFormLeave(): Promise<boolean> {
    if (!invoiceFormRef.current) return true;
    if (formSubmittingRef.current) return false;
    if (!invoiceFormRef.current?.dirty) { await discardForm(); return true; }
    if (formLeaveResolve.current) return false;
    setFormLeavePrompt(true);
    return new Promise(resolve => { formLeaveResolve.current = resolve; });
  }

  async function resolveFormLeave(leave: boolean) {
    if (leave) await discardForm();
    const resolve = formLeaveResolve.current; formLeaveResolve.current = null;
    setFormLeavePrompt(false); resolve?.(leave);
  }

  function setFormSubmission(value: boolean) { formSubmittingRef.current = value; setFormSubmitting(value); }

  useEffect(() => {
    const unsubscribe = window.flowmate.onInvoiceFormInspect((requestId, formInstanceId) => {
      const form = invoiceFormRef.current;
      if (!form || form.formInstanceId !== formInstanceId) { void window.flowmate.replyInvoiceFormInspect(requestId, null); return; }
      setFormSubmission(true);
      void window.flowmate.replyInvoiceFormInspect(requestId, { formInstanceId, revision: form.revision, dirty: form.dirty,
        valid: form.valid, basis: structuredClone(form.basis), draft: structuredClone(form.draft), lineOrigins: [...form.lineOrigins] });
    });
    const finished = window.flowmate.onInvoiceFormInspectFinished(unknownOperation => {
      setFormSubmission(false);
      if (unknownOperation) {
        lastHumanOperation.current = unknownOperation; setHumanOperationUnknown(true);
        setFormFeedback('关闭前的保存结果待确认，草稿已保留。请检查原回执。');
      }
    });
    return () => { unsubscribe(); finished(); };
  }, []);

  useEffect(() => window.flowmate.onInvoiceFormRequest((requestId, raw) => {
    const parsed = InvoiceFormBridgeRequestSchema.safeParse(raw);
    if (!parsed.success) return;
    const request = parsed.data;
    const stamp = new Date().toISOString();
    const unknown: InvoiceFormApplicationReceipt = { runId: request.runId, toolCallId: request.toolCallId,
      formInstanceId: request.target.formInstanceId, candidateId: request.candidateId,
      candidateSequence: request.candidateSequence, outcome: 'unknown', observedAt: stamp };
    let current = invoiceFormRef.current;
    let receipt: InvoiceFormApplicationReceipt | null = unknown;
    if (current?.formInstanceId === request.target.formInstanceId) {
      // Main has verified the actual committed Run and the owning frame before forwarding.
      const personal = pendingPersonalFill.current;
      const personalMatch = request.invoiceWork && personal?.formInstanceId === current.formInstanceId
        && request.invoiceWork.workId === personal.workId && request.invoiceWork.itemId === personal.itemId;
      if (request.operation === 'apply' && current.runId === null
        && (pendingFill.current?.target.formInstanceId === current.formInstanceId || personalMatch)) {
        const bound = bindInvoiceFormRun(current, request.runId);
        if (bound) { current = bound; publishInvoiceForm(bound); if (!personalMatch) trackFillRun(request.runId, request.sessionId); }
      }
      if (request.operation === 'query') receipt = queryInvoiceFormApplication(current, request, stamp);
      else {
        const result = applyInvoiceForm(current, request, stamp);
        receipt = result.receipt; publishInvoiceForm(result.state);
      }
      formLastCall.current = { runId: request.runId, toolCallId: request.toolCallId };
      showFormReceipt(receipt ?? unknown);
    }
    void window.flowmate.replyInvoiceFormRequest(requestId, receipt ?? unknown);
  }), []);

  function showFormReceipt(receipt: InvoiceFormApplicationReceipt) {
    setFormOutcomeUnknown(receipt.outcome === 'unknown');
    setFormFeedback(receipt.outcome === 'applied' ? '已填入表单，请在保存前核对。'
      : receipt.outcome === 'not_applied' ? '填表结果未写入。请核对当前表单后再试。'
      : '填表结果待确认，请先检查原状态。');
  }

  function trackFillRun(runId: number, sessionId: number) {
    knownRunSessions.current.set(runId, sessionId);
    if (latestAgentFinished.current.has(runId)) return;
    activeAgentRunIdRef.current = runId; activeChatSessionId.current = sessionId;
    setActiveAgentRunId(runId); setActiveAgentSessionId(sessionId); setRunId(runId); setBusy(true);
  }

  async function prepareInvoiceForm(purpose: 'fill' | 'edit' | 'personal-fill', detail = candidateDetail): Promise<InvoiceFormState | null> {
    if (!workspaceReady(workspaceStateRef.current) || workspacePendingRef.current) return null;
    const current = workspaceRef.current;
    const sequence = candidateQuerySequence.current, epoch = workspaceHostEpoch.current, token = workspaceStateRef.current.requestToken;
    if (!current?.documentRef || !current.jobId || !current.candidateRef || !detail
      || detail.candidate.candidateId !== current.candidateRef.id || detail.candidate.sequence !== current.candidateRef.sequence
      || detail.documentRef.id !== current.documentRef.id || detail.documentRef.version !== current.documentRef.version) return null;
    if (!await confirmFormLeave()) return null;
    if (sequence !== candidateQuerySequence.current || epoch !== workspaceHostEpoch.current || token !== workspaceStateRef.current.requestToken) return null;
    const expected = { revision: current.revision, sessionId: current.sessionId, documentRef: current.documentRef,
      jobId: current.jobId, candidateRef: current.candidateRef };
    const review = purpose === 'personal-fill' ? personalReview : null;
    let formSessionId = current.sessionId;
    if (purpose === 'personal-fill') {
      if (!review || review.jobId !== current.jobId || review.candidateRef?.id !== current.candidateRef.id
        || review.candidateRef.sequence !== current.candidateRef.sequence || review.documentRef.id !== current.documentRef.id
        || review.documentRef.version !== current.documentRef.version) return null;
      const work = await window.flowmate.invoiceWorks.get({ view: 'item', workId: review.workId, itemId: review.itemId, limit: 1 });
      if (!work.ok || work.data.view !== 'item' || work.data.work.status !== 'open' || work.data.item.disposition !== 'unresolved') {
        setNotice({ tone: 'bad', message: '原事项中的发票已不可用。' }); return null;
      }
      formSessionId = work.data.work.sessionId;
    }
    const target = await window.flowmate.registerInvoiceFormTarget({ purpose, workspace: expected, formRevision: 0,
      ...(review ? { personal: { workId: review.workId, itemId: review.itemId } } : {}) });
    if (!target.ok) { setNotice({ tone: 'bad', message: errorMessage(target) }); return null; }
    if (workspaceRef.current?.revision !== current.revision || !hostReadyRef.current || sequence !== candidateQuerySequence.current
      || epoch !== workspaceHostEpoch.current || token !== workspaceStateRef.current.requestToken) {
      await window.flowmate.invalidateInvoiceFormTarget(target.data.formInstanceId); return null;
    }
    const stored = StoredCandidateDraftSchema.safeParse({ fields: detail.candidate.fields, lines: detail.candidate.lines, notes: detail.candidate.notes });
    if (!stored.success) return null;
    const next = createInvoiceFormState({ formInstanceId: target.data.formInstanceId,
      basis: { sessionId: formSessionId, documentRef: current.documentRef, jobId: current.jobId,
        candidateId: current.candidateRef.id, candidateSequence: current.candidateRef.sequence },
      candidate: purpose === 'fill' || purpose === 'personal-fill' ? null : stored.data, editable: true });
    if (next && review) pendingPersonalFill.current = { formInstanceId: next.formInstanceId, workId: review.workId, itemId: review.itemId };
    publishInvoiceForm(next); return next;
  }

  async function beginPersonalInvoiceForm() {
    setFormPreparing(true);
    try {
      if (await prepareInvoiceForm('personal-fill')) setFormFeedback('表单已准备好。请返回发票事项，根据提示继续或保存补充材料。');
    } finally { setFormPreparing(false); }
  }

  async function beginEditInvoiceForm() {
    setFormPreparing(true);
    try { if (await prepareInvoiceForm('edit')) setFormFeedback('已打开本地草稿。请保存更改。'); }
    finally { setFormPreparing(false); }
  }

  async function fillInvoiceForm() {
    if (!persistedModel || !modelReady || busy || !workspaceReady(workspaceStateRef.current) || workspacePendingRef.current) return;
    setFormPreparing(true);
    try {
      const next = await prepareInvoiceForm('fill');
      const current = workspaceRef.current;
      if (!next || !current?.sessionId) return;
      const [session, ledger] = await Promise.all([window.flowmate.querySession(current.sessionId), window.flowmate.querySessionInput({ sessionId: current.sessionId })]);
      if (!session.ok || !ledger.ok || ledger.data.nextClientSequence === null) {
        setFormFeedback('填表请求待确认，请先检查状态。'); return;
      }
      nativeSessionIds.current.set(session.data.sessionId, session.data.nativeSessionId);
      const input: DesktopInvoiceFormRunRequest = { target: { formInstanceId: next.formInstanceId, expectedRevision: next.revision },
        clientSequence: ledger.data.nextClientSequence, modelId: persistedModel.id,
        workspace: { revision: current.revision, sessionId: current.sessionId, documentRef: current.documentRef, jobId: current.jobId, candidateRef: current.candidateRef } };
      pendingFill.current = input; setFormFeedback('正在准备填表结果。');
      const accepted = await window.flowmate.startInvoiceFormRun(input);
      if (!accepted.ok) {
        setFormOutcomeUnknown(accepted.error.code === 'operation_result_unknown');
        setFormFeedback(accepted.error.code === 'operation_result_unknown' ? '填表请求的提交结果待确认，请先检查原状态。' : errorMessage(accepted));
        if (accepted.error.code !== 'operation_result_unknown') pendingFill.current = null;
        void refreshRuntimeState(); return;
      }
      const form = invoiceFormRef.current;
      if (form?.formInstanceId === input.target.formInstanceId && form.runId === null) {
        const bound = bindInvoiceFormRun(form, accepted.data.runId); if (bound) publishInvoiceForm(bound);
      }
      trackFillRun(accepted.data.runId, accepted.data.sessionId); void refreshRuntimeState();
    } finally { setFormPreparing(false); }
  }

  async function checkFillStatus() {
    const call = formLastCall.current;
    if (call) {
      const receipt = await window.flowmate.queryInvoiceFormApplication(call);
      if (receipt.ok) showFormReceipt(receipt.data); else setFormFeedback(errorMessage(receipt));
    } else if (pendingFill.current) {
      const input = pendingFill.current;
      const result = await window.flowmate.querySessionInput({ sessionId: input.workspace.sessionId, clientSequence: input.clientSequence });
      if (result.ok && result.data.input?.runId) {
        const saved = result.data.input;
        const run = await window.flowmate.queryRun(saved.runId!);
        if (!run.ok) { setFormFeedback('无法核对原填表请求，草稿已保留。请稍后再查。'); return; }
        const target = InvoiceFormTargetSchema.safeParse(run.data.config.formTarget);
        const runWorkspace = WorkspaceContextSchema.safeParse(run.data.config.workspaceContext);
        if (saved.sessionId !== input.workspace.sessionId || saved.clientSequence !== input.clientSequence || saved.mode !== 'prompt'
          || saved.goalMode !== 'fill-form' || saved.content.version !== 2 || !sameInputWorkspace(input.workspace, saved.content.workspaceContext)
          || run.data.kind !== 'agent' || run.data.sessionId !== saved.sessionId || run.data.config.goalMode !== 'fill-form'
          || !runWorkspace.success || !sameInputWorkspace(input.workspace, runWorkspace.data)
          || !target.success || target.data.formInstanceId !== input.target.formInstanceId || target.data.expectedRevision !== input.target.expectedRevision) {
          setFormFeedback('上一次提交关联了其他表单。草稿已保留，请核对原填表请求。'); return;
        }
        const form = invoiceFormRef.current;
        if (form?.formInstanceId === input.target.formInstanceId && form.runId === null) {
          const bound = bindInvoiceFormRun(form, saved.runId!); if (bound) publishInvoiceForm(bound);
        }
        if (run.ok && (run.data.status === 'created' || run.data.status === 'running')) trackFillRun(saved.runId!, saved.sessionId);
        setFormFeedback('已找到原填表请求，表单写入结果仍待确认。');
        void refreshRuntimeState();
      } else setFormFeedback(result.ok ? '原填表请求的提交结果待确认。' : errorMessage(result));
    }
  }

  function changeInvoiceFormDraft(value: InvoiceFormDraft, lineOrigins?: InvoiceFormState['lineOrigins']) {
    if (formSubmittingRef.current) return;
    const current = invoiceFormRef.current; if (!current) return;
    const next = editInvoiceForm(current, value, lineOrigins); if (next) publishInvoiceForm(next);
  }

  async function saveInvoiceResult(): Promise<boolean> {
    const form = invoiceFormRef.current; const current = workspaceRef.current;
    if (!form?.valid || !current || formSubmittingRef.current || humanOperationUnknown) return false;
    const request = { operationRef: crypto.randomUUID(), jobId: form.basis.jobId, basedOnCandidateId: form.basis.candidateId,
      expectedCandidateId: form.basis.candidateId, expectedRevision: current.revision, draft: structuredClone(form.draft), lineOrigins: [...form.lineOrigins] };
    lastHumanOperation.current = { kind: 'save', request }; setFormSubmission(true);
    try {
      const result = await window.flowmate.saveInvoiceCandidate(request);
      if (!result.ok) { setHumanOperationUnknown(result.error.code === 'operation_result_unknown'); setFormFeedback(errorMessage(result)); return false; }
      await discardForm(); acceptWorkspace(result.data.workspace);
      const detail = await window.flowmate.queryJobCandidate({ jobId: request.jobId, candidateId: result.data.candidate.candidateId });
      const editor = detail.ok ? (setCandidateDetail(detail.data), await prepareInvoiceForm('edit', detail.data)) : null;
      const feedback = editor ? '结果已保存，等待复核。' : '结果已保存，暂时无法重新打开编辑表单。请重新选择该结果。';
      setFormFeedback(feedback); if (!editor) setNotice({ tone: 'info', message: feedback });
      await loadTaskDetails(request.jobId); await loadProductLists(); return true;
    } finally { setFormSubmission(false); }
  }

  async function decideInvoiceResult(kind: 'accept' | 'reject', reason?: string) {
    const form = invoiceFormRef.current; const current = workspaceRef.current;
    if (!form?.valid || form.dirty || waitingForPersonalForm(form) || !current || formSubmittingRef.current || humanOperationUnknown) return;
    if (kind === 'reject' && !reason?.trim()) { setRejectReason(''); setRejectPrompt(true); return; }
    setRejectPrompt(false);
    const base = { operationRef: crypto.randomUUID(), jobId: form.basis.jobId, candidateId: form.basis.candidateId,
      expectedCandidateId: form.basis.candidateId, expectedRevision: current.revision };
    const operation: InvoiceCandidateOperationQuery = kind === 'accept'
      ? { kind, request: { ...base, dirty: false } } : { kind, request: { ...base, reason: reason!.trim() } };
    let acceptanceReview: PersonalReviewTarget | null = null;
    if (operation.kind === 'accept' && personalReview && current.documentRef?.id === personalReview.documentRef.id
      && current.documentRef.version === personalReview.documentRef.version && (personalReview.jobId === null || personalReview.jobId === base.jobId)) {
      const saved = readPersonalDraft(localStorage);
      if (!saved.ok) {
        setFormFeedback('无法保存此发票事项的确认请求，接受结果的操作尚未提交。'); return;
      }
      if (saved.data.review?.target.workId === personalReview.workId && saved.data.review.target.itemId === personalReview.itemId) {
        if (!savePersonalDraft(localStorage, { ...saved.data, review: { target: personalReview, acceptRequest: operation.request } })) {
          setFormFeedback('无法保存此发票事项的确认请求，接受结果的操作尚未提交。'); return;
        }
        acceptanceReview = personalReview;
      } else setPersonalReview(null);
    }
    lastHumanOperation.current = operation; setFormSubmission(true);
    try {
      const result = operation.kind === 'accept' ? await window.flowmate.acceptInvoiceCandidate(operation.request)
        : await window.flowmate.rejectInvoiceCandidate(operation.request);
      if (!result.ok) { setHumanOperationUnknown(result.error.code === 'operation_result_unknown'); setFormFeedback(errorMessage(result)); return; }
      await discardForm(); acceptWorkspace(result.data.workspace);
      const detail = await window.flowmate.queryJobCandidate({ jobId: base.jobId, candidateId: base.candidateId });
      if (detail.ok) setCandidateDetail(detail.data);
      setNotice({ tone: 'good', message: kind === 'accept' ? acceptanceReview
        ? '已接受结果，请返回发票事项确认此票的处置。' : '已接受结果。' : '已拒绝结果。' });
      await loadTaskDetails(base.jobId); await loadProductLists();
    } finally { setFormSubmission(false); }
  }

  function waitingForPersonalForm(form: InvoiceFormState): boolean {
    return pendingPersonalFill.current?.formInstanceId === form.formInstanceId
      && ![...form.receipts.values()].some(value => value.receipt.outcome === 'applied');
  }

  async function exportInvoiceResult(format: 'json' | 'csv' | 'markdown') {
    const candidate = candidateDetail?.candidate; if (!candidate || candidate.status !== 'accepted') return;
    const request = { operationRef: crypto.randomUUID(), candidateId: candidate.candidateId, format };
    lastHumanOperation.current = { kind: 'export', request }; setFormSubmission(true);
    try {
      const result = await window.flowmate.saveInvoiceExport(request);
      if (!result.ok) setHumanOperationUnknown(result.error.code === 'operation_result_unknown');
      setNotice(result.ok ? result.data.outcome === 'cancelled' ? { tone: 'info', message: '已取消导出。' }
        : { tone: 'good', message: `已导出到：${result.data.destinationPath}` }
        : { tone: 'bad', message: errorMessage(result) });
    } finally { setFormSubmission(false); }
  }

  async function checkHumanOperation() {
    const operation = lastHumanOperation.current; if (!operation || formSubmittingRef.current) return;
    const result = await window.flowmate.queryInvoiceCandidateOperation(operation);
    setNotice(result.ok ? { tone: 'info', message: result.data ? operation.kind === 'export'
      ? '已确认原导出记录。请检查所选文件，或重新选择保存位置。' : operation.kind === 'save' ? '已确认上一次保存。' : '已确认原操作。'
      : '原操作的保存结果待确认，本地草稿已保留。' } : { tone: 'bad', message: errorMessage(result) });
    if (result.ok && result.data) { setHumanOperationUnknown(false); await loadWorkspace(); await loadProductLists(); if (workspaceRef.current?.jobId) await loadTaskDetails(workspaceRef.current.jobId); }
  }

  async function refreshRuntimeState(): Promise<RuntimeState | null> {
    const sequence = ++runtimeQuerySequence.current;
    setRuntimeState(null);
    setRuntimeReadFailed(false);
    if (!hostReadyRef.current) return null;
    runtimeReadsInFlight.current++;
    try {
      const result = await window.flowmate.queryRuntimeState();
      if (sequence !== runtimeQuerySequence.current || !hostReadyRef.current) return null;
      if (!result.ok) { setRuntimeReadFailed(true); return null; }
      setRuntimeState(result.data);
      return result.data;
    } catch {
      if (sequence === runtimeQuerySequence.current && hostReadyRef.current) setRuntimeReadFailed(true);
      return null;
    } finally { runtimeReadsInFlight.current--; }
  }

  function draftKey(sessionId: number | null): string { return sessionId === null ? 'new' : String(sessionId); }

  function updateChatInput(value: string) {
    chatInputRef.current = value;
    chatDrafts.current.set(draftKey(selectedSessionIdRef.current), value);
    setChatInput(value);
  }

  async function navigate(next: Page) {
    const invoicePage = (value: Page) => value === 'workspace' || value === 'workspace-detail';
    const prepared = pendingPersonalFill.current !== null && pendingPersonalFill.current.formInstanceId === invoiceFormRef.current?.formInstanceId;
    const sharesInvoiceForm = invoicePage(page) && invoicePage(next) || prepared && (invoicePage(page) && next === 'personal' || page === 'personal' && invoicePage(next));
    if (next !== page && !sharesInvoiceForm && !await confirmFormLeave()) return false;
    cancelWorkspaceDetailReads();
    taskDetailsGeneration.current++;
    documentReadGeneration.current++;
    candidateQuerySequence.current++;
    workspaceCandidateGeneration.current++;
    setPage(next);
    setNavOpen(false);
    const selectedJobId = historyJobId ?? workspace?.jobId;
    if (next === 'tasks' && selectedJobId) void loadTaskDetails(selectedJobId);
    if (next === 'workspace-detail' && workspaceRef.current?.documentRef) {
      const current = workspaceRef.current.documentRef;
      if (!parsedPage || parsedPage.documentRef.id !== current.id || parsedPage.documentRef.version !== current.version
        || !originalImage || originalImage.documentRef.id !== current.id || originalImage.documentRef.version !== current.version
        || !parsedIndex || parsedIndex.documentRef.id !== current.id || parsedIndex.documentRef.version !== current.version || materialLoading) {
        void loadDocumentMaterial(current.id);
      }
      void loadWorkspaceCandidate();
    }
    return true;
  }
  function selectHistoryJob(jobId: number | null) {
    historyJobIdRef.current = jobId; taskDetailsGeneration.current++; setHistoryJobId(jobId);
  }

  async function openChat(sessionId: number) {
    if (!await confirmFormLeave() || !await navigate('conversation')) return;
    selectSession(sessionId, true);
  }

  async function loadSessionList(append = false) {
    const before = append ? sessionCursorRef.current : null;
    const result = await window.flowmate.listSessions({ limit: 100, ...(before ? { before } : {}) });
    if (!result.ok) { setNotice({ tone: 'bad', message: errorMessage(result) }); return; }
    sessionCursorRef.current = result.data.next;
    for (const session of result.data.items) nativeSessionIds.current.set(session.sessionId, session.nativeSessionId);
    setSessionCursor(result.data.next);
    setSessions((current) => append ? [...current, ...result.data.items] : result.data.items);
  }

  function publishWorkspaceState(next: WorkspaceState) {
    if (next.hostEpoch !== workspaceStateRef.current.hostEpoch || next.requestToken !== workspaceStateRef.current.requestToken) cancelWorkspaceDetailReads();
    workspaceStateRef.current = next;
    setWorkspaceState(next);
  }

  function cancelWorkspaceDetailReads() {
    if (materialReadLease.current) {
      materialReadLease.current = null; workspaceDetailsToReload.current.material = true;
      documentReadGeneration.current++; setMaterialLoading(false);
    }
    if (candidateReadLease.current) {
      candidateReadLease.current = null; workspaceDetailsToReload.current.candidate = true;
      workspaceCandidateGeneration.current++; setWorkspaceCandidateLoading(false);
    }
  }

  function acceptWorkspace(snapshot: WorkspaceSnapshot, epoch = workspaceHostEpoch.current,
    token = workspaceStateRef.current.requestToken): boolean {
    const before = workspaceStateRef.current;
    const next = acceptWorkspaceSnapshot(before, epoch, token, snapshot);
    if (next === before) return false;
    publishWorkspaceState(next);
    const previous = workspaceRef.current;
    const form = invoiceFormRef.current;
    if (form && (previous?.sessionId !== snapshot.sessionId || previous?.jobId !== snapshot.jobId
      || previous?.candidateRef?.id !== snapshot.candidateRef?.id || previous?.documentRef?.id !== snapshot.documentRef?.id
      || previous?.documentRef?.version !== snapshot.documentRef?.version)) {
      void window.flowmate.invalidateInvoiceFormTarget(form.formInstanceId);
      publishInvoiceForm(invalidateInvoiceForm(form));
    }
    if (previous?.documentRef?.id !== snapshot.documentRef?.id || previous?.documentRef?.version !== snapshot.documentRef?.version) {
      setParsedPage(null);
      setOriginalImage(null);
      setParsedIndex(null);
      setLocalWorkspaceView(null);
    }
    if (!sameWorkspaceBasis(previous, snapshot)) {
      workspaceCandidateGeneration.current++;
      candidateQuerySequence.current++;
      setWorkspaceCandidate(null);
      setWorkspaceCandidateError(null);
    }
    workspaceRef.current = snapshot;
    setWorkspace(snapshot);
    return true;
  }

  async function loadWorkspace() {
    if (workspacePendingRef.current) return null;
    const epoch = workspaceHostEpoch.current, token = ++workspaceToken.current;
    publishWorkspaceState(beginWorkspaceRequest(workspaceStateRef.current, token, 'loading'));
    try {
      const result = await window.flowmate.readWorkspace();
      if (!result.ok) {
        publishWorkspaceState(failWorkspaceRequest(workspaceStateRef.current, epoch, token, errorMessage(result), 'error'));
        return null;
      }
      return acceptWorkspace(result.data, epoch, token) ? result.data : null;
    } catch {
      publishWorkspaceState(failWorkspaceRequest(workspaceStateRef.current, epoch, token, '无法读取工作区，请刷新后重试。', 'error'));
      return null;
    }
  }

  async function loadProductLists() {
    const epoch = workspaceHostEpoch.current, token = workspaceStateRef.current.requestToken;
    const [documentsResult, jobsResult] = await Promise.all([
      window.flowmate.listDocuments({ limit: 50 }),
      window.flowmate.listJobs({ limit: 50 }),
    ]);
    if (epoch !== workspaceHostEpoch.current || token !== workspaceStateRef.current.requestToken) return;
    if (documentsResult.ok) setDocuments(documentsResult.data.items);
    else setNotice({ tone: 'bad', message: errorMessage(documentsResult) });
    if (jobsResult.ok) setJobs(jobsResult.data.items);
    else setNotice({ tone: 'bad', message: errorMessage(jobsResult) });
    if (jobsResult.ok) {
      const visibleIds = new Set(documentsResult.ok ? documentsResult.data.items.map((item) => item.documentRef.id) : []);
      const missingIds = [...new Set(jobsResult.data.items.map((item) => item.documentRef.id))]
        .filter((id) => !visibleIds.has(id));
      const fetched = await Promise.all(missingIds.map((id) => window.flowmate.queryDocument(id)));
      if (epoch !== workspaceHostEpoch.current || token !== workspaceStateRef.current.requestToken) return;
      setHistoricalDocuments((current) => ({ ...current, ...Object.fromEntries(fetched.filter((item) => item.ok)
        .map((item) => [item.data.documentRef.id, item.data])) }));
    }
  }

  async function changeWorkspace(change: WorkspaceChange) {
    if (change.kind !== 'selection' && change.kind !== 'view' && !await confirmFormLeave()) return null;
    const result = await mutateWorkspace(async current => {
      const updated = await window.flowmate.updateWorkspace({ expectedRevision: current.revision, change });
      return updated.ok ? { ok: true as const, data: { workspace: updated.data } } : updated;
    }, change);
    return result?.workspace ?? null;
  }

  async function mutateWorkspace<T extends { workspace: WorkspaceSnapshot }>(operation: (current: WorkspaceSnapshot) => Promise<Result<T>>,
    change: WorkspaceChange | null = null, isCurrent: () => boolean = () => true): Promise<T | null> {
    const queuedEpoch = workspaceHostEpoch.current;
    workspacePendingRef.current++;
    setWorkspacePending(workspacePendingRef.current);
    const update = workspaceChanges.current.then(async () => {
      if (!isCurrent() || queuedEpoch !== workspaceHostEpoch.current || !hostReadyRef.current) return null;
      const epoch = queuedEpoch, token = ++workspaceToken.current;
      publishWorkspaceState(beginWorkspaceRequest(workspaceStateRef.current, token, 'saving', change));
      try {
        let current = workspaceRef.current;
        if (!current) {
          const read = await window.flowmate.readWorkspace();
          if (!isCurrent() || !read.ok || epoch !== workspaceHostEpoch.current || token !== workspaceStateRef.current.requestToken) return null;
          current = read.data;
        }
        const result = await operation(current);
        if (!isCurrent() || epoch !== workspaceHostEpoch.current || token !== workspaceStateRef.current.requestToken) return null;
        if (!result.ok) {
          const status = result.error.code === 'state_conflict' ? 'conflict'
            : result.error.code === 'operation_result_unknown' ? 'unknown' : 'error';
          publishWorkspaceState(failWorkspaceRequest(workspaceStateRef.current, epoch, token, errorMessage(result), status));
          setNotice({ tone: 'bad', message: errorMessage(result) });
          if (status === 'conflict' || status === 'unknown') {
            const read = await window.flowmate.readWorkspace();
            if (isCurrent() && read.ok) acceptWorkspace(read.data, epoch, token);
          }
          return null;
        }
        return acceptWorkspace(result.data.workspace, epoch, token) ? result.data : null;
      } catch {
        if (!isCurrent()) return null;
        publishWorkspaceState(failWorkspaceRequest(workspaceStateRef.current, epoch, token,
          '工作区保存结果待确认，请刷新后核对已保存的选材。', 'unknown'));
        // A lost write receipt is recovered by reading facts, never by repeating the write.
        try { const read = await window.flowmate.readWorkspace(); if (isCurrent() && read.ok) acceptWorkspace(read.data, epoch, token); } catch { /* keep unknown */ }
        return null;
      }
    }).finally(() => {
      workspacePendingRef.current--;
      setWorkspacePending(workspacePendingRef.current);
    });
    workspaceChanges.current = update.then(() => undefined, () => undefined);
    return update;
  }

  async function loadProductOverview() {
    await loadWorkspace();
    await loadProductLists();
  }

  function materialReadError(result: Result<unknown>) {
    return !result.ok && result.error.code === 'host_protocol_invalid'
      ? '发票材料已变化，请刷新工作区。' : errorMessage(result);
  }

  async function loadDocumentMaterial(documentId: number, generation = ++documentReadGeneration.current) {
    const epoch = workspaceHostEpoch.current, token = workspaceStateRef.current.requestToken, basis = workspaceRef.current;
    const lease = { generation, epoch, token }; materialReadLease.current = lease;
    workspaceDetailsToReload.current.material = false;
    setMaterialLoading(true); setMaterialError(null);
    try {
    const [document, index, original] = await Promise.all([
      window.flowmate.queryDocument(documentId),
      window.flowmate.listDocumentPages({ documentId }),
      window.flowmate.readDocumentOriginal(documentId, 1),
    ]);
    if (generation !== documentReadGeneration.current || epoch !== workspaceHostEpoch.current
      || token !== workspaceStateRef.current.requestToken || !sameWorkspaceBasis(basis, workspaceRef.current)) return;
    if (!document.ok) { setMaterialError(materialReadError(document)); return; }
    const expected = document.data;
    const sameDocument = (reference: DocumentSnapshot['documentRef']) => reference.id === expected.documentRef.id && reference.version === expected.documentRef.version;
    if (expected.documentRef.id !== documentId || basis?.documentRef?.id === documentId && !sameDocument(basis.documentRef)
      || index.ok && (!sameDocument(index.data.documentRef) || index.data.parsedArtifactId !== expected.parsedArtifactId)
      || original.ok && !sameDocument(original.data.documentRef)) {
      setMaterialError('发票材料已变化，请刷新工作区。'); return;
    }
    if (!index.ok) { setMaterialError(materialReadError(index)); return; }
    if (!original.ok && original.error.code === 'host_protocol_invalid') { setMaterialError(materialReadError(original)); return; }
    const wantedPage = basis?.selection?.kind === 'source' ? basis.selection.page : undefined;
    const pageNumber = wantedPage && index.data.pages.some(page => page.page === wantedPage)
      ? wantedPage : index.data.pages[0]?.page;
    if (pageNumber === undefined) { setParsedIndex(index.data); setParsedPage(null); if (original.ok) setOriginalImage(original.data); return; }
    const page = await window.flowmate.readDocumentPage({ documentId, page: pageNumber, afterBlockId: null, limit: 50 });
    if (generation !== documentReadGeneration.current || epoch !== workspaceHostEpoch.current
      || token !== workspaceStateRef.current.requestToken || !sameWorkspaceBasis(basis, workspaceRef.current)) return;
    setMaterialLoading(false);
    if (!page.ok) { setMaterialError(materialReadError(page)); return; }
    if (!sameDocument(page.data.documentRef) || page.data.parsedArtifactId !== expected.parsedArtifactId || page.data.page !== pageNumber) {
      setMaterialError('发票材料已变化，请刷新工作区。'); return;
    }
    setParsedIndex(index.data); setParsedPage(page.data);
    if (original.ok) setOriginalImage(original.data);
    else { setOriginalImage(null); setMaterialError(materialReadError(original)); }
    } catch {
      if (materialReadLease.current === lease) setMaterialError('无法读取发票材料，请刷新后重试。');
    } finally {
      if (materialReadLease.current === lease) { materialReadLease.current = null; setMaterialLoading(false); }
    }
  }

  async function readParsedPage(pageNumber: number, more = false) {
    const basis = workspaceRef.current;
    if (!basis?.documentRef) return;
    const previous = parsedPage;
    const expected = workspaceDocument;
    const sameDocument = (reference: DocumentSnapshot['documentRef']) => reference.id === basis.documentRef!.id && reference.version === basis.documentRef!.version;
    if (!expected || !sameDocument(expected.documentRef) || more && (!previous || !sameDocument(previous.documentRef)
      || previous.parsedArtifactId !== expected.parsedArtifactId || previous.page !== pageNumber || !previous.nextAfterBlockId)) {
      setMaterialError('发票材料已变化，请刷新工作区。'); return;
    }
    const generation = ++documentReadGeneration.current, epoch = workspaceHostEpoch.current, token = workspaceStateRef.current.requestToken;
    const lease = { generation, epoch, token }; materialReadLease.current = lease;
    workspaceDetailsToReload.current.material = false;
    setMaterialLoading(true); setMaterialError(null);
    try {
      const result = await window.flowmate.readDocumentPage({ documentId: basis.documentRef.id, page: pageNumber,
        afterBlockId: more ? previous?.nextAfterBlockId ?? null : null, limit: 50 });
      if (generation !== documentReadGeneration.current || epoch !== workspaceHostEpoch.current || token !== workspaceStateRef.current.requestToken
        || !sameWorkspaceBasis(basis, workspaceRef.current)) return;
      setMaterialLoading(false);
      if (!result.ok) { setMaterialError(materialReadError(result)); return; }
      if (!sameDocument(result.data.documentRef) || result.data.parsedArtifactId !== expected.parsedArtifactId || result.data.page !== pageNumber
        || more && previous && result.data.blocks.some(block => previous.blocks.some(prior => prior.id === block.id))) {
        setMaterialError('发票材料已变化，请刷新工作区。'); return;
      }
      setParsedPage(more && previous
        ? { ...result.data, blocks: [...previous.blocks, ...result.data.blocks] } : result.data);
    } catch {
      if (generation === documentReadGeneration.current && epoch === workspaceHostEpoch.current && token === workspaceStateRef.current.requestToken) {
        setMaterialLoading(false); setMaterialError('无法读取当前页，请重新打开此页或刷新工作区。');
      }
    } finally {
      if (materialReadLease.current === lease) { materialReadLease.current = null; setMaterialLoading(false); }
    }
  }

  async function loadWorkspaceCandidate() {
    const basis = workspaceRef.current;
    const generation = ++workspaceCandidateGeneration.current, epoch = workspaceHostEpoch.current, token = workspaceStateRef.current.requestToken;
    const lease = { generation, epoch, token }; candidateReadLease.current = lease;
    workspaceDetailsToReload.current.candidate = false;
    if (!basis?.jobId || !basis.candidateRef) { candidateReadLease.current = null; setWorkspaceCandidate(null); setWorkspaceCandidateLoading(false); return; }
    setWorkspaceCandidateLoading(true); setWorkspaceCandidateError(null);
    try {
      const result = await window.flowmate.queryJobCandidate({ jobId: basis.jobId, candidateId: basis.candidateRef.id });
      if (generation !== workspaceCandidateGeneration.current || epoch !== workspaceHostEpoch.current || token !== workspaceStateRef.current.requestToken
        || !sameWorkspaceBasis(basis, workspaceRef.current)) return;
      setWorkspaceCandidateLoading(false);
      if (result.ok && result.data.documentRef.id === basis.documentRef?.id && result.data.documentRef.version === basis.documentRef.version
        && result.data.candidate.jobId === basis.jobId && result.data.candidate.candidateId === basis.candidateRef.id && result.data.candidate.sequence === basis.candidateRef.sequence) {
        setWorkspaceCandidate(result.data);
        setCandidateDetail(result.data);
      } else {
        setWorkspaceCandidate(current => current && basis.documentRef && current.documentRef.id === basis.documentRef.id && current.documentRef.version === basis.documentRef.version
          && current.candidate.jobId === basis.jobId && current.candidate.candidateId === basis.candidateRef!.id && current.candidate.sequence === basis.candidateRef!.sequence ? current : null);
        setWorkspaceCandidateError(result.ok ? '已保存的结果发生变化，请刷新工作区。' : errorMessage(result));
      }
    } catch {
      if (generation === workspaceCandidateGeneration.current && epoch === workspaceHostEpoch.current && token === workspaceStateRef.current.requestToken) {
        setWorkspaceCandidateLoading(false); setWorkspaceCandidateError('无法读取已保存的结果，请刷新后重试。');
      }
    } finally {
      if (candidateReadLease.current === lease) { candidateReadLease.current = null; setWorkspaceCandidateLoading(false); }
    }
  }

  async function restoreWorkspace(refreshOnFailure = false) {
    const selected = selectedSessionIdRef.current;
    if (workspacePendingRef.current) {
      if (refreshOnFailure && selected !== null) void loadSession(selected);
      return;
    }
    let restored = false;
    const epoch = workspaceHostEpoch.current, token = ++workspaceToken.current;
    publishWorkspaceState(beginWorkspaceRequest(workspaceStateRef.current, token, 'loading'));
    try {
      const result = await window.flowmate.restoreWorkspace();
      if (!result.ok) {
        const blocked = result.error.code === 'workspace_recovery_blocked' || result.error.code === 'input_unavailable';
        publishWorkspaceState(failWorkspaceRequest(workspaceStateRef.current, epoch, token,
          blocked ? '无法恢复工作区，请检查已保存发票材料的访问权限后刷新。' : errorMessage(result),
          blocked ? 'blocked' : result.error.code === 'operation_result_unknown' ? 'unknown' : 'error'));
        return;
      }
      if (!acceptWorkspace(result.data.workspace, epoch, token)) return;
      restored = true;
      const snapshot = result.data.workspace;
      // Restore the saved chat before lists can render; null is an intentional saved choice.
      if (snapshot.sessionId !== null && selectedSessionIdRef.current === snapshot.sessionId) void loadSession(snapshot.sessionId);
      else selectSession(snapshot.sessionId);
      selectHistoryJob(snapshot.jobId);
      await Promise.all([loadSessionList(), loadProductLists()]);
      if (epoch !== workspaceHostEpoch.current || token !== workspaceStateRef.current.requestToken) return;
      if (snapshot.documentRef) {
        const document = await window.flowmate.queryDocument(snapshot.documentRef.id);
        if (epoch !== workspaceHostEpoch.current || token !== workspaceStateRef.current.requestToken) return;
        if (document.ok) setHistoricalDocuments(current => ({ ...current, [document.data.documentRef.id]: document.data }));
        await loadDocumentMaterial(snapshot.documentRef.id);
      }
      if (snapshot.jobId) {
        const job = await window.flowmate.queryJob(snapshot.jobId);
        if (epoch !== workspaceHostEpoch.current || token !== workspaceStateRef.current.requestToken) return;
        if (job.ok) setHistoricalJobs(current => ({ ...current, [job.data.jobId]: job.data }));
        await loadTaskDetails(snapshot.jobId);
      }
      await loadWorkspaceCandidate();
    } catch {
      publishWorkspaceState(failWorkspaceRequest(workspaceStateRef.current, epoch, token,
        '无法确认工作区是否已恢复，请刷新后重试。', 'error'));
    } finally {
      if (refreshOnFailure && !restored && selected !== null && selectedSessionIdRef.current === selected
        && epoch === workspaceHostEpoch.current) void loadSession(selected);
      if (!focusRestored && epoch === workspaceHostEpoch.current && hostReadyRef.current) {
        const selection = sessionLoadSequence.current;
        if (initialFocus?.page === 'research' && initialFocus.researchId !== undefined && pageRef.current === 'research') {
          try {
            const research = await window.flowmate.queryResearchTask(initialFocus.researchId);
            if (epoch !== workspaceHostEpoch.current || !hostReadyRef.current) return;
            if (pageRef.current === 'research' && selection === sessionLoadSequence.current) {
              if (research.ok) { setResearchTask(research.data); selectSession(research.data.sessionId, false, true); }
              else setResearchRestoreError('上次的研究已不可用，请选择其他研究。');
            }
          } catch {
            if (epoch === workspaceHostEpoch.current && pageRef.current === 'research' && selection === sessionLoadSequence.current)
              setResearchRestoreError('无法恢复上次的研究，请选择现有研究。');
          }
        }
        if (epoch === workspaceHostEpoch.current && hostReadyRef.current) setFocusRestored(true);
      }
    }
  }

  async function selectWorkspaceSource(source: SourceRef) {
    const generation = sourceReviewGeneration.current, epoch = workspaceHostEpoch.current;
    const snapshot = await changeWorkspace({ kind: 'selection', selection: { formatVersion: 1, kind: 'source', target: 'document',
      targetId: source.documentId, targetVersion: source.version, artifactId: source.artifactId, page: source.page,
      ...(source.blockId ? { block: source.blockId } : {}) } });
    if (!snapshot || generation !== sourceReviewGeneration.current || epoch !== workspaceHostEpoch.current || !hostReadyRef.current) return;
    // Local navigation reveals the chosen evidence without adding a second persistent view write.
    setLocalWorkspaceView('parsed');
    await Promise.all([readParsedPage(source.page), reviewInvoiceSource(source)]);
  }

  async function reviewInvoiceSource(source: SourceRef) {
    const generation = ++sourceReviewGeneration.current, epoch = workspaceHostEpoch.current;
    const current = () => generation === sourceReviewGeneration.current && epoch === workspaceHostEpoch.current && hostReadyRef.current;
    setSourceReview(previous => ({ source, text: JSON.stringify(previous?.source) === JSON.stringify(source) ? previous!.text : null, loading: true, error: null }));
    try {
      const index = await window.flowmate.listDocumentPages({ documentId: source.documentId });
      if (!current()) return;
      if (!index.ok) throw new Error(errorMessage(index));
      if (index.data.documentRef.id !== source.documentId || index.data.documentRef.version !== source.version
        || index.data.parsedArtifactId !== source.artifactId || !index.data.pages.some(page => page.page === source.page)) throw new Error('已保存的来源与当前发票不匹配。');
      let afterBlockId: string | null = null; const texts: string[] = []; const visited = new Set<string>();
      for (;;) {
        const result = await window.flowmate.readDocumentPage({ documentId: source.documentId, page: source.page, afterBlockId, limit: 50 });
        if (!current()) return;
        if (!result.ok) throw new Error(errorMessage(result));
        const page = result.data;
        if (page.documentRef.id !== source.documentId || page.documentRef.version !== source.version || page.parsedArtifactId !== source.artifactId || page.page !== source.page)
          throw new Error('复核时，已解析的来源发生了变化。');
        for (const block of page.blocks) {
          if (visited.has(block.id)) throw new Error('来源内容未能完整读取，请重试。');
          visited.add(block.id);
          if (source.blockId === null || source.blockId === block.id) texts.push(block.text);
        }
        if (source.blockId !== null && texts.length || page.nextAfterBlockId === null) break;
        if (page.nextAfterBlockId === afterBlockId || visited.size >= MAX_INVOICE_BLOCKS_PER_PAGE) throw new Error('无法读取下一段来源，请重试。');
        afterBlockId = page.nextAfterBlockId;
      }
      const text = texts.join('\n');
      setSourceReview({ source, text, loading: false, error: !texts.length ? '未找到引用所指的原文。'
        : source.quote !== null && !text.includes(source.quote) ? '已解析的原文中未找到这段引文。' : null });
    } catch (error) {
      if (current()) setSourceReview(previous => ({ source, text: JSON.stringify(previous?.source) === JSON.stringify(source) ? previous!.text : null,
        loading: false, error: error instanceof Error ? error.message : '无法读取来源。' }));
    }
  }

  useEffect(() => { sourceReviewGeneration.current++; setSourceReview(null); }, [candidateDetail?.candidate.candidateId, workspace?.documentRef?.id, workspace?.documentRef?.version, state?.ready]);

  async function importInvoice() {
    if (!await confirmFormLeave()) return;
    const result = await window.flowmate.chooseAndImportInvoice();
    if (!result.ok) { setNotice({ tone: 'bad', message: errorMessage(result) }); return; }
    if (!result.data) return;
    setNotice({ tone: 'good', message: '发票已导入，可以复核。' });
    await loadProductLists();
    await selectWorkspaceDocument(result.data.documentRef.id);
  }

  async function selectWorkspaceDocument(documentId: number | null) {
    const generation = ++documentReadGeneration.current;
    let doc = documents.find((item) => item.documentRef.id === documentId);
    if (documentId !== null && !doc) {
      const queried = await window.flowmate.queryDocument(documentId);
      if (generation !== documentReadGeneration.current) return;
      if (!queried.ok) { setNotice({ tone: 'bad', message: errorMessage(queried) }); return; }
      doc = queried.data;
    }
    if (doc?.isHidden) {
      if (!await confirmFormLeave() || generation !== documentReadGeneration.current) return;
      setHistoricalInvoice(doc); setHistoricalInvoiceView('original');
      setParsedPage(null); setOriginalImage(null);
      await loadDocumentMaterial(doc.documentRef.id, generation);
      return;
    }
    const snapshot = await changeWorkspace({ kind: 'document', documentId });
    if (!snapshot || generation !== documentReadGeneration.current) return;
    setHistoricalInvoice(null);
    selectHistoryJob(null);
    if (documentId === null) return;
    if (doc) await loadDocumentMaterial(documentId, generation);
  }

  async function startTask() {
    if (!workspaceReady(workspaceStateRef.current) || workspacePendingRef.current) return;
    if (!await confirmFormLeave()) return;
    let current = workspaceRef.current;
    if (!current?.documentRef) return;
    if (!current.sessionId) {
      const created = await createNewSession();
      if (!created) return;
      current = workspaceRef.current;
    }
    if (!current?.documentRef || !current.sessionId) return;
    const result = await mutateWorkspace(current => window.flowmate.startTask({
      clientSequence: current.nextTaskSequence,
      expectedRevision: current.revision,
      documentRef: current.documentRef!,
      goal: `根据此发票生成结果。${taskGoal.trim() ? ` 补充要求：${taskGoal.trim()}` : ''}`,
    }));
    if (!result) return;
    selectHistoryJob(result.job.jobId);
    setGoalMode('save-candidate');
    updateChatInput('根据这张发票的解析内容和来源生成并保存结果。请指出缺失或无法确认的信息。');
    setNotice({ tone: 'good', message: '请在助手中核对请求，再点击发送。' });
    await loadProductLists();
    await loadTaskDetails(result.job.jobId);
  }

  async function loadTaskDetails(jobId: number) {
    const generation = taskDetailsGeneration.current;
    const basis = workspaceRef.current, epoch = workspaceHostEpoch.current, token = workspaceStateRef.current.requestToken;
    const documentId = basis?.documentRef?.id ?? null;
    const selectedJob = historyJobIdRef.current ?? workspaceRef.current?.jobId;
    if (selectedJob !== jobId) return;
    const [candidatesResult, activityResult] = await Promise.all([
      window.flowmate.listJobCandidates({ jobId, limit: 50 }),
      window.flowmate.listActivity({ jobId, limit: 50 }),
    ]);
    if (generation !== taskDetailsGeneration.current || epoch !== workspaceHostEpoch.current || token !== workspaceStateRef.current.requestToken
      || !sameWorkspaceBasis(basis, workspaceRef.current) || documentId !== (workspaceRef.current?.documentRef?.id ?? null)
      || jobId !== (historyJobIdRef.current ?? workspaceRef.current?.jobId)) return;
    if (candidatesResult.ok) setCandidateSummaries(candidatesResult.data.items);
    else setNotice({ tone: 'bad', message: errorMessage(candidatesResult) });
    if (activityResult.ok) setActivity(activityResult.data.items);
    else setNotice({ tone: 'bad', message: errorMessage(activityResult) });
  }

  async function openCandidate(jobId: number, candidateId: number) {
    if (candidateDetail?.candidate.candidateId !== candidateId && !await confirmFormLeave()) return;
    const sequence = ++candidateQuerySequence.current;
    const basis = workspaceRef.current, epoch = workspaceHostEpoch.current, token = workspaceStateRef.current.requestToken;
    const result = await window.flowmate.queryJobCandidate({ jobId, candidateId });
    if (sequence !== candidateQuerySequence.current || epoch !== workspaceHostEpoch.current || token !== workspaceStateRef.current.requestToken
      || !sameWorkspaceBasis(basis, workspaceRef.current)) return;
    if (result.ok) setCandidateDetail(result.data);
    else setNotice({ tone: 'bad', message: errorMessage(result) });
  }

  async function openPersonalInvoice(target: PersonalReviewTarget): Promise<void> {
    const epoch = workspaceHostEpoch.current;
    const draft = readPersonalDraft(localStorage); if (!draft.ok) throw new Error(draft.error.message);
    if (draft.data.review?.acceptRequest && (draft.data.review.target.workId !== target.workId || draft.data.review.target.itemId !== target.itemId))
      throw new Error('上一张发票仍有待确认的接受操作。请先回到原事项检查回执或确认处置。');
    const original = await window.flowmate.invoiceWorks.get({ view: 'item', workId: target.workId, itemId: target.itemId, limit: 1 });
    if (!original.ok) throw new Error(errorMessage(original));
    if (original.data.view !== 'item' || original.data.item.documentRef.id !== target.documentRef.id
      || original.data.item.documentRef.version !== target.documentRef.version || original.data.item.jobId !== target.jobId
      || original.data.item.candidateRef?.id !== target.candidateRef?.id || original.data.item.candidateRef?.sequence !== target.candidateRef?.sequence)
      throw new Error('原事项的发票已变化，请刷新事项后再打开复核。');
    const prepared = pendingPersonalFill.current, form = invoiceFormRef.current, workspace = workspaceRef.current;
    if (epoch === workspaceHostEpoch.current && prepared?.workId === target.workId && prepared.itemId === target.itemId
      && prepared.formInstanceId === form?.formInstanceId && form.valid && workspace?.jobId === target.jobId
      && workspace.documentRef?.id === target.documentRef.id && workspace.documentRef.version === target.documentRef.version
      && workspace.candidateRef?.id === target.candidateRef?.id && workspace.candidateRef?.sequence === target.candidateRef?.sequence) {
      await navigate('workspace'); return;
    }
    if (epoch !== workspaceHostEpoch.current || !await confirmFormLeave()) return;
    setFormPreparing(true);
    try {
      if (!await navigate('workspace')) return;
      await selectWorkspaceDocument(target.documentRef.id);
      if (target.jobId !== null) {
        const selected = await changeWorkspace({ kind: 'job', jobId: target.jobId });
        if (!selected || selected.documentRef?.id !== target.documentRef.id || selected.documentRef.version !== target.documentRef.version)
          throw new Error('无法打开原发票的处理记录，请回到事项后重试。');
        selectHistoryJob(target.jobId);
        await loadProductLists(); await loadTaskDetails(target.jobId);
        if (target.candidateRef !== null) await openCandidate(target.jobId, target.candidateRef.id);
      }
      await workspaceChanges.current;
      const refreshed = await loadWorkspace();
      if (epoch !== workspaceHostEpoch.current) return;
      if (!refreshed || refreshed.documentRef?.id !== target.documentRef.id || refreshed.documentRef.version !== target.documentRef.version
        || refreshed.jobId !== target.jobId || refreshed.candidateRef?.id !== target.candidateRef?.id || refreshed.candidateRef?.sequence !== target.candidateRef?.sequence)
        throw new Error('发票的复核内容已变化。请刷新原事项后重新打开。');
      const saved = readPersonalDraft(localStorage); if (!saved.ok) throw new Error(saved.error.message);
      const acceptRequest = saved.data.review?.target.workId === target.workId && saved.data.review.target.itemId === target.itemId ? saved.data.review.acceptRequest : null;
      if (!savePersonalDraft(localStorage, { ...saved.data, selectedWorkId: target.workId, review: { target, acceptRequest } }))
        throw new Error('无法保存本次复核的位置，请回到原事项后重试。');
      setPersonalReview(target);
    } finally { setFormPreparing(false); }
  }

  async function selectCandidate(jobId: number, candidateId: number) {
    if (!await confirmFormLeave()) return;
    const result = await mutateWorkspace(current => window.flowmate.selectCandidate({
      jobId,
      candidateId,
      expectedCandidateId: jobs.find((job) => job.jobId === jobId)?.currentCandidateId ?? null,
      expectedRevision: current.revision,
    }));
    if (!result) return;
    setNotice({ tone: 'good', message: '已更新选中的结果。' });
    await loadProductLists();
    await loadTaskDetails(jobId);
    await loadWorkspaceCandidate();
  }

  async function openJob(jobId: number) {
    if (!await confirmFormLeave()) return;
    const generation = taskDetailsGeneration.current;
    const visibleJob = jobs.find((item) => item.jobId === jobId);
    const queriedJob = visibleJob ? null : await window.flowmate.queryJob(jobId);
    if (generation !== taskDetailsGeneration.current) return;
    const job = visibleJob ?? (queriedJob?.ok ? queriedJob.data : null);
    if (!job) return;
    const document = await window.flowmate.queryDocument(job.documentRef.id);
    if (generation !== taskDetailsGeneration.current) return;
    if (!document.ok) { setNotice({ tone: 'bad', message: errorMessage(document) }); return; }
    setHistoricalDocuments((current) => ({ ...current, [document.data.documentRef.id]: document.data }));
    if (!visibleJob) setHistoricalJobs(current => ({ ...current, [jobId]: job }));
    if (visibleJob && !document.data.isHidden) {
      const snapshot = await changeWorkspace({ kind: 'job', jobId });
      if (!snapshot || generation !== taskDetailsGeneration.current) return;
    }
    selectHistoryJob(jobId);
    setCandidateDetail(null);
    await loadTaskDetails(jobId);
  }

  async function hideProcessing(jobId: number) {
    if (!await confirmFormLeave()) return;
    if (!window.confirm('从最近处理移除此记录？仍可查看已保存的结果和活动记录。')) return;
    const result = await window.flowmate.hideJob(jobId);
    if (!result.ok) { setNotice({ tone: 'bad', message: errorMessage(result) }); return; }
    if (workspaceRef.current?.jobId === jobId || historyJobId === jobId) {
      selectHistoryJob(null);
      setCandidateSummaries([]);
      setCandidateDetail(null);
      setActivity([]);
    }
    await loadProductOverview();
    setNotice({ tone: 'good', message: '已移除处理记录。' });
  }

  async function hideInvoice(documentId: number) {
    if (!await confirmFormLeave()) return;
    if (hidingDocumentId !== null) return;
    const document = documents.find((item) => item.documentRef.id === documentId);
    if (!document || !window.confirm(`从发票列表移除「${document.displayName}」？将保留处理历史和已保存结果。相关会话将转为只读，重新导入后可在列表中查看此发票。`)) return;
    setHidingDocumentId(documentId);
    const result = await window.flowmate.hideDocument(documentId);
    setHidingDocumentId(null);
    if (!result.ok) { setNotice({ tone: 'bad', message: errorMessage(result) }); return; }
    if (workspaceRef.current?.documentRef?.id === documentId) {
      setParsedPage(null);
      setOriginalImage(null);
      setCandidateSummaries([]);
      setCandidateDetail(null);
      setGoalMode('answer');
    }
    await Promise.all([loadProductOverview(), loadSessionList()]);
    if (selectedSessionIdRef.current !== null) {
      const queriedSessionId = selectedSessionIdRef.current;
      const current = await window.flowmate.querySession(queriedSessionId);
      if (current.ok && selectedSessionIdRef.current === queriedSessionId) setSelectedSession(current.data);
    }
    const updated = await window.flowmate.queryDocument(documentId);
    if (updated.ok) setHistoricalDocuments((current) => ({ ...current, [documentId]: updated.data }));
    setNotice({ tone: 'good', message: `发票已从列表移除，${result.data.affectedChatCount} 个相关会话无法再使用此材料。` });
  }

  async function loadSession(sessionId: number) {
    await queryChatMessages(sessionId);
  }

  function publishMessages(next: MessageViewState) {
    messageStates.current.set(next.sessionId, next);
    if (selectedSessionIdRef.current !== next.sessionId) return;
    setMessageState(next);
    const userRuns = new Set([...next.byEntryId.values(), ...[...next.liveByRun.values()].flatMap((items) => [...items.values()])]
      .filter((item) => item.role === 'user').map((item) => item.runId));
    setChatTurns((turns) => turns.filter((turn) => turn.clientSequence !== undefined || turn.runId === null || !userRuns.has(turn.runId)));
  }

  function loadSessionInputs(sessionId: number, changed = false): Promise<void> {
    const epoch = workspaceHostEpoch.current, selection = sessionLoadSequence.current;
    if (!hostReadyRef.current || selectedSessionIdRef.current !== sessionId) return Promise.resolve();
    const existing = inputReads.current.get(sessionId);
    if (existing?.epoch === epoch && existing.selection === selection) {
      existing.pending ||= changed;
      return existing.promise;
    }
    const read = { epoch, selection, pending: false, promise: Promise.resolve() };
    const current = () => epoch === workspaceHostEpoch.current && selection === sessionLoadSequence.current
      && selectedSessionIdRef.current === sessionId;
    inputReads.current.set(sessionId, read);
    read.promise = (async () => {
      do {
        read.pending = false;
        await readSessionInputs(sessionId, current);
      } while (read.pending && current());
    })().finally(() => {
      if (inputReads.current.get(sessionId) === read) inputReads.current.delete(sessionId);
    });
    return read.promise;
  }

  async function readSessionInputs(sessionId: number, current: () => boolean) {
    const result = await window.flowmate.listSessionInputs({ sessionId, limit: 50 }).catch(() => null);
    if (!current()) return;
    if (!result?.ok) { setInputReadError('无法读取已提交消息。'); return; }
    if (result.data.items.some(input => input.sessionId !== sessionId)) { setInputReadError('无法核对此会话的已提交消息。'); return; }
    setInputReadError(null);
    setQueuedInputCount(result.data.items.filter(input => input.status === 'queued').length);
    const resolved = result.data.items.filter(input => input.status !== 'queued');
    const resolvedIds = new Set(resolved.map(input => input.inputId));
    const resolvedSequences = new Set(resolved.map(input => input.clientSequence));
    setChatTurns(turns => turns.filter(turn => turn.sessionId !== sessionId
      || (turn.inputId !== undefined ? !resolvedIds.has(turn.inputId) : turn.clientSequence === undefined || !resolvedSequences.has(turn.clientSequence))));
  }

  async function checkInputStatus() {
    const sessionId = selectedSessionIdRef.current;
    const original = sessionId === null ? undefined : unknownInputs.current.get(sessionId);
    const clientSequence = original?.clientSequence;
    if (sessionId === null || clientSequence === undefined || inputSubmittingRef.current) return;
    inputSubmittingRef.current = true; setInputSubmitting(true);
    try {
    const result = await window.flowmate.querySessionInput({ sessionId, clientSequence });
    if (!result.ok || !result.data.input) {
      setNotice({ tone: 'bad', message: result.ok ? '原提交结果待确认，草稿已保留，请稍后检查。' : errorMessage(result) });
      return;
    }
    const identity = await identifyOriginalInput(original!, result.data.input);
    if (identity !== 'same') {
      if (identity === 'conflict') {
        unknownInputs.current.delete(sessionId);
        if (selectedSessionIdRef.current === sessionId) setUnknownInput(null);
      }
      setNotice({ tone: 'bad', message: identity === 'conflict'
        ? '原提交与另一条消息冲突。请核对草稿后重新发送。'
        : '无法核对原回执，草稿已保留，请稍后检查。' });
      return;
    }
    if (result.data.input.runId === null) {
      setNotice({ tone: 'bad', message: '原消息的执行结果无法确认，请保留草稿，稍后检查状态。' });
      return;
    }
    if (original!.mode === 'prompt') {
      if (original!.goalMode === 'save-candidate') setGoalMode('answer');
    }
    unknownInputs.current.delete(sessionId);
    const draft = chatDrafts.current.get(draftKey(sessionId)) ?? '';
    const submittedDraft = original!.submittedDraft ?? original!.text;
    const remainingDraft = draft === submittedDraft ? '' : draft.startsWith(`${submittedDraft}\n\n`) ? draft.slice(submittedDraft.length + 2) : draft;
    chatDrafts.current.set(draftKey(sessionId), remainingDraft);
    if (selectedSessionIdRef.current === sessionId) updateChatInput(remainingDraft);
    if (selectedSessionIdRef.current === sessionId) setUnknownInput(null);
    knownRunSessions.current.set(result.data.input.runId, sessionId);
    setNotice({ tone: 'info', message: `消息提交状态：${displayStatus(result.data.input.processingStatus ?? result.data.input.status)}` });
    await loadSessionInputs(sessionId, true);
    void refreshRuntimeState();
    void queryChatMessages(sessionId);
    } finally { inputSubmittingRef.current = false; setInputSubmitting(false); }
  }

  function settleTrackedRun(tracked: RunSnapshot) {
    if (activeAgentRunIdRef.current !== tracked.runId || activeChatSessionId.current !== tracked.sessionId
      || selectedSessionIdRef.current !== tracked.sessionId
      || !['completed', 'failed', 'cancelled'].includes(tracked.status)
      || tracked.stoppedAt === null || !tracked.cleanup.stopped || tracked.cleanup.lateObservationRequired) return;
    const turnId = activeChatTurnId.current;
    activeAgentRunIdRef.current = null; activeChatSessionId.current = null; activeChatTurnId.current = null;
    setActiveAgentRunId(null); setActiveAgentSessionId(null); setActiveRunModel(null);
    agentStopRequested.current = false; setCancelPending(false); setBusy(false);
    if (turnId) setChatTurns(turns => turns.filter(turn => turn.id !== turnId));
    setRun(tracked); setRunId(tracked.runId);
  }

  async function refreshTrackedChatRun() {
    const sessionId = selectedSessionIdRef.current, tracked = activeAgentRunIdRef.current;
    if (sessionId === null || tracked === null || activeChatSessionId.current !== sessionId) return;
    const current = captureHistorySelection();
    const result = await window.flowmate.queryRun(tracked).catch(() => null);
    if (!current() || activeAgentRunIdRef.current !== tracked || activeChatSessionId.current !== sessionId) return;
    if (!result?.ok || result.data.runId !== tracked || result.data.sessionId !== sessionId) {
      setNotice({ tone: 'info', message: '无法核对原请求的状态，草稿已保留。' });
      return;
    }
    setRun(result.data);
    settleTrackedRun(result.data);
  }

  async function queryChatMessages(sessionId: number, beforeEntryId?: string) {
    if (!hostReadyRef.current || selectedSessionIdRef.current !== sessionId) return;
    const selection = sessionLoadSequence.current, epoch = workspaceHostEpoch.current;
    const pending = historyQueries.current.get(sessionId);
    if (pending?.epoch === epoch && pending.selection === selection) {
      pending.refreshPending = true;
      pending.beforeEntryId = beforeEntryId;
      return;
    }
    const coordinator: NonNullable<typeof pending> = { epoch, selection, refreshPending: false };
    historyQueries.current.set(sessionId, coordinator);
    if (beforeEntryId === undefined) void loadSessionInputs(sessionId);
    const historyQuery = beforeEntryId !== undefined ? { beforeEntryId }
      : { afterEntryId: [...(messageStates.current.get(sessionId)?.byEntryId.keys() ?? [])].at(-1) ?? null };
    setHistoryLoading(true);
    let failed = false;
    try {
      const [sessionResult, runsResult, messagesResult, nativeHistory] = await Promise.all([
        window.flowmate.querySession(sessionId),
        window.flowmate.listSessionRuns({ sessionId, limit: 100 }),
        window.flowmate.listSessionMessages({ sessionId, limit: 50, ...(beforeEntryId ? { beforeEntryId } : {}) }),
        window.flowmate.querySessionHistory({ sessionId, limit: 1 }),
      ]);
      if (selection !== sessionLoadSequence.current || selectedSessionIdRef.current !== sessionId || epoch !== workspaceHostEpoch.current) return;
      if (!sessionResult.ok || !runsResult.ok || !messagesResult.ok) {
        failed = true;
        const rejection = !sessionResult.ok ? sessionResult : !runsResult.ok ? runsResult : messagesResult;
        if (sessionResult.ok) setSelectedSession(sessionResult.data);
        setHistoryError(errorMessage(rejection));
        return;
      }
      if (sessionResult.data.sessionId !== sessionId || messagesResult.data.session.sessionId !== sessionId
        || runsResult.data.items.some((item) => item.sessionId !== sessionId)
        || messagesResult.data.session.nativeSessionId !== sessionResult.data.nativeSessionId) {
        failed = true;
        setHistoryError('读取的历史与当前会话不匹配，请刷新历史后重试。');
        return;
      }
      nativeSessionIds.current.set(sessionId, sessionResult.data.nativeSessionId);
      if (nativeHistory.ok && nativeHistory.data.session.sessionId === sessionId) historyPositions.current.set(sessionId, nativeHistory.data.commit);
      else historyPositions.current.delete(sessionId);
      const base = messageStates.current.get(sessionId) ?? emptyMessageState(sessionId);
      const closedRuns = new Set(base.closedRuns);
      for (const item of runsResult.data.items) {
        knownRunSessions.current.set(item.runId, sessionId);
        if (item.status === 'completed' || item.status === 'failed' || item.status === 'cancelled') closedRuns.add(item.runId);
      }
      const tracked = activeChatSessionId.current === sessionId
        ? runsResult.data.items.find(item => item.runId === activeAgentRunIdRef.current) : undefined;
      if (tracked) settleTrackedRun(tracked);
      const merged = mergeSavedHistory({ ...base, closedRuns }, messagesResult.data, historyQuery);
      publishMessages(merged.state);
      setSelectedSession(sessionResult.data);
      setHistoryError(merged.queryRequired ? '显示的历史与已保存消息不一致，请刷新历史后核对。' : null);
      failed = merged.queryRequired;
      messageCursors.current.set(sessionId, messagesResult.data.nextBeforeEntryId);
      setMessageCursor(messageCursors.current.get(sessionId) ?? null);
      setRunCursor(runsResult.data.nextBeforeRunId);
      if (sessionResult.data.historyState === 'legacy-read-only') {
        setChatTurns(runsResult.data.items.slice().reverse().map(turnFromRun));
      }
      setRunFeedbacks(runsResult.data.items.filter((item) => item.status === 'cancelled' || item.status === 'failed')
        .map((item) => {
          const budget = RuntimeBudgetOverridesSchema.passthrough().safeParse(item.config.runtimeBudget ?? item.config.agent);
          const limits = budget.success ? [
            budget.data.maxModelCalls === undefined ? null : `${budget.data.maxModelCalls} model request${budget.data.maxModelCalls === 1 ? '' : 's'}`,
            budget.data.maxToolCalls === undefined ? null : `${budget.data.maxToolCalls} tool call${budget.data.maxToolCalls === 1 ? '' : 's'}`,
          ].filter(Boolean).join(' · ') : '';
          return { runId: item.runId, status: item.status as 'failed' | 'cancelled',
            error: item.error ? errorMessage({ error: item.error }) : null,
            ...(limits ? { limits: `Run ${item.runId} limits: ${limits}` } : {}) };
        }));
    } catch {
      failed = true;
      if (selection === sessionLoadSequence.current && selectedSessionIdRef.current === sessionId && epoch === workspaceHostEpoch.current) {
        setHistoryError('无法读取历史消息，请刷新历史后重试。');
      }
    } finally {
      if (historyQueries.current.get(sessionId) === coordinator) historyQueries.current.delete(sessionId);
      if (selection === sessionLoadSequence.current && selectedSessionIdRef.current === sessionId && epoch === workspaceHostEpoch.current) {
        setHistoryLoading(false);
        if (coordinator.refreshPending && !failed) void queryChatMessages(sessionId, coordinator.beforeEntryId);
      }
    }
  }

  function publishSelectedSession(sessionId: number | null) {
    sessionLoadSequence.current++;
    selectedSessionIdRef.current = sessionId;
    setSelectedSessionId(sessionId);
  }

  function captureHistorySelection() {
    const epoch = workspaceHostEpoch.current, selection = sessionLoadSequence.current, sessionId = selectedSessionIdRef.current;
    return () => epoch === workspaceHostEpoch.current && selection === sessionLoadSequence.current && sessionId === selectedSessionIdRef.current;
  }

  function selectSession(sessionId: number | null, focusComposer = false, researchSelection = false) {
    const knownResearch = researchSelection || sessionId !== null && sessionId === researchTask?.sessionId;
    if (!knownResearch) setResearchTask(null);
    setResearchSessionLoading(!knownResearch && sessionId !== null);
    chatDrafts.current.set(draftKey(selectedSessionIdRef.current), chatInputRef.current);
    setSessionMutating(false);
    focusComposerWhenReady.current = focusComposer;
    publishSelectedSession(sessionId);
    chatInputRef.current = chatDrafts.current.get(draftKey(sessionId)) ?? '';
    setChatInput(chatInputRef.current);
    setSelectedSession(null);
    setRunCursor(null);
    setChatTurns([]);
    setMessageState(sessionId === null ? null : messageStates.current.get(sessionId) ?? null);
    setMessageCursor(sessionId === null ? null : messageCursors.current.get(sessionId) ?? null);
    setInputReadError(null);
    setQueuedInputCount(0);
    setUnknownInput(sessionId !== null && unknownInputs.current.has(sessionId)
      ? { sessionId, clientSequence: unknownInputs.current.get(sessionId)!.clientSequence } : null);
    if (sessionId === null) setHistoryLoading(false);
    setHistoryError(null);
    setRunFeedbacks([]);
    setNotice(null);
    if (!knownResearch && sessionId !== null) {
      const selection = sessionLoadSequence.current;
      void window.flowmate.queryResearchForSession({ sessionId }).then(result => {
        if (selection !== sessionLoadSequence.current || selectedSessionIdRef.current !== sessionId) return;
        if (!result.ok) { setNotice({ tone: 'bad', message: '无法确认会话用途，请重新选择后再试。' }); return; }
        setResearchTask(result.data); setResearchSessionLoading(false);
        if (!result.data && workspaceRef.current?.sessionId !== sessionId) void changeWorkspace({ kind: 'session', sessionId });
      }).catch(() => { if (selection === sessionLoadSequence.current) setNotice({ tone: 'bad', message: '无法确认会话用途，请重新选择后再试。' }); });
    } else if (!knownResearch && workspaceRef.current?.sessionId !== sessionId) void changeWorkspace({ kind: 'session', sessionId });
    if (sessionId !== null) {
      void loadSession(sessionId);
    }
  }

  function closeSessionDetails() {
    contextNavigation.current++; contextTarget.current = null; setSessionDetails(null); setContextSourceError(null);
  }
  function openSessionDetails(sessionId: number, basis: ContextBasis | null = null, initialRunId?: number | null, initialSnapshotId?: number) {
    const token = ++contextNavigation.current;
    contextTarget.current = { sessionId, runId: basis?.runId ?? null };
    setContextSourceError(null); setSessionDetails({ sessionId, basis, token, initialRunId, initialSnapshotId });
  }
  async function openCandidateContextBasis(original: CandidateSummary) {
    const epoch = workspaceHostEpoch.current, token = ++contextNavigation.current;
    const current = () => hostReadyRef.current && workspaceHostEpoch.current === epoch && contextNavigation.current === token;
    setContextSourceError(null);
    try {
      let candidate = original;
      const seen = new Set<number>();
      while (candidate.origin === 'human_edit' && candidate.basedOnCandidateId != null) {
        if (seen.has(candidate.candidateId)) throw new Error('Candidate basis cycle');
        seen.add(candidate.candidateId);
        const result = await window.flowmate.queryJobCandidate({ jobId: original.jobId, candidateId: candidate.basedOnCandidateId });
        if (!current()) return;
        if (!result.ok || result.data.candidate.jobId !== original.jobId || result.data.candidate.candidateId !== candidate.basedOnCandidateId)
          throw new Error('Candidate basis not verified');
        candidate = result.data.candidate;
      }
      if ((candidate.origin ?? 'model') !== 'model' || candidate.runId === null || candidate.context === null) {
        if (current()) setContextSourceError('这次处理没有保存可查看的资料来源。'); return;
      }
      const result = await window.flowmate.queryRun(candidate.runId);
      if (!current()) return;
      if (!result.ok || result.data.kind !== 'agent' || result.data.runId !== candidate.runId || result.data.jobId !== original.jobId
        || typeof result.data.sessionId !== 'number' || !Number.isSafeInteger(result.data.sessionId) || result.data.sessionId < 1) throw new Error('Original Run not verified');
      openSessionDetails(result.data.sessionId, { sessionId: result.data.sessionId, runId: result.data.runId, context: candidate.context });
    } catch { if (current()) setContextSourceError('无法读取原结果使用的资料，请刷新后重试。'); }
  }

  async function createNewSession(preserveDraft = false): Promise<SessionSnapshot | null> {
    if (!await confirmFormLeave()) return null;
    if (!state?.ready || sessionLoading || sessionMutating) return null;
    const priorDraft = chatInputRef.current;
    allowInitialSessionSelection.current = false;
    chatDrafts.current.set('new', preserveDraft ? priorDraft : '');
    selectSession(null, true);
    const pendingSelection = sessionLoadSequence.current;
    setSessionLoading(true);
    chatComposerRef.current?.focus();
    const created = await window.flowmate.createSession();
    setSessionLoading(false);
    if (!created.ok) { setNotice({ tone: 'bad', message: errorMessage(created) }); return null; }
    const session = created.data;
    nativeSessionIds.current.set(session.sessionId, session.nativeSessionId);
    const createdDraft = chatDrafts.current.get('new') ?? '';
    chatDrafts.current.set(draftKey(session.sessionId), createdDraft);
    setSessions((current) => [session, ...current.filter((item) => item.sessionId !== session.sessionId)]);
    if (selectedSessionIdRef.current !== null || sessionLoadSequence.current !== pendingSelection) {
      void loadSessionList();
      return session;
    }
    chatInputRef.current = createdDraft;
    setChatInput(chatInputRef.current);
    publishSelectedSession(session.sessionId);
    setSelectedSession(session);
    setChatTurns([]);
    const newMessages = emptyMessageState(session.sessionId);
    messageStates.current.set(session.sessionId, newMessages);
    setMessageState(newMessages);
    setMessageCursor(null);
    setHistoryError(null);
    setRunFeedbacks([]);
    setRunCursor(null);
    setNotice(null);
    if (workspaceRef.current?.sessionId !== session.sessionId) await changeWorkspace({ kind: 'session', sessionId: session.sessionId });
    void loadSessionList();
    return session;
  }

  async function serviceActivationAction(action: 'prepare' | 'enable' | 'query') {
    if (activationBusy || !state?.backgroundService) return;
    const service = state.backgroundService;
    setActivationBusy(action);
    try {
      if (action === 'prepare') {
        const result = await window.flowmate.backgroundService.prepare({});
        setNotice(result.ok ? { tone: 'good', message: '服务配置已准备好，可以启用后台服务。' }
          : { tone: 'bad', message: errorMessage(result) });
      } else {
        if (!service.installationId) return;
        const operationId = service.activationOperationId ?? activationRequest.current?.operationId;
        if (action === 'query') {
          if (!operationId) return;
          const result = await window.flowmate.backgroundService.queryActivation({ installationId: service.installationId, operationId });
          if (result.ok) setActivationView(result.data); else setNotice({ tone: 'bad', message: errorMessage(result) });
        } else {
          const expectedSettingsRevision = service.activationOperationId ? service.activationSettingsRevision : state.settings.revision;
          if (expectedSettingsRevision === null || expectedSettingsRevision === undefined) {
            setNotice({ tone: 'bad', message: '无法确认原启用设置，请先检查启用状态。' }); return;
          }
          const input = { installationId: service.installationId, operationId: operationId ?? crypto.randomUUID(), expectedSettingsRevision };
          activationRequest.current = input;
          const result = await window.flowmate.backgroundService.enable(input);
          if (result.ok) { setActivationView(result.data); if (result.data.error) setNotice({ tone: 'bad', message: errorMessage({ error: result.data.error }) }); }
          else setNotice({ tone: 'bad', message: errorMessage(result) });
        }
      }
      const current = await window.flowmate.getState(); if (current.ok) receiveDesktopState(current.data);
    } catch { setNotice({ tone: 'bad', message: '启用结果待确认，请先查看原操作。' }); }
    finally { setActivationBusy(null); }
  }

  async function diagnosticsAction(action: 'refresh' | 'export' | 'recheck') {
    if (diagnosticsBusy) return;
    setDiagnosticsBusy(action); setDiagnosticsError(null);
    try {
      if (action === 'export') {
        const result = await window.flowmate.exportDiagnostics();
        if (!result.ok) setDiagnosticsError(errorMessage(result));
        else setNotice({ tone: 'good', message: result.data.outcome === 'saved' ? '诊断文件已保存。' : '已取消导出诊断文件。' });
        return;
      }
      if (action === 'recheck') {
        const result = await window.flowmate.restartHost();
        if (!result.ok) {
          setDiagnosticsError(errorMessage(result));
          const snapshot = await window.flowmate.queryDiagnostics(); if (snapshot.ok) setDiagnostics(snapshot.data);
          return;
        }
        receiveDesktopState(result.data); await refreshRuntimeState();
      }
      const result = await window.flowmate.queryDiagnostics();
      if (result.ok) setDiagnostics(result.data); else setDiagnosticsError(errorMessage(result));
    } catch { setDiagnosticsError('暂时无法读取诊断结果，请刷新后重试。'); }
    finally { setDiagnosticsBusy(null); }
  }

  async function chooseWorkingDirectory() {
    const result = await window.flowmate.chooseWorkingDirectory();
    if (!result.ok) { setNotice({ tone: 'bad', message: errorMessage(result) }); return; }
    if (result.data === null) return;
    setWorkingDirectory(result.data);
  }

  async function renameSession(sessionId: number, title: string): Promise<boolean> {
    if (sessionMutating) return false;
    setSessionMutating(true);
    const result = await window.flowmate.renameSession({ sessionId, title });
    setSessionMutating(false);
    if (!result.ok) { setNotice({ tone: 'bad', message: errorMessage(result) }); return false; }
    if (selectedSessionIdRef.current === sessionId) setSelectedSession(result.data);
    setSessions((current) => current.map((item) => item.sessionId === result.data.sessionId ? result.data : item)
      .sort((left, right) => right.updatedAt.localeCompare(left.updatedAt) || right.sessionId - left.sessionId));
    setNotice({ tone: 'good', message: '会话已重命名。' });
    return true;
  }

  async function deleteSession(sessionId: number): Promise<void> {
    if (sessionMutating) return;
    const wasSelected = selectedSessionIdRef.current === sessionId;
    setSessionMutating(true);
    const result = await window.flowmate.deleteSession(sessionId);
    if (!result.ok) {
      const refreshed = await window.flowmate.listSessions({ limit: 100 });
      if (refreshed.ok) {
        setSessions(refreshed.data.items);
        setSessionCursor(refreshed.data.next);
        sessionCursorRef.current = refreshed.data.next;
      }
      if (selectedSessionIdRef.current !== null) {
        const queriedSessionId = selectedSessionIdRef.current;
        const current = await window.flowmate.querySession(queriedSessionId);
        if (current.ok && selectedSessionIdRef.current === queriedSessionId) setSelectedSession(current.data);
      }
      setNotice({ tone: 'bad', message: errorMessage(result) });
      setSessionMutating(false);
      return;
    }

    const refreshed = await window.flowmate.listSessions({ limit: 100 });
    const remaining = refreshed.ok ? refreshed.data.items : sessions.filter((item) => item.sessionId !== sessionId);
    setSessions(remaining);
    const nextCursor = refreshed.ok ? refreshed.data.next : null;
    setSessionCursor(nextCursor);
    sessionCursorRef.current = nextCursor;
    unknownInputs.current.delete(sessionId);
    historyPositions.current.delete(sessionId);
    const next = wasSelected ? remaining.find((item) => item.status === 'active' && item.availability === 'ready'
      && item.historyState === 'recoverable' && !item.modelUseBlocked) ?? null : null;
    if (wasSelected) {
      allowInitialSessionSelection.current = false;
    }
    if (activeAgentSessionId === sessionId) {
      setBusy(false);
      setCancelPending(false);
      setActiveAgentRunId(null);
      setActiveAgentSessionId(null);
      activeAgentRunIdRef.current = null;
      activeChatTurnId.current = null;
      activeChatSessionId.current = null;
      setActiveRunModel(null);
    }
    if (workspaceRef.current?.sessionId === sessionId) {
      await loadWorkspace();
    }
    if (wasSelected) selectSession(next?.sessionId ?? null);
    chatDrafts.current.delete(draftKey(sessionId));
    setNotice({ tone: 'good', message: result.data.disposition === 'hidden'
      ? '会话已移除，发票历史和已保存结果仍可查看。' : '会话已删除。' });
    setSessionMutating(false);
  }

  async function loadMoreSessions() {
    if (sessionCursorRef.current) await loadSessionList(true);
  }

  async function loadOlderRuns() {
    const sessionId = selectedSessionIdRef.current;
    if (sessionId !== null && selectedSession?.historyState !== 'legacy-read-only') {
      const cursor = messageCursors.current.get(sessionId);
      if (cursor) await queryChatMessages(sessionId, cursor);
      return;
    }
    const beforeRunId = runCursor;
    if (sessionId === null || beforeRunId === null) return;
    const selection = sessionLoadSequence.current, epoch = workspaceHostEpoch.current;
    const result = await window.flowmate.listSessionRuns({ sessionId, beforeRunId, limit: 100 });
    if (selection !== sessionLoadSequence.current || selectedSessionIdRef.current !== sessionId || epoch !== workspaceHostEpoch.current) return;
    if (!result.ok) { setNotice({ tone: 'bad', message: errorMessage(result) }); return; }
    setRunCursor(result.data.nextBeforeRunId);
    setChatTurns((current) => [...result.data.items.slice().reverse().map(turnFromRun), ...current]);
  }

  useEffect(() => {
    let alive = true;
    const refresh = async () => {
      const hostSequence = hostStateSequence.current;
      const result = await window.flowmate.getState();
      if (!alive || hostSequence !== hostStateSequence.current) return;
      if (result.ok) {
        if (receiveDesktopState(result.data)) void refreshRuntimeState();
      }
      else setNotice({ tone: 'bad', message: errorMessage(result) });
    };
    void refresh();
    const unsubscribe = window.flowmate.subscribe((event) => {
      if (!alive) return;
      if (event.type === 'evaluation_event') {
        const next = applyEvaluationEvent(evaluationViewRef.current, event.value);
        evaluationViewRef.current = next; setEvaluationView(next); return;
      }
      if (event.type === 'compaction_observation') {
        // Reuse the window's single subscription; a panel must not unsubscribe the chat's transport.
        if (event.observation.sessionId === contextTarget.current?.sessionId) setContextRefresh(value => value + 1);
        return;
      }
      if (event.type === 'runtime_events_available') {
        const observation = eventObservations.current.get(event.runId);
        if (!observation?.wanted) return;
        if (observation.opening && !observation.view.subscriptionId) {
          if (!observation.pendingWake || event.sequence >= observation.pendingWake.sequence) observation.pendingWake = event;
        } else {
          observation.view = applyEventWake(observation.view, event, observation.view.generation);
          if (observation.view.needsRefresh) queueEventRead(observation);
        }
        return;
      }
      if (event.type === 'host_state') {
        const reconnected = !hostReadyRef.current && event.state.ready;
        if (!receiveDesktopState(event.state)) return;
        hostStateSequence.current += 1;
        runtimeQuerySequence.current += 1;
        setRuntimeState(null);
        setRuntimeReadFailed(false);
        if (!event.state.ready) for (const observation of eventObservations.current.values()) releaseEventObservation(observation);
        if (!event.state.ready && invoiceFormRef.current) publishInvoiceForm(invalidateInvoiceForm(invoiceFormRef.current));
        if (event.state.ready) {
          void refreshRuntimeState();
          if (reconnected) void refreshTrackedChatRun();
        }
        return;
      }
      if (event.type === 'model_auth_notice' || event.type === 'model_auth_prompt') return;
      if (event.type === 'message_upsert') {
        if (event.sessionId !== selectedSessionIdRef.current
          || nativeSessionIds.current.get(event.sessionId) !== event.nativeSessionId
          || knownRunSessions.current.get(event.runId) !== event.sessionId) return;
        const merged = applyMessageUpsert(messageStates.current.get(event.sessionId) ?? emptyMessageState(event.sessionId), event);
        publishMessages(merged.state);
        if (event.message.persistence === 'saved' && event.message.phase === 'ended') void loadSessionInputs(event.sessionId, true);
        if (event.message.persistence === 'failed') {
          setSelectedSession((current) => current?.sessionId === event.sessionId ? { ...current, availability: 'unusable' } : current);
        }
        if (merged.queryRequired) void loadSession(event.sessionId);
        return;
      }
      if (event.type === 'run_progress') {
        if (latestAgentFinished.current.has(event.runId)
          || messageStates.current.get(event.sessionId)?.closedRuns.has(event.runId)
          || nativeSessionIds.current.get(event.sessionId) !== event.nativeSessionId
          || event.sequence <= (eventSequences.current.get(event.runId) ?? 0)) return;
        if (activeChatSessionId.current !== null && event.sessionId !== activeChatSessionId.current) return;
        if (activeAgentRunIdRef.current !== null && event.runId !== activeAgentRunIdRef.current) return;
        eventSequences.current.set(event.runId, event.sequence);
        knownRunSessions.current.set(event.runId, event.sessionId);
        activeAgentRunIdRef.current = event.runId;
        activeChatSessionId.current = event.sessionId;
        setActiveAgentRunId(event.runId);
        setActiveAgentSessionId(event.sessionId);
        setBusy(true);
        if (event.phase === 'created' && selectedSessionIdRef.current === event.sessionId) {
          void refreshRuntimeState();
          setRunId(event.runId);
          const turnId = activeChatTurnId.current;
          if (turnId) setChatTurns((turns) => turns.map((turn) => turn.id === turnId ? { ...turn, runId: event.runId } : turn));
        }
        if (agentStopRequested.current) {
          agentStopRequested.current = false;
          void requestAgentCancellation(event.runId);
        }
        return;
      }
      if (event.type === 'text_delta') return;
      if (event.type === 'tool_progress') {
        if (latestAgentFinished.current.has(event.runId)
          || messageStates.current.get(event.sessionId)?.closedRuns.has(event.runId)
          || event.sequence <= (eventSequences.current.get(event.runId) ?? 0)) return;
        eventSequences.current.set(event.runId, event.sequence);
        if (event.runId !== activeAgentRunIdRef.current || event.sessionId !== activeChatSessionId.current
          || event.sessionId !== selectedSessionIdRef.current) return;
        const turnId = activeChatTurnId.current;
        if (!turnId) return;
        setChatTurns((turns) => turns.map((turn) => turn.id !== turnId || turn.status !== 'sending' ? turn
          : { ...turn, progress: event.phase === 'running' ? event.label : null }));
        return;
      }
      if (event.type === 'run_finished') {
        if (latestAgentFinished.current.has(event.runId)
          || nativeSessionIds.current.get(event.sessionId) !== event.nativeSessionId
          || knownRunSessions.current.get(event.runId) !== event.sessionId) return;
        latestAgentFinished.current.set(event.runId, event);
        void refreshRuntimeState();
        const prior = messageStates.current.get(event.sessionId) ?? emptyMessageState(event.sessionId);
        publishMessages({ ...prior, closedRuns: new Set([...prior.closedRuns, event.runId]) });
        if (selectedSessionIdRef.current === event.sessionId) {
          setRunId(event.runId);
          const turnId = activeChatTurnId.current;
          if (turnId && activeAgentRunIdRef.current === event.runId) applyAgentFinish(event, turnId);
          void loadSession(event.sessionId);
        }
        void loadSessionList();
        void loadProductLists();
        if (workspaceRef.current?.jobId) void loadTaskDetails(workspaceRef.current.jobId);
        if (activeAgentRunIdRef.current === event.runId) {
          activeAgentRunIdRef.current = null;
          activeChatSessionId.current = null;
          activeChatTurnId.current = null;
          setActiveAgentRunId(null);
          setActiveAgentSessionId(null);
          setActiveRunModel(null);
          agentStopRequested.current = false;
          setBusy(false);
          setCancelPending(false);
        }
        return;
      }
      if (event.type === 'provider_observation') {
        if (event.observation === 'run_created') {
          if (activeRequestIdRef.current === event.requestId) setRunId(event.runId);
          void refreshRuntimeState();
        }
        return;
      }
      if (event.type === 'provider_finished') {
        void refreshRuntimeState();
        if (connectionStarting.current) {
          latestFinished.current.set(event.requestId, event);
          if (latestFinished.current.size > 4) latestFinished.current.delete(latestFinished.current.keys().next().value!);
        }
        if (activeRequestIdRef.current === event.requestId) {
          setRunId(event.runId);
          void loadRun(event.runId);
          setBusy(false);
          setCancelPending(false);
          activeRequestIdRef.current = null;
          setActiveRequestId(null);
        }
      }
    });
    return () => { alive = false; hostReadyRef.current = false; hostStateSequence.current += 1; runtimeQuerySequence.current += 1; unsubscribe(); };
  }, []);

  useEffect(() => {
    if (state?.ready) {
      void restoreWorkspace(true);
    }
  }, [state?.ready]);

  useEffect(() => {
    if (!focusRestored || !state?.ready) return;
    if (!saveWorkspaceFocus(localStorage, { page, ...(page === 'research' && researchTask ? { researchId: researchTask.researchId } : {}) }))
      setNotice({ tone: 'bad', message: '无法保存页面位置供下次恢复。' });
  }, [page, researchTask?.researchId, focusRestored, state?.ready]);

  useEffect(() => {
    if (!workspaceReady(workspaceStateRef.current) || workspacePendingRef.current
      || page !== 'workspace' && page !== 'workspace-detail') return;
    const reload = workspaceDetailsToReload.current;
    if (reload.material && workspaceRef.current?.documentRef) void loadDocumentMaterial(workspaceRef.current.documentRef.id);
    if (reload.candidate) void loadWorkspaceCandidate();
  }, [workspaceState.requestToken, workspaceState.status, workspacePending, page]);

  useEffect(() => {
    const transcript = chatTranscriptRef.current;
    if (transcript) transcript.scrollTop = transcript.scrollHeight;
  }, [chatTurns, messageState]);

  useEffect(() => {
    if (!state) return;
    const revision = state.settings.revision;
    if (revisionLoaded.current === revision) return;
    revisionLoaded.current = revision;
    setProfileDraft(state.settings.profile);
    setResearchPreferencesDraft(state.settings.researchPreferences ?? '');
    setRuntimeDefaultsDraft(runtimeLimitsDraft(state.settings.runtime ?? {}));
    const preferred = state.settings.models.find((item) => item.id === state.settings.defaultModelId)
      ?? state.settings.models[0];
    if (preferred) {
      setSelectedModelId(preferred.id);
      setDraft(preferred);
    } else {
      const fresh = blankModel();
      setSelectedModelId(fresh.id);
      setDraft(fresh);
    }
  }, [state]);

  const persistedModel = state?.settings.models.find((item) => item.id === selectedModelId) ?? null;
  const credentialStatus = selectedModelId ? (state?.modelCredentials[selectedModelId] ?? 'missing') : 'missing';
  const isDraftSaved = persistedModel !== null && modelFieldsEqual(draft, persistedModel);
  const selectedCatalogProvider = catalog.find((provider) => provider.id === draft.providerId);
  const selectedCatalogModel = selectedCatalogProvider?.models.find((model) => model.id === draft.model);
  const keyReusable = credentialStatus === 'configured' && persistedModel?.kind === draft.kind
    && (draft.kind === 'catalog' ? persistedModel.providerId === draft.providerId
      : draft.kind === 'custom' ? persistedModel.baseUrl === draft.baseUrl && persistedModel.api === draft.api : false);
  const assistantModels = (state?.settings.models ?? []).filter(model => model.kind !== 'legacy'
    && state?.modelCredentials[model.id] === 'configured'
    && (model.kind !== 'catalog' || catalog.some(provider => provider.id === model.providerId
      && provider.authMethods.includes('api_key') && provider.models.some(option => option.id === model.model))));
  const assistantModelChoice = assistantModels.find(model => model.id === assistantModelChoiceId);
  const assistantModel = assistantModelChoice ?? persistedModel;
  const thinkingLevels = assistantModel ? state?.modelThinkingLevels?.[assistantModel.id] ?? [] : [];
  const effectiveThinking = assistantThinking !== undefined && thinkingLevels.includes(assistantThinking) ? assistantThinking : undefined;
  const modelReady = Boolean(state?.ready && persistedModel && isDraftSaved && persistedModel.kind !== 'legacy'
    && credentialStatus === 'configured'
    && (persistedModel.kind !== 'catalog' || selectedCatalogModel && selectedCatalogProvider?.authMethods.includes('api_key')));
  const assistantModelReady = assistantModelChoice ? Boolean(state?.ready) : modelReady;
  const runtimeReady = Boolean(state?.ready && runtimeState && !runtimeState.blocked && runtimeState.active === null);
  const runtimeFeedback = runtimeMessage(runtimeState, runtimeReadFailed, Boolean(state?.ready));
  const runtimeStatus = <div data-testid="runtime-feedback"><p role="status">{runtimeFeedback}</p>
    <button className="text-button" onClick={() => void refreshRuntimeState()} disabled={!state?.ready || busy}>检查运行状态</button></div>;
  const canTest = Boolean(modelReady && runtimeReady && !busy && !saving);
  const dependentReady = workspaceReady(workspaceState) && workspacePending === 0;
  const canNewChatAndSend = Boolean(dependentReady && assistantModelReady && runtimeReady && !busy && !sessionLoading && !sessionMutating && !inputSubmitting);
  const inputEnabled = true;
  const selectedForSend = selectedSession ?? sessions.find((item) => item.sessionId === selectedSessionId) ?? null;
  const researchSelected = researchTask !== null && researchTask.sessionId === selectedSessionId;
  const canChat = Boolean((researchSelected || dependentReady) && assistantModelReady && runtimeReady && !busy && !sessionLoading && !sessionMutating && !historyLoading && !historyError
    && !inputSubmitting && !unknownInput && !researchSessionLoading
    && (selectedSessionId === null || selectedForSend?.availability === 'ready' && !selectedForSend.modelUseBlocked
      && !selectedForSend.deletePending && selectedForSend.status === 'active' && selectedForSend.historyState === 'recoverable')
    && (researchSelected || goalMode !== 'save-candidate' || (workspace?.documentRef && workspace.jobId)));
  const canAppend = Boolean((researchSelected || dependentReady) && state?.ready && busy && activeAgentRunId !== null && activeAgentSessionId === selectedSessionId
    && !cancelPending && !agentStopRequested.current && !inputSubmitting && !unknownInput && !sessionMutating && !historyError
    && selectedForSend?.status === 'active' && !selectedForSend.deletePending && !selectedForSend.modelUseBlocked
    && selectedForSend.historyState === 'recoverable' && !(invoiceForm?.runId === activeAgentRunId));
  const targetRun = run?.runId === activeAgentRunId && run.sessionId === activeAgentSessionId ? run : null;
  const targetWorkspace = targetRun ? WorkspaceContextSchema.safeParse(targetRun.config.workspaceContext) : null;
  const targetDocument = targetWorkspace?.success ? targetWorkspace.data.documentRef : null;
  const activeInputTarget = activeAgentRunId !== null && activeAgentSessionId === selectedSessionId ? {
    runId: activeAgentRunId,
    material: !targetRun ? '正在核对原材料…' : targetRun.config.workspaceContext === undefined
      || targetWorkspace?.success && targetDocument === null ? '普通对话'
      : targetDocument ? documents.find(item => item.documentRef.id === targetDocument.id
        && item.documentRef.version === targetDocument.version)?.displayName ?? '原发票'
        : '无法核对原材料。',
    selection: targetWorkspace?.success ? selectionLabel(targetWorkspace.data.selection) : null,
  } : null;
  useEffect(() => {
    if (activeAgentRunId === null || activeAgentSessionId !== selectedSessionId
      || run?.runId === activeAgentRunId && run.sessionId === activeAgentSessionId) return;
    const targetRunId = activeAgentRunId;
    const targetSessionId = activeAgentSessionId;
    let current = true;
    void window.flowmate.queryRun(targetRunId).then(result => {
      if (current && result.ok && result.data.runId === targetRunId && result.data.sessionId === targetSessionId
        && activeAgentRunIdRef.current === targetRunId && selectedSessionIdRef.current === targetSessionId) setRun(result.data);
    }).catch(() => {});
    return () => { current = false; };
  }, [activeAgentRunId, activeAgentSessionId, selectedSessionId, run?.runId, run?.sessionId]);
  useLayoutEffect(() => {
    if (!focusComposerWhenReady.current || !inputEnabled) return;
    focusComposerWhenReady.current = false;
    chatComposerRef.current?.focus();
  }, [inputEnabled, selectedSessionId, sessionLoading]);
  const savedModels = state?.settings.models ?? [];

  async function revokeModelAccess() {
    const documentId = workspaceRef.current?.documentRef?.id;
    if (!documentId || revokingAccess) return;
    if (!window.confirm('撤销模型访问此发票的权限？正在进行的回复将停止，曾使用此发票的会话将转为只读。已发送到远程模型的内容无法撤回。')) return;
    setRevokingAccess(true);
    const result = await window.flowmate.revokeDocumentUse(documentId);
    setRevokingAccess(false);
    if (!result.ok) { setNotice({ tone: 'bad', message: errorMessage(result) }); return; }
    await loadSessionList();
    if (selectedSessionIdRef.current !== null) {
      const queriedSessionId = selectedSessionIdRef.current;
      const selected = await window.flowmate.querySession(queriedSessionId);
      if (selected.ok && selectedSessionIdRef.current === queriedSessionId) setSelectedSession(selected.data);
    }
    setNotice({ tone: result.data.stopRequested ? 'info' : 'good',
      message: result.data.affectedSessionIds.length === 0
        ? '此前没有会话使用过此发票。'
        : `已撤销 ${result.data.affectedSessionIds.length} 个会话对此发票的模型访问权限。${result.data.stopRequested ? '当前回复正在停止。' : ''}` });
  }

  function selectModel(id: string) {
    const item = state?.settings.models.find((model) => model.id === id);
    if (!item) return;
    setSelectedModelId(id);
    setDraft(item);
    setApiKey('');
    setRun(current => current?.runId === activeAgentRunIdRef.current ? current : null);
    setNotice(null);
  }

  function selectAssistantModel(id: string) {
    if (!assistantModels.some(model => model.id === id) || id === assistantModel?.id) return;
    setAssistantModelNotice(null);
    setAssistantModelChoiceId(id);
    if (assistantThinking !== undefined && !state?.modelThinkingLevels?.[id]?.includes(assistantThinking)) {
      setAssistantThinking(undefined);
      setAssistantModelNotice('新模型不支持原思考强度，已改为沿用现有设置。');
    }
  }

  async function refreshCatalog() {
    setCatalogLoading(true);
    try {
      const result = await window.flowmate.listModelCatalog(draft.providerId ?? undefined, Boolean(draft.providerId));
      if (!result.ok) { setCatalogError(errorMessage(result)); return; }
      setCatalogError(result.data.length ? null : '暂无可用的模型供应商，请重新加载。');
      setCatalog((current) => draft.providerId
        ? current.map((provider) => result.data.find((item) => item.id === provider.id) ?? provider)
        : result.data);
    } catch {
      setCatalogError('无法加载模型供应商，请重试。');
    } finally {
      setCatalogLoading(false);
    }
  }

  async function logoutModel() {
    if (!persistedModel || persistedModel.kind !== 'catalog' || !isDraftSaved) return;
    const result = await window.flowmate.logoutModel(persistedModel.id);
    if (!result.ok) { setNotice({ tone: 'bad', message: errorMessage(result) }); return; }
    setApiKey('');
    const hostSequence = hostStateSequence.current;
    const refreshed = await window.flowmate.getState();
    if (refreshed.ok && hostSequence === hostStateSequence.current) receiveDesktopState(refreshed.data);
    setNotice({ tone: 'good', message: '已移除密钥。请重新配置后再检查连接或发送消息。' });
  }

  function updateDraft<K extends keyof ModelProfile>(key: K, value: ModelProfile[K]) {
    setDraft((current) => ({ ...current, [key]: value }));
  }

  async function saveConfiguration() {
    if (!state) return;
    setSaving(true);
    setNotice(null);
    const models = state.settings.models.filter((model) => model.id !== draft.id).concat(draft);
    const requestSettings: ProductSettings = {
      ...state.settings,
      profile: profileDraft,
      models,
      defaultModelId: draft.id,
    };
    const credentialUpdate = apiKey.trim() ? { modelId: draft.id, apiKey } : undefined;
    const saved = await window.flowmate.saveSettings(requestSettings, credentialUpdate);
    setSaving(false);
    if (!saved.ok) {
      setNotice({ tone: 'bad', message: errorMessage(saved) });
      return;
    }
    setApiKey('');
    const hostSequence = hostStateSequence.current;
    const refreshed = await window.flowmate.getState();
    if (refreshed.ok && hostSequence === hostStateSequence.current) receiveDesktopState(refreshed.data);
    setNotice({ tone: 'good', message: '配置已保存，后续请求将使用此配置。' });
  }

  async function saveProfile() {
    if (!state) return;
    setSaving(true);
    const result = await window.flowmate.saveSettings({ ...state.settings, profile: profileDraft });
    setSaving(false);
    if (!result.ok) { setNotice({ tone: 'bad', message: errorMessage(result) }); return; }
    const hostSequence = hostStateSequence.current;
    const refreshed = await window.flowmate.getState();
    if (refreshed.ok && hostSequence === hostStateSequence.current) receiveDesktopState(refreshed.data);
    setNotice({ tone: 'good', message: '已保存外观偏好。' });
  }
  async function saveRuntimeLimits() {
    if (!state) return;
    const limits = parseRuntimeLimits(runtimeDefaultsDraft);
    if (!limits.success) { setNotice({ tone: 'bad', message: '请在所示范围内输入整数。' }); return; }
    setSaving(true);
    const saved = await window.flowmate.saveSettings({ ...state.settings, runtime: limits.data });
    setSaving(false);
    if (!saved.ok) { setNotice({ tone: 'bad', message: errorMessage(saved) }); return; }
    const refreshed = await window.flowmate.getState();
    if (refreshed.ok) receiveDesktopState(refreshed.data);
    setNotice({ tone: 'good', message: '已保存运行限制。' });
  }

  async function saveResearchPreferences() {
    if (!state) return;
    setSaving(true);
    try {
      const saved = await window.flowmate.saveSettings({ ...state.settings, researchPreferences: researchPreferencesDraft });
      if (!saved.ok) { setNotice({ tone: 'bad', message: errorMessage(saved) }); return; }
      const refreshed = await window.flowmate.getState();
      if (refreshed.ok) receiveDesktopState(refreshed.data);
      setNotice({ tone: 'good', message: '已保存研究偏好，后续新研究将使用它们。' });
    } finally { setSaving(false); }
  }

  async function testConnection() {
    if (!canTest || !selectedModelId) return;
    setBusy(true);
    const actualRuntime = await refreshRuntimeState();
    if (!actualRuntime || actualRuntime.blocked || actualRuntime.active !== null) {
      setBusy(false);
      setNotice({ tone: 'bad', message: runtimeMessage(actualRuntime, !actualRuntime, hostReadyRef.current) });
      return;
    }
    setCancelPending(false);
    setRun(null);
    setRunId(null);
    setNotice({ tone: 'info', message: '正在发送连接测试，可能产生费用。' });
    connectionStarting.current = true; latestFinished.current.clear();
    const accepted = await window.flowmate.callProvider({ goal: 'Verify this model connection.', text: 'Reply with OK.', modelId: selectedModelId });
    connectionStarting.current = false;
    if (!accepted.ok) {
      void refreshRuntimeState();
      setBusy(false);
      setNotice({ tone: 'bad', message: errorMessage(accepted) });
      return;
    }
    activeRequestIdRef.current = accepted.data.requestId;
    setActiveRequestId(accepted.data.requestId);
    setRunId(accepted.data.runId);
    void refreshRuntimeState();
    const finished = latestFinished.current.get(accepted.data.requestId); latestFinished.current.clear();
    if (finished?.requestId === accepted.data.requestId) {
      setBusy(false);
      setCancelPending(false);
      activeRequestIdRef.current = null;
      setActiveRequestId(null);
    }
    await loadRun(accepted.data.runId);
  }

  async function sendAssistantMessage() {
    if (!researchTask || selectedSessionIdRef.current !== researchTask.sessionId) return sendChatMessage();
    if (assistantPreparingRef.current) return;
    assistantPreparingRef.current = true;
    setAssistantPreparing(true);
    try {
      const expectedSession = researchTask.sessionId;
      const loaded = await window.flowmate.queryResearchTask(researchTask.researchId);
      if (!loaded.ok) { setNotice({ tone: 'bad', message: errorMessage(loaded) }); return; }
      const task = loaded.data;
      const saved = task.currentPlanId ? await window.flowmate.queryResearchPlan({ researchId: task.researchId, planId: task.currentPlanId }) : null;
      if (selectedSessionIdRef.current !== expectedSession) return;
      if (saved && !saved.ok) { setNotice({ tone: 'bad', message: errorMessage(saved) }); return; }
      const plan = saved?.ok ? saved.data : null;
      const planning = task.status === 'planning' || task.status === 'awaiting_confirmation' || !task.planConfirmed || !plan;
      await sendChatMessage(undefined, { text: chatInputRef.current, intent: planning
        ? { researchId: task.researchId, phase: 'planning', plan: null }
        : { researchId: task.researchId, phase: 'researching', plan: { planId: plan.planId, revision: plan.revision }, continuation: true },
        ...(!planning && plan ? { execution: plan.body.execution } : {}) });
    } finally {
      assistantPreparingRef.current = false;
      setAssistantPreparing(false);
    }
  }
  async function sendChatMessage(override?: { sessionId: number; prompt: string; scene: WorkspaceSnapshot; hostEpoch: number; detached: boolean },
    researchInput?: { text: string; intent: ResearchIntent; execution?: ResearchPlanBody['execution'] }) {
    if (!researchInput && (!workspaceReady(workspaceStateRef.current) || workspacePendingRef.current)) return;
    const sendEpoch = override?.hostEpoch ?? workspaceHostEpoch.current;
    const submittedDraft = researchInput?.text ?? override?.prompt ?? chatInputRef.current;
    const focus = { page, ...(researchInput ? { researchId: researchInput.intent.researchId } : {}) };
    const prompt = submittedDraft.trim();
    let sessionId = override?.sessionId ?? selectedSessionIdRef.current;
    const directory = researchInput ? '' : workingDirectory;
    const model = assistantModel;
    if ((!canChat && !override) || !assistantModelReady || busy || !model || !prompt || inputSubmittingRef.current) return;
    if (override?.detached && (goalMode !== 'answer' || directory)) {
      setNotice({ tone: 'bad', message: '请打开新会话，核对选用的资料和运行限制后再发送。草稿已保留。' }); return;
    }
    inputSubmittingRef.current = true;
    setInputSubmitting(true);
    try {
    setBusy(true);
    const actualRuntime = await refreshRuntimeState();
    if (!actualRuntime || actualRuntime.blocked || actualRuntime.active !== null) {
      setBusy(false);
      setNotice({ tone: 'bad', message: runtimeMessage(actualRuntime, !actualRuntime, hostReadyRef.current) });
      return;
    }
    if (sendEpoch !== workspaceHostEpoch.current || !researchInput && !workspaceReady(workspaceStateRef.current)) {
      setBusy(false); setNotice({ tone: 'bad', message: '准备发送时工作区发生了变化，草稿已保留。' }); return;
    }
    setNotice({ tone: 'info', message: '正在准备请求…' });
    if (sessionId === null) {
      const created = await createNewSession(true);
      if (!created) { setBusy(false); return; }
      sessionId = created.sessionId;
    }
    let current = researchInput ? null : workspaceRef.current ?? await loadWorkspace();
    if (sendEpoch !== workspaceHostEpoch.current || !researchInput && !workspaceReady(workspaceStateRef.current)) {
      setBusy(false); setNotice({ tone: 'bad', message: '准备发送时工作区发生了变化，草稿已保留。' }); return;
    }
    if (override && (override.hostEpoch !== workspaceHostEpoch.current || !current || current.revision !== override.scene.revision
      || !sameWorkspaceBasis(current, override.scene))) {
      setBusy(false); setNotice({ tone: 'bad', message: '准备发送时工作区发生了变化，草稿已保留。' }); return;
    }
    if (!researchInput && !override?.detached && current && current.sessionId !== sessionId) current = await changeWorkspace({ kind: 'session', sessionId });
    if (!researchInput && !current) { setBusy(false); return; }
    const sequence = await window.flowmate.querySessionInput({ sessionId });
    if (!sequence.ok || sequence.data.nextClientSequence === null) {
      setBusy(false);
      setNotice({ tone: 'bad', message: sequence.ok ? '此会话目前无法提交新消息。' : errorMessage(sequence) });
      return;
    }
    const clientSequence = sequence.data.nextClientSequence;
    if (sendEpoch !== workspaceHostEpoch.current || !researchInput && (!workspaceReady(workspaceStateRef.current) || workspacePendingRef.current
      || workspaceRef.current?.revision !== current!.revision || !sameWorkspaceBasis(workspaceRef.current, current!))) {
      setBusy(false); setNotice({ tone: 'bad', message: '准备发送时工作区发生了变化，草稿已保留。' }); return;
    }
    const turnId = newId();
    const newTurn: ChatTurn = { id: turnId, sessionId, runId: null, clientSequence, prompt, response: null, error: null, status: 'sending' };
    activeChatTurnId.current = turnId;
    activeChatSessionId.current = sessionId;
    activeAgentRunIdRef.current = null;
    agentStopRequested.current = false;
    setActiveRunModel({ id: model.id, name: model.name, model: model.model });
    const currentDraft = chatDrafts.current.get(draftKey(sessionId)) ?? '';
    const remainingDraft = currentDraft === submittedDraft ? '' : currentDraft.startsWith(`${submittedDraft}\n\n`)
      ? currentDraft.slice(submittedDraft.length + 2) : currentDraft;
    const clearedDraft = remainingDraft !== currentDraft;
    if (clearedDraft) {
      chatDrafts.current.set(draftKey(sessionId), remainingDraft);
      if (selectedSessionIdRef.current === sessionId) updateChatInput(remainingDraft);
    }
    if (selectedSessionIdRef.current === sessionId) setChatTurns((turns) => [...turns, newTurn]);
    setBusy(true);
    setCancelPending(false);
    setNotice(null);
    const request: DesktopSessionInputRequest = {
      sessionId,
      clientSequence,
      mode: 'prompt',
      focus,
      text: prompt,
      modelId: model.id,
      ...(effectiveThinking === undefined ? {} : { thinkingLevel: effectiveThinking }),
      ...(!researchInput && !override?.detached ? { workspace: {
        revision: current!.revision,
        documentRef: current!.documentRef,
        jobId: current!.jobId,
        candidateRef: current!.candidateRef,
        sessionId,
      } } : {}),
      goalMode: researchInput ? 'answer' : goalMode,
      ...(researchInput ? { research: researchInput.intent, ...researchInput.execution } : {}),
      ...(directory ? { workingDirectory: directory } : {}),
    };
    const accepted = await window.flowmate.submitInput(request);
    if (!accepted.ok) {
      if (accepted.error.code === 'operation_result_unknown' || accepted.error.code === 'input_delivery_unknown') {
        unknownInputs.current.set(sessionId, { ...request, submittedDraft });
        if (selectedSessionIdRef.current === sessionId) setUnknownInput({ sessionId, clientSequence });
      }
      void refreshRuntimeState();
      setChatTurns((turns) => turns.filter((turn) => turn.id !== turnId));
      if (clearedDraft) {
        const restoredDraft = chatDrafts.current.get(draftKey(sessionId));
        const nextDraft = restoredDraft === submittedDraft ? restoredDraft : restoredDraft ? `${submittedDraft}\n\n${restoredDraft}` : submittedDraft;
        chatDrafts.current.set(draftKey(sessionId), nextDraft);
        if (selectedSessionIdRef.current === sessionId) updateChatInput(nextDraft);
      }
      if (accepted.error.code === 'state_conflict') await loadWorkspace();
      setNotice({ tone: 'bad', message: accepted.error.code === 'state_conflict'
        ? '发票上下文已变化。消息已保留，请重新核对后发送。' : errorMessage(accepted) });
      if (activeAgentRunIdRef.current === null) {
        setBusy(false);
        activeChatTurnId.current = null;
        activeChatSessionId.current = null;
        setActiveRunModel(null);
        agentStopRequested.current = false;
      }
      return;
    }
    if (goalMode === 'save-candidate') setGoalMode('answer');
    void refreshRuntimeState();
    knownRunSessions.current.set(accepted.data.runId, sessionId);
    void loadSessionInputs(sessionId);
    const finished = latestAgentFinished.current.get(accepted.data.runId);
    if (!finished) {
      activeAgentRunIdRef.current = accepted.data.runId;
      activeChatSessionId.current = sessionId;
      setActiveAgentRunId(accepted.data.runId);
      setActiveAgentSessionId(sessionId);
      setBusy(true);
      if (agentStopRequested.current) {
        agentStopRequested.current = false;
        void requestAgentCancellation(accepted.data.runId);
      }
    }
    setRunId(accepted.data.runId);
    void loadRun(accepted.data.runId);
    setChatTurns((turns) => turns.map((turn) => turn.id === turnId
      ? { ...turn, runId: accepted.data.runId, inputId: accepted.data.inputId }
      : turn));
    if (finished) {
      if (activeChatTurnId.current === turnId || activeAgentRunIdRef.current === accepted.data.runId) {
        setBusy(false);
        setCancelPending(false);
        activeAgentRunIdRef.current = null;
        activeChatSessionId.current = null;
        setActiveAgentRunId(null);
        setActiveAgentSessionId(null);
        setActiveRunModel(null);
        agentStopRequested.current = false;
        activeChatTurnId.current = null;
        applyAgentFinish(finished, turnId);
      }
    }
    } finally { inputSubmittingRef.current = false; setInputSubmitting(false); }
  }

  async function appendChatInput(mode: 'steer' | 'followUp') {
    const focus = { page, ...(researchSelected && researchTask ? { researchId: researchTask.researchId } : {}) };
    if (!researchSelected && (!workspaceReady(workspaceStateRef.current) || workspacePendingRef.current)) return;
    const sessionId = selectedSessionIdRef.current;
    const runId = activeAgentRunIdRef.current;
    const submittedDraft = chatInputRef.current;
    const prompt = submittedDraft.trim();
    if (!canAppend || !sessionId || !runId || !prompt || inputSubmittingRef.current) return;
    inputSubmittingRef.current = true; setInputSubmitting(true);
    try {
      const actual = await refreshRuntimeState();
      if (!actual || actual.blocked || actual.active?.runId !== runId || actual.active.sessionId !== sessionId) {
        setNotice({ tone: 'bad', message: '当前请求无法再追加消息，草稿已保留。' }); return;
      }
      const [sequence, originalRun] = await Promise.all([
        window.flowmate.querySessionInput({ sessionId }), window.flowmate.queryRun(runId),
      ]);
      if (!sequence.ok || sequence.data.nextClientSequence === null || !originalRun.ok || originalRun.data.kind !== 'agent') {
        setNotice({ tone: 'bad', message: '无法确认当前请求是否可追加消息，草稿已保留。' }); return;
      }
      if (originalRun.data.runId === runId && originalRun.data.sessionId === sessionId) setRun(originalRun.data);
      const clientSequence = sequence.data.nextClientSequence;
      const current = workspaceRef.current;
      if (!researchSelected && (!workspaceReady(workspaceStateRef.current) || workspacePendingRef.current)) return;
      const hasWorkspace = originalRun.data.config.workspaceContext !== undefined;
      if (hasWorkspace && (!current || current.sessionId !== sessionId)) {
        setNotice({ tone: 'bad', message: '请先选择当前请求关联的发票再追加消息。草稿已保留。' }); return;
      }
      const request: DesktopSessionInputRequest = { sessionId, clientSequence, mode, runId, text: prompt, focus,
          ...(hasWorkspace && current ? { workspace: { revision: current.revision, documentRef: current.documentRef,
          jobId: current.jobId, candidateRef: current.candidateRef, sessionId } } : {}),
      };
      const accepted = await window.flowmate.submitInput(request);
      if (!accepted.ok) {
        if (accepted.error.code === 'operation_result_unknown' || accepted.error.code === 'input_delivery_unknown') {
          unknownInputs.current.set(sessionId, { ...request, submittedDraft });
          if (selectedSessionIdRef.current === sessionId) setUnknownInput({ sessionId, clientSequence });
        }
        setNotice({ tone: 'bad', message: errorMessage(accepted) }); return;
      }
      const currentDraft = chatDrafts.current.get(draftKey(sessionId)) ?? '';
      const remainingDraft = currentDraft === submittedDraft ? '' : currentDraft.startsWith(`${submittedDraft}\n\n`)
        ? currentDraft.slice(submittedDraft.length + 2) : currentDraft;
      chatDrafts.current.set(draftKey(sessionId), remainingDraft);
      if (selectedSessionIdRef.current === sessionId) updateChatInput(remainingDraft);
      await loadSessionInputs(sessionId);
    } finally { inputSubmittingRef.current = false; setInputSubmitting(false); }
  }

  async function setSessionStatus(sessionId: number, status: 'active' | 'archived') {
    const session = sessions.find(item => item.sessionId === sessionId);
    if (!session || sessionMutating) return;
    setSessionMutating(true);
    try {
      const result = await window.flowmate.setSessionStatus({ sessionId, expectedStatus: session.status, status });
      if (!result.ok) { setNotice({ tone: 'bad', message: errorMessage(result) }); return; }
      setSessions(items => items.map(item => item.sessionId === sessionId ? result.data : item));
      await loadWorkspace();
      if (selectedSessionIdRef.current === sessionId) {
        sessionLoadSequence.current += 1;
        setSelectedSession(result.data);
        void queryChatMessages(sessionId);
      }
      void loadSessionList();
      setNotice({ tone: 'good', message: status === 'archived' ? '会话已归档，消息和草稿已保留。' : '可以继续此会话。' });
    } finally { setSessionMutating(false); }
  }

  function historyBranchSaved(sessionId: number) {
    if (selectedSessionIdRef.current !== sessionId) return;
    const branchMessages = { ...emptyMessageState(sessionId), closedRuns: new Set(messageStates.current.get(sessionId)?.closedRuns ?? []) };
    messageStates.current.set(sessionId, branchMessages); messageCursors.current.delete(sessionId); historyPositions.current.delete(sessionId);
    setMessageState(branchMessages); void queryChatMessages(sessionId);
  }

  async function selectFork(result: ForkSessionResult, current: () => boolean): Promise<boolean> {
    if (!current() || !await confirmFormLeave() || !current()) return false;
    const valid = current;
    const saved = await mutateWorkspace(async workspace => {
      if (!valid()) return { ok: false, error: { code: 'state_conflict', category: 'runtime', retryable: false, message: '已切换会话。' } };
      const update = await window.flowmate.updateWorkspace({ expectedRevision: workspace.revision, change: { kind: 'session', sessionId: result.session.sessionId } });
      return update.ok ? { ok: true, data: { workspace: update.data } } : update;
    }, { kind: 'session', sessionId: result.session.sessionId }, valid);
    if (!valid() || !saved || saved.workspace.sessionId !== result.session.sessionId) return false;
    selectSession(result.session.sessionId, true); closeSessionDetails(); void loadSessionList(); return true;
  }

  async function branchSession(targetEntryId: string) {
    const sessionId = selectedSessionIdRef.current;
    const position = sessionId === null ? undefined : historyPositions.current.get(sessionId);
    if (!sessionId || !position || sessionMutating || historyLoading) return;
    const epoch = workspaceHostEpoch.current, selection = sessionLoadSequence.current;
    const current = () => epoch === workspaceHostEpoch.current && selection === sessionLoadSequence.current && selectedSessionIdRef.current === sessionId;
    setSessionMutating(true);
    try {
      const result = await window.flowmate.branchSession({ sessionId, expectedLeafId: position.leafId,
        expectedEntryCount: position.entryCount, expectedCommitRevision: position.commitRevision, targetEntryId });
      if (!current()) return;
      if (!result.ok) { setNotice({ tone: 'bad', message: errorMessage(result) }); return; }
      historyBranchSaved(sessionId);
      setNotice({ tone: 'good', message: '已保存会话位置，下次发送会从此回复继续。' });
    } catch { if (current()) setNotice({ tone: 'bad', message: '无法读取历史。' }); }
    finally { if (current()) setSessionMutating(false); }
  }

  async function newChatAndSend() {
    const prompt = chatInputRef.current.trim();
    if (!prompt || !runtimeReady || busy) return;
    if (!workspaceReady(workspaceStateRef.current) || workspacePendingRef.current) return;
    const epoch = workspaceHostEpoch.current;
    const initial = workspaceRef.current;
    const created = await createNewSession(true);
    if (!created) return;
    // A create may have queued its own selection and the user's later selection.
    // Wait for those facts, without repeating either write or replacing the later choice.
    while (workspacePendingRef.current && epoch === workspaceHostEpoch.current) await workspaceChanges.current;
    const scene = workspaceRef.current;
    if (epoch !== workspaceHostEpoch.current || !workspaceReady(workspaceStateRef.current) || !scene) return;
    const detached = selectedSessionIdRef.current !== created.sessionId || scene.sessionId !== created.sessionId;
    const sameBusiness = initial?.documentRef?.id === scene.documentRef?.id && initial?.documentRef?.version === scene.documentRef?.version
      && initial?.jobId === scene.jobId && initial?.candidateRef?.id === scene.candidateRef?.id && initial?.candidateRef?.sequence === scene.candidateRef?.sequence;
    if (!sameBusiness || initial?.activeView !== scene.activeView || !sameWorkspaceSelection(initial?.selection ?? null, scene.selection)
      || detached && (scene.documentRef || scene.jobId || scene.candidateRef || scene.selection || workingDirectory)) {
      setNotice({ tone: 'info', message: '发票上下文已变化，请在新会话中核对草稿后再发送。' }); return;
    }
    await sendChatMessage({ sessionId: created.sessionId, prompt, scene, hostEpoch: epoch, detached });
  }

  function applyAgentFinish(event: Extract<AgentRunEvent, { type: 'run_finished' }>, turnId: string) {
    setChatTurns((turns) => turns.filter((turn) => turn.id !== turnId));
    if (selectedSessionIdRef.current !== event.sessionId) return;
    if (!event.result.ok) {
      setRunFeedbacks((items) => [...items.filter((item) => item.runId !== event.runId),
        { runId: event.runId, status: 'failed', error: errorMessage(event.result) }]);
      return;
    }
    const outcome = event.result.data;
    if (outcome.status !== 'completed') {
      setRunFeedbacks((items) => [...items.filter((item) => item.runId !== event.runId),
        { runId: event.runId, status: outcome.status, error: outcome.error ? errorMessage({ error: outcome.error }) : null }]);
    }
  }

  async function cancelAgentRun() {
    const runId = activeAgentRunIdRef.current;
    if (!busy) return;
    setCancelPending(true);
    if (runId === null) {
      agentStopRequested.current = true;
      setNotice({ tone: 'info', message: '已请求停止，正在等待原请求反馈。' });
      return;
    }
    await requestAgentCancellation(runId);
  }

  async function requestAgentCancellation(runId: number) {
    if (invoiceFormRef.current?.runId === runId) publishInvoiceForm(cancelInvoiceFormRun(invoiceFormRef.current));
    setCancelPending(true);
    const result = await window.flowmate.cancelRun(runId);
    if (!result.ok) {
      setCancelPending(false);
      setNotice({ tone: 'bad', message: errorMessage(result) });
      return;
    }
    setNotice({ tone: 'info', message: result.data.accepted
      ? '已提交停止请求，正在等待确认。'
      : '回复已经结束，已保存的结果显示在对话里。' });
  }

  async function cancelRequest() {
    if (!activeRequestId || !busy) return;
    setCancelPending(true);
    const result = await window.flowmate.cancelProvider(activeRequestId);
    if (!result.ok) {
      setNotice({ tone: 'bad', message: errorMessage(result) });
      return;
    }
    setNotice({ tone: 'info', message: result.data.accepted
      ? '已提出停止请求，正在等待模型服务确认。'
      : '当前没有进行中的请求，已保存的结果仍可查看。' });
  }

  async function loadRun(id: number) {
    const result = await window.flowmate.queryRun(id);
    if (result.ok) setRun(result.data);
    else setNotice({ tone: 'bad', message: errorMessage(result) });
  }

  async function removeModel() {
    if (!state || !selectedModelId || !persistedModel) return;
    const models = state.settings.models.filter((model) => model.id !== selectedModelId);
    const saved = await window.flowmate.saveSettings({
      ...state.settings,
      profile: profileDraft,
      models,
      defaultModelId: models[0]?.id ?? null,
    });
    if (!saved.ok) { setNotice({ tone: 'bad', message: errorMessage(saved) }); return; }
    const hostSequence = hostStateSequence.current;
    const refreshed = await window.flowmate.getState();
    if (refreshed.ok && hostSequence === hostStateSequence.current) receiveDesktopState(refreshed.data);
    setRun(null);
    setNotice({ tone: 'good', message: '已移除模型配置。' });
  }

  const workspaceDocument = documents.find(item => item.documentRef.id === workspace?.documentRef?.id
    && item.documentRef.version === workspace.documentRef.version)
    ?? (workspace?.documentRef && historicalDocuments[workspace.documentRef.id]?.documentRef.version === workspace.documentRef.version
      ? historicalDocuments[workspace.documentRef.id]! : null);
  const workspaceParsed = parsedPage && parsedPage.documentRef.id === workspace?.documentRef?.id
    && parsedPage.documentRef.version === workspace.documentRef.version && parsedPage.parsedArtifactId === workspaceDocument?.parsedArtifactId ? parsedPage : null;
  const workspaceOriginal = originalImage && originalImage.documentRef.id === workspace?.documentRef?.id
    && originalImage.documentRef.version === workspace.documentRef.version ? originalImage : null;
  const workspaceIndex = parsedIndex && parsedIndex.documentRef.id === workspace?.documentRef?.id
    && parsedIndex.documentRef.version === workspace.documentRef.version && parsedIndex.parsedArtifactId === workspaceDocument?.parsedArtifactId ? parsedIndex : null;

  const invoiceFormControls = invoiceForm || candidateDetail && workspace?.candidateRef?.id === candidateDetail.candidate.candidateId ? <>
              {candidateDetail && workspace?.candidateRef?.id === candidateDetail.candidate.candidateId && candidateDetail.candidate.status !== 'accepted' && <div className="button-row"><button className="secondary-button" disabled={!dependentReady || !runtimeReady || !modelReady || busy || formPreparing || formSubmitting || formOutcomeUnknown || humanOperationUnknown || invoiceForm?.dirty || !workspace?.sessionId || candidateDetail.candidate.status !== 'generated'}
                onClick={() => void fillInvoiceForm()}>填入表单</button>
                {personalReview && personalReview.jobId === workspace?.jobId && personalReview.documentRef.id === workspace?.documentRef?.id
                  && personalReview.documentRef.version === workspace.documentRef.version && personalReview.candidateRef?.id === workspace.candidateRef?.id
                  && personalReview.candidateRef?.sequence === workspace.candidateRef?.sequence && <button className="secondary-button" disabled={!dependentReady || !runtimeReady || busy || formPreparing || formSubmitting || formOutcomeUnknown || humanOperationUnknown || invoiceForm?.dirty || candidateDetail.candidate.status !== 'generated'}
                  onClick={() => void beginPersonalInvoiceForm()}>为发票事项准备表单</button>}
                <button className="secondary-button" disabled={!dependentReady || !runtimeReady || busy || formPreparing || formSubmitting}
                  onClick={() => void beginEditInvoiceForm()}>编辑结果</button></div>}
              {invoiceForm && <InvoiceFormEditor state={invoiceForm} feedback={formFeedback} disabled={!dependentReady || !invoiceForm.valid || busy || formPreparing || formSubmitting}
                onChange={changeInvoiceFormDraft} onDiscard={() => void discardInvoiceChanges()} onQuery={() => void checkFillStatus()}
                canQuery={invoiceForm.runId !== null || pendingFill.current !== null} canDiscard={!busy && !formPreparing && !formSubmitting && !humanOperationUnknown}
                canDecide={!waitingForPersonalForm(invoiceForm)}
                operationUnknown={humanOperationUnknown} onSave={() => void saveInvoiceResult()} onAccept={() => void decideInvoiceResult('accept')} onReject={() => void decideInvoiceResult('reject')} />}
              {candidateDetail?.candidate.status === 'accepted' && <div className="button-row">{(['json', 'csv', 'markdown'] as const).map(format =>
                <button key={format} className="secondary-button" disabled={formSubmitting || humanOperationUnknown} onClick={() => void exportInvoiceResult(format)}>导出 {format === 'markdown' ? 'Markdown' : format.toUpperCase()}</button>)}</div>}
              <button className="text-button" disabled={formSubmitting} onClick={() => void checkHumanOperation()}>检查原回执</button>
            </> : null;

  const evaluationStatusControl = evaluationView.control && evaluationView.control.state !== 'idle' && <section className="evaluation-global" aria-label="全局评测控制">
        <button className="text-button" onClick={() => navigate('evaluation')}>评测：{displayStatus(evaluationView.control.state)}</button>
        {evaluationBusy(evaluationView.control) && <button className="secondary-button" disabled={!['preparing', 'running', 'cancelling'].includes(evaluationView.control.state)}
          onClick={() => void stopEvaluation()}>停止评测</button>}
      </section>;

  return (
    <div ref={panels.shellRef} style={panels.style} className={`desktop-shell theme-${profileDraft.theme} ${panels.dragging ? 'panels-resizing' : ''}`}>
      {panels.separators}
      {rejectPrompt && <div role="dialog" aria-modal="true" aria-label="拒绝发票结果"
        style={{ position: 'fixed', inset: 0, zIndex: 100, background: 'rgba(0,0,0,.45)', display: 'grid', placeItems: 'center' }}>
        <section className="panel" style={{ maxWidth: 440, padding: 24 }}><h2>拒绝发票结果</h2>
          <label className="field"><span>拒绝原因</span><textarea autoFocus value={rejectReason} maxLength={256}
            onChange={event => setRejectReason(event.target.value)} /></label><div className="button-row">
            <button className="secondary-button" onClick={() => setRejectPrompt(false)}>取消</button>
            <button className="danger-action" disabled={!rejectReason.trim()} onClick={() => void decideInvoiceResult('reject', rejectReason)}>拒绝结果</button>
          </div></section></div>}
      {formLeavePrompt && <div role="dialog" aria-modal="true" aria-label="发票有未保存的更改"
        style={{ position: 'fixed', inset: 0, zIndex: 100, background: 'rgba(0,0,0,.45)', display: 'grid', placeItems: 'center' }}>
        <section className="panel" style={{ maxWidth: 440, padding: 24 }}><h2>发票有未保存的更改</h2>
          <p>手动更改仍在本地草稿中。</p><div className="button-row">
            <button className="secondary-button" autoFocus disabled={formSubmitting} onClick={() => void resolveFormLeave(false)}>继续编辑</button>
            <button className="secondary-button" disabled={formSubmitting || !invoiceForm?.valid} onClick={() => void saveInvoiceResult().then(saved => { if (saved) void resolveFormLeave(true); })}>保存结果</button>
            <button className="danger-action" onClick={() => void resolveFormLeave(true)}>放弃更改</button>
          </div></section></div>}
      <aside className={`rail ${navOpen ? 'expanded' : ''}`} data-testid="workspace-sidebar"
        onKeyDown={(event) => { if (event.key === 'Escape' && navOpen) { setNavOpen(false); navToggleRef.current?.focus(); } }}>
        <div className="brand-lockup">
          <span className="brand-mark" aria-hidden="true">F</span>
          <span className="brand-wordmark"><strong>Flowmate</strong><small>本地工作区</small></span>
          <button ref={navToggleRef} type="button" className="rail-toggle" aria-label={navOpen ? '收起导航' : '展开导航'}
            aria-expanded={navOpen} onClick={() => setNavOpen((open) => !open)}>{navOpen ? '×' : '☰'}</button>
        </div>
        <button className="sidebar-new-chat" type="button" aria-label="新建对话" title="新建对话" disabled={!state?.ready || sessionLoading || sessionMutating}
          onClick={() => { void navigate('conversation').then(moved => { if (moved) void createNewSession(); }); }}>
          <NavigationIcon name="new-chat" /><span>新建对话</span>
        </button>
        <nav aria-label="工作区导航">
          <span className="rail-caption">工作</span>
          {([
            ['personal', pageLabels['personal']],
            ['workspace', pageLabels['workspace']],
            ['workspace-detail', pageLabels['workspace-detail']],
            ['tasks', pageLabels['tasks']],
            ['chats', pageLabels['chats']],
            ['research', pageLabels['research']],
            ['activity', pageLabels['activity']],
          ] as const).map(([target, label]) => <button key={target} type="button"
            className={`nav-item ${page === target ? 'active' : ''}`} aria-label={label} title={label}
            aria-current={page === target ? 'page' : undefined} onClick={() => navigate(target)}>
            <span className="nav-glyph"><NavigationIcon name={target} /></span><span>{label}</span>
          </button>)}
          <span className="rail-caption setup-caption">配置</span>
          {([
            ['models', pageLabels['models']],
            ['evaluation', pageLabels['evaluation']],
            ['prompts', pageLabels['prompts']],
            ['skills', pageLabels['skills']],
            ['extensions', pageLabels['extensions']],
          ] as const).map(([target, label]) => <button key={target} type="button"
            className={`nav-item ${page === target ? 'active' : ''}`} aria-label={label} title={label}
            aria-current={page === target ? 'page' : undefined} onClick={() => navigate(target)}>
            <span className="nav-glyph"><NavigationIcon name={target} /></span><span>{label}</span>
          </button>)}
        </nav>
        <section className="sidebar-recents" aria-label="最近会话">
          <div className="sidebar-section-head"><span>最近会话</span><button type="button" onClick={() => navigate('chats')}>查看全部</button></div>
          {sessions.filter(session => session.status === 'active').slice(0, 5).map((session) => <div key={session.sessionId} className="sidebar-chat-row">{sidebarRenameId === session.sessionId
            ? <form className="sidebar-chat-edit" onSubmit={async (event) => {
              event.preventDefault();
              if (await renameSession(session.sessionId, sidebarRenameTitle.trim())) setSidebarRenameId(null);
            }}><input autoFocus aria-label="会话名称" value={sidebarRenameTitle} maxLength={120}
              onChange={(event) => setSidebarRenameTitle(event.target.value)} />
              <button type="submit" disabled={sessionMutating || !sidebarRenameTitle.trim()}>保存</button>
              <button type="button" onClick={() => setSidebarRenameId(null)}>取消</button>
            </form>
            : <><button type="button" data-session-id={session.sessionId}
            className={`sidebar-chat ${session.sessionId === selectedSessionId ? 'selected' : ''}`}
            aria-label={`打开会话 ${chatTitle(session.title)}`}
            aria-current={session.sessionId === selectedSessionId ? 'true' : undefined}
            onClick={() => openChat(session.sessionId)}>
            <span className="sidebar-chat-mark" aria-hidden="true">◌</span>
            <span className="sidebar-chat-title">{chatTitle(session.title)}</span>
          </button><button className="sidebar-chat-rename" type="button" aria-label={`重命名会话 ${chatTitle(session.title)}`}
            disabled={sessionMutating || session.status === 'archived'} onClick={() => {
              setSidebarRenameId(session.sessionId);
              setSidebarRenameTitle(chatTitle(session.title));
            }}>重命名</button></>}</div>)}
          {sessions.length === 0 && <p className="sidebar-empty">最近会话会显示在这里。</p>}
        </section>
        <div className="rail-bottom">
          <button className={`nav-item ${page === 'settings' ? 'active' : ''}`} type="button" aria-label="设置" title="设置"
            aria-current={page === 'settings' ? 'page' : undefined} onClick={() => navigate('settings')}>
            <span className="nav-glyph"><NavigationIcon name="settings" /></span><span>设置</span>
          </button>
          <div className="sidebar-status"><span className={`status-dot ${state?.ready ? 'is-ready' : 'is-error'}`} />
            <span>{state?.ready ? '就绪' : '不可用'}</span></div>
        </div>
      </aside>

      <main className="workspace" data-testid="main-content" hidden={chatPresentation === 'main'}>
        {chatPresentation === 'sidebar' && evaluationStatusControl}
        {sourceReview && <section className="panel invoice-evidence" aria-label="来源依据">
          <div className="panel-head"><h2>来源依据</h2><button className="text-button" onClick={() => { sourceReviewGeneration.current++; setSourceReview(null); }}>关闭来源</button></div>
          <p>{documents.find(item => item.documentRef.id === sourceReview.source.documentId)?.displayName
             ?? historicalDocuments[sourceReview.source.documentId]?.displayName ?? '发票'} · 第 {sourceReview.source.page} 页</p>
          <p>引文： {sourceReview.source.quote ?? '未保存'}</p>
          {sourceReview.loading && <p role="status">正在加载来源内容…</p>}
          {sourceReview.error && <p role="alert">{sourceReview.error}<button className="text-button" onClick={() => void reviewInvoiceSource(sourceReview.source)}>重新加载来源</button></p>}
          {sourceReview.text !== null && <pre>{sourceReview.text || '未提取到文本'}</pre>}
        </section>}
        {(!state?.ready || state.backgroundService && state.backgroundService.state !== 'disabled') && <header className="topline">
          <div className="top-state" role="status"><span className={`status-dot ${state?.ready ? 'is-ready' : 'is-error'}`} />{state?.backgroundService && state.backgroundService.state !== 'disabled'
            ? state.backgroundService.state === 'ready' ? '后台服务已连接' : '后台服务需要检查' : '离线'}</div>
        </header>}

        {personalReview && (page === 'workspace' || page === 'workspace-detail') && workspace?.documentRef?.id === personalReview.documentRef.id
          && workspace.documentRef.version === personalReview.documentRef.version && <section className="notice personal-review-return" aria-label="发票事项复核">
            <span>接受发票结果后，返回发票事项确认此票的处置。</span>
            <button type="button" disabled={formSubmitting || formPreparing || workspacePending > 0} onClick={() => void navigate('personal')}>返回发票事项</button>
          </section>}

        <PromptOptimizer visible={page === 'prompts'} hostEpoch={workspaceHostEpoch.current} ready={Boolean(modelReady && runtimeReady && !busy && !saving)}
          model={persistedModel} onUse={text => { updateChatInput(chatInputRef.current ? `${chatInputRef.current}\n\n${text}` : text); chatComposerRef.current?.focus(); }} />
        {page === 'conversation' ? null : page === 'evaluation' ? <EvaluationPage desktop={state} control={evaluationView.control} revision={() => evaluationViewRef.current.revision}
          traceTarget={evaluationTraceTarget} onOpenActivity={(runId, sessionId) => { void navigate('activity').then(moved => { if (moved) observeActivity(runId, sessionId); }); }}
          onControl={receiveEvaluationControl} onModels={() => navigate('models')} /> : page === 'prompts' ? null : page === 'workspace' ? (
          <InvoicesPage
            workspace={workspace}
            documents={documents}
            historicalDocument={historicalInvoice}
            historicalView={historicalInvoiceView}
            candidates={candidateSummaries}
            candidateDetail={candidateDetail}
            onOpenContextBasis={candidate => void openCandidateContextBasis(candidate)}
            onReviewSource={source => void reviewInvoiceSource(source)}
            onSelectCandidate={(jobId, candidateId) => void selectCandidate(jobId, candidateId)}
            formControls={invoiceFormControls}
            dependentReady={dependentReady}
            taskGoal={taskGoal}
            parsedPage={parsedPage}
            originalImage={originalImage}
            notice={notice}
            onImport={() => void importInvoice()}
            onSelectDocument={(id) => void selectWorkspaceDocument(id)}
            onHideDocument={(id) => void hideInvoice(id)}
            hidingDocumentId={hidingDocumentId}
            onStartTask={() => void startTask()}
            onOpenCandidate={(jobId, candidateId) => void openCandidate(jobId, candidateId)}
            onTaskGoalChange={setTaskGoal}
            onChangeView={(view) => { if (historicalInvoice) setHistoricalInvoiceView(view); else void changeWorkspace({ kind: 'view', view }); }}
            onRefresh={() => void loadProductOverview()}
            onRevokeModelAccess={() => void revokeModelAccess()}
            revokingAccess={revokingAccess}
          />
        ) : page === 'workspace-detail' ? (
          <WorkspacePage workspace={workspace} state={workspaceState}
            document={workspaceDocument}
            job={jobs.find(item => item.jobId === workspace?.jobId) ?? (workspace?.jobId ? historicalJobs[workspace.jobId] ?? null : null)}
            chatName={selectedSession?.title ?? sessions.find(item => item.sessionId === workspace?.sessionId)?.title ?? null}
            candidate={workspaceCandidate ?? candidateDetail} candidateLoading={workspaceCandidateLoading} candidateError={workspaceCandidateError}
            parsedPage={workspaceParsed} original={workspaceOriginal} materialLoading={materialLoading} materialError={materialError}
            pages={workspaceIndex?.pages.map(page => page.page) ?? []}
            originalPageSelectable={!!workspaceIndex?.pages.some(page => page.page === 1)} view={localWorkspaceView ?? workspace?.activeView ?? 'original'}
            dependentReady={dependentReady} formControls={invoiceFormControls}
            onRefresh={() => void restoreWorkspace()}
            onView={view => { setLocalWorkspaceView(null); void changeWorkspace({ kind: 'view', view }); }}
            onPage={number => void readParsedPage(number)}
            onMoreBlocks={() => parsedPage && void readParsedPage(parsedPage.page, true)}
            onSelection={selection => void changeWorkspace({ kind: 'selection', selection })}
            onSource={source => void selectWorkspaceSource(source)}
            onSelectCandidate={(jobId, candidateId) => void selectCandidate(jobId, candidateId)} />
        ) : page === 'tasks' ? (
          <TasksPage
            workspace={workspace}
            documents={documents}
            historicalDocuments={historicalDocuments}
            historicalJobs={historicalJobs}
            jobs={jobs}
            selectedJobId={historyJobId ?? workspace?.jobId ?? null}
            candidates={candidateSummaries}
            candidateDetail={candidateDetail}
            onOpenContextBasis={candidate => void openCandidateContextBasis(candidate)}
            onReviewSource={source => void reviewInvoiceSource(source)}
            activity={activity}
            notice={notice}
            onOpenJob={(jobId) => void openJob(jobId)}
            onHideJob={(jobId) => void hideProcessing(jobId)}
            onOpenCandidate={(jobId, candidateId) => void openCandidate(jobId, candidateId)}
            onSelectCandidate={(jobId, candidateId) => void selectCandidate(jobId, candidateId)}
          />
        ) : page === 'chats' ? (
          <ChatsPage sessions={sessions} selectedSessionId={selectedSessionId} activeSessionId={activeAgentSessionId}
            managementBlocked={!state?.ready || !runtimeState || runtimeState.blocked} hasMore={sessionCursor !== null}
            workingDirectory={workingDirectory} onChooseDirectory={() => void chooseWorkingDirectory()}
            onClearDirectory={() => setWorkingDirectory('')}
            runDirectory={run?.kind === 'agent' && typeof run.config.workingDirectory === 'string'
              ? { runId: run.runId, directory: run.config.workingDirectory } : null}
            ready={Boolean(state?.ready && !sessionLoading && !sessionMutating)}
            mutating={sessionMutating} notice={notice} onSelect={openChat}
            onRename={renameSession} onDelete={deleteSession} onSetStatus={setSessionStatus} onLoadMore={() => void loadMoreSessions()} />
        ) : page === 'personal' && state ? (
          <PersonalAgentPage key={`personal:${workspaceHostEpoch.current}`} ready={state.ready} hostEpoch={workspaceHostEpoch.current}
            models={state.settings.models} mode={personalMode} onModeChange={setPersonalMode} onModels={() => void navigate('models')} onOpenInvoice={openPersonalInvoice} />
        ) : page === 'research' && state ? (
          <ResearchPage key={`research:${workspaceHostEpoch.current}`} ready={state.ready} documents={documents} restoreError={researchRestoreError}
            canRun={canChat && researchSelected} selectedId={researchTask?.researchId ?? null} refreshToken={`${contextRefresh}:${busy}:${runId}`}
            onSelect={(task, draft) => { setResearchRestoreError(null); setResearchTask(task); selectSession(task.sessionId, draft !== undefined, true); if (draft !== undefined) updateChatInput(draft); void loadSessionList(); }}
            onUpdated={task => setResearchTask(current => current?.researchId === task.researchId ? task : current)}
            onFocusAssistant={() => chatComposerRef.current?.focus()}
            running={busy && researchTask?.sessionId === activeAgentSessionId} stopping={cancelPending} onStop={() => void cancelAgentRun()}
            onRun={(text, intent, execution) => void sendChatMessage(undefined, { text, intent, execution })} />
        ) : page === 'activity' ? (
          <ActivityPage key={`activity:${workspaceHostEpoch.current}`} hostEpoch={workspaceHostEpoch.current} ready={Boolean(state?.ready)}
            sessions={sessions} selectedSessionId={selectedSessionId} jobs={jobs} documents={documents}
            onOpenContextBasis={basis => openSessionDetails(basis.sessionId, basis)}
            onOpenEvaluationTrace={(runId, sessionId) => { void navigate('evaluation').then(moved => { if (moved) setEvaluationTraceTarget({ runId, sessionId }); }); }}
            currentRun={run} runtime={runtimeState} view={activityView} snapshot={activitySnapshot} tools={activityTools}
            snapshotError={activitySnapshotError} toolsError={activityToolsError} toolsVerified={activityToolsVerified}
            nextToolId={activityToolCursor} toolsLoading={activityToolsLoading} onLoadMoreTools={() => void loadEarlierActivityTools()}
            onClearObservation={clearActivityObservation}
            onObserve={observeActivity} onRefresh={refreshObservedActivity} onSegment={after => chooseActivitySegment(after)}
            onRetryPrefix={() => chooseActivitySegment(null)}
            onOpenInvoice={id => { void navigate('workspace').then(moved => { if (moved) void selectWorkspaceDocument(id); }); }}
            onOpenProcessing={id => { void navigate('tasks').then(moved => { if (moved) void openJob(id); }); }} />
        ) : page === 'extensions' && state ? (
          <ExtensionsPage key={`extensions:${workspaceHostEpoch.current}`} hostEpoch={workspaceHostEpoch.current} ready={state.ready}
            settings={state.settings} selectedSessionId={selectedSessionId ?? workspace?.sessionId ?? null} refreshToken={contextRefresh}
            onSaved={async () => { const next = await window.flowmate.getState(); if (next.ok) receiveDesktopState(next.data); }} />
        ) : page === 'skills' ? (
          <ResourcePage key={`${page}:${workspaceHostEpoch.current}`} kind='skill' hostEpoch={workspaceHostEpoch.current}
            ready={Boolean(state?.ready)} revision={state?.settings.revision ?? 0} onSaved={async () => { const next = await window.flowmate.getState(); if (next.ok) receiveDesktopState(next.data); }} />
        ) : (
          <section className="page-content">
            <div className="page-heading">
              <div><h1>{pageLabels[page]}</h1><p>{page === 'models'
                ? '配置助手可使用的模型。'
                : '调整这台设备上的使用偏好。'}</p></div>
            </div>

            {notice && <div className={`notice ${notice.tone}`} role="status">{notice.message}</div>}
            {!state?.ready && <div className="notice bad" role="alert">工作台正在连接。连接就绪后才能发送消息。</div>}

            {page === 'settings' && <div className="settings-tabs" role="tablist" aria-label="设置分类">{['General', 'LLM', 'Connections', 'Skills', 'Performance'].map((tab, index, tabs) =>
              <button key={tab} type="button" role="tab" id={`settings-tab-${tab}`} aria-controls={`settings-panel-${tab}`} aria-selected={settingsTab === tab}
                tabIndex={settingsTab === tab ? 0 : -1} onClick={() => setSettingsTab(tab)} onKeyDown={event => {
                  const next = event.key === 'ArrowRight' ? (index + 1) % tabs.length : event.key === 'ArrowLeft' ? (index + tabs.length - 1) % tabs.length
                    : event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1 : null;
                  if (next !== null) { event.preventDefault(); setSettingsTab(tabs[next]!); event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>('[role="tab"]')[next]?.focus(); }
                }}>{settingsLabels[tab]}</button>)}</div>}
            <div role={page === 'settings' ? 'tabpanel' : undefined} id={page === 'settings' ? `settings-panel-${settingsTab}` : undefined}
              aria-labelledby={page === 'settings' ? `settings-tab-${settingsTab}` : undefined}>
            {page === 'settings' && settingsTab === 'General' && <section className="panel settings-application"><div className="panel-head"><h2>应用</h2></div>
              <dl className="settings-facts"><div><dt>应用</dt><dd>Flowmate</dd></div><div><dt>版本</dt><dd>{state?.appVersion ?? '不可用'}</dd></div>
                <div><dt>助手状态</dt><dd>{!state?.ready ? '不可用' : runtimeReadFailed || !runtimeState ? '正在检查' : runtimeState.blocked ? '需要处理' : runtimeState.active ? '处理中' : '就绪'}</dd></div><div><dt>当前模型</dt><dd>{persistedModel?.name ?? '未选择'}</dd></div></dl></section>}
            {(page === 'models' || page === 'settings' && settingsTab === 'LLM') && <div className="model-layout">
              <section className="panel model-list-panel">
                <div className="panel-head"><div><h2>我的模型</h2></div><button className="quiet-button" onClick={() => { const fresh = blankModel(); setDraft(fresh); setSelectedModelId(fresh.id); setApiKey(''); setRun(null); setNotice(null); }}>添加模型</button></div>
                <div className="model-list">
                  {savedModels.length === 0 && <div className="empty-route"><div className="empty-symbol">＋</div><strong>还没有模型</strong><span>选择服务商和模型以开始。</span></div>}
                  {savedModels.map((model) => <button key={model.id} title={model.name} className={`route-row ${selectedModelId === model.id ? 'selected' : ''}`} onClick={() => selectModel(model.id)}>
                    <span className="route-icon">{(model.providerId ?? model.api).slice(0, 1).toUpperCase() || 'P'}</span>
                    <span className="route-name"><strong>{model.name}</strong></span>
                    <span className={`credential-pill ${state?.modelCredentials[model.id] === 'configured' ? 'ready' : ''}`}>{model.kind === 'legacy' ? '需要重新配置' : state?.modelCredentials[model.id] === 'configured' ? '已保存凭据' : state?.modelCredentials[model.id] === 'unavailable' ? '无法读取凭据' : '待填写密钥'}</span>
                  </button>)}
                </div>
              </section>

              <section className="panel config-panel">
                <div className="panel-head"><h2>模型配置</h2>{draft.kind === 'catalog' && <button type="button" className="quiet-button"
                  disabled={catalogLoading} onClick={() => void refreshCatalog()}>{catalogLoading ? '加载中…' : draft.providerId ? '刷新模型' : '刷新服务商'}</button>}</div>
                <div className="form-grid">
                  <div className="field full"><span>连接方式</span><div className="config-actions">
                    <button type="button" className="secondary-button" onClick={() => { setApiKey(''); setDraft((current) => ({ ...current, kind: 'catalog', providerId: null, baseUrl: '', api: '', model: '', contextWindow: null, maxTokens: null })); }}>目录模型</button>
                    <button type="button" className="secondary-button" onClick={() => { setApiKey(''); setDraft((current) => ({ ...current, kind: 'custom', providerId: null, baseUrl: '', api: '', model: '', contextWindow: null, maxTokens: null })); }}>自定义模型</button>
                  </div></div>
                  <label className="field full"><span>显示名称</span><input value={draft.name} onChange={(event) => updateDraft('name', event.target.value)} placeholder="常用模型" maxLength={128} /></label>
                  {draft.kind === 'legacy' && <p className="config-note">此旧模型需要重新选择，也可改为自定义模型。</p>}
                  {draft.kind === 'catalog' && <>
                    <label className="field full"><span>目录模型</span><select value={draft.providerId ?? ''} onChange={(event) => {
                      const providerId = event.target.value || null;
                      if (draft.providerId && draft.providerId !== providerId) setApiKey('');
                      setDraft((current) => ({ ...current, providerId, model: '' }));
                    }}>
                      <option value="">选择服务商</option>{catalog.map((provider) =>
                        <option key={provider.id} value={provider.id} disabled={!provider.authMethods.includes('api_key')}>{provider.name}{provider.authMethods.includes('api_key') ? '' : ' · 无法使用 API 密钥'}</option>)}
                    </select></label>
                    {catalogError && <p className="config-note catalog-error" role="alert">{catalogError}</p>}
                    <label className="field full"><span>模型</span><select value={draft.model} disabled={!selectedCatalogProvider?.authMethods.includes('api_key')} onChange={(event) => updateDraft('model', event.target.value)}>
                      <option value="">选择模型</option>{selectedCatalogProvider?.models.map((model) =>
                        <option key={model.id} value={model.id}>{model.name}</option>)}
                    </select></label>
                    {selectedCatalogModel && <>
                      <div className="field"><span>上下文窗口</span><output className="model-limit">{selectedCatalogModel.contextWindow.toLocaleString()} 词元</output></div>
                      <div className="field"><span>最大输出</span><output className="model-limit">{selectedCatalogModel.maxTokens.toLocaleString()} 词元</output></div>
                    </>}
                    <label className="field full"><span>API 密钥 <i>{keyReusable ? '已保存到系统凭据库' : '仅可写入'}</i></span><input type="password" value={apiKey} onChange={(event) => setApiKey(event.target.value)} placeholder={keyReusable ? '留空以沿用已保存的密钥' : '输入 API 密钥'} autoComplete="new-password" /></label>
                  </>}
                  {draft.kind === 'custom' && <>
                    <label className="field full"><span>服务地址</span><input value={draft.baseUrl} onChange={(event) => updateDraft('baseUrl', event.target.value)} placeholder="https://api.example.com/v1" autoCapitalize="off" spellCheck={false} /></label>
                    <label className="field full"><span>模型标识</span><input value={draft.model} onChange={(event) => updateDraft('model', event.target.value)} placeholder="model-name" autoCapitalize="off" spellCheck={false} /></label>
                    <label className="field"><span>API 协议</span><input value={draft.api} onChange={(event) => updateDraft('api', event.target.value)} placeholder="openai-completions" autoCapitalize="off" spellCheck={false} /></label>
                    <label className="field"><span>上下文窗口</span><input type="number" min="1" value={draft.contextWindow ?? ''} onChange={(event) => updateDraft('contextWindow', event.target.value ? Number(event.target.value) : null)} /></label>
                    <label className="field"><span>最大输出词元数</span><input type="number" min="1" value={draft.maxTokens ?? ''} onChange={(event) => updateDraft('maxTokens', event.target.value ? Number(event.target.value) : null)} /></label>
                    <label className="field"><span>支持思考</span><input type="checkbox" checked={draft.reasoning} onChange={(event) => updateDraft('reasoning', event.target.checked)} /></label>
                  </>}
                  {draft.kind === 'custom' && <label className="field full"><span>API 密钥 <i>{keyReusable ? '已保存到系统凭据库' : '仅可写入'}</i></span><input type="password" value={apiKey} onChange={(event) => setApiKey(event.target.value)} placeholder={keyReusable ? '留空以沿用已保存的密钥' : '输入 API 密钥'} autoComplete="new-password" /></label>}
                </div>
                {draft.kind === 'catalog' && <section className="model-subsection" aria-labelledby="model-auth-heading">
                  <h3 id="model-auth-heading">凭据</h3>
                  <p role="status">{!draft.providerId ? '请选择服务商和模型。'
                    : selectedCatalogProvider && !selectedCatalogProvider.authMethods.includes('api_key') ? '此服务商的连接方式不受支持，请更换服务商。'
                      : credentialStatus === 'unavailable' && isDraftSaved ? '系统凭据库不可用，恢复后可保存密钥。'
                        : apiKey.trim() ? '可以保存密钥。保存仅修改配置。'
                          : keyReusable ? '密钥已保存到系统凭据库。'
                            : '请先保存密钥，再测试连接或发送消息。'}</p>
                  <div className="model-subsection-actions">
                    {isDraftSaved && credentialStatus === 'configured' && <button className="text-button danger-text"
                      onClick={() => void logoutModel()}>移除密钥</button>}
                  </div>
                </section>}
                {isDraftSaved && credentialStatus === 'missing' && <p role="status">已保存的密钥不可用，请重新输入。</p>}
                <div className="config-actions">
                  {persistedModel && <button className="text-button danger-text" onClick={() => void removeModel()}>移除模型</button>}
                  <div className="action-spacer" />
                  <button className="secondary-button" onClick={() => void saveConfiguration()} disabled={saving || !state?.ready || draft.kind === 'legacy' || draft.kind === 'catalog' && Boolean(selectedCatalogProvider && !selectedCatalogProvider.authMethods.includes('api_key'))}>{saving ? '正在保存…' : '保存更改'}</button>
                </div>
                <section className="model-subsection model-check" aria-labelledby="model-check-heading">
                  <h3 id="model-check-heading">连接检查</h3>
                  <p>检查连接会发送一次模型请求，可能产生费用。</p>
                  <p role="status">{busy ? '正在检查模型连接…' : isDraftSaved && run
                    ? run.status === 'completed' ? '连接通过，模型已就绪。'
                      : run.status === 'cancelled' ? '连接检查已停止。' : '连接失败，请检查模型和密钥。'
                    : !isDraftSaved && persistedModel ? '请先保存模型配置，再检查连接。'
                      : persistedModel && credentialStatus !== 'configured' ? '请先保存密钥，再检查连接。'
                        : persistedModel ? '发送一条简短请求来检查连接。' : '请先添加模型。'}</p>
                  <div className="model-subsection-actions">
                    {busy ? <button className="secondary-button" onClick={() => void cancelRequest()} disabled={cancelPending}>停止检查</button>
                      : <button className="primary-button" onClick={() => void testConnection()} disabled={!canTest}>检查连接</button>}
                  </div>
                </section>
              </section>
            </div>}
            {page === 'models' && state && <EvaluationModels revision={state.settings.revision} settings={state.settings.evaluation}
              credentials={state.evaluationCredentials} ready={state.ready} onSaved={async () => {
                const next = await window.flowmate.getState(); if (!next.ok) throw Error('Saved settings unavailable'); receiveDesktopState(next.data);
              }} />}
            {page === 'settings' && settingsTab === 'General' && <section className="panel" aria-label="研究偏好"><div className="panel-head"><h2>研究偏好</h2></div>
              <label className="field"><span>研究偏好</span><textarea value={researchPreferencesDraft} maxLength={8192} rows={4}
                placeholder="对证据、比较和报告的要求…" onChange={event => setResearchPreferencesDraft(event.target.value)} /></label>
              <p>已保存的偏好用于后续发起的研究。</p><div className="config-actions"><span className="action-spacer" />
                <button className="secondary-button" disabled={saving || !state?.ready} onClick={() => void saveResearchPreferences()}>保存研究偏好</button></div>
            </section>}
            {page === 'settings' && settingsTab === 'General' && <section className="panel profile-panel settings-appearance"><div className="panel-head"><h2>外观</h2></div>
              <div className="profile-fields"><label className="field"><span>显示名称</span><input value={profileDraft.displayName} onChange={(event) => setProfileDraft((old) => ({ ...old, displayName: event.target.value }))} maxLength={80} /></label><label className="field"><span>主题</span><select value={profileDraft.theme} onChange={(event) => setProfileDraft((old) => ({ ...old, theme: event.target.value as typeof old.theme }))}><option value="system">跟随系统</option><option value="light">浅色</option><option value="dark">深色</option></select></label></div>
              <div className="config-actions"><span className="action-spacer" /><button className="secondary-button" onClick={() => void saveProfile()} disabled={saving || !state?.ready}>保存外观</button></div>
            </section>}
            {page === 'settings' && settingsTab === 'Performance' && <section className="panel diagnostics-panel"><div className="panel-head"><h2>运行状态</h2></div>{runtimeStatus}</section>}
            {page === 'settings' && settingsTab === 'Performance' && <details className="panel diagnostics-panel"><summary>诊断工具</summary>
              <div><p>应用： {state?.ready ? '就绪' : '不可用'}</p>
                <p>当前模型： {persistedModel ? credentialStatus === 'configured' ? '可连接' : '请检查凭据' : '未选模型'}</p>
                <div className="config-actions">
                  <button className="secondary-button" disabled={diagnosticsBusy !== null} onClick={() => void diagnosticsAction('refresh')}>收集诊断</button>
                  <button className="secondary-button" disabled={diagnosticsBusy !== null} onClick={() => void diagnosticsAction('export')}>导出诊断文件</button>
                  <button className="secondary-button" disabled={diagnosticsBusy !== null || state?.ready === true} onClick={() => void diagnosticsAction('recheck')}>重新检查连接</button>
                </div>
                {diagnosticsBusy && <p role="status">{diagnosticsBusy === 'recheck' ? '正在检查后台服务和已保存状态…' : diagnosticsBusy === 'export' ? '正在准备导出诊断…' : '正在收集诊断…'}</p>}
                {diagnosticsError && <p role="alert">{diagnosticsError}</p>}
                {diagnostics && <p data-testid="installation-diagnostics" role="status">诊断已收集，可以导出。</p>}
              </div>
            </details>}
            {page === 'settings' && settingsTab === 'Performance' && state?.backgroundService && <section className="panel" aria-label="后台服务连接"><h2>后台服务</h2>
              <p role="status">{displayStatus(state.backgroundService.state)}</p>{state.backgroundService.error && <p role="alert">{errorMessage({ error: state.backgroundService.error })}</p>}
              <p>启用时会保存离线备份，将已配置的凭据迁至服务账户，并移交后台任务。</p>
              <div className="button-row">
                {state.backgroundService.state === 'disabled' && <button type="button" disabled={activationBusy !== null} onClick={() => void serviceActivationAction('prepare')}>准备服务</button>}
                {state.backgroundService.installationId && (state.backgroundService.state === 'disabled' || state.backgroundService.activationOperationId && state.backgroundService.state !== 'ready')
                  && <button type="button" disabled={activationBusy !== null || state.backgroundService.state === 'stopping'} onClick={() => void serviceActivationAction('enable')}>
                    {state.backgroundService.activationOperationId ? '继续原启用操作' : '启用后台服务'}</button>}
                {(state.backgroundService.activationOperationId || activationRequest.current) && <button type="button" disabled={activationBusy !== null} onClick={() => void serviceActivationAction('query')}>检查启用状态</button>}
                <button type="button" disabled={activationBusy !== null} onClick={() => void window.flowmate.backgroundService.getServiceState().then(async result => {
                if (!result.ok) { setNotice({ tone: 'bad', message: errorMessage(result) }); return; }
                const refreshed = await window.flowmate.getState(); if (refreshed.ok) receiveDesktopState(refreshed.data);
              })}>刷新服务状态</button>
                {state.backgroundService.installationId && state.backgroundService.state !== 'disabled' && state.backgroundService.state !== 'blocked' && <button type="button" disabled={activationBusy !== null || state.backgroundService.state === 'starting'}
                  onClick={() => { const service = state.backgroundService!; if (!service.installationId) return;
                    void (service.state === 'ready' || service.state === 'stopping' ? window.flowmate.backgroundService.disconnect({ installationId: service.installationId })
                      : window.flowmate.backgroundService.connect({ installationId: service.installationId })).then(async result => {
                        if (!result.ok) setNotice({ tone: 'bad', message: errorMessage(result) }); const refreshed = await window.flowmate.getState(); if (refreshed.ok) receiveDesktopState(refreshed.data);
                      }); }}>{state.backgroundService.state === 'stopping' ? '检查前台是否已停止' : state.backgroundService.state === 'ready' ? '断开桌面连接' : '连接服务'}</button>}</div>
              {activationBusy && <p role="status">{activationBusy === 'prepare' ? '正在准备后台服务配置…' : activationBusy === 'query' ? '正在检查原启用操作…' : '正在继续交接后台任务…'}</p>}
              {activationView && <div data-testid="service-activation-facts"><p>{activationView.enabled ? '后台服务已启用' : '后台服务尚未启用'}</p>
                {activationView.error && <p role="alert">{errorMessage({ error: activationView.error })}</p>}</div>}
              {state.backgroundService.error?.code === 'service_elevation_required' && <p>请在管理员终端安装并启动已准备的 Flowmate 服务，再继续此操作。</p>}
            </section>}
            {page === 'settings' && settingsTab === 'Performance' && <section className="panel runtime-limits-panel" aria-labelledby="runtime-limits-heading">
              <div className="panel-head"><h2 id="runtime-limits-heading">运行限制</h2></div>
              <p>留空时沿用任务默认值。保存的限制用于新请求。</p>
              <RuntimeLimitFields value={runtimeDefaultsDraft} onChange={setRuntimeDefaultsDraft} prefix="默认" disabled={saving} />
              <div className="config-actions"><button className="secondary-button" onClick={() => void saveRuntimeLimits()} disabled={saving || !state?.ready}>保存运行限制</button></div>
            </section>}
            {page === 'settings' && settingsTab === 'LLM' && <details className="panel business-instructions"><summary>业务指令</summary>
              <ResourcePage embedded kind="prompt" hostEpoch={workspaceHostEpoch.current} ready={Boolean(state?.ready)} revision={state?.settings.revision ?? 0}
                onSaved={async () => { const next = await window.flowmate.getState(); if (next.ok) receiveDesktopState(next.data); }} /></details>}
            {page === 'settings' && settingsTab === 'Skills' && <ResourcePage embedded kind="skill" hostEpoch={workspaceHostEpoch.current} ready={Boolean(state?.ready)}
              revision={state?.settings.revision ?? 0} onSaved={async () => { const next = await window.flowmate.getState(); if (next.ok) receiveDesktopState(next.data); }} />}
            {page === 'settings' && settingsTab === 'Connections' && <><section className="panel"><div className="panel-head"><h2>模型连接</h2>
              <button className="text-button" onClick={() => setSettingsTab('LLM')}>管理模型</button></div><dl className="settings-facts">
                {savedModels.map(model => <div key={model.id}><dt>{model.name}</dt><dd>{state?.modelCredentials[model.id] === 'configured' ? '已保存密钥' : '需要密钥'}</dd></div>)}</dl>
              {!savedModels.length && <p className="connection-empty">尚未配置模型连接。</p>}</section>
              <MemorySettingsPanel hostEpoch={workspaceHostEpoch.current} ready={Boolean(state?.ready)} sessionId={selectedSessionId ?? workspace?.sessionId ?? null} />
              {state && <ExtensionsPage summary hostEpoch={workspaceHostEpoch.current} ready={state.ready} settings={state.settings}
                selectedSessionId={selectedSessionId ?? workspace?.sessionId ?? null} refreshToken={contextRefresh}
                onSaved={async () => { const next = await window.flowmate.getState(); if (next.ok) receiveDesktopState(next.data); }} />}
              <button className="secondary-button" onClick={() => void navigate('extensions')}>管理扩展</button></>}
            </div>
          </section>
        )}
      </main>
      <AgentChatPanel
        key={`chat:${workspaceHostEpoch.current}`}
        presentation={chatPresentation}
        evaluationStatusControl={chatPresentation === 'main' ? evaluationStatusControl : null}
        notice={chatPresentation === 'main' || page === 'research' || page === 'workspace-detail' ? notice : null}
        runtimeStatus={chatPresentation === 'main' && (!state?.ready || runtimeReadFailed || runtimeState?.blocked) ? runtimeStatus : null}
        hostEpoch={workspaceHostEpoch.current} hostReady={Boolean(state?.ready)}
        researchContext={page === 'research' || researchSelected}
        selectedSessionId={selectedSessionId}
        selectedSession={selectedSession}
        hasOlderRuns={selectedSession?.historyState === 'legacy-read-only' ? runCursor !== null : messageCursor !== null}
        canNewChatAndSend={canNewChatAndSend}
        onNewChatAndSend={() => void newChatAndSend()}
        onLoadOlderRuns={() => void loadOlderRuns()}
        turns={chatTurns}
        messages={messageState ? messageViewsForDisplay(messageState) : []}
        ownsRun={runId => knownRunSessions.current.get(runId) === selectedSessionId}
        unconfirmedCount={messageState ? [...messageState.liveByRun]
          .filter(([runId]) => messageState.closedRuns.has(runId)).reduce((total, [, items]) => total + items.size, 0) : 0}
        historyLoading={historyLoading}
        historyError={historyError}
        runFeedbacks={runFeedbacks}
        onRefreshHistory={() => { if (selectedSessionIdRef.current !== null) void loadSession(selectedSessionIdRef.current); }}
        onSessionDetails={() => { if (selectedSessionIdRef.current !== null) openSessionDetails(selectedSessionIdRef.current); }}
        transcriptRef={chatTranscriptRef}
        input={chatInput}
        composerRef={chatComposerRef}
        onInputChange={updateChatInput}
        onSend={() => void sendAssistantMessage()}
        onAppend={mode => void appendChatInput(mode)}
        canAppend={canAppend}
        inputReadError={inputReadError}
        queuedInputCount={queuedInputCount}
        unknownInput={unknownInput !== null}
        onCheckInputStatus={() => void checkInputStatus()}
        onBranch={entryId => void branchSession(entryId)}
        canBranch={Boolean(state?.ready && runtimeState && !runtimeState.blocked
          && runtimeState.active?.sessionId !== selectedSessionId && activeAgentSessionId !== selectedSessionId
          && !sessionMutating && !historyLoading && !historyError && selectedForSend?.availability === 'ready'
          && selectedForSend.status === 'active' && !selectedForSend.deletePending && !selectedForSend.modelUseBlocked
          && selectedForSend.historyState === 'recoverable')}
        onCancel={() => void cancelAgentRun()}
        enabled={canChat}
        busy={busy}
        cancelPending={cancelPending}
        activeAgentRunId={activeAgentRunId}
        activeAgentSessionId={activeAgentSessionId}
        activeRunModel={activeRunModel}
        activeInputTarget={activeInputTarget}
        selectedModelId={assistantModel?.id ?? null}
        assistantModels={assistantModels}
        thinkingLevels={thinkingLevels}
        thinkingLevel={effectiveThinking}
        onModelChange={selectAssistantModel}
        onThinkingChange={level => { setAssistantThinking(level); setAssistantModelNotice(null); }}
        modelNotice={assistantModelNotice}
        modelControlsDisabled={busy || inputSubmitting || assistantPreparing || cancelPending || unknownInput !== null}
        onOpenModels={() => void navigate('models')}
        onQuickStart={target => void navigate(target)}
        contextName={researchSelected ? `研究：${researchTask.title}` : workspace?.documentRef ? [documents.find(item => item.documentRef.id === workspace.documentRef!.id)?.displayName ?? '已选发票',
          workspace.jobId ? '已选处理任务' : null, workspace.candidateRef ? `结果 ${workspace.candidateRef.sequence}` : null,
          selectionLabel(workspace.selection)].filter(Boolean).join(' · ') : null}
        goalMode={researchSelected ? 'answer' : goalMode}
        canGenerate={!researchSelected && Boolean(workspace?.documentRef && workspace.jobId)}
        onGoalModeChange={setGoalMode}
        sessionHint={!runtimeReady ? '' : !selectedSession ? selectedSessionId !== null ? '正在加载会话，可以先编辑消息。' : ''
          : selectedSession.historyState === 'legacy-read-only' ? '旧版会话仅供查阅，请新建对话继续。'
            : selectedSession.historyState === 'invalid' ? '无法打开此会话的历史，请新建对话。'
            : selectedSession.modelUseBlocked ? '此会话的模型访问权限已撤销，请新建对话继续。'
            : selectedSession.availability === 'archived' ? selectedSession.deletePending
              ? '删除结果待确认，可重新尝试处理。'
              : '会话已归档，在会话列表恢复后可以继续。'
            : selectedSession.availability === 'unusable' ? ''
              : selectedSession.availability === 'busy' ? '此会话正在回复。'
                : !assistantModelReady ? '请先保存模型和密钥，再开始对话。'
                  : goalMode === 'save-candidate' && (!workspace?.documentRef || !workspace.jobId) ? '请选择并处理一张发票，再生成结果。' : ''}
      />
      {contextSourceError && !sessionDetails && <p className="notice bad context-source-error" role="alert">{contextSourceError}</p>}
      {sessionDetails && <SessionDetails key={sessionDetails.token} sessionId={sessionDetails.sessionId} basis={sessionDetails.basis}
        modelId={selectedModelId} models={(state?.settings.models ?? []).filter(model => model.kind !== 'legacy'
          && state?.modelCredentials[model.id] === 'configured')} onModelChange={selectModel}
        initialForkRequest={historyForkRequests.current.get(sessionDetails.sessionId) ?? null}
        onForkRequest={request => { if (request) historyForkRequests.current.set(sessionDetails.sessionId, request); else historyForkRequests.current.delete(sessionDetails.sessionId); }}
        captureHistorySelection={captureHistorySelection} historySelectionToken={sessionLoadSequence.current}
        initialRunId={sessionDetails.initialRunId} initialSnapshotId={sessionDetails.initialSnapshotId}
        onHistoryBranch={historyBranchSaved} onHistoryFork={selectFork}
        onOpenOwner={(sessionId, runId, context, snapshotId) => openSessionDetails(sessionId, context && runId !== null ? { sessionId, runId, context } : null, runId, snapshotId)}
        navigationToken={sessionDetails.token} hostEpoch={workspaceHostEpoch.current} hostReady={Boolean(state?.ready)} refreshToken={contextRefresh}
        sourceError={contextSourceError} onClose={closeSessionDetails} onRunChange={id => { contextNavigation.current++; contextTarget.current = { sessionId: sessionDetails.sessionId, runId: id }; }}
        onOpenCandidateBasis={candidate => void openCandidateContextBasis(candidate)} />}
    </div>
  );
}

function ChatsPage({ sessions, selectedSessionId, activeSessionId, managementBlocked, hasMore, mutating, notice, onSelect, onRename, onDelete, onSetStatus, onLoadMore,
  workingDirectory, onChooseDirectory, onClearDirectory, runDirectory, ready }: {
  sessions: readonly SessionSnapshot[];
  selectedSessionId: number | null;
  activeSessionId: number | null;
  managementBlocked: boolean;
  hasMore: boolean;
  mutating: boolean;
  notice: Notice;
  onSelect(sessionId: number): void;
  onRename(sessionId: number, title: string): Promise<boolean>;
  onDelete(sessionId: number): Promise<void>;
  onSetStatus(sessionId: number, status: 'active' | 'archived'): Promise<void>;
  onLoadMore(): void;
  workingDirectory: string;
  onChooseDirectory(): void;
  onClearDirectory(): void;
  runDirectory: { runId: number; directory: string } | null;
  ready: boolean;
}) {
  const [renamingId, setRenamingId] = useState<number | null>(null);
  const [renameTitle, setRenameTitle] = useState('');
  const renameInputRef = useRef<HTMLInputElement | null>(null);
  useLayoutEffect(() => {
    if (renamingId !== null) { renameInputRef.current?.focus(); renameInputRef.current?.select(); }
  }, [renamingId]);
  return <section className="page-content chats-page">
    <div className="page-heading"><div><h1>会话</h1><p>选择一个会话继续。</p></div></div>
    {notice && <div className={`notice ${notice.tone}`} role="status">{notice.message}</div>}
    <details className="panel run-tools-panel" aria-label="工作目录">
      <summary>工作目录</summary>
      <div className="form-grid">
        <label className="field full"><span>工作目录</span><input value={workingDirectory} readOnly placeholder="自动使用当前工作目录" /></label>
        <button className="secondary-button" type="button" disabled={!ready} onClick={onChooseDirectory}>选择目录</button>
        <button className="quiet-button" type="button" disabled={!workingDirectory} onClick={onClearDirectory}>恢复默认目录</button>
        {runDirectory && <p className="full">当前执行的工作目录： <code>{runDirectory.directory}</code></p>}
      </div>
    </details>
    <section className="panel chat-directory">
      <div className="panel-head"><h2>会话列表</h2></div>
      {sessions.length === 0 && <div className="empty-route"><strong>还没有会话</strong><span>可从左侧新建对话。</span></div>}
      {sessions.map((session) => <div className={`chat-directory-row ${session.sessionId === selectedSessionId ? 'selected' : ''}`}
        data-session-id={session.sessionId} key={session.sessionId}>
        <button className="chat-directory-open" type="button" onClick={() => onSelect(session.sessionId)}
          aria-current={session.sessionId === selectedSessionId ? 'true' : undefined}>
          <strong>{chatTitle(session.title)}</strong>
          <small>{session.deletePending ? '删除结果待确认，请重试' : session.status === 'archived' ? '已归档'
            : session.historyState === 'legacy-read-only' ? '只读' : session.historyState === 'invalid' ? '历史不可用'
            : session.modelUseBlocked ? '模型权限已撤销' : session.availability === 'ready' ? ''
              : session.availability === 'busy' ? '正在回复' : session.availability === 'unusable' ? '无法继续' : '不可用'}
            {' '}{new Date(session.updatedAt).toLocaleDateString('zh-CN', { month: 'short', day: 'numeric' })}</small>
        </button>
        {renamingId === session.sessionId ? <form className="chat-directory-rename" onSubmit={async (event) => {
          event.preventDefault();
          if (await onRename(session.sessionId, renameTitle)) setRenamingId(null);
        }}>
          <input ref={renameInputRef} aria-label="会话名称" value={renameTitle} maxLength={120}
            onChange={(event) => setRenameTitle(event.target.value)} />
          <button type="submit" disabled={mutating}>保存</button>
          <button type="button" onClick={() => setRenamingId(null)}>取消</button>
        </form> : <div className="chat-directory-actions">
          <button type="button" disabled={mutating || managementBlocked || session.sessionId === activeSessionId || session.availability === 'busy' || session.deletePending}
            onClick={() => void onSetStatus(session.sessionId, session.status === 'active' ? 'archived' : 'active')}>
            {session.status === 'active' ? '归档' : '取消归档'}</button>
          <button type="button" onClick={() => { setRenamingId(session.sessionId); setRenameTitle(session.title); }}
            disabled={mutating || session.status === 'archived'}>重命名</button>
          <button type="button" disabled={mutating || session.sessionId === activeSessionId || session.availability === 'busy'}
            title={session.availability === 'busy' ? '请等待当前回复结束，或停止后再删除会话。' : undefined}
            onClick={() => {
              const confirmation = session.hasBusinessHistory
                ? `从会话列表移除「${chatTitle(session.title)}」？发票历史和已保存结果仍可查看。此会话将无法继续。`
                : `永久删除「${chatTitle(session.title)}」及其消息？其他会话和连接测试会保留。此操作无法撤销。`;
              if (window.confirm(confirmation)) void onDelete(session.sessionId);
            }}>删除</button>
        </div>}
      </div>)}
      {hasMore && <button type="button" className="chat-directory-more" onClick={onLoadMore}>加载更多会话</button>}
    </section>
  </section>;
}

function InvoicesPage(props: {
  workspace: WorkspaceSnapshot | null;
  documents: readonly DocumentSnapshot[];
  historicalDocument: DocumentSnapshot | null;
  historicalView: 'original' | 'parsed' | 'candidate';
  candidates: readonly CandidateSummary[];
  candidateDetail: CandidateJobDetail | null;
  onOpenContextBasis(candidate: CandidateSummary): void;
  onReviewSource(source: SourceRef): void;
  formControls: ReactNode;
  dependentReady: boolean;
  onSelectCandidate(jobId: number, candidateId: number): void;
  taskGoal: string;
  parsedPage: InvoiceToolOutput<'read_invoice_document'> | null;
  originalImage: DocumentOriginalImage | null;
  notice: Notice;
  onImport(): void;
  onSelectDocument(id: number | null): void;
  onHideDocument(id: number): void;
  hidingDocumentId: number | null;
  onStartTask(): void;
  onOpenCandidate(jobId: number, candidateId: number): void;
  onTaskGoalChange(value: string): void;
  onChangeView(value: 'original' | 'parsed' | 'candidate'): void;
  onRefresh(): void;
  onRevokeModelAccess(): void;
  revokingAccess: boolean;
}) {
  const { workspace, documents, candidates, candidateDetail, taskGoal, parsedPage, originalImage, notice, revokingAccess } = props;
  const selectedDocument = props.historicalDocument ?? documents.find((item) => item.documentRef.id === workspace?.documentRef?.id) ?? null;
  const historical = props.historicalDocument !== null;
  const view = historical ? props.historicalView : workspace?.activeView;
  return <section className="page-content invoice-page">
    <div className="page-heading">
      <div><h1>发票</h1><p>查看发票原件、解析内容和处理结果。</p></div>
      <div className="invoice-heading-actions"><button className="secondary-button" onClick={props.onImport}>导入发票</button></div>
    </div>
    {notice && <div className={`notice ${notice.tone}`} role="status">{notice.message}</div>}
    <section className="invoice-context">
      <div className="invoice-context-head"><strong>发票列表</strong><button className="text-button" onClick={props.onRefresh} aria-label="刷新发票" title="刷新发票">↻</button></div>
      {documents.length === 0 ? <div className="empty-route"><strong>还没有发票</strong><span>导入一张发票开始处理。</span></div> :
        <div className="model-list">{documents.map((document) => <div key={`${document.documentRef.id}:${document.documentRef.version}`} className={`route-row ${workspace?.documentRef?.id === document.documentRef.id ? 'selected' : ''}`}>
          <span className="route-icon" aria-hidden="true">▧</span>
          <button className="route-name processing-open" type="button" onClick={() => props.onSelectDocument(document.documentRef.id)}><strong>{document.displayName}</strong><small>{document.pageCount} 页 · {new Date(document.createdAt).toLocaleDateString()}</small></button>
          <button className="text-button danger-text invoice-row-delete" type="button" aria-label={`删除 ${document.displayName}`} disabled={props.hidingDocumentId !== null} onClick={() => props.onHideDocument(document.documentRef.id)}>删除</button>
        </div>)}</div>}
    </section>

    <div className="invoice-detail-column">
    {(historical || workspace?.documentRef) && <section className="panel config-panel invoice-sheet">
      {historical && <p className="notice info" role="status">此发票已从日常列表移除，仅供查阅。助手不会使用它作为当前资料。</p>}
      <div className="panel-head"><div><h2>{selectedDocument?.displayName ?? '发票'}</h2>{selectedDocument && <p className="invoice-subtitle">{selectedDocument.pageCount} 页 · 导入于 {new Date(selectedDocument.createdAt).toLocaleDateString('zh-CN')}</p>}</div>
        {!historical && <details className="invoice-access"><summary>材料访问权限</summary><button className="danger-action" disabled={revokingAccess} onClick={props.onRevokeModelAccess}>{revokingAccess ? '正在撤销…' : '撤销模型访问权限'}</button></details>}
      </div>
      <div className="button-row invoice-tabs" role="tablist" aria-label="发票视图">
        <button className={view === 'original' ? 'secondary-button' : 'text-button'} onClick={() => props.onChangeView('original')}>原件</button>
        <button className={view === 'parsed' ? 'secondary-button' : 'text-button'} onClick={() => props.onChangeView('parsed')}>解析内容</button>
        <button className={view === 'candidate' ? 'secondary-button' : 'text-button'} onClick={() => props.onChangeView('candidate')}>结果</button>
      </div>
      {view === 'original' && (originalImage
        ? <figure><img style={{ maxWidth: '100%', maxHeight: '60vh', objectFit: 'contain' }} src={`data:${originalImage.mimeType};base64,${originalImage.base64}`} alt="发票原件第 1 页" /></figure>
        : <p className="config-note">无法打开原件，源文件可能已不可用。</p>)}
      {view === 'parsed' && (parsedPage
        ? <div className="model-list parsed-list">{parsedPage.blocks.map((block) => <article className="route-row" key={block.id}>
          <span className="route-icon">{block.kind === 'table' ? '▤' : block.kind === 'image' ? '▧' : '¶'}</span>
          <span className="route-name"><strong>{block.kind === 'table' ? '表格' : block.kind === 'image' ? '图片说明' : '文本'} · 第 {block.source.page} 页</strong><small>{block.text || '未提取到文本'}</small></span>
        </article>)}</div>
        : <p className="config-note">无法加载解析内容。</p>)}
      {view === 'candidate' && historical && <p className="config-note">可在处理历史中查看已保存的结果和来源。</p>}
      {view === 'candidate' && !historical && workspace && <div className="invoice-results">{candidates.length === 0
        ? <div className="empty-route"><strong>尚无结果</strong><span>点「处理这张发票」，然后在助手中发送请求。</span></div>
        : <div className="model-list">{candidates.map((item) => <button className="route-row" key={item.candidateId} onClick={() => workspace.jobId && props.onOpenCandidate(workspace.jobId, item.candidateId)}><span className="route-icon">✓</span><span className="route-name"><strong>结果 {item.sequence}</strong><small>{item.issueCount ? `${item.issueCount} 项待核对` : '未发现问题'} · {new Date(item.createdAt).toLocaleDateString('zh-CN')}</small></span></button>)}</div>}
        {candidateDetail && <><CandidateDetails detail={candidateDetail} onOpenContextBasis={props.onOpenContextBasis} onReviewSource={props.onReviewSource} />
          {workspace.jobId && <button className="secondary-button" disabled={workspace.candidateRef?.id === candidateDetail.candidate.candidateId}
            onClick={() => props.onSelectCandidate(workspace.jobId!, candidateDetail.candidate.candidateId)}>选用结果</button>}
          </>}{props.formControls}</div>}
    </section>}

    {!historical && workspace?.documentRef && <section className="panel invoice-process">
      <div className="panel-head"><div><h2>处理这张发票</h2><p className="invoice-subtitle">助手根据解析内容生成结果。点击发送后开始。</p></div></div>
      <details><summary>补充要求</summary><label className="field full"><span>还需要助手考虑什么？</span><textarea value={taskGoal} onChange={(event) => props.onTaskGoalChange(event.target.value)} maxLength={3500} rows={3} placeholder="此发票的补充要求（选填）" /></label></details>
      <div className="config-actions"><span className="action-spacer" /><button className="primary-button" disabled={!props.dependentReady || !workspace?.documentRef} onClick={props.onStartTask}>处理这张发票</button></div>
    </section>}
    </div>
  </section>;
}

function TasksPage(props: {
  workspace: WorkspaceSnapshot | null;
  documents: readonly DocumentSnapshot[];
  historicalDocuments: Readonly<Record<number, DocumentSnapshot>>;
  historicalJobs: Readonly<Record<number, JobSnapshot>>;
  jobs: readonly JobSnapshot[];
  selectedJobId: number | null;
  candidates: readonly CandidateSummary[];
  candidateDetail: CandidateJobDetail | null;
  onOpenContextBasis(candidate: CandidateSummary): void;
  onReviewSource(source: SourceRef): void;
  activity: readonly BusinessEventSnapshot[];
  notice: Notice;
  onOpenJob(jobId: number): void;
  onHideJob(jobId: number): void;
  onOpenCandidate(jobId: number, candidateId: number): void;
  onSelectCandidate(jobId: number, candidateId: number): void;
}) {
  const { workspace, jobs, candidates, candidateDetail, activity } = props;
  const job = jobs.find((item) => item.jobId === props.selectedJobId)
    ?? (props.selectedJobId === null ? null : props.historicalJobs[props.selectedJobId]) ?? null;
  const documentInfo = (documentId: number) => props.documents.find((item) => item.documentRef.id === documentId) ?? props.historicalDocuments[documentId];
  const documentName = (documentId: number) => documentInfo(documentId)?.displayName ?? '发票';
  return <section className="page-content processing-history">
    <div className="page-heading"><div><h1>处理历史</h1><p>查看处理结果、依据、问题和历史操作。</p></div></div>
    {props.notice && <div className={`notice ${props.notice.tone}`} role="status">{props.notice.message}</div>}
    <div className="processing-history-layout">
    <section className="panel model-list-panel"><div className="panel-head"><div><h2>最近处理</h2></div></div>
      {jobs.length === 0 ? <div className="empty-route"><strong>还没有处理记录</strong><span>选择发票后点击「处理这张发票」。</span></div> :
        <div className="model-list">{jobs.map((item) => <div key={item.jobId} className={`route-row ${item.jobId === props.selectedJobId ? 'selected' : ''}`}>
          <span className="route-icon">☷</span><button className="route-name processing-open" type="button" onClick={() => props.onOpenJob(item.jobId)}><strong>{documentName(item.documentRef.id)}</strong><small>{new Date(item.createdAt).toLocaleString('zh-CN')}</small></button><span className="credential-pill">{displayStatus(item.status)}</span>
          <button className="text-button danger-text" type="button" onClick={() => props.onHideJob(item.jobId)}>删除</button>
        </div>)}</div>}
    </section>
    {job && <div className="invoice-detail-column">
      <section className="panel config-panel"><div className="panel-head"><div><h2>{documentName(job.documentRef.id)}的结果</h2></div>{documentInfo(job.documentRef.id)?.isHidden && <span className="revision-tag">只读</span>}</div>
        {candidates.length === 0 ? <p className="config-note">尚未保存结果。发送处理请求后，助手可以生成结果。</p> :
          <div className="model-list">{candidates.map((item) => <div className="route-row" key={item.candidateId}>
            <span className="route-icon">{item.status === 'accepted' ? '✓' : '▧'}</span><span className="route-name"><strong>结果 {item.sequence} · {displayStatus(item.status)}</strong><small>{item.issueCount} 项待核对 · {new Date(item.createdAt).toLocaleString()}</small></span>
            <button className="text-button" onClick={() => props.onOpenCandidate(job.jobId, item.candidateId)}>查看</button>
            {!documentInfo(job.documentRef.id)?.isHidden && item.status === 'generated' && item.candidateId !== job.currentCandidateId && <button className="secondary-button" onClick={() => props.onSelectCandidate(job.jobId, item.candidateId)}>选用</button>}
          </div>)}</div>}
      </section>
      {candidateDetail && <section className="panel profile-panel"><div className="panel-head"><h2>结果详情</h2></div><CandidateDetails detail={candidateDetail} onOpenContextBasis={props.onOpenContextBasis} onReviewSource={props.onReviewSource} /></section>}
      <section className="panel profile-panel"><div className="panel-head"><h2>活动记录</h2></div>
        {activity.length === 0 ? <p className="config-note">还没有操作记录。</p> : <ol>{activity.map((event) => <li key={event.id}><strong>{activityLabel(event.type)}</strong> · {displayStatus(event.result)} · {new Date(event.occurredAt).toLocaleString()}</li>)}</ol>}
      </section>
    </div>}
    </div>
  </section>;
}

function displayStatus(status: string): string {
  const labels: Record<string, string> = {
    ready: '就绪', starting: '正在启动', stopping: '正在停止', stopped: '已停止', blocked: '需要处理',
    unavailable: '不可用', offline: '离线', disabled: '未启用', failed: '失败', partial: '部分完成',
    cancelled: '已取消', running: '处理中', processing: '处理中', submitted: '已提交',
    created: '已创建', pending: '待处理', prepared: '已准备', generated: '待复核', completed: '已完成',
    accepted: '已接受', rejected: '已拒绝', excluded: '已排除', succeeded: '成功', success: '成功',
    idle: '空闲', preparing: '准备中', cancelling: '正在停止', disconnected: '未连接', connected: '已连接',
    finished: '已结束', interrupted: '已中断', 'stop-unconfirmed': '停止结果待确认', waiting: '等待处理',
    unknown: '待确认', confirmed: '已确认', committed: '已保存', queued: '排队中',
  };
  return labels[status] ?? '状态待确认';
}

function activityLabel(type: BusinessEventSnapshot['type']): string {
  return ({ document_imported: '已导入发票', task_started: '已开始处理',
    candidate_generated: '结果已准备', candidate_selected: '已选用结果', candidate_edited: '已编辑结果',
    candidate_accepted: '已接受结果', candidate_rejected: '已拒绝结果', candidate_exported: '已记录导出' })[type];
}

const invoiceFormWarningLabels = {
  raw_fallback: '已填入原文，请核对。', ambiguous: '有多个可能值，请核对原件。', unreadable: '无法读取，请核对原件。',
} as const;

function InvoiceFormEditor({ state, feedback, disabled, canQuery, canDiscard, canDecide, operationUnknown, onChange, onDiscard, onQuery, onSave, onAccept, onReject }: {
  state: InvoiceFormState; feedback: string; disabled: boolean;
  canQuery: boolean; canDiscard: boolean; canDecide: boolean;
  operationUnknown: boolean;
  onChange(value: InvoiceFormDraft, lineOrigins?: InvoiceFormState['lineOrigins']): void; onDiscard(): void; onQuery(): void;
  onSave(): void; onAccept(): void; onReject(): void;
}) {
  return <section className="panel" aria-label="发票表单"><div className="panel-head"><h2>发票表单</h2>
    <span>{state.dirty ? '有未保存的更改' : '本地草稿'}</span></div>
    {feedback && <p role="status">{feedback}</p>}
    {!state.valid && <p role="alert">此表单对应的结果已失效，草稿已保留。</p>}
    {state.warnings.length > 0 && <ul>{state.warnings.map(warning => <li key={warning.path}>{invoiceFieldLabels[warning.path.split('.').at(-1) ?? ''] ?? '发票字段'}：{invoiceFormWarningLabels[warning.reason]}</li>)}</ul>}
    <div className="profile-fields">{invoiceHeaderFields.map(name => <label className="field" key={name}><span>{invoiceFieldLabels[name]}</span>
      <input aria-label={invoiceFieldLabels[name]} value={state.draft.fields[name]} maxLength={MAX_INVOICE_FIELD_CHARS} disabled={disabled}
        onChange={event => onChange({ ...state.draft, fields: { ...state.draft.fields, [name]: event.target.value } })} /></label>)}</div>
    <h3>明细行</h3>{state.draft.lines.map((line, index) => <fieldset key={index} disabled={disabled}><legend>第 {index + 1} 行</legend>
      <div className="profile-fields">{invoiceLineFields.map(name => <label className="field" key={name}><span>{invoiceFieldLabels[name]}</span>
        <input aria-label={`第 ${index + 1} 行 ${invoiceFieldLabels[name] ?? "发票字段"}`} value={line[name]} maxLength={MAX_INVOICE_FIELD_CHARS}
          onChange={event => onChange({ ...state.draft, lines: state.draft.lines.map((value, position) => position === index ? { ...value, [name]: event.target.value } : value) })} /></label>)}</div>
      <button className="text-button" onClick={() => onChange({ ...state.draft, lines: state.draft.lines.filter((_, position) => position !== index) },
        state.lineOrigins.filter((_, position) => position !== index))}>删除明细行 {index + 1}</button>
    </fieldset>)}
    <button className="text-button" disabled={disabled || state.draft.lines.length >= MAX_INVOICE_LINES} onClick={() => onChange({ ...state.draft,
      lines: [...state.draft.lines, Object.fromEntries(invoiceLineFields.map(name => [name, ''])) as InvoiceFormDraft['lines'][number]] }, [...state.lineOrigins, null])}>添加明细行</button>
    <h3>备注</h3>{state.draft.notes.map((note, index) => <label className="field" key={index}><span>备注 {index + 1}</span>
      <input value={note} maxLength={MAX_INVOICE_NOTE_CHARS} disabled={disabled} onChange={event => onChange({ ...state.draft, notes: state.draft.notes.map((value, position) => position === index ? event.target.value : value) })} />
      <button className="text-button" disabled={disabled} onClick={() => onChange({ ...state.draft, notes: state.draft.notes.filter((_, position) => position !== index) })}>删除备注 {index + 1}</button></label>)}
    <button className="text-button" disabled={disabled || state.draft.notes.length >= MAX_INVOICE_NOTES} onClick={() => onChange({ ...state.draft, notes: [...state.draft.notes, ''] })}>添加备注</button>
    <div className="button-row"><button className="secondary-button" onClick={onQuery} disabled={!canQuery}>检查填表状态</button>
      <button className="secondary-button" onClick={onSave} disabled={disabled || !state.dirty || operationUnknown}>保存结果</button>
      <button className="secondary-button" onClick={onAccept} disabled={disabled || state.dirty || !canDecide || operationUnknown}>接受结果</button>
      <button className="secondary-button" onClick={onReject} disabled={disabled || state.dirty || !canDecide || operationUnknown}>拒绝结果</button>
      <button className="danger-action" onClick={onDiscard} disabled={!canDiscard}>放弃更改</button></div>
  </section>;
}

function CandidateDetails({ detail, onOpenContextBasis, onReviewSource }: { detail: CandidateJobDetail; onOpenContextBasis(candidate: CandidateSummary): void; onReviewSource(source: SourceRef): void }) {
  const candidate = detail.candidate;
  const field = (value: CandidateJobDetail['candidate']['fields'][typeof invoiceHeaderFields[number]], path: string, label: string) => <article key={path}>
    <strong>{label}</strong><InvoiceFieldDetails value={value} path={path} issues={candidate.issues} />
    {value.sources.map((source, index) => <button key={index} className="text-button" aria-label={`查看${label}的来源 ${index + 1}`} onClick={() => onReviewSource(source)}>查看来源 {index + 1}</button>)}
  </article>;
  return <div className="candidate-details">
    {(candidate.context || candidate.basedOnCandidateId) && <button className="text-button" onClick={() => onOpenContextBasis(candidate)}>查看原请求所用资料</button>}
    <div className="profile-fields">{invoiceHeaderFields.map(name => field(candidate.fields[name], `fields.${name}`, invoiceFieldLabels[name] ?? '发票字段'))}</div>
    {candidate.lines.length > 0 && <><h3>明细行</h3>{candidate.lines.map((line, index) => <section key={index}><h4>第 {index + 1} 行</h4>
      <div className="profile-fields">{invoiceLineFields.map(name => field(line[name], `lines.${index}.${name}`, `第 ${index + 1} 行 ${invoiceFieldLabels[name] ?? "发票字段"}`))}</div></section>)}</>}
    <h3>需要核对的问题</h3>{candidate.issues.length ? <ul>{candidate.issues.map((issue, index) => <li key={index}>{issue.message}</li>)}</ul> : <p className="config-note">未发现需要核对的问题。</p>}
    <h3>来源</h3>{candidate.sources.length ? <ul>{candidate.sources.map((source, index) => <li key={index}>第 {source.page} 页{source.quote ? ` · “${source.quote}”` : ''}</li>)}</ul> : <p className="config-note">没有保存可查看的来源。</p>}
  </div>;
}

function modelFieldsEqual(left: ModelProfile, right: ModelProfile): boolean {
  return left.id === right.id && left.name === right.name && left.baseUrl === right.baseUrl && left.model === right.model
    && left.api === right.api && left.credentialRef === right.credentialRef && left.kind === right.kind
    && left.providerId === right.providerId && left.contextWindow === right.contextWindow
    && left.maxTokens === right.maxTokens && left.reasoning === right.reasoning;
}

function turnFromRun(run: AgentRunSnapshot): ChatTurn {
  const input = run.input as { text?: unknown };
  const output = run.output as { text?: unknown } | null;
  return {
    id: `run-${run.runId}`,
    sessionId: run.sessionId,
    runId: run.runId,
    prompt: typeof input.text === 'string' ? input.text : '原消息不可用。',
    response: typeof output?.text === 'string' && output.text ? output.text : null,
    error: run.error ? errorMessage({ error: run.error }) : null,
    status: run.status === 'completed' ? 'completed' : run.status === 'cancelled' ? 'cancelled'
      : run.status === 'failed' ? 'failed' : 'sending',
  };
}

function AgentChatPanel({
  presentation, notice, runtimeStatus, evaluationStatusControl,
  hostEpoch, hostReady,
  selectedSessionId,
  selectedSession,
  hasOlderRuns,
  canNewChatAndSend,
  onNewChatAndSend,
  onLoadOlderRuns,
  turns,
  messages,
  ownsRun,
  unconfirmedCount,
  historyLoading,
  historyError,
  runFeedbacks,
  onRefreshHistory,
  onSessionDetails,
  transcriptRef,
  input,
  composerRef,
  onInputChange,
  onSend,
  onAppend,
  canAppend,
  inputReadError, queuedInputCount,
  unknownInput,
  onCheckInputStatus,
  canBranch,
  onBranch,
  onCancel,
  enabled,
  busy,
  cancelPending,
  activeAgentRunId,
  activeAgentSessionId,
  activeRunModel,
  activeInputTarget,
  selectedModelId,
  assistantModels, thinkingLevels, thinkingLevel, onModelChange, onThinkingChange, modelControlsDisabled, modelNotice, onOpenModels, onQuickStart,
  contextName,
  researchContext,
  goalMode,
  canGenerate,
  onGoalModeChange,
  sessionHint,
}: {
  presentation: 'main' | 'sidebar';
  notice: Notice;
  runtimeStatus: ReactNode;
  evaluationStatusControl: ReactNode;
  hostEpoch: number; hostReady: boolean;
  selectedSessionId: number | null;
  selectedSession: SessionSnapshot | null;
  hasOlderRuns: boolean;
  canNewChatAndSend: boolean;
  onNewChatAndSend(): void;
  onLoadOlderRuns(): void;
  turns: readonly ChatTurn[];
  messages: readonly SessionMessageView[];
  ownsRun(runId: number): boolean;
  unconfirmedCount: number;
  historyLoading: boolean;
  historyError: string | null;
  runFeedbacks: readonly RunFeedback[];
  onRefreshHistory(): void;
  onSessionDetails(): void;
  transcriptRef: RefObject<HTMLDivElement | null>;
  input: string;
  composerRef: RefObject<HTMLTextAreaElement | null>;
  onInputChange(value: string): void;
  onSend(): void;
  onAppend(mode: 'steer' | 'followUp'): void;
  canAppend: boolean;
  inputReadError: string | null;
  queuedInputCount: number;
  unknownInput: boolean;
  onCheckInputStatus(): void;
  canBranch: boolean;
  onBranch(entryId: string): void;
  onCancel(): void;
  enabled: boolean;
  busy: boolean;
  cancelPending: boolean;
  activeAgentRunId: number | null;
  activeAgentSessionId: number | null;
  activeRunModel: { id: string; name: string; model: string } | null;
  activeInputTarget: { runId: number; material: string; selection: string | null } | null;
  selectedModelId: string | null;
  assistantModels: readonly ModelProfile[];
  thinkingLevels: readonly AssistantThinkingLevel[];
  thinkingLevel: AssistantThinkingLevel | undefined;
  onModelChange(id: string): void;
  onThinkingChange(level: AssistantThinkingLevel | undefined): void;
  modelControlsDisabled: boolean;
  modelNotice: string | null;
  onOpenModels(): void;
  onQuickStart(target: 'personal' | 'workspace' | 'research'): void;
  contextName: string | null;
  researchContext: boolean;
  goalMode: 'answer' | 'save-candidate';
  canGenerate: boolean;
  onGoalModeChange(value: 'answer' | 'save-candidate'): void;
  sessionHint: string;
}) {
  const [commandError, setCommandError] = useState<string | null>(null);
  const [commandPending, setCommandPending] = useState(false);
  const commandOwner = useRef(0);
  const currentDraft = useRef(input); currentDraft.current = input;
  useEffect(() => () => { commandOwner.current++; }, []);
  useEffect(() => { commandOwner.current++; setCommandPending(false); setCommandError(null); }, [selectedSessionId, hostEpoch]);
  async function send() {
    if (commandPending) return;
    if (!/^\/invoice-assist(?:\s|$)/.test(input)) { onSend(); return; }
    const token = ++commandOwner.current; setCommandError(null);
    if (input.trim() !== '/invoice-assist') { setCommandError('请输入 /invoice-assist，无需附加内容。'); return; }
    if (!hostReady || busy || selectedSessionId === null) { setCommandError('请选择已启用发票助手且未在处理请求的会话。草稿已保留。'); return; }
    const draft = input; setCommandPending(true);
    try {
      const loaded = await window.flowmate.querySessionExtensions({ sessionId: selectedSessionId });
      if (commandOwner.current !== token) return;
      const instance = loaded.ok ? loaded.data.instances.find(item => item.state === 'active' && item.ref.id === 'invoice-assist'
        && item.registeredCommands.includes('invoice-assist')) : null;
      if (!instance) { setCommandError('当前会话无法使用发票助手检查。'); return; }
      const result = await window.flowmate.executeExtensionCommand({ sessionId: selectedSessionId, expectedInstanceId: instance.instanceId,
        name: 'invoice-assist', arguments: '' });
      if (commandOwner.current !== token) return;
      if (result.ok) { if (currentDraft.current === draft) onInputChange(''); setCommandError('检查已完成。'); } else setCommandError(errorMessage(result));
    } catch { if (commandOwner.current === token) setCommandError('检查结果待确认，草稿已保留。'); }
    finally { if (commandOwner.current === token) setCommandPending(false); }
  }
  const childParent = activeAgentSessionId === selectedSessionId && activeAgentRunId !== null ? activeAgentRunId
    : [...messages].reverse().find(message => message.runId !== null && ownsRun(message.runId))?.runId
      ?? [...turns].reverse().find(turn => turn.sessionId === selectedSessionId)?.runId;
  const title = selectedSession ? chatTitle(selectedSession.title) : '新对话';
  const displayedMessages = messages.filter(message => message.role !== 'toolResult' && message.blocks.some(block => block.type === 'text'));
  const emptyHint = contextName ? '可以询问当前选中的资料，或继续对话。'
    : presentation === 'main' ? '输入问题，或选择一个入口开始工作。' : '输入消息以使用助手。';
  const assistantControls = <>
    <header className="chat-panel-head">
      <div><h2>助手</h2></div>
      {assistantModels.length > 0 && <div className="chat-model-selectors">
        <label>模型<select value={assistantModels.some(model => model.id === selectedModelId) ? selectedModelId ?? '' : ''}
          disabled={modelControlsDisabled} onChange={event => onModelChange(event.target.value)}>
          <option value="" disabled>选择模型</option>
          {assistantModels.map(model => <option key={model.id} value={model.id}>{model.name}</option>)}
        </select></label>
        <label>思考强度<select value={thinkingLevel ?? ''} disabled={modelControlsDisabled || !thinkingLevels.some(level => level !== 'off')}
          onChange={event => onThinkingChange(thinkingLevels.find(level => level === event.target.value))}>
          <option value="">{thinkingLevels.some(level => level !== 'off') ? '沿用现有设置' : '不可调整'}</option>
          {thinkingLevels.some(level => level !== 'off') && thinkingLevels.map(level => <option key={level} value={level}>{thinkingLabels[level]}</option>)}
        </select></label>
      </div>}
    </header>
    {modelNotice && <p className="chat-save-feedback" role="status">{modelNotice}</p>}
    {contextName && <div className="chat-object-context">{contextName}</div>}
    {assistantModels.length === 0 && <div className="chat-model-row"><button className="text-button" type="button" onClick={onOpenModels}>前往模型设置</button></div>}
  </>;
  return <><section className={`agent-chat-panel ${presentation === 'main' ? 'main' : ''}`}
    data-testid="agent-chat-panel" role={presentation === 'main' ? 'main' : 'complementary'} aria-label="助手">
    {presentation === 'main' ? <header className="chat-panel-head"><div><h2>{title}</h2></div></header> : assistantControls}
    {evaluationStatusControl}
    {notice && <div className={`notice ${notice.tone}`} role="status">{notice.message}</div>}
    {selectedSession && <div className="chat-session-state"><span className={`status-dot ${selectedSession.availability === 'ready' ? 'is-ready' : selectedSession.availability === 'busy' ? 'is-warning' : 'is-error'}`} />
      <button className="text-button" type="button" onClick={onSessionDetails}>会话详情</button>
      <span>{selectedSession.deletePending ? '删除结果待确认，请在会话列表重试' : selectedSession.status === 'archived' ? '已归档，可在会话列表恢复'
        : selectedSession.historyState === 'legacy-read-only' ? '旧版会话，仅供查阅' : selectedSession.historyState === 'invalid' ? '无法恢复历史' : selectedSession.availability === 'ready' ? '就绪' : selectedSession.availability === 'busy' ? '正在回复' : selectedSession.availability === 'unusable' ? '无法继续' : '不可用'}</span>
    </div>}
    {activeAgentRunId !== null && activeAgentSessionId !== null && activeAgentSessionId !== selectedSessionId
      && <div className="chat-active-run">另一段对话正在回复。你可以先在这里编辑草稿。</div>}
    {busy && activeRunModel && <div className="chat-run-model">正在使用 {activeRunModel.name} 回复{selectedModelId !== activeRunModel.id && <span>下次发送时使用新模型。</span>}</div>}
    <div className="chat-transcript" ref={transcriptRef} role="log" aria-live="polite" aria-relevant="additions text">
      <div className="chat-history-actions">
        {hasOlderRuns && <button type="button" className="chat-more-runs" onClick={onLoadOlderRuns} disabled={historyLoading}>更早的消息</button>}
        {selectedSessionId !== null && <button type="button" className="chat-more-runs" onClick={onRefreshHistory} disabled={historyLoading}>
          {historyLoading ? '正在加载历史…' : '刷新历史'}</button>}
      </div>
      {historyError && <p className="chat-error" role="alert">{historyError}</p>}
      {unconfirmedCount > 0 && <p className="chat-save-feedback" role="status">有 {unconfirmedCount} 条消息的保存结果待确认，请刷新历史。</p>}
      {displayedMessages.length === 0 && turns.length === 0 && !historyLoading && <div className="chat-empty"><strong>{researchContext ? '从研究问题开始' : '今天想做什么？'}</strong><p>{researchContext ? '选择一项研究来完善计划或讨论已保存的报告。' : emptyHint}</p>
        {presentation === 'main' && selectedSessionId === null && <div className="chat-start-actions" data-testid="assistant-start-actions">
          <button className="secondary-button" type="button" onClick={() => onQuickStart('personal')}>{pageLabels.personal}</button>
          <button className="secondary-button" type="button" onClick={() => onQuickStart('workspace')}>{pageLabels.workspace}</button>
          <button className="secondary-button" type="button" onClick={() => onQuickStart('research')}>{pageLabels.research}</button>
        </div>}
      </div>}
      {displayedMessages.map((message) => <article className="chat-turn native-message" data-testid="chat-turn"
        data-message-role={message.role} data-message-entry={message.entryId ?? undefined}
        data-message-run={message.runId ?? undefined} data-message-ordinal={message.liveOrdinal ?? undefined}
        data-persistence={message.persistence} key={message.entryId ? `entry:${message.entryId}` : `live:${message.runId}:${message.liveOrdinal}`}>
        <div className={message.role === 'user' ? 'chat-user-message'
          : `chat-assistant-message ${message.phase === 'streaming' ? 'sending' : message.stopReason === 'aborted' ? 'cancelled' : message.stopReason === 'error' ? 'failed' : 'completed'}`}>
          <span className="chat-speaker">{message.role === 'user' ? '你' : '助手'}</span>
          {message.blocks.map((block, index) => block.type === 'text' && <p key={index}>{block.text}</p>)}
          {message.phase === 'streaming' && <div className="chat-pending"><span className="loader-ring" />正在回复…</div>}
          {message.truncated && <p className="chat-save-feedback">此处显示的是消息节选，已保存的完整内容仍保留。</p>}
          {message.persistence !== 'saved' && <span className={`chat-message-save ${message.persistence}`}>
            {message.persistence === 'failed' ? '保存失败' : '等待保存'}
          </span>}
          {message.role === 'assistant' && message.persistence === 'saved' && message.entryId !== null
            && message.phase === 'ended' && message.stopReason === 'stop' && !message.blocks.some(block => block.type === 'toolCall')
            && <button className="text-button" type="button" disabled={!canBranch} onClick={() => onBranch(message.entryId!)}>从此回复继续</button>}
        </div>
      </article>)}
      {selectedSession?.historyState !== 'legacy-read-only' && turns.filter((turn) => turn.status === 'sending').map((turn) =>
        <div className="chat-input-intent" key={turn.id}><span>正在提交消息…</span><p>{turn.prompt}</p></div>)}
      {selectedSession?.historyState === 'legacy-read-only' && turns.length > 0 && <p className="chat-save-feedback">仅能查看旧会话摘要，完整消息历史不可用。</p>}
      {selectedSession?.historyState === 'legacy-read-only' && turns.map((turn) => <article className="chat-turn" data-testid="legacy-run-summary" key={turn.id}>
        <div className="chat-user-message"><span className="chat-speaker">你</span><p>{turn.prompt}</p></div>
        <div className={`chat-assistant-message ${turn.status}`}>
          <span className="chat-speaker">助手</span>
          {turn.response && <p>{turn.response}</p>}
          {turn.status === 'sending' && <div className="chat-pending"><span className="loader-ring" />{turn.progress ?? '正在回复…'}</div>}
          {turn.status !== 'sending' && !turn.response && <p>{turn.status === 'cancelled' ? '请求已取消。' : '未收到回复。'}</p>}
          {turn.error && <p className="chat-error">{turn.error}</p>}
        </div>
      </article>)}
      {busy && activeAgentSessionId === selectedSessionId && !messages.some((message) => message.phase === 'streaming')
        && <div className="chat-pending"><span className="loader-ring" />正在回复…</div>}
      {runFeedbacks.map((item) => <div key={item.runId}>
        <p className={item.status === 'failed' ? 'chat-error' : 'chat-save-feedback'}>
          {item.status === 'cancelled' ? '请求已取消。' : item.error ?? '请求失败。'}</p>
      </div>)}
    </div>
    {queuedInputCount > 0 && <p className="chat-save-feedback" role="status">有 {queuedInputCount} 条消息等待处理。</p>}
    {inputReadError && <p className="chat-save-feedback" role="alert">{inputReadError}</p>}
    {unknownInput && <div className="chat-save-feedback" role="status">原消息的提交结果待确认，草稿已保留。
      <button className="text-button" type="button" onClick={onCheckInputStatus}>检查提交状态</button></div>}
    {childParent != null && selectedSessionId !== null && <Subagents compact busy={busy && activeAgentSessionId === selectedSessionId}
      key={`${hostEpoch}:${selectedSessionId}:${childParent}`} parentRunId={childParent} parentSessionId={selectedSessionId}
      hostEpoch={hostEpoch} ready={hostReady} refreshToken={`${busy}:${messages.length}:${turns.length}`}
      onObserve={() => onSessionDetails()} />}
    {commandError && <p className="chat-save-feedback" role="status">{commandError}</p>}
    <form className="chat-composer" onSubmit={(event) => { event.preventDefault(); void send(); }}>
      {(activeInputTarget ? activeInputTarget.material !== '普通对话' : presentation === 'main' && Boolean(contextName)) && <div className="chat-context">{activeInputTarget ? `正在使用：${activeInputTarget.material}${activeInputTarget.selection && activeInputTarget.selection !== '未选中内容' ? ` · ${activeInputTarget.selection}` : ''}`
        : `正在使用：${contextName}`}</div>}
      {sessionHint && <p className="chat-config-hint">{sessionHint}</p>}
      {(selectedSession?.historyState === 'legacy-read-only' || selectedSession?.historyState === 'invalid') && input.trim() && <button className="secondary-button" type="button" disabled={!canNewChatAndSend} onClick={onNewChatAndSend}>新建对话并发送</button>}
      {canGenerate && <button className={`generate-toggle ${goalMode === 'save-candidate' ? 'selected' : ''}`} type="button" aria-pressed={goalMode === 'save-candidate'} onClick={() => onGoalModeChange(goalMode === 'save-candidate' ? 'answer' : 'save-candidate')}>生成结果 {goalMode === 'save-candidate' ? '用于下一条消息' : ''}</button>}
      <InputCommands input={input} onChange={onInputChange} onSend={() => void send()} composerRef={composerRef}
        sessionId={selectedSessionId} ready={hostReady} busy={busy} />
      <div className="chat-composer-foot"><span>{busy ? '选择如何追加消息' : '回车发送，Shift+回车换行'}</span>
        {busy ? <><button className="secondary-button" type="button" disabled={!canAppend || !input.trim()} onClick={() => onAppend('steer')}>补充当前回复</button>
          <button className="secondary-button" type="button" disabled={!canAppend || !input.trim()} onClick={() => onAppend('followUp')}>排队追问</button>
          <button className="secondary-button cancel-button" type="button" onClick={onCancel} disabled={cancelPending}>{cancelPending ? '正在停止…' : '停止'}</button></>
          : <button className="primary-button" type="submit" disabled={!enabled || !input.trim()}>发送 <span aria-hidden="true">↗</span></button>}
      </div>
    </form>
  </section>
    {presentation === 'main' && <aside className="assistant-settings" aria-label="助手">{assistantControls}{runtimeStatus}</aside>}
  </>;
}
