import { useEffect, useLayoutEffect, useRef, useState, type RefObject, type ReactNode } from 'react';
import { usePanelLayout } from './panel-layout.tsx';
import { ApprovalEntry } from './desktop-navigation/approval-entry.tsx';
import { ConversationDialog, ReviewHome } from './desktop-navigation/review-home.tsx';
import { openDesktop, type DesktopTarget } from './desktop-navigation/location-picker.tsx';
import { CopilotReply } from './copilot-message.tsx';
import { ResearchPage } from './research.tsx';
import { PersonalAgentPage, PersonalWorkspaceBar, PersonalWorkspaceModes, type InvoiceWorkbenchEntry } from './personal-agent.tsx';
import { InvoiceFollowup, InvoicesPage } from './invoice-page.tsx';
import { MemorySettingsPanel } from './memory.tsx';
import { OpenVikingManagementPanel } from './openviking-management.tsx';
import { readSettingsTab, rememberSettingsTab, ResearchWebConnection, SettingRow, SettingsSection,
  SettingsWorkbench, type SettingsTab } from './settings-workbench.tsx';
import { readPersonalDraft, savePersonalDraft, type PersonalReviewTarget } from './personal-state.ts';
import { EvaluationModels } from './evaluation-models.tsx';
import { EvaluationPage } from './evaluation.tsx';
import { applyEvaluationControl, applyEvaluationEvent, createEvaluationView, evaluationBusy } from './evaluation-state.ts';
import type { EvaluationControlState } from '../../../../packages/contracts/src/evaluation.ts';
import type { ResearchTask, ResearchIntent, ResearchPlanBody } from '@flowmate/contracts';
import type { DiagnosticsSnapshot } from '@flowmate/contracts';
import type { BackgroundServiceActivationView, BackgroundServiceEnableRequest } from '@flowmate/contracts';
import { InvoiceFormBridgeRequestSchema, InvoiceFormTargetSchema, StoredCandidateDraftSchema,
  MAX_INVOICE_FIELD_CHARS, MAX_INVOICE_LINES, MAX_INVOICE_NOTES, MAX_INVOICE_NOTE_CHARS } from '../../../../packages/contracts/src/invoice.ts';
import { serializeDesktopPromptRequest } from '../../../../packages/contracts/src/settings.ts';
import { RuntimeBudgetOverridesSchema, RuntimeRequestOverridesSchema } from '../../../../packages/contracts/src/runtime.ts';
import { RUNTIME_CONFIG } from '../../../../packages/contracts/src/runtime-config.ts';
import type { ForkSessionRequest, ForkSessionResult, HistoryCommitState, RuntimeRequestOverrides, Result, SourceRef, WorkspaceSelection, WorkspaceView } from '@flowmate/contracts';
import { WorkspaceContextSchema } from '../../../../packages/contracts/src/workspace.ts';
import type { AssistantThinkingLevel, DesktopInvoiceFormRunRequest, DesktopSessionInputRequest, InvoiceCandidateOperationQuery, InvoiceFormApplicationReceipt, InvoiceFormDraft, SaveInvoiceCandidateResponse, SessionInputSnapshot } from '@flowmate/contracts';
import { applyInvoiceForm, bindInvoiceFormRun, cancelInvoiceFormRun, createInvoiceFormState, editInvoiceForm, invalidateInvoiceForm,
  invoiceHeaderFields, invoiceLineFields, queryInvoiceFormApplication, type InvoiceFormState } from './invoice-form.ts';
import type { AgentRunEvent, AgentRunSnapshot, CandidateJobDetail, CandidateSummary, DesktopEvent, DesktopState, DocumentOriginalImage, DocumentSnapshot, InvoiceToolOutput, JobSnapshot, ModelCatalogProvider, ModelProfile, ProductSettings, RunSnapshot, RuntimeState, SessionCursor, SessionMessageView, SessionSnapshot, WorkspaceChange, WorkspaceSnapshot } from '@flowmate/contracts';
import { applyMessageUpsert, mergeSavedHistory, messageViewsForDisplay, type MessageViewState } from './message-state.ts';
import { SkillsPage } from './skills.tsx';
import { PromptOptimizer } from './prompt-optimizer.tsx';
import { BusinessInstructions } from './business-instructions.tsx';
import './desktop-resource-pages.css';
import { ExtensionsPage } from './extensions.tsx';
import { InputCommands } from './input-commands.tsx';
import { Subagents } from './subagents.tsx';
import { ActivityPage } from './activity.tsx';
import { WorkspacePage } from './workspace.tsx';
import { ProcessingHistory } from './processing-history.tsx';
import { readInvoiceEvidence } from './invoice-evidence.ts';
import { SessionDetails, type ContextBasis } from './session-details.tsx';
import { SessionDirectory } from './session-directory.tsx';
import { ModelManager, ModelUsage, modelProviderName, type ModelCheckStatus } from './model-manager.tsx';
import { readSessionModelPreference, saveSessionModelPreference, sessionModelPreferenceKey, type SessionModelPreference } from './session-model-preference.ts';
import { hasNewContextEvents } from './context-state.ts';
import { createWorkspaceState, beginWorkspaceRequest, acceptWorkspaceSnapshot, failWorkspaceRequest,
  resetWorkspaceHost, sameWorkspaceBasis, sameWorkspaceSelection, selectionLabel, invoiceFieldLabels, workspaceReady, readWorkspaceFocus, saveWorkspaceFocus, type WorkspaceState } from './workspace-state.ts';
import { createEventView, bindEventSubscription, applyEventWake, applyEventRead, eventReadRequest,
  selectEventSegment, retryEventPrefix, enqueueEventRead, drainEventReadQueue, type EventViewState } from './event-state.ts';
import type { RuntimeEventsWake, RuntimeToolView } from '@flowmate/contracts';

type Page = 'conversation' | 'approvals' | 'workspace' | 'workspace-detail' | 'tasks' | 'chats' | 'research' | 'personal' | 'activity' | 'models' | 'evaluation' | 'settings' | 'prompts' | 'skills' | 'extensions' | 'openviking';
// Approval access must be checked again when the user returns to the ledger.
function sessionFocusPage(page: Page) {
  return page === 'approvals' ? 'conversation' : page;
}
const pageLabels: Record<Page, string> = {
  conversation: '对话', approvals: 'OA 审批', workspace: '发票', 'workspace-detail': '工作区', tasks: '处理历史', chats: '会话', research: '深度研究', personal: '发票事项',
  activity: '活动记录', models: '模型', evaluation: '评测', settings: '设置', prompts: '提示词', skills: '技能', extensions: '扩展', openviking: 'OpenViking',
};
const thinkingLabels: Record<AssistantThinkingLevel, string> = {
  off: '关闭', minimal: '最低', low: '低', medium: '中', high: '高', xhigh: '很高', max: '最高',
};

function NavigationIcon({ name }: { name: Exclude<Page, 'conversation' | 'approvals'> | 'new-chat' | 'chevron-right' }) {
  const paths = {
    'new-chat': 'M12 5v14M5 12h14',
    'chevron-right': 'm9 6 6 6-6 6',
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
    openviking: 'M4 7a8 3 0 0 0 16 0 8 3 0 0 0-16 0ZM4 7v10a8 3 0 0 0 16 0V7M4 12a8 3 0 0 0 16 0',
    settings: 'm9 3-.5 3-2 1-3-.5L2 10l2.5 2L4 15l2.5 2 2.5-1 2 2 .5 3h4l.5-3 2-1 3 .5L22 14l-2.5-2L20 9l-2.5-2-2.5 1-2-2-.5-3H9Zm3 6a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z',
  };
  return <svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor"
    strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d={paths[name]} /></svg>;
}
type EventObservation = { view: EventViewState; wanted: boolean; opening: boolean; through?: number;
  pendingWake: RuntimeEventsWake | null; snapshot: RunSnapshot | null; tools: readonly RuntimeToolView[];
  nextToolId: number | null; toolsExpanded: boolean; toolsLoading: boolean;
  snapshotError: boolean; toolsError: boolean; toolsVerified: boolean };
type Notice = { tone: 'good' | 'bad' | 'info'; message: string; pendingStop?: boolean } | null;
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
  return <div className="settings-runtime-fields">{(['次数', '时限'] as const).map(group => <fieldset key={group}>
    <legend>{group}</legend>
    <div className="runtime-limit-fields">{runtimeLimitFields.filter(field => field.key.endsWith('Ms') === (group === '时限'))
      .map(({ key, label, min, max }) => <label className="field" key={key}>
        <span>{prefix} {label}</span><input type="number" min={min} max={max} step={1} value={value[key]} disabled={disabled}
          placeholder={`${min}–${max}`} onChange={event => onChange({ ...value, [key]: event.target.value })} />
      </label>)}</div>
  </fieldset>)}</div>;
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
  const [personalMode, setPersonalMode] = useState<'local' | 'cloud' | undefined>(() => {
    try {
      const mode = localStorage.getItem('flowmate.invoice-work-location');
      return mode === 'local' || mode === 'cloud' ? mode : undefined;
    } catch { return undefined; }
  });
  const [workbenchLocation, setWorkbenchLocation] = useState<'local' | 'cloud'>(() => {
    try { return localStorage.getItem('flowmate.workbench-location') === 'cloud' ? 'cloud' : 'local'; }
    catch { return 'local'; }
  });
  const [workbenchEntry, setWorkbenchEntry] = useState<InvoiceWorkbenchEntry | null>(null);
  const [workbenchSide, setWorkbenchSide] = useState<'chat' | 'followup' | null>(null);
  const workbenchReturnPosition = useRef<{ scroll: number; kind: InvoiceWorkbenchEntry['kind'] } | null>(null);
  useEffect(() => {
    if (personalMode) try { localStorage.setItem('flowmate.invoice-work-location', personalMode); } catch { /* Keep the current location for this window. */ }
  }, [personalMode]);
  const [invoiceSidebar, setInvoiceSidebar] = useState<HTMLDivElement | null>(null);
  const [sessionDirectorySidebar, setSessionDirectorySidebar] = useState<HTMLDivElement | null>(null);
  const [linkedActivitySession, setLinkedActivitySession] = useState<SessionSnapshot | null>(null);
  const [activitySidebar, setActivitySidebar] = useState<HTMLDivElement | null>(null);
  const [activityChatOpen, setActivityChatOpen] = useState(false);
  const [evaluationSidebar, setEvaluationSidebar] = useState<HTMLDivElement | null>(null);
  const [evaluationChatOpen, setEvaluationChatOpen] = useState(false);
  const [promptTab, setPromptTab] = useState<'optimize' | 'instructions'>('instructions');
  const [instructionChatOpen, setInstructionChatOpen] = useState(false);
  const [instructionSidebar, setInstructionSidebar] = useState<HTMLDivElement | null>(null);
  const instructionPageOpen = page === 'prompts' && promptTab === 'instructions';
  const [skillsSidebar, setSkillsSidebar] = useState<HTMLDivElement | null>(null);
  const [skillsChatOpen, setSkillsChatOpen] = useState(false);
  const [extensionSidebar, setExtensionSidebar] = useState<HTMLDivElement | null>(null);
  const [extensionChatOpen, setExtensionChatOpen] = useState(false);
  const extensionLeaveGuard = useRef<(() => Promise<boolean>) | null>(null);
  const [invoiceChatOpen, setInvoiceChatOpen] = useState(false);
  const [invoiceImporting, setInvoiceImporting] = useState(false);
  const [invoiceImportSummary, setInvoiceImportSummary] = useState<{
    successCount: number; issues: { folderName: string; message: string }[];
  } | null>(null);
  const [invoiceFieldTarget, setInvoiceFieldTarget] = useState<{ name: string } | null>(null);
  const settingsLeaveGuard = useRef<(() => Promise<boolean>) | null>(null);
  const pageRef = useRef(page); pageRef.current = page;
  const [focusRestored, setFocusRestored] = useState(false);
  const [settingsTab, setSettingsTab] = useState(readSettingsTab);
  const settingsOrigin = useRef<Page>('conversation');
  const [creatingChat, setCreatingChat] = useState<{documentId?:number}|null>(null);
  const [approvalPanel,setApprovalPanel] = useState<HTMLDivElement | null>(null);
  const [approvalSlot,setApprovalSlot] = useState<HTMLDivElement | null>(null);
  useEffect(() => { rememberSettingsTab(settingsTab); }, [settingsTab]);
  const [modelEntry, setModelEntry] = useState<'list' | 'evaluation'>('list');
  const [openVikingVisited, setOpenVikingVisited] = useState(initialFocus?.page === 'openviking');
  const [openVikingSidebar, setOpenVikingSidebar] = useState<HTMLDivElement | null>(null);
  const [openVikingChatOpen, setOpenVikingChatOpen] = useState(false);
  const [openVikingFromMemory, setOpenVikingFromMemory] = useState(false);
  const workspaceMain = useRef<HTMLElement>(null);
  const memoryReturnScroll = useRef(0);
  const keepMemorySettings = page === 'openviking' && openVikingFromMemory;
  const [state, setState] = useState<DesktopState | null>(null);
  const [evaluationView, setEvaluationView] = useState(createEvaluationView);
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
  const sessionModelPreferences = useRef(new Map<string, SessionModelPreference>());
  const newSessionModelPreference = useRef<SessionModelPreference>({});
  const [, refreshSessionModelPreference] = useState(0);
  const [assistantModelNotice, setAssistantModelNotice] = useState<string | null>(null);
  const [modelChatOpen, setModelChatOpen] = useState(false);
  const [viewedModelId, setViewedModelId] = useState<string | null>(null);
  const [modelChecks, setModelChecks] = useState<Record<string, ModelCheckStatus>>({});
  const connectionTarget = useRef<{ modelId: string; requestId: string } | null>(null);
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
  const [researchViewId, setResearchViewId] = useState<number | null>(null);
  const researchViewIdRef = useRef<number | null>(null);
  const [viewedResearch, setViewedResearch] = useState<ResearchTask | null>(null);
  const [researchChatOpen, setResearchChatOpen] = useState(false);
  const [researchFollowupReset, setResearchFollowupReset] = useState(0);
  const [researchSidebar, setResearchSidebar] = useState<HTMLDivElement | null>(null);
  const researchViewSequence = useRef(0);
  const researchReturnSession = useRef<{ sessionId: number | null } | null>(null);
  const [researchRestoreError, setResearchRestoreError] = useState<string | null>(null);
  const [researchResumeBlockedId, setResearchResumeBlockedId] = useState<number | null>(null);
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
  const [linkedHistoryJobId, setLinkedHistoryJobId] = useState<number | null>(null);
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
  const [openingPersonalInvoice, setOpeningPersonalInvoice] = useState(false);
  const [personalReview, setPersonalReview] = useState<PersonalReviewTarget | null>(() => {
    const saved = readPersonalDraft(localStorage); return saved.ok ? saved.data.review?.target ?? null : null;
  });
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
  const conversationOpen = page === 'conversation';
  const workbenchOpen = page === 'workspace-detail';
  const workbenchReview = personalReview && workspace?.documentRef?.id === personalReview.documentRef.id
    && workspace.documentRef.version === personalReview.documentRef.version ? personalReview : null;
  const workbenchChat = workbenchSide === null ? workbenchLocation === 'local' && !workbenchEntry && !workbenchReview : workbenchSide === 'chat';
  const workbenchPersonalOpen = workbenchOpen && (workbenchLocation === 'cloud' || workbenchEntry !== null);
  const invoicePageOpen = page === 'personal' || page === 'workspace' || page === 'tasks' || workbenchOpen;
  const invoiceSidebarChat = workbenchOpen ? workbenchChat : invoiceChatOpen;
  useEffect(() => { setInvoiceChatOpen(false); setInvoiceFieldTarget(null); }, [page]);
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
  const sessionListGeneration = useRef(0);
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
  const serviceOperation = useRef(0);
  const [changingConnection, setChangingConnection] = useState(false);
  const settingsRevision = useRef(-1);
  const hostReadyRef = useRef(false);
  const invoiceFormRef = useRef<InvoiceFormState | null>(null);
  const pendingFill = useRef<DesktopInvoiceFormRunRequest | null>(null);
  const pendingPersonalFill = useRef<{ formInstanceId: string; workId: number; itemId: number } | null>(null);
  const formLastCall = useRef<{ runId: number; toolCallId: number } | null>(null);
  const formLeaveResolve = useRef<((leave: boolean) => void) | null>(null);
  const candidateQuerySequence = useRef(0);

  function publishEventObservation(observation: EventObservation) {
    const target = activityTargetRef.current;
    if (!eventCoordinatorAlive.current || target?.runId !== observation.view.runId || target.sessionId !== observation.view.sessionId) return;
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
      setCreatingChat(null);
      settingsOrigin.current = 'conversation';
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
    const owner = workspaceRef.current?.sessionId;
    const fillModel = persistedModel;
    if (!owner || !fillModel || !modelReady || busy || !workspaceReady(workspaceStateRef.current) || workspacePendingRef.current) return;
    setFormPreparing(true);
    try {
      const next = await prepareInvoiceForm('fill');
      const current = workspaceRef.current;
      if (!next || !current?.sessionId || current.sessionId !== owner) return;
      const [session, ledger] = await Promise.all([window.flowmate.querySession(current.sessionId), window.flowmate.querySessionInput({ sessionId: current.sessionId })]);
      if (!session.ok || !ledger.ok || ledger.data.nextClientSequence === null) {
        setFormFeedback('填表请求待确认，请先检查状态。'); return;
      }
      nativeSessionIds.current.set(session.data.sessionId, session.data.nativeSessionId);
      const input: DesktopInvoiceFormRunRequest = { target: { formInstanceId: next.formInstanceId, expectedRevision: next.revision },
        clientSequence: ledger.data.nextClientSequence, modelId: fillModel.id,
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
    if (formSubmittingRef.current || humanOperationUnknown) return;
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

  function appendReviewPrompt(prompt:string) {
    updateChatInput(chatInputRef.current ? chatInputRef.current + '\n\n' + prompt : prompt);
    chatComposerRef.current?.focus();
  }

  const position = {
    mode: state?.backgroundService && state.backgroundService.state !== 'disabled' ? 'service' as const : 'local' as const,
    connected: state?.ready === true,
    revision: workspaceHostEpoch.current,
  };
  async function openShortcut(view: DesktopTarget, mode: 'local' | 'service', revision: number) {
    const { active } = openDesktop(view, mode, revision, position);
    if (!active) return;
    if (active === 'Performance' || active === 'General' || active === 'Diagnostics') {
      if (await navigate('settings', false, revision)) selectSettingsCategory(active, true);
    } else await navigate(active, false, revision);
  }

  async function changeConnection(action: 'refresh' | 'toggle') {
    const service = state?.backgroundService;
    if (changingConnection) return;
    const sequence = ++serviceOperation.current;
    const generation = hostStateSequence.current;
    const current = () => sequence === serviceOperation.current && generation === hostStateSequence.current;
    setChangingConnection(true);
    try {
      const api = window.flowmate.backgroundService;
      if (action === 'toggle') {
        if (!service?.installationId) return;
        const result = service.state === 'ready' || service.state === 'stopping'
          ? await api.disconnect({ installationId: service.installationId })
          : await api.connect({ installationId: service.installationId });
        if (!current()) return;
        if (!result.ok) setNotice({ tone: 'bad', message: errorMessage(result) });
      } else if (service) {
        const result = await api.getServiceState();
        if (!current()) return;
        if (!result.ok) setNotice({ tone: 'bad', message: errorMessage(result) });
      }
      const refreshed = await window.flowmate.getState();
      if (!current()) return;
      if (refreshed.ok) receiveDesktopState(refreshed.data);
      else setNotice({ tone: 'bad', message: errorMessage(refreshed) });
    } catch {
      if (current()) setNotice({ tone: 'bad', message: '连接状态未知，请刷新服务状态。' });
    } finally {
      if (sequence === serviceOperation.current) setChangingConnection(false);
    }
  }

  async function navigate(next: Page, fromMemory = false, expectedHost?: number) {
    const invoicePage = (value: Page) => value === 'workspace' || value === 'workspace-detail';
    const prepared = pendingPersonalFill.current !== null && pendingPersonalFill.current.formInstanceId === invoiceFormRef.current?.formInstanceId;
    const sharesInvoiceForm = invoicePage(page) && invoicePage(next) || prepared && (invoicePage(page) && next === 'personal' || page === 'personal' && invoicePage(next));
    if (next !== page && !sharesInvoiceForm && !await confirmFormLeave()) return false;
    if ((page === 'personal' || workbenchOpen) && next !== page && settingsLeaveGuard.current && !await settingsLeaveGuard.current()) return false;
    if (page === 'extensions' && next !== page && extensionLeaveGuard.current && !await extensionLeaveGuard.current()) return false;
    if (expectedHost !== undefined && expectedHost !== workspaceHostEpoch.current) return false;
    if (workbenchOpen && next !== page) {
      closeWorkspaceEvidence();
      setWorkbenchEntry(null); setWorkbenchSide(null); workbenchReturnPosition.current = null;
    }
    if (next !== page && (page === 'settings' || next === 'settings')) setNotice(null);
    if (next !== page) setModelChatOpen(false);
    if (next !== page) setEvaluationChatOpen(false);
    if (next !== page) setInstructionChatOpen(false);
    if (next !== page) setSkillsChatOpen(false);
    if (next !== page) setExtensionChatOpen(false);
    if (next !== page && next === 'models') setModelEntry('list');
    if (next !== page && next === 'openviking') {
      setOpenVikingVisited(true); setOpenVikingFromMemory(fromMemory); setOpenVikingChatOpen(false);
    }
    if (page === 'activity' && next !== page) {
      clearActivityObservation();
      setActivityChatOpen(false);
    }
    if (page === 'research' && next !== page) {
      setResearchChatOpen(false);
      const previous = researchReturnSession.current;
      researchReturnSession.current = null;
      if (previous && selectedSessionIdRef.current !== previous.sessionId) selectSession(previous.sessionId);
    }
    cancelWorkspaceDetailReads();
    taskDetailsGeneration.current++;
    documentReadGeneration.current++;
    candidateQuerySequence.current++;
    workspaceCandidateGeneration.current++;
    if (next === 'settings' && page !== 'settings') settingsOrigin.current = page;
    setPage(next);
    setNavOpen(false);
    if (next !== 'tasks') setLinkedHistoryJobId(null);
    if (next !== 'chats') setLinkedActivitySession(null);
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
  async function changeWorkbenchLocation(location: 'local' | 'cloud') {
    if (location === workbenchLocation || settingsLeaveGuard.current && !await settingsLeaveGuard.current() || !await confirmFormLeave()) return;
    if (sourceReview) closeWorkspaceEvidence(true);
    setWorkbenchEntry(null); setWorkbenchSide(null); workbenchReturnPosition.current = null;
    setWorkbenchLocation(location);
    try { localStorage.setItem('flowmate.workbench-location', location); } catch { /* Keep this window's choice. */ }
    if (workspaceMain.current) workspaceMain.current.scrollTop = 0;
  }
  async function openWorkbenchEntry(entry: InvoiceWorkbenchEntry) {
    if (!await confirmFormLeave()) return;
    workbenchReturnPosition.current = { scroll: workspaceMain.current?.scrollTop ?? 0, kind: entry.kind };
    setWorkbenchEntry(entry); setWorkbenchSide('followup');
    if (workspaceMain.current) workspaceMain.current.scrollTop = 0;
  }
  function returnToWorkbench(settingsSaved = false) {
    const position = workbenchReturnPosition.current;
    workbenchReturnPosition.current = null;
    setWorkbenchEntry(null); setWorkbenchSide(null);
    if (settingsSaved) setNotice({ tone: 'good', message: '已保存助手设置，将用于新建事项。' });
    requestAnimationFrame(() => {
      const main = workspaceMain.current;
      if (main && position) {
        main.scrollTop = position.scroll;
        const trigger = position.kind === 'followup' ? invoiceSidebar?.previousElementSibling : main;
        trigger?.querySelector<HTMLElement>(`[data-workbench-entry="${position.kind}"]`)?.focus({ preventScroll: true });
      }
    });
  }
  function createWorkbenchInvoice() {
    const document = workspaceDocument?.status === 'available' && !workspaceDocument.isHidden ? workspaceDocument : null;
    void openWorkbenchEntry({ kind: 'create', document: document ?? undefined });
  }
  async function openMemoryManagement() {
    memoryReturnScroll.current = workspaceMain.current?.scrollTop ?? 0;
    if (await navigate('openviking', true)) requestAnimationFrame(() => { if (workspaceMain.current) workspaceMain.current.scrollTop = 0; });
  }
  function selectSettingsCategory(tab: SettingsTab, focus = false) {
    if (tab !== settingsTab) setNotice(null);
    setSettingsTab(tab);
    if (focus) requestAnimationFrame(() => document.getElementById(`settings-tab-${tab}`)?.focus());
  }
  async function returnToMemorySettings() {
    if (!await navigate('settings')) return;
    setSettingsTab('Memory');
    requestAnimationFrame(() => {
      document.getElementById('settings-openviking-entry')?.focus({ preventScroll: true });
      if (workspaceMain.current) workspaceMain.current.scrollTop = memoryReturnScroll.current;
    });
  }
  async function openEvaluationModelSettings() {
    if (!await navigate('models')) return;
    setModelEntry('evaluation');
    requestAnimationFrame(() => document.getElementById('model-tab-evaluation')?.focus());
  }
  function selectHistoryJob(jobId: number | null) {
    historyJobIdRef.current = jobId; taskDetailsGeneration.current++;
  }

  async function openChat(sessionId: number) {
    if (!await confirmFormLeave() || !await navigate('conversation')) return;
    selectSession(sessionId, true);
  }

  async function previewActivitySession(sessionId: number) {
    const target = activityTargetRef.current, epoch = workspaceHostEpoch.current;
    if (!target || target.sessionId !== sessionId) return;
    const current = () => pageRef.current === 'activity' && target === activityTargetRef.current && epoch === workspaceHostEpoch.current;
    const result = await window.flowmate.querySession(sessionId).catch(() => null);
    if (!current() || !result?.ok || result.data.sessionId !== sessionId) return;
    if (await navigate('chats')) setLinkedActivitySession(result.data);
  }

  async function loadSessionList(append = false, quiet = false): Promise<boolean> {
    const epoch = workspaceHostEpoch.current, generation = ++sessionListGeneration.current;
    const before = append ? sessionCursorRef.current : null;
    const result = await window.flowmate.listSessions({ limit: 100, ...(before ? { before } : {}) });
    if (epoch !== workspaceHostEpoch.current) return false;
    if (generation !== sessionListGeneration.current) return true;
    if (!result.ok) {
      if (!quiet) setNotice({ tone: 'bad', message: errorMessage(result) });
      return false;
    }
    sessionCursorRef.current = result.data.next;
    for (const session of result.data.items) nativeSessionIds.current.set(session.sessionId, session.nativeSessionId);
    setSessionCursor(result.data.next);
    setSessions((current) => append ? [...current, ...result.data.items.filter(item => !current.some(session => session.sessionId === item.sessionId))] : result.data.items);
    return true;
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
        const selection = sessionLoadSequence.current, researchView = researchViewSequence.current;
        if (initialFocus?.page === 'research' && initialFocus.researchId !== undefined && pageRef.current === 'research') {
          try {
            const research = await window.flowmate.queryResearchTask(initialFocus.researchId);
            if (epoch !== workspaceHostEpoch.current || !hostReadyRef.current) return;
            if (pageRef.current === 'research' && selection === sessionLoadSequence.current && researchView === researchViewSequence.current) {
              if (research.ok && research.data.researchId === initialFocus.researchId) showResearch(research.data.researchId);
              else setResearchRestoreError('上次的研究已不可用，请选择其他研究。');
            }
          } catch {
            if (epoch === workspaceHostEpoch.current && pageRef.current === 'research' && selection === sessionLoadSequence.current
              && researchView === researchViewSequence.current)
              setResearchRestoreError('无法恢复上次的研究，请选择现有研究。');
          }
        }
        if (epoch === workspaceHostEpoch.current && hostReadyRef.current) setFocusRestored(true);
      }
    }
  }

  function closeWorkspaceEvidence(returnToResult = false) {
    sourceReviewGeneration.current++;
    setSourceReview(null);
    if (returnToResult) setLocalWorkspaceView('candidate');
  }

  async function viewWorkspaceSource(source: SourceRef) {
    const reference = workspaceRef.current?.documentRef;
    if (!reference || reference.id !== source.documentId || reference.version !== source.version
      || workspaceDocument?.parsedArtifactId !== source.artifactId || !hostReadyRef.current) return;
    // Viewing a source does not change the material selected for the next request.
    setLocalWorkspaceView('parsed');
    await Promise.all([readParsedPage(source.page), reviewInvoiceSource(source)]);
  }

  async function reviewInvoiceSource(source: SourceRef) {
    const generation = ++sourceReviewGeneration.current, epoch = workspaceHostEpoch.current;
    const current = () => generation === sourceReviewGeneration.current && epoch === workspaceHostEpoch.current && hostReadyRef.current;
    setSourceReview({ source, text: null, loading: true, error: null });
    try {
      const contents = await readInvoiceEvidence(source, current, errorMessage);
      if (current() && contents) setSourceReview({ source, loading: false, ...contents });
    } catch (error) {
      if (current()) setSourceReview({ source, text: null,
        loading: false, error: error instanceof Error ? error.message : '无法读取来源。' });
    }
  }

  useEffect(() => { sourceReviewGeneration.current++; setSourceReview(null); }, [candidateDetail?.candidate.candidateId, workspace?.documentRef?.id, workspace?.documentRef?.version, state?.ready]);

  async function importInvoices() {
    if (invoiceImporting) return;
    setInvoiceImporting(true);
    try {
      if (!await confirmFormLeave()) return;
      const selection = documentReadGeneration.current;
      const result = await window.flowmate.chooseAndImportInvoices();
      if (!result.ok) { setNotice({ tone: 'bad', message: errorMessage(result) }); return; }
      const items = result.data;
      if (items.length === 0) return;
      const first = items[0]!.result;
      if (items.length === 1) {
        setInvoiceImportSummary(null);
        setNotice(first.ok ? { tone: 'good', message: '发票已导入。' } : { tone: 'bad', message: errorMessage(first) });
      } else {
        const issues = items.flatMap(({ folderName, result }) => result.ok ? [] : [{ folderName, message: errorMessage(result) }]);
        setNotice(null);
        setInvoiceImportSummary({ successCount: items.length - issues.length, issues });
      }
      await loadProductLists();
      if (items.length === 1 && first.ok && pageRef.current === 'workspace' && selection === documentReadGeneration.current)
        await selectWorkspaceDocument(first.data.documentRef.id);
    } catch {
      setNotice({ tone: 'bad', message: '无法确认导入状态，请核对发票列表。' });
    } finally {
      setInvoiceImporting(false);
    }
  }

  async function selectWorkspaceDocument(documentId: number | null, expected?: DocumentSnapshot['documentRef']): Promise<boolean> {
    const generation = ++documentReadGeneration.current;
    const epoch = workspaceHostEpoch.current;
    let doc = documents.find((item) => item.documentRef.id === documentId);
    if (documentId !== null && (expected || !doc)) {
      const queried = await window.flowmate.queryDocument(documentId);
      if (generation !== documentReadGeneration.current || epoch !== workspaceHostEpoch.current) return false;
      if (!queried.ok) { setNotice({ tone: 'bad', message: errorMessage(queried) }); return false; }
      doc = queried.data;
      if (expected && (doc.documentRef.id !== expected.id || doc.documentRef.version !== expected.version
        || doc.isHidden || doc.status !== 'available')) return false;
    }
    if (doc?.isHidden) {
      if (!await confirmFormLeave() || generation !== documentReadGeneration.current) return false;
      setHistoricalInvoice(doc); setHistoricalInvoiceView('original');
      setParsedPage(null); setOriginalImage(null);
      await loadDocumentMaterial(doc.documentRef.id, generation);
      return true;
    }
    const snapshot = await changeWorkspace({ kind: 'document', documentId });
    if (!snapshot || generation !== documentReadGeneration.current || epoch !== workspaceHostEpoch.current) return false;
    setHistoricalInvoice(null);
    setInvoiceChatOpen(false);
    setInvoiceFieldTarget(null);
    selectHistoryJob(null);
    if (documentId === null) return true;
    if (doc) {
      const selected = doc;
      setHistoricalDocuments(previous => ({ ...previous, [documentId]: selected }));
      await loadDocumentMaterial(documentId, generation);
    }
    return true;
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
    setInvoiceChatOpen(true);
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
    const candidatesResult = await window.flowmate.listJobCandidates({ jobId, limit: 50 });
    if (generation !== taskDetailsGeneration.current || epoch !== workspaceHostEpoch.current || token !== workspaceStateRef.current.requestToken
      || !sameWorkspaceBasis(basis, workspaceRef.current) || documentId !== (workspaceRef.current?.documentRef?.id ?? null)
      || jobId !== (historyJobIdRef.current ?? workspaceRef.current?.jobId)) return;
    if (candidatesResult.ok) setCandidateSummaries(candidatesResult.data.items);
    else setNotice({ tone: 'bad', message: errorMessage(candidatesResult) });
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

  async function openPersonalInvoice(target: PersonalReviewTarget, destination: 'workspace' | 'workspace-detail' = 'workspace'): Promise<void> {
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
      if (await navigate(destination) && destination === 'workspace-detail') {
        returnToWorkbench(); setLocalWorkspaceView('candidate');
      }
      return;
    }
    if (epoch !== workspaceHostEpoch.current || !await confirmFormLeave()) return;
    setFormPreparing(true); setOpeningPersonalInvoice(true);
    try {
      if (!await navigate(destination)) return;
      const chosen = await selectWorkspaceDocument(target.documentRef.id, destination === 'workspace-detail' ? target.documentRef : undefined);
      if (destination === 'workspace-detail' && !chosen) throw Error('无法核对原事项中的发票。请回到原事项后重试。');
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
      if (destination === 'workspace-detail') { returnToWorkbench(); setLocalWorkspaceView(target.candidateRef ? 'candidate' : 'original'); }
    } catch (cause) {
      if (epoch === workspaceHostEpoch.current) setNotice({ tone: 'bad', message: cause instanceof Error ? cause.message : '无法打开这张发票。' });
      throw cause;
    } finally { setFormPreparing(false); setOpeningPersonalInvoice(false); }
  }

  async function selectCandidate(jobId: number, candidateId: number,
    expectedCandidateId = jobs.find(job => job.jobId === jobId)?.currentCandidateId ?? null): Promise<boolean> {
    if (!await confirmFormLeave()) return false;
    const result = await mutateWorkspace(current => window.flowmate.selectCandidate({
      jobId,
      candidateId,
      expectedCandidateId,
      expectedRevision: current.revision,
    }));
    if (!result) return false;
    setNotice({ tone: 'good', message: '已更新选中的结果。' });
    await loadProductLists();
    await loadTaskDetails(jobId);
    await loadWorkspaceCandidate();
    return true;
  }

  async function openHistoricalJob(job: JobSnapshot): Promise<boolean> {
    const generation = taskDetailsGeneration.current;
    const epoch = workspaceHostEpoch.current;
    const current = () => generation === taskDetailsGeneration.current && epoch === workspaceHostEpoch.current && hostReadyRef.current;
    if (!await confirmFormLeave() || !current()) return false;
    const document = await window.flowmate.queryDocument(job.documentRef.id);
    if (!current() || !document.ok || document.data.documentRef.id !== job.documentRef.id
      || document.data.documentRef.version !== job.documentRef.version || document.data.isHidden || document.data.status !== 'available') return false;
    const change = { kind: 'job', jobId: job.jobId } as const;
    const updated = await mutateWorkspace(async snapshot => {
      const result = await window.flowmate.updateWorkspace({ expectedRevision: snapshot.revision, change });
      return result.ok ? { ok: true as const, data: { workspace: result.data } } : result;
    }, change, current);
    if (!updated || !current()) return false;
    setHistoricalDocuments((current) => ({ ...current, [document.data.documentRef.id]: document.data }));
    setHistoricalJobs(previous => ({ ...previous, [job.jobId]: job }));
    selectHistoryJob(job.jobId);
    setCandidateDetail(null);
    return navigate('workspace-detail');
  }

  async function hideProcessing(jobId: number): Promise<boolean> {
    if (!await confirmFormLeave()) return false;
    const result = await window.flowmate.hideJob(jobId);
    if (!result.ok) return false;
    if (workspaceRef.current?.jobId === jobId || historyJobIdRef.current === jobId) {
      selectHistoryJob(null);
      setCandidateSummaries([]);
      setCandidateDetail(null);
    }
    await loadProductOverview();
    return true;
  }

  async function hideInvoice(documentId: number) {
    if (!await confirmFormLeave()) return;
    if (hidingDocumentId !== null) return;
    if (workspaceRef.current?.documentRef?.id !== documentId) return;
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
    setAssistantModelNotice(null);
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
  async function openCandidateContextBasis(original: CandidateSummary, isCurrent: () => boolean = () => true) {
    const epoch = workspaceHostEpoch.current, token = ++contextNavigation.current;
    const current = () => isCurrent() && hostReadyRef.current && workspaceHostEpoch.current === epoch && contextNavigation.current === token;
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

  async function createNewSession(preserveDraft = false, fromDirectory = false, title?: string): Promise<SessionSnapshot | null> {
    const epoch = workspaceHostEpoch.current;
    if (!await confirmFormLeave()) return null;
    if (!state?.ready || !hostReadyRef.current || epoch !== workspaceHostEpoch.current || sessionLoading || sessionMutating) return null;
    const priorDraft = chatInputRef.current;
    const initialPreference = selectedSessionIdRef.current === null ? newSessionModelPreference.current : {};
    allowInitialSessionSelection.current = false;
    // The sidebar starts a new editable draft. Directory navigation waits for the creation receipt.
    if (!fromDirectory) {
      chatDrafts.current.set('new', preserveDraft ? priorDraft : '');
      selectSession(null, true);
    }
    const current = captureHistorySelection();
    setSessionLoading(true);
    chatComposerRef.current?.focus();
    const created = await window.flowmate.createSession(title ? { title } : {}).catch(() => null).finally(() => setSessionLoading(false));
    if (epoch !== workspaceHostEpoch.current) return null;
    if (!created) {
      if (current()) setNotice({ tone: 'bad', message: '创建结果待确认，请先刷新会话列表。' });
      return null;
    }
    if (!created.ok) { if (current()) setNotice({ tone: 'bad', message: errorMessage(created) }); return null; }
    const session = created.data;
    if (initialPreference.modelId || initialPreference.thinking !== undefined) {
      rememberSessionModel(session.sessionId, initialPreference);
      newSessionModelPreference.current = {};
    }
    nativeSessionIds.current.set(session.sessionId, session.nativeSessionId);
    const createdDraft = fromDirectory ? '' : chatDrafts.current.get('new') ?? '';
    chatDrafts.current.set(draftKey(session.sessionId), createdDraft);
    setSessions((current) => [session, ...current.filter((item) => item.sessionId !== session.sessionId)]);
    if (!current()) {
      void loadSessionList();
      return session;
    }
    if (fromDirectory) selectSession(null, true);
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
    try {
      const result = await window.flowmate.renameSession({ sessionId, title });
      if (!result.ok) { setNotice({ tone: 'bad', message: errorMessage(result) }); return false; }
      sessionListGeneration.current++;
      if (selectedSessionIdRef.current === sessionId) setSelectedSession(result.data);
      setSessions((current) => current.map((item) => item.sessionId === result.data.sessionId ? result.data : item)
        .sort((left, right) => right.updatedAt.localeCompare(left.updatedAt) || right.sessionId - left.sessionId));
      setNotice({ tone: 'good', message: '会话已重命名。' });
      return true;
    } finally { setSessionMutating(false); }
  }

  async function deleteSession(sessionId: number): Promise<'hidden' | 'permanent' | null> {
    if (sessionMutating) return null;
    const wasSelected = selectedSessionIdRef.current === sessionId;
    setSessionMutating(true);
    try {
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
        return null;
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
      return result.data.disposition;
    } finally { setSessionMutating(false); }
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
          setNotice(current => current?.pendingStop ? null : current);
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
          finishModelCheck(event);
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
    if (!saveWorkspaceFocus(localStorage, { page: sessionFocusPage(page), ...(page === 'research' && researchViewId !== null ? { researchId: researchViewId } : {}) }))
      setNotice({ tone: 'bad', message: '无法保存页面位置供下次恢复。' });
  }, [page, researchViewId, focusRestored, state?.ready]);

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
    const preferred = state.settings.models.find((item) => item.id === selectedModelId)
      ?? state.settings.models.find((item) => item.id === state.settings.defaultModelId)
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
  const modelPageOpen = page === 'models' || page === 'settings' && settingsTab === 'LLM';
  const viewedModel = persistedModel?.id === viewedModelId ? persistedModel : null;
  const selectedCatalogProvider = catalog.find((provider) => provider.id === draft.providerId);
  const selectedCatalogModel = selectedCatalogProvider?.models.find((model) => model.id === draft.model);
  const keyReusable = credentialStatus === 'configured' && persistedModel?.kind === draft.kind
    && (draft.kind === 'catalog' ? persistedModel.providerId === draft.providerId
      : draft.kind === 'custom' ? persistedModel.baseUrl === draft.baseUrl && persistedModel.api === draft.api : false);
  const assistantModels = (state?.settings.models ?? []).filter(model => model.kind !== 'legacy'
    && state?.modelCredentials[model.id] === 'configured'
    && (model.kind !== 'catalog' || catalog.some(provider => provider.id === model.providerId
      && provider.authMethods.includes('api_key') && provider.models.some(option => option.id === model.model))));
  function sessionModelChoice(sessionId: number | null): SessionModelPreference {
    if (sessionId === null) return newSessionModelPreference.current;
    if (!state?.userDataPath) return {};
    const key = sessionModelPreferenceKey(state.userDataPath, sessionId);
    return sessionModelPreferences.current.get(key) ?? readSessionModelPreference(localStorage, key);
  }
  function resolveSessionModel(sessionId: number | null) {
    const preference = sessionModelChoice(sessionId);
    const selected = assistantModels.find(model => model.id === (preference.modelId ?? state?.settings.defaultModelId)) ?? null;
    const levels = selected ? state?.modelThinkingLevels?.[selected.id] ?? [] : [];
    const thinking = preference.thinking !== undefined && levels.includes(preference.thinking) ? preference.thinking
      : levels.includes('off') ? 'off' : levels.length === 1 ? levels[0] : undefined;
    return { preference, selected, levels, thinking };
  }
  const sessionModel = resolveSessionModel(selectedSessionId);
  const assistantModel = sessionModel.selected;
  const thinkingLevels = assistantModel ? state?.modelThinkingLevels?.[assistantModel.id] ?? [] : [];
  const effectiveThinking = sessionModel.thinking;
  const sessionModelIssue = sessionModel.preference.modelId && !assistantModel
    ? '此会话选择的模型已不可用，请重新选择。草稿已保留。'
    : sessionModel.preference.thinking !== undefined && !thinkingLevels.includes(sessionModel.preference.thinking) && assistantModel
      ? '此模型已不支持原推理档位，请核对当前档位。' : null;
  const modelReady = Boolean(state?.ready && persistedModel && isDraftSaved && persistedModel.kind !== 'legacy'
    && credentialStatus === 'configured'
    && (persistedModel.kind !== 'catalog' || selectedCatalogModel && selectedCatalogProvider?.authMethods.includes('api_key')));
  const assistantModelReady = Boolean(state?.ready && assistantModel);
  const runtimeReady = Boolean(state?.ready && runtimeState && !runtimeState.blocked && runtimeState.active === null);
  const runtimeFeedback = runtimeMessage(runtimeState, runtimeReadFailed, Boolean(state?.ready));
  const runtimeStatus = <div data-testid="runtime-feedback"><p role="status">{runtimeFeedback}</p>
    <button className="text-button" onClick={() => void refreshRuntimeState()} disabled={!state?.ready || busy}>检查运行状态</button></div>;
  const canTest = Boolean(modelReady && runtimeReady && !busy && !saving && !apiKey.trim());
  const dependentReady = workspaceReady(workspaceState) && workspacePending === 0;
  const canNewChatAndSend = Boolean(dependentReady && assistantModelReady && runtimeReady && !busy && !sessionLoading && !sessionMutating && !inputSubmitting);
  const inputEnabled = true;
  const selectedForSend = selectedSession ?? sessions.find((item) => item.sessionId === selectedSessionId) ?? null;
  const researchSelected = researchTask !== null && researchTask.sessionId === selectedSessionId;
  const researchRuntimeReady = Boolean(state?.ready && hostReadyRef.current && runtimeReady
    && !busy && !sessionMutating && !inputSubmitting && !assistantPreparing);
  const researchCanRun = researchRuntimeReady && Boolean(viewedResearch && resolveSessionModel(viewedResearch.sessionId).selected);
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
  let modelConnectionStatus = '未配置';
  if (!state?.ready || savedModels.some(model => !state.modelCredentials[model.id] || state.modelCredentials[model.id] === 'unavailable')) {
    modelConnectionStatus = '暂无法确认';
  } else if (savedModels.length) {
    const savedCredentials = savedModels.filter(model => state.modelCredentials[model.id] === 'configured').length;
    modelConnectionStatus = `已保存凭据 ${savedCredentials} / ${savedModels.length}`;
  }

  async function revokeModelAccess() {
    const documentId = workspaceRef.current?.documentRef?.id;
    if (!documentId || revokingAccess) return;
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
    setNotice(null);
  }

  function startNewModel() {
    const fresh = blankModel();
    setDraft(fresh); setSelectedModelId(fresh.id); setApiKey(''); setNotice(null);
  }

  function selectAssistantModel(id: string, sessionId = selectedSessionIdRef.current) {
    if (busy || sessionLoading || inputSubmittingRef.current || assistantPreparingRef.current
      || id && !assistantModels.some(model => model.id === id)) return;
    const previous = sessionModelChoice(sessionId);
    if ((id || undefined) === previous.modelId) return;
    setAssistantModelNotice(null);
    const nextModelId = id || state?.settings.defaultModelId;
    const allowed = nextModelId ? state?.modelThinkingLevels?.[nextModelId] ?? [] : [];
    const thinking = previous.thinking !== undefined && allowed.includes(previous.thinking) ? previous.thinking : undefined;
    const saved = rememberSessionModel(sessionId, { ...(id ? { modelId: id } : {}), ...(thinking === undefined ? {} : { thinking }) });
    if (!saved) setAssistantModelNotice('此会话的模型选择暂时无法保存。');
    else if (previous.thinking !== undefined && thinking === undefined) {
      setAssistantModelNotice('新模型不支持原推理档位，请核对当前档位。');
    }
  }

  function rememberSessionModel(sessionId: number | null, preference: SessionModelPreference): boolean {
    let saved = true;
    if (sessionId === null) newSessionModelPreference.current = preference;
    else if (state?.userDataPath) {
      const key = sessionModelPreferenceKey(state.userDataPath, sessionId);
      saved = saveSessionModelPreference(localStorage, key, preference);
      sessionModelPreferences.current.set(key, preference);
    } else return false;
    refreshSessionModelPreference(version => version + 1);
    return saved;
  }

  function selectAssistantThinking(thinking: AssistantThinkingLevel | undefined) {
    if (busy || sessionLoading || inputSubmittingRef.current || assistantPreparingRef.current) return;
    const sessionId = selectedSessionIdRef.current;
    const choice = resolveSessionModel(sessionId);
    if (thinking !== undefined && !choice.levels.includes(thinking)) return;
    const saved = rememberSessionModel(sessionId, { modelId: choice.preference.modelId, thinking });
    setAssistantModelNotice(saved ? null : '此会话的思考强度暂时无法保存。');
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
    if (!persistedModel || persistedModel.kind !== 'catalog' || !isDraftSaved) return false;
    const result = await window.flowmate.logoutModel(persistedModel.id);
    if (!result.ok) { setNotice({ tone: 'bad', message: errorMessage(result) }); return false; }
    setModelChecks(current => ({ ...current, [persistedModel.id]: 'unchecked' }));
    setApiKey('');
    const hostSequence = hostStateSequence.current;
    const refreshed = await window.flowmate.getState();
    if (refreshed.ok && hostSequence === hostStateSequence.current) receiveDesktopState(refreshed.data);
    setNotice({ tone: 'good', message: '已移除密钥。请重新配置后再检查连接或发送消息。' });
    return true;
  }

  async function saveConfiguration(useAsDefault = false) {
    if (!state || saving) return false;
    setSaving(true);
    setNotice(null);
    const models = state.settings.models.filter((model) => model.id !== draft.id).concat(draft);
    const requestSettings: ProductSettings = {
      ...state.settings,
      models,
      defaultModelId: useAsDefault ? draft.id : state.settings.defaultModelId,
    };
    const credentialUpdate = apiKey.trim() ? { modelId: draft.id, apiKey } : undefined;
    try {
      const saved = await window.flowmate.saveSettings(requestSettings, credentialUpdate);
      if (!saved.ok) {
        setNotice({ tone: 'bad', message: errorMessage(saved) });
        return false;
      }
      if (credentialUpdate || !isDraftSaved) setModelChecks(current => ({ ...current, [draft.id]: 'unchecked' }));
      setApiKey('');
      const hostSequence = hostStateSequence.current;
      const refreshed = await window.flowmate.getState();
      if (refreshed.ok && hostSequence === hostStateSequence.current) receiveDesktopState(refreshed.data);
      setNotice({ tone: 'good', message: useAsDefault ? '配置已保存，已设为新对话默认。' : '配置已保存。' });
      return true;
    } catch {
      setNotice({ tone: 'bad', message: '模型配置的保存结果待确认，请重新打开配置核对。' });
      return false;
    } finally { setSaving(false); }
  }

  async function setDefaultModel(modelId: string) {
    if (!state || saving || !assistantModels.some(model => model.id === modelId)) return;
    setSaving(true);
    try {
      const saved = await window.flowmate.saveSettings({ ...state.settings, defaultModelId: modelId });
      if (!saved.ok) { setNotice({ tone: 'bad', message: errorMessage(saved) }); return; }
      const hostSequence = hostStateSequence.current;
      const refreshed = await window.flowmate.getState();
      if (refreshed.ok && hostSequence === hostStateSequence.current) receiveDesktopState(refreshed.data);
      setNotice({ tone: 'good', message: '已设为新对话默认。' });
    } catch { setNotice({ tone: 'bad', message: '无法确认默认模型，请重新打开配置核对。' }); }
    finally { setSaving(false); }
  }

  async function saveProfile() {
    if (!state || saving) return;
    setSaving(true);
    try {
      const result = await window.flowmate.saveSettings({ ...state.settings, profile: profileDraft });
      if (!result.ok) { setNotice({ tone: 'bad', message: errorMessage(result) }); return; }
      const hostSequence = hostStateSequence.current;
      const refreshed = await window.flowmate.getState();
      if (refreshed.ok && hostSequence === hostStateSequence.current) receiveDesktopState(refreshed.data);
      setNotice({ tone: 'good', message: '已保存外观偏好。' });
    } catch { setNotice({ tone: 'bad', message: '外观保存结果待确认，请重新打开设置后核对。' }); }
    finally { setSaving(false); }
  }
  async function saveRuntimeLimits() {
    if (!state || saving) return;
    const limits = parseRuntimeLimits(runtimeDefaultsDraft);
    if (!limits.success) { setNotice({ tone: 'bad', message: '请在所示范围内输入整数。' }); return; }
    setSaving(true);
    try {
      const saved = await window.flowmate.saveSettings({ ...state.settings, runtime: limits.data });
      if (!saved.ok) { setNotice({ tone: 'bad', message: errorMessage(saved) }); return; }
      const refreshed = await window.flowmate.getState();
      if (refreshed.ok) receiveDesktopState(refreshed.data);
      setNotice({ tone: 'good', message: '已保存运行限制。' });
    } catch { setNotice({ tone: 'bad', message: '运行限制保存结果待确认，请重新打开设置后核对。' }); }
    finally { setSaving(false); }
  }

  async function saveResearchPreferences() {
    if (!state || saving) return;
    setSaving(true);
    try {
      const saved = await window.flowmate.saveSettings({ ...state.settings, researchPreferences: researchPreferencesDraft });
      if (!saved.ok) { setNotice({ tone: 'bad', message: errorMessage(saved) }); return; }
      const refreshed = await window.flowmate.getState();
      if (refreshed.ok) receiveDesktopState(refreshed.data);
      setNotice({ tone: 'good', message: '已保存研究偏好，后续新研究将使用它们。' });
    } catch { setNotice({ tone: 'bad', message: '研究偏好保存结果待确认，请重新打开设置后核对。' }); }
    finally { setSaving(false); }
  }

  async function testConnection() {
    if (!canTest || !selectedModelId) return;
    const modelId = selectedModelId;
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
    setModelChecks(current => ({ ...current, [modelId]: 'checking' }));
    setNotice({ tone: 'info', message: '正在发送连接测试，可能产生费用。' });
    connectionStarting.current = true; latestFinished.current.clear();
    const accepted = await window.flowmate.callProvider({ goal: 'Verify this model connection.', text: 'Reply with OK.', modelId }).catch(() => null);
    connectionStarting.current = false;
    if (!accepted?.ok) {
      setModelChecks(current => ({ ...current, [modelId]: 'failed' }));
      void refreshRuntimeState();
      setBusy(false);
      setNotice({ tone: 'bad', message: accepted ? errorMessage(accepted) : '无法确认连接检查结果，请检查运行状态。' });
      return;
    }
    activeRequestIdRef.current = accepted.data.requestId;
    connectionTarget.current = { modelId, requestId: accepted.data.requestId };
    setActiveRequestId(accepted.data.requestId);
    setRunId(accepted.data.runId);
    void refreshRuntimeState();
    const finished = latestFinished.current.get(accepted.data.requestId); latestFinished.current.clear();
    if (finished?.requestId === accepted.data.requestId) {
      finishModelCheck(finished);
      setBusy(false);
      setCancelPending(false);
      activeRequestIdRef.current = null;
      setActiveRequestId(null);
    }
    await loadRun(accepted.data.runId);
  }

  function finishModelCheck(event: Extract<DesktopEvent, { type: 'provider_finished' }>) {
    const target = connectionTarget.current;
    if (!target || target.requestId !== event.requestId) return;
    const status = event.result.ok ? event.result.data.status : 'failed';
    setModelChecks(current => ({ ...current, [target.modelId]: status }));
    connectionTarget.current = null;
  }

  function showResearch(researchId: number | null) {
    researchViewSequence.current++;
    researchViewIdRef.current = researchId;
    setResearchViewId(researchId);
    setResearchRestoreError(null);
    setViewedResearch(null);
    setResearchChatOpen(false);
  }

  function openResearchConversation(task: ResearchTask, focus = false, reveal = true) {
    if (task.researchId !== researchViewId || !hostReadyRef.current) return;
    const previous = selectedSessionIdRef.current;
    if (!researchReturnSession.current && previous !== task.sessionId) researchReturnSession.current = { sessionId: previous };
    setResearchTask(task);
    if (previous !== task.sessionId) selectSession(task.sessionId, focus, true);
    if (reveal) setResearchChatOpen(true);
    if (focus && previous === task.sessionId) requestAnimationFrame(() => chatComposerRef.current?.focus());
  }

  function runResearch(task: ResearchTask, text: string, intent: ResearchIntent, execution?: ResearchPlanBody['execution']) {
    if (!researchCanRun || task.researchId !== researchViewId || task.researchId !== intent.researchId) return;
    if (unknownInputs.current.has(task.sessionId)) {
      openResearchConversation(task);
      setNotice({ tone: 'info', message: '请先核对这项研究上一次的提交结果。' });
      return;
    }
    setResearchRestoreError(null);
    openResearchConversation(task, false, false);
    void sendChatMessage(undefined, { sessionId: task.sessionId, text, intent, execution });
  }

  async function sendAssistantMessage() {
    if (page === 'research' && (!researchChatOpen || researchTask?.researchId !== researchViewId
      || researchTask.sessionId !== selectedSessionIdRef.current)) return;
    if (!researchTask || selectedSessionIdRef.current !== researchTask.sessionId) return sendChatMessage();
    if (assistantPreparingRef.current) return;
    assistantPreparingRef.current = true;
    setAssistantPreparing(true);
    try {
      const expectedSession = researchTask.sessionId;
      const epoch = workspaceHostEpoch.current, selection = sessionLoadSequence.current;
      const viewed = researchViewSequence.current;
      const loaded = await window.flowmate.queryResearchTask(researchTask.researchId);
      const current = () => workspaceHostEpoch.current === epoch && sessionLoadSequence.current === selection
        && selectedSessionIdRef.current === expectedSession && (page !== 'research' || researchViewSequence.current === viewed);
      if (!current()) return;
      if (!loaded.ok) { setNotice({ tone: 'bad', message: errorMessage(loaded) }); return; }
      const task = loaded.data;
      if (task.sessionId !== expectedSession || task.researchId !== researchTask.researchId) return;
      const saved = task.currentPlanId ? await window.flowmate.queryResearchPlan({ researchId: task.researchId, planId: task.currentPlanId }) : null;
      if (!current()) return;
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
    researchInput?: { text: string; intent: ResearchIntent; execution?: ResearchPlanBody['execution']; sessionId?: number }) {
    if (!researchInput && (!workspaceReady(workspaceStateRef.current) || workspacePendingRef.current)) return;
    const sendEpoch = override?.hostEpoch ?? workspaceHostEpoch.current;
    const submittedDraft = researchInput?.text ?? override?.prompt ?? chatInputRef.current;
    const focus = { page: sessionFocusPage(page), ...(researchInput ? { researchId: researchInput.intent.researchId } : {}) };
    const prompt = submittedDraft.trim();
    let sessionId = researchInput?.sessionId ?? override?.sessionId ?? selectedSessionIdRef.current;
    const directory = researchInput ? '' : workingDirectory;
    const { selected: model, thinking: requestThinking, levels } = resolveSessionModel(sessionId);
    const canSend = researchInput?.sessionId === undefined ? canChat : researchRuntimeReady;
    if ((!canSend && !override) || !state?.ready || busy || !model || !prompt || inputSubmittingRef.current) {
      if (!model && prompt) setNotice({ tone: 'info', message: sessionModelIssue ?? '请选择可用模型，草稿已保留。' });
      return;
    }
    if (levels.length > 0 && requestThinking === undefined) {
      setNotice({ tone: 'info', message: '请选择当前模型支持的推理档位。草稿已保留。' });
      return;
    }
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
    const requestedGoal = researchInput || workbenchOpen && workbenchLocation === 'cloud' ? 'answer' : goalMode;
    const attachWorkspace = !researchInput && !override?.detached
      && (!workbenchOpen || requestedGoal === 'save-candidate' || Boolean(current?.selection));
    const request: DesktopSessionInputRequest = {
      sessionId,
      clientSequence,
      mode: 'prompt',
      focus,
      text: prompt,
      modelId: model.id,
      ...(requestThinking === undefined ? {} : { thinkingLevel: requestThinking }),
      ...(attachWorkspace ? { workspace: {
        revision: current!.revision,
        documentRef: current!.documentRef,
        jobId: current!.jobId,
        candidateRef: current!.candidateRef,
        sessionId,
      } } : {}),
      goalMode: requestedGoal,
      ...(researchInput ? { research: researchInput.intent, ...researchInput.execution } : {}),
      ...(directory ? { workingDirectory: directory } : {}),
    };
    const accepted = await window.flowmate.submitInput(request);
    if (!accepted.ok) {
      if (researchInput?.intent.continuation && accepted.error.code === 'agent_session_unusable'
        && researchViewIdRef.current === researchInput.intent.researchId)
        setResearchResumeBlockedId(researchInput.intent.researchId);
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
        setNotice(current => current?.pendingStop ? null : current);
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
    const focus = { page: sessionFocusPage(page), ...(researchSelected && researchTask ? { researchId: researchTask.researchId } : {}) };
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

  async function setSessionStatus(sessionId: number, status: 'active' | 'archived'): Promise<boolean> {
    const session = sessions.find(item => item.sessionId === sessionId);
    if (!session || sessionMutating) return false;
    setSessionMutating(true);
    try {
      const result = await window.flowmate.setSessionStatus({ sessionId, expectedStatus: session.status, status });
      if (!result.ok) { setNotice({ tone: 'bad', message: errorMessage(result) }); return false; }
      sessionListGeneration.current++;
      setSessions(items => items.map(item => item.sessionId === sessionId ? result.data : item)
        .sort((left, right) => right.updatedAt.localeCompare(left.updatedAt) || right.sessionId - left.sessionId));
      await loadWorkspace();
      if (selectedSessionIdRef.current === sessionId) {
        sessionLoadSequence.current += 1;
        setSelectedSession(result.data);
        void queryChatMessages(sessionId);
      }
      setNotice({ tone: 'good', message: status === 'archived' ? '会话已归档，消息和草稿已保留。' : '可以继续此会话。' });
      return true;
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
      setNotice({ tone: 'info', pendingStop: true, message: '已请求停止，正在等待原请求反馈。' });
      return;
    }
    await requestAgentCancellation(runId);
  }

  async function requestAgentCancellation(runId: number) {
    if (invoiceFormRef.current?.runId === runId) publishInvoiceForm(cancelInvoiceFormRun(invoiceFormRef.current));
    setCancelPending(true);
    const result = await window.flowmate.cancelRun(runId);
    if (activeAgentRunIdRef.current !== runId) return;
    if (!result.ok) {
      setCancelPending(false);
      setNotice({ tone: 'bad', message: errorMessage(result) });
      return;
    }
    setNotice({ tone: 'info', pendingStop:result.data.accepted, message: result.data.accepted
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

  async function removeModel(replacementId: string | null) {
    if (!state || !selectedModelId || !persistedModel) return false;
    const models = state.settings.models.filter((model) => model.id !== selectedModelId);
    const remainingDefault = state.settings.defaultModelId === selectedModelId ? replacementId : state.settings.defaultModelId;
    const saved = await window.flowmate.saveSettings({
      ...state.settings,
      models,
      defaultModelId: remainingDefault,
    });
    if (!saved.ok) { setNotice({ tone: 'bad', message: errorMessage(saved) }); return false; }
    const hostSequence = hostStateSequence.current;
    const refreshed = await window.flowmate.getState();
    if (refreshed.ok && hostSequence === hostStateSequence.current) receiveDesktopState(refreshed.data);
    setNotice({ tone: 'good', message: '已移除模型配置。' });
    return true;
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
  const selectedMaterialLabel = workspace?.selection
    ? [workbenchLocation === 'cloud' ? '本地资料' : null, workspaceDocument?.displayName ?? '已选发票', selectionLabel(workspace.selection)].filter(Boolean).join(' · ')
    : '未选中内容';

  const invoicePageDocument = historicalInvoice ?? workspaceDocument;
  const invoicePageJob = jobs.find(job => job.jobId === workspace?.jobId && job.documentRef.id === invoicePageDocument?.documentRef.id
    && job.documentRef.version === invoicePageDocument.documentRef.version) ?? null;
  const invoicePageCandidate = candidateDetail?.documentRef.id === invoicePageDocument?.documentRef.id ? candidateDetail : workspaceCandidate;
  const invoicePageProcessing = busy && activeAgentSessionId === workspace?.sessionId && activeAgentRunId !== null
    && run?.jobId === workspace?.jobId && run?.jobId !== null;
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
              {page !== 'workspace' && candidateDetail?.candidate.status === 'accepted' && <div className="button-row">{(['json', 'csv', 'markdown'] as const).map(format =>
                <button key={format} className="secondary-button" disabled={formSubmitting || humanOperationUnknown} onClick={() => void exportInvoiceResult(format)}>导出 {format === 'markdown' ? 'Markdown' : format.toUpperCase()}</button>)}</div>}
              <button className="text-button" disabled={formSubmitting} onClick={() => void checkHumanOperation()}>检查原回执</button>
            </> : null;

  const evaluationStatusControl = evaluationView.control && evaluationView.control.state !== 'idle' && <section className="evaluation-global" aria-label="全局评测控制">
        <button className="text-button" onClick={() => navigate('evaluation')}>评测：{displayStatus(evaluationView.control.state)}</button>
        {evaluationBusy(evaluationView.control) && <button className="secondary-button" disabled={!['preparing', 'running', 'cancelling'].includes(evaluationView.control.state)}
          onClick={() => void stopEvaluation()}>停止评测</button>}
      </section>;

  const restricted = state?.ready === false;
  return (
    <div ref={panels.shellRef} data-restricted={restricted} style={panels.style} className={`desktop-shell theme-${profileDraft.theme} ${panels.dragging ? 'panels-resizing' : ''}`}>
      {panels.separators}
      {rejectPrompt && <div role="dialog" aria-modal="true" aria-label="拒绝发票结果"
        style={{ position: 'fixed', inset: 0, zIndex: 100, background: 'rgba(0,0,0,.45)', display: 'grid', placeItems: 'center' }}>
        <section className="panel" style={{ maxWidth: 440, padding: 24 }}><h2>拒绝发票结果</h2>
          <label className="field"><span>拒绝原因</span><textarea autoFocus value={rejectReason} maxLength={256}
            onChange={event => setRejectReason(event.target.value)} /></label><div className="button-row">
            <button className="secondary-button" onClick={() => setRejectPrompt(false)}>取消</button>
            <button className="danger-action" disabled={!rejectReason.trim()} onClick={() => void decideInvoiceResult('reject', rejectReason)}>拒绝结果</button>
          </div></section></div>}
      {creatingChat && <ConversationDialog directory={workingDirectory} documents={documents}
        selectedId={creatingChat.documentId ?? workspace?.documentRef?.id} onClose={() => setCreatingChat(null)}
        onCreate={async (title, directory, original) => {
          const epoch = position.revision;
          setCreatingChat(null);
          if (!await navigate('conversation', false, epoch) || epoch !== workspaceHostEpoch.current) return;
          const current = workspaceRef.current?.documentRef;
          if (current?.id !== original?.id || current?.version !== original?.version) {
            if (!await selectWorkspaceDocument(original?.id ?? null, original)) {
              if (epoch === workspaceHostEpoch.current) setNotice({ tone: 'bad', message: '原件已变更或不可用。请重新选择后再创建对话。' });
              return;
            }
          }
          if (epoch !== workspaceHostEpoch.current) return;
          const created = await createNewSession(false, false, title);
          if (created && epoch === workspaceHostEpoch.current && selectedSessionIdRef.current === created.sessionId)
            setWorkingDirectory(directory);
        }} />}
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
          <span className="brand-mark" aria-hidden="true"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round"><path d="m2 8 10-5 10 5-10 5zM2 12l10 5 10-5M2 16l10 5 10-5"/></svg></span>
          <span className="brand-wordmark"><strong>Flowmate</strong><small>本地工作区</small></span>
          <button ref={navToggleRef} type="button" className="rail-toggle" aria-label={navOpen ? '收起导航' : '展开导航'}
            aria-expanded={navOpen} onClick={() => setNavOpen((open) => !open)}>{navOpen ? '×' : '☰'}</button>
        </div>
        <button className="sidebar-new-chat" type="button" aria-label="新建对话" title="新建对话" disabled={!state?.ready || sessionLoading || sessionMutating}
          onClick={() => setCreatingChat({})}>
          <NavigationIcon name="new-chat" /><span>新建对话</span>
        </button>
        <nav aria-label="工作区导航" inert={!position.connected}>
          <span className="rail-caption">工作</span>
          <button className={`nav-item ${page==='personal'?'active':''}`} aria-current={page==='personal'?'page':undefined}
            type="button" aria-label="Personal Agent" title="Personal Agent" onClick={()=>navigate('personal',false,position.revision)}>
            <span className="nav-glyph"><NavigationIcon name="personal"/></span><span>Personal Agent</span>
          </button>
          <div ref={setApprovalSlot} className="approval-slot"/>
          {([
            ['workspace', pageLabels['workspace']],
            ['workspace-detail', '原件工作台'],
            ['tasks', pageLabels['tasks']],
            ['research', pageLabels['research']],
            ['chats', '工作区'],
            ['activity', pageLabels['activity']],
          ] as const).map(([target, label]) => <button key={target} type="button"
            className={`nav-item ${page === target ? 'active' : ''}`} aria-label={label} title={label}
            aria-current={page === target ? 'page' : undefined} onClick={() => navigate(target, false, position.revision)}>
            <span className="nav-glyph"><NavigationIcon name={target} /></span><span>{label}</span>
          </button>)}
          <span className="rail-caption setup-caption">配置</span>
          {([
            ['models', pageLabels['models']],
            ['evaluation', pageLabels['evaluation']],
            ['prompts', pageLabels['prompts']],
            ['skills', pageLabels['skills']],
            ['extensions', pageLabels['extensions']],
            ['openviking', '长期记忆'],
          ] as const).map(([target, label]) => <button key={target} type="button"
            className={`nav-item ${page === target ? 'active' : ''}`} aria-label={label} title={label}
            aria-current={page === target ? 'page' : undefined} onClick={() => navigate(target, false, position.revision)}>
            <span className="nav-glyph"><NavigationIcon name={target} /></span><span>{label}</span>
          </button>)}
        </nav>
        <section className="sidebar-recents" aria-label="最近会话" hidden={!position.connected||!sessions.length}>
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
        </section>
        <div className="rail-bottom">
          <ApprovalEntry {...position} approvalSlot={approvalSlot} onOpen={openShortcut}
            approvalPanel={approvalPanel} openPanel={()=>void navigate('approvals',false,position.revision)}
            closePanel={()=>void navigate('conversation',false,position.revision)} />
          <button className={`nav-item ${page === 'settings' ? 'active' : ''}`} type="button" aria-label="设置" title="设置"
            aria-current={page === 'settings' ? 'page' : undefined} onClick={() => navigate('settings')}>
            <span className="nav-glyph"><NavigationIcon name="settings" /></span><span>设置</span>
          </button>
          <div className="sidebar-status"><span className={`status-dot ${state?.ready ? 'is-ready' : 'is-error'}`} />
            <span>{state?.ready ? '就绪' : '不可用'}</span></div>
        </div>
      </aside>

      <main ref={workspaceMain} className={`workspace${conversationOpen ? ' conversation-workspace' : ''}`} data-testid="main-content">
        {(conversationOpen || (restricted && page !== 'settings')) && <><header className="conversation-workspace-header"><NavigationIcon name="chats" />新建对话</header>
        <section className="conversation-home" aria-labelledby="conversation-home-title">
          {position.connected ? <>
          <ReviewHome documents={documents} folder={workingDirectory.split(/[\\/]/).at(-1) ?? ''}
            disabled={sessionLoading || sessionMutating}
            newChat={documentId => setCreatingChat({documentId})}
            draft={appendReviewPrompt}
            open={target => void navigate(target, false, position.revision)}
            openFile={id => void navigate('workspace', false, position.revision).then(moved => {
              if (moved && position.revision === workspaceHostEpoch.current) void selectWorkspaceDocument(id);
            })} />
          </> : <section className="desktop-overview" role="status">
            <span className="desktop-badge">访问受限</span>
            <h1 id="conversation-home-title">暂时无法打开工作区</h1>
            <p>工作台尚未连接。恢复后请重新选择操作。</p>
            <button disabled={changingConnection || !state} onClick={() => void changeConnection('refresh')}>重新检查</button>
          </section>}
          <footer className="desktop-tools">
            {restricted && selectedSessionId !== null && historyForkRequests.current.has(selectedSessionId) &&
              <button onClick={() => openSessionDetails(selectedSessionId)}>会话详情</button>}
            <button onClick={() => void openShortcut('General', position.mode, position.revision)}>工作台设置</button>
            <button onClick={() => void openShortcut('Performance', position.mode, position.revision)}>运行与后台</button>
            <button onClick={() => void openShortcut('Diagnostics', position.mode, position.revision)}>网络诊断</button>
          </footer>
        </section></>}
        {openVikingVisited && <div hidden={page !== 'openviking'}>
          <OpenVikingManagementPanel active={page === 'openviking'} sidebar={openVikingSidebar}
            memoryContext={{ ready:Boolean(state?.ready), hostEpoch:workspaceHostEpoch.current,
              sessionId:selectedSessionId ?? workspace?.sessionId ?? null,
              onWorkspace:()=>void navigate('chats'), onNewChat:()=>setCreatingChat({}) }}
            onOpenFollowup={() => setOpenVikingChatOpen(false)}
            onBack={openVikingFromMemory ? () => void returnToMemorySettings() : undefined} />
        </div>}
        {!conversationOpen && evaluationStatusControl}
        {!conversationOpen && sourceReview && page !== 'workspace-detail' && page !== 'tasks' && <section className="panel invoice-evidence" aria-label="来源依据">
          <div className="panel-head"><h2>来源依据</h2><button className="text-button" onClick={() => { sourceReviewGeneration.current++; setSourceReview(null); }}>关闭来源</button></div>
          <p>{documents.find(item => item.documentRef.id === sourceReview.source.documentId)?.displayName
             ?? historicalDocuments[sourceReview.source.documentId]?.displayName ?? '发票'} · 第 {sourceReview.source.page} 页</p>
          {!sourceReview.loading && !sourceReview.error && <p>引文： {sourceReview.source.quote ?? '未保存'}</p>}
          {sourceReview.loading && <p role="status">正在加载来源内容…</p>}
          {sourceReview.error && <p role="alert">{sourceReview.error}<button className="text-button" onClick={() => void reviewInvoiceSource(sourceReview.source)}>重新加载来源</button></p>}
          {sourceReview.text !== null && <pre>{sourceReview.text || '未提取到文本'}</pre>}
        </section>}
        {!conversationOpen && page !== 'settings' && (!state?.ready || state.backgroundService && state.backgroundService.state !== 'disabled') && <header className="topline">
          <div className="top-state" role="status"><span className={`status-dot ${state?.ready ? 'is-ready' : 'is-error'}`} />{state?.backgroundService && state.backgroundService.state !== 'disabled'
            ? state.backgroundService.state === 'ready' ? '后台服务已连接' : '后台服务需要检查' : '离线'}</div>
        </header>}

        {personalReview && (page === 'workspace' || workbenchOpen && workbenchLocation === 'local' && !workbenchEntry) && workspace?.documentRef?.id === personalReview.documentRef.id
          && workspace.documentRef.version === personalReview.documentRef.version && <section className="notice personal-review-return" aria-label="发票事项复核">
            <span>接受发票结果后，返回发票事项确认此票的处置。</span>
            <button type="button" disabled={formSubmitting || formPreparing || workspacePending > 0} onClick={() => {
              if (workbenchOpen) void openWorkbenchEntry({ kind: 'followup', target: personalReview });
              else { setPersonalMode('local'); void navigate('personal'); }
            }}>返回发票事项</button>
          </section>}

        <section hidden={page !== 'prompts'} className="page-content prompt-workbench">
          <div className="work-memory-context"><span>提示词</span><small>桌面端</small></div>
          <header className="page-heading prompt-heading"><div>
            <h1>{instructionPageOpen ? '业务指令' : '提示词优化'}</h1>
            <p>{instructionPageOpen ? '按任务选择指令。更换版本前，先核对适用范围和已保存的内容。' : '核对优化结果后，再决定是否加入对话草稿。'}</p>
          </div></header>
          <div className="prompt-tabs" role="tablist" aria-label="提示词视图">
            {([['instructions', '业务指令'], ['optimize', '提示词优化']] as const).map(([value, label]) =>
              <button type="button" key={value} id={'prompt-tab-' + value} role="tab" aria-selected={promptTab === value}
                aria-controls={'prompt-view-' + value} tabIndex={promptTab === value ? 0 : -1}
                onClick={() => { setPromptTab(value); setInstructionChatOpen(false); }}
                onKeyDown={event => {
                  if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
                  event.preventDefault();
                  const first = event.key === 'Home' || (event.key !== 'End' && value === 'optimize');
                  const next = first ? 'instructions' : 'optimize';
                  setPromptTab(next); setInstructionChatOpen(false); document.getElementById('prompt-tab-' + next)?.focus();
                }}>{label}</button>)}
          </div>
          <PromptOptimizer visible={page === 'prompts' && promptTab === 'optimize'} hostEpoch={workspaceHostEpoch.current}
            ready={Boolean(assistantModelReady && runtimeReady && !busy && !saving)} model={assistantModel}
            onOpenModels={() => void navigate('models')}
            onUse={text => { updateChatInput(chatInputRef.current ? `${chatInputRef.current}\n\n${text}` : text); chatComposerRef.current?.focus(); }} />
          <BusinessInstructions active={instructionPageOpen} sidebar={instructionSidebar} hostEpoch={workspaceHostEpoch.current}
            ready={Boolean(state?.ready)} revision={state?.settings.revision ?? 0}
            onSaved={async () => { const next = await window.flowmate.getState(); if (next.ok) receiveDesktopState(next.data); }} />
        </section>
        {page === 'approvals' && <div ref={setApprovalPanel} className="approval-workspace"/>}
        {page === 'conversation' || page === 'approvals' ? null : page === 'evaluation' ? <EvaluationPage desktop={state} control={evaluationView.control} revision={() => evaluationViewRef.current.revision}
          sidebar={evaluationSidebar} onStop={() => void stopEvaluation()}
          onControl={receiveEvaluationControl} onModelSettingsSaved={async () => {
            const next = await window.flowmate.getState();
            if (!next.ok) throw Error('Saved evaluation settings unavailable');
            receiveDesktopState(next.data);
          }} /> : page === 'prompts' ? null : page === 'workspace' && openingPersonalInvoice ? (
          <section className="page-content"><p role="status">正在打开事项中的发票…</p></section>
        ) : page === 'workspace' ? (
          <InvoicesPage key={workspaceHostEpoch.current}
            workspace={workspace} documents={documents} jobs={jobs} document={invoicePageDocument} historical={historicalInvoice !== null}
            historicalView={historicalInvoiceView === 'candidate' ? 'candidate' : 'original'} currentJob={invoicePageJob}
            candidates={candidateSummaries.filter(item => item.jobId === workspace?.jobId)} candidate={invoicePageCandidate}
            original={historicalInvoice && originalImage?.documentRef.id === historicalInvoice.documentRef.id
              && originalImage.documentRef.version === historicalInvoice.documentRef.version ? originalImage : workspaceOriginal}
            materialLoading={materialLoading} materialError={materialError} notice={notice} importing={invoiceImporting}
            importSummary={invoiceImportSummary}
            dependentReady={dependentReady} processing={invoicePageProcessing} stopping={cancelPending}
            exportDisabled={formSubmitting || humanOperationUnknown}
            removing={hidingDocumentId !== null} revoking={revokingAccess} formControls={invoiceFormControls}
            requestedField={invoiceFieldTarget} onImport={() => void importInvoices()} onOpen={id => void selectWorkspaceDocument(id)}
            onBack={() => void selectWorkspaceDocument(null)} onRefresh={() => void loadProductOverview()}
            onPrepare={() => void startTask()} onStop={() => void cancelAgentRun()} onRemove={id => void hideInvoice(id)}
            onRevoke={() => void revokeModelAccess()} onExport={format => void exportInvoiceResult(format)}
            onOpenCandidate={(jobId, candidateId) => void openCandidate(jobId, candidateId)}
            onSelectCandidate={(jobId, candidateId) => void selectCandidate(jobId, candidateId)}
            onSource={source => void reviewInvoiceSource(source)} taskGoal={taskGoal} onTaskGoalChange={setTaskGoal}
            onView={view => { if (historicalInvoice) setHistoricalInvoiceView(view); else void changeWorkspace({ kind: 'view', view }); }}
          />
        ) : workbenchPersonalOpen ? (
          state ? <PersonalAgentPage key={`workbench:${workspaceHostEpoch.current}:${workbenchLocation}:${workbenchEntry?.kind ?? 'browse'}`}
            ready={state.ready} hostEpoch={workspaceHostEpoch.current} models={state.settings.models} modelThinkingLevels={state.modelThinkingLevels}
            settingsLeaveGuard={settingsLeaveGuard} mode={workbenchLocation} onModeChange={location => void changeWorkbenchLocation(location)}
            workbench workbenchEntry={workbenchEntry ?? undefined} onReturnToWorkbench={workbenchLocation === 'local' ? returnToWorkbench : undefined}
            sidebar={invoiceSidebar} onOpenDocuments={() => void navigate('workspace')} onModels={() => void navigate('models')}
            onOpenInvoice={target => openPersonalInvoice(target, 'workspace-detail')} />
            : <p role="status" className="page-content">正在恢复工作区…</p>
        ) : page === 'workspace-detail' ? (
          <><PersonalWorkspaceBar workbench location={<PersonalWorkspaceModes mode={workbenchLocation} workbench onModeChange={location => void changeWorkbenchLocation(location)} />} />
          <WorkspacePage workspace={workspace} state={workspaceState}
            document={workspaceDocument}
            job={jobs.find(item => item.jobId === workspace?.jobId) ?? (workspace?.jobId ? historicalJobs[workspace.jobId] ?? null : null)}
            candidate={workspaceCandidate ?? candidateDetail} candidateLoading={workspaceCandidateLoading} candidateError={workspaceCandidateError}
            parsedPage={workspaceParsed} original={workspaceOriginal} materialLoading={materialLoading} materialError={materialError}
            pages={workspaceIndex?.pages.map(page => page.page) ?? []}
            originalPageSelectable={!!workspaceIndex?.pages.some(page => page.page === 1)} view={localWorkspaceView ?? workspace?.activeView ?? 'original'}
            dependentReady={dependentReady} formControls={invoiceFormControls}
            onRefresh={() => void restoreWorkspace()}
            onView={view => { closeWorkspaceEvidence(); setLocalWorkspaceView(null); void changeWorkspace({ kind: 'view', view }); }}
            onPage={number => void readParsedPage(number)}
            onMoreBlocks={() => parsedPage && void readParsedPage(parsedPage.page, true)}
            onSelection={selection => void changeWorkspace({ kind: 'selection', selection })}
            evidence={sourceReview} onViewSource={source => void viewWorkspaceSource(source)}
            onCloseEvidence={() => closeWorkspaceEvidence(true)}
            onChooseDocument={reference => selectWorkspaceDocument(reference.id, reference)}
            onOpenInvoices={() => void navigate('workspace')}
            onCreateWork={createWorkbenchInvoice} onSettings={() => void openWorkbenchEntry({ kind: 'settings' })}
            onFollowup={() => setWorkbenchSide('followup')}
            onSelectCandidate={(jobId, candidateId) => void selectCandidate(jobId, candidateId)} />
          {workbenchReview && state && <PersonalAgentPage key={`followup:${workspaceHostEpoch.current}:${workbenchReview.workId}:${workbenchReview.itemId}`}
            ready={state.ready} hostEpoch={workspaceHostEpoch.current} models={state.settings.models} modelThinkingLevels={state.modelThinkingLevels}
            settingsLeaveGuard={settingsLeaveGuard} mode="local" onModeChange={location => void changeWorkbenchLocation(location)} workbench
            workbenchEntry={{ kind: 'followup', target: workbenchReview }}
            sidebar={invoiceSidebar} onOpenDocuments={() => void navigate('workspace')} onModels={() => void navigate('models')}
            onOpenInvoice={target => openPersonalInvoice(target, 'workspace-detail')}
            onOpenWorkbenchFollowup={section => void openWorkbenchEntry({ kind: 'followup', target: workbenchReview, section })} />}
          </>
        ) : page === 'tasks' ? (
          <ProcessingHistory key={workspaceHostEpoch.current} ready={Boolean(state?.ready)} documents={documents}
            linkedJobId={linkedHistoryJobId} sidebar={invoiceSidebar} workspaceJobId={workspace?.jobId ?? null}
            busy={workspacePending > 0 || formSubmitting || formPreparing}
            onFollowup={() => setInvoiceChatOpen(false)} onOpenInvoices={() => void navigate('workspace')}
            onOpenWorkspace={openHistoricalJob} onRemove={job => hideProcessing(job.jobId)}
            onSetResult={(job, candidate) => selectCandidate(job.jobId, candidate.candidateId, job.currentCandidateId)}
            onOpenRequest={(candidate, current) => void openCandidateContextBasis(candidate, current)} />
        ) : page === 'chats' ? (
          <SessionDirectory key={workspaceHostEpoch.current} sessions={sessions} selectedSessionId={selectedSessionId} activeSessionId={activeAgentSessionId}
            sidebar={sessionDirectorySidebar} linkedSession={linkedActivitySession}
            managementBlocked={!state?.ready || !runtimeState || runtimeState.blocked} hasMore={sessionCursor !== null}
            workingDirectory={workingDirectory} onChooseDirectory={() => void chooseWorkingDirectory()}
            onClearDirectory={() => setWorkingDirectory('')}
            onMemory={() => void navigate('openviking', false, position.revision)}
            ready={Boolean(state?.ready)} busy={sessionLoading || sessionMutating}
            onCreate={title => { void navigate('conversation').then(moved => { if (moved) void createNewSession(false, true, title); }); }} onContinue={id => void openChat(id)}
            onOpenResearch={id => { void navigate('research').then(moved => { if (moved) showResearch(id); }); }}
            onRename={renameSession} onDelete={deleteSession} onSetStatus={setSessionStatus}
            onLoad={append => loadSessionList(append, true)}
            renderDetails={({ sessionId, sourceSessionId, runId: initialRunId, token, messageLabels, onBranch, onFork, onReturnFromSource }) => <SessionDetails
              key={`directory:${sessionId}:${token}`} inline sessionId={sourceSessionId} basis={null} messageLabels={messageLabels}
              onReturnFromSource={sourceSessionId === sessionId ? undefined : onReturnFromSource}
              modelId={selectedModelId} models={[]} onModelChange={selectModel}
              initialForkRequest={historyForkRequests.current.get(sessionId) ?? null}
              onForkRequest={request => { if (request) historyForkRequests.current.set(sessionId, request); else historyForkRequests.current.delete(sessionId); }}
              captureHistorySelection={captureHistorySelection} historySelectionToken={sessionLoadSequence.current}
              initialRunId={initialRunId ?? undefined}
              onHistoryBranch={id => { historyBranchSaved(id); onBranch(); }} onHistoryFork={async (result, current) => {
                if (!await onFork(result, current)) return false;
                sessionListGeneration.current++;
                setSessions(items => [result.session, ...items.filter(item => item.sessionId !== result.session.sessionId)]
                  .sort((left, right) => right.updatedAt.localeCompare(left.updatedAt) || right.sessionId - left.sessionId));
                return true;
              }}
              onOpenOwner={(id, originRunId, context, snapshotId) => openSessionDetails(id,
                context && originRunId !== null ? { sessionId: id, runId: originRunId, context } : null, originRunId, snapshotId)}
              navigationToken={token} hostEpoch={workspaceHostEpoch.current} hostReady={Boolean(state?.ready)} refreshToken={contextRefresh}
              sourceError={null} onClose={closeSessionDetails} onRunChange={() => {}}
              onOpenCandidateBasis={candidate => void openCandidateContextBasis(candidate)} />} />
        ) : page === 'personal' && state ? (
          <PersonalAgentPage key={`personal:${workspaceHostEpoch.current}`} ready={state.ready} hostEpoch={workspaceHostEpoch.current}
            models={state.settings.models} modelThinkingLevels={state.modelThinkingLevels} settingsLeaveGuard={settingsLeaveGuard} mode={personalMode} onModeChange={setPersonalMode} onModels={() => void navigate('models')}
            onWorkspacePage={target => void navigate(target,false,position.revision)}
            sidebar={invoiceSidebar} onOpenDocuments={() => void navigate('workspace')} onOpenInvoice={openPersonalInvoice} />
        ) : page === 'research' && state ? (
          <ResearchPage key={`research:${workspaceHostEpoch.current}`} ready={state.ready} documents={documents} restoreError={researchRestoreError}
            resumeBlocked={researchResumeBlockedId !== null && researchResumeBlockedId === researchViewId}
            canRun={researchCanRun} selectedId={researchViewId} refreshToken={`${contextRefresh}:${busy}:${runId}`}
            sidebar={researchSidebar} followupReset={researchFollowupReset} onFollowup={() => setResearchChatOpen(false)}
            onSelect={showResearch}
            onCreated={(task, draft) => {
              chatDrafts.current.set(draftKey(task.sessionId), draft);
              showResearch(task.researchId);
              void loadSessionList();
            }}
            onUpdated={task => {
              if (pageRef.current !== 'research' || researchViewIdRef.current !== task.researchId) return;
              setViewedResearch(task);
              setResearchTask(current => current?.researchId === task.researchId ? task : current);
            }}
            onFocusAssistant={task => openResearchConversation(task, true)}
            onGenerate={task => {
              const draft = chatDrafts.current.get(draftKey(task.sessionId)) ?? '';
              if (draft.trim() && researchCanRun) runResearch(task, draft, { researchId: task.researchId, phase: 'planning', plan: null });
              else openResearchConversation(task, true);
            }}
            running={busy && viewedResearch?.researchId === researchViewId && viewedResearch?.sessionId === activeAgentSessionId}
            stopping={cancelPending} onStop={() => void cancelAgentRun()} onRun={runResearch} />
        ) : page === 'activity' ? (
          <ActivityPage key={`activity:${workspaceHostEpoch.current}`} hostEpoch={workspaceHostEpoch.current} ready={Boolean(state?.ready)}
            sessions={sessions} selectedSessionId={selectedSessionId} jobs={jobs} documents={documents}
            sidebar={activitySidebar} target={activityTarget}
            onShowActivity={() => setActivityChatOpen(false)} hasOlderSessions={sessionCursor !== null} onLoadOlderSessions={() => loadSessionList(true, true)}
            onOpenSession={id => void previewActivitySession(id)}
            onOpenContextBasis={input => openSessionDetails(input.sessionId, input.context
              ? { sessionId: input.sessionId, runId: input.runId, context: input.context } : null, input.runId)}
            runtime={runtimeState} view={activityView} snapshot={activitySnapshot} tools={activityTools}
            snapshotError={activitySnapshotError} toolsError={activityToolsError} toolsVerified={activityToolsVerified}
            nextToolId={activityToolCursor} toolsLoading={activityToolsLoading} onLoadMoreTools={() => void loadEarlierActivityTools()}
            onClearObservation={clearActivityObservation}
            onObserve={observeActivity} onRefresh={refreshObservedActivity} onSegment={after => chooseActivitySegment(after)}
            onRetryPrefix={() => chooseActivitySegment(null)}
            onOpenInvoice={id => { void navigate('workspace').then(moved => { if (moved) void selectWorkspaceDocument(id); }); }}
            onOpenProcessing={id => { void navigate('tasks').then(moved => { if (moved) setLinkedHistoryJobId(id); }); }} />
        ) : page === 'extensions' && state ? (
          <ExtensionsPage key={`extensions:${workspaceHostEpoch.current}`} hostEpoch={workspaceHostEpoch.current} ready={state.ready}
            settings={state.settings} selectedSessionId={selectedSessionId ?? workspace?.sessionId ?? null} refreshToken={contextRefresh}
            selectedSessionTitle={selectedSession?.title} sidebar={extensionSidebar} onSelect={() => setExtensionChatOpen(false)} leaveGuard={extensionLeaveGuard}
            onSaved={async () => { const next = await window.flowmate.getState(); if (next.ok) receiveDesktopState(next.data); }} />
        ) : page === 'skills' ? (
          <SkillsPage key={`skills:${workspaceHostEpoch.current}`} hostEpoch={workspaceHostEpoch.current}
            ready={Boolean(state?.ready)} revision={state?.settings.revision ?? 0} sidebar={skillsSidebar}
            onSelect={() => setSkillsChatOpen(false)} onExtensions={() => void navigate('extensions')}
            onSaved={async () => { const next = await window.flowmate.getState(); if (next.ok) receiveDesktopState(next.data); }} />
        ) : page === 'openviking' && !keepMemorySettings ? null : (
          <SettingsWorkbench heading={keepMemorySettings ? '设置' : page === 'models' ? '模型管理' : pageLabels[page]}
            sectionLabel={page === 'models' ? '模型' : undefined} hidden={keepMemorySettings}
            onBack={() => void navigate(settingsOrigin.current, false, position.revision)}
            tab={page === 'settings' || keepMemorySettings ? settingsTab : null} onSelect={selectSettingsCategory}
            status={<>{notice && <div className={`notice ${notice.tone}`} role="status">{notice.message}</div>}
              {!state?.ready && <p className="notice bad" role="alert">工作台连接尚未就绪。部分设置暂不可用。</p>}</>}>
            {page === 'settings' && settingsTab === 'General' && <>
              <SettingsSection title="外观">
                <form className="settings-appearance" onSubmit={event => { event.preventDefault(); void saveProfile(); }}>
                  <SettingRow title="显示名称">
                    <input aria-label="显示名称" value={profileDraft.displayName} maxLength={80}
                      onChange={event => setProfileDraft({ ...profileDraft, displayName: event.target.value })} />
                  </SettingRow>
                  <SettingRow title="主题">
                    <select aria-label="主题" value={profileDraft.theme}
                      onChange={event => setProfileDraft({ ...profileDraft, theme: event.target.value as ProfileDraft['theme'] })}>
                      <option value="system">跟随系统</option><option value="light">浅色</option><option value="dark">深色</option>
                    </select>
                  </SettingRow>
                  <div className="settings-footer"><button type="submit" className="secondary-button" disabled={saving || !state?.ready}>保存外观</button></div>
                </form>
              </SettingsSection>
              <SettingsSection title="研究偏好" description="保存后适用于新发起的研究。">
                <label className="field">
                  <span>研究偏好</span><textarea value={researchPreferencesDraft} maxLength={8192} rows={4}
                    placeholder="对证据、比较和报告的要求…" onChange={event => setResearchPreferencesDraft(event.target.value)} />
                </label>
                <div className="settings-footer"><button type="button" className="secondary-button" disabled={saving || !state?.ready}
                  onClick={() => void saveResearchPreferences()}>保存研究偏好</button></div>
              </SettingsSection>
              <SettingsSection title="关于">
                <SettingRow title="Flowmate" description="应用版本"><span>{state?.appVersion ?? '暂无版本信息'}</span></SettingRow>
              </SettingsSection>
            </>}
            {modelPageOpen && <ModelManager key={page === 'models' ? modelEntry : 'settings-models'} initialView={page === 'models' ? modelEntry : 'list'} models={savedModels} catalog={catalog} credentials={state?.modelCredentials ?? {}}
              usableModels={assistantModels} defaultId={state?.settings.defaultModelId ?? null} draft={draft}
              saved={isDraftSaved} ready={Boolean(state?.ready)} saving={saving} apiKey={apiKey} keyReusable={keyReusable}
              catalogLoading={catalogLoading} catalogError={catalogError} canTest={canTest} stoppingCheck={cancelPending || activeRequestId === null}
              connection={modelChecks[draft.id] ?? 'unchecked'}
              onAdd={startNewModel} onViewModel={setViewedModelId} onSelect={selectModel} onDraft={setDraft} onKey={setApiKey}
              onRefreshCatalog={() => void refreshCatalog()} onSave={saveConfiguration} onSetDefault={id => void setDefaultModel(id)}
              onRemove={removeModel} onRemoveKey={logoutModel} onCheck={() => void testConnection()} onStopCheck={() => void cancelRequest()}
              evaluation={page === 'models' && state ? role => <EvaluationModels selectedRole={role} revision={state.settings.revision} settings={state.settings.evaluation}
                credentials={state.evaluationCredentials} ready={state.ready} onSaved={async () => {
                  const next = await window.flowmate.getState(); if (!next.ok) throw Error('Saved settings unavailable'); receiveDesktopState(next.data);
                }} /> : undefined} />}
            {page === 'settings' && settingsTab === 'LLM' && <div className="settings-model-shortcuts">
              <SettingsSection title="相关设置">
                <SettingRow title="业务指令" description="管理用于任务的业务要求。">
                  <button type="button" className="secondary-button" onClick={() => void navigate('prompts').then(opened => {
                    if (!opened) return;
                    setPromptTab('instructions'); setInstructionChatOpen(false);
                    requestAnimationFrame(() => document.getElementById('prompt-tab-instructions')?.focus());
                  })}>管理业务指令</button>
                </SettingRow>
                <SettingRow title="评测模型" description="分别设置执行模型和评分模型。">
                  <button type="button" className="secondary-button" onClick={() => void openEvaluationModelSettings()}>打开评测模型</button>
                </SettingRow>
              </SettingsSection>
            </div>}
            {page === 'settings' && settingsTab === 'Connections' && <SettingsSection title="连接状态">
              <SettingRow title="模型连接" description="配置普通对话和业务任务使用的模型。">
                <span className="settings-status">{modelConnectionStatus}</span>
                <button type="button" className="secondary-button" onClick={() => selectSettingsCategory('LLM', true)}>管理模型</button>
              </SettingRow>
              <ResearchWebConnection ready={Boolean(state?.ready)} onOpen={() => void navigate('research')} />
              <SettingRow title="长期记忆" description="查看本机或云端工作区的连接与策略。">
                <button type="button" className="secondary-button" onClick={() => selectSettingsCategory('Memory', true)}>查看长期记忆</button>
              </SettingRow>
              <SettingRow title="扩展" description={state ? `已启用 ${state.settings.extensions?.enabledExtensions.length ?? 0} 项` : '暂无法确认启用状态'}>
                <button type="button" className="secondary-button" onClick={() => void navigate('extensions')}>管理扩展</button>
              </SettingRow>
            </SettingsSection>}
            {(page === 'settings' || keepMemorySettings) && settingsTab === 'Memory' && <MemorySettingsPanel hostEpoch={workspaceHostEpoch.current}
              ready={Boolean(state?.ready)} sessionId={selectedSessionId ?? workspace?.sessionId ?? null}
              onOpenManagement={() => void openMemoryManagement()} />}
            {page === 'settings' && settingsTab === 'Skills' && <SettingsSection title="技能管理">
              <SettingRow title="技能目录" description={state ? `已启用 ${state.settings.resources?.enabledSkills.length ?? 0} 项` : '暂无法确认启用状态'}>
                <button type="button" className="secondary-button" onClick={() => void navigate('skills').then(opened => {
                  if (opened) requestAnimationFrame(() => document.getElementById('skills-page-heading')?.focus());
                })}>管理技能</button>
              </SettingRow>
              <SettingRow title="扩展依赖" description="查看为技能提供能力的扩展。">
                <button type="button" className="secondary-button" onClick={() => void navigate('extensions')}>管理扩展</button>
              </SettingRow>
            </SettingsSection>}
            {page === 'settings' && settingsTab === 'Performance' && <>
              <SettingsSection title="运行状态">{runtimeStatus}</SettingsSection>
              {state?.backgroundService && <SettingsSection title="后台服务" description="启用时会保存离线备份，将已配置的凭据迁至服务账户，并移交后台任务。">
              <div className="settings-connect-state">
              <p role="status">{displayStatus(state.backgroundService.state)}</p>{state.backgroundService.error && <p role="alert">{errorMessage({ error: state.backgroundService.error })}</p>}
              <div className="settings-actions">
                {state.backgroundService.state === 'disabled' && <button className="secondary-button" type="button" disabled={activationBusy !== null} onClick={() => void serviceActivationAction('prepare')}>准备服务</button>}
                {state.backgroundService.installationId && (state.backgroundService.state === 'disabled' || state.backgroundService.activationOperationId && state.backgroundService.state !== 'ready')
                  && <button className="secondary-button" type="button" disabled={activationBusy !== null || state.backgroundService.state === 'stopping'} onClick={() => void serviceActivationAction('enable')}>
                    {state.backgroundService.activationOperationId ? '继续原启用操作' : '启用后台服务'}</button>}
                {(state.backgroundService.activationOperationId || activationRequest.current) && <button className="secondary-button" type="button" disabled={activationBusy !== null} onClick={() => void serviceActivationAction('query')}>检查启用状态</button>}
                <button className="secondary-button" type="button" disabled={changingConnection || activationBusy !== null}
                  onClick={() => void changeConnection('refresh')}>刷新服务状态</button>
                {state.backgroundService.installationId && state.backgroundService.state !== 'disabled' && state.backgroundService.state !== 'blocked' && <button className="secondary-button" type="button"
                  disabled={changingConnection || activationBusy !== null || state.backgroundService.state === 'starting'}
                  onClick={() => void changeConnection('toggle')}>{state.backgroundService.state === 'stopping' ? '检查前台是否已停止' : state.backgroundService.state === 'ready' ? '断开桌面连接' : '连接服务'}</button>}</div>
              {activationBusy && <p role="status">{activationBusy === 'prepare' ? '正在准备后台服务配置…' : activationBusy === 'query' ? '正在检查原启用操作…' : '正在继续交接后台任务…'}</p>}
              {activationView && <div data-testid="service-activation-facts"><p>{activationView.enabled ? '后台服务已启用' : '后台服务尚未启用'}</p>
                {activationView.error && <p role="alert">{errorMessage({ error: activationView.error })}</p>}</div>}
              {state.backgroundService.error?.code === 'service_elevation_required' && <p>请在管理员终端安装并启动已准备的 Flowmate 服务，再继续此操作。</p>}
            </div></SettingsSection>}
              <SettingsSection title="运行限制" description="留空时沿用任务默认值，保存后用于新请求。">
                <RuntimeLimitFields value={runtimeDefaultsDraft} onChange={setRuntimeDefaultsDraft} prefix="默认" disabled={saving} />
                <div className="settings-footer"><button type="button" className="secondary-button" disabled={saving || !state?.ready}
                  onClick={() => void saveRuntimeLimits()}>保存运行限制</button></div>
              </SettingsSection>
            </>}
            {page === 'settings' && settingsTab === 'Diagnostics' && <SettingsSection title="诊断工具">
              <SettingRow title="桌面连接" description={!state?.ready ? '当前连接不可用，可以重新检查。' : '工作台已连接。'}>
                <button type="button" className="secondary-button" disabled={diagnosticsBusy !== null || state?.ready === true}
                  onClick={() => void diagnosticsAction('recheck')}>重新检查连接</button>
              </SettingRow>
              <SettingRow title="诊断报告" description="收集工作台状态，导出时选择保存位置。">
                <button type="button" className="secondary-button" disabled={diagnosticsBusy !== null} onClick={() => void diagnosticsAction('refresh')}>收集诊断</button>
                <button type="button" className="secondary-button" disabled={diagnosticsBusy !== null} onClick={() => void diagnosticsAction('export')}>导出诊断文件</button>
              </SettingRow>
              <div className="settings-connect-state">
                {diagnosticsBusy && <p role="status">{diagnosticsBusy === 'recheck' ? '正在检查连接…' : diagnosticsBusy === 'export' ? '正在准备导出…' : '正在收集诊断…'}</p>}
                {diagnosticsError && <p role="alert">{diagnosticsError}</p>}
                {diagnostics && <p data-testid="installation-diagnostics" role="status">诊断已收集，可以导出。</p>}
              </div>
            </SettingsSection>}
          </SettingsWorkbench>
        )}
      </main>
      <div hidden={restricted} className={invoicePageOpen || modelPageOpen || instructionPageOpen || page === 'skills' || page === 'extensions' || page === 'chats' || page === 'research' || page === 'activity' || page === 'evaluation' || page === 'openviking' ? 'invoice-work-sidebar' : 'invoice-work-sidebar-inactive'}>
      {workbenchOpen ? <div className="invoice-work-sidebar-switch" role="group" aria-label="工作区右栏">
        <button type="button" aria-pressed={workbenchChat} onClick={() => setWorkbenchSide('chat')}>Agent Copilot</button>
        <button type="button" aria-pressed={!workbenchChat} data-workbench-entry="followup" onClick={() => setWorkbenchSide('followup')}>事项跟进</button>
      </div> : invoicePageOpen && <div className="invoice-work-sidebar-switch" role="group" aria-label="右栏视图">
        <button type="button" aria-pressed={!invoiceChatOpen} onClick={() => setInvoiceChatOpen(false)}>{page === 'tasks' ? '本次处理' : page === 'personal' ? '事项跟进' : '发票跟进'}</button>
        <button type="button" aria-pressed={invoiceChatOpen} onClick={() => setInvoiceChatOpen(true)}>普通对话</button>
      </div>}
      {invoicePageOpen && <div ref={page === 'personal' || page === 'tasks' || workbenchOpen ? setInvoiceSidebar : undefined} className="invoice-work-sidebar-body" hidden={invoiceSidebarChat}>
        {workbenchOpen && !workbenchPersonalOpen && !workbenchReview && <aside className="invoice-work-followup" aria-label="事项跟进">
          <div className="invoice-sidebar-empty">
            <h3>当前发票未关联事项</h3>
            <p>选择已有事项，或用当前发票新建事项。</p>
            <button type="button" disabled={!state?.ready} onClick={() => void openWorkbenchEntry({ kind: 'followup' })}>打开已有事项</button>
            <button type="button" disabled={!state?.ready} onClick={createWorkbenchInvoice}>新建发票事项</button>
          </div>
        </aside>}
        {page === 'workspace' && <InvoiceFollowup document={invoicePageDocument} candidate={invoicePageCandidate}
          currentJob={invoicePageJob}
          processing={invoicePageProcessing} stopping={cancelPending} onStop={() => void cancelAgentRun()}
          onField={name => setInvoiceFieldTarget({ name })} />}
      </div>}
      {page === 'chats' && <div ref={setSessionDirectorySidebar} className="invoice-work-sidebar-body" />}
      {modelPageOpen && <>
        <div className="invoice-work-sidebar-switch" role="group" aria-label="模型右栏视图">
          <button type="button" aria-pressed={!modelChatOpen} onClick={() => setModelChatOpen(false)}>使用状态</button>
          <button type="button" aria-pressed={modelChatOpen} onClick={() => setModelChatOpen(true)}>普通对话</button>
        </div>
        <div className="invoice-work-sidebar-body" hidden={modelChatOpen}>
          <ModelUsage model={viewedModel} defaultModel={savedModels.find(model => model.id === state?.settings.defaultModelId) ?? null}
            assistantModel={assistantModel} sessionTitle={selectedSession ? chatTitle(selectedSession.title) : null}
            thinking={effectiveThinking === undefined ? '未选定' : thinkingLabels[effectiveThinking]}
            available={assistantModels.some(model => model.id === viewedModel?.id)}
            canUse={Boolean(viewedModel) && isDraftSaved && !apiKey.trim() && !busy && !saving && assistantModels.some(model => model.id === viewedModel?.id)}
            check={modelChecks[draft.id] ?? 'unchecked'} onUse={() => selectAssistantModel(draft.id)} />
        </div>
      </>}
      {page === 'activity' && <>
        <div className="invoice-work-sidebar-switch" role="group" aria-label="活动右栏视图">
          <button type="button" aria-pressed={!activityChatOpen} onClick={() => setActivityChatOpen(false)}>本次活动</button>
          <button type="button" aria-pressed={activityChatOpen} onClick={() => setActivityChatOpen(true)}>普通对话</button>
        </div>
        <div ref={setActivitySidebar} className="invoice-work-sidebar-body" hidden={activityChatOpen} />
      </>}
      {page === 'evaluation' && <>
        <div className="invoice-work-sidebar-switch" role="group" aria-label="评测右栏视图">
          <button type="button" aria-pressed={!evaluationChatOpen} onClick={() => setEvaluationChatOpen(false)}>评测跟进</button>
          <button type="button" aria-pressed={evaluationChatOpen} onClick={() => setEvaluationChatOpen(true)}>Agent Copilot</button>
        </div>
        <div ref={setEvaluationSidebar} className="invoice-work-sidebar-body" hidden={evaluationChatOpen} />
      </>}
      {instructionPageOpen && <>
        <div className="invoice-work-sidebar-switch" role="group" aria-label="业务指令右栏视图">
          <button type="button" aria-pressed={!instructionChatOpen} onClick={() => setInstructionChatOpen(false)}>指令使用</button>
          <button type="button" aria-pressed={instructionChatOpen} onClick={() => setInstructionChatOpen(true)}>普通对话</button>
        </div>
        <div ref={setInstructionSidebar} className="invoice-work-sidebar-body" hidden={instructionChatOpen} />
      </>}
      {page === 'skills' && <>
        <div className="invoice-work-sidebar-switch" role="group" aria-label="技能右栏视图">
          <button type="button" aria-pressed={!skillsChatOpen} onClick={() => setSkillsChatOpen(false)}>技能使用</button>
          <button type="button" aria-pressed={skillsChatOpen} onClick={() => setSkillsChatOpen(true)}>普通对话</button>
        </div>
        <div ref={setSkillsSidebar} className="invoice-work-sidebar-body" hidden={skillsChatOpen} />
      </>}
      {page === 'extensions' && <>
        <div className="invoice-work-sidebar-switch" role="group" aria-label="扩展右栏视图">
          <button type="button" aria-pressed={!extensionChatOpen} onClick={() => setExtensionChatOpen(false)}>会话扩展状态</button>
          <button type="button" aria-pressed={extensionChatOpen} onClick={() => setExtensionChatOpen(true)}>普通对话</button>
        </div>
        <div ref={setExtensionSidebar} className="invoice-work-sidebar-body" hidden={extensionChatOpen} />
      </>}
      {page === 'openviking' && <>
        <div className="invoice-work-sidebar-switch" role="group" aria-label="OpenViking 右栏视图">
          <button type="button" aria-pressed={!openVikingChatOpen} onClick={() => setOpenVikingChatOpen(false)}>管理跟进</button>
          <button type="button" aria-pressed={openVikingChatOpen} onClick={() => setOpenVikingChatOpen(true)}>普通对话</button>
        </div>
        <div ref={setOpenVikingSidebar} className="invoice-work-sidebar-body" hidden={openVikingChatOpen} />
      </>}
      {page === 'research' && <>
        <div className="invoice-work-sidebar-switch" role="group" aria-label="研究右栏视图">
          <button type="button" aria-pressed={!researchChatOpen} onClick={() => {
            setResearchChatOpen(false); setResearchFollowupReset(value => value + 1);
          }}>研究跟进</button>
          <button type="button" aria-pressed={researchChatOpen} disabled={!viewedResearch || viewedResearch.researchId !== researchViewId}
            onClick={() => { if (viewedResearch) openResearchConversation(viewedResearch, true); }}>研究会话</button>
        </div>
        <div ref={setResearchSidebar} className="invoice-work-sidebar-body" hidden={researchChatOpen} />
      </>}
      <AgentChatPanel
        key={`chat:${workspaceHostEpoch.current}`}
        hidden={page === 'chats' || page === 'skills' && !skillsChatOpen || page === 'extensions' && !extensionChatOpen || instructionPageOpen && !instructionChatOpen || invoicePageOpen && !invoiceSidebarChat || modelPageOpen && !modelChatOpen || page === 'research' && !researchChatOpen || page === 'activity' && !activityChatOpen || page === 'evaluation' && !evaluationChatOpen || page === 'openviking' && !openVikingChatOpen}
        showHiddenModelControls={!instructionPageOpen && page !== 'skills' && page !== 'extensions' && page !== 'openviking' && page !== 'personal' && page !== 'evaluation' && !workbenchOpen}
        conversation={conversationOpen}
        home={conversationOpen && position.connected ? {
          folder: workingDirectory.split(/[\\/]/).at(-1) || '本地工作区',
          create: () => setCreatingChat({}), disabled: sessionLoading || sessionMutating,
          directory: () => void navigate('chats',false,position.revision),
          draft:appendReviewPrompt,
        } : undefined}
        evaluationStatusControl={conversationOpen ? evaluationStatusControl : null}
        notice={conversationOpen || page === 'research' || page === 'workspace-detail' || page === 'personal' ? notice : null}
        runtimeStatus={conversationOpen && (!state?.ready || runtimeReadFailed || runtimeState?.blocked) ? runtimeStatus : null}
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
        onInspectRun={runId => { if (selectedSessionIdRef.current !== null) openSessionDetails(selectedSessionIdRef.current, null, runId); }}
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
        modelCatalog={catalog}
        thinkingLevels={thinkingLevels}
        thinkingLevel={effectiveThinking}
        onModelChange={selectAssistantModel}
        onThinkingChange={selectAssistantThinking}
        modelNotice={sessionModelIssue ?? assistantModelNotice}
        modelControlsDisabled={busy || sessionLoading || inputSubmitting || assistantPreparing || cancelPending || unknownInput !== null}
        onOpenModels={() => void navigate('models')}
        onClearWorkspaceMaterial={page === 'workspace-detail' && workspace?.selection && dependentReady
          ? () => { void changeWorkspace({ kind: 'selection', selection: null }); } : undefined}
        workbenchChatName={workbenchOpen ? selectedSession?.title ?? sessions.find(item => item.sessionId === workspace?.sessionId)?.title ?? null : undefined}
        contextName={workbenchOpen ? selectedMaterialLabel : researchSelected ? `研究：${researchTask.title}` : workspace?.documentRef ? [workspaceDocument?.displayName ?? '已选发票',
          workspace.jobId ? '已选处理任务' : null, workspace.candidateRef ? `结果 ${workspace.candidateRef.sequence}` : null,
          selectionLabel(workspace.selection)].filter(Boolean).join(' · ') : null}
        goalMode={researchSelected || workbenchOpen && workbenchLocation === 'cloud' ? 'answer' : goalMode}
        canGenerate={!researchSelected && !(workbenchOpen && workbenchLocation === 'cloud') && Boolean(workspace?.documentRef && workspace.jobId)}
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
      </div>
      {contextSourceError && !sessionDetails && <p className="notice bad context-source-error" role="alert">{contextSourceError}</p>}
      {sessionDetails && <SessionDetails key={sessionDetails.token} sessionId={sessionDetails.sessionId} basis={sessionDetails.basis}
        modelId={resolveSessionModel(sessionDetails.sessionId).selected?.id ?? null} models={assistantModels}
        onModelChange={id => selectAssistantModel(id, sessionDetails.sessionId)}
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
  home,
  conversation, hidden, showHiddenModelControls = true, notice, runtimeStatus, evaluationStatusControl,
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
  onInspectRun,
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
  assistantModels, modelCatalog, thinkingLevels, thinkingLevel, onModelChange, onThinkingChange, modelControlsDisabled, modelNotice, onOpenModels,
  contextName, workbenchChatName, onClearWorkspaceMaterial,
  researchContext,
  goalMode,
  canGenerate,
  onGoalModeChange,
  sessionHint,
}: {
  conversation: boolean;
  hidden?: boolean;
  showHiddenModelControls?: boolean;
  home?: { folder:string; create():void; disabled:boolean; directory():void; draft(text:string):void };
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
  onInspectRun(runId: number): void;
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
  modelCatalog: readonly ModelCatalogProvider[];
  thinkingLevels: readonly AssistantThinkingLevel[];
  thinkingLevel: AssistantThinkingLevel | undefined;
  onModelChange(id: string): void;
  onThinkingChange(level: AssistantThinkingLevel | undefined): void;
  modelControlsDisabled: boolean;
  modelNotice: string | null;
  onOpenModels(): void;
  contextName: string | null;
  workbenchChatName?: string | null;
  onClearWorkspaceMaterial?(): void;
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
  const title = selectedSession ? chatTitle(selectedSession.title) : '新建对话';
  const displayedMessages = messages.filter(message => message.role !== 'toolResult' && message.blocks.some(block => block.type === 'text'));
  const lastReplies = new Map(displayedMessages.flatMap(message => message.role === 'assistant' && message.runId !== null ? [[message.runId, message] as const] : []));
  const inInvoiceWorkbench = workbenchChatName !== undefined;
  const emptyHint = inInvoiceWorkbench ? '可在中栏选用发票资料，或继续普通对话。'
    : contextName ? '可以询问当前选中的资料，或继续对话。'
    : conversation ? '输入问题，或说说你想完成什么。' : '输入消息以使用助手。';
  const modelGroups = new Map<string, ModelProfile[]>();
  for (const model of assistantModels) {
    const provider = modelProviderName(model, modelCatalog);
    const group = modelGroups.get(provider) ?? [];
    group.push(model); modelGroups.set(provider, group);
  }
  const activeModel = assistantModels.find(model => model.id === selectedModelId);
  const canAdjustThinking = thinkingLevels.some(level => level !== 'off');
  const assistantHeader = <header className="chat-panel-head chat-assistant-toolbar" role="group" aria-label="助手工具栏">
      {!inInvoiceWorkbench && !home && <h2>复核助手</h2>}
      <div className="chat-model-selectors">
        <div className="chat-toolbar-control"><select aria-label="模型" title={activeModel?.name ?? '模型'} value={activeModel?.id ?? ''}
          disabled={modelControlsDisabled || !assistantModels.length} onChange={event => onModelChange(event.target.value === '__default' ? '' : event.target.value)}>
          <option value="" disabled>{assistantModels.length ? '选择模型' : '未配置模型'}</option>
          <option value="__default">沿用默认模型</option>
          {[...modelGroups].map(([provider, models]) => <optgroup key={provider} label={provider}>
            {models.map(model => <option key={model.id} value={model.id}>{model.name}</option>)}
          </optgroup>)}
        </select></div>
        <div className="chat-toolbar-control"><select aria-label="思考强度" title="推理档位" value={thinkingLevel ?? ''}
          disabled={modelControlsDisabled || !canAdjustThinking}
          onChange={event => { const level = thinkingLevels.find(value => value === event.target.value); if (level) onThinkingChange(level); }}>
          {thinkingLevel === undefined && <option value="" disabled>{canAdjustThinking ? '选择推理档位' : '推理：不可调'}</option>}
          {thinkingLevels.map(level => <option key={level} value={level}>推理：{level[0]!.toUpperCase() + level.slice(1)}</option>)}
        </select></div>
      </div>
    </header>;
  const assistantControls = <>
    {home && <div className="review-assistant-head">
      <header><h2><span aria-hidden="true">✧</span> 复核助手</h2>
        <button type="button" disabled={home.disabled} onClick={home.create}>＋ 新对话</button></header>
      <button type="button" onClick={home.directory} title="查看会话目录">
        <NavigationIcon name="chats"/>工作区 <b>{home.folder}</b><span aria-hidden="true">›</span>
      </button>
    </div>}
    {assistantHeader}
    {modelNotice && <p className="chat-save-feedback" role="status">{modelNotice}</p>}
    {contextName && !conversation && <div className="chat-object-context">
      {inInvoiceWorkbench && <strong className="workbench-chat-context-label">已选资料</strong>}
      <span>{contextName}</span>
      {onClearWorkspaceMaterial && <button type="button" className="text-button" onClick={onClearWorkspaceMaterial}>清除选择</button>}
    </div>}
    {workbenchChatName && <p className="workbench-current-chat">{workbenchChatName}</p>}
    {assistantModels.length === 0 && <div className="chat-model-row"><button className="text-button" type="button" onClick={onOpenModels}>前往模型设置</button></div>}
  </>;
  return <>{hidden && showHiddenModelControls && <div className="invoice-work-sidebar-tools">{assistantHeader}{modelNotice && <p className="chat-save-feedback" role="status">{modelNotice}</p>}</div>}
    <section hidden={hidden} className={`agent-chat-panel${conversation ? ' conversation-chat' : ''}`}
    data-testid="agent-chat-panel" role="complementary" aria-label="助手">
    {assistantControls}
    {runtimeStatus && <div className="chat-runtime-status">{runtimeStatus}</div>}
    {evaluationStatusControl}
    {notice && <div className={`notice ${notice.tone}`} role="status">{notice.message}</div>}
    {(conversation || selectedSession) && <div className="chat-session-state">
      {conversation && <h3 className="chat-session-title" title={title}>{title}</h3>}
      {selectedSession && <><span className={`status-dot ${selectedSession.availability === 'ready' ? 'is-ready' : selectedSession.availability === 'busy' ? 'is-warning' : 'is-error'}`} />
      <button className="text-button" type="button" onClick={onSessionDetails}>会话详情</button>
      <span>{selectedSession.deletePending ? '删除结果待确认，请在会话列表重试' : selectedSession.status === 'archived' ? '已归档，可在会话列表恢复'
        : selectedSession.historyState === 'legacy-read-only' ? '旧版会话，仅供查阅' : selectedSession.historyState === 'invalid' ? '无法恢复历史' : selectedSession.availability === 'ready' ? '就绪' : selectedSession.availability === 'busy' ? '正在回复' : selectedSession.availability === 'unusable' ? '无法继续' : '不可用'}</span></>}
    </div>}
    {activeAgentRunId !== null && activeAgentSessionId !== null && activeAgentSessionId !== selectedSessionId
      && <div className="chat-active-run">另一段对话正在回复。你可以先在这里编辑草稿。</div>}
    {busy && activeRunModel && <div className="chat-run-model">正在使用 {activeRunModel.name} 回复{selectedModelId !== activeRunModel.id && <span>下次发送时使用新模型。</span>}</div>}
    <div className="chat-transcript" ref={transcriptRef} role="log" aria-live="polite" aria-relevant="additions text">
      <div className="chat-history-actions">
        {home && <>
          <button className="chat-more-runs" type="button" onClick={()=>home.draft('请按原件列出每张发票的未税金额、税额和价税合计，并指出缺少的材料。')}>填入示例</button>
          <button className="chat-more-runs" type="button" disabled={!selectedSession || typeof childParent!=='number'}
            title={typeof childParent==='number'?'查看当前回答和来源':'当前会话暂无可查阅的回答'}
            onClick={()=>{if(typeof childParent==='number')onInspectRun(childParent)}}>查看依据</button>
        </>}
        {hasOlderRuns && <button type="button" className="chat-more-runs" onClick={onLoadOlderRuns} disabled={historyLoading}>更早的消息</button>}
        {selectedSessionId !== null && <button type="button" className="chat-more-runs" onClick={onRefreshHistory} disabled={historyLoading}>
          {historyLoading ? '正在加载历史…' : '刷新历史'}</button>}
      </div>
      {historyError && <p className="chat-error" role="alert">{historyError}</p>}
      {unconfirmedCount > 0 && <p className="chat-save-feedback" role="status">有 {unconfirmedCount} 条消息的保存结果待确认，请刷新历史。</p>}
      {displayedMessages.length === 0 && turns.length === 0 && !historyLoading && <div className="chat-empty">
        {conversation && <span className="chat-empty-mark"><NavigationIcon name="chats" /></span>}
        <strong>{researchContext ? '从研究问题开始' : conversation ? '开始对话' : inInvoiceWorkbench ? '围绕当前工作区提问' : '今天想做什么？'}</strong>
        <p>{researchContext ? '选择一项研究来完善计划或讨论已保存的报告。' : emptyHint}</p>
      </div>}
      {displayedMessages.map((message) => <article className="chat-turn native-message" data-testid="chat-turn"
        data-message-role={message.role} data-message-entry={message.entryId ?? undefined}
        data-message-run={message.runId ?? undefined} data-message-ordinal={message.liveOrdinal ?? undefined}
        data-persistence={message.persistence} key={message.entryId ? `entry:${message.entryId}` : `live:${message.runId}:${message.liveOrdinal}`}>
        {message.role === 'user' ? <div className="chat-user-message" aria-label="用户消息">
          {message.blocks.map((block, index) => <p key={index}>{block.text}</p>)}
          {message.truncated && <p className="chat-save-feedback">此处显示的是消息节选，已保存的完整内容仍保留。</p>}
          {message.persistence !== 'saved' && <span className={`chat-message-save ${message.persistence}`}>
            保存状态待确认
          </span>}
        </div> : <CopilotReply runId={message.runId} sessionId={selectedSessionId}
          state={message.phase === 'streaming' ? 'sending' : message.stopReason === 'aborted' ? 'cancelled' : message.stopReason === 'error' ? 'failed' : 'completed'}
          liveModel={busy && message.runId === activeAgentRunId ? activeRunModel?.model : null}
          ended={message.phase === 'ended' && (!busy || message.runId !== activeAgentRunId)}
          sharedRun={message.runId !== null && lastReplies.get(message.runId) !== message} onInspect={onInspectRun}
          text={message.blocks.flatMap(block => block.type === 'text' ? [block.text] : []).join('\n\n')}>
          {message.phase === 'streaming' && <div className="chat-pending"><span className="loader-ring" />正在回复…</div>}
          {message.truncated && <p className="chat-save-feedback">此处显示的是消息节选，已保存的完整内容仍保留。</p>}
          {message.persistence !== 'saved' && <span className={`chat-message-save ${message.persistence}`}>
            {message.persistence === 'failed' ? '保存失败' : '等待保存'}
          </span>}
          {message.role === 'assistant' && message.persistence === 'saved' && message.entryId !== null
            && message.phase === 'ended' && message.stopReason === 'stop' && !message.blocks.some(block => block.type === 'toolCall')
            && <button className="text-button" type="button" disabled={!canBranch} onClick={() => onBranch(message.entryId!)}>从此回复继续</button>}
        </CopilotReply>}
      </article>)}
      {selectedSession?.historyState !== 'legacy-read-only' && turns.filter((turn) => turn.status === 'sending').map((turn) =>
        <div className="chat-input-intent" key={turn.id}><span>正在提交消息…</span><p>{turn.prompt}</p></div>)}
      {selectedSession?.historyState === 'legacy-read-only' && turns.length > 0 && <p className="chat-save-feedback">仅能查看旧会话摘要，完整消息历史不可用。</p>}
      {selectedSession?.historyState === 'legacy-read-only' && turns.map((turn) => <article className="chat-turn" data-testid="legacy-run-summary" key={turn.id}>
        <div className="chat-user-message" aria-label="用户消息"><p>{turn.prompt}</p></div>
        <CopilotReply runId={turn.runId} sessionId={turn.sessionId} text={turn.response ?? ''}
          state={turn.status} ended={turn.status !== 'sending'} onInspect={onInspectRun}>
          {turn.status === 'sending' && <div className="chat-pending"><span className="loader-ring" />{turn.progress ?? '正在回复…'}</div>}
          {turn.status !== 'sending' && !turn.response && <p>{turn.status === 'cancelled' ? '请求已取消。' : '未收到回复。'}</p>}
          {turn.error && <p className="chat-error">{turn.error}</p>}
        </CopilotReply>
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
      {(activeInputTarget ? activeInputTarget.material !== '普通对话' : conversation && Boolean(contextName)) && <div className="chat-context">{activeInputTarget ? `正在使用：${activeInputTarget.material}${activeInputTarget.selection && activeInputTarget.selection !== '未选中内容' ? ` · ${activeInputTarget.selection}` : ''}`
        : `正在使用：${contextName}`}</div>}
      {sessionHint && <p className="chat-config-hint">{sessionHint}</p>}
      {(selectedSession?.historyState === 'legacy-read-only' || selectedSession?.historyState === 'invalid') && input.trim() && <button className="secondary-button" type="button" disabled={!canNewChatAndSend} onClick={onNewChatAndSend}>新建对话并发送</button>}
      {canGenerate && <button className={`generate-toggle ${goalMode === 'save-candidate' ? 'selected' : ''}`} type="button" aria-pressed={goalMode === 'save-candidate'} onClick={() => onGoalModeChange(goalMode === 'save-candidate' ? 'answer' : 'save-candidate')}>生成结果 {goalMode === 'save-candidate' ? '用于下一条消息' : ''}</button>}
      <InputCommands input={input} onChange={onInputChange} onSend={() => void send()} composerRef={composerRef}
        example={home ? ()=>home.draft('哪些发票还需要补充材料？请标注原件和页码。') : undefined}
        sessionId={selectedSessionId} ready={hostReady} busy={busy} />
      <div className="chat-composer-foot"><span>{busy ? '选择如何追加消息' : '回车发送，Shift+回车换行'}</span>
        {busy ? <><button className="secondary-button" type="button" disabled={!canAppend || !input.trim()} onClick={() => onAppend('steer')}>补充当前回复</button>
          <button className="secondary-button" type="button" disabled={!canAppend || !input.trim()} onClick={() => onAppend('followUp')}>排队追问</button>
          <button className="secondary-button cancel-button" type="button" onClick={onCancel} disabled={cancelPending}>{cancelPending ? '正在停止…' : '停止'}</button></>
          : <button className="primary-button" type="submit" disabled={!enabled || !input.trim()}>发送 <span aria-hidden="true">↗</span></button>}
      </div>
    </form>
  </section>
  </>;
}
