import { createManagedFileContents } from './managed-file-contents.ts';
import { copySessionMemoryBinding } from '../openviking/repository.ts';
import { verifyInvoiceWorkCandidateScope, verifyInvoiceWorkToolScope } from '../personal-agent/tool-scope.ts';
import { readInvoiceCandidateChildReports } from '../personal-agent/candidate-evidence.ts';
import type { ManagedFileContents } from './managed-file-contents.ts';
import { readResearchContext, researchMaterialScope } from '../research/context.ts';
import { createNativeOriginReader, NativeOriginFault, verifyNativeForkCopy } from '../memory/origins.ts';
import { evidenceReadFailure, readTransaction } from './reads.ts';
import { MemoryCommitFault, commitInTransaction, loadNativeHistoryInTransaction, markUnusableInTransaction } from '../memory/persistence.ts';
import { SQLiteError } from 'bun:sqlite';
import type { SynchronousDatabaseExecutor as Database } from './write-coordinator.ts';
import { join, isAbsolute } from 'node:path';
import { verifyFrozenResourceMetadata } from '../skill-hub/index.ts';
import { isDeepStrictEqual } from 'node:util';
import { z } from 'zod';
import { CloudWorkspaceIdSchema, DurableRuntimeIdSchema, DurableRunConfigSnapshotSchema, DurableRunOutputSchema, DurableRunScopeSchema, DurableWorkBudgetSchema,
  DurableSubagentConfigSnapshotSchema, DurableSubagentRunScopeSchema, DurableSubagentRunOutputSchema,
  PersonalAgentConfigurationSchema, SessionRuntimeKindSchema, invoiceExportName } from '@flowmate/contracts';
export { invoiceExportName } from '@flowmate/contracts';
import type { DurableRunConfigSnapshot, DurableRunOutput, DurableRunScope, SessionRuntimeKind,
  DurableSubagentConfigSnapshot, DurableSubagentRunScope, DurableSubagentRunOutput, DurableSubagentObservation, AgentSessionSubagentRunSnapshot } from '@flowmate/contracts';
import { completeSessionInputs, createSessionInputLedger, finishSessionInputs, recoverSessionInputs, legacyRecoverySessionIds } from '../sessions/input-ledger.ts';
import type { InputResultBatch, FrozenSessionInputAdmission } from '../sessions/input-ledger.ts';
import type { RuntimeEventStore } from '../events/store.ts';
import { requireValidWorkspace, sameWorkspaceSelection } from '../workspace/verification.ts';
import { contextReferenceFromColumns, readRunContextOwner, readContextSnapshotOwner, readToolContext } from '../context/repository.ts';
import type { ContextOwnerCache } from '../context/repository.ts';
import { buildSubagentContextInTransaction, formatContextPrompt } from '../context/service.ts';
import { createContextRepository } from '../context/repository.ts';
import type { WorkspaceVerifier, WorkspaceVerification } from '../workspace/verification.ts';
import { InputRecordV2Schema, UsageRecordV2Schema, ToolRuntimeObservationSchema, ToolCallCleanupSchema, RuntimeStrategySnapshotSchema, TOOL_CONFIG, appError, fail, ok, formatExecutionPrompt, FillInvoiceFormOutputSchema, SessionInputContentSchema, ContextReferenceSchema, FrozenResourcesSchema, FrozenExtensionsSchema, ExtensionAssemblyEvidenceSchema, matchesExtensionAssembly, emptyResourceJournal, FrozenInputDefinitionsSchema, InputCommandReceiptSchema } from '@flowmate/contracts';
import type {
  AgentRunSnapshot,
  AppError,
  ChatScope,
  CleanupRecord,
  DbId,
  DocumentRef,
  InputRecord,
  InputRecordV1,
  OutputRecord,
  Result,
  RunSnapshot,
  SessionCursor,
  NormalizedListSessionsRequest,
  NormalizedSessionRunsRequest,
  SessionStatus,
  SessionHistoryState,
  NativeSessionHistory,
  ForkSessionRequest,
  NativeHistoryRecoveryBundle,
  NativeHistoryOriginSeed,
  NativeHistoryDisplayRecord,
  SafeConfigSnapshot,
  SdkUsageValues,
  TokenColumns,
  UsageRecord,
  UsageRecordV1,
  UsageRecordV2,
  DocumentSnapshot,
  WorkspaceSnapshot,
  WorkspaceSelection,
  WorkspaceRestoreResult,
  WorkspaceChange,
  JobSnapshot,
  CandidateSnapshot,
  CandidateSummary,
  ContextReference,
  CandidateReceipt,
  CandidateDraft,
  CheckResult,
  InvoiceIssue,
  InvoiceFormTarget,
  InvoiceFormApplicationReceipt,
  InvoiceFormBridgeRequest,
  InvoiceToolOutput,
  WorkspaceExpectation,
  WorkspaceContext,
  WorkspaceInput,
  SessionInputContentV2,
  GoalMode,
  SelectCandidateRequest,
  CandidateSelection,
  P3AgentConfigFacts,
  ToolIdentity,
  ToolCallSnapshot,
  ToolCallDelivery,
  ToolCallCleanup,
  StoredToolResult,
  ToolCallStatus,
  ToolRuntimeObservation,
  BusinessEventSnapshot,
  BusinessEventType,
  Page,
  NormalizedPageRequest,
  CandidateRepository,
  SaveCandidateRecord,
  ProductToolContext,
  StoredCandidateDraft,
  StoredInvoiceField,
  SaveInvoiceCandidateRequest,
  SaveInvoiceCandidateResponse,
  AcceptInvoiceCandidateRequest,
  RejectInvoiceCandidateRequest,
  InvoiceCandidateDecisionResponse,
  ExportInvoiceCandidateRequest,
  InvoiceExportReference,
  InvoiceCandidateOperationQuery,
  InvoiceCandidateOperationResult,
  SetSessionStatusRequest,
  MessageSessionInput,
} from '@flowmate/contracts';
import type { RunAgentConfigFacts, RuntimeAgentConfigFacts, AgentFacts, RunScope, LegacyRunScope } from '@flowmate/contracts';
import { DelegateArgsSchema, RequestContextBindingSchema, SubagentProvenanceSchema, SubagentSummarySchema, TokenColumnsSchema, SUBAGENT_TOOL_NAMES,
  NativeAgentMessageSchema, NativeSessionHistorySchema } from '@flowmate/contracts';
import type { DelegateArgs, SubagentOrigin, SubagentConfig, SubagentPage, SubagentDetail, QuerySubagentRequest } from '@flowmate/contracts';
import { SubagentDetailSchema } from '@flowmate/contracts';
import { AppErrorSchema, CandidateDraftSchema, CheckResultSchema, DocumentRefSchema, INVOICE_REVIEW_TOOL_NAMES, NATIVE_TOOL_NAMES, InvoiceIssueSchema, RunScopeSchema, SourceRefSchema, ToolEffectSchema, WorkspaceContextSchema, WorkspaceExpectationSchema, WorkspaceInputSchema, WorkspaceSelectionSchema, InvoiceFormTargetSchema, InvoiceFormApplicationReceiptSchema, InvoiceFormBridgeRequestSchema, FillInvoiceFormInputSchema, PersonalInvoiceFormInputSchema, InvoiceWorkWorkingContextSchema } from '@flowmate/contracts';
import { StoredCandidateDraftSchema, SaveInvoiceCandidateRequestSchema, AcceptInvoiceCandidateRequestSchema,
  RejectInvoiceCandidateRequestSchema, ExportInvoiceCandidateRequestSchema, invoiceHeaderFields, invoiceLineFields,
  invoiceFieldDisplayValue, isLegalInvoiceNormalizedValue } from '@flowmate/contracts';
import { InvoiceCandidateOperationQuerySchema } from '@flowmate/contracts';

import { MAX_TOOL_NAME_CHARS, MAX_TOOL_VERSION_CHARS, MAX_INVOICE_PAGES,
  MAX_INVOICE_CHECKS, MAX_INVOICE_ISSUES, MAX_INVOICE_TOOL_PAGE_SIZE } from '@flowmate/contracts';

export type ValidateHumanInvoice = (draft: StoredCandidateDraft, documentRef: { id: DbId; version: string }) =>
  Result<{ checks: CheckResult[]; issues: InvoiceIssue[] }>;
export interface InvoiceEditRepository extends CandidateRepository {
  saveHuman(input: SaveInvoiceCandidateRequest & { at: string; validate: ValidateHumanInvoice }): Result<SaveInvoiceCandidateResponse>;
  accept(input: AcceptInvoiceCandidateRequest & { at: string; validate: ValidateHumanInvoice }): Result<InvoiceCandidateDecisionResponse>;
  reject(input: RejectInvoiceCandidateRequest & { at: string }): Result<InvoiceCandidateDecisionResponse>;
  readAccepted(candidateId: DbId): Result<{ candidate: CandidateSnapshot; documentRef: { id: DbId; version: string } }>;
  findExport(input: ExportInvoiceCandidateRequest): Result<InvoiceExportReference | null>;
  registerExport(input: ExportInvoiceCandidateRequest & { relativePath: string; bytes: number; at: string }): Result<InvoiceExportReference>;
  queryOperation(input: InvoiceCandidateOperationQuery & { at: string }): Result<InvoiceCandidateOperationResult>;
}

export type NewProviderRun = {
  goal: string;
  input: InputRecord;
  config: SafeConfigSnapshot;
  usage: UsageRecord;
  cleanup: CleanupRecord;
  createdAt: string;
};

export type NewAgentRun = Omit<NewProviderRun, 'config'> & {
  config: SafeConfigSnapshot & { agent: RunAgentConfigFacts };
  sessionId: DbId;
  scope: ChatScope | RunScope;
  collectResourceEvidence?: true;
};

export type NewDurableRun = {
  workId: DbId;
  attemptId: DbId;
  input: InputRecordV1;
  config: DurableRunConfigSnapshot;
  usage: UsageRecord;
  cleanup: CleanupRecord;
  createdAt: string;
};

export type NewWorkspaceAgentRun = {
  sessionId: DbId;
  expected: WorkspaceExpectation;
  goalMode: GoalMode;
  text: string;
  messageTimestamp: number;
  goal: string;
  config: SafeConfigSnapshot & { agent: P3AgentConfigFacts | RuntimeAgentConfigFacts };
  usage: UsageRecord;
  cleanup: CleanupRecord;
  createdAt: string;
  nativeTools?: { runtimeDir: string; allowedTools: readonly string[]; workingDirectory?: string };
  skillToolNames?: readonly string[];
  tableReaderRegistered?: boolean;
  formTarget?: InvoiceFormTarget;
  collectResourceEvidence?: true;
};

export function invoiceToolNamesForRun(goalMode: GoalMode, hasDocument: boolean, hasJob: boolean, tableReaderRegistered = true): readonly string[] {
  const tools = goalMode === 'fill-form' ? ['fill_invoice_form'] : !hasDocument ? [INVOICE_REVIEW_TOOL_NAMES[6]!, INVOICE_REVIEW_TOOL_NAMES[7]!]
    : !hasJob ? INVOICE_REVIEW_TOOL_NAMES.slice(0, 9)
      : goalMode === 'save-candidate' ? [...INVOICE_REVIEW_TOOL_NAMES] : INVOICE_REVIEW_TOOL_NAMES.slice(0, 12);
  return tableReaderRegistered ? tools : tools.filter(name => name !== 'list_invoice_tables');
}

export type WorkspaceRunAdmission = {
  runId: DbId;
  jobId: DbId | null;
  scope: RunScope;
  workspaceContext: WorkspaceContext;
  workspaceInput: WorkspaceInput;
  formTarget?: InvoiceFormTarget;
};

type SessionRowFacts = {
  sessionId: DbId;
  title: string;
  status: SessionStatus;
  createdAt: string;
  updatedAt: string;
  modelUseBlocked: boolean;
  hasBusinessHistory: boolean;
  historyState: SessionHistoryState;
  nativeUnusable: boolean;
  deletePending: boolean;
};

export type AgentSessionRow = SessionRowFacts & { runtimeKind: 'agent_session'; nativeSessionId: string; durableConversationId: null };
export type DurableSessionRow = SessionRowFacts & { runtimeKind: 'durable'; nativeSessionId: null; durableRuntimeId: string;
  cloudWorkspaceId: string | null; durableConversationId: DbId | null };
export type SessionRow = AgentSessionRow | DurableSessionRow;
export type NewAgentSession = { runtimeKind?: 'agent_session'; nativeSessionId: string; title: string; at: string;
  expectedRevision?: number; nativeHistory?: NativeSessionHistory };
export type NewDurableSession = { runtimeKind: 'durable'; nativeSessionId: null; title: string; at: string;
  durableRuntimeId?: string; cloudWorkspaceId?: string; expectedRevision?: never; nativeHistory?: never };
export type NewSession = NewAgentSession | NewDurableSession;

export type AgentOutputRecord = OutputRecord & { agent: AgentFacts; nativeOutcomeFacts?: string };

export type ArtifactMetadata = {
  version: 1;
  sourceKey: string;
  sourceRecordId: string;
  sourceVersion: string;
  verificationGap?: 'legacy-original-unavailable';
  files: Array<{ relativePath: string; bytes: number; mimeType: string }>;
};

export type StoredArtifact = {
  artifactId: DbId;
  kind: 'original' | 'parsed';
  relativePath: string;
  bytes: number;
  mimeType: string;
  metadata: ArtifactMetadata;
};

export type NewDocumentRegistration = {
  documentId: DbId;
  sourceKey: string;
  sourceRecordId: string;
  version: string;
  originalArtifact: Omit<StoredArtifact, 'kind'> & { kind: 'original'; createdAt: string };
  parsedArtifact: Omit<StoredArtifact, 'kind'> & { kind: 'parsed'; createdAt: string };
  status: 'available' | 'unavailable';
  metadata: {
    version: 2;
    sampleId?: string;
    pageCount: number;
    warnings: string[];
    allowedUsesClaim: string[];
    licenseVerification: string;
    unavailableReason: string | null;
  };
  createdAt: string;
  updatedAt: string;
};

export interface DocumentRepository {
  contents?: ManagedFileContents;
  findVersions?(input: { sourceKey: string; sourceRecordId: string }): Result<DocumentSnapshot[]>;
  listArtifactIds(): Result<DbId[]>;
  listDocumentIds(): Result<DbId[]>;
  findBySource(input: { sourceKey: string; sourceRecordId: string; version: string }): Result<DocumentSnapshot | null>;
  get(documentId: DbId): Result<DocumentSnapshot>;
  list(input: NormalizedPageRequest): Result<Page<DocumentSnapshot>>;
  getArtifact(artifactId: DbId): Result<StoredArtifact>;
  register(input: NewDocumentRegistration): Result<DocumentSnapshot>;
  setAvailability(input: { documentId: DbId; status: 'available' | 'unavailable'; reason: string | null; at: string }): Result<DocumentSnapshot>;
  hide(documentId: DbId, at: string): Result<{ documentId: DbId; affectedChatCount: number }>;
  unhide(documentId: DbId, at: string): Result<DocumentSnapshot>;
}

export type WorkspaceUpdate = { expectedRevision: number; change: WorkspaceChange; at: string };
export type SelectCandidateRecord = SelectCandidateRequest & { at: string };
export interface WorkspaceRepository {
  read(at: string, verify?: WorkspaceVerifier): Result<WorkspaceSnapshot>;
  update(input: WorkspaceUpdate, verify: WorkspaceVerifier): Result<WorkspaceSnapshot>;
  restore(input: { expectedRevision: number; at: string }, verify: WorkspaceVerifier): Result<WorkspaceRestoreResult>;
  selectCandidate(input: SelectCandidateRecord): Result<CandidateSelection>;
}

export type TaskOperation = { job: JobSnapshot; workspace: WorkspaceSnapshot };
export type StartTaskRecord = {
  clientSequence: DbId;
  expectedRevision: number;
  documentRef: { id: DbId; version: string };
  goal: string;
  at: string;
};
export interface JobRepository {
  get(jobId: DbId): Result<JobSnapshot>;
  list(input: NormalizedPageRequest & { documentId?: DbId }): Result<Page<JobSnapshot>>;
  hide(jobId: DbId, at: string): Result<JobSnapshot>;
  create(input: StartTaskRecord): Result<TaskOperation>;
  queryOperation(clientSequence: DbId, at: string): Result<TaskOperation | null>;
  prepareInvoiceWorkItem(input: { workId: DbId; itemId: DbId; expectedRevision: number; at: string }): Result<JobSnapshot>;
}

export type NewToolCall = {
  context: ContextReference | null;
  invoiceWorkScope?: RunScope;
  runId: DbId;
  sessionId: DbId;
  nativeToolCallId: string;
  toolName: string;
  toolVersion: string | null;
  effect: import('@flowmate/contracts').ToolEffect | null;
  rawArguments: unknown;
  requestedAt: string;
};

export type ToolCallIdentity = { runId: DbId; sessionId: DbId; nativeToolCallId: string };
export interface ToolCallRepository {
  request(input: NewToolCall): Result<ToolCallSnapshot>;
  get(identity: ToolCallIdentity): Result<ToolCallSnapshot>;
  getById(toolCallId: DbId): Result<ToolCallSnapshot>;
  list(input: NormalizedPageRequest & { runId: DbId }): Result<Page<ToolCallSnapshot>>;
  fixArguments(input: { toolCallId: DbId; finalArguments: unknown }): Result<ToolCallSnapshot>;
  start(input: { toolCallId: DbId; startedAt: string }): Result<ToolCallSnapshot>;
  finish(input: { toolCallId: DbId; result: StoredToolResult; cleanup: ToolCallCleanup; endedAt: string; stoppedAt: string | null; runtimeObservation?: ToolRuntimeObservation }): Result<ToolCallSnapshot>;
  reject(input: { toolCallId: DbId; result: StoredToolResult; cleanup: ToolCallCleanup; endedAt: string; runtimeObservation?: ToolRuntimeObservation }): Result<ToolCallSnapshot>;
  queryCandidateCommit(input: { toolCallId: DbId; runId: DbId; sessionId: DbId }): Result<CandidateReceipt | null>;
  observationCutoff(): Result<DbId>;
  recentStarted(input: { groupKey: string; cutoff: DbId }): Result<ToolCallSnapshot[]>;
  recentObservations(input: { groupKey: string; cutoff: DbId }): Result<ToolCallSnapshot[]>;
  verifyUse(context: ProductToolContext): Result<void>;
  validateOutput(input: { toolCallId: DbId; data: unknown }): Result<'valid' | 'not_applicable'>;
  recordDelivery(input: { toolCallId: DbId; delivery: ToolCallDelivery }): Result<ToolCallSnapshot>;
  recordFormApplication(input: { toolCallId: DbId; receipt: InvoiceFormApplicationReceipt }): Result<ToolCallSnapshot>;
  readFormApplicationRequest(toolCallId: DbId): Result<Extract<InvoiceFormBridgeRequest, { operation: 'apply' }>>;
  getNativeWorkingDirectory(context: ProductToolContext): Result<string>;
}

export type ActivityFilter = { documentId: DbId } | { jobId: DbId };
export interface BusinessEventRepository {
  list(input: NormalizedPageRequest & ActivityFilter): Result<Page<BusinessEventSnapshot>>;
  getByOperation(input: { type: BusinessEventType; operationRef: string; result?: 'succeeded' | 'failed' }): Result<BusinessEventSnapshot | null>;
}

export type SessionHistorySnapshot = { row: AgentSessionRow; bundle: NativeHistoryRecoveryBundle; blocked: boolean;
  associations: { entries: { entry_id: string; run_id: number | null }[]; inputs: Record<string, unknown>[] } };
export interface SessionRepository {
  isSubagentSession(sessionId: DbId): Result<boolean>;
  findFork(request: ForkSessionRequest): Result<DbId | null>;
  createFork(input: { request: ForkSessionRequest; history: NativeSessionHistory; frozen: SessionHistorySnapshot; at: string;
    qualify: (snapshot: SessionHistorySnapshot) => Result<void> }): Result<DbId>;
  markHistoryUnusable(sessionId: DbId): Result<void>;
  recoverStoppedResearchHistory(input: { sessionId: DbId; researchId: DbId; planId: DbId },
    complete: (bundle: NativeHistoryRecoveryBundle) => boolean): Result<AgentSessionRow>;
  readHistorySnapshot<T>(sessionId: DbId, read: (value: SessionHistorySnapshot) => Result<T>, writeInputIds?: readonly DbId[]): Result<T>;
  create(input: NewAgentSession): Result<AgentSessionRow>;
  create(input: NewDurableSession): Result<DurableSessionRow>;
  create(input: NewSession): Result<SessionRow>;
  bindDurableConversation(sessionId: DbId, nativeConversationId: DbId, at: string): Result<DurableSessionRow>;
  get(sessionId: DbId): Result<SessionRow>;
  list(request: NormalizedListSessionsRequest): Result<{ items: AgentSessionRow[]; next: SessionCursor | null }>;
  rename(input: { sessionId: DbId; title: string; at: string }): Result<SessionRow>;
  isModelUseBlocked(sessionId: DbId): Result<boolean>;
  revokeDocumentUse(input: { documentId: DbId; at: string }): Result<{ affectedSessionIds: DbId[] }>;
  prepareDelete(sessionId: DbId, at: string): Result<SessionRow>;
  setStatus(input: SetSessionStatusRequest & { at: string }): Result<SessionRow>;
  delete(sessionId: DbId, at: string): Result<'hidden' | 'permanent'>;
  loadHistory(sessionId: DbId): Result<NativeSessionHistory | null>;
  loadHistoryForContext(sessionId: DbId): Result<NativeHistoryRecoveryBundle>;
  readHistoryForDisplay(sessionId: DbId): Result<NativeHistoryDisplayRecord & { sessionInputs: MessageSessionInput[]; origins: readonly NativeHistoryOriginSeed[] }>;
}

export type TerminalWrite = {
  status: 'completed' | 'failed' | 'cancelled';
  output: OutputRecord | AgentOutputRecord | DurableRunOutput | DurableSubagentRunOutput | null;
  error: AppError | null;
  usage: UsageRecord;
  tokens: TokenColumns;
  cleanup: CleanupRecord;
  endedAt: string;
  stoppedAt: string | null;
  durationMs: number | null;
  cancelRequestedAt?: string;
  nativeHistoryUnusable?: boolean;
  inputResults?: readonly InputResultBatch[];
  confirmedUnconsumedInputIds?: readonly DbId[];
};

export type RunInputUse = { content: SessionInputContentV2;
  binding?: { runId: DbId; sessionId: DbId; contextSnapshotId: DbId | null } };
export interface RunRepository {
  create(input: NewProviderRun): Result<DbId>;
  createAgent(input: NewAgentRun): Result<DbId>;
  createDurable(input: NewDurableRun): Result<DbId>;
  createDurableSubagent(input: NewDurableSubagentRun): Result<{ runId: DbId; sessionId: DbId }>;
  verifyDurableSubagentAdmission(childRunId: DbId): Result<void>;
  confirmDurableSubagentStop(input: { observation: DurableSubagentObservation; at: string }): Result<boolean>;
  confirmDurableDelegationStop(input: { observation: DurableSubagentObservation; at: string }): Result<boolean>;
  createSubagent(input: NewSubagentRun): Result<{ runId: DbId; sessionId: DbId; contextSnapshotId: DbId; inputId: DbId }>;
  getByOriginToolCall(originToolCallId: DbId): Result<RunSnapshot | null>;
  listSubagents(input: { parentRunId: DbId; beforeRunId?: DbId; limit: number }): Result<SubagentPage>;
  querySubagent(input: QuerySubagentRequest): Result<SubagentDetail>;
  createWorkspaceAgent(input: NewWorkspaceAgentRun, verify: WorkspaceVerifier): Result<WorkspaceRunAdmission>;
  freezeInput(input: { runId: DbId; sessionId: DbId; text: string; expected?: WorkspaceExpectation; at: string }, verify: WorkspaceVerifier | undefined): Result<FrozenSessionInputAdmission>;
  verifyInputUse(inputs: readonly RunInputUse[], verify: WorkspaceVerifier | undefined): Result<void>;
  listBySession(request: NormalizedSessionRunsRequest): Result<{ items: AgentRunSnapshot[]; nextBeforeRunId: DbId | null }>;
  start(runId: DbId, config: SafeConfigSnapshot | DurableRunConfigSnapshot | DurableSubagentConfigSnapshot, startedAt: string): Result<void>;
  recordCancel(runId: DbId, requestedAt: string): Result<boolean>;
  finish(runId: DbId, terminal: TerminalWrite): Result<boolean>;
  get(runId: DbId): Result<RunSnapshot>;
  supplementUsage(runId: DbId, usage: UsageRecord, tokens: TokenColumns): Result<boolean>;
  failInterrupted(endedAt: string): Result<number>;
}
export type NewSubagentRun = { origin: SubagentOrigin; pluginAgentId: string; nativeSessionId: string; args: DelegateArgs;
  scope: RunScope; config: Omit<SubagentConfig, 'subagent'> & { subagent: Omit<SubagentConfig['subagent'], 'childInputId'> };
  history: NativeSessionHistory; at: string };
export type NewDurableSubagentRun = { parentRunId: DbId; originToolCallId: DbId; nativeToolTaskId: number;
  args: DelegateArgs; scope: DurableSubagentRunScope; config: DurableSubagentConfigSnapshot; at: string };

type RunRow = {
  id: number;
  kind: 'provider' | 'agent' | 'subagent';
  parent_run_id: number | null; origin_tool_call_id: number | null; plugin_agent_id: string | null;
  session_id: number | null;
  job_id?: number | null;
  current_context_snapshot_id?: number | null;
  context_observations_json?: string | null;
  scope_json: string | null;
  status: RunSnapshot['status'];
  goal: string;
  input_json: string;
  config_json: string;
  output_json: string | null;
  error_json: string | null;
  cleanup_json: string;
  usage_json: string;
  input_tokens: number | null;
  output_tokens: number | null;
  total_tokens: number | null;
  cost: string | null;
  duration_ms: number | null;
  tool_call_count: number;
  usage_complete: 0 | 1;
  created_at: string;
  started_at: string | null;
  ended_at: string | null;
  cancel_requested_at: string | null;
  stopped_at: string | null;
};

function databaseError(message = '数据库操作失败。'): ReturnType<typeof appError> {
  return appError('storage_write_failed', 'storage', message, true);
}

function isBusyConstraint(error: unknown): boolean {
  return error instanceof Error && /runs_one_active/i.test(error.message);
}

function asJson(value: unknown): string {
  return JSON.stringify(value);
}

function readJson(value: string, label: string): unknown {
  try {
    return JSON.parse(value) as unknown;
  } catch {
    throw new Error(`invalid_${label}_json`);
  }
}

function object(value: unknown, label: string): Record<string, unknown> {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) throw new Error(`invalid_${label}_shape`);
  return value as Record<string, unknown>;
}

function versioned(value: unknown, label: string, keys: readonly string[]): Record<string, unknown> {
  const record = object(value, label);
  if (record.version !== 1 || keys.some((key) => !(key in record))) throw new Error(`invalid_${label}_version_or_shape`);
  return record;
}

function validAppError(value: unknown, label: string, requireVersion: boolean): AppError {
  const parsed = AppErrorSchema.safeParse(value);
  if (!parsed.success || (requireVersion && parsed.data.version !== 1)) {
    throw new Error(`invalid_${label}_shape`);
  }
  return parsed.data;
}

function validatedInput(value: unknown): InputRecord {
  const record = object(value, 'input');
  if (record.version === 2) return InputRecordV2Schema.parse(record);
  const v1 = versioned(value, 'input', ['goal', 'text', 'messageTimestamp']);
  if (typeof v1.goal !== 'string' || typeof v1.text !== 'string' || typeof v1.messageTimestamp !== 'number') throw new Error('invalid_input_shape');
  return v1 as unknown as InputRecordV1;
}

// 已保存 runtime-v1 的预算协议范围固定；不随新请求的可配置范围改变。
const storedRuntimeBudgetSchema = z.object({
  maxToolCalls: z.number().int().min(0).max(100),
  maxModelCalls: z.number().int().min(1).max(64),
  toolTimeoutMs: z.number().int().min(100).max(1_800_000),
}).strict();

function validatedAgentConfig(value: unknown): Record<string, unknown> {
  const agent = object(value, 'config_agent');
  const commonInvalid = typeof agent.nativeSessionId !== 'string'
    || agent.nativeSessionId.length < 1 || agent.nativeSessionId.length > 128
    || typeof agent.systemPrompt !== 'string'
    || !['off', 'minimal', 'low', 'medium', 'high', 'xhigh', 'max'].includes(String(agent.thinkingLevel))
    || !['none', 'p11-resources-v1'].includes(String(agent.resourcePolicy))
    || Object.hasOwn(agent, 'extensionPolicy') && !['none', 'p12-managed-extensions-v1', 'p13-managed-extensions-v1'].includes(String(agent.extensionPolicy))
    || agent.historyPolicy !== 'memory-only'
    || agent.sessionRetry !== false;
  const p2Invalid = agent.policyVersion === 'p2-invoice-chat-v1'
    && (commonInvalid || agent.maxContextBytes !== 524_288 || agent.maxOutputBytes !== 262_144
      || agent.maxAssistantContentBytes !== 524_288 || agent.maxModelCalls !== 1);
  const p3Invalid = agent.policyVersion === 'p3-invoice-tools-v1'
    && (commonInvalid || agent.maxContextBytes !== 8_388_608 || agent.maxOutputBytes !== 262_144
      || agent.maxAssistantContentBytes !== 524_288 || (agent.maxModelCalls !== 12 && agent.maxModelCalls !== 16)
      || agent.maxToolCalls !== 24 || agent.toolTimeoutMs !== 10_000);
  const p5Invalid = agent.policyVersion === 'p5-session-inputs-v1'
    && (commonInvalid || agent.maxContextBytes !== 524_288 || agent.maxOutputBytes !== 262_144
      || agent.maxAssistantContentBytes !== 524_288 || agent.maxModelCalls !== 12);
  const runtimeInvalid = agent.policyVersion === 'runtime-v1' && (commonInvalid
    || !['p2-invoice-chat-v1', 'p3-invoice-tools-v1', 'p5-session-inputs-v1'].includes(String(agent.taskPolicyVersion))
    || agent.maxContextBytes !== (agent.taskPolicyVersion === 'p3-invoice-tools-v1' ? 8_388_608 : 524_288)
    || agent.maxOutputBytes !== 262_144 || agent.maxAssistantContentBytes !== 524_288
    || !storedRuntimeBudgetSchema.safeParse({ maxToolCalls: agent.maxToolCalls,
      maxModelCalls: agent.maxModelCalls, toolTimeoutMs: agent.toolTimeoutMs }).success);
  if (p2Invalid || p3Invalid || p5Invalid || runtimeInvalid
    || !['p2-invoice-chat-v1', 'p3-invoice-tools-v1', 'p5-session-inputs-v1', 'runtime-v1'].includes(String(agent.policyVersion))) {
    throw new Error('invalid_agent_config_shape');
  }
  return agent;
}

function validatedConfig(value: unknown, kind: RunRow['kind'] = 'provider', runtimeKind: SessionRuntimeKind = 'agent_session'): Record<string, unknown> {
  if (runtimeKind === 'durable') {
    if (kind === 'subagent') return DurableSubagentConfigSnapshotSchema.parse(value);
    if (kind !== 'agent') throw new Error('invalid_durable_run_kind');
    return DurableRunConfigSnapshotSchema.parse(value);
  }
  const raw = object(value, 'config');
  if (Object.hasOwn(raw, 'contextPolicyVersion') && (raw.contextPolicyVersion !== 'p8-context-v1' || kind === 'provider')) throw new Error('invalid_context_policy');
  const record = versioned(raw.version === 2 ? { ...raw, version: 1 } : raw, 'config', ['name', 'revision', 'requestedModel', 'resolvedModel', 'api', 'endpoint', 'sdk', 'parameters', 'limits', 'native']);
  if (record.inputDefinitions !== undefined) {
    if (kind === 'provider') throw new Error('unexpected_input_definitions');
    const fixed = FrozenInputDefinitionsSchema.parse(record.inputDefinitions);
    if (new Set(fixed.roles.map(role => role.id)).size !== fixed.roles.length
      || fixed.command?.requiredRoles.some(id => !fixed.roles.some(role => role.id === id))
      || fixed.command?.kind === 'template' && !fixed.templates.some(template => template.name === fixed.command!.name))
      throw new Error('invalid_input_definitions');
    if (record.inputCommandReceipt !== undefined) {
      const receipt = InputCommandReceiptSchema.parse(record.inputCommandReceipt);
      if (fixed.command?.kind !== 'subagent' || receipt.originalText !== fixed.command.originalText
        || receipt.role !== fixed.command.requiredRoles[0]) throw new Error('invalid_input_command_receipt');
    }
  } else if (record.inputCommandReceipt !== undefined) throw new Error('unexpected_input_command_receipt');
  if (typeof record.name !== 'string' || !Number.isSafeInteger(record.revision) || Number(record.revision) <= 0) throw new Error('invalid_config_shape');
  const model = (candidate: unknown, label: string) => {
    if (candidate === null && label === 'resolvedModel') return;
    const value = object(candidate, label);
    if (typeof value.provider !== 'string' || typeof value.model !== 'string') throw new Error(`invalid_${label}_shape`);
  };
  model(record.requestedModel, 'requestedModel');
  model(record.resolvedModel, 'resolvedModel');
  object(record.sdk, 'config_sdk');
  object(record.parameters, 'config_parameters');
  object(record.limits, 'config_limits');
  object(record.native, 'config_native');
  if (record.outputBudget !== undefined) versioned(record.outputBudget, 'outputBudget', ['policy', 'selectedMaxTokens', 'source']);
  if (kind !== 'provider') {
    const agent = validatedAgentConfig(record.agent);
    if ((agent.resourcePolicy === 'p11-resources-v1') !== Object.hasOwn(record, 'resources')) throw new Error('invalid_resource_policy');
    if (Object.hasOwn(record, 'resources') && !verifyFrozenResourceMetadata(FrozenResourcesSchema.parse(record.resources)).ok)
      throw new Error('invalid_resource_metadata');
    if (Object.hasOwn(record, 'extensions')) {
      const frozen = FrozenExtensionsSchema.parse(record.extensions);
      if (agent.extensionPolicy !== (frozen.included.length ? frozen.policyVersion : 'none')) throw new Error('invalid_extension_policy');
      if (Object.hasOwn(record, 'extensionAssembly') && !matchesExtensionAssembly(frozen, ExtensionAssemblyEvidenceSchema.parse(record.extensionAssembly), String(agent.nativeSessionId)))
        throw new Error('invalid_extension_assembly');
    } else if (Object.hasOwn(record, 'extensionAssembly') || Object.hasOwn(agent, 'extensionPolicy')) throw new Error('unexpected_extension_assembly');
    if ((raw.version === 2) !== (agent.policyVersion === 'runtime-v1')) throw new Error('invalid_runtime_config_version');
    if (raw.version === 2 && record.runtimeBudget === undefined) throw new Error('missing_runtime_budget');
    if (record.runtimeBudget !== undefined) {
      const budget = storedRuntimeBudgetSchema.parse(record.runtimeBudget);
      if (budget.maxToolCalls !== agent.maxToolCalls || budget.maxModelCalls !== agent.maxModelCalls
        || budget.toolTimeoutMs !== agent.toolTimeoutMs) throw new Error('invalid_runtime_config_budget');
    }
  }
  else if (record.agent !== undefined || Object.hasOwn(record, 'resources') || Object.hasOwn(record, 'extensions') || Object.hasOwn(record, 'extensionAssembly')) throw new Error('unexpected_provider_agent_config');
  if (record.runtimeStrategy !== undefined) RuntimeStrategySnapshotSchema.parse(record.runtimeStrategy);
  if (record.workspaceContext !== undefined) WorkspaceContextSchema.parse(record.workspaceContext);
  if (record.goalMode !== undefined && !['answer', 'save-candidate', 'fill-form', 'local-task'].includes(String(record.goalMode))) throw new Error('invalid_goal_mode');
  if (record.formTarget !== undefined) {
    InvoiceFormTargetSchema.parse(record.formTarget);
    if (record.goalMode !== 'fill-form') throw new Error('unexpected_form_target');
  } else if (record.goalMode === 'fill-form') throw new Error('missing_form_target');
  if (record.workingDirectory !== undefined && (typeof record.workingDirectory !== 'string'
    || !isAbsolute(record.workingDirectory) || /[\x00-\x1f\x7f]/.test(record.workingDirectory))) throw new Error('invalid_working_directory');
  if (record.goalMode === 'local-task' && (typeof record.workingDirectory !== 'string'
    || record.workspaceContext !== undefined)) throw new Error('invalid_local_task_config');
  if (kind === 'subagent') {
    SubagentProvenanceSchema.parse(record.subagent);
    const agent = object(record.agent, 'subagent_config');
    if (record.goalMode !== 'answer' || record.contextPolicyVersion !== 'p8-context-v1' || record.workspaceContext !== undefined
      || agent.policyVersion !== 'runtime-v1' || agent.taskPolicyVersion !== 'p3-invoice-tools-v1'
      || record.extensions !== undefined && FrozenExtensionsSchema.parse(record.extensions).selected.length !== 0)
      throw new Error('invalid_subagent_config');
  } else if (Object.hasOwn(record, 'subagent')) throw new Error('unexpected_subagent_config');
  return { ...record, version: raw.version };
}

function validatedAgentFacts(value: unknown, runtime = false): Record<string, unknown> {
  const agent = object(value, 'output_agent');
  if (typeof agent.nativeSessionId !== 'string' || agent.nativeSessionId.length < 1 || agent.nativeSessionId.length > 128
    || !Number.isSafeInteger(agent.turnCount) || Number(agent.turnCount) < 0
    || !Number.isSafeInteger(agent.modelCallCount) || Number(agent.modelCallCount) < 0) throw new Error('invalid_agent_output_shape');
  if (agent.candidateIds !== undefined && (!Array.isArray(agent.candidateIds) || agent.candidateIds.length > (runtime ? 100 : 24)
    || !agent.candidateIds.every((id) => Number.isSafeInteger(id) && Number(id) > 0)
    || new Set(agent.candidateIds).size !== agent.candidateIds.length)) throw new Error('invalid_agent_candidate_ids');
  if (agent.modelCalls !== undefined) z.array(z.object({ callSequence: z.number().int().min(1).max(64),
    durationMs: z.number().finite().nonnegative(), complete: z.boolean() }).strict()).max(64)
    .superRefine((calls, context) => {
      if (new Set(calls.map(call => call.callSequence)).size !== calls.length) context.addIssue({ code: 'custom', message: 'Model call sequences must be unique.' });
    }).parse(agent.modelCalls);
  return agent;
}

function validatedScope(value: unknown, runtimeKind?: 'agent_session'): ChatScope | RunScope | LegacyRunScope;
function validatedScope(value: unknown, runtimeKind: 'durable'): DurableRunScope;
function validatedScope(value: unknown, runtimeKind: SessionRuntimeKind = 'agent_session'): ChatScope | RunScope | LegacyRunScope | DurableRunScope {
  if (runtimeKind === 'durable') return DurableRunScopeSchema.parse(value);
  const record = object(value, 'scope');
  if (record.version === 3) {
    const { allowedWritePaths, commandAccess, ...base } = record;
    const scope = RunScopeSchema.parse({ ...base, version: 2 });
    if (!Array.isArray(allowedWritePaths) || !allowedWritePaths.every((path) => typeof path === 'string'
      && isAbsolute(path) && !/[\x00-\x1f\x7f]/.test(path)) || new Set(allowedWritePaths).size !== allowedWritePaths.length
      || !['none', 'trusted-local'].includes(String(commandAccess))) throw new Error('invalid_legacy_agent_scope_shape');
    return { ...scope, version: 3, allowedWritePaths, commandAccess } as LegacyRunScope;
  }
  if (record.version === 2) {
    const parsed = RunScopeSchema.safeParse(record);
    if (!parsed.success) throw new Error('invalid_agent_scope_shape');
    return parsed.data;
  }
  if (record.version !== 1 || record.mode !== 'chat-text'
    || !Array.isArray(record.toolNames) || record.toolNames.length !== 0
    || !Array.isArray(record.resourcePaths) || record.resourcePaths.length !== 0
    || Object.keys(record).some((key) => !['version', 'mode', 'toolNames', 'resourcePaths'].includes(key))) {
    throw new Error('invalid_agent_scope_shape');
  }
  return record as unknown as ChatScope;
}

function validatedOutput(value: unknown, kind: RunRow['kind'] = 'provider', runtimeKind: SessionRuntimeKind = 'agent_session'): Record<string, unknown> {
  if (runtimeKind === 'durable') {
    if (kind === 'subagent') return DurableSubagentRunOutputSchema.parse(value);
    if (kind !== 'agent') throw new Error('invalid_durable_run_kind');
    return DurableRunOutputSchema.parse(value);
  }
  const raw = object(value, 'output');
  if (raw.nativeOutcomeFacts !== undefined && (kind !== 'subagent' || raw.version !== 2
    || typeof raw.nativeOutcomeFacts !== 'string' || raw.nativeOutcomeFacts.length === 0)) throw new Error('invalid_subagent_completion_facts');
  const record = versioned(raw.version === 2 ? { ...raw, version: 1 } : raw, 'output', ['text', 'partial', 'stopReason', 'responseId', 'responseModel']);
  if (typeof record.text !== 'string' || typeof record.partial !== 'boolean' || typeof record.stopReason !== 'string'
    || (record.wireMaxTokens !== undefined && record.wireMaxTokens !== null && (!Number.isSafeInteger(record.wireMaxTokens) || Number(record.wireMaxTokens) < 1))) throw new Error('invalid_output_shape');
  if (kind !== 'provider') validatedAgentFacts(record.agent, raw.version === 2);
  else if (record.agent !== undefined) throw new Error('unexpected_provider_agent_output');
  return { ...record, version: raw.version };
}

function validatedUsage(value: unknown): UsageRecord {
  const usageObject = object(value, 'usage');
  if (usageObject.version === 2) return UsageRecordV2Schema.parse(usageObject);
  const record = versioned(value, 'usage', ['source', 'reason', 'sdkValues', 'attempts', 'attemptsComplete', 'costSource', 'updatedAt']);
  if (!['sdk', 'unknown', 'not-requested'].includes(String(record.source))
    || (record.reason !== null && typeof record.reason !== 'string')
    || (record.sdkValues !== null && typeof record.sdkValues !== 'object')
    || (record.attempts !== null && (!Number.isSafeInteger(record.attempts) || Number(record.attempts) < 0))
    || typeof record.attemptsComplete !== 'boolean'
    || (record.costSource !== null && typeof record.costSource !== 'string')
    || typeof record.updatedAt !== 'string') throw new Error('invalid_usage_shape');
  return record as unknown as UsageRecord;
}

function validatedCleanup(value: unknown): CleanupRecord {
  const record = versioned(value, 'cleanup', ['stopped', 'stopReason', 'errors', 'lateObservationRequired']);
  if (typeof record.stopped !== 'boolean' || (record.stopReason !== null && typeof record.stopReason !== 'string')
    || !Array.isArray(record.errors) || typeof record.lateObservationRequired !== 'boolean') throw new Error('invalid_cleanup_shape');
  record.errors.forEach((entry, index) => validAppError(entry, `cleanup_error_${index}`, false));
  return record as unknown as CleanupRecord;
}

function validatedError(value: unknown): AppError | null {
  if (value === null) return null;
  return validAppError(value, 'error', true);
}

function sessionRow(value: unknown, hasHistory = false): SessionRow {
  const row = value as {
    id: number; native_session_id: unknown; runtime_kind?: unknown; durable_conversation_id?: unknown; durable_runtime_id?: unknown; cloud_workspace_id?: unknown;
    title: string; status: string; created_at: string; updated_at: string; metadata_json: string;
  } | null;
  if (!row || !Number.isSafeInteger(row.id) || row.id <= 0
    || typeof row.title !== 'string' || row.title.trim().length < 1 || [...row.title].length > 120
    || !['active', 'archived'].includes(row.status)
    || typeof row.created_at !== 'string' || typeof row.updated_at !== 'string') throw new Error('invalid_session_row');
  const blocked = parseSessionModelUse(row.metadata_json);
  const facts: SessionRowFacts = {
    sessionId: row.id,
    title: row.title,
    status: row.status as SessionRow['status'],
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    modelUseBlocked: blocked !== null,
    hasBusinessHistory: hasHistory,
    historyState: 'legacy-read-only',
    nativeUnusable: false,
    deletePending: parseSessionMetadata(row.metadata_json).delete_pending === true,
  };
  const kind = row.runtime_kind === undefined ? 'agent_session' : row.runtime_kind;
  if (kind === 'agent_session') {
    if (typeof row.native_session_id !== 'string' || row.native_session_id.length < 1 || row.native_session_id.length > 128
      || row.durable_conversation_id !== undefined && row.durable_conversation_id !== null) throw Error('invalid_session_row');
    return { ...facts, runtimeKind: 'agent_session', nativeSessionId: row.native_session_id, durableConversationId: null };
  }
  if (kind !== 'durable' || row.native_session_id !== null || row.durable_conversation_id !== null
    && (typeof row.durable_conversation_id !== 'number' || !Number.isSafeInteger(row.durable_conversation_id) || row.durable_conversation_id < 1))
    throw Error('invalid_session_row');
  const durableRuntimeId = DurableRuntimeIdSchema.parse(row.durable_runtime_id ?? 'local');
  const cloudWorkspaceId = row.cloud_workspace_id ?? null;
  if (durableRuntimeId === 'local' ? cloudWorkspaceId !== null : !CloudWorkspaceIdSchema.safeParse(cloudWorkspaceId).success)
    throw Error('invalid_session_row');
  return { ...facts, runtimeKind: 'durable', nativeSessionId: null, durableRuntimeId,
    cloudWorkspaceId: cloudWorkspaceId as string | null, durableConversationId: row.durable_conversation_id };
}

function parseSessionMetadata(value: string): Record<string, unknown> {
  const metadata = recordWithOptional(readJson(value, 'session_metadata'), 'session_metadata', ['version', 'model_use_blocked'], ['tool_profile', 'delete_pending']);
  if (metadata.version !== 1) throw new Error('invalid_session_metadata_version');
  if (metadata.tool_profile !== undefined && !['invoice', 'trusted-local'].includes(String(metadata.tool_profile))) throw new Error('invalid_session_tool_profile');
  if (metadata.delete_pending !== undefined && metadata.delete_pending !== true) throw new Error('invalid_session_delete_pending');
  return metadata;
}
function parseSessionModelUse(value: string): { documentIds: number[]; at: string; reason: 'document_use_revoked' } | null {
  const metadata = parseSessionMetadata(value);
  if (metadata.model_use_blocked === null) return null;
  const blocked = exactRecord(metadata.model_use_blocked, 'session_model_use_blocked', ['documentIds', 'at', 'reason']);
  if (!Array.isArray(blocked.documentIds) || blocked.documentIds.length < 1
    || !blocked.documentIds.every((id) => Number.isSafeInteger(id) && Number(id) > 0)
    || new Set(blocked.documentIds).size !== blocked.documentIds.length
    || typeof blocked.at !== 'string' || !Number.isFinite(Date.parse(blocked.at))
    || blocked.reason !== 'document_use_revoked') throw new Error('invalid_session_model_use_blocked');
  return { documentIds: blocked.documentIds as number[], at: blocked.at, reason: blocked.reason };
}

type DocumentRunAssociation = { session_id: number; scope_json: string | null; config_json: string; job_document_id: number | null };

function runUsesDocument(row: DocumentRunAssociation, documentId: DbId): boolean {
  let scope: unknown = null;
  try { scope = row.scope_json === null ? null : JSON.parse(row.scope_json); } catch { /* Invalid P3 scope must be treated conservatively. */ }
  try {
    const parsed = validatedScope(scope);
    return parsed.version !== 1 && parsed.allowedDocumentIds.includes(documentId) || row.job_document_id === documentId;
  } catch { return row.job_document_id === documentId || configPolicy(row.config_json) !== 'p2'; }
}

function sessionsUsingDocument(db: Database, documentId: DbId): DbId[] {
  const rows = db.query(`SELECT run.session_id,run.scope_json,run.config_json,job.document_id AS job_document_id
    FROM runs run LEFT JOIN jobs job ON job.id=run.job_id WHERE run.kind IN ('agent','subagent') AND run.session_id IS NOT NULL`).all() as DocumentRunAssociation[];
  const affected = new Set(rows.filter((row) => runUsesDocument(row, documentId)).map((row) => row.session_id));
  for (const source of affected) {
    const children = db.query('SELECT target_session_id FROM session_forks WHERE source_session_id=? AND target_session_id IS NOT NULL')
      .all(source) as { target_session_id: number }[];
    for (const child of children) affected.add(child.target_session_id);
  }
  return [...affected].sort((left,right)=>left-right);
}

function blockSessionsUsingDocument(db: Database, documentId: DbId, at: string): DbId[] {
  const affected = sessionsUsingDocument(db, documentId);
  for (const sessionId of affected) {
    const row = db.query('SELECT metadata_json FROM sessions WHERE id=?').get(sessionId) as { metadata_json: string } | null;
    if (!row) throw new Error('revocation_session_missing');
    const current = parseSessionModelUse(row.metadata_json);
    const documentIds = [...new Set([...(current?.documentIds ?? []), documentId])].sort((left, right) => left - right);
    const metadata = JSON.stringify({ ...parseSessionMetadata(row.metadata_json), model_use_blocked: { documentIds, at, reason: 'document_use_revoked' } });
    if (db.query('UPDATE sessions SET metadata_json=?,updated_at=? WHERE id=?').run(metadata, at, sessionId).changes !== 1) {
      throw new Error('revocation_session_update_failed');
    }
  }
  return affected;
}

function configPolicy(value: string | null): 'p2' | 'p3' | null {
  if (value === null) return null;
  try {
    const config = object(JSON.parse(value), 'run_config');
    const agent = object(config.agent, 'run_config_agent');
    return agent.policyVersion === 'p2-invoice-chat-v1' ? 'p2'
      : agent.policyVersion === 'p3-invoice-tools-v1' ? 'p3' : null;
  } catch { return null; }
}

function exactRecord(value: unknown, label: string, keys: readonly string[]): Record<string, unknown> {
  const parsed = object(value, label);
  if (Object.keys(parsed).length !== keys.length || keys.some((key) => !(key in parsed))) throw new Error(`invalid_${label}_shape`);
  return parsed;
}

function recordWithOptional(value: unknown, label: string, required: readonly string[], optional: readonly string[]): Record<string, unknown> {
  const parsed = object(value, label);
  if (required.some((key) => !(key in parsed)) || Object.keys(parsed).some((key) => !required.includes(key) && !optional.includes(key))) throw new Error(`invalid_${label}_shape`);
  return parsed;
}

const nativeIdSchema = z.string().min(1).max(256).refine((value) => !/[\x00-\x1f\x7f]/.test(value));
function readToolCleanup(value: unknown): ToolCallCleanup {
  return ToolCallCleanupSchema.parse(value);
}

function artifactMetadata(value: unknown): ArtifactMetadata {
  const hasGap = Object.hasOwn(object(value, 'artifact_metadata'), 'verificationGap');
  const row = exactRecord(value, 'artifact_metadata', ['version', 'sourceKey', 'sourceRecordId', 'sourceVersion', 'files', ...(hasGap ? ['verificationGap'] : [])]);
  if (hasGap && row.verificationGap !== 'legacy-original-unavailable') throw new Error('invalid_artifact_verification_gap');
  if (row.version !== 1 || typeof row.sourceKey !== 'string' || typeof row.sourceRecordId !== 'string'
    || typeof row.sourceVersion !== 'string' || !Array.isArray(row.files)) throw new Error('invalid_artifact_metadata');
  const files = row.files.map((item) => {
    const file = exactRecord(item, 'artifact_file', ['relativePath', 'bytes', 'mimeType']);
    if (typeof file.relativePath !== 'string' || file.relativePath.length < 1
      || !Number.isSafeInteger(file.bytes) || Number(file.bytes) <= 0
      || typeof file.mimeType !== 'string' || file.mimeType.length < 1) throw new Error('invalid_artifact_file');
    return { relativePath: file.relativePath, bytes: Number(file.bytes), mimeType: file.mimeType };
  });
  return { version: 1, sourceKey: row.sourceKey, sourceRecordId: row.sourceRecordId, sourceVersion: row.sourceVersion, files,
    ...(hasGap ? { verificationGap: 'legacy-original-unavailable' as const } : {}) };
}

function documentSnapshot(value: unknown): DocumentSnapshot {
  const row = value as {
    id: number; version: string; status: string; original_artifact_id: number; parsed_artifact_id: number;
    metadata_json: string; created_at: string; updated_at: string; hidden_at?: string | null;
  } | null;
  if (!row || !Number.isSafeInteger(row.id) || row.id <= 0 || typeof row.version !== 'string'
    || !['available', 'unavailable'].includes(row.status) || !Number.isSafeInteger(row.original_artifact_id)
    || !Number.isSafeInteger(row.parsed_artifact_id)
    || typeof row.created_at !== 'string' || typeof row.updated_at !== 'string') {
    throw new Error('invalid_document_row');
  }
  const rawMetadata = readJson(row.metadata_json, 'document_metadata');
  const hasSampleId = Object.prototype.hasOwnProperty.call(rawMetadata, 'sampleId');
  const metadata = exactRecord(rawMetadata, 'document_metadata', [
    'version', 'pageCount', 'warnings', 'allowedUsesClaim', 'licenseVerification', 'unavailableReason',
    ...(hasSampleId ? ['sampleId'] : []),
  ]);
  if (metadata.version !== 2 || !Number.isSafeInteger(metadata.pageCount) || Number(metadata.pageCount) < 1
    || Number(metadata.pageCount) > MAX_INVOICE_PAGES
    || !Array.isArray(metadata.warnings) || !metadata.warnings.every((item) => typeof item === 'string')
    || !Array.isArray(metadata.allowedUsesClaim) || !metadata.allowedUsesClaim.every((item) => typeof item === 'string')
    || typeof metadata.licenseVerification !== 'string'
    || (metadata.unavailableReason !== null && typeof metadata.unavailableReason !== 'string')
    || (hasSampleId && (typeof metadata.sampleId !== 'string' || !/^\d{6}$/.test(metadata.sampleId)))) throw new Error('invalid_document_metadata');
  DocumentRefSchema.parse({ id: row.id, version: row.version });
  return {
    documentRef: { id: row.id, version: row.version }, status: row.status as DocumentSnapshot['status'], isHidden: row.hidden_at != null,
    displayName: hasSampleId ? `Invoice ${metadata.sampleId}` : `Invoice imported ${new Intl.DateTimeFormat('en-US', {
      month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC',
    }).format(new Date(row.created_at))}`,
    pageCount: Number(metadata.pageCount), originalArtifactId: row.original_artifact_id, parsedArtifactId: row.parsed_artifact_id,
    warnings: metadata.warnings as string[], unavailableReason: metadata.unavailableReason as string | null,
    createdAt: row.created_at, updatedAt: row.updated_at,
  };
}

function storedArtifact(value: unknown): StoredArtifact {
  const row = value as {
    id: number; kind: string; relative_path: string; bytes: number; mime_type: string; metadata_json: string;
  } | null;
  if (!row || !Number.isSafeInteger(row.id) || row.id <= 0 || !['original', 'parsed'].includes(row.kind)
    || typeof row.relative_path !== 'string' || !Number.isSafeInteger(row.bytes) || row.bytes <= 0
    || typeof row.mime_type !== 'string') throw new Error('invalid_artifact_row');
  return { artifactId: row.id, kind: row.kind as StoredArtifact['kind'], relativePath: row.relative_path,
    bytes: row.bytes, mimeType: row.mime_type, metadata: artifactMetadata(readJson(row.metadata_json, 'artifact_metadata')) };
}

function readToolEnvelope(value: string | null): { result: StoredToolResult | null; formApplication?: InvoiceFormApplicationReceipt } {
  if (value === null) return { result: null };
  const record = object(readJson(value, 'tool_call_result'), 'tool_call_result');
  const formApplication = record.formApplication === undefined ? undefined : InvoiceFormApplicationReceiptSchema.parse(record.formApplication);
  if (!('status' in record)) {
    exactRecord(record, 'pending_tool_result', ['version', 'formApplication']);
    if (record.version !== 1 || formApplication === undefined) throw new Error('invalid_pending_tool_result');
    return { result: null, formApplication };
  }
  if (record.version !== 1 || !['succeeded', 'failed', 'cancelled'].includes(String(record.status))
    || (record.committedCandidateId !== null && (!Number.isSafeInteger(record.committedCandidateId) || Number(record.committedCandidateId) < 1))) {
    throw new Error('invalid_tool_call_result');
  }
  if (record.status === 'succeeded') {
    if (!('data' in record) || 'error' in record) throw new Error('invalid_tool_call_result');
  } else {
    if (!('error' in record) || 'data' in record && record.data === undefined) throw new Error('invalid_tool_call_result');
    AppErrorSchema.parse(record.error);
  }
  return { result: record as unknown as StoredToolResult, ...(formApplication === undefined ? {} : { formApplication }) };
}

type FormApplicationCall = {
  toolCallId: DbId; runId: DbId; sessionId: DbId; nativeToolCallId: string; toolName: string; effect: string | null;
  args: { raw: unknown; final: unknown }; startedAt: string | null;
};

function deriveFormApplicationRequest(db: Database, call: FormApplicationCall): Extract<InvoiceFormBridgeRequest, { operation: 'apply' }> {
  if (call.toolName === 'personal_fill_invoice_form' && call.effect === 'LOCAL_WRITE') {
    const bound = db.query<{ scope_json: string; basis_json: string; phase_id: number; work_id: number; item_id: number; attempt_id: number; context_json: string }, [number, number, number]>(
      `SELECT b.scope_json,p.basis_json,p.id phase_id,p.work_id,p.item_id,p.attempt_id,c.context_json FROM invoice_work_tool_calls b
       JOIN invoice_work_phases p ON p.id=b.phase_id JOIN invoice_work_context_snapshots c ON c.phase_id=p.id
       JOIN tool_calls t ON t.id=b.tool_call_id JOIN runs r ON r.id=t.run_id JOIN sessions s ON s.id=r.session_id
       WHERE b.tool_call_id=? AND r.id=? AND s.id=? AND r.kind='agent' AND s.runtime_kind='durable' AND s.durable_runtime_id='local'`)
      .get(call.toolCallId, call.runId, call.sessionId);
    if (!bound) throw new Error('invalid_personal_form_binding');
    const scope = RunScopeSchema.parse(JSON.parse(bound.scope_json)), context = InvoiceWorkWorkingContextSchema.parse(JSON.parse(bound.context_json));
    const args = PersonalInvoiceFormInputSchema.parse(call.args.final);
    if (!isDeepStrictEqual(call.args.raw, args) || scope.invoiceWork?.workId !== bound.work_id || scope.invoiceWork.itemId !== bound.item_id
      || scope.invoiceWork.attemptId !== bound.attempt_id || scope.invoiceWork.phaseId !== bound.phase_id
      || !scope.allowedTools.includes(call.toolName) || !context.actions.tools.includes(call.toolName)
      || context.work.workId !== bound.work_id || context.work.sessionId !== call.sessionId || context.phase.phaseId !== bound.phase_id
      || context.phase.attemptId !== bound.attempt_id || !isDeepStrictEqual(context.phase.basis, JSON.parse(bound.basis_json))
      || context.item.workId !== bound.work_id
      || context.item.itemId !== bound.item_id || context.item.jobId === null || context.item.candidateRef?.id !== args.candidateId)
      throw new Error('invalid_personal_form_binding');
    const candidate = candidateSnapshot(db, queryCandidateRow(db, args.candidateId, context.item.jobId));
    if (candidate.snapshot.sequence !== context.item.candidateRef.sequence || !isDeepStrictEqual(candidate.documentRef, context.item.documentRef))
      throw new Error('invalid_personal_form_candidate');
    const request = InvoiceFormBridgeRequestSchema.parse({ operation: 'apply', runId: call.runId, sessionId: call.sessionId,
      toolCallId: call.toolCallId, nativeToolCallId: call.nativeToolCallId, documentRef: candidate.documentRef, jobId: context.item.jobId,
      candidateId: candidate.snapshot.candidateId, candidateSequence: candidate.snapshot.sequence, target: args.target,
      invoiceWork: { workId: bound.work_id, itemId: bound.item_id, attemptId: bound.attempt_id, phaseId: bound.phase_id },
      candidate: { fields: candidate.snapshot.fields, lines: candidate.snapshot.lines, notes: candidate.snapshot.notes } });
    if (request.operation !== 'apply') throw new Error('invalid_personal_form_operation');
    return request;
  }
  if (call.toolName !== 'fill_invoice_form' || call.effect !== 'LOCAL_WRITE') throw new Error('invalid_form_application_identity');
  const run = db.query("SELECT session_id,job_id,scope_json,config_json FROM runs WHERE id=? AND kind='agent'")
    .get(call.runId) as { session_id: number; job_id: number | null; scope_json: string; config_json: string } | null;
  if (!run || run.session_id !== call.sessionId || run.job_id === null) throw new Error('invalid_form_application_run');
  const config = validatedConfig(readJson(run.config_json, 'run_config'), 'agent');
  const context = WorkspaceContextSchema.parse(config.workspaceContext);
  const target = InvoiceFormTargetSchema.parse(config.formTarget);
  const scope = RunScopeSchema.parse(readJson(run.scope_json, 'run_scope'));
  const args = FillInvoiceFormInputSchema.parse(call.args.final);
  const candidate = candidateSnapshot(db, queryCandidateRow(db, args.candidateId, run.job_id));
  if (config.goalMode !== 'fill-form' || scope.allowedTools.length !== 1 || scope.allowedTools[0] !== 'fill_invoice_form'
    || context.sessionId !== call.sessionId || context.jobId !== run.job_id
    || context.documentRef?.id !== candidate.documentRef.id || context.documentRef.version !== candidate.documentRef.version
    || !scope.allowedDocumentIds.includes(candidate.documentRef.id)
    || context.candidateRef?.id !== args.candidateId || context.candidateRef.sequence !== candidate.snapshot.sequence) {
    throw new Error('invalid_form_application_binding');
  }
  const request = InvoiceFormBridgeRequestSchema.parse({ operation: 'apply', runId: call.runId, sessionId: call.sessionId,
    toolCallId: call.toolCallId, nativeToolCallId: call.nativeToolCallId, documentRef: candidate.documentRef, jobId: run.job_id,
    candidateId: candidate.snapshot.candidateId, candidateSequence: candidate.snapshot.sequence, target,
    candidate: { fields: candidate.snapshot.fields, lines: candidate.snapshot.lines, notes: candidate.snapshot.notes } });
  if (request.operation !== 'apply') throw new Error('invalid_form_application_operation');
  return request;
}

function validateFormApplication(db: Database, call: FormApplicationCall, receipt: InvoiceFormApplicationReceipt): void {
  const request = deriveFormApplicationRequest(db, call);
  if (receipt.toolCallId !== request.toolCallId || receipt.runId !== request.runId
    || receipt.candidateId !== request.candidateId || receipt.candidateSequence !== request.candidateSequence
    || receipt.formInstanceId !== request.target.formInstanceId
    || receipt.outcome === 'applied' && (call.startedAt === null || !Number.isSafeInteger(request.target.expectedRevision + 1)
      || receipt.appliedRevision !== request.target.expectedRevision + 1 || Date.parse(receipt.appliedAt) > Date.parse(receipt.observedAt))) {
    throw new Error('invalid_form_application_receipt');
  }
}

function toolResultCore(result: StoredToolResult): Omit<StoredToolResult, 'formApplication'> {
  const { formApplication: _receipt, ...core } = result;
  return core;
}

function toolCallSnapshot(db: Database, value: unknown, owners?: ContextOwnerCache): ToolCallSnapshot {
  const row = value as {
    id: number; run_id: number; session_id: number; native_tool_call_id: string; tool_name: string;
    tool_version: string | null; effect: string | null; status: string; args_json: string; result_json: string | null;
    delivery_json: string; cleanup_json: string; requested_at: string; started_at: string | null;
    ended_at: string | null; stopped_at: string | null; runtime_observation_json: string | null;
    context_snapshot_id?: number | null; request_sequence?: number | null; evidence_revision?: number;
  } | null;
  if (!row || !Number.isSafeInteger(row.id) || row.id < 1 || !Number.isSafeInteger(row.run_id) || row.run_id < 1
    || !Number.isSafeInteger(row.session_id) || row.session_id < 1 || typeof row.native_tool_call_id !== 'string'
    || row.native_tool_call_id.length < 1 || row.native_tool_call_id.length > 256 || typeof row.tool_name !== 'string'
    || row.tool_name.length < 1 || row.tool_name.length > MAX_TOOL_NAME_CHARS
    || (row.tool_version !== null && (typeof row.tool_version !== 'string' || row.tool_version.length < 1 || row.tool_version.length > MAX_TOOL_VERSION_CHARS))
    || (row.effect !== null && !ToolEffectSchema.safeParse(row.effect).success)
    || !['requested', 'running', 'succeeded', 'failed', 'cancelled'].includes(row.status)
    || typeof row.requested_at !== 'string'
    || (row.started_at !== null && typeof row.started_at !== 'string')
    || (row.ended_at !== null && typeof row.ended_at !== 'string')
    || (row.stopped_at !== null && typeof row.stopped_at !== 'string')) throw new Error('invalid_tool_call_row');
  const args = exactRecord(readJson(row.args_json, 'tool_call_arguments'), 'tool_call_arguments', ['version', 'raw', 'final']);
  if (args.version !== 1) throw new Error('invalid_tool_call_arguments');
  const deliveryObject = exactRecord(readJson(row.delivery_json, 'tool_call_delivery'), 'tool_call_delivery', [
    'version', 'state', 'messageObservedAt', 'includedInCallSequence', 'requestDispatchedAt', 'error',
  ]);
  if (deliveryObject.version !== 1 || !['not_attempted', 'message_observed', 'request_observed', 'failed', 'unknown'].includes(String(deliveryObject.state))
    || (deliveryObject.messageObservedAt !== null && typeof deliveryObject.messageObservedAt !== 'string')
    || (deliveryObject.includedInCallSequence !== null && (!Number.isSafeInteger(deliveryObject.includedInCallSequence) || Number(deliveryObject.includedInCallSequence) < 1))
    || (deliveryObject.requestDispatchedAt !== null && typeof deliveryObject.requestDispatchedAt !== 'string')) throw new Error('invalid_tool_call_delivery');
  const deliveryError = deliveryObject.error === null ? null : AppErrorSchema.parse(deliveryObject.error);
  const cleanup = readToolCleanup(readJson(row.cleanup_json, 'tool_call_cleanup'));
  const { result, formApplication } = readToolEnvelope(row.result_json);
  const terminal = ['succeeded', 'failed', 'cancelled'].includes(row.status);
  const runtimeObservation = row.runtime_observation_json == null ? null
    : ToolRuntimeObservationSchema.parse(readJson(row.runtime_observation_json, 'tool_runtime_observation'));
  if (runtimeObservation !== null && (!terminal || runtimeObservation.beforeOutcome === 'rejected' && row.started_at !== null)) {
    throw new Error('invalid_tool_runtime_observation_state');
  }
  if (terminal !== (row.ended_at !== null) || terminal !== (result !== null)
    || result !== null && result.status !== row.status) throw new Error('invalid_tool_call_terminal');
  if (row.status === 'succeeded' && (row.started_at === null || row.stopped_at === null)) throw new Error('invalid_tool_call_success');
  if (formApplication !== undefined) validateFormApplication(db, {
    toolCallId: row.id, runId: row.run_id, sessionId: row.session_id, nativeToolCallId: row.native_tool_call_id, toolName: row.tool_name, effect: row.effect,
    args: { raw: args.raw, final: args.final }, startedAt: row.started_at,
  }, formApplication);
  return {
    toolCallId: row.id, evidenceRevision: row.evidence_revision ?? 0, runId: row.run_id, sessionId: row.session_id, nativeToolCallId: row.native_tool_call_id,
    context: readToolContext(db, row, owners),
    toolName: row.tool_name, toolVersion: row.tool_version, effect: row.effect as ToolCallSnapshot['effect'],
    status: row.status as ToolCallStatus, args: args as unknown as ToolCallSnapshot['args'], result,
    ...(formApplication === undefined ? {} : { formApplication }),
    delivery: { version: 1, state: deliveryObject.state as ToolCallDelivery['state'],
      messageObservedAt: deliveryObject.messageObservedAt as string | null,
      includedInCallSequence: deliveryObject.includedInCallSequence as number | null,
      requestDispatchedAt: deliveryObject.requestDispatchedAt as string | null, error: deliveryError },
    cleanup, runtimeObservation,
    requestedAt: row.requested_at, startedAt: row.started_at, endedAt: row.ended_at, stoppedAt: row.stopped_at,
  };
}
function toolCallSnapshots(db: Database, rows: unknown[]): ToolCallSnapshot[] {
  const owners: ContextOwnerCache = new Map();
  return rows.map(row => toolCallSnapshot(db, row, owners));
}

function businessEventSnapshot(value: unknown): BusinessEventSnapshot {
  const row = value as {
    id: number; type: string; occurred_at: string; actor_source: string; operation_ref: string;
    document_id: number | null; job_id: number | null; candidate_id: number | null; artifact_id: number | null;
    run_id: number | null; result: string; safe_summary: string; error_code: string | null;
  } | null;
  if (!row || !Number.isSafeInteger(row.id) || row.id < 1
    || !['document_imported', 'task_started', 'candidate_generated', 'candidate_selected', 'candidate_edited',
      'candidate_accepted', 'candidate_rejected', 'candidate_exported'].includes(row.type)
    || typeof row.occurred_at !== 'string' || !['user', 'agent', 'system'].includes(row.actor_source)
    || typeof row.operation_ref !== 'string' || row.operation_ref.length < 1 || row.operation_ref.length > 256
    || !['succeeded', 'failed'].includes(row.result) || typeof row.safe_summary !== 'string' || row.safe_summary.length > 512
    || (row.error_code !== null && typeof row.error_code !== 'string')
    || [row.document_id, row.job_id, row.candidate_id, row.artifact_id, row.run_id].some((id) => id !== null && (!Number.isSafeInteger(id) || id < 1))) {
    throw new Error('invalid_business_event_row');
  }
  return { id: row.id, type: row.type as BusinessEventType, occurredAt: row.occurred_at,
    actorSource: row.actor_source as BusinessEventSnapshot['actorSource'], operationRef: row.operation_ref,
    documentId: row.document_id, jobId: row.job_id, candidateId: row.candidate_id, artifactId: row.artifact_id,
    runId: row.run_id, result: row.result as BusinessEventSnapshot['result'], safeSummary: row.safe_summary, errorCode: row.error_code };
}

function candidateSnapshot(db: Database, value: unknown): { snapshot: CandidateSnapshot; documentRef: { id: DbId; version: string } } {
  const row = value as {
    id: number; job_id: number; run_id: number | null; tool_call_id: number | null; sequence: number; status: string;
    origin: string; based_on_candidate_id?: number | null;
    fields_json: string; lines_json: string; issues_json: string; created_at: string; accepted_at: string | null;
    document_id: number; document_version: string;
    context_snapshot_id?: number | null; request_sequence?: number | null; evidence_revision?: number;
  } | null;
  if (!row || !Number.isSafeInteger(row.id) || row.id < 1 || !Number.isSafeInteger(row.job_id) || row.job_id < 1
    || (row.origin === 'model' ? !Number.isSafeInteger(row.run_id) || Number(row.run_id) < 1
      || !Number.isSafeInteger(row.tool_call_id) || Number(row.tool_call_id) < 1 || (row.based_on_candidate_id ?? null) !== null
      : row.origin !== 'human_edit' || row.run_id !== null || row.tool_call_id !== null
        || !Number.isSafeInteger(row.based_on_candidate_id) || Number(row.based_on_candidate_id) < 1 || row.based_on_candidate_id === row.id)
    || !Number.isSafeInteger(row.sequence) || row.sequence < 1 || !['generated', 'accepted', 'rejected'].includes(row.status)
    || typeof row.created_at !== 'string' || (row.accepted_at !== null && typeof row.accepted_at !== 'string')
    || !Number.isSafeInteger(row.document_id) || row.document_id < 1 || typeof row.document_version !== 'string') {
    throw new Error('invalid_candidate_row');
  }
  const fields = exactRecord(readJson(row.fields_json, 'candidate_fields'), 'candidate_fields',
    row.origin === 'human_edit' ? ['version', 'values', 'editRequestFacts'] : ['version', 'values']);
  const lines = exactRecord(readJson(row.lines_json, 'candidate_lines'), 'candidate_lines', ['version', 'items']);
  const persisted = exactRecord(readJson(row.issues_json, 'candidate_issues'), 'candidate_issues', ['version', 'notes', 'checks', 'items']);
  if (fields.version !== 1 || lines.version !== 1 || persisted.version !== 1 || !Array.isArray(persisted.notes)) {
    throw new Error('invalid_candidate_version');
  }
  if (row.origin === 'human_edit' && (fields.editRequestFacts !== null && typeof fields.editRequestFacts !== 'string')) {
    throw new Error('invalid_edit_request_facts');
  }
  const candidate = (row.origin === 'human_edit' ? StoredCandidateDraftSchema : CandidateDraftSchema)
    .parse({ fields: fields.values, lines: lines.items, notes: persisted.notes });
  const checks = z.array(CheckResultSchema).max(MAX_INVOICE_CHECKS).parse(persisted.checks);
  const issues = z.array(InvoiceIssueSchema).max(MAX_INVOICE_ISSUES).parse(persisted.items);
  const sourceMap = new Map<string, CandidateDraft['fields'][keyof CandidateDraft['fields']]['sources'][number]>();
  const fieldsToRead = [...Object.values(candidate.fields), ...candidate.lines.flatMap((line) => Object.values(line))];
  for (const field of fieldsToRead) for (const source of field.sources) {
    const validated = SourceRefSchema.parse(source);
    sourceMap.set(stableJson(validated), validated);
  }
  const snapshot: CandidateSnapshot = {
    candidateId: row.id, jobId: row.job_id, runId: row.run_id, toolCallId: row.tool_call_id, sequence: row.sequence,
    context: contextReferenceFromColumns(row),
    status: row.status as CandidateSummary['status'], issueCount: issues.length, createdAt: row.created_at,
    fields: candidate.fields, lines: candidate.lines, notes: candidate.notes, checks, issues, sources: [...sourceMap.values()],
    ...(row.origin === 'human_edit' ? { origin: 'human_edit' as const, basedOnCandidateId: row.based_on_candidate_id! } : {}),
  };
  if (row.origin === 'human_edit') {
    if (snapshot.context !== null) throw new Error('unexpected_human_context');
  } else {
    const original = db.query('SELECT * FROM tool_calls WHERE id=? AND run_id=?').get(row.tool_call_id!, row.run_id!) as Parameters<typeof readToolContext>[1] | null;
    if (!original || !sameContextReference(snapshot.context, readToolContext(db, original))) throw new Error('invalid_candidate_context');
    if (snapshot.context !== null) readContextSnapshotOwner(db, snapshot.context.snapshotId, { id: row.run_id!, session_id: original.session_id, job_id: row.job_id });
  }
  return { snapshot, documentRef: DocumentRefSchema.parse({ id: row.document_id, version: row.document_version }) };
}

function sameContextReference(left: CandidateSnapshot['context'], right: CandidateSnapshot['context']) {
  return left === null ? right === null : right !== null && left.snapshotId === right.snapshotId && left.requestSequence === right.requestSequence;
}

export function createDocumentRepository(db: Database): DocumentRepository {
  return {
    contents: createManagedFileContents(db),
    findVersions(input) {
      try { return ok(db.query('SELECT * FROM documents WHERE source_key=? AND source_record_id=? ORDER BY id DESC')
        .all(input.sourceKey, input.sourceRecordId).map(documentSnapshot)); }
      catch { return fail(appError('storage_corrupt', 'storage', 'Document versions could not be read.')); }
    },
    listArtifactIds() {
      try {
        const rows = db.query('SELECT id FROM artifacts ORDER BY id').all() as Array<{ id: number }>;
        if (rows.some((row) => !Number.isSafeInteger(row.id) || row.id <= 0)) throw new Error('invalid_artifact_id');
        return ok(rows.map((row) => row.id));
      } catch {
        return fail(appError('storage_corrupt', 'storage', 'Artifact 列表无法读取。'));
      }
    },

    listDocumentIds() {
      try {
        const rows = db.query('SELECT id FROM documents ORDER BY id').all() as Array<{ id: number }>;
        if (rows.some((row) => !Number.isSafeInteger(row.id) || row.id <= 0)) throw new Error('invalid_document_id');
        return ok(rows.map((row) => row.id));
      } catch {
        return fail(appError('storage_corrupt', 'storage', 'Document 列表无法读取。'));
      }
    },

    findBySource(input) {
      try {
        const row = db.query('SELECT * FROM documents WHERE source_key=? AND source_record_id=? AND version=?')
          .get(input.sourceKey, input.sourceRecordId, input.version);
        return ok(row ? documentSnapshot(row) : null);
      } catch {
        return fail(appError('storage_corrupt', 'storage', 'Document 事实无法读取。'));
      }
    },

    get(documentId) {
      try {
        const row = db.query('SELECT * FROM documents WHERE id=?').get(documentId);
        if (!row) return fail(appError('document_not_found', 'input', 'Document 不存在。'));
        return ok(documentSnapshot(row));
      } catch {
        return fail(appError('storage_corrupt', 'storage', 'Document 事实无法读取。'));
      }
    },

    list(input) {
      try {
        if (!Number.isSafeInteger(input.limit) || input.limit < 1 || input.limit > 100
          || input.beforeId !== undefined && (!Number.isSafeInteger(input.beforeId) || input.beforeId < 1)) {
          return fail(appError('input_invalid', 'input', 'Document 分页参数无效。'));
        }
        const rows = input.beforeId === undefined
          ? db.query('SELECT * FROM documents WHERE hidden_at IS NULL ORDER BY id DESC LIMIT ?').all(input.limit + 1)
          : db.query('SELECT * FROM documents WHERE hidden_at IS NULL AND id<? ORDER BY id DESC LIMIT ?').all(input.beforeId, input.limit + 1);
        const items = (rows as unknown[]).map(documentSnapshot);
        const hasMore = items.length > input.limit;
        const page = hasMore ? items.slice(0, input.limit) : items;
        return ok({ items: page, nextBeforeId: hasMore ? page.at(-1)?.documentRef.id ?? null : null });
      } catch {
        return fail(appError('storage_corrupt', 'storage', 'Document 列表无法读取。'));
      }
    },

    getArtifact(artifactId) {
      try {
        const row = db.query('SELECT * FROM artifacts WHERE id=?').get(artifactId);
        if (!row) return fail(appError('artifact_not_found', 'input', 'Artifact 不存在。'));
        return ok(storedArtifact(row));
      } catch {
        return fail(appError('storage_corrupt', 'storage', 'Artifact 事实无法读取。'));
      }
    },

    register(input) {
      const result = transaction(db, () => {
        const original = storedArtifact({ id: input.originalArtifact.artifactId, kind: input.originalArtifact.kind,
          relative_path: input.originalArtifact.relativePath, bytes: input.originalArtifact.bytes,
          mime_type: input.originalArtifact.mimeType, metadata_json: asJson(input.originalArtifact.metadata) });
        const parsed = storedArtifact({ id: input.parsedArtifact.artifactId, kind: input.parsedArtifact.kind,
          relative_path: input.parsedArtifact.relativePath, bytes: input.parsedArtifact.bytes,
          mime_type: input.parsedArtifact.mimeType, metadata_json: asJson(input.parsedArtifact.metadata) });
        if (original.kind !== 'original' || parsed.kind !== 'parsed' || original.artifactId === parsed.artifactId
          || original.metadata.sourceKey !== input.sourceKey || parsed.metadata.sourceKey !== input.sourceKey
          || original.metadata.sourceRecordId !== input.sourceRecordId || parsed.metadata.sourceRecordId !== input.sourceRecordId
          || original.metadata.sourceVersion !== input.version || parsed.metadata.sourceVersion !== input.version
          || input.status !== 'available' && input.status !== 'unavailable') throw new Error('invalid_document_registration');
        const metadata = exactRecord(input.metadata, 'document_metadata', [
          'version', 'pageCount', 'warnings', 'allowedUsesClaim', 'licenseVerification', 'unavailableReason',
          ...(Object.prototype.hasOwnProperty.call(input.metadata, 'sampleId') ? ['sampleId'] : []),
        ]);
        const validatedSnapshot = documentSnapshot({ id: input.documentId, version: input.version, status: input.status,
          original_artifact_id: original.artifactId, parsed_artifact_id: parsed.artifactId,
          metadata_json: asJson(metadata), created_at: input.createdAt, updated_at: input.updatedAt });
        const insertArtifact = db.query(`INSERT INTO artifacts(id,kind,relative_path,bytes,mime_type,metadata_json,created_at)
          VALUES (?,?,?,?,?,?,?)`);
        insertArtifact.run(original.artifactId, original.kind, original.relativePath, original.bytes, original.mimeType,
          asJson(original.metadata), input.originalArtifact.createdAt);
        insertArtifact.run(parsed.artifactId, parsed.kind, parsed.relativePath, parsed.bytes, parsed.mimeType,
          asJson(parsed.metadata), input.parsedArtifact.createdAt);
        db.query(`INSERT INTO documents(id,source_key,source_record_id,version,original_artifact_id,parsed_artifact_id,
          status,metadata_json,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?)`)
          .run(input.documentId, input.sourceKey, input.sourceRecordId, input.version, original.artifactId, parsed.artifactId,
            input.status, asJson(metadata), input.createdAt, input.updatedAt);
        db.query(`INSERT INTO business_events(type,occurred_at,actor_source,operation_ref,document_id,artifact_id,result,safe_summary)
          VALUES ('document_imported',?,'system',?,?,?,'succeeded','Document imported')`)
          .run(input.createdAt, `document:${input.documentId}`, input.documentId, original.artifactId);
        return validatedSnapshot;
      });
      return result;
    },

    setAvailability(input) {
      const updated = transaction(db, () => {
        const row = db.query('SELECT * FROM documents WHERE id=?').get(input.documentId);
        if (!row) return fail(appError('document_not_found', 'input', 'Document 不存在。'));
        const current = documentSnapshot(row);
        if (input.status === 'unavailable' && (!input.reason || input.reason.length > 1024)) {
          return fail(appError('invalid_input', 'input', '不可用原因无效。'));
        }
        const meta = object(readJson((row as { metadata_json: string }).metadata_json, 'document_metadata'), 'document_metadata');
        const reason = input.status === 'available' ? null : input.reason;
        if (current.status === input.status && current.unavailableReason === reason) return ok(current);
        db.query('UPDATE documents SET status=?,metadata_json=?,updated_at=? WHERE id=?')
          .run(input.status, asJson({ ...meta, unavailableReason: reason }), input.at, input.documentId);
        return ok(documentSnapshot(db.query('SELECT * FROM documents WHERE id=?').get(input.documentId)));
      });
      return updated.ok ? updated.data : updated;
    },

    hide(documentId, at) {
      const hidden = transaction(db, () => {
        const row = db.query('SELECT hidden_at FROM documents WHERE id=?').get(documentId) as { hidden_at: string | null } | null;
        if (!row) return fail(appError('document_not_found', 'input', 'Invoice not found.'));
        if (row.hidden_at !== null) return ok({ documentId, affectedChatCount: 0 });
        const active = db.query(`SELECT run.session_id,run.scope_json,run.config_json,job.document_id AS job_document_id
          FROM runs run LEFT JOIN jobs job ON job.id=run.job_id
          WHERE run.kind IN ('agent','subagent') AND run.status IN ('created','running')`).all() as DocumentRunAssociation[];
        const materialSessions = new Set(sessionsUsingDocument(db, documentId));
        if (active.some((run) => materialSessions.has(run.session_id))) {
          return fail(appError('document_busy', 'runtime', 'Wait for the active response or stop it before removing this invoice.', true));
        }
        if (!activeWorkspaceCanAdvance(db, 'active_document_id', documentId)) return fail(appError('state_conflict', 'input', 'Workspace revision 已到上限。'));
        const affectedSessionIds = blockSessionsUsingDocument(db, documentId, at);
        db.query('UPDATE documents SET hidden_at=?,updated_at=? WHERE id=?').run(at, at, documentId);
        db.query(`UPDATE workspace SET active_document_id=NULL,active_job_id=NULL,active_view='original',
          selection_json=NULL,revision=revision+1,updated_at=? WHERE id=1 AND active_document_id=?`).run(at, documentId);
        return ok({ documentId, affectedChatCount: affectedSessionIds.length });
      });
      return hidden.ok ? hidden.data : hidden;
    },

    unhide(documentId, at) {
      const restored = transaction(db, () => {
        const row = db.query('SELECT hidden_at FROM documents WHERE id=?').get(documentId) as { hidden_at: string | null } | null;
        if (!row) return fail(appError('document_not_found', 'input', 'Invoice not found.'));
        if (row.hidden_at !== null) db.query('UPDATE documents SET hidden_at=NULL,updated_at=? WHERE id=?').run(at, documentId);
        return ok(documentSnapshot(db.query('SELECT * FROM documents WHERE id=?').get(documentId)));
      });
      return restored.ok ? restored.data : restored;
    },
  };
}

function readJob(db: Database, jobId: DbId): JobSnapshot | null {
  const row = db.query(`SELECT job.*,document.version AS document_version FROM jobs job
    JOIN documents document ON document.id=job.document_id WHERE job.id=?`).get(jobId) as {
      id: number; document_id: number; document_version: string; goal: string; status: string; status_reason: string | null;
      current_candidate_id: number | null; accepted_candidate_id: number | null; created_at: string; updated_at: string;
    } | null;
  if (!row) return null;
  if (!Number.isSafeInteger(row.id) || !Number.isSafeInteger(row.document_id) || typeof row.document_version !== 'string'
    || typeof row.goal !== 'string' || !['pending', 'running', 'waiting', 'completed', 'failed', 'cancelled'].includes(row.status)
    || (row.status_reason !== null && typeof row.status_reason !== 'string')
    || (row.current_candidate_id !== null && !Number.isSafeInteger(row.current_candidate_id))
    || (row.accepted_candidate_id !== null && !Number.isSafeInteger(row.accepted_candidate_id))
    || typeof row.created_at !== 'string' || typeof row.updated_at !== 'string') throw new Error('invalid_job_row');
  return {
    jobId: row.id, documentRef: DocumentRefSchema.parse({ id: row.document_id, version: row.document_version }), goal: row.goal,
    status: row.status as JobSnapshot['status'], reason: row.status_reason,
    currentCandidateId: row.current_candidate_id, acceptedCandidateId: row.accepted_candidate_id,
    createdAt: row.created_at, updatedAt: row.updated_at,
  };
}

type WorkspaceRow = { active_document_id: number | null; active_job_id: number | null; active_session_id: number | null;
  active_view: string; selection_json: string | null; revision: number; updated_at: string };

function workspaceSnapshot(db: Database, row: unknown, at: string): WorkspaceSnapshot {
  const record = row as WorkspaceRow | null;
  if (!record || !Number.isSafeInteger(record.revision) || record.revision < 0
    || !['original', 'parsed', 'candidate'].includes(record.active_view) || typeof record.updated_at !== 'string'
    || record.active_job_id !== null && record.active_document_id === null
    || [record.active_document_id, record.active_job_id, record.active_session_id].some(id => id !== null && (!Number.isSafeInteger(id) || id < 1))) {
    throw new Error('invalid_workspace_row');
  }
  const invalidReferences: string[] = [];
  const selection = record.selection_json === null ? null : WorkspaceSelectionSchema.parse(readJson(record.selection_json, 'workspace_selection'));
  let documentRef: WorkspaceSnapshot['documentRef'] = null;
  if (record.active_document_id !== null) {
    const document = db.query('SELECT id,version,status,hidden_at FROM documents WHERE id=?').get(record.active_document_id) as { id: number; version: string; status: string; hidden_at: string | null } | null;
    if (document) {
      documentRef = DocumentRefSchema.parse({ id: document.id, version: document.version });
      if (document.hidden_at !== null) invalidReferences.push('document_hidden');
      if (document.status !== 'available') invalidReferences.push('document_unavailable');
    }
    else invalidReferences.push('document_missing');
  }
  let jobId: DbId | null = record.active_document_id !== null && documentRef === null ? null : record.active_job_id;
  let candidateRef: WorkspaceSnapshot['candidateRef'] = null;
  if (record.active_job_id !== null && documentRef !== null) {
    const job = db.query('SELECT id,document_id,current_candidate_id,hidden_at FROM jobs WHERE id=?').get(record.active_job_id) as {
      id: number; document_id: number; current_candidate_id: number | null; hidden_at: string | null;
    } | null;
    if (!job) {
      invalidReferences.push('job_missing');
      jobId = null;
    } else if (job.hidden_at !== null) {
      invalidReferences.push('job_hidden');
      jobId = null;
    } else if (job.document_id !== record.active_document_id) {
      invalidReferences.push('job_document_mismatch');
      jobId = null;
    } else if (job.current_candidate_id !== null) {
      const candidate = db.query('SELECT id,sequence,job_id FROM invoice_candidates WHERE id=?').get(job.current_candidate_id) as {
        id: number; sequence: number; job_id: number;
      } | null;
      if (candidate && candidate.job_id === job.id) candidateRef = { id: candidate.id, sequence: candidate.sequence };
      else throw new Error('candidate_authority_mismatch');
    }
  }
  let sessionId: DbId | null = record.active_session_id;
  if (record.active_session_id !== null) {
    const session = db.query('SELECT * FROM sessions WHERE id=?').get(record.active_session_id);
    const facts = session ? readSessionRow(db, session) : null;
    if (!facts || facts.status !== 'active' || (session as { hidden_at: string | null }).hidden_at !== null || facts.deletePending
      || db.query("SELECT 1 FROM runs WHERE kind='subagent' AND session_id=?").get(record.active_session_id)) {
      invalidReferences.push('session_unavailable');
      sessionId = null;
    }
  }
  const sequences = db.query("SELECT operation_ref FROM business_events WHERE type='task_started' AND operation_ref LIKE 'workspace:1:start-task:%'")
    .all() as Array<{ operation_ref: string }>;
  const nextTaskSequence = sequences.reduce((max, item) => {
    const match = /^workspace:1:start-task:([1-9]\d*)$/.exec(item.operation_ref);
    const sequence = match ? Number(match[1]) : 0;
    return Number.isSafeInteger(sequence) ? Math.max(max, sequence) : max;
  }, 0) + 1;
  if (!Number.isSafeInteger(nextTaskSequence)) throw new Error('task_sequence_exhausted');
  return {
    documentRef, jobId, sessionId, candidateRef, activeView: record.active_view as WorkspaceSnapshot['activeView'],
    selection, revision: record.revision, updatedAt: record.updated_at || at, invalidReferences, nextTaskSequence,
  };
}

function workspaceCandidate(db: Database, workspace: Pick<WorkspaceSnapshot, 'candidateRef' | 'jobId'>): WorkspaceInput['candidate'] {
  if (!workspace.candidateRef) return null;
  const row = queryCandidateRow(db, workspace.candidateRef.id, workspace.jobId ?? undefined);
  if (!row) throw new Error('candidate_authority_missing');
  const candidate = candidateSnapshot(db, row).snapshot;
  if (candidate.jobId !== workspace.jobId || candidate.sequence !== workspace.candidateRef.sequence) throw new Error('candidate_authority_mismatch');
  return { id: candidate.candidateId, sequence: candidate.sequence, fields: candidate.fields, lines: candidate.lines, issues: candidate.issues };
}

function verifyWorkspaceSnapshot(db: Database, workspace: WorkspaceSnapshot, verify: WorkspaceVerifier): Result<WorkspaceVerification> {
  const candidate = workspaceCandidate(db, workspace);
  const verified = verify({ documentRef: workspace.documentRef, jobId: workspace.jobId,
    candidateRef: workspace.candidateRef, candidate, selection: workspace.selection });
  return verified.ok ? ok({ ...verified.data,
    invalidReferences: [...new Set([...workspace.invalidReferences, ...verified.data.invalidReferences])] }) : verified;
}

function revisionCanAdvance(revision: number): boolean { return Number.isSafeInteger(revision + 1); }
function activeWorkspaceCanAdvance(db: Database, field: 'active_document_id' | 'active_job_id' | 'active_session_id', id: DbId): boolean {
  const row = db.query(`SELECT revision FROM workspace WHERE id=1 AND ${field}=?`).get(id) as { revision: number } | null;
  return !row || revisionCanAdvance(row.revision);
}
function corruptWorkspace<T>(): Result<T> { return fail(appError('storage_corrupt', 'storage', 'Workspace 持久事实损坏。')); }
function workspaceReadFailure<T>(error: unknown): Result<T> {
  return error instanceof Error && (error.name === 'SQLiteError' || /closed database|database is closed|no such table/i.test(error.message))
    ? fail(appError('storage_read_failed', 'storage', 'Workspace 事实暂时无法读取。', true)) : corruptWorkspace<T>();
}

function ensureWorkspace(db: Database, at: string): unknown {
  db.query(`INSERT INTO workspace(id,active_view,selection_json,revision,created_at,updated_at)
    VALUES (1,'original',NULL,0,?,?) ON CONFLICT(id) DO NOTHING`).run(at, at);
  return db.query('SELECT * FROM workspace WHERE id=1').get();
}

export function createWorkspaceRepository(db: Database): WorkspaceRepository {
  return {
    read(at, verify) {
      try { return db.transaction(() => {
        const workspace = workspaceSnapshot(db, ensureWorkspace(db, at), at);
        // Even an unverified revision read must reject malformed candidate authority.
        workspaceCandidate(db, workspace);
        if (!verify) return ok(workspace);
        const verified = verifyWorkspaceSnapshot(db, workspace, verify);
        return verified.ok ? ok({ ...workspace, invalidReferences: verified.data.invalidReferences }) : verified;
      }).immediate(); } catch (error) { return workspaceReadFailure<WorkspaceSnapshot>(error); }
    },

    update(input, verify) {
      if (typeof verify !== 'function') return fail(appError('workspace_unavailable', 'storage', 'Workspace verifier is unavailable.', true));
      const changed = transaction(db, () => {
        const row = ensureWorkspace(db, input.at) as WorkspaceRow;
        if (row.revision !== input.expectedRevision) return fail(appError('state_conflict', 'input', 'Workspace 已变化，请重新读取。', true));
        let current: WorkspaceSnapshot;
        try { current = workspaceSnapshot(db, row, input.at); workspaceCandidate(db, current); }
        catch (error) { return workspaceReadFailure<WorkspaceSnapshot>(error); }
        let documentId = row.active_document_id;
        let jobId = row.active_job_id;
        let sessionId = row.active_session_id;
        let activeView = row.active_view as WorkspaceSnapshot['activeView'];
        let selection = current.selection;
        const change = input.change;
        if (change.kind === 'document') {
          if (change.documentId !== null && !db.query('SELECT id FROM documents WHERE id=? AND hidden_at IS NULL').get(change.documentId)) {
            return fail(appError('document_not_found', 'input', 'Invoice is no longer in the workspace.'));
          }
          if (documentId !== change.documentId) {
            documentId = change.documentId;
            jobId = null;
            selection = null;
            activeView = 'original';
          }
        } else if (change.kind === 'job') {
          const job = readJob(db, change.jobId);
          const visible = db.query('SELECT hidden_at FROM jobs WHERE id=?').get(change.jobId) as { hidden_at: string | null } | null;
          if (!job || visible?.hidden_at !== null) return fail(appError('job_not_found', 'input', 'Job 不存在。'));
          if (!db.query('SELECT id FROM documents WHERE id=? AND hidden_at IS NULL').get(job.documentRef.id)) {
            return fail(appError('input_unavailable', 'input', 'This invoice is available only in Processing History.'));
          }
          if (jobId !== change.jobId || documentId !== job.documentRef.id) {
            if (documentId !== job.documentRef.id || selection?.target === 'candidate') selection = null;
            jobId = change.jobId;
            documentId = job.documentRef.id;
            activeView = 'original';
          }
        } else if (change.kind === 'session') {
          if (change.sessionId !== null) {
            if (db.query("SELECT 1 FROM runs WHERE kind='subagent' AND session_id=?").get(change.sessionId))
              return fail(appError('subagent_origin_invalid', 'runtime', 'Child Sessions cannot become the current chat.'));
            const session = db.query('SELECT * FROM sessions WHERE id=? AND hidden_at IS NULL').get(change.sessionId);
            const facts = session ? readSessionRow(db, session) : null;
            if (!facts || facts.status !== 'active' || facts.deletePending) return fail(appError('session_not_found', 'input', '可用 Session 不存在。'));
          }
          sessionId = change.sessionId;
        } else if (change.kind === 'view') {
          activeView = change.view;
        } else {
          const parsed = change.selection === null ? null : WorkspaceSelectionSchema.safeParse(change.selection);
          if (parsed !== null && !parsed.success) return fail(appError('selection_invalid', 'input', '选择定位无效。'));
          selection = parsed?.data ?? null;
        }
        const proposedRow = { ...row, active_document_id: documentId, active_job_id: jobId, active_session_id: sessionId,
          active_view: activeView, selection_json: selection === null ? null : asJson(selection) };
        const proposed = workspaceSnapshot(db, proposedRow, input.at);
        const verified = verifyWorkspaceSnapshot(db, proposed, verify);
        if (!verified.ok) return verified;
        const valid = requireValidWorkspace(verified.data);
        if (!valid.ok) return valid;
        if (documentId === row.active_document_id && jobId === row.active_job_id
          && sessionId === row.active_session_id && activeView === row.active_view && sameWorkspaceSelection(selection, current.selection)) {
          return ok(proposed);
        }
        if (!revisionCanAdvance(row.revision)) return fail(appError('state_conflict', 'input', 'Workspace revision 已到上限。'));
        const updated = db.query(`UPDATE workspace SET active_document_id=?,active_job_id=?,active_session_id=?,
          active_view=?,selection_json=?,revision=revision+1,updated_at=? WHERE id=1 AND revision=?`)
          .run(documentId, jobId, sessionId, activeView, proposedRow.selection_json, input.at, input.expectedRevision).changes;
        if (updated !== 1) return fail(appError('state_conflict', 'input', 'Workspace 已变化，请重新读取。', true));
        const saved = workspaceSnapshot(db, db.query('SELECT * FROM workspace WHERE id=1').get(), input.at);
        const final = verifyWorkspaceSnapshot(db, saved, verify);
        if (!final.ok) throw new Error('workspace_projection_failed');
        const admitted = requireValidWorkspace(final.data);
        if (!admitted.ok) throw new Error('workspace_projection_failed');
        return ok({ ...saved, invalidReferences: final.data.invalidReferences });
      });
      return changed.ok ? changed.data : changed;
    },

    restore(input, verify) {
      if (typeof verify !== 'function') return fail(appError('workspace_unavailable', 'storage', 'Workspace verifier is unavailable.', true));
      const restored = transaction(db, () => {
        const row = ensureWorkspace(db, input.at) as WorkspaceRow;
        if (row.revision !== input.expectedRevision) return fail(appError('state_conflict', 'input', 'Workspace 已变化，请重新读取。', true));
        let current: WorkspaceSnapshot, verified: Result<WorkspaceVerification>;
        try { current = workspaceSnapshot(db, row, input.at); verified = verifyWorkspaceSnapshot(db, current, verify); }
        catch (error) { return workspaceReadFailure<WorkspaceRestoreResult>(error); }
        if (!verified.ok) return verified;
        const invalid = new Set(verified.data.invalidReferences);
        const definiteDocument = ['document_missing', 'document_hidden', 'document_version_mismatch', 'artifact_missing_or_invalid'].some(reason => invalid.has(reason));
        const definiteJob = ['job_missing', 'job_hidden', 'job_document_mismatch'].some(reason => invalid.has(reason));
        const supported = new Set(['document_unavailable', 'session_unavailable', 'document_missing', 'document_hidden', 'document_version_mismatch',
          'artifact_missing_or_invalid', 'job_missing', 'job_hidden', 'job_document_mismatch', 'selection_target_mismatch',
          'selection_version_mismatch', 'selection_location_missing', 'selection_unsupported']);
        if ([...invalid].some(reason => !supported.has(reason))) return fail(appError('storage_corrupt', 'storage', 'Workspace 引用无法安全恢复。'));
        let documentId = row.active_document_id, jobId = row.active_job_id, sessionId = row.active_session_id;
        let selection = current.selection, activeView = row.active_view;
        const clearedReferences: string[] = [];
        if (definiteDocument) {
          documentId = null; jobId = null; selection = null; activeView = 'original';
          clearedReferences.push(...[...invalid].filter(reason => ['document_missing', 'document_hidden', 'document_version_mismatch', 'artifact_missing_or_invalid'].includes(reason)));
        } else {
          if (definiteJob) {
            jobId = null;
            if (selection?.target === 'candidate') selection = null;
            clearedReferences.push(...[...invalid].filter(reason => reason.startsWith('job_')));
          }
          if ([...invalid].some(reason => reason.startsWith('selection_'))) {
            selection = null;
            clearedReferences.push(...[...invalid].filter(reason => reason.startsWith('selection_')));
          }
        }
        if (invalid.has('session_unavailable')) { sessionId = null; clearedReferences.push('session_unavailable'); }
        const changed = documentId !== row.active_document_id || jobId !== row.active_job_id || sessionId !== row.active_session_id
          || activeView !== row.active_view || !sameWorkspaceSelection(selection, current.selection);
        if (changed && !revisionCanAdvance(row.revision)) return fail(appError('state_conflict', 'input', 'Workspace revision 已到上限。'));
        const material = verified.data.material;
        if (!definiteDocument && material?.kind === 'valid' && material.document.status === 'unavailable') {
          const repaired = createDocumentRepository(db).setAvailability({ documentId: material.document.documentRef.id,
            status: 'available', reason: null, at: input.at });
          if (!repaired.ok) throw new Error('workspace_material_repair_failed');
        }
        if (changed) {
          const count = db.query(`UPDATE workspace SET active_document_id=?,active_job_id=?,active_session_id=?,active_view=?,
            selection_json=?,revision=revision+1,updated_at=? WHERE id=1 AND revision=?`)
            .run(documentId, jobId, sessionId, activeView, selection === null ? null : asJson(selection), input.at, input.expectedRevision).changes;
          if (count !== 1) throw new Error('workspace_restore_cas_failed');
        }
        const workspace = workspaceSnapshot(db, db.query('SELECT * FROM workspace WHERE id=1').get(), input.at);
        const final = verifyWorkspaceSnapshot(db, workspace, verify);
        if (!final.ok || final.data.invalidReferences.length) throw new Error('workspace_restore_projection_failed');
        return ok({ workspace: { ...workspace, invalidReferences: final.data.invalidReferences }, clearedReferences });
      });
      return restored.ok ? restored.data : restored;
    },

    selectCandidate(input) {
      const selected = transaction(db, () => {
        const workspace = ensureWorkspace(db, input.at) as WorkspaceRow;
        const operationRef = `job:${input.jobId}:select:${input.expectedRevision}:from:${input.expectedCandidateId ?? 'none'}:to:${input.candidateId}`;
        const previous = db.query("SELECT job_id,candidate_id FROM business_events WHERE type='candidate_selected' AND operation_ref=? AND result='succeeded'")
          .get(operationRef) as { job_id: number | null; candidate_id: number | null } | null;
        if (previous) {
          if (previous.job_id !== input.jobId || previous.candidate_id !== input.candidateId) throw new Error('selection_operation_mismatch');
          return ok({ jobId: input.jobId, candidateId: input.candidateId, workspace: workspaceSnapshot(db, workspace, input.at) });
        }
        if (workspace.revision !== input.expectedRevision) {
          return fail(appError('state_conflict', 'input', 'Workspace 已变化，请重新读取。', true));
        }
        const job = db.query('SELECT document_id,current_candidate_id,status FROM jobs WHERE id=?').get(input.jobId) as {
          document_id: number; current_candidate_id: number | null; status: string;
        } | null;
        if (!job) return fail(appError('job_not_found', 'input', 'Job 不存在。'));
        if (!db.query('SELECT id FROM documents WHERE id=? AND hidden_at IS NULL').get(job.document_id)) {
          return fail(appError('input_unavailable', 'input', 'This invoice is available only for review.'));
        }
        if (job.current_candidate_id !== input.expectedCandidateId) {
          return fail(appError('state_conflict', 'input', 'Job 当前候选已变化，请重新读取。', true));
        }
        const candidate = db.query('SELECT status FROM invoice_candidates WHERE id=? AND job_id=?')
          .get(input.candidateId, input.jobId) as { status: string } | null;
        if (!candidate) return fail(appError('candidate_not_found', 'input', '此 Job 下不存在该 Candidate。'));
        if (!['generated', 'rejected'].includes(candidate.status)) return fail(appError('candidate_not_selectable', 'input', '只有未接受 Candidate 可以选择。'));
        if (job.current_candidate_id === input.candidateId) {
          return ok({ jobId: input.jobId, candidateId: input.candidateId, workspace: workspaceSnapshot(db, workspace, input.at) });
        }
        if (job.status === 'completed') return fail(appError('job_completed', 'input', '已完成 Job 不能更换候选。'));
        if (job.status === 'running') return fail(appError('state_conflict', 'runtime', 'Job 仍在运行，暂时不能选择候选。', true));
        if (!executionReleased(db, input.jobId)) return fail(appError('state_conflict', 'runtime', 'Job 仍有未停止或未收尾的执行。', true));
        if (workspace.active_job_id === input.jobId && !revisionCanAdvance(workspace.revision)) {
          return fail(appError('state_conflict', 'input', 'Workspace revision 已到上限。'));
        }
        const changedJob = db.query('UPDATE jobs SET current_candidate_id=?,updated_at=? WHERE id=? AND current_candidate_id IS ?')
          .run(input.candidateId, input.at, input.jobId, input.expectedCandidateId).changes;
        if (changedJob !== 1) return fail(appError('state_conflict', 'input', 'Job 当前候选已变化，请重新读取。', true));
        if (workspace.active_job_id === input.jobId) {
          const changedWorkspace = db.query(`UPDATE workspace SET selection_json=NULL,revision=revision+1,updated_at=?
            WHERE id=1 AND revision=?`).run(input.at, input.expectedRevision).changes;
          if (changedWorkspace !== 1) throw new Error('workspace_selection_cas_failed');
        }
        db.query(`INSERT INTO business_events(type,occurred_at,actor_source,operation_ref,document_id,job_id,candidate_id,result,safe_summary)
          VALUES ('candidate_selected',?,'user',?,?,?,?,'succeeded','Candidate selected')`)
          .run(input.at, operationRef, job.document_id, input.jobId, input.candidateId);
        const currentWorkspace = db.query('SELECT * FROM workspace WHERE id=1').get();
        return ok({ jobId: input.jobId, candidateId: input.candidateId, workspace: workspaceSnapshot(db, currentWorkspace, input.at) });
      });
      if (!selected.ok) return selected;
      return selected.data;
    },
  };
}

function readTaskInput(value: unknown): StartTaskRecord {
  const record = exactRecord(readJson(typeof value === 'string' ? value : asJson(value), 'job_input'),
    'job_input', ['version', 'clientSequence', 'expectedRevision', 'documentRef', 'goal']);
  if (record.version !== 1 || !Number.isSafeInteger(record.clientSequence) || Number(record.clientSequence) < 1
    || !Number.isSafeInteger(record.expectedRevision) || Number(record.expectedRevision) < 0
    || typeof record.goal !== 'string') throw new Error('invalid_job_input');
  return { clientSequence: Number(record.clientSequence), expectedRevision: Number(record.expectedRevision),
    documentRef: DocumentRefSchema.parse(record.documentRef), goal: record.goal, at: '' };
}

function insertInvoiceJob(db: Database, input: { documentRef: DocumentRef; goal: string; inputJson: unknown; at: string }): DbId {
  const inserted = db.query("INSERT INTO jobs(document_id,goal,input_json,status,created_at,updated_at) VALUES (?,?,?,'pending',?,?)")
    .run(input.documentRef.id, input.goal, asJson(input.inputJson), input.at, input.at);
  const jobId = Number(inserted.lastInsertRowid);
  if (!Number.isSafeInteger(jobId) || jobId <= 0) throw new Error('unsafe_job_id');
  return jobId;
}

function recordJobStarted(db: Database, input: { jobId: DbId; documentId: DbId; operationRef: string; at: string; actor: 'user' | 'system' }): void {
  db.query("INSERT INTO business_events(type,occurred_at,actor_source,operation_ref,document_id,job_id,result,safe_summary) VALUES ('task_started',?,?,?,?,?,'succeeded','Task started')")
    .run(input.at, input.actor, input.operationRef, input.documentId, input.jobId);
}

export function createJobRepository(db: Database): JobRepository {
  const operationRef = (sequence: DbId) => `workspace:1:start-task:${sequence}`;
  const taskResult = (jobId: DbId, at: string): TaskOperation => {
    const job = readJob(db, jobId);
    if (!job) throw new Error('job_not_found');
    const workspace = workspaceSnapshot(db, db.query('SELECT * FROM workspace WHERE id=1').get(), at);
    return { job, workspace };
  };

  return {
    get(jobId) {
      try {
        const job = readJob(db, jobId);
        return job ? ok(job) : fail(appError('job_not_found', 'input', 'Job 不存在。'));
      } catch {
        return fail(appError('storage_corrupt', 'storage', 'Job 事实无法读取。'));
      }
    },

    prepareInvoiceWorkItem(input) {
      const prepared = transaction(db, () => {
        if (![input.workId, input.itemId].every(value => Number.isSafeInteger(value) && value > 0)
          || !Number.isSafeInteger(input.expectedRevision) || input.expectedRevision < 0
          || !Number.isFinite(Date.parse(input.at))) return fail(appError('input_invalid', 'input', 'Invoice job preparation is invalid.'));
        const owner = db.query('SELECT i.document_id,i.document_version,i.revision,i.disposition,i.job_id,'
          + 'w.status work_status,w.revision work_revision FROM invoice_work_items i JOIN invoice_works w ON w.id=i.work_id '
          + 'WHERE i.work_id=? AND i.id=?').get(input.workId, input.itemId) as {
            document_id: number; document_version: string; revision: number; disposition: string; job_id: number | null;
            work_status: string; work_revision: number;
          } | null;
        if (!owner) return fail(appError('invoice_work_item_not_found', 'input', 'Invoice work item does not exist.'));
        const reference = 'invoice-work:' + input.workId + ':item:' + input.itemId + ':prepare';
        const prior = db.query("SELECT job_id FROM business_events WHERE type='task_started' AND operation_ref=?")
          .get(reference) as { job_id: number | null } | null;
        if (prior) {
          const original = prior.job_id === null ? null : readJob(db, prior.job_id);
          if (!original || original.documentRef.id !== owner.document_id || original.documentRef.version !== owner.document_version
            || owner.job_id !== original.jobId) throw new Error('invoice_work_job_receipt_conflict');
          const stored = db.query('SELECT input_json FROM jobs WHERE id=?').get(original.jobId) as { input_json: string };
          const facts = object(readJson(stored.input_json, 'invoice_work_job_input'), 'invoice_work_job_input');
          if (facts.version !== 2 || facts.workId !== input.workId || facts.itemId !== input.itemId)
            throw new Error('invoice_work_job_owner_conflict');
          return ok(original);
        }
        if (owner.work_status !== 'open' || owner.disposition !== 'unresolved' || owner.revision !== input.expectedRevision
          || !revisionCanAdvance(owner.revision) || !revisionCanAdvance(owner.work_revision))
          return fail(appError('state_conflict', 'input', 'Invoice work item changed before preparing its Job.'));
        const documentRef = DocumentRefSchema.parse({ id: owner.document_id, version: owner.document_version });
        const document = db.query('SELECT version,status,hidden_at FROM documents WHERE id=?')
          .get(documentRef.id) as { version: string; status: string; hidden_at: string | null } | null;
        if (!document || document.version !== documentRef.version) return fail(appError('document_not_found', 'input', 'Document version does not exist.'));
        if (document.status !== 'available' || document.hidden_at !== null)
          return fail(appError('input_unavailable', 'input', 'Invoice is unavailable for processing.', true));
        const goal = '持续整理当前发票，并准备人工复核。';
        const jobId = insertInvoiceJob(db, { documentRef, goal,
          inputJson: { version: 2, workId: input.workId, itemId: input.itemId, documentRef, goal }, at: input.at });
        if (db.query('UPDATE invoice_work_items SET job_id=?,candidate_id=NULL,candidate_sequence=NULL,revision=revision+1,updated_at=? WHERE work_id=? AND id=? AND revision=?')
          .run(jobId, input.at, input.workId, input.itemId, input.expectedRevision).changes !== 1) throw new Error('invoice_work_job_cas_failed');
        if (db.query('UPDATE invoice_works SET revision=revision+1,updated_at=? WHERE id=? AND revision=?')
          .run(input.at, input.workId, owner.work_revision).changes !== 1) throw new Error('invoice_work_job_work_cas_failed');
        recordJobStarted(db, { jobId, documentId: documentRef.id, operationRef: reference, at: input.at, actor: 'system' });
        const result = readJob(db, jobId);
        if (!result) throw new Error('invoice_work_job_missing');
        return ok(result);
      });
      return prepared.ok ? prepared.data : prepared;
    },

    list(input) {
      try {
        if (!Number.isSafeInteger(input.limit) || input.limit < 1 || input.limit > 100
          || input.beforeId !== undefined && (!Number.isSafeInteger(input.beforeId) || input.beforeId < 1)
          || input.documentId !== undefined && (!Number.isSafeInteger(input.documentId) || input.documentId < 1)) {
          return fail(appError('input_invalid', 'input', 'Job 分页参数无效。'));
        }
        const clauses = ['hidden_at IS NULL', input.documentId === undefined ? '' : 'document_id=?', input.beforeId === undefined ? '' : 'id<?'].filter(Boolean);
        const values = [input.documentId, input.beforeId].filter((value): value is number => value !== undefined);
        const query = `SELECT id FROM jobs${clauses.length ? ` WHERE ${clauses.join(' AND ')}` : ''} ORDER BY id DESC LIMIT ?`;
        const rows = db.query(query).all(...values, input.limit + 1) as Array<{ id: number }>;
        const items = rows.map((row) => {
          const job = readJob(db, row.id);
          if (!job) throw new Error('job_missing_from_list');
          return job;
        });
        const hasMore = items.length > input.limit;
        const page = hasMore ? items.slice(0, input.limit) : items;
        return ok({ items: page, nextBeforeId: hasMore ? page.at(-1)?.jobId ?? null : null });
      } catch {
        return fail(appError('storage_corrupt', 'storage', 'Job 列表无法读取。'));
      }
    },

    hide(jobId, at) {
      const hidden = transaction(db, () => {
        const row = db.query('SELECT hidden_at FROM jobs WHERE id=?').get(jobId) as { hidden_at: string | null } | null;
        if (!row) return fail(appError('job_not_found', 'input', 'Processing record not found.'));
        const job = readJob(db, jobId);
        if (!job) throw new Error('hidden_job_invalid');
        if (row.hidden_at !== null) return ok(job);
        const active = db.query("SELECT 1 FROM runs WHERE job_id=? AND status IN ('created','running') LIMIT 1").get(jobId);
        if (active) return fail(appError('run_state_invalid', 'runtime', 'Wait for the active response before deleting this processing record.'));
        if (!activeWorkspaceCanAdvance(db, 'active_job_id', jobId)) return fail(appError('state_conflict', 'input', 'Workspace revision 已到上限。'));
        db.query('UPDATE jobs SET hidden_at=? WHERE id=?').run(at, jobId);
        db.query("UPDATE workspace SET active_job_id=NULL,selection_json=NULL,active_view='original',revision=revision+1,updated_at=? WHERE id=1 AND active_job_id=?")
          .run(at, jobId);
        return ok(job);
      });
      return hidden.ok ? hidden.data : hidden;
    },

    queryOperation(clientSequence, at) {
      try {
        const event = db.query("SELECT job_id FROM business_events WHERE type='task_started' AND operation_ref=? AND result='succeeded'")
          .get(operationRef(clientSequence)) as { job_id: number | null } | null;
        if (!event || event.job_id === null) return ok(null);
        return ok(taskResult(event.job_id, at));
      } catch {
        return fail(appError('storage_corrupt', 'storage', 'Start Task 操作无法读取。'));
      }
    },

    create(input) {
      const created = transaction(db, () => {
        if (!Number.isSafeInteger(input.clientSequence) || input.clientSequence <= 0
          || !Number.isSafeInteger(input.expectedRevision) || input.expectedRevision < 0
          || input.goal !== input.goal.trim() || new TextEncoder().encode(input.goal).length < 1
          || new TextEncoder().encode(input.goal).length > 4096) {
          return fail(appError('invalid_input', 'input', 'Start Task 参数无效。'));
        }
        const expectedRef = DocumentRefSchema.safeParse(input.documentRef);
        if (!expectedRef.success) return fail(appError('invalid_input', 'input', 'Document 引用无效。'));
        const existing = db.query("SELECT job_id FROM business_events WHERE type='task_started' AND operation_ref=? AND result='succeeded'")
          .get(operationRef(input.clientSequence)) as { job_id: number | null } | null;
        if (existing) {
          const job = existing.job_id === null ? null : readJob(db, existing.job_id);
          if (!job) throw new Error('task_operation_missing_job');
          const storedRow = db.query('SELECT input_json FROM jobs WHERE id=?').get(job.jobId) as { input_json: string } | null;
          if (!storedRow) throw new Error('task_operation_missing_input');
          const stored = readTaskInput(storedRow.input_json);
          if (stored.clientSequence !== input.clientSequence || stored.expectedRevision !== input.expectedRevision
            || stored.documentRef.id !== input.documentRef.id || stored.documentRef.version !== input.documentRef.version
            || stored.goal !== input.goal) return fail(appError('state_conflict', 'input', '该客户端序号已用于不同的 Start Task 请求。'));
          return ok(taskResult(job.jobId, input.at));
        }
        const workspace = ensureWorkspace(db, input.at) as { active_document_id: number | null; active_job_id: number | null; revision: number };
        if (workspace.revision !== input.expectedRevision || workspace.active_document_id !== input.documentRef.id) {
          return fail(appError('state_conflict', 'input', 'Workspace 已变化，请重新读取。', true));
        }
        const document = db.query('SELECT version,status,hidden_at FROM documents WHERE id=?').get(input.documentRef.id) as { version: string; status: string; hidden_at: string | null } | null;
        if (!document || document.version !== input.documentRef.version) return fail(appError('document_not_found', 'input', 'Document 版本不存在。'));
        if (document.status !== 'available' || document.hidden_at !== null) return fail(appError('input_unavailable', 'input', 'Invoice is no longer available for processing.', true));
        if (!revisionCanAdvance(workspace.revision)) return fail(appError('state_conflict', 'input', 'Workspace revision 已到上限。'));
        const inputJson = { version: 1, clientSequence: input.clientSequence, expectedRevision: input.expectedRevision,
          documentRef: input.documentRef, goal: input.goal };
        const jobId = insertInvoiceJob(db, { documentRef: input.documentRef, goal: input.goal, inputJson, at: input.at });
        const updated = db.query(`UPDATE workspace SET active_job_id=?,active_view='original',selection_json=NULL,
          revision=revision+1,updated_at=? WHERE id=1 AND revision=?`).run(jobId, input.at, input.expectedRevision).changes;
        if (updated !== 1) throw new Error('workspace_task_cas_failed');
        recordJobStarted(db, { jobId, documentId: input.documentRef.id, operationRef: operationRef(input.clientSequence), at: input.at, actor: 'user' });
        return ok(taskResult(jobId, input.at));
      });
      return created.ok ? created.data : created;
    },
  };
}

function appendToolState(db: Database, events: RuntimeEventStore | undefined, toolCallId: DbId,
  type: 'tool_requested' | 'tool_started' | 'tool_succeeded' | 'tool_failed' | 'tool_cancelled', origin: 'live' | 'recovery' = 'live'): void {
  if (!events) return;
  const row = db.query('SELECT run_id,session_id,status,tool_name,requested_at,started_at,ended_at,result_json,cleanup_json FROM tool_calls WHERE id=?')
    .get(toolCallId) as { run_id: number; session_id: number; status: ToolCallStatus; tool_name: string; requested_at: string;
      started_at: string | null; ended_at: string | null; result_json: string | null; cleanup_json: string } | null;
  if (!row) throw new Error('event_tool_missing');
  const result = row.result_json === null ? null : object(readJson(row.result_json, 'tool_result'), 'tool_result');
  const cleanup = object(readJson(row.cleanup_json, 'tool_cleanup'), 'tool_cleanup');
  const error = result?.error === undefined ? null : object(result.error, 'tool_error');
  events.appendInTransaction({ runId: row.run_id, sessionId: row.session_id, toolCallId, type,
    occurredAt: (type === 'tool_requested' ? row.requested_at : type === 'tool_started' ? row.started_at : row.ended_at)!,
    dedupeKey: `tool:${toolCallId}:${type === 'tool_requested' ? 'requested' : type === 'tool_started' ? 'started' : 'terminal'}`,
    payload: { version: 1, status: row.status, origin, toolName: row.tool_name,
      stopped: typeof cleanup.stopped === 'boolean' ? cleanup.stopped : null,
      committedCandidateId: typeof result?.committedCandidateId === 'number' ? result.committedCandidateId : null,
      errorCode: typeof error?.code === 'string' ? error.code : null } });
}

function verifyChildToolParent(db: Database, context: ProductToolContext): Result<void> {
  const child = db.query("SELECT parent_run_id,origin_tool_call_id,session_id FROM runs WHERE id=? AND kind='subagent'")
    .get(context.runId) as { parent_run_id: number; origin_tool_call_id: number; session_id: number } | null;
  if (!child) return ok(undefined);
  const parent = db.query(`SELECT p.kind,p.status,p.cancel_requested_at,s.status AS session_status,s.metadata_json,t.status AS tool_status,h.unusable
    FROM runs p JOIN sessions s ON s.id=p.session_id JOIN tool_calls t ON t.id=? AND t.run_id=p.id
    LEFT JOIN session_native_history h ON h.session_id=s.id WHERE p.id=?`)
    .get(child.origin_tool_call_id, child.parent_run_id) as { kind: string; status: string; cancel_requested_at: string | null;
      session_status: string; metadata_json: string; tool_status: string; unusable: number | null } | null;
  if (child.session_id !== context.sessionId || !parent || parent.kind !== 'agent' || parent.status !== 'running'
    || parent.cancel_requested_at !== null || parent.session_status !== 'active' || parent.tool_status !== 'running' || parent.unusable !== 0
    || parseSessionModelUse(parent.metadata_json) || parseSessionMetadata(parent.metadata_json).delete_pending)
    return fail(appError('subagent_origin_invalid', 'runtime', 'Parent admission closed before child tool execution.'));
  return ok(undefined);
}
export function createToolCallRepository(db: Database, events?: RuntimeEventStore): ToolCallRepository {
  const writeTransaction = <T>(fn: () => T) => transaction(db, fn, events);
  const byId = (toolCallId: DbId) => readTransaction(db, () => {
    const row = db.query('SELECT * FROM tool_calls WHERE id=?').get(toolCallId);
    if (!row) return fail(appError('tool_call_not_found', 'input', 'ToolCall 不存在。'));
    return ok(toolCallSnapshot(db, row));
  });
  const trustedContext = (context: ProductToolContext): Result<string> => {
    const runtime = db.query<{ scope_json: string }, [number]>('SELECT scope_json FROM runs WHERE id=?').get(context.runId);
    if (runtime && [4, 5].includes(Number(object(readJson(runtime.scope_json, 'run_scope'), 'run_scope').version))) {
      const scope = verifyInvoiceWorkToolScope(db, context);
      return !scope.ok ? scope : scope.data.workingDirectory === null
        ? fail(appError('tool_access_denied', 'runtime', 'The phase has no working directory.')) : ok(scope.data.workingDirectory);
    }
    const permitted = verifyChildToolParent(db, context); if (!permitted.ok) return permitted;
    const permission = createSessionRepository(db).isModelUseBlocked(context.sessionId);
    if (!permission.ok) return permission;
    if (permission.data) return fail(appError('session_scope_revoked', 'session', 'Material access was revoked.'));
    const row = db.query(`SELECT run.kind,run.session_id,run.scope_json,run.config_json,run.status,session.status AS session_status,session.metadata_json
      FROM runs run JOIN sessions session ON session.id=run.session_id WHERE run.id=? AND run.kind IN ('agent','subagent')`)
      .get(context.runId) as { kind: RunRow['kind']; session_id: number; scope_json: string; config_json: string; status: string; session_status: string; metadata_json: string } | null;
    if (!row || row.session_id !== context.sessionId) return fail(appError('tool_access_denied', 'runtime', 'Native tool context does not match the Run.'));
    if (row.status !== 'running' || row.session_status !== 'active') return fail(appError('run_state_invalid', 'runtime', 'Native tools require an active Run.'));
    const scope = RunScopeSchema.parse(readJson(row.scope_json, 'run_scope'));
    if (stableJson(scope) !== stableJson(context.scope)) return fail(appError('tool_access_denied', 'runtime', 'Native context does not match the frozen Run.'));
    const config = validatedConfig(readJson(row.config_json, 'run_config'), row.kind);
    if (parseSessionModelUse(row.metadata_json)) return fail(appError('session_scope_revoked', 'session', 'Conversation material access has been revoked.'));
    if (typeof config.workingDirectory !== 'string') {
      return fail(appError('tool_access_denied', 'runtime', 'The Run has no trusted working directory.'));
    }
    return ok(config.workingDirectory);
  };
  return {
    request(input) {
      const requested = writeTransaction(() => {
      try {
        if (!Number.isSafeInteger(input.runId) || input.runId < 1 || !Number.isSafeInteger(input.sessionId) || input.sessionId < 1
          || typeof input.nativeToolCallId !== 'string' || input.nativeToolCallId.length < 1 || input.nativeToolCallId.length > 256
          || typeof input.toolName !== 'string' || input.toolName.length < 1 || input.toolName.length > MAX_TOOL_NAME_CHARS
          || input.toolVersion !== null && (typeof input.toolVersion !== 'string' || input.toolVersion.length < 1 || input.toolVersion.length > MAX_TOOL_VERSION_CHARS)
          || input.effect !== null && !ToolEffectSchema.safeParse(input.effect).success
          || (input.toolVersion === null) !== (input.effect === null)) return fail(appError('input_invalid', 'input', '原生 ToolCall 身份无效。'));
        if (input.context !== null && !ContextReferenceSchema.safeParse(input.context).success)
          return fail(appError('context_binding_unknown', 'runtime', 'ToolCall context reference is unavailable.'));
        const raw = JSON.stringify(input.rawArguments);
        if (raw === undefined || !NATIVE_TOOL_NAMES.includes(input.toolName as (typeof NATIVE_TOOL_NAMES)[number])
          && Buffer.byteLength(raw, 'utf8') > TOOL_CONFIG.payload.maxRawArgumentsBytes) return fail(appError('tool_result_too_large', 'input', 'ToolCall 参数超过记录上限。'));
        const owner = db.query<{ scope_json: string; session_id: number }, [number]>('SELECT scope_json,session_id FROM runs WHERE id=?').get(input.runId);
        const durable = owner && [4, 5].includes(Number(object(readJson(owner.scope_json, 'run_scope'), 'run_scope').version));
        if (!durable && input.invoiceWorkScope !== undefined) return fail(appError('tool_access_denied', 'runtime', 'AgentSession tools cannot claim an invoice Work phase.'));
        if (!durable) {
        const reader = createNativeOriginReader(db);
        const nativeCalls = (reader.history(input.sessionId)?.history.entries ?? []).flatMap(entry =>
          entry.type === 'message' && entry.message.role === 'assistant'
            ? entry.message.content.filter(block => block.type === 'toolCall' && block.id === input.nativeToolCallId).map(() => entry) : []);
        if (nativeCalls.length > 1) throw new NativeOriginFault();
        if (nativeCalls.length === 1) {
          const origin = reader.resolve(input.sessionId, nativeCalls[0]!.id);
          if (origin.originSessionId !== input.sessionId || origin.originRunId !== input.runId) throw new NativeOriginFault();
        }
        }
        const existing = db.query('SELECT * FROM tool_calls WHERE session_id=? AND native_tool_call_id=?')
          .get(input.sessionId, input.nativeToolCallId);
        if (existing) {
          const call = toolCallSnapshot(db, existing);
          const binding = durable ? db.query<{ scope_json: string }, [number]>('SELECT scope_json FROM invoice_work_tool_calls WHERE tool_call_id=?').get(call.toolCallId) : null;
          if (call.runId !== input.runId || call.toolName !== input.toolName || call.toolVersion !== input.toolVersion
            || call.effect !== input.effect || stableJson(call.args.raw) !== stableJson(input.rawArguments)
            || !sameContextReference(call.context, input.context)
            || durable && (!binding || stableJson(readJson(binding.scope_json, 'invoice_tool_scope')) !== stableJson(input.invoiceWorkScope))) {
            return fail(appError('state_conflict', 'runtime', '原生 ToolCall ID 已属于不同的执行请求。'));
          }
          return ok(call);
        }
        const run = db.query("SELECT session_id,status FROM runs WHERE id=? AND kind IN ('agent','subagent')").get(input.runId) as { session_id: number; status: string } | null;
        if (!run || run.session_id !== input.sessionId) return fail(appError('tool_access_denied', 'runtime', 'ToolCall 与可信 Agent Run 不匹配.'));
        if (durable) {
          if (input.context !== null || !input.invoiceWorkScope) return fail(appError('tool_access_denied', 'runtime', 'Durable tools require their original invoice phase scope.'));
          const verified = verifyInvoiceWorkToolScope(db, { runId: input.runId, sessionId: input.sessionId, scope: input.invoiceWorkScope });
          if (!verified.ok) return verified;
        }
        if (!durable) {
        try { readToolContext(db, { run_id: input.runId, session_id: input.sessionId,
          context_snapshot_id: input.context?.snapshotId ?? null, request_sequence: input.context?.requestSequence ?? null }); }
        catch (error) {
          if (error instanceof SQLiteError || error instanceof NativeOriginFault) throw error;
          return fail(appError('context_binding_unknown', 'runtime', 'ToolCall generating request could not be verified.'));
        }
        }
        if (!['created', 'running'].includes(run.status)) return fail(appError('run_state_invalid', 'runtime', 'Run 已停止接纳新的 ToolCall。'));
        const id = writeTransaction(() => {
          const inserted = db.query(`INSERT INTO tool_calls(run_id,session_id,native_tool_call_id,tool_name,tool_version,effect,args_json,
            delivery_json,cleanup_json,requested_at,context_snapshot_id,request_sequence) VALUES (?,?,?,?,?,?,?, ?,?,?,?,?)`)
            .run(input.runId, input.sessionId, input.nativeToolCallId, input.toolName, input.toolVersion, input.effect,
              JSON.stringify({ version: 1, raw: input.rawArguments, final: null }),
              JSON.stringify({ version: 1, state: 'not_attempted', messageObservedAt: null, includedInCallSequence: null,
                requestDispatchedAt: null, error: null }),
              JSON.stringify({ version: 1, stopReason: null, stopped: false, errors: [] }), input.requestedAt,
              input.context?.snapshotId ?? null, input.context?.requestSequence ?? null);
          if (durable) db.query('INSERT INTO invoice_work_tool_calls(tool_call_id,phase_id,scope_json) VALUES(?,?,?)')
            .run(Number(inserted.lastInsertRowid), input.invoiceWorkScope!.invoiceWork!.phaseId, JSON.stringify(input.invoiceWorkScope));
          const counted = db.query("UPDATE runs SET tool_call_count=tool_call_count+1 WHERE id=? AND status IN ('created','running')")
            .run(input.runId).changes;
          if (counted !== 1) throw new Error('tool_call_run_closed');
          appendToolState(db, events, Number(inserted.lastInsertRowid), 'tool_requested');
          return Number(inserted.lastInsertRowid);
        });
        if (!id.ok) return id;
        return byId(id.data);
      } catch (error) {
        if (error instanceof NativeOriginFault) return fail(error.error);
        return fail(databaseError('ToolCall 请求记录失败。'));
      }
      });
      return requested.ok ? requested.data : requested;
    },

    get(identity) {
      try {
        return readTransaction(db, () => {
        const row = db.query('SELECT * FROM tool_calls WHERE run_id=? AND session_id=? AND native_tool_call_id=?')
          .get(identity.runId, identity.sessionId, identity.nativeToolCallId);
        return row ? ok(toolCallSnapshot(db, row)) : fail(appError('tool_call_not_found', 'input', 'ToolCall 不存在。'));
        });
      } catch (error) {
        return evidenceReadFailure(error, 'ToolCall 事实无法读取。');
      }
    },

    getById(toolCallId) {
      try { return byId(toolCallId); }
      catch (error) { return evidenceReadFailure(error, 'ToolCall 事实无法读取。'); }
    },

    queryCandidateCommit(input) {
      try {
        return readTransaction(db, () => {
        const call = byId(input.toolCallId);
        if (!call.ok) return call;
        if (call.data.runId !== input.runId || call.data.sessionId !== input.sessionId) {
          return fail(appError('state_conflict', 'runtime', 'Candidate commit query does not match the original ToolCall.'));
        }
        const row = db.query(`SELECT candidate.id FROM invoice_candidates candidate
          JOIN tool_calls tool ON tool.id=candidate.tool_call_id JOIN runs run ON run.id=tool.run_id
          WHERE tool.id=? AND tool.run_id=? AND tool.session_id=? AND candidate.run_id=run.id AND run.session_id=tool.session_id`)
          .get(input.toolCallId, input.runId, input.sessionId) as { id: number } | null;
        if (!row) return ok(null);
        const { snapshot } = candidateSnapshot(db, queryCandidateRow(db, row.id));
        return ok({ candidateId: snapshot.candidateId, jobId: snapshot.jobId, sequence: snapshot.sequence,
          issueCount: snapshot.issueCount, checks: snapshot.checks });
        });
      } catch (error) { return evidenceReadFailure(error, 'Candidate commit could not be verified.'); }
    },

    observationCutoff() {
      try { return ok((db.query('SELECT COALESCE(MAX(id),0) AS cutoff FROM tool_calls').get() as { cutoff: number }).cutoff); }
      catch { return fail(appError('storage_corrupt', 'storage', 'Observation cutoff could not be read.')); }
    },

    recentStarted(input) {
      try {
        return readTransaction(db, () => {
        const rows = db.query(`SELECT tool.* FROM tool_calls tool JOIN runs run ON run.id=tool.run_id
          WHERE tool.started_at IS NOT NULL AND tool.id<=? AND (
            tool.runtime_observation_json IS NOT NULL AND json_extract(tool.runtime_observation_json,'$.groupKey')=?
            OR tool.runtime_observation_json IS NULL AND EXISTS (
              SELECT 1 FROM json_each(run.config_json,'$.runtimeStrategy.calibration.groups') strategy
              WHERE json_extract(strategy.value,'$.groupKey')=? AND json_extract(strategy.value,'$.toolName')=tool.tool_name
              AND json_extract(strategy.value,'$.toolVersion')=tool.tool_version))
          ORDER BY tool.id DESC LIMIT ?`).all(input.cutoff, input.groupKey, input.groupKey, TOOL_CONFIG.statistics.maxAttempts);
        return ok(toolCallSnapshots(db, rows));
        });
      } catch (error) { return evidenceReadFailure(error, 'Runtime observations could not be read.'); }
    },

    recentObservations(input) {
      try {
        return readTransaction(db, () => {
        return ok(toolCallSnapshots(db, db.query(`SELECT * FROM tool_calls WHERE runtime_observation_json IS NOT NULL
          AND json_extract(runtime_observation_json,'$.groupKey')=? AND id<=? ORDER BY id DESC LIMIT ?`)
          .all(input.groupKey, input.cutoff, TOOL_CONFIG.statistics.maxAttempts)));
        });
      } catch (error) { return evidenceReadFailure(error, 'Runtime experience could not be read.'); }
    },

    verifyUse(context) {
      try {
        const runtime = db.query<{ scope_json: string }, [number]>('SELECT scope_json FROM runs WHERE id=?').get(context.runId);
        if (runtime && [4, 5].includes(Number(object(readJson(runtime.scope_json, 'run_scope'), 'run_scope').version))) {
          const verified = verifyInvoiceWorkToolScope(db, context);
          return verified.ok ? ok(undefined) : verified;
        }
        const permitted = verifyChildToolParent(db, context); if (!permitted.ok) return permitted;
        const row = db.query(`SELECT run.session_id,run.scope_json,run.status,run.cancel_requested_at,
          session.status AS session_status,session.metadata_json FROM runs run JOIN sessions session ON session.id=run.session_id
          WHERE run.id=? AND run.kind IN ('agent','subagent')`).get(context.runId) as {
            session_id: number; scope_json: string; status: string; cancel_requested_at: string | null;
            session_status: string; metadata_json: string;
          } | null;
        if (!row || row.session_id !== context.sessionId
          || stableJson(RunScopeSchema.parse(readJson(row.scope_json, 'run_scope'))) !== stableJson(context.scope)) {
          return fail(appError('tool_access_denied', 'runtime', 'Tool context does not match the frozen Run.'));
        }
        if (row.status !== 'running' || row.session_status !== 'active') return fail(appError('run_state_invalid', 'runtime', 'Tool execution requires an active Run.'));
        if (row.cancel_requested_at !== null) return fail(appError('agent_cancelled', 'runtime', 'Run cancellation was requested.'));
        if (parseSessionModelUse(row.metadata_json)) return fail(appError('session_scope_revoked', 'session', 'Material access was revoked.'));
        return ok(undefined);
      } catch { return fail(appError('storage_corrupt', 'storage', 'The trusted Run context could not be verified.')); }
    },

    validateOutput(input) {
      try {
        return readTransaction(db, () => {
        const call = byId(input.toolCallId);
        if (!call.ok) return call;
        const run = db.query(`SELECT run.job_id,run.scope_json,job.document_id AS job_document_id FROM runs run
          LEFT JOIN jobs job ON job.id=run.job_id WHERE run.id=? AND run.session_id=?`).get(call.data.runId, call.data.sessionId) as
          { job_id: number | null; scope_json: string; job_document_id: number | null } | null;
        if (!run) return fail(appError('storage_corrupt', 'storage', 'Original output ownership could not be verified.'));
        const durable = [4, 5].includes(Number(object(readJson(run.scope_json, 'run_scope'), 'run_scope').version))
          ? db.query<{ scope_json: string; job_id: number; document_id: number }, [number]>(`SELECT t.scope_json,i.job_id,i.document_id
          FROM invoice_work_tool_calls t JOIN invoice_work_phases p ON p.id=t.phase_id
          JOIN invoice_work_items i ON i.id=p.item_id AND i.work_id=p.work_id WHERE t.tool_call_id=?`).get(input.toolCallId) : null;
        const scope = RunScopeSchema.parse(readJson(durable?.scope_json ?? run.scope_json, 'run_scope'));
        if (durable) {
          const verified = verifyInvoiceWorkToolScope(db, { runId: call.data.runId, sessionId: call.data.sessionId, scope });
          if (!verified.ok) return verified;
          run.job_id = durable.job_id; run.job_document_id = durable.document_id;
        }
        const args = call.data.args.final as Record<string, unknown> | null;
        const expectedDocumentId = args?.documentId ?? run.job_document_id ?? (input.data as { documentRef?: { id: number } })?.documentRef?.id;
        let checked = false;
        const documents = new Map<number, { version: string; parsed_artifact_id: number } | null>();
        const document = (id: number) => {
          if (!documents.has(id)) documents.set(id, db.query('SELECT version,parsed_artifact_id FROM documents WHERE id=?').get(id) as
            { version: string; parsed_artifact_id: number } | null);
          return documents.get(id);
        };
        const visit = (value: unknown): boolean => {
          if (Array.isArray(value)) return value.every(visit);
          if (!value || typeof value !== 'object') return true;
          const data = value as Record<string, any>;
          if (data.documentRef) {
            checked = true;
            const ref = data.documentRef;
            if (!scope.allowedDocumentIds.includes(ref.id) || expectedDocumentId !== undefined && ref.id !== expectedDocumentId
              || document(ref.id)?.version !== ref.version) return false;
            if (data.parsedArtifactId !== undefined && (!scope.allowedArtifactIds.includes(data.parsedArtifactId)
              || document(ref.id)?.parsed_artifact_id !== data.parsedArtifactId)) return false;
          }
          if (data.documentId !== undefined && data.artifactId !== undefined && data.version !== undefined) {
            checked = true;
            if (!scope.allowedDocumentIds.includes(data.documentId) || !scope.allowedArtifactIds.includes(data.artifactId)
              || expectedDocumentId !== undefined && data.documentId !== expectedDocumentId
              || args?.page != null && data.page !== args.page || args?.blockId != null && data.blockId !== args.blockId
              || document(data.documentId)?.version !== data.version
              || document(data.documentId)?.parsed_artifact_id !== data.artifactId) return false;
          }
          if (data.source && (data.page !== undefined && data.source.page !== data.page
            || (data.blockId ?? data.id) !== undefined && data.source.blockId !== (data.blockId ?? data.id))) return false;
          if (data.jobId !== undefined) { checked = true; if (data.jobId !== run.job_id) return false; }
          for (const key of ['candidateId', 'leftCandidateId', 'rightCandidateId']) {
            if (data[key] !== undefined && args?.[key] !== undefined) { checked = true; if (data[key] !== args[key]) return false; }
          }
          return Object.values(data).every(visit);
        };
        return visit(input.data) ? ok(checked ? 'valid' : 'not_applicable')
          : fail(appError('tool_invalid_output', 'tool', 'Invoice output references do not match the original Run.'));
        });
      } catch (error) { return evidenceReadFailure(error, 'Invoice output ownership could not be verified.'); }
    },

    list(input) {
      try {
        return readTransaction(db, () => {
        if (!Number.isSafeInteger(input.runId) || input.runId < 1 || !Number.isSafeInteger(input.limit) || input.limit < 1 || input.limit > 100
          || input.beforeId !== undefined && (!Number.isSafeInteger(input.beforeId) || input.beforeId < 1)) return fail(appError('input_invalid', 'input', 'ToolCall 分页参数无效。'));
        const rows = input.beforeId === undefined
          ? db.query('SELECT * FROM tool_calls WHERE run_id=? ORDER BY id DESC LIMIT ?').all(input.runId, input.limit + 1)
          : db.query('SELECT * FROM tool_calls WHERE run_id=? AND id<? ORDER BY id DESC LIMIT ?').all(input.runId, input.beforeId, input.limit + 1);
        const calls = toolCallSnapshots(db, rows);
        const hasMore = calls.length > input.limit;
        const items = hasMore ? calls.slice(0, input.limit) : calls;
        return ok({ items, nextBeforeId: hasMore ? items.at(-1)?.toolCallId ?? null : null });
        });
      } catch (error) {
        return evidenceReadFailure(error, 'ToolCall 列表无法读取。');
      }
    },

    fixArguments(input) {
      try {
        const before = byId(input.toolCallId);
        if (!before.ok) return before;
        const serialized = JSON.stringify(input.finalArguments);
        if (serialized === undefined || !NATIVE_TOOL_NAMES.includes(before.data.toolName as (typeof NATIVE_TOOL_NAMES)[number])
          && Buffer.byteLength(serialized, 'utf8') > TOOL_CONFIG.payload.maxFinalArgumentsBytes) return fail(appError('tool_result_too_large', 'input', 'ToolCall 最终参数超过记录上限.'));
        const changed = db.query(`UPDATE tool_calls SET args_json=json_set(args_json,'$.final',json(?)) WHERE id=? AND status='requested' AND json_type(args_json,'$.final')='null'`)
          .run(serialized, input.toolCallId).changes;
        if (changed >= 1) return byId(input.toolCallId);
        const current = byId(input.toolCallId);
        if (!current.ok) return current;
        return stableJson(current.data.args.final) === stableJson(input.finalArguments) ? current
          : fail(appError('state_conflict', 'runtime', 'ToolCall 最终参数已固定或状态已变化。'));
      } catch {
        return fail(databaseError('ToolCall 最终参数保存失败。'));
      }
    },

    start(input) {
      try {
        const started = writeTransaction(() => {
          const changed = db.query("UPDATE tool_calls SET status='running',started_at=? WHERE id=? AND status='requested' AND json_type(args_json,'$.final')!='null'")
            .run(input.startedAt, input.toolCallId).changes;
          if (changed >= 1) {
            if (db.query(`SELECT r.id FROM runs r JOIN tool_calls t ON t.run_id=r.id WHERE t.id=? AND json_extract(r.scope_json,'$.version')=4`)
              .get(input.toolCallId)) db.query(`UPDATE jobs SET status='running',status_reason=NULL,updated_at=? WHERE status='pending' AND id IN (
              SELECT i.job_id FROM invoice_work_tool_calls t JOIN invoice_work_phases p ON p.id=t.phase_id
              JOIN invoice_work_items i ON i.id=p.item_id AND i.work_id=p.work_id WHERE t.tool_call_id=?)`).run(input.startedAt, input.toolCallId);
            appendToolState(db, events, input.toolCallId, 'tool_started');
            return byId(input.toolCallId);
          }
          const current = byId(input.toolCallId);
          return current.ok && current.data.status === 'running' ? current
            : fail(appError('run_state_invalid', 'runtime', 'ToolCall 未处于可执行状态。'));
        });
        return started.ok ? started.data : started;
      } catch { return fail(databaseError('ToolCall 执行状态保存失败。')); }
    },

    finish(input) {
      try {
        const completed = writeTransaction(() => {
          if (!['succeeded', 'failed', 'cancelled'].includes(input.result.status)
            || !Array.isArray(input.cleanup.errors) || (input.result.status === 'succeeded' && (!input.cleanup.stopped || input.stoppedAt === null))) {
            return fail(appError('input_invalid', 'storage', 'ToolCall 终态事实无效。'));
          }
          const before = byId(input.toolCallId);
          if (!before.ok) return before;
          const observation = input.runtimeObservation === undefined ? null : ToolRuntimeObservationSchema.parse(input.runtimeObservation);
          if (observation?.beforeOutcome === 'rejected') return fail(appError('input_invalid', 'storage', 'An executed call requires an allowed before observation.'));
          const incoming = readToolEnvelope(JSON.stringify(input.result)).result;
          if (incoming === null) return fail(appError('input_invalid', 'storage', 'ToolCall 终态结果缺失。'));
          if (incoming.formApplication !== undefined) {
            try { validateFormApplication(db, before.data, incoming.formApplication); }
            catch { return fail(appError('state_conflict', 'runtime', '表单回执与原调用不匹配。')); }
          }
          const cleanup = readToolCleanup({ ...input.cleanup,
            ...(before.data.cleanup.nativeProcesses ? { nativeProcesses: before.data.cleanup.nativeProcesses } : {}),
            ...(before.data.cleanup.nativeOutputs ? { nativeOutputs: before.data.cleanup.nativeOutputs } : {}) });
          if (cleanup.nativeProcesses?.some((record) => !record.stopped)) cleanup.stopped = false;
          if (input.result.status === 'succeeded' && !cleanup.stopped) return fail(appError('stop_not_confirmed', 'runtime', 'Native process termination has not been confirmed.'));
          if (before.data.result !== null) return stableJson(toolResultCore(before.data.result)) === stableJson(toolResultCore(incoming))
            && stableJson(before.data.cleanup) === stableJson(cleanup) && before.data.endedAt === input.endedAt
            && before.data.stoppedAt === input.stoppedAt && stableJson(before.data.runtimeObservation ?? null) === stableJson(observation)
            ? before : fail(appError('state_conflict', 'runtime', 'ToolCall 终态已固定。'));
          if (incoming.formApplication !== undefined && before.data.formApplication !== undefined
            && stableJson(incoming.formApplication) !== stableJson(before.data.formApplication)) {
            return fail(appError('state_conflict', 'runtime', '表单应用事实已固定，请通过原调用补证。'));
          }
          const formApplication = before.data.formApplication ?? incoming.formApplication;
          const serialized = JSON.stringify({ ...incoming, ...(formApplication === undefined ? {} : { formApplication }) });
          if (!NATIVE_TOOL_NAMES.includes(before.data.toolName as (typeof NATIVE_TOOL_NAMES)[number])
            && Buffer.byteLength(serialized, 'utf8') > TOOL_CONFIG.payload.maxStoredResultEnvelopeBytes) return fail(appError('tool_result_too_large', 'storage', 'ToolCall 结果超过记录上限。'));
          const changed = db.query(`UPDATE tool_calls SET status=?,result_json=?,cleanup_json=?,ended_at=?,stopped_at=?,runtime_observation_json=?
            WHERE id=? AND status='running'`).run(input.result.status, serialized, JSON.stringify(cleanup), input.endedAt,
            input.stoppedAt, observation === null ? null : JSON.stringify(observation), input.toolCallId).changes;
          if (changed >= 1) {
            appendToolState(db, events, input.toolCallId, input.result.status === 'succeeded' ? 'tool_succeeded'
              : input.result.status === 'failed' ? 'tool_failed' : 'tool_cancelled');
            return byId(input.toolCallId);
          }
          return fail(appError('state_conflict', 'runtime', 'ToolCall 终态已固定或状态已变化。'));
        });
        return completed.ok ? completed.data : completed;
      } catch { return fail(databaseError('ToolCall 终态保存失败。')); }
    },

    reject(input) {
      try {
        const rejected = writeTransaction(() => {
          if (!['failed', 'cancelled'].includes(input.result.status) || input.cleanup.version !== 1
            || input.cleanup.stopped !== true || !Array.isArray(input.cleanup.errors)) {
            return fail(appError('input_invalid', 'storage', '未执行调用的终态事实无效。'));
          }
          const before = byId(input.toolCallId);
          if (!before.ok) return before;
          const observation = input.runtimeObservation === undefined ? null : ToolRuntimeObservationSchema.parse(input.runtimeObservation);
          if (observation !== null && observation.beforeOutcome !== 'rejected') return fail(appError('input_invalid', 'storage', 'A rejected call requires a rejected before observation.'));
          const incoming = readToolEnvelope(JSON.stringify(input.result)).result;
          if (incoming === null) return fail(appError('input_invalid', 'storage', 'ToolCall 终态结果缺失。'));
          if (incoming.formApplication !== undefined) {
            try { validateFormApplication(db, before.data, incoming.formApplication); }
            catch { return fail(appError('state_conflict', 'runtime', '表单回执与原调用不匹配。')); }
          }
          if (before.data.result !== null) return stableJson(toolResultCore(before.data.result)) === stableJson(toolResultCore(incoming))
            && stableJson(before.data.cleanup) === stableJson(input.cleanup) && before.data.endedAt === input.endedAt
            && before.data.stoppedAt === null && stableJson(before.data.runtimeObservation ?? null) === stableJson(observation)
            ? before : fail(appError('state_conflict', 'runtime', 'ToolCall 终态已固定。'));
          if (incoming.formApplication !== undefined && before.data.formApplication !== undefined
            && stableJson(incoming.formApplication) !== stableJson(before.data.formApplication)) {
            return fail(appError('state_conflict', 'runtime', '表单应用事实已固定，请通过原调用补证。'));
          }
          const formApplication = before.data.formApplication ?? incoming.formApplication;
          const serialized = JSON.stringify({ ...incoming, ...(formApplication === undefined ? {} : { formApplication }) });
          if (Buffer.byteLength(serialized, 'utf8') > TOOL_CONFIG.payload.maxStoredResultEnvelopeBytes) return fail(appError('tool_result_too_large', 'storage', 'ToolCall 结果超过记录上限。'));
          const changed = db.query(`UPDATE tool_calls SET status=?,result_json=?,cleanup_json=?,ended_at=?,stopped_at=NULL,runtime_observation_json=?
            WHERE id=? AND status='requested'`).run(input.result.status, serialized, JSON.stringify(input.cleanup), input.endedAt,
            observation === null ? null : JSON.stringify(observation), input.toolCallId).changes;
          if (changed >= 1) {
            appendToolState(db, events, input.toolCallId, input.result.status === 'failed' ? 'tool_failed' : 'tool_cancelled');
            return byId(input.toolCallId);
          }
          return fail(appError('state_conflict', 'runtime', 'ToolCall 已开始或终态已固定。'));
        });
        return rejected.ok ? rejected.data : rejected;
      } catch { return fail(databaseError('ToolCall 拒绝记录保存失败。')); }
    },

    recordDelivery(input) {
      try {
        const parsed = readDelivery(input.delivery);
        if (!parsed) return fail(appError('input_invalid', 'storage', 'ToolCall 回送事实无效。'));
        const current = byId(input.toolCallId);
        if (!current.ok) return current;
        if (current.data.delivery.state === parsed.state) {
          return stableJson(current.data.delivery) === stableJson(parsed) ? current
            : fail(appError('state_conflict', 'runtime', 'ToolCall 同状态回送事实已固定。'));
        }
        if (!deliveryTransition(current.data.delivery.state, parsed.state)) return fail(appError('state_conflict', 'runtime', 'ToolCall 回送事实不能回退。'));
        const changed = db.query('UPDATE tool_calls SET delivery_json=? WHERE id=?')
          .run(JSON.stringify(parsed), input.toolCallId).changes;
        return changed >= 1 ? byId(input.toolCallId) : fail(appError('tool_call_not_found', 'input', 'ToolCall 不存在。'));
      } catch { return fail(databaseError('ToolCall 回送事实保存失败。')); }
    },

    recordFormApplication(input) {
      const parsed = InvoiceFormApplicationReceiptSchema.safeParse(input.receipt);
      if (!Number.isSafeInteger(input.toolCallId) || input.toolCallId < 1 || !parsed.success) {
        return fail(appError('input_invalid', 'input', '表单应用回执无效。'));
      }
      const recorded = writeTransaction(() => {
        const before = byId(input.toolCallId);
        if (!before.ok) return before;
        try { validateFormApplication(db, before.data, parsed.data); }
        catch { return fail(appError('state_conflict', 'runtime', '表单回执与原调用、候选或目标不匹配。')); }
        const previous = before.data.formApplication;
        if (previous !== undefined) {
          if (stableJson(previous) === stableJson(parsed.data)) return before;
          if (previous.outcome !== 'unknown' || parsed.data.outcome === 'unknown') {
            return fail(appError('state_conflict', 'runtime', '表单应用事实不能回退或被矛盾回执覆盖。'));
          }
        }
        const envelope = { ...(before.data.result ?? { version: 1 }), formApplication: parsed.data };
        const changed = db.query('UPDATE tool_calls SET result_json=? WHERE id=?')
          .run(JSON.stringify(envelope), input.toolCallId).changes;
        return changed >= 1 ? byId(input.toolCallId) : fail(appError('tool_call_not_found', 'input', 'ToolCall 不存在。'));
      });
      return recorded.ok ? recorded.data : recorded;
    },

    readFormApplicationRequest(toolCallId) {
      if (!Number.isSafeInteger(toolCallId) || toolCallId < 1) return fail(appError('input_invalid', 'input', 'ToolCall 身份无效。'));
      try {
        return readTransaction(db, () => {
        const before = byId(toolCallId);
        if (!before.ok) return before;
        try { return ok(deriveFormApplicationRequest(db, before.data)); }
        catch (error) {
          if (error instanceof SQLiteError || error instanceof NativeOriginFault) throw error;
          return fail(appError('state_conflict', 'runtime', '原调用没有可核验的填表依据。'));
        }
        });
      } catch (error) { return evidenceReadFailure(error, '原填表调用无法读取。'); }
    },

    getNativeWorkingDirectory(context) {
      try {
        const trusted = trustedContext(context);
        return trusted;
      } catch { return fail(appError('storage_corrupt', 'storage', 'Frozen native Run context is unreadable.')); }
    },


  };
}

export function serializeSubagentCompletion(outcome: import('@flowmate/contracts').AgentNativeOutcome): string {
  const visiting = new Set<object>();
  const encode = (value: unknown): unknown => {
    if (value === null) return ['null'];
    if (typeof value === 'number') return ['number', Object.is(value, -0) ? '-0' : String(value)];
    if (typeof value === 'undefined') return ['undefined'];
    if (typeof value === 'string' || typeof value === 'boolean') return [typeof value, value];
    if (typeof value !== 'object' || visiting.has(value)) throw new Error('Invalid completion facts.');
    const prototype = Object.getPrototypeOf(value);
    if ((Array.isArray(value) ? prototype !== Array.prototype : prototype !== Object.prototype && prototype !== null)
      || Object.getOwnPropertySymbols(value).some(key => Object.prototype.propertyIsEnumerable.call(value, key))) throw new Error('Invalid completion facts.');
    visiting.add(value);
    const encoded = [Array.isArray(value) ? ['array', value.length] : prototype === null ? 'null-object' : 'object',
      Object.keys(value).sort().map(key => [key, encode(Reflect.get(value, key))])];
    visiting.delete(value);
    return encoded;
  };
  return JSON.stringify(encode(outcome));
}

function stableJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stableJson).join(',')}]`;
  if (value && typeof value === 'object') {
    return `{${Object.keys(value).sort().map((key) => `${JSON.stringify(key)}:${stableJson((value as Record<string, unknown>)[key])}`).join(',')}}`;
  }
  return JSON.stringify(value) ?? 'undefined';
}

function readDelivery(value: unknown): ToolCallDelivery | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const delivery = value as Record<string, unknown>;
  if (delivery.version !== 1 || !['not_attempted', 'message_observed', 'request_observed', 'failed', 'unknown'].includes(String(delivery.state))
    || (delivery.messageObservedAt !== null && typeof delivery.messageObservedAt !== 'string')
    || (delivery.includedInCallSequence !== null && (!Number.isSafeInteger(delivery.includedInCallSequence) || Number(delivery.includedInCallSequence) < 1))
    || (delivery.requestDispatchedAt !== null && typeof delivery.requestDispatchedAt !== 'string')) return null;
  const error = delivery.error === null ? null : AppErrorSchema.safeParse(delivery.error);
  if (delivery.error !== null && !error?.success) return null;
  return { version: 1, state: delivery.state as ToolCallDelivery['state'],
    messageObservedAt: delivery.messageObservedAt as string | null,
    includedInCallSequence: delivery.includedInCallSequence as number | null,
    requestDispatchedAt: delivery.requestDispatchedAt as string | null,
    error: error?.success ? error.data : null };
}

function deliveryTransition(from: ToolCallDelivery['state'], to: ToolCallDelivery['state']): boolean {
  if (from === to) return true;
  if (from === 'not_attempted') return ['message_observed', 'failed', 'unknown'].includes(to);
  if (from === 'message_observed') return ['request_observed', 'failed', 'unknown'].includes(to);
  return false;
}

export function createBusinessEventRepository(db: Database): BusinessEventRepository {
  return {
    list(input) {
      try {
        if (!Number.isSafeInteger(input.limit) || input.limit < 1 || input.limit > 100
          || input.beforeId !== undefined && (!Number.isSafeInteger(input.beforeId) || input.beforeId < 1)
          || !('documentId' in input ? Number.isSafeInteger(input.documentId) && input.documentId > 0
            : Number.isSafeInteger(input.jobId) && input.jobId > 0)) return fail(appError('input_invalid', 'input', 'Activity 分页参数无效。'));
        const column = 'documentId' in input ? 'document_id' : 'job_id';
        const id = 'documentId' in input ? input.documentId : input.jobId;
        const rows = input.beforeId === undefined
          ? db.query(`SELECT * FROM business_events WHERE ${column}=? ORDER BY id DESC LIMIT ?`).all(id, input.limit + 1)
          : db.query(`SELECT * FROM business_events WHERE ${column}=? AND id<? ORDER BY id DESC LIMIT ?`).all(id, input.beforeId, input.limit + 1);
        const events = (rows as unknown[]).map(businessEventSnapshot);
        const hasMore = events.length > input.limit;
        const items = hasMore ? events.slice(0, input.limit) : events;
        return ok({ items, nextBeforeId: hasMore ? items.at(-1)?.id ?? null : null });
      } catch { return fail(appError('storage_corrupt', 'storage', 'Activity 无法读取。')); }
    },
    getByOperation(input) {
      try {
        if (typeof input.operationRef !== 'string' || input.operationRef.length < 1 || input.operationRef.length > 256) {
          return fail(appError('input_invalid', 'input', 'Activity 操作引用无效。'));
        }
        const row = input.result
          ? db.query('SELECT * FROM business_events WHERE type=? AND operation_ref=? AND result=?').get(input.type, input.operationRef, input.result)
          : db.query('SELECT * FROM business_events WHERE type=? AND operation_ref=? ORDER BY id DESC LIMIT 1').get(input.type, input.operationRef);
        return row ? ok(businessEventSnapshot(row)) : ok(null);
      } catch { return fail(appError('storage_corrupt', 'storage', 'Activity 操作无法读取。')); }
    },
  };
}

function queryCandidateRow(db: Database, candidateId: DbId, jobId?: DbId): unknown {
  const sql = `SELECT candidate.*,document.id AS document_id,document.version AS document_version
    FROM invoice_candidates candidate JOIN jobs job ON job.id=candidate.job_id
    JOIN documents document ON document.id=job.document_id WHERE candidate.id=?${jobId === undefined ? '' : ' AND candidate.job_id=?'}`;
  return jobId === undefined ? db.query(sql).get(candidateId) : db.query(sql).get(candidateId, jobId);
}

function invoiceRequestFacts(value: unknown): string {
  return stableJson(value);
}
function executionReleased(db: Database, jobId: DbId): boolean {
  if (hasTable(db, 'invoice_work_attempts') && hasTable(db, 'invoice_work_phases') && hasTable(db, 'invoice_work_items')
    && db.query(`SELECT 1 FROM invoice_work_attempts attempt JOIN runs run ON run.id=attempt.run_id
      JOIN invoice_work_phases phase ON phase.attempt_id=attempt.id AND phase.work_id=attempt.work_id
      JOIN invoice_work_items item ON item.id=phase.item_id AND item.work_id=phase.work_id
      WHERE item.job_id=? AND phase.closed_at IS NULL LIMIT 1`).get(jobId)) return false;
  const legacySessions = JSON.stringify(legacyRecoverySessionIds(db));
  const runs = db.query(`SELECT status,cleanup_json FROM runs WHERE job_id=? OR (status IN ('created','running')
    AND (session_id IS NULL OR session_id IN (SELECT value FROM json_each(?))))`).all(jobId, legacySessions) as
    Array<{ status: string; cleanup_json: string }>;
  if (runs.some(run => {
    if (run.status === 'created' || run.status === 'running') return true;
    const cleanup = validatedCleanup(readJson(run.cleanup_json, 'cleanup'));
    return !cleanup.stopped || cleanup.lateObservationRequired;
  })) return false;
  const calls = db.query('SELECT call.status,call.cleanup_json FROM tool_calls call JOIN runs run ON run.id=call.run_id WHERE run.job_id=?')
    .all(jobId) as Array<{ status: string; cleanup_json: string }>;
  return !calls.some(call => {
    if (call.status === 'requested' || call.status === 'running') return true;
    const cleanup = readToolCleanup(readJson(call.cleanup_json, 'tool_cleanup'));
    return !cleanup.stopped || cleanup.nativeProcesses?.some(item => !item.stopped);
  });
}
function humanField(name: string, text: string, before?: StoredInvoiceField): StoredInvoiceField {
  if (before && text === invoiceFieldDisplayValue(name, before)) return structuredClone(before);
  if (!text.trim()) return { raw: null, normalized: null, state: 'missing', alternatives: [], sources: [], valueOrigin: 'user-provided' };
  const normalized = text.trim();
  if (!isLegalInvoiceNormalizedValue(name, normalized)) throw new Error('human_value_invalid');
  return { raw: text, normalized, state: 'present', alternatives: [], sources: [], valueOrigin: 'user-provided' };
}
function humanDraft(input: SaveInvoiceCandidateRequest, before: CandidateSnapshot): StoredCandidateDraft {
  const origins = input.lineOrigins ?? before.lines.map((_, index) => index);
  if (input.lineOrigins === undefined && (input.draft.lines.length !== before.lines.length
    || input.draft.lines.some((line, index) => invoiceLineFields.some(name => line[name] !== invoiceFieldDisplayValue(name, before.lines[index]![name])))))
    throw new Error('line_origins_required');
  if (origins.length !== input.draft.lines.length || origins.some(origin => origin !== null && origin >= before.lines.length))
    throw new Error('line_origin_invalid');
  return StoredCandidateDraftSchema.parse({
    fields: Object.fromEntries(invoiceHeaderFields.map(name => [name, humanField(name, input.draft.fields[name], before.fields[name])])),
    lines: input.draft.lines.map((line, index) => Object.fromEntries(invoiceLineFields.map(name =>
      [name, humanField(name, line[name], origins[index] === null ? undefined : before.lines[origins[index]!]![name])]))), notes: [...input.draft.notes],
  });
}
function invoiceOperationFacts(db: Database, input: { jobId: DbId; expectedCandidateId: DbId; expectedRevision: number }, at: string):
  Result<{ job: JobSnapshot; workspace: WorkspaceSnapshot }> {
  const workspace = workspaceSnapshot(db, ensureWorkspace(db, at), at);
  const job = readJob(db, input.jobId);
  if (!job) return fail(appError('job_not_found', 'input', 'Job 不存在。'));
  if (workspace.revision !== input.expectedRevision || workspace.jobId !== input.jobId
    || workspace.documentRef?.id !== job.documentRef.id || workspace.documentRef.version !== job.documentRef.version
    || job.currentCandidateId !== input.expectedCandidateId || workspace.candidateRef?.id !== input.expectedCandidateId) {
    return fail(appError('state_conflict', 'input', '候选或 Workspace 已变化，请重新读取。', true));
  }
  if (job.status === 'completed') return fail(appError('job_completed', 'input', '已接受结果不能修改。'));
  const document = db.query('SELECT status,hidden_at FROM documents WHERE id=?').get(job.documentRef.id) as { status: string; hidden_at: string | null };
  if (document.status !== 'available' || document.hidden_at !== null) return fail(appError('input_unavailable', 'input', '材料当前不可用于修改。'));
  if (!executionReleased(db, input.jobId)) return fail(appError('state_conflict', 'runtime', '实际执行尚未释放，不能修改结果。', true));
  if (!Number.isSafeInteger(workspace.revision + 1)) return fail(appError('state_conflict', 'input', 'Workspace revision 已到上限。'));
  return ok({ job, workspace });
}
function invoiceEvent(db: Database, type: BusinessEventType, operationRef: string): BusinessEventSnapshot | null {
  const row = db.query("SELECT * FROM business_events WHERE type=? AND operation_ref=? AND result='succeeded'").get(type, operationRef);
  return row ? businessEventSnapshot(row) : null;
}
function findInvoiceExport(db: Database, input: ExportInvoiceCandidateRequest): Result<InvoiceExportReference | null> {
  if (!ExportInvoiceCandidateRequestSchema.safeParse(input).success) return fail(appError('input_invalid', 'input', '导出参数无效。'));
  try {
    const prior = invoiceEvent(db, 'candidate_exported', input.operationRef);
    if (!prior) return ok(null);
    const summary = object(readJson(prior.safeSummary, 'export_event'), 'export_event');
    if (summary.requestFacts === null) return fail(appError('operation_result_unknown', 'storage',
      'Legacy export request facts are unavailable. The original operation will not be executed again.'));
    if (summary.requestFacts !== invoiceRequestFacts(input) || prior.candidateId !== input.candidateId) {
      return fail(appError('state_conflict', 'input', '同一操作引用已有不同导出事实。'));
    }
    const artifact = db.query("SELECT * FROM artifacts WHERE id=? AND kind='export'").get(prior.artifactId!) as {
      id: number; relative_path: string; bytes: number; metadata_json: string; created_at: string;
    } | null;
    if (!artifact) throw new Error('missing_export_artifact');
    const meta = exactRecord(readJson(artifact.metadata_json, 'export_metadata'), 'export_metadata',
      ['version', 'candidateId', 'basedOnCandidateId', 'format', 'requestFacts']);
    const saved = candidateSnapshot(db, queryCandidateRow(db, input.candidateId));
    const job = readJob(db, saved.snapshot.jobId);
    if (meta.version !== 1 || meta.candidateId !== input.candidateId || meta.format !== input.format
      || typeof meta.requestFacts !== 'string' || meta.requestFacts.length === 0
      || meta.basedOnCandidateId !== (saved.snapshot.basedOnCandidateId ?? null)
      || saved.snapshot.status !== 'accepted' || job?.status !== 'completed' || job.acceptedCandidateId !== input.candidateId
      || prior.jobId !== saved.snapshot.jobId || prior.documentId !== saved.documentRef.id
      || !Number.isSafeInteger(artifact.bytes) || artifact.bytes <= 0
      || artifact.relative_path !== invoiceExportName(saved.snapshot, input.format)) throw new Error('invalid_export_artifact');
    return ok({ artifactId: artifact.id, candidateId: input.candidateId, format: input.format,
      relativePath: artifact.relative_path, bytes: artifact.bytes, createdAt: artifact.created_at });
  } catch { return fail(appError('storage_corrupt', 'storage', '导出事实无法读取。')); }
}
function recordInvoiceEvent(db: Database, type: BusinessEventType, operationRef: string, candidate: CandidateSnapshot,
  documentId: DbId, at: string, summary: string, artifactId: DbId | null = null): void {
  db.query(`INSERT INTO business_events(type,occurred_at,actor_source,operation_ref,document_id,job_id,candidate_id,artifact_id,result,safe_summary)
    VALUES (?,?,'user',?,?,?,?,?,'succeeded',?)`).run(type, at, operationRef, documentId, candidate.jobId, candidate.candidateId, artifactId, summary);
}

export function createCandidateRepository(db: Database): InvoiceEditRepository {
  const runForCandidate = (input: { runId: DbId; invoiceWork?: RunScope['invoiceWork'] }): Result<{ job_id: number | null } | null> => {
    const run = db.query("SELECT job_id,session_id,scope_json FROM runs WHERE id=? AND kind='agent'").get(input.runId) as
      { job_id: number | null; session_id: number; scope_json: string } | null;
    if (run && object(readJson(run.scope_json, 'run_scope'), 'run_scope').version === 4) {
      if (!input.invoiceWork) return fail(appError('tool_access_denied', 'runtime', 'Candidate reads require their original invoice phase.'));
      const binding = db.query<{ scope_json: string }, [number]>('SELECT scope_json FROM invoice_work_tool_calls WHERE phase_id=? LIMIT 1').get(input.invoiceWork.phaseId);
      if (!binding) return fail(appError('tool_access_denied', 'runtime', 'Candidate reads have no original invoice phase ToolCall.'));
      const savedScope = RunScopeSchema.parse(readJson(binding.scope_json, 'invoice_tool_scope'));
      if (!isDeepStrictEqual(savedScope.invoiceWork, input.invoiceWork)) return fail(appError('tool_access_denied', 'runtime', 'Candidate read phase does not match.'));
      const verified = verifyInvoiceWorkToolScope(db, { runId: input.runId, sessionId: run.session_id, scope: savedScope });
      if (!verified.ok) return verified;
      run.job_id = verified.data.jobId;
    } else if (input.invoiceWork) return fail(appError('tool_access_denied', 'runtime', 'AgentSession cannot claim a Durable phase.'));
    return ok(run);
  };
  const readDecision = (candidateId: DbId, jobId: DbId, at: string): InvoiceCandidateDecisionResponse => {
    const candidate = candidateSnapshot(db, queryCandidateRow(db, candidateId, jobId)).snapshot;
    const job = readJob(db, jobId);
    if (!job) throw new Error('job_not_found');
    return { candidate, job, workspace: workspaceSnapshot(db, db.query('SELECT * FROM workspace WHERE id=1').get(), at) };
  };
  const decision = (input: (AcceptInvoiceCandidateRequest | RejectInvoiceCandidateRequest) & { at: string; validate?: ValidateHumanInvoice }, accept: boolean): Result<InvoiceCandidateDecisionResponse> => {
    const { at, validate, ...request } = input;
    const schema = accept ? AcceptInvoiceCandidateRequestSchema : RejectInvoiceCandidateRequestSchema;
    const parsed = schema.safeParse(request);
    if (!parsed.success) return fail(appError('input_invalid', 'input', '候选确认参数无效。'));
    const type = accept ? 'candidate_accepted' : 'candidate_rejected';
    const requestFacts = invoiceRequestFacts(parsed.data);
    const committed = transaction(db, () => {
      const prior = invoiceEvent(db, type, input.operationRef);
      if (prior) {
        const summary = object(readJson(prior.safeSummary, 'decision'), 'decision');
        if (summary.requestFacts === null) return fail(appError('operation_result_unknown', 'storage',
          'Legacy decision request facts are unavailable. Read the original candidate; the operation will not be repeated.'));
        if (summary.requestFacts !== requestFacts || prior.jobId !== input.jobId || prior.candidateId !== input.candidateId) {
          return fail(appError('state_conflict', 'input', '同一操作引用已有不同事实。'));
        }
        return ok(readDecision(input.candidateId, input.jobId, at));
      }
      const facts = invoiceOperationFacts(db, input, at);
      if (!facts.ok) return facts;
      const row = queryCandidateRow(db, input.candidateId, input.jobId);
      if (!row) return fail(appError('candidate_not_found', 'input', '当前 Job 不存在该候选。'));
      const candidate = candidateSnapshot(db, row).snapshot;
      if (candidate.status === 'accepted' || input.candidateId !== input.expectedCandidateId) {
        return fail(appError('state_conflict', 'input', '候选不再满足确认条件。'));
      }
      if (!accept && candidate.status === 'rejected') return fail(appError('state_conflict', 'input', '候选已拒绝。'));
      if (accept) {
        if (!validate) return fail(appError('input_invalid', 'input', '接受缺少必要领域核验。'));
        const validated = validate({ fields: candidate.fields, lines: candidate.lines, notes: candidate.notes }, facts.data.job.documentRef);
        if (!validated.ok) return validated;
      }
      db.query('UPDATE invoice_candidates SET status=?,accepted_at=? WHERE id=? AND status IN (\'generated\',\'rejected\')')
        .run(accept ? 'accepted' : 'rejected', accept ? at : null, input.candidateId);
      if (accept) db.query("UPDATE jobs SET status='completed',status_reason='user_accepted',accepted_candidate_id=?,updated_at=? WHERE id=?")
        .run(input.candidateId, at, input.jobId);
      else db.query('UPDATE jobs SET current_candidate_id=NULL,updated_at=? WHERE id=?').run(at, input.jobId);
      db.query('UPDATE workspace SET selection_json=NULL,revision=revision+1,updated_at=? WHERE id=1').run(at);
      recordInvoiceEvent(db, type, input.operationRef, candidate, facts.data.job.documentRef.id, at,
        asJson({ version: 1, requestFacts: requestFacts, ...('reason' in parsed.data ? { reason: parsed.data.reason } : {}) }));
      return ok(readDecision(input.candidateId, input.jobId, at));
    });
    return committed.ok ? committed.data : committed;
  };
  return {
    queryOperation(input) {
      const { at, ...query } = input;
      const parsed = InvoiceCandidateOperationQuerySchema.safeParse(query);
      if (!parsed.success) return fail(appError('input_invalid', 'input', '操作查询参数无效。'));
      try {
        const { kind, request } = parsed.data;
        if (kind === 'export') return findInvoiceExport(db, request);
        const type = kind === 'save' ? 'candidate_edited' : kind === 'accept' ? 'candidate_accepted' : 'candidate_rejected';
        const prior = invoiceEvent(db, type, request.operationRef);
        if (!prior) return ok(null);
        if (prior.jobId !== request.jobId || prior.candidateId === null) return fail(appError('state_conflict', 'input', '同一操作引用已有不同事实。'));
        const row = queryCandidateRow(db, prior.candidateId, request.jobId) as { fields_json: string } | null;
        if (!row) throw new Error('missing_operation_candidate');
        const requestFacts = kind === 'save' ? object(readJson(row.fields_json, 'candidate_fields'), 'candidate_fields').editRequestFacts
          : object(readJson(prior.safeSummary, 'decision'), 'decision').requestFacts;
        if (requestFacts === null) return fail(appError('operation_result_unknown', 'storage',
          'Legacy request facts are unavailable. Read the original candidate; the operation will not be repeated.'));
        if (requestFacts !== invoiceRequestFacts(request)) return fail(appError('state_conflict', 'input', '同一操作引用已有不同载荷。'));
        if (kind === 'save') return ok({ changed: true, candidate: candidateSnapshot(db, row).snapshot,
          workspace: workspaceSnapshot(db, db.query('SELECT * FROM workspace WHERE id=1').get(), at) });
        return ok(readDecision(prior.candidateId, request.jobId, at));
      } catch { return fail(appError('storage_corrupt', 'storage', '操作事实无法读取。')); }
    },
    saveHuman(input) {
      const { at, validate, ...request } = input;
      const parsed = SaveInvoiceCandidateRequestSchema.safeParse(request);
      if (!parsed.success) return fail(appError('input_invalid', 'input', '人工表单参数无效。'));
      const requestFacts = invoiceRequestFacts(parsed.data);
      const committed = transaction(db, () => {
        const prior = invoiceEvent(db, 'candidate_edited', input.operationRef);
        if (prior) {
          const row = queryCandidateRow(db, prior.candidateId!, input.jobId) as { fields_json: string } | null;
          if (row && object(readJson(row.fields_json, 'candidate_fields'), 'candidate_fields').editRequestFacts === null)
            return fail(appError('operation_result_unknown', 'storage', 'Legacy edit request facts are unavailable. The operation will not be repeated.'));
          if (!row || object(readJson(row.fields_json, 'candidate_fields'), 'candidate_fields').editRequestFacts !== requestFacts) {
            return fail(appError('state_conflict', 'input', '同一操作引用已有不同人工版本。'));
          }
          return ok({ changed: true, candidate: candidateSnapshot(db, row).snapshot,
            workspace: workspaceSnapshot(db, ensureWorkspace(db, at), at) });
        }
        const facts = invoiceOperationFacts(db, input, at);
        if (!facts.ok) return facts;
        if (input.basedOnCandidateId !== input.expectedCandidateId) return fail(appError('state_conflict', 'input', '编辑依据不是当前候选。'));
        const row = queryCandidateRow(db, input.basedOnCandidateId, input.jobId);
        if (!row) return fail(appError('candidate_not_found', 'input', '编辑依据不存在。'));
        const basis = candidateSnapshot(db, row).snapshot;
        if (basis.status === 'accepted') return fail(appError('state_conflict', 'input', '已接受结果不能编辑。'));
        let candidate: StoredCandidateDraft;
        try { candidate = humanDraft(input, basis); }
        catch { return fail(appError('input_invalid', 'input', '人工值不满足字段或精确数值规则。')); }
        if (stableJson(candidate) === stableJson({ fields: basis.fields, lines: basis.lines, notes: basis.notes })) {
          return ok({ changed: false, candidate: basis, workspace: facts.data.workspace });
        }
        const validation = validate(candidate, facts.data.job.documentRef);
        if (!validation.ok) return validation;
        const checks = z.array(CheckResultSchema).max(MAX_INVOICE_CHECKS).parse(validation.data.checks);
        const issues = z.array(InvoiceIssueSchema).max(MAX_INVOICE_ISSUES).parse(validation.data.issues);
        const fieldsJson = asJson({ version: 1, values: candidate.fields, editRequestFacts: requestFacts });
        const linesJson = asJson({ version: 1, items: candidate.lines });
        const issuesJson = asJson({ version: 1, notes: candidate.notes, checks, items: issues });
        if (Buffer.byteLength(asJson({ version: 1, values: candidate.fields }) + linesJson + issuesJson, 'utf8') > 256 * 1024) return fail(appError('tool_result_too_large', 'input', '人工候选超过保存上限。'));
        const sequence = (db.query('SELECT COALESCE(MAX(sequence),0)+1 AS next FROM invoice_candidates WHERE job_id=?').get(input.jobId) as { next: number }).next;
        if (!Number.isSafeInteger(sequence)) return fail(appError('state_conflict', 'input', '候选版本已到上限。'));
        const inserted = db.query(`INSERT INTO invoice_candidates(job_id,run_id,tool_call_id,sequence,origin,based_on_candidate_id,status,
          fields_json,lines_json,issues_json,created_at) VALUES (?,NULL,NULL,?,'human_edit',?,'generated',?,?,?,?)`)
          .run(input.jobId, sequence, basis.candidateId, fieldsJson, linesJson, issuesJson, at);
        const candidateId = Number(inserted.lastInsertRowid);
        db.query('UPDATE jobs SET current_candidate_id=?,updated_at=? WHERE id=?').run(candidateId, at, input.jobId);
        db.query('UPDATE workspace SET selection_json=NULL,revision=revision+1,updated_at=? WHERE id=1').run(at);
        const saved = candidateSnapshot(db, queryCandidateRow(db, candidateId, input.jobId)).snapshot;
        recordInvoiceEvent(db, 'candidate_edited', input.operationRef, saved, facts.data.job.documentRef.id, at, 'Human changes saved');
        return ok({ changed: true, candidate: saved, workspace: workspaceSnapshot(db, db.query('SELECT * FROM workspace WHERE id=1').get(), at) });
      });
      return committed.ok ? committed.data : committed;
    },
    accept(input) { return decision(input, true); },
    reject(input) { return decision(input, false); },
    readAccepted(candidateId) {
      try {
        const candidate = candidateSnapshot(db, queryCandidateRow(db, candidateId));
        const job = readJob(db, candidate.snapshot.jobId);
        if (candidate.snapshot.status !== 'accepted' || job?.status !== 'completed' || job.acceptedCandidateId !== candidateId
          || job.currentCandidateId !== candidateId) return fail(appError('state_conflict', 'input', '只能导出指定的已接受结果。'));
        return ok({ candidate: candidate.snapshot, documentRef: candidate.documentRef });
      } catch { return fail(appError('storage_corrupt', 'storage', '已接受结果无法读取。')); }
    },
    findExport(input) { return findInvoiceExport(db, input); },
    registerExport(input) {
      const { at, relativePath, bytes, ...request } = input;
      if (!ExportInvoiceCandidateRequestSchema.safeParse(request).success || !/^outputs\/invoice-[1-9]\d*-result-[1-9]\d*\.(json|csv|md)$/.test(relativePath)
        || !Number.isSafeInteger(bytes) || bytes <= 0) return fail(appError('input_invalid', 'input', '导出文件引用无效。'));
      const committed = transaction(db, () => {
        const prior = findInvoiceExport(db, request);
        if (!prior.ok) return prior;
        if (prior.data) return prior.data.relativePath === relativePath && prior.data.bytes === bytes
          ? prior : fail(appError('state_conflict', 'input', '同一操作已有不同的文件登记事实。'));
        const saved = candidateSnapshot(db, queryCandidateRow(db, input.candidateId));
        const job = readJob(db, saved.snapshot.jobId);
        if (saved.snapshot.status !== 'accepted' || job?.acceptedCandidateId !== input.candidateId || job.currentCandidateId !== input.candidateId
          || job.status !== 'completed') return fail(appError('state_conflict', 'input', '导出结果不再满足接受条件。'));
        if (relativePath !== invoiceExportName(saved.snapshot, input.format)) return fail(appError('state_conflict', 'input', '导出路径不属于指定的已接受版本。'));
        const existing = db.query('SELECT * FROM artifacts WHERE relative_path=?').get(relativePath) as { id: number; kind: string; metadata_json: string; bytes: number } | null;
        const metadata = { version: 1, candidateId: input.candidateId, basedOnCandidateId: saved.snapshot.basedOnCandidateId ?? null,
          format: input.format, requestFacts: invoiceRequestFacts(request) };
        let artifactId: number;
        if (existing) {
          const facts = object(readJson(existing.metadata_json, 'export'), 'export');
          if (existing.kind !== 'export' || existing.bytes !== bytes || facts.candidateId !== input.candidateId || facts.format !== input.format
            || facts.basedOnCandidateId !== (saved.snapshot.basedOnCandidateId ?? null)) {
            return fail(appError('state_conflict', 'input', '目标文件已有不同的登记事实。'));
          }
          artifactId = existing.id;
        } else {
          artifactId = Number(db.query("INSERT INTO artifacts(kind,relative_path,bytes,mime_type,metadata_json,created_at) VALUES ('export',?,?,?,?,?)")
            .run(relativePath, bytes, input.format === 'json' ? 'application/json' : input.format === 'csv' ? 'text/csv' : 'text/markdown', asJson(metadata), at).lastInsertRowid);
        }
        recordInvoiceEvent(db, 'candidate_exported', input.operationRef, saved.snapshot, saved.documentRef.id, at,
          asJson({ version: 1, requestFacts: invoiceRequestFacts(request), format: input.format }), artifactId);
        return findInvoiceExport(db, request);
      });
      if (!committed.ok) return committed;
      return committed.data.ok && committed.data.data ? ok(committed.data.data) : committed.data.ok
        ? fail(appError('storage_corrupt', 'storage', '导出登记缺少事实。')) : committed.data;
    },
    save(input) {
      try {
        const draft = CandidateDraftSchema.parse(input.candidate);
        const checks = z.array(CheckResultSchema).max(MAX_INVOICE_CHECKS).parse(input.checks);
        const issues = z.array(InvoiceIssueSchema).max(MAX_INVOICE_ISSUES).parse(input.issues);
        const finalArgs = JSON.stringify({ documentId: input.documentId, candidate: draft,
          ...(input.childReportRefs === undefined ? {} : { childReportRefs: input.childReportRefs }) });
        if (Buffer.byteLength(finalArgs, 'utf8') > 256 * 1024) return fail(appError('tool_result_too_large', 'input', '候选参数超过保存上限。'));
        const committed = transaction(db, () => {
          const owner = db.query<{ scope_json: string }, [number, number]>('SELECT scope_json FROM runs WHERE id=? AND session_id=?')
            .get(input.runId, input.sessionId);
          const durable = owner && object(readJson(owner.scope_json, 'run_scope'), 'run_scope').version === 4;
          let invoiceScope: import('../personal-agent/tool-scope.ts').InvoiceWorkToolScope | null = null;
          if (durable) {
            const original = db.query<{ scope_json: string }, [number, string]>(`SELECT b.scope_json FROM invoice_work_tool_calls b
              JOIN tool_calls t ON t.id=b.tool_call_id WHERE t.run_id=? AND t.native_tool_call_id=?`).get(input.runId, input.nativeToolCallId);
            if (!original) return { ok: false as const, error: appError('tool_access_denied', 'runtime', 'The candidate has no original invoice phase ToolCall.') };
            const verified = verifyInvoiceWorkCandidateScope(db, { runId: input.runId, sessionId: input.sessionId,
              scope: RunScopeSchema.parse(readJson(original.scope_json, 'invoice_tool_scope')) });
            if (!verified.ok) return verified;
            invoiceScope = verified.data;
          }
          const facts = db.query(`SELECT run.status AS run_status,run.session_id,job.id AS job_id,run.scope_json,
              job.document_id,job.status AS job_status,document.version AS document_version,document.status AS document_status,
              session.metadata_json,tool.id AS tool_call_id,tool.status AS tool_status,tool.tool_name,tool.native_tool_call_id,tool.args_json,
              tool.context_snapshot_id,tool.request_sequence
            FROM runs run JOIN sessions session ON session.id=run.session_id
            JOIN tool_calls tool ON tool.run_id=run.id AND tool.session_id=run.session_id
            JOIN jobs job ON job.id=COALESCE(run.job_id,?) JOIN documents document ON document.id=job.document_id
            WHERE run.id=? AND run.session_id=? AND tool.native_tool_call_id=?`).get(invoiceScope?.jobId ?? null, input.runId, input.sessionId, input.nativeToolCallId) as {
              run_status: string; session_id: number; job_id: number; scope_json: string; document_id: number; tool_call_id: number;
              job_status: string; document_version: string; document_status: string; metadata_json: string;
              tool_status: string; tool_name: string; native_tool_call_id: string; args_json: string;
              context_snapshot_id: number | null; request_sequence: number | null;
            } | null;
          if (!facts || facts.run_status !== 'running' || !(invoiceScope ? ['running','waiting'] : ['running']).includes(facts.job_status) || facts.document_status !== 'available') {
            return { ok: false as const, error: appError('state_conflict', 'runtime', 'Run、Job 或正式材料已不可提交候选。') };
          }
          if (facts.document_id !== input.documentId || facts.tool_status !== 'running' || facts.tool_name !== 'save_invoice_candidate') {
            return { ok: false as const, error: appError('tool_access_denied', 'runtime', '候选保存与可信工具调用不匹配。') };
          }
          const scope = RunScopeSchema.safeParse(invoiceScope?.scope ?? readJson(facts.scope_json, 'run_scope'));
          if (!scope.success || !scope.data.allowedTools.includes('save_invoice_candidate')
            || !scope.data.allowedDocumentIds.includes(input.documentId)) {
            return { ok: false as const, error: appError('tool_access_denied', 'runtime', '当前 Run 无权保存此材料的候选。') };
          }
          if (parseSessionModelUse(facts.metadata_json) !== null) {
            return { ok: false as const, error: appError('session_scope_revoked', 'session', '此 Session 已撤回材料使用权限。') };
          }
          const storedArgs = object(readJson(facts.args_json, 'tool_call_arguments'), 'tool_call_arguments');
          if (storedArgs.version !== 1 || stableJson(storedArgs.final) !== stableJson(JSON.parse(finalArgs))) {
            return { ok: false as const, error: appError('state_conflict', 'runtime', '候选与已固定的 ToolCall 参数不一致。') };
          }
          if (input.childReportRefs !== undefined) {
            const phase = invoiceScope?.scope.invoiceWork;
            if (!phase) return { ok: false as const, error: appError('tool_access_denied', 'runtime', 'Only the original Personal Master can adopt its child reports.') };
            const reports = readInvoiceCandidateChildReports(db, { ...phase, runId: input.runId }, input.childReportRefs, draft, null);
            if (!reports.ok) return reports;
          }
          const toolContext = readToolContext(db, { run_id: input.runId, session_id: input.sessionId,
            context_snapshot_id: facts.context_snapshot_id, request_sequence: facts.request_sequence });
          const existing = db.query('SELECT id FROM invoice_candidates WHERE tool_call_id=?').get(facts.tool_call_id) as { id: number } | null;
          if (existing) {
            const candidate = candidateSnapshot(db, queryCandidateRow(db, existing.id, facts.job_id));
            if (candidate.snapshot.runId !== input.runId || stableJson({ fields: candidate.snapshot.fields, lines: candidate.snapshot.lines, notes: candidate.snapshot.notes })
              !== stableJson(draft) || !sameContextReference(candidate.snapshot.context, toolContext))
              return { ok: false as const, error: appError('state_conflict', 'runtime', '同一 ToolCall 已提交了不同候选。') };
            return { ok: true as const, candidate, created: false };
          }
          if (facts.session_id < 1 || facts.document_version.length < 1 || !['running'].includes(facts.tool_status)) {
            return { ok: false as const, error: appError('state_conflict', 'runtime', '候选来源上下文无效。') };
          }
          const sequence = (db.query('SELECT COALESCE(MAX(sequence),0)+1 AS next FROM invoice_candidates WHERE job_id=?')
            .get(facts.job_id) as { next: number }).next;
          const inserted = db.query(`INSERT INTO invoice_candidates(job_id,run_id,tool_call_id,sequence,origin,status,fields_json,lines_json,issues_json,created_at,context_snapshot_id,request_sequence)
            VALUES (?,?,?,?,'model','generated',?,?,?,?,?,?)`).run(facts.job_id, input.runId, facts.tool_call_id, sequence,
            asJson({ version: 1, values: draft.fields }), asJson({ version: 1, items: draft.lines }),
            asJson({ version: 1, notes: draft.notes, checks, items: issues }), input.at,
            toolContext?.snapshotId ?? null, toolContext?.requestSequence ?? null);
          const candidateId = Number(inserted.lastInsertRowid);
          if (!Number.isSafeInteger(candidateId) || candidateId < 1) throw new Error('unsafe_candidate_id');
          if (invoiceScope) {
            const phase = invoiceScope.scope.invoiceWork!;
            if (db.query(`UPDATE invoice_work_items SET candidate_id=?,candidate_sequence=?,revision=revision+1,updated_at=?
              WHERE id=? AND work_id=? AND job_id=? AND disposition='unresolved' AND revision<9007199254740991`)
              .run(candidateId, sequence, input.at, phase.itemId, phase.workId, facts.job_id).changes !== 1) throw new Error('invoice_work_candidate_item_changed');
            if (db.query('UPDATE invoice_works SET revision=revision+1,updated_at=? WHERE id=? AND status=\'open\' AND revision<9007199254740991')
              .run(input.at, phase.workId).changes !== 1) throw new Error('invoice_work_candidate_work_changed');
            db.query("UPDATE jobs SET current_candidate_id=?,status='waiting',status_reason='Candidate prepared for human review.',updated_at=? WHERE id=?")
              .run(candidateId, input.at, facts.job_id);
          }
          db.query(`INSERT INTO business_events(type,occurred_at,actor_source,operation_ref,document_id,job_id,candidate_id,run_id,result,safe_summary)
            VALUES ('candidate_generated',?,'agent',?,?,?,?,?,'succeeded','Invoice candidate generated')`)
            .run(input.at, `tool-call-id:${facts.tool_call_id}`, input.documentId, facts.job_id, candidateId, input.runId);
          const candidate = candidateSnapshot(db, queryCandidateRow(db, candidateId, facts.job_id));
          return { ok: true as const, candidate, created: true };
        });
        if (!committed.ok) return committed;
        if (!committed.data.ok) return fail(committed.data.error);
        const snapshot = committed.data.candidate.snapshot;
        return ok({ candidate: snapshot, created: committed.data.created, receipt: {
          candidateId: snapshot.candidateId, jobId: snapshot.jobId, sequence: snapshot.sequence,
          issueCount: snapshot.issueCount, checks: snapshot.checks,
        } });
      } catch {
        return fail(databaseError('候选事务提交失败。'));
      }
    },

    listByJob(input) {
      try {
        if (!Number.isSafeInteger(input.jobId) || input.jobId < 1 || !Number.isSafeInteger(input.limit) || input.limit < 1 || input.limit > 100
          || input.beforeSequence !== null && (!Number.isSafeInteger(input.beforeSequence) || input.beforeSequence < 1)) {
          return fail(appError('input_invalid', 'input', 'Candidate 分页参数无效。'));
        }
        if (!readJob(db, input.jobId)) return fail(appError('job_not_found', 'input', 'Job 不存在。'));
        const rows = input.beforeSequence === null
          ? db.query('SELECT id FROM invoice_candidates WHERE job_id=? ORDER BY sequence DESC LIMIT ?').all(input.jobId, input.limit + 1)
          : db.query('SELECT id FROM invoice_candidates WHERE job_id=? AND sequence<? ORDER BY sequence DESC LIMIT ?')
            .all(input.jobId, input.beforeSequence, input.limit + 1);
        const items = (rows as Array<{ id: number }>).map(({ id }) => candidateSnapshot(db, queryCandidateRow(db, id, input.jobId)).snapshot)
          .map(({ candidateId, jobId, runId, sequence, status, issueCount, createdAt, context, origin, basedOnCandidateId }) =>
            ({ candidateId, jobId, runId, sequence, status, issueCount, createdAt, context,
              ...(origin === undefined ? {} : { origin, basedOnCandidateId }) }));
        const hasMore = items.length > input.limit;
        const page = hasMore ? items.slice(0, input.limit) : items;
        return ok({ items: page, nextBeforeSequence: hasMore ? page.at(-1)?.sequence ?? null : null });
      } catch { return fail(appError('storage_corrupt', 'storage', 'Candidate 列表无法读取。')); }
    },

    readByJob(input) {
      try {
        if (!Number.isSafeInteger(input.jobId) || input.jobId < 1 || !Number.isSafeInteger(input.candidateId) || input.candidateId < 1) {
          return fail(appError('input_invalid', 'input', 'Candidate 查询参数无效。'));
        }
        if (!readJob(db, input.jobId)) return fail(appError('job_not_found', 'input', 'Job 不存在。'));
        const row = queryCandidateRow(db, input.candidateId, input.jobId);
        if (!row) return fail(appError('candidate_not_found', 'input', '此 Job 下不存在该 Candidate。'));
        const { snapshot, documentRef } = candidateSnapshot(db, row);
        return ok({ documentRef, candidate: snapshot });
      } catch { return fail(appError('storage_corrupt', 'storage', 'Candidate 无法读取。')); }
    },

    listForRun(input) {
      try {
        if (!Number.isSafeInteger(input.runId) || input.runId < 1 || !Number.isSafeInteger(input.limit)
          || input.limit < 1 || input.limit > MAX_INVOICE_TOOL_PAGE_SIZE
          || input.beforeSequence !== null && (!Number.isSafeInteger(input.beforeSequence) || input.beforeSequence < 1)) {
          return fail(appError('input_invalid', 'input', '候选分页参数无效。'));
        }
        const owned = runForCandidate(input); if (!owned.ok) return owned;
        const run = owned.data;
        if (!run?.job_id) return fail(appError('state_conflict', 'runtime', '当前 Run 没有归属 Job。'));
        const rows = input.beforeSequence === null
          ? db.query('SELECT * FROM invoice_candidates WHERE job_id=? ORDER BY sequence DESC LIMIT ?').all(run.job_id, input.limit + 1)
          : db.query('SELECT * FROM invoice_candidates WHERE job_id=? AND sequence<? ORDER BY sequence DESC LIMIT ?').all(run.job_id, input.beforeSequence, input.limit + 1);
        const items = (rows as Array<{ id: number }>).map((row) => {
          const record = candidateSnapshot(db, queryCandidateRow(db, row.id, run.job_id!)).snapshot;
          return { candidateId: record.candidateId, runId: record.runId, sequence: record.sequence, issueCount: record.issueCount,
            ...(record.origin === undefined ? {} : { origin: record.origin, basedOnCandidateId: record.basedOnCandidateId }) };
        });
        const hasMore = items.length > input.limit;
        const page = hasMore ? items.slice(0, input.limit) : items;
        return ok({ jobId: run.job_id, candidates: page, nextBeforeSequence: hasMore ? page.at(-1)?.sequence ?? null : null });
      } catch { return fail(appError('storage_corrupt', 'storage', '候选列表无法读取。')); }
    },

    readForRun(input) {
      try {
        if (!Number.isSafeInteger(input.runId) || input.runId < 1 || !Number.isSafeInteger(input.candidateId) || input.candidateId < 1) {
          return fail(appError('input_invalid', 'input', 'Candidate ID 无效。'));
        }
        const owned = runForCandidate(input); if (!owned.ok) return owned;
        const run = owned.data;
        if (!run?.job_id) return fail(appError('candidate_not_found', 'input', 'Candidate 不存在。'));
        const row = queryCandidateRow(db, input.candidateId, run.job_id);
        if (!row) return fail(appError('candidate_not_found', 'input', 'Candidate 不存在。'));
        const { snapshot, documentRef } = candidateSnapshot(db, row);
        return ok({ candidateId: snapshot.candidateId, jobId: snapshot.jobId, runId: snapshot.runId,
          sequence: snapshot.sequence, issueCount: snapshot.issueCount,
          documentRef, toolCallId: snapshot.toolCallId,
          candidate: { fields: snapshot.fields, lines: snapshot.lines, notes: snapshot.notes }, checks: snapshot.checks, issues: snapshot.issues,
          ...(snapshot.origin === undefined ? {} : { origin: snapshot.origin, basedOnCandidateId: snapshot.basedOnCandidateId }) });
      } catch { return fail(appError('storage_corrupt', 'storage', 'Candidate 无法读取。')); }
    },
  };
}

function verifyInputCommandOwner(db: Database, row: RunRow, config: Record<string, unknown>, started: boolean): void {
  const definitions = config.inputDefinitions === undefined ? null : FrozenInputDefinitionsSchema.parse(config.inputDefinitions);
  if (definitions?.command?.kind !== 'subagent') return;
  if (!started && config.inputCommandReceipt === undefined) return;
  const receipt = InputCommandReceiptSchema.parse(config.inputCommandReceipt);
  const input = db.query('SELECT session_id,run_id,content_json FROM session_inputs WHERE id=?').get(receipt.inputId) as
    { session_id: number; run_id: number; content_json: string } | null;
  const native = db.query('SELECT native_session_id FROM sessions WHERE id=?').get(row.session_id) as { native_session_id: string } | null;
  const content = input && readJson(input.content_json, 'command_input');
  const assembly = ExtensionAssemblyEvidenceSchema.parse(config.extensionAssembly);
  if (row.kind !== 'agent' || receipt.runId !== row.id || receipt.sessionId !== row.session_id
    || input?.run_id !== row.id || input.session_id !== row.session_id || receipt.nativeSessionId !== native?.native_session_id
    || !content || typeof content !== 'object' || !isDeepStrictEqual(Reflect.get(content, 'inputCommand'), definitions.command)
    || !assembly.instances.some(instance => instance.instanceId === receipt.instanceId && instance.ref.id === 'subagents'
      && instance.registeredCommands.includes('subagent'))) throw new Error('invalid_input_command_owner');
}

type DurableRunWorkRow = { id: number; session_id: number; agent_revision: number; configuration_json: string;
  budget_json: string; current_attempt_id: number | null; status: string; goal: string };
type DurableRunAttemptRow = { id: number; work_id: number; run_id: number | null; stop_requested_at: string | null; stopped_at: string | null };

function runRuntimeKind(db: Database, row: Pick<RunRow, 'kind' | 'session_id'>): SessionRuntimeKind {
  if (row.kind === 'provider') return 'agent_session';
  const session = db.query<{ runtime_kind?: SessionRuntimeKind }, [number | null]>('SELECT * FROM sessions WHERE id=?').get(row.session_id);
  if (!session) throw new Error('invalid_run_session_reference');
  return SessionRuntimeKindSchema.parse(session.runtime_kind ?? 'agent_session');
}

function durableConfigMatchesWork(db: Database, config: DurableRunConfigSnapshot, owner: DurableRunWorkRow): boolean {
  const fixed = PersonalAgentConfigurationSchema.parse(readJson(owner.configuration_json, 'durable_configuration'));
  const authorization = DurableWorkBudgetSchema.parse(readJson(owner.budget_json, 'durable_budget'));
  const session = db.query<{ durable_runtime_id: string }, [number]>('SELECT durable_runtime_id FROM sessions WHERE id=?').get(owner.session_id);
  return session !== null && (session.durable_runtime_id !== 'local') === (authorization.limits.cloud === true)
    && config.limits.cloud === authorization.limits.cloud
    && config.durable.workId === owner.id && config.durable.configurationRevision === owner.agent_revision
    && isDeepStrictEqual(config.resources, fixed.resources) && isDeepStrictEqual(config.extensions, fixed.extensions)
    && config.workingDirectory === fixed.workingDirectory
    && (['maxModelCalls', 'maxToolCalls', 'toolTimeoutMs', 'maxToolFeedbackBytes'] as const)
      .every(key => config.runtimeBudget[key] <= authorization.runtimeBudget[key])
    && config.limits.timeoutMs <= authorization.limits.timeoutMs && config.limits.stopGraceMs <= authorization.limits.stopGraceMs;
}

function durableSessionAllowsRun(db: Database, sessionId: DbId): boolean {
  const session = db.query<{ runtime_kind: SessionRuntimeKind; native_session_id: string | null; status: string;
    hidden_at: string | null; metadata_json: string }, [number]>('SELECT * FROM sessions WHERE id=?').get(sessionId);
  return session !== null && session.runtime_kind === 'durable' && session.native_session_id === null && session.hidden_at === null
    && session.status === 'active' && parseSessionMetadata(session.metadata_json).delete_pending !== true && !parseSessionModelUse(session.metadata_json);
}

function durableRunOwner(db: Database, row: RunRow, config: DurableRunConfigSnapshot, scope: DurableRunScope) {
  const attempt = db.query<DurableRunAttemptRow, [number]>('SELECT * FROM invoice_work_attempts WHERE run_id=?').get(row.id);
  const owner = attempt && db.query<DurableRunWorkRow, [number]>('SELECT * FROM invoice_works WHERE id=?').get(attempt.work_id);
  if (row.kind !== 'agent' || row.job_id != null || row.parent_run_id != null || !attempt || !owner
    || owner.session_id !== row.session_id || config.durable.attemptId !== attempt.id || scope.attemptId !== attempt.id
    || scope.workId !== owner.id || row.goal !== owner.goal || !durableConfigMatchesWork(db, config, owner)) throw new Error('invalid_durable_run_owner');
  const fixed = PersonalAgentConfigurationSchema.parse(readJson(owner.configuration_json, 'durable_configuration'));
  if (!isDeepStrictEqual(scope.allowedTools, fixed.tools)) throw new Error('invalid_durable_run_scope');
  return { owner, attempt };
}

function durableSubagentParent(db: Database, config: DurableSubagentConfigSnapshot, scope: DurableSubagentRunScope) {
  const conflict = () => new MemoryCommitFault(appError('subagent_origin_invalid', 'runtime', 'The Durable child differs from its original parent delegation.'));
  const origin = { parentRunId: scope.parentRunId, originToolCallId: scope.originToolCallId, phaseId: scope.phaseId,
    itemId: scope.itemId, parentRequestId: scope.parentRequestId, role: scope.role };
  if (!isDeepStrictEqual(origin, config.subagent) || config.durable.workId !== scope.workId || config.durable.attemptId !== scope.attemptId) throw conflict();
  const parentRow = db.query<RunRow, [number]>('SELECT * FROM runs WHERE id=?').get(scope.parentRunId);
  if (!parentRow || parentRow.kind !== 'agent' || runRuntimeKind(db, parentRow) !== 'durable') throw conflict();
  const parent = snapshotFromRow(db, parentRow), parentConfig = DurableRunConfigSnapshotSchema.parse(parent.config);
  const binding = db.query<{ scope_json: string; work_id: number; attempt_id: number; item_id: number | null; request_id: string }, [number, number, number]>(`SELECT b.scope_json,
    p.work_id,p.attempt_id,p.item_id,p.request_id FROM invoice_work_tool_calls b JOIN invoice_work_phases p ON p.id=b.phase_id
    JOIN invoice_work_attempts a ON a.id=p.attempt_id AND a.work_id=p.work_id
    WHERE b.tool_call_id=? AND b.phase_id=? AND a.run_id=?`).get(scope.originToolCallId, scope.phaseId, parentRow.id);
  const tool = createToolCallRepository(db).getById(scope.originToolCallId);
  if (!binding || !tool.ok || tool.data.runId !== parentRow.id || tool.data.sessionId !== parentRow.session_id || tool.data.toolName !== 'Agent'
    || !/^durable-task:[1-9][0-9]*$/.test(tool.data.nativeToolCallId)
    || !Number.isSafeInteger(Number(tool.data.nativeToolCallId.slice('durable-task:'.length)))
    || binding.work_id !== scope.workId || binding.attempt_id !== scope.attemptId || binding.item_id !== scope.itemId
    || binding.request_id !== scope.parentRequestId || !DurableRunScopeSchema.parse(parent.scope).allowedTools.includes('Agent')) throw conflict();
  const args = DelegateArgsSchema.parse(tool.data.args.final), parentScope = RunScopeSchema.parse(readJson(binding.scope_json, 'parent_tool_scope'));
  if (args.subagent_type !== scope.role || !parentScope.allowedTools.includes('Agent')
    || scope.allowedTools.some((name: string) => !parentScope.allowedTools.includes(name))
    || scope.allowedDocumentIds.some((id: number) => !parentScope.allowedDocumentIds.includes(id))
    || scope.allowedArtifactIds.some((id: number) => !parentScope.allowedArtifactIds.includes(id))
    || scope.allowedResourcePaths.some((path: string) => !parentScope.allowedResourcePaths.includes(path))
    || ['name', 'revision', 'requestedModel', 'resolvedModel', 'api', 'endpoint', 'sdk', 'parameters', 'durable', 'resources', 'extensions', 'workingDirectory']
      .some(key => !isDeepStrictEqual(Reflect.get(config, key), Reflect.get(parentConfig, key)))
    || (Object.keys(parentConfig.runtimeBudget) as Array<keyof typeof parentConfig.runtimeBudget>)
      .some(key => config.runtimeBudget[key] > parentConfig.runtimeBudget[key])
    || config.limits.cloud !== parentConfig.limits.cloud || config.limits.timeoutMs > parentConfig.limits.timeoutMs
    || config.limits.stopGraceMs > parentConfig.limits.stopGraceMs) throw conflict();
  return { parentRow, parent, parentScope, tool: tool.data, args };
}

function durableSubagentOwner(db: Database, row: RunRow, config: DurableSubagentConfigSnapshot, scope: DurableSubagentRunScope) {
  const original = durableSubagentParent(db, config, scope);
  const session = db.query<{ runtime_kind: string; native_session_id: string | null; durable_runtime_id: string; cloud_workspace_id: string | null }, [number | null]>('SELECT * FROM sessions WHERE id=?').get(row.session_id);
  const parentSession = db.query<{ durable_runtime_id: string; cloud_workspace_id: string | null }, [number | null]>('SELECT durable_runtime_id,cloud_workspace_id FROM sessions WHERE id=?').get(original.parentRow.session_id);
  const input = validatedInput(readJson(row.input_json, 'input'));
  if (row.kind !== 'subagent' || row.job_id != null || row.parent_run_id !== scope.parentRunId || row.origin_tool_call_id !== scope.originToolCallId
    || row.plugin_agent_id !== original.tool.nativeToolCallId || row.session_id === original.parentRow.session_id
    || session?.runtime_kind !== 'durable' || session.native_session_id !== null || !parentSession
    || session.durable_runtime_id !== parentSession.durable_runtime_id || session.cloud_workspace_id !== parentSession.cloud_workspace_id
    || row.current_context_snapshot_id != null || row.context_observations_json != null
    || input.version !== 1 || input.goal !== original.args.description || input.text !== original.args.prompt || row.goal !== original.args.description)
    throw new Error('invalid_durable_child_owner');
  return original;
}

function verifyDurableSubagentParent(db: Database, original: ReturnType<typeof durableSubagentParent>) {
  if (original.parentRow.status !== 'running' || original.parentRow.cancel_requested_at !== null || original.tool.status !== 'running')
    throw new MemoryCommitFault(appError('subagent_parent_closed', 'runtime', 'The original parent is no longer accepting child execution.'));
  const allowed = verifyInvoiceWorkToolScope(db, { runId: original.parentRow.id, sessionId: Number(original.parentRow.session_id), scope: original.parentScope });
  if (!allowed.ok) throw new MemoryCommitFault(allowed.error);
}

function snapshotFromRow(db: Database, row: RunRow): RunSnapshot {
  const runtimeKind = runRuntimeKind(db, row);
  const context = runtimeKind === 'durable' ? { pointer: row.current_context_snapshot_id ?? null } : readRunContextOwner(db, row);
  const output = row.output_json === null ? null : validatedOutput(readJson(row.output_json, 'output'), row.kind, runtimeKind);
  const error = validatedError(readJson(row.error_json ?? 'null', 'error'));
  const input = validatedInput(readJson(row.input_json, 'input'));
  const config = validatedConfig(readJson(row.config_json, 'config'), row.kind, runtimeKind);
  if (runtimeKind === 'agent_session') {
    verifyInputCommandOwner(db, row, config, row.started_at !== null);
    if (row.kind === 'agent' && row.status === 'running' && Object.hasOwn(config, 'extensions') && !Object.hasOwn(config, 'extensionAssembly')) throw new Error('missing_extension_assembly');
  }
  const usage = validatedUsage(readJson(row.usage_json, 'usage'));
  const cleanup = validatedCleanup(readJson(row.cleanup_json, 'cleanup'));
  const base = {
    runId: row.id,
    currentContextSnapshotId: context.pointer,
    status: row.status,
    input,
    config,
    output,
    usage,
    tokens: {
      inputTokens: row.input_tokens,
      outputTokens: row.output_tokens,
      totalTokens: row.total_tokens,
      cost: row.cost,
      usageComplete: row.usage_complete === 1,
    },
    durationMs: row.duration_ms,
    toolCallCount: row.tool_call_count,
    error,
    cleanup,
    createdAt: row.created_at,
    startedAt: row.started_at,
    endedAt: row.ended_at,
    cancelRequestedAt: row.cancel_requested_at,
    stoppedAt: row.stopped_at,
  };
  if (row.kind === 'provider') {
    if (row.session_id !== null || row.scope_json !== null || (row.job_id !== null && row.job_id !== undefined)) throw new Error('invalid_provider_session_reference');
    return { ...base, jobId: null, kind: 'provider', sessionId: null, scope: null };
  }
  if (!Number.isSafeInteger(row.session_id) || Number(row.session_id) <= 0 || row.scope_json === null) {
    throw new Error('invalid_agent_session_reference');
  }
  if (runtimeKind === 'durable') {
    if (row.kind === 'subagent') {
      const frozen = DurableSubagentConfigSnapshotSchema.parse(config), scope = DurableSubagentRunScopeSchema.parse(readJson(row.scope_json, 'scope'));
      durableSubagentOwner(db, row, frozen, scope);
      if (output !== null) {
        const value = DurableSubagentRunOutputSchema.parse(output);
        if (value.durable.workId !== scope.workId || value.durable.attemptId !== scope.attemptId || !isDeepStrictEqual(value.subagent, frozen.subagent))
          throw new Error('invalid_durable_child_output_owner');
      }
      return { ...base, kind: 'subagent', runtimeKind: 'durable', jobId: null, sessionId: Number(row.session_id), scope,
        parentRunId: scope.parentRunId, originToolCallId: scope.originToolCallId };
    }
    const frozen = DurableRunConfigSnapshotSchema.parse(config), scope = DurableRunScopeSchema.parse(readJson(row.scope_json, 'scope'));
    durableRunOwner(db, row, frozen, scope);
    if (input.version !== 1 || input.goal !== row.goal || !Number.isSafeInteger(input.messageTimestamp)) throw new Error('invalid_durable_run_input');
    if (output !== null) {
      const value = DurableRunOutputSchema.parse(output);
      if (!isDeepStrictEqual(value.durable, { workId: scope.workId, attemptId: scope.attemptId })) throw new Error('invalid_durable_output_owner');
    }
    if (context.pointer !== null) {
      const snapshot = db.query<{ run_id: number; session_id: number }, [number]>('SELECT run_id,session_id FROM context_snapshots WHERE id=?').get(context.pointer);
      if (!snapshot || snapshot.run_id !== row.id || snapshot.session_id !== row.session_id) throw new Error('invalid_durable_context_owner');
    }
    return { ...base, kind: 'agent', runtimeKind: 'durable', jobId: null, sessionId: Number(row.session_id), scope };
  }
  if (row.kind === 'subagent') {
    const provenance = SubagentProvenanceSchema.parse(config.subagent), scope = RunScopeSchema.parse(readJson(row.scope_json, 'scope'));
    if (!Number.isSafeInteger(row.parent_run_id) || !Number.isSafeInteger(row.origin_tool_call_id) || !row.plugin_agent_id
      || scope.allowedTools.some(name => !(provenance.definition?.tools ?? SUBAGENT_TOOL_NAMES as readonly string[]).includes(name))) throw new Error('invalid_subagent_origin');
    const origin = db.query(`SELECT p.kind,p.session_id,s.native_session_id,t.run_id,t.session_id AS tool_session_id,
      t.context_snapshot_id,t.request_sequence,t.tool_name FROM runs p JOIN sessions s ON s.id=p.session_id
      JOIN tool_calls t ON t.id=? WHERE p.id=?`).get(row.origin_tool_call_id, row.parent_run_id) as {
        kind: string; session_id: number; native_session_id: string; run_id: number; tool_session_id: number;
        context_snapshot_id: number; request_sequence: number; tool_name: string } | null;
    const input = db.query('SELECT run_id,session_id FROM session_inputs WHERE id=?').get(provenance.childInputId) as { run_id: number; session_id: number } | null;
    const parentRow = db.query('SELECT * FROM runs WHERE id=?').get(row.parent_run_id) as RunRow | null;
    const parentBinding = parentRow && readRunContextOwner(db, parentRow).observations?.requests
      .find(request => request.binding.requestSequence === provenance.parentRequestSequence)?.binding;
    const childSession = db.query('SELECT native_session_id FROM sessions WHERE id=?').get(row.session_id) as { native_session_id: string } | null;
    if (!origin || origin.kind !== 'agent' || origin.session_id === row.session_id || origin.run_id !== row.parent_run_id
      || origin.tool_session_id !== origin.session_id || origin.tool_name !== 'Agent'
      || origin.native_session_id !== provenance.parentNativeSessionId || origin.context_snapshot_id !== provenance.parentContextSnapshotId
      || origin.request_sequence !== provenance.parentRequestSequence || input?.run_id !== row.id || input.session_id !== row.session_id
      || parentBinding?.inputId !== provenance.parentInputId || parentBinding.snapshotId !== provenance.parentContextSnapshotId
      || parentBinding.nativeSessionId !== provenance.parentNativeSessionId
      || (config.agent as RuntimeAgentConfigFacts).nativeSessionId !== childSession?.native_session_id)
      throw new Error('invalid_subagent_origin');
    return { ...base, kind: 'subagent', jobId: row.job_id ?? null, sessionId: Number(row.session_id), scope,
      parentRunId: Number(row.parent_run_id), originToolCallId: Number(row.origin_tool_call_id), pluginAgentId: row.plugin_agent_id };
  }
  return {
    ...base,
    jobId: row.job_id ?? null,
    kind: 'agent',
    sessionId: Number(row.session_id),
    scope: validatedScope(readJson(row.scope_json, 'scope')),
  };
}

const usageKeys: readonly (keyof SdkUsageValues)[] = [
  'input', 'output', 'cacheRead', 'cacheWrite', 'totalTokens',
  'costInput', 'costOutput', 'costCacheRead', 'costCacheWrite', 'costTotal',
];

function tokenConflicts(current: TokenColumns, incoming: TokenColumns): boolean {
  return (['inputTokens', 'outputTokens', 'totalTokens', 'cost'] as const)
    .some(key => current[key] !== null && incoming[key] !== null && current[key] !== incoming[key]);
}
function usageConflicts(current: UsageRecord, incoming: UsageRecord): boolean {
  if ((current.attemptsComplete || incoming.attemptsComplete) && current.attempts !== null && incoming.attempts !== null
    && current.attempts !== incoming.attempts) return true;
  if (usageKeys.some(key => current.sdkValues?.[key] != null && incoming.sdkValues?.[key] != null
    && current.sdkValues[key] !== incoming.sdkValues[key])) return true;
  if (current.version !== 2 || incoming.version !== 2) return false;
  return current.calls.some(call => {
    const next = incoming.calls.find(value => value.callSequence === call.callSequence);
    return next !== undefined && (usageConflicts(call.usage, next.usage) || tokenConflicts(call.tokens, next.tokens));
  });
}
function usageFacts(usage: UsageRecord): unknown {
  const { updatedAt: _updatedAt, ...facts } = usage;
  return usage.version === 2 ? { ...facts, calls: usage.calls.map(call => ({ ...call, usage: usageFacts(call.usage) })) } : facts;
}

function mergeUsage(current: UsageRecordV1, incoming: UsageRecordV1): UsageRecordV1;
function mergeUsage(current: UsageRecord, incoming: UsageRecord): UsageRecord;
function mergeUsage(current: UsageRecord, incoming: UsageRecord): UsageRecord {
  const currentValues = current.sdkValues;
  const incomingValues = incoming.sdkValues;
  const mergedValues = currentValues !== null || incomingValues !== null
    ? usageKeys.reduce<SdkUsageValues>((result, key) => {
      result[key] = currentValues?.[key] ?? incomingValues?.[key] ?? null;
      return result;
    }, {
      input: null, output: null, cacheRead: null, cacheWrite: null, totalTokens: null,
      costInput: null, costOutput: null, costCacheRead: null, costCacheWrite: null, costTotal: null,
    })
    : null;
  const source = current.source === 'sdk' || incoming.source === 'sdk' ? 'sdk' : current.source;
  const merged: UsageRecordV1 = {
    version: 1,
    source,
    reason: current.source === 'sdk' ? current.reason
      : incoming.source === 'sdk' ? incoming.reason : incoming.reason ?? current.reason,
    sdkValues: mergedValues,
    attempts: current.attempts ?? incoming.attempts,
    attemptsComplete: current.attemptsComplete || incoming.attemptsComplete,
    costSource: current.costSource ?? incoming.costSource,
    updatedAt: incoming.updatedAt,
  };
  if (current.version === 1 && incoming.version === 1) return merged;
  const calls = new Map<number, UsageRecordV2['calls'][number]>();
  for (const record of [current, incoming]) {
    if (record.version !== 2) continue;
    for (const call of record.calls) {
      const previous = calls.get(call.callSequence);
      calls.set(call.callSequence, previous ? {
        callSequence: call.callSequence,
        usage: mergeUsage(previous.usage, call.usage),
        tokens: {
          inputTokens: previous.tokens.inputTokens ?? call.tokens.inputTokens,
          outputTokens: previous.tokens.outputTokens ?? call.tokens.outputTokens,
          totalTokens: previous.tokens.totalTokens ?? call.tokens.totalTokens,
          cost: previous.tokens.cost ?? call.tokens.cost,
          usageComplete: previous.tokens.usageComplete || call.tokens.usageComplete,
        },
      } : call);
    }
  }
  return UsageRecordV2Schema.parse({ ...merged, version: 2,
    calls: [...calls.values()].sort((a, b) => a.callSequence - b.callSequence) });
}

function transaction<T>(db: Database, fn: () => T, events?: RuntimeEventStore): Result<T> {
  try {
    return ok(events ? events.withTransaction(fn) : db.transaction(fn).immediate());
  } catch (error) {
    if (error instanceof MemoryCommitFault) return fail(error.error);
    if (error instanceof NativeOriginFault) return fail(error.error);
    if (isBusyConstraint(error)) {
      return fail(appError('runtime_busy', 'runtime', '已有 Provider Run 正在执行。'));
    }
    return fail(databaseError());
  }
}

function hasBusinessHistory(db: Database, sessionId: DbId): boolean {
  return db.query(`SELECT 1 AS present WHERE
    EXISTS (SELECT 1 FROM runs WHERE session_id=? AND job_id IS NOT NULL)
    OR EXISTS (SELECT 1 FROM tool_calls WHERE session_id=?)
    OR EXISTS (SELECT 1 FROM business_events event JOIN runs run ON run.id=event.run_id WHERE run.session_id=?)
    OR EXISTS (SELECT 1 FROM invoice_candidates candidate JOIN runs run ON run.id=candidate.run_id WHERE run.session_id=?)`)
    .get(sessionId, sessionId, sessionId, sessionId) !== null
    || hasTable(db, 'research_tasks') && db.query('SELECT 1 FROM research_tasks WHERE session_id=?').get(sessionId) !== null;
}

function readSessionRow(db: Database, value: unknown): SessionRow {
  const row = sessionRow(value);
  let historyState: SessionHistoryState = 'legacy-read-only';
  let nativeUnusable = false;
  try {
    const history = readNativeHistory(db, row.sessionId);
    if (history) { historyState = 'recoverable'; nativeUnusable = history.unusable; }
  } catch { historyState = 'invalid'; }
  return { ...row, hasBusinessHistory: hasBusinessHistory(db, row.sessionId), historyState, nativeUnusable };
}

function readNativeHistory(db: Database, sessionId: DbId): NativeSessionHistory | null {
  return loadNativeHistoryInTransaction(db, sessionId)?.history ?? null;
}

function hasTable(db: Database, table: string): boolean {
  return db.query("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?").get(table) !== null;
}

export function createSessionRepository(db: Database, events?: RuntimeEventStore): SessionRepository {
  const writeTransaction = <T>(fn: () => T) => transaction(db, fn, events);
  const readAuthorization = (sessionId: DbId, origins = createNativeOriginReader(db)): Result<boolean> => {
    try {
      return ok(readTransaction(db, () => origins.ancestors(sessionId).some(owner => {
        const row = db.query('SELECT metadata_json FROM sessions WHERE id=?').get(owner) as { metadata_json: string } | null;
        if (!row) throw new NativeOriginFault();
        return parseSessionModelUse(row.metadata_json) !== null;
      })));
    } catch (error) { return fail(error instanceof NativeOriginFault ? error.error
      : appError('storage_read_failed', 'storage', 'Session authorization could not be read.', true)); }
  };
  function create(input: NewAgentSession): Result<AgentSessionRow>;
  function create(input: NewDurableSession): Result<DurableSessionRow>;
  function create(input: NewSession): Result<SessionRow>;
  function create(input: NewSession): Result<SessionRow> {
    if (input.runtimeKind === 'durable' && (input.nativeSessionId !== null || input.nativeHistory !== undefined || input.expectedRevision !== undefined))
      return fail(appError('input_invalid', 'input', 'Durable Sessions cannot contain Pi identity, history or Workspace admission.'));
    if (input.runtimeKind === 'durable') {
      const runtime = DurableRuntimeIdSchema.safeParse(input.durableRuntimeId ?? 'local');
      if (!runtime.success || (runtime.data === 'local' ? input.cloudWorkspaceId !== undefined : !CloudWorkspaceIdSchema.safeParse(input.cloudWorkspaceId).success))
        return fail(appError('input_invalid', 'input', 'Invalid Durable runtime or workspace owner.'));
    }
    const created = writeTransaction(() => {
      if (input.runtimeKind === 'durable' && input.durableRuntimeId && input.durableRuntimeId !== 'local'
        && db.query('SELECT id FROM sessions WHERE durable_runtime_id=? AND cloud_workspace_id IS NOT ? LIMIT 1')
          .get(input.durableRuntimeId, input.cloudWorkspaceId ?? null))
        throw new MemoryCommitFault(appError('state_conflict', 'session', 'The original runtime belongs to another workspace.'));
      if (input.expectedRevision !== undefined) {
        const workspace = ensureWorkspace(db, input.at) as { revision: number };
        if (workspace.revision !== input.expectedRevision || !revisionCanAdvance(workspace.revision)) return null;
      }
      const result = input.runtimeKind === 'durable'
        ? db.query("INSERT INTO sessions(runtime_kind,native_session_id,durable_runtime_id,cloud_workspace_id,title,created_at,updated_at,metadata_json) VALUES ('durable',NULL,?,?,?,?,?,?)")
          .run(input.durableRuntimeId ?? 'local', input.cloudWorkspaceId ?? null, input.title, input.at, input.at, asJson({ version: 1, model_use_blocked: null }))
        : db.query('INSERT INTO sessions(native_session_id,title,created_at,updated_at,metadata_json) VALUES (?,?,?,?,?)')
          .run(input.nativeSessionId, input.title, input.at, input.at, asJson({ version: 1, model_use_blocked: null }));
      const id = Number(result.lastInsertRowid);
      if (!Number.isSafeInteger(id) || id <= 0) throw new Error('unsafe_session_id');
      if (input.nativeHistory) commitInTransaction(db, { sessionId: id, expected: null, header: input.nativeHistory.header,
        appendEntries: input.nativeHistory.entries, leafId: input.nativeHistory.leafId, unusable: input.nativeHistory.unusable, contexts: [] }, events);
      if (input.expectedRevision !== undefined) {
        const changed = db.query(`UPDATE workspace SET active_session_id=?,revision=revision+1,updated_at=?
          WHERE id=1 AND revision=?`).run(id, input.at, input.expectedRevision).changes;
        if (changed !== 1) throw new Error('workspace_revision_raced');
      }
      return readSessionRow(db, db.query('SELECT * FROM sessions WHERE id=?').get(id));
    });
    if (!created.ok) return created;
    return created.data === null
      ? fail(appError('state_conflict', 'input', 'Workspace 已变化，请重新读取。', true))
      : ok(created.data);
  }
  return {
    isSubagentSession(sessionId) {
      try { return ok(db.query("SELECT id FROM runs WHERE kind='subagent' AND session_id=? LIMIT 1").get(sessionId) !== null); }
      catch { return fail(appError('storage_read_failed', 'storage', 'Child Session ownership could not be read.', true)); }
    },
    findFork(request) {
      try {
        const row = db.query<{ target_session_id: number | null; request_json: string }, [number, string]>(
          'SELECT target_session_id,request_json FROM session_forks WHERE source_session_id=? AND client_operation_id=?')
          .get(request.sourceSessionId, request.clientOperationId);
        if (!row) return ok(null);
        if (!isDeepStrictEqual(JSON.parse(row.request_json), request))
          return fail(appError('state_conflict', 'session', 'This fork operation has a different request.', true));
        return row.target_session_id === null
          ? fail(appError('session_history_unavailable', 'session', 'The original fork target was deleted.')) : ok(row.target_session_id);
      } catch { return fail(appError('storage_read_failed', 'storage', 'Fork operation could not be read.', true)); }
    },
    createFork({ request, history, frozen, qualify, at }) {
      const require = <T>(result: Result<T>): T => { if (!result.ok) throw new MemoryCommitFault(result.error); return result.data; };
      return writeTransaction(() => {
        if (db.query("SELECT id FROM runs WHERE kind='subagent' AND session_id=?").get(request.sourceSessionId))
          throw new MemoryCommitFault(appError('subagent_origin_invalid', 'runtime', 'Child Sessions do not accept public mutations.'));
        // Another writer can have committed this intent after detached preparation.
        const existing = require(this.findFork(request));
        if (existing !== null) return existing;
        if (db.query("SELECT id FROM runs WHERE kind='agent' AND session_id=? AND status IN ('created','running') LIMIT 1").get(request.sourceSessionId))
          throw new MemoryCommitFault(appError('session_busy', 'session', 'This Session has an active Run.', true));
        const current = require(this.readHistorySnapshot(request.sourceSessionId, value => ok(value)));
        require(qualify(current));
        if (!isDeepStrictEqual(current.bundle, frozen.bundle) || !isDeepStrictEqual(current.associations, frozen.associations))
          throw new MemoryCommitFault(appError('state_conflict', 'session', 'Fork source facts have changed.', true));
        if (!current.bundle.history || !isDeepStrictEqual(current.bundle.commit, request.expected))
          throw new MemoryCommitFault(appError('state_conflict', 'session', 'Fork source position has changed.', true));
        verifyNativeForkCopy(current.bundle.history, history, request.targetEntryId);
        const inserted = db.query('INSERT INTO sessions(native_session_id,title,created_at,updated_at,metadata_json) VALUES (?,?,?,?,?)')
          .run(history.header.id, request.title, at, at, asJson({ version: 1, model_use_blocked: null }));
        const target = Number(inserted.lastInsertRowid);
        if (!Number.isSafeInteger(target) || target <= 0) throw new Error('unsafe_session_id');
        commitInTransaction(db, { sessionId: target, expected: null, header: history.header, appendEntries: history.entries,
          leafId: history.leafId, unusable: false, contexts: [] }, events);
        db.query(`INSERT INTO session_forks(target_session_id,source_session_id,source_commit_revision,source_entry_count,
          source_leaf_id,selected_entry_id,inherited_entry_count,client_operation_id,request_json,created_at) VALUES(?,?,?,?,?,?,?,?,?,?)`)
          .run(target, request.sourceSessionId, request.expected.commitRevision, request.expected.entryCount, request.expected.leafId,
            request.targetEntryId, history.entries.length, request.clientOperationId, asJson(request), at);
        copySessionMemoryBinding(db, request.sourceSessionId, target, at);
        // Only a fresh reader after provenance exists may resolve copied NULL associations.
        require(this.readHistorySnapshot(target, value => value.blocked
          ? fail(appError('session_scope_revoked', 'session', 'Material access was revoked.')) : ok(value.bundle)));
        return target;
      });
    },
    markHistoryUnusable(sessionId) {
      const result = writeTransaction(() => markUnusableInTransaction(db, sessionId));
      return result.ok ? ok(undefined) : result;
    },
    recoverStoppedResearchHistory({ sessionId, researchId, planId }, complete) {
      return writeTransaction(() => {
        const unavailable = () => new MemoryCommitFault(appError('agent_session_unusable', 'session', '无法确认原研究会话可以安全继续。已保存的计划和证据仍可查看。'));
        const saved = this.readHistorySnapshot(sessionId, value => ok(value));
        if (!saved.ok) throw new MemoryCommitFault(saved.error);
        const { row, bundle, blocked } = saved.data;
        const { history, commit, seed } = bundle;
        if (blocked || row.status !== 'active' || row.deletePending || !history?.unusable || !commit?.leafId
          || commit.commitRevision === Number.MAX_SAFE_INTEGER) throw unavailable();
        const run = db.query<{ id: number; status: string; cleanup_json: string; error_json: string | null }, [number, number, number]>(`
          SELECT r.id, r.status, r.cleanup_json, r.error_json FROM research_tasks t
          JOIN research_runs rr ON rr.run_id=t.current_run_id AND rr.research_id=t.id AND rr.session_id=t.session_id
          JOIN runs r ON r.id=rr.run_id AND r.session_id=t.session_id
          WHERE t.id=? AND t.session_id=? AND t.current_plan_id=? AND rr.plan_id=t.current_plan_id AND rr.phase='researching'
            AND r.kind='agent' AND r.parent_run_id IS NULL AND r.status IN ('cancelled','failed') AND r.stopped_at IS NOT NULL
            AND NOT EXISTS(SELECT 1 FROM runs other WHERE other.session_id=t.session_id
              AND (other.id>r.id OR other.status IN ('created','running')))
        `).get(researchId, sessionId, planId);
        if (!run || !run.error_json) throw unavailable();
        const code = validatedError(JSON.parse(run.error_json))?.code;
        const budgetStop = run.status === 'failed' && code === 'tool_budget_exceeded';
        const userStop = run.status === 'cancelled' && code === 'agent_cancelled';
        const shutdownStop = run.status === 'failed' && code === 'runtime_shutdown';
        const deadlineStop = run.status === 'failed' && code === 'agent_timeout';
        if (!budgetStop && !userStop && !shutdownStop && !deadlineStop) throw unavailable();
        const cleanup = validatedCleanup(JSON.parse(run.cleanup_json));
        const stopReason = budgetStop ? code : shutdownStop ? 'shutdown' : deadlineStop ? 'timeout' : 'user';
        if (!cleanup.stopped || cleanup.stopReason !== stopReason || cleanup.lateObservationRequired || cleanup.errors.length) throw unavailable();
        if (!db.query("SELECT 1 FROM session_inputs WHERE session_id=? AND run_id=? AND status='consumed' AND processing_status=? AND native_entry_id IS NOT NULL").get(sessionId, run.id, run.status)
          || db.query("SELECT 1 FROM session_inputs WHERE session_id=? AND (status IN ('pending','unknown','admitted') OR processing_status='pending')").get(sessionId)) throw unavailable();
        const tools = db.query<{ status: string; effect: string; cleanup_json: string | null }, [number]>(
          'SELECT status,effect,cleanup_json FROM tool_calls WHERE run_id=?').all(run.id);
        if ((userStop && tools.length > 0 && !tools.some(tool => tool.status === 'cancelled')) || tools.some(tool => {
          if ((userStop && tool.effect !== 'READ') || !['succeeded', 'failed', 'cancelled'].includes(tool.status) || !tool.cleanup_json) return true;
          const settled = readToolCleanup(JSON.parse(tool.cleanup_json));
          return !settled.stopped || settled.errors.length > 0;
        })) throw unavailable();
        const leaf = history.entries.find(entry => entry.id === commit.leafId);
        const terminal = NativeAgentMessageSchema.safeParse(leaf?.message);
        const owned = (entryId: string) => seed.origins.some(origin => origin.nativeEntryId === entryId
          && origin.originSessionId === sessionId && origin.originRunId === run.id);
        if (leaf?.type !== 'message' || !terminal.success || terminal.data.role !== 'assistant' || !owned(leaf.id)) throw unavailable();
        const emptyStopError = terminal.data.stopReason === 'error' && terminal.data.content.length === 0
          && userStop && tools.length === 0;
        if (terminal.data.stopReason !== 'aborted' && !emptyStopError
          && !(shutdownStop && terminal.data.stopReason === 'error')) throw unavailable();
        let checkpoint = leaf.id;
        if (budgetStop) {
          const budget = db.query<{ limit: number }, [number]>(
            "SELECT json_extract(body_json,'$.execution.budget.maxToolCalls') AS 'limit' FROM research_plans WHERE id=?").get(planId);
          if (!budget || tools.length !== budget.limit || db.query('SELECT 1 FROM runs WHERE parent_run_id=?').get(run.id)
            || terminal.data.errorMessage !== code || terminal.data.content.length !== 1
            || terminal.data.content[0]?.type !== 'text' || terminal.data.content[0].text !== '') throw unavailable();
          const batch = history.entries.find(entry => entry.id === leaf.parentId);
          const refusal = NativeAgentMessageSchema.safeParse(batch?.message);
          if (batch?.type !== 'message' || !batch.parentId || !owned(batch.id) || !refusal.success
            || refusal.data.role !== 'assistant' || refusal.data.stopReason !== 'toolUse') throw unavailable();
          const calls = refusal.data.content.filter(part => part.type === 'toolCall');
          if (!calls.length || calls.some(call => db.query(
            'SELECT 1 FROM tool_calls WHERE session_id=? AND native_tool_call_id=?').get(sessionId, call.id))) throw unavailable();
          // Keep the original aborted branch. Only the active continuation moves before the denied batch.
          checkpoint = batch.parentId;
          if (!owned(checkpoint)) throw unavailable();
        }
        const candidate = { ...bundle, history: { ...history, leafId: checkpoint }, commit: { ...commit, leafId: checkpoint } };
        if (!complete(candidate)) throw unavailable();
        if (db.query(`UPDATE session_native_history SET leaf_id=?,unusable=0,commit_revision=commit_revision+1
          WHERE session_id=? AND unusable=1 AND commit_revision=? AND entry_count=? AND leaf_id=?`)
          .run(checkpoint, sessionId, commit.commitRevision, commit.entryCount, commit.leafId).changes !== 1) throw unavailable();
        return { ...row, nativeUnusable: false };
      });
    },
    create,
    bindDurableConversation(sessionId, nativeConversationId, at) {
      return writeTransaction(() => {
        const conflict = () => new MemoryCommitFault(appError('state_conflict', 'session', 'The original Durable Conversation binding differs.'));
        if (!Number.isSafeInteger(nativeConversationId) || nativeConversationId < 1) throw conflict();
        const current = this.get(sessionId); if (!current.ok) throw new MemoryCommitFault(current.error);
        if (current.data.runtimeKind !== 'durable') throw conflict();
        if (current.data.durableConversationId !== null) {
          if (current.data.durableConversationId !== nativeConversationId) throw conflict();
          return current.data;
        }
        if (db.query('SELECT id FROM sessions WHERE durable_runtime_id=? AND durable_conversation_id=? AND id!=?')
          .get(current.data.durableRuntimeId, nativeConversationId, sessionId)) throw conflict();
        if (db.query("UPDATE sessions SET durable_conversation_id=?,updated_at=? WHERE id=? AND runtime_kind='durable' AND durable_conversation_id IS NULL")
          .run(nativeConversationId, at, sessionId).changes !== 1) throw conflict();
        const bound = readSessionRow(db, db.query('SELECT * FROM sessions WHERE id=?').get(sessionId));
        if (bound.runtimeKind !== 'durable') throw conflict();
        return bound;
      });
    },
    get(sessionId) {
      try {
        const row = db.query('SELECT * FROM sessions WHERE id=?').get(sessionId);
        if (!row) return fail(appError('session_not_found', 'session', 'Session 不存在。'));
        return ok(readSessionRow(db, row));
      } catch {
        return fail(appError('storage_corrupt', 'storage', 'Session 事实无法读取。'));
      }
    },

    loadHistory(sessionId) {
      try { return ok(readNativeHistory(db, sessionId)); }
      catch { return fail(appError('session_history_invalid', 'session', 'Saved conversation history is invalid. Start a new chat.')); }
    },

    readHistorySnapshot(sessionId, read, writeInputIds = []) {
      try {
        return readTransaction(db, () => {
          const raw = db.query('SELECT * FROM sessions WHERE id=? AND hidden_at IS NULL').get(sessionId);
          if (!raw) return fail(appError('session_not_found', 'session', 'Session does not exist.'));
          const owner = sessionRow(raw);
          if (owner.runtimeKind !== 'agent_session') return fail(appError('session_runtime_mismatch', 'session', 'This Session belongs to the Durable business runtime.'));
          const origins = createNativeOriginReader(db);
          const bundle = origins.bundle(sessionId);
          // The bundle already passed the same strict native-history reader. Reuse
          // its state instead of loading and validating that body a second time.
          const row: AgentSessionRow = { ...owner, hasBusinessHistory: hasBusinessHistory(db, sessionId),
            historyState: bundle.history ? 'recoverable' : 'legacy-read-only', nativeUnusable: bundle.history?.unusable ?? false };
          const authorization = readAuthorization(sessionId, origins);
          if (!authorization.ok) return authorization;
          const blocked = authorization.data;
          const owners = [...new Set([sessionId, ...bundle.seed.origins.map(origin => origin.originSessionId)])].sort((a, b) => a - b);
          const associations = {
            entries: db.query<{ entry_id: string; run_id: number | null }, [number]>('SELECT entry_id,run_id FROM session_native_entries WHERE session_id=? ORDER BY sequence').all(sessionId),
            inputs: owners.flatMap(owner => {
              // Freeze associations of the proved prefix, including absent result links. An
              // ancestor may independently accept later Inputs while this position is moving.
              const entryIds = bundle.seed.origins.filter(origin => origin.originSessionId === owner).map(origin => origin.nativeEntryId);
              // Target copies must not acquire target-side associations either.
              if (owner === sessionId) entryIds.push(...(bundle.history?.entries.map(entry => entry.id) ?? []));
              const selected = JSON.stringify(entryIds);
              return db.query<Record<string, unknown>, [number, string, string, string]>(`SELECT * FROM session_inputs WHERE session_id=?
                AND (native_entry_id IN (SELECT value FROM json_each(?)) OR result_entry_id IN (SELECT value FROM json_each(?))
                  OR id IN (SELECT value FROM json_each(?))) ORDER BY id`)
                .all(owner, selected, selected, JSON.stringify(owner === sessionId ? writeInputIds : []));
            }),
          };
          return read({ row, bundle, blocked, associations });
        });
      } catch (error) { return evidenceReadFailure(error, 'History could not be read.'); }
    },

    loadHistoryForContext(sessionId) {
      try {
        return readTransaction(db, () => {
          if (!db.query('SELECT id FROM sessions WHERE id=?').get(sessionId)) return fail(appError('session_not_found', 'session', 'Session does not exist.'));
          return ok(createNativeOriginReader(db).bundle(sessionId));
        });
      } catch (error) {
        return fail(error instanceof SQLiteError ? appError('storage_read_failed', 'storage', 'Context history could not be read.', true)
          : appError('context_binding_unknown', 'runtime', 'Persisted input origins cannot be confirmed.'));
      }
    },

    readHistoryForDisplay(sessionId) {
      try {
        return ok(readTransaction(db, () => {
          if (!db.query('SELECT id FROM sessions WHERE id=?').get(sessionId))
            return { history: null, bindings: [], sessionInputs: [], origins: [] };
          const bundle = createNativeOriginReader(db).bundle(sessionId);
          const bindings = bundle.seed.origins.flatMap(origin => origin.originRunId === null ? []
            : [{ entryId: origin.nativeEntryId, runId: origin.originRunId }]);
          const sessionInputs = bundle.seed.inputs.flatMap(binding => {
            if (binding.inputId === null || binding.originRunId === null) return [];
            const row = db.query('SELECT content_json FROM session_inputs WHERE id=?').get(binding.inputId) as { content_json: string };
            return [{ inputId: binding.inputId, runId: binding.originRunId, nativeEntryId: binding.nativeEntryId,
              ...(bundle.seed.resourceExpansions?.find(value => value.inputId === binding.inputId && value.nativeEntryId === binding.nativeEntryId)
                ? { resourceExpansion: bundle.seed.resourceExpansions.find(value => value.inputId === binding.inputId && value.nativeEntryId === binding.nativeEntryId)! } : {}),
              content: SessionInputContentSchema.parse(JSON.parse(row.content_json)) }];
          });
          return { history: bundle.history, bindings, sessionInputs, origins: bundle.seed.origins };
        }));
      } catch (error) { return fail(error instanceof SQLiteError ? appError('storage_read_failed', 'storage', 'History could not be read.', true) : new NativeOriginFault().error); }
    },

    list(request) {
      try {
        const engine = db.query<{ name: string }, []>('PRAGMA table_info(sessions)').all().some(column => column.name === 'runtime_kind')
          ? " AND runtime_kind='agent_session'" : '';
        const rows = request.before
          ? db.query(`SELECT * FROM sessions
              WHERE hidden_at IS NULL${engine} AND NOT EXISTS(SELECT 1 FROM runs child WHERE child.kind='subagent' AND child.session_id=sessions.id)
                AND (updated_at < ? OR (updated_at = ? AND id < ?))
              ORDER BY updated_at DESC,id DESC LIMIT ?`)
            .all(request.before.updatedAt, request.before.updatedAt, request.before.sessionId, request.limit + 1)
          : db.query(`SELECT * FROM sessions WHERE hidden_at IS NULL${engine} AND NOT EXISTS(SELECT 1 FROM runs child WHERE child.kind='subagent' AND child.session_id=sessions.id) ORDER BY updated_at DESC,id DESC LIMIT ?`).all(request.limit + 1);
        const mapped = (rows as unknown[]).map(raw => {
          const row = readSessionRow(db, raw);
          if (row.runtimeKind !== 'agent_session') throw Error('invalid_legacy_session_list');
          return row;
        });
        const hasMore = mapped.length > request.limit;
        const items = hasMore ? mapped.slice(0, request.limit) : mapped;
        const last = items.at(-1);
        return ok({
          items,
          next: hasMore && last ? { updatedAt: last.updatedAt, sessionId: last.sessionId } : null,
        });
      } catch {
        return fail(appError('storage_corrupt', 'storage', 'Session 列表无法读取。'));
      }
    },

    rename(input) {
      const result = writeTransaction(() => {
        if (db.query("SELECT id FROM runs WHERE kind='subagent' AND session_id=?").get(input.sessionId))
          return fail(appError('subagent_origin_invalid', 'runtime', 'Child Sessions do not accept public mutations.'));
        const changed = db.query('UPDATE sessions SET title=?,updated_at=? WHERE id=?')
          .run(input.title, input.at, input.sessionId).changes;
        return changed === 1
          ? ok(readSessionRow(db, db.query('SELECT * FROM sessions WHERE id=?').get(input.sessionId)))
          : fail(appError('session_not_found', 'session', 'Session 不存在。'));
      });
      return result.ok ? result.data : result;
    },

    isModelUseBlocked: readAuthorization,

    revokeDocumentUse(input) {
      const revoked = writeTransaction(() => {
        if (!db.query('SELECT id FROM documents WHERE id=?').get(input.documentId)) {
          return { ok: false as const, error: appError('document_not_found', 'input', '正式材料不存在。') };
        }
        return { ok: true as const, data: { affectedSessionIds: blockSessionsUsingDocument(db, input.documentId, input.at) } };
      });
      return revoked.ok ? revoked.data : revoked;
    },

    prepareDelete(sessionId, at) {
      const prepared = writeTransaction(() => {
        if (db.query("SELECT id FROM runs WHERE kind='subagent' AND session_id=?").get(sessionId))
          return fail(appError('subagent_origin_invalid', 'runtime', 'Child Sessions do not accept public mutations.'));
        const row = db.query('SELECT * FROM sessions WHERE id=?').get(sessionId);
        if (!row) return fail(appError('session_not_found', 'session', 'Session 不存在。'));
        if (db.query("SELECT id FROM runs WHERE kind='agent' AND session_id=? AND status IN ('created','running') LIMIT 1").get(sessionId)) {
          return fail(appError('session_busy', 'session', 'An Agent Run is active in this Session. Wait for it to finish before deleting this Session.', true));
        }
        if (db.query(`SELECT b.id FROM memory_bindings b WHERE b.session_id=? AND
          (b.remote_state IN ('creating','unknown') OR EXISTS (SELECT 1 FROM memory_sync m WHERE m.binding_id=b.id
            AND m.state IN ('sending','unknown','accepted','running')) OR EXISTS (SELECT 1 FROM memory_remember_requests r
            WHERE r.binding_id=b.id AND r.state IN ('sending','unknown'))) LIMIT 1`).get(sessionId))
          return fail(appError('memory_operation_unresolved', 'session', 'Resolve the outstanding memory operation before deleting this Session.', true));
        const metadata = parseSessionMetadata((row as { metadata_json: string }).metadata_json);
        db.query("UPDATE sessions SET status='archived',metadata_json=?,updated_at=? WHERE id=?")
          .run(asJson({ ...metadata, delete_pending: true }), at, sessionId);
        return ok(readSessionRow(db, db.query('SELECT * FROM sessions WHERE id=?').get(sessionId)));
      });
      return prepared.ok ? prepared.data : prepared;
    },

    setStatus(input) {
      const changed = writeTransaction(() => {
        if (db.query("SELECT id FROM runs WHERE kind='subagent' AND session_id=?").get(input.sessionId))
          return fail(appError('subagent_origin_invalid', 'runtime', 'Child Sessions do not accept public mutations.'));
        const raw = db.query('SELECT * FROM sessions WHERE id=?').get(input.sessionId) as { hidden_at: string | null } | null;
        if (!raw || raw.hidden_at !== null) return fail(appError('session_not_found', 'session', 'Session does not exist.'));
        const row = readSessionRow(db, raw);
        if (row.deletePending) return fail(appError('session_delete_incomplete', 'session', 'Retry Delete to finish removing this Session.', true));
        if (db.query("SELECT id FROM runs WHERE session_id=? AND kind='agent' AND status IN ('created','running') LIMIT 1").get(input.sessionId))
          return fail(appError('session_busy', 'session', 'This Session has an active Run.', true));
        if (row.status === input.status) return ok(row);
        if (row.status !== input.expectedStatus) return fail(appError('state_conflict', 'session', 'Session status has changed.', true));
        if (input.status === 'archived' && !activeWorkspaceCanAdvance(db, 'active_session_id', input.sessionId))
          return fail(appError('state_conflict', 'input', 'Workspace revision 已到上限。'));
        db.query('UPDATE sessions SET status=?,updated_at=? WHERE id=?').run(input.status, input.at, input.sessionId);
        if (input.status === 'archived') db.query('UPDATE workspace SET active_session_id=NULL,revision=revision+1,updated_at=? WHERE id=1 AND active_session_id=?')
          .run(input.at, input.sessionId);
        return ok(readSessionRow(db, db.query('SELECT * FROM sessions WHERE id=?').get(input.sessionId)));
      });
      return changed.ok ? changed.data : changed;
    },

    delete(sessionId, at) {
      const deleted = writeTransaction(() => {
        if (db.query("SELECT id FROM runs WHERE kind='subagent' AND session_id=?").get(sessionId))
          return fail(appError('subagent_origin_invalid', 'runtime', 'Child Sessions do not accept public mutations.'));
        const row = db.query('SELECT status,hidden_at,metadata_json FROM sessions WHERE id=?').get(sessionId) as { status: string; hidden_at: string | null; metadata_json: string } | null;
        if (!row) return fail(appError('session_not_found', 'session', 'Session 不存在。'));
        if (row.status !== 'archived') {
          return fail(appError('session_delete_not_prepared', 'session', 'Session deletion has not been prepared.'));
        }
        if (db.query("SELECT id FROM runs WHERE kind='agent' AND session_id=? AND status IN ('created','running') LIMIT 1").get(sessionId)) {
          return fail(appError('session_busy', 'session', 'An Agent Run is active in this Session. Wait for it to finish before deleting this Session.', true));
        }
        const metadata = parseSessionMetadata(row.metadata_json);
        const { delete_pending: _pending, ...completedMetadata } = metadata;
        if (!activeWorkspaceCanAdvance(db, 'active_session_id', sessionId)) return fail(appError('state_conflict', 'input', 'Workspace revision 已到上限。'));
        db.query('UPDATE workspace SET active_session_id=NULL,revision=revision+1,updated_at=? WHERE id=1 AND active_session_id=?')
          .run(at, sessionId);
        if (hasBusinessHistory(db, sessionId) || db.query('SELECT 1 FROM session_forks WHERE source_session_id=? AND target_session_id IS NOT NULL LIMIT 1').get(sessionId)
          || db.query('SELECT 1 FROM runs child JOIN runs parent ON parent.id=child.parent_run_id WHERE parent.session_id=? LIMIT 1').get(sessionId)) {
          db.query('UPDATE sessions SET hidden_at=?,metadata_json=?,updated_at=? WHERE id=?').run(at, asJson(completedMetadata), at, sessionId);
          return ok('hidden' as const);
        }
        db.query("UPDATE runs SET current_context_snapshot_id=NULL WHERE kind='agent' AND session_id=?").run(sessionId);
        db.query('UPDATE session_inputs SET context_snapshot_id=NULL WHERE session_id=?').run(sessionId);
        db.query('DELETE FROM context_snapshots WHERE session_id=?').run(sessionId);
        db.query('DELETE FROM session_inputs WHERE session_id=?').run(sessionId);
        db.query("DELETE FROM runs WHERE kind='agent' AND session_id=?").run(sessionId);
        db.query('DELETE FROM session_forks WHERE source_session_id=? AND target_session_id IS NULL').run(sessionId);
        // Bun counts rows removed by the native-history cascades too.
        if (db.query('DELETE FROM sessions WHERE id=?').run(sessionId).changes < 1) {
          throw new Error('session_delete_missing');
        }
        return ok('permanent' as const);
      });
      return deleted.ok ? deleted.data : deleted;
    },
  };
}

function freezeWorkspaceInput(db: Database, input: Pick<NewWorkspaceAgentRun, 'sessionId' | 'expected' | 'goalMode' | 'createdAt'>, verify: WorkspaceVerifier | undefined) {
  if (typeof verify !== 'function') return fail(appError('workspace_unavailable', 'storage', 'Workspace verifier is unavailable.', true));
  const expected = WorkspaceExpectationSchema.safeParse(input.expected);
  if (!expected.success) return fail(appError('input_invalid', 'input', 'Workspace expectation is invalid.'));
  const fill = input.goalMode === 'fill-form';
        const rawWorkspace = ensureWorkspace(db, input.createdAt);
        let workspace: WorkspaceSnapshot;
        try { workspace = workspaceSnapshot(db, rawWorkspace, input.createdAt); workspaceCandidate(db, workspace); }
        catch (error) { return workspaceReadFailure<never>(error); }
        const actualExpectation: WorkspaceExpectation = {
          revision: workspace.revision, documentRef: workspace.documentRef, jobId: workspace.jobId,
          candidateRef: workspace.candidateRef, sessionId: workspace.sessionId ?? 0,
        };
        const sameDocument = actualExpectation.documentRef?.id === expected.data.documentRef?.id
          && actualExpectation.documentRef?.version === expected.data.documentRef?.version;
        const sameCandidate = actualExpectation.candidateRef?.id === expected.data.candidateRef?.id
          && actualExpectation.candidateRef?.sequence === expected.data.candidateRef?.sequence;
        if (actualExpectation.revision !== expected.data.revision
          || actualExpectation.jobId !== expected.data.jobId || actualExpectation.sessionId !== expected.data.sessionId
          || !sameDocument || !sameCandidate) {
          return fail(appError('state_conflict', 'input', 'Workspace 或其引用已变化，请重新确认。', true));
        }
        if (input.expected.sessionId !== input.sessionId) return fail(appError('state_conflict', 'input', '当前 Session 与请求不一致。', true));

        let document: { id: number; version: string; status: string; hidden_at: string | null; original_artifact_id: number; parsed_artifact_id: number } | null = null;
        if (input.expected.documentRef !== null) {
          type DocumentRow = { id: number; version: string; status: string; hidden_at: string | null; original_artifact_id: number; parsed_artifact_id: number };
          document = db.query('SELECT id,version,status,hidden_at,original_artifact_id,parsed_artifact_id FROM documents WHERE id=?')
            .get(input.expected.documentRef.id) as DocumentRow | null;
          if (!document || document.version !== input.expected.documentRef.version) {
            return fail(appError('document_not_found', 'input', 'Document 版本不存在。'));
          }
          if (document.status !== 'available' || document.hidden_at !== null) return fail(appError('input_unavailable', 'input', 'Invoice is no longer available for processing.', true));
        }
        const job = input.expected.jobId === null ? null : readJob(db, input.expected.jobId);
        if ((input.expected.jobId !== null && !job) || (job && (!document || job.documentRef.id !== document.id
          || job.documentRef.version !== document.version))) {
          return fail(appError('state_conflict', 'input', 'Job 与当前 Document 不匹配。'));
        }
        if ((input.goalMode === 'save-candidate' || fill) && (!job || !document)) {
          return fail(appError('state_conflict', 'input', '保存候选需要当前 Document 和 Job。'));
        }
        if (job?.status === 'completed') return fail(appError('job_completed', 'input', '已完成 Job 不能继续运行。'));

        let candidate: WorkspaceInput['candidate'] = null;
        if (job?.currentCandidateId !== null && job?.currentCandidateId !== undefined) {
          const row = queryCandidateRow(db, job.currentCandidateId, job.jobId);
          if (!row) return fail(appError('state_conflict', 'input', '当前候选引用无效。'));
          const saved = candidateSnapshot(db, row).snapshot;
          if (fill && (saved.status !== 'generated' || saved.candidateId !== expected.data.candidateRef?.id
            || saved.sequence !== expected.data.candidateRef.sequence)) {
            return fail(appError('state_conflict', 'input', '填表需要当前 generated 候选的真实版本。'));
          }
          candidate = {
            id: saved.candidateId, sequence: saved.sequence,
            fields: saved.fields, lines: saved.lines, issues: saved.issues,
          };
        }
        if (fill && candidate === null) return fail(appError('state_conflict', 'input', '填表需要已选候选。'));
        const verified = verifyWorkspaceSnapshot(db, workspace, verify);
        if (!verified.ok) return verified;
        const valid = requireValidWorkspace(verified.data);
        if (!valid.ok) return valid;
        const workspaceContext = WorkspaceContextSchema.parse({
          formatVersion: 1, revision: workspace.revision, documentRef: workspace.documentRef, jobId: workspace.jobId,
          candidateRef: workspace.candidateRef, sessionId: input.sessionId, activeView: workspace.activeView, selection: workspace.selection,
        });
        const workspaceInput = WorkspaceInputSchema.parse({
          documentRef: workspace.documentRef,
          job: job ? { id: job.jobId, goal: job.goal } : null,
          candidate,
        });
        if (Buffer.byteLength(JSON.stringify({ workspaceContext, workspaceInput }), 'utf8') > 512 * 1024) {
          return fail(appError('input_too_large', 'input', '冻结 Workspace 输入超过 512 KiB。'));
        }
  return ok({ document, job, workspaceContext, workspaceInput });
}

function appendRunState(db: Database, events: RuntimeEventStore | undefined, runId: DbId,
  type: 'run_created' | 'run_started' | 'run_completed' | 'run_failed' | 'run_cancelled', origin: 'live' | 'recovery' = 'live'): void {
  if (!events) return;
  const row = db.query('SELECT * FROM runs WHERE id=?').get(runId) as RunRow | null;
  if (!row) throw new Error('event_run_missing');
  const cleanup = object(readJson(row.cleanup_json, 'cleanup'), 'cleanup');
  const error = row.error_json === null ? null : object(readJson(row.error_json, 'error'), 'error');
  events.appendInTransaction({ runId, sessionId: row.session_id, toolCallId: null, type,
    occurredAt: (type === 'run_created' ? row.created_at : type === 'run_started' ? row.started_at : row.ended_at)!,
    dedupeKey: type === 'run_created' ? 'run:created' : type === 'run_started' ? 'run:started' : 'run:terminal',
    payload: { version: 1, status: row.status, origin, stopped: typeof cleanup.stopped === 'boolean' ? cleanup.stopped : null,
      errorCode: typeof error?.code === 'string' ? error.code : null } });
}

export function createRunRepository(db: Database, events?: RuntimeEventStore): RunRepository {
  const writeTransaction = <T>(fn: () => T) => transaction(db, fn, events);
  const childFacts = (child: AgentSessionSubagentRunSnapshot, parent: AgentRunSnapshot) => {
    const original = createToolCallRepository(db).getById(child.originToolCallId);
    const session = createSessionRepository(db).get(child.sessionId);
    if (!original.ok) throw new MemoryCommitFault(original.error);
    if (!session.ok) throw new MemoryCommitFault(session.error);
    return { original: original.data, session: session.data, summary: SubagentSummarySchema.parse({
      childRunId: child.runId, childSessionId: child.sessionId, childNativeSessionId: session.data.nativeSessionId,
      parentRunId: parent.runId, parentSessionId: parent.sessionId, originToolCallId: child.originToolCallId,
      parentNativeToolCallId: original.data.nativeToolCallId, pluginAgentId: child.pluginAgentId,
      role: SubagentProvenanceSchema.parse(child.config.subagent).role, description: child.input.goal, status: child.status, createdAt: child.createdAt,
      startedAt: child.startedAt, endedAt: child.endedAt, cancelRequestedAt: child.cancelRequestedAt, stoppedAt: child.stoppedAt }) };
  };
  return {
    querySubagent(input) {
      try { return readTransaction(db, () => {
        const parent = this.get(input.parentRunId), child = this.get(input.childRunId);
        if (!parent.ok) return parent;
        if (!child.ok) return child;
        if (parent.data.kind !== 'agent' || 'runtimeKind' in parent.data || parent.data.sessionId !== input.parentSessionId
          || child.data.kind !== 'subagent' || 'runtimeKind' in child.data || child.data.parentRunId !== parent.data.runId)
          return fail(appError('subagent_identity_conflict', 'runtime', 'The child and parent identities do not match.'));
        const facts = childFacts(child.data, parent.data);
        const history = createSessionRepository(db).readHistoryForDisplay(child.data.sessionId);
        if (!history.ok) return history;
        return ok(SubagentDetailSchema.parse({ ...facts.summary, scope: child.data.scope, output: child.data.output,
          error: child.data.error, usage: child.data.usage, tokens: child.data.tokens, cleanup: child.data.cleanup,
          delivery: facts.original.delivery, historyUsable: !facts.session.nativeUnusable && facts.session.historyState === 'recoverable',
          stopConfirmed: child.data.cleanup.stopped && child.data.stoppedAt !== null }));
      }); } catch (error) { return evidenceReadFailure(error, 'Child detail could not be read.'); }
    },
    createSubagent(input) {
      const require = <T>(result: Result<T>): T => { if (!result.ok) throw new MemoryCommitFault(result.error); return result.data; };
      return writeTransaction(() => {
        const args = DelegateArgsSchema.parse(input.args), binding = RequestContextBindingSchema.parse(input.origin.requestBinding), origin = input.origin;
        const parentRow = db.query('SELECT * FROM runs WHERE id=?').get(origin.parentRunId) as RunRow | null;
        if (!parentRow || parentRow.kind !== 'agent' || runRuntimeKind(db, parentRow) !== 'agent_session' || parentRow.session_id !== origin.parentSessionId || parentRow.status !== 'running'
          || parentRow.cancel_requested_at !== null || binding.runId !== parentRow.id || binding.sessionId !== parentRow.session_id
          || binding.nativeSessionId !== origin.parentNativeSessionId) throw new MemoryCommitFault(appError('subagent_origin_invalid', 'runtime', 'Parent admission is closed or has a different identity.'));
        const parent = snapshotFromRow(db, parentRow), parentScope = RunScopeSchema.parse(parent.scope);
        const journal = readRunContextOwner(db, parentRow).observations;
        if (!isDeepStrictEqual(journal?.requests.find(request => request.binding.requestSequence === binding.requestSequence)?.binding, binding))
          throw new MemoryCommitFault(appError('subagent_origin_invalid', 'runtime', 'Generating request could not be verified.'));
        const parentSession = require(createSessionRepository(db).get(origin.parentSessionId));
        if (parentSession.nativeSessionId !== origin.parentNativeSessionId || parentSession.status !== 'active'
          || parentSession.modelUseBlocked || parentSession.deletePending || parentSession.nativeUnusable)
          throw new MemoryCommitFault(appError('subagent_origin_invalid', 'runtime', 'Parent Session is unavailable.'));
        const call = require(createToolCallRepository(db).getById(origin.originToolCallId));
        if (call.runId !== parentRow.id || call.sessionId !== parentRow.session_id || call.nativeToolCallId !== origin.parentNativeToolCallId
          || call.toolName !== 'Agent' || call.status !== 'running' || call.context?.snapshotId !== binding.snapshotId
          || call.context.requestSequence !== binding.requestSequence
          || !isDeepStrictEqual(DelegateArgsSchema.parse(call.args.final), args))
          throw new MemoryCommitFault(appError('subagent_origin_invalid', 'runtime', 'Original running Agent call could not be verified.'));
        if (db.query('SELECT id FROM runs WHERE origin_tool_call_id=?').get(call.toolCallId))
          throw new MemoryCommitFault(appError('subagent_identity_conflict', 'runtime', 'The original call already owns a child.'));
        if ((db.query("SELECT COUNT(*) AS count FROM runs WHERE parent_run_id=? AND (status IN ('created','running') OR stopped_at IS NULL)").get(parent.runId) as { count: number }).count >= 4)
          throw new MemoryCommitFault(appError('subagent_busy', 'runtime', 'Four child executions are already owned.', true));
        const scope = RunScopeSchema.parse(input.scope);
        const role = input.config.subagent.definition;
        const expectedTools = role?.tools ?? SUBAGENT_TOOL_NAMES.filter(name => parentScope.allowedTools.includes(name));
        const roles = (parent.config.inputDefinitions as import('@flowmate/contracts').FrozenInputDefinitions | undefined)?.roles;
        if (role && (!isDeepStrictEqual(roles?.find(item => item.id === args.subagent_type), role) || args.subagent_type !== role.id
          || role.tools.some(name => !parentScope.allowedTools.includes(name) || name === 'Agent'))) throw new MemoryCommitFault(appError('subagent_tool_denied', 'tool', 'Frozen role or required tools differ from the parent.'));
        if (!isDeepStrictEqual(scope.allowedTools, expectedTools)
          || scope.allowedDocumentIds.some(id => !parentScope.allowedDocumentIds.includes(id))
          || scope.allowedArtifactIds.some(id => !parentScope.allowedArtifactIds.includes(id))
          || scope.allowedResourcePaths.some(path => !parentScope.allowedResourcePaths.includes(path)))
          throw new MemoryCommitFault(appError('subagent_tool_denied', 'tool', 'Child tools or material would expand the parent scope.'));
        nativeIdSchema.parse(input.pluginAgentId); nativeIdSchema.parse(input.nativeSessionId);
        const { subagent, ...base } = input.config, config = { ...validatedConfig(base, 'agent'), subagent: SubagentProvenanceSchema.unwrap().omit({ childInputId: true }).parse(subagent) };
        const parentAgent = parent.config.agent as RuntimeAgentConfigFacts, parentLimits = parent.config.limits as SubagentConfig['limits'];
        if (subagent.extensionInstanceId !== origin.extensionInstanceId || subagent.parentNativeSessionId !== origin.parentNativeSessionId
          || subagent.parentContextSnapshotId !== binding.snapshotId || subagent.parentInputId !== binding.inputId
          || subagent.parentRequestSequence !== binding.requestSequence || input.config.agent.nativeSessionId !== input.nativeSessionId
          || ['requestedModel', 'resolvedModel', 'sdk', 'native', 'parameters', 'endpoint', 'api', 'workingDirectory', 'resources']
            .some(key => !isDeepStrictEqual(Reflect.get(base, key), parent.config[key]))
          || base.compactionPolicy !== undefined
          || ['maxModelCalls', 'maxToolCalls', 'toolTimeoutMs', 'maxContextBytes', 'maxOutputBytes', 'maxAssistantContentBytes'].some(key =>
            !Number.isFinite(Reflect.get(base.agent, key)) || Reflect.get(base.agent, key) > Reflect.get(parentAgent, key))
          || !Number.isFinite(base.limits.timeoutMs) || base.limits.timeoutMs <= 0 || base.limits.timeoutMs > parentLimits.timeoutMs
          || base.limits.stopGraceMs !== parentLimits.stopGraceMs)
          throw new MemoryCommitFault(appError('subagent_origin_invalid', 'runtime', 'Frozen child provenance or model differs from the original parent.'));
        const history = NativeSessionHistorySchema.parse(input.history);
        if (history.header.id !== input.nativeSessionId || history.entries.length || history.leafId !== null || history.unusable)
          throw new MemoryCommitFault(appError('subagent_origin_invalid', 'runtime', 'Child requires its actual independent empty native history.'));
        const session = require(createSessionRepository(db, events).create({ nativeSessionId: input.nativeSessionId, title: args.description.slice(0, 80), at: input.at }));
        const inserted = db.query(`INSERT INTO runs(kind,session_id,job_id,scope_json,status,goal,input_json,config_json,
          cleanup_json,usage_json,context_observations_json,created_at,parent_run_id,origin_tool_call_id,plugin_agent_id)
          VALUES('subagent',?,?,?,'created',?,?,?,?,?,?,?,?,?,?)`)
          .run(session.sessionId, parent.jobId, asJson(scope), args.description,
            asJson({ version: 1, goal: args.description, text: args.prompt, messageTimestamp: Date.parse(input.at) }), asJson(config),
            asJson({ version: 1, stopped: false, stopReason: null, errors: [], lateObservationRequired: false }),
            asJson({ version: 2, source: 'not-requested', reason: 'agent-not-started', sdkValues: null, attempts: 0,
              attemptsComplete: true, costSource: null, updatedAt: input.at, calls: [] }),
            asJson({ version: 1, requests: [], ...(base.resources ? { resources: emptyResourceJournal() } : {}) }),
            input.at, parent.runId, call.toolCallId, input.pluginAgentId);
        const runId = Number(inserted.lastInsertRowid); appendRunState(db, events, runId, 'run_created');
        const context = createContextRepository({ db, loadHistory: id => createSessionRepository(db).loadHistory(id) });
        const built = require(buildSubagentContextInTransaction({ db, context }, { parentSnapshotId: binding.snapshotId,
          childRunId: runId, childSessionId: session.sessionId, scope, text: args.prompt, at: input.at }));
        const admitted = require(createSessionInputLedger(db, events).createSubagentInputInTransaction({ childRunId: runId,
          childSessionId: session.sessionId, originToolCallId: call.toolCallId, contextSnapshotId: built.snapshot.id, at: input.at,
          content: { version: 2, text: args.prompt, workspaceContext: null, workspaceInput: null, allowedDocumentIds: [...scope.allowedDocumentIds],
            allowedArtifactIds: [...scope.allowedArtifactIds], promptText: built.promptText,
            ...(built.snapshot.json.research ? { research: built.snapshot.json.research } : {}),
            ...(built.snapshot.json.resourceBinding ? { resourceBinding: built.snapshot.json.resourceBinding } : {}) } }));
        db.query('UPDATE runs SET config_json=? WHERE id=?').run(asJson(validatedConfig({ ...config,
          subagent: { ...config.subagent, childInputId: admitted.inputId } }, 'subagent')), runId);
        commitInTransaction(db, { sessionId: session.sessionId, expected: null, header: history.header,
          appendEntries: [], contexts: [], leafId: null, unusable: false }, events);
        return { runId, sessionId: session.sessionId, contextSnapshotId: built.snapshot.id, inputId: admitted.inputId };
      });
    },
    getByOriginToolCall(originToolCallId) {
      try { return readTransaction(db, () => {
        const row = db.query("SELECT * FROM runs WHERE kind='subagent' AND origin_tool_call_id=?").get(originToolCallId) as RunRow | null;
        return ok(row ? snapshotFromRow(db, row) : null);
      }); } catch (error) { return evidenceReadFailure(error, 'Child origin could not be read.'); }
    },
    createDurableSubagent(input) {
      const parsedConfig = DurableSubagentConfigSnapshotSchema.safeParse(input.config), parsedScope = DurableSubagentRunScopeSchema.safeParse(input.scope), args = DelegateArgsSchema.safeParse(input.args);
      if (!parsedConfig.success || !parsedScope.success || !args.success || !z.string().datetime().safeParse(input.at).success
        || !Number.isSafeInteger(input.nativeToolTaskId) || input.nativeToolTaskId < 1 || parsedScope.data.parentRunId !== input.parentRunId
        || parsedScope.data.originToolCallId !== input.originToolCallId) return fail(appError('input_invalid', 'input', 'Durable child admission facts are invalid.'));
      return writeTransaction(() => {
        const config = parsedConfig.data, scope = parsedScope.data, original = durableSubagentParent(db, config, scope);
        if (original.tool.nativeToolCallId !== `durable-task:${input.nativeToolTaskId}` || !isDeepStrictEqual(args.data, original.args))
          throw new MemoryCommitFault(appError('subagent_identity_conflict', 'runtime', 'The original native ToolTask already has another delegation.'));
        const existing = db.query<RunRow, [number]>('SELECT * FROM runs WHERE origin_tool_call_id=?').get(input.originToolCallId);
        if (existing) {
          const saved = snapshotFromRow(db, existing);
          if (saved.kind !== 'subagent' || !('runtimeKind' in saved) || saved.runtimeKind !== 'durable'
            || !isDeepStrictEqual(saved.scope, scope) || !isDeepStrictEqual(saved.config, config))
            throw new MemoryCommitFault(appError('subagent_identity_conflict', 'runtime', 'The original ToolCall owns a different child admission.'));
          return { runId: saved.runId, sessionId: saved.sessionId };
        }
        verifyDurableSubagentParent(db, original);
        if (db.query<{ count: number }, [number]>(`SELECT COUNT(*) count FROM runs WHERE parent_run_id=?
          AND (status IN ('created','running') OR stopped_at IS NULL OR COALESCE(json_extract(cleanup_json,'$.stopped'),0)!=1
            OR COALESCE(json_extract(cleanup_json,'$.lateObservationRequired'),1)!=0)`).get(input.parentRunId)!.count >= 4)
          throw new MemoryCommitFault(appError('subagent_busy', 'runtime', 'Four child executions are already owned.', true));
        const sessions = createSessionRepository(db, events);
        const parentSession = sessions.get(Number(original.parentRow.session_id));
        if (!parentSession.ok) throw new MemoryCommitFault(parentSession.error);
        if (parentSession.data.runtimeKind !== 'durable') throw new Error('invalid_durable_parent_session');
        const session = sessions.create({ runtimeKind: 'durable', nativeSessionId: null, durableRuntimeId: parentSession.data.durableRuntimeId,
          cloudWorkspaceId: parentSession.data.cloudWorkspaceId ?? undefined, title: args.data.description.slice(0, 80), at: input.at });
        if (!session.ok) throw new MemoryCommitFault(session.error);
        // Keep the existing identity constraint using the actual native creator task key.
        const inserted = db.query(`INSERT INTO runs(kind,session_id,job_id,scope_json,status,goal,input_json,config_json,cleanup_json,usage_json,
          created_at,parent_run_id,origin_tool_call_id,plugin_agent_id) VALUES('subagent',?,NULL,?,'created',?,?,?,?,?,?,?,?,?)`)
          .run(session.data.sessionId, asJson(scope), args.data.description,
            asJson({ version: 1, goal: args.data.description, text: args.data.prompt, messageTimestamp: Date.parse(input.at) }), asJson(config),
            asJson({ version: 1, stopped: false, stopReason: null, errors: [], lateObservationRequired: false }),
            asJson({ version: 1, source: 'not-requested', reason: 'durable-child-not-started', sdkValues: null, attempts: 0,
              attemptsComplete: true, costSource: null, updatedAt: input.at }), input.at, input.parentRunId, input.originToolCallId, original.tool.nativeToolCallId);
        const runId = Number(inserted.lastInsertRowid); appendRunState(db, events, runId, 'run_created');
        return { runId, sessionId: session.data.sessionId };
      });
    },
    verifyDurableSubagentAdmission(childRunId) {
      try { return readTransaction(db, () => {
        const row = db.query<RunRow, [number]>('SELECT * FROM runs WHERE id=?').get(childRunId);
        if (!row || row.kind !== 'subagent' || runRuntimeKind(db, row) !== 'durable' || !['created', 'running'].includes(row.status) || row.cancel_requested_at !== null)
          return fail(appError('subagent_parent_closed', 'runtime', 'The original child admission is no longer active.'));
        const config = DurableSubagentConfigSnapshotSchema.parse(readJson(row.config_json, 'config')), scope = DurableSubagentRunScopeSchema.parse(readJson(row.scope_json ?? 'null', 'scope'));
        const original = durableSubagentOwner(db, row, config, scope); verifyDurableSubagentParent(db, original);
        if (!durableSessionAllowsRun(db, Number(row.session_id))) return fail(appError('session_scope_revoked', 'session', 'The original child Session is unavailable.'));
        return ok(undefined);
      }); } catch (error) { return error instanceof MemoryCommitFault ? fail(error.error) : evidenceReadFailure(error, 'The original child admission could not be verified.'); }
    },
    confirmDurableSubagentStop(input) {
      return writeTransaction(() => {
        const observed = input.observation, conflict = () => new MemoryCommitFault(appError('source_invalid', 'runtime', 'The stop observation does not identify the original closed child execution.'));
        const row = db.query<RunRow, [number]>('SELECT * FROM runs WHERE id=?').get(observed.childRunId);
        if (!row || row.kind !== 'subagent' || runRuntimeKind(db, row) !== 'durable' || !['completed', 'failed', 'cancelled'].includes(row.status)
          || !z.string().datetime().safeParse(input.at).success || Date.parse(input.at) < Date.parse(row.ended_at!)
          || !Number.isSafeInteger(observed.nativeToolTaskId) || observed.nativeToolTaskId < 1
          || observed.execution !== 'closed' || observed.creation === 'unknown') throw conflict();
        const config = DurableSubagentConfigSnapshotSchema.parse(readJson(row.config_json, 'config')), scope = DurableSubagentRunScopeSchema.parse(readJson(row.scope_json ?? 'null', 'scope'));
        const original = durableSubagentOwner(db, row, config, scope);
        const session = db.query<{ durable_conversation_id: number | null }, [number | null]>('SELECT durable_conversation_id FROM sessions WHERE id=?').get(row.session_id);
        if (observed.workId !== scope.workId || observed.attemptId !== scope.attemptId || observed.requestId !== scope.parentRequestId
          || observed.sessionId !== original.parentRow.session_id || observed.childSessionId !== row.session_id
          || observed.originToolCallId !== scope.originToolCallId || original.tool.nativeToolCallId !== `durable-task:${observed.nativeToolTaskId}`
          || !session || observed.creation === 'created' && (session.durable_conversation_id === null || session.durable_conversation_id !== observed.nativeConversationId)
          || observed.creation === 'not-started' && (session.durable_conversation_id !== null || observed.nativeConversationId !== null || observed.nativeSubmissionId !== null)) throw conflict();
        const cleanup = validatedCleanup(readJson(row.cleanup_json, 'cleanup'));
        if (row.stopped_at !== null && cleanup.stopped && !cleanup.lateObservationRequired) return true;
        const changed = db.query(`UPDATE runs SET stopped_at=COALESCE(stopped_at,?),cleanup_json=? WHERE id=?
          AND status IN ('completed','failed','cancelled')`).run(input.at,
          asJson({ ...cleanup, stopped: true, stopReason: 'native-stop-confirmed', lateObservationRequired: false }), row.id).changes;
        return changed === 1;
      });
    },
    confirmDurableDelegationStop(input) {
      return writeTransaction(() => {
        const observed = input.observation, conflict = () => new MemoryCommitFault(appError('source_invalid', 'runtime', 'The original delegation has no complete creator and child stop evidence.'));
        if (observed.creatorExecution !== 'closed' || observed.execution !== 'closed') throw conflict();
        const child = this.get(observed.childRunId);
        if (!child.ok) throw new MemoryCommitFault(child.error);
        if (child.data.kind !== 'subagent' || !('runtimeKind' in child.data) || child.data.runtimeKind !== 'durable'
          || child.data.stoppedAt === null || child.data.cleanup.stopped !== true || child.data.cleanup.lateObservationRequired !== false) throw conflict();
        // Reuse the original closed-scope identity check after its first stop fact is fixed.
        const confirmed = this.confirmDurableSubagentStop(input); if (!confirmed.ok) throw new MemoryCommitFault(confirmed.error);
        const original = createToolCallRepository(db).getById(observed.originToolCallId);
        if (!original.ok) throw new MemoryCommitFault(original.error);
        const call = original.data;
        if (call.toolName !== 'Agent' || !['succeeded', 'failed', 'cancelled'].includes(call.status) || call.endedAt === null
          || Date.parse(input.at) < Date.parse(call.endedAt) || call.cleanup.nativeProcesses?.some(process => !process.stopped)) throw conflict();
        if (call.cleanup.stopped && call.stoppedAt !== null) return true;
        return db.query(`UPDATE tool_calls SET cleanup_json=?,stopped_at=COALESCE(stopped_at,?)
          WHERE id=? AND status IN ('succeeded','failed','cancelled')`).run(asJson({ ...call.cleanup, stopped: true,
          stopReason: 'native-stop-confirmed' }), input.at, call.toolCallId).changes >= 1;
      });
    },
    listSubagents(input) {
      try { return readTransaction(db, () => {
        const request = z.object({ parentRunId: z.number().int().positive(), beforeRunId: z.number().int().positive().optional(),
          limit: z.number().int().min(1).max(100) }).strict().parse(input);
        const parent = this.get(request.parentRunId);
        if (!parent.ok) return parent;
        if (parent.data.kind !== 'agent' || 'runtimeKind' in parent.data) return fail(appError('subagent_origin_invalid', 'runtime', 'Legacy child queries require an AgentSession root.'));
        const rows = db.query("SELECT * FROM runs WHERE kind='subagent' AND parent_run_id=? AND (? IS NULL OR id<?) ORDER BY id DESC LIMIT ?")
          .all(request.parentRunId, request.beforeRunId ?? null, request.beforeRunId ?? null, request.limit + 1) as RunRow[];
        const items = rows.slice(0, request.limit).map(row => {
          const child = snapshotFromRow(db, row); if (child.kind !== 'subagent' || 'runtimeKind' in child) throw new Error('invalid_child');
          return childFacts(child, parent.data as AgentRunSnapshot).summary;
        });
        const tokens = (db.query(`SELECT input_tokens AS inputTokens,output_tokens AS outputTokens,total_tokens AS totalTokens,
          cost,usage_complete AS usageComplete FROM runs WHERE id=? OR (kind='subagent' AND parent_run_id=?)`)
          .all(parent.data.runId, parent.data.runId) as (Omit<TokenColumns, 'usageComplete'> & { usageComplete: number })[])
          .map(row => TokenColumnsSchema.parse({ ...row, usageComplete: row.usageComplete === 1 }));
        const sum = (key: 'inputTokens' | 'outputTokens' | 'totalTokens') => {
          if (tokens.some(row => row[key] === null)) return null;
          const value = tokens.reduce((total, row) => total + row[key]!, 0);
          return Number.isSafeInteger(value) ? value : null;
        };
        // Costs retain the existing SDK catalogue estimate; this is a read projection, not billing.
        const cost = tokens.every(row => row.cost !== null && row.cost.trim() !== '' && Number.isFinite(Number(row.cost)) && Number(row.cost) >= 0)
          ? tokens.reduce((total, row) => total + Number(row.cost), 0) : null;
        const totals = { inputTokens: sum('inputTokens'), outputTokens: sum('outputTokens'), totalTokens: sum('totalTokens'),
          cost: cost !== null && Number.isFinite(cost) ? String(cost) : null,
          usageComplete: tokens.every(row => row.usageComplete) };
        totals.usageComplete &&= Object.values(totals).every(value => value !== null);
        return ok({ items, nextBeforeRunId: rows.length > request.limit ? items.at(-1)!.childRunId : null, totals });
      }); } catch (error) { return evidenceReadFailure(error, 'Children could not be read.'); }
    },
    create(input) {
      const result = writeTransaction(() => {
        const inserted = db
          .query(
            `INSERT INTO runs
              (kind,session_id,scope_json,status,goal,input_json,config_json,cleanup_json,usage_json,created_at)
             VALUES ('provider',NULL,NULL,'created',?,?,?,?,?,?)`,
          )
          .run(input.goal, asJson(input.input), asJson(input.config), asJson(input.cleanup), asJson(input.usage), input.createdAt);
        const id = Number(inserted.lastInsertRowid);
        if (!Number.isSafeInteger(id)) throw new Error('unsafe_run_id');
        appendRunState(db, events, id, 'run_created');
        return id;
      });
      return result;
    },

    createDurable(input) {
      const config = DurableRunConfigSnapshotSchema.safeParse(input.config);
      const record = z.object({ version: z.literal(1), goal: z.string(), text: z.string(),
        messageTimestamp: z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER) }).strict().safeParse(input.input);
      if (!config.success || !record.success || !z.string().datetime().safeParse(input.createdAt).success
        || !Number.isSafeInteger(input.workId) || input.workId <= 0 || !Number.isSafeInteger(input.attemptId) || input.attemptId <= 0
        || Buffer.byteLength(JSON.stringify(record.data), 'utf8') > 262_144)
        return fail(appError('input_invalid', 'input', 'Durable product Run facts are invalid.'));
      return writeTransaction(() => {
        validatedUsage(input.usage); validatedCleanup(input.cleanup);
        const attempt = db.query<DurableRunAttemptRow, [number]>('SELECT * FROM invoice_work_attempts WHERE id=?').get(input.attemptId);
        const owner = db.query<DurableRunWorkRow, [number]>('SELECT * FROM invoice_works WHERE id=?').get(input.workId);
        if (!attempt || !owner || attempt.work_id !== owner.id)
          throw new MemoryCommitFault(appError('state_conflict', 'input', 'The product attempt does not belong to this Work.'));
        const fixed = PersonalAgentConfigurationSchema.parse(readJson(owner.configuration_json, 'durable_configuration'));
        const scope = DurableRunScopeSchema.parse({ version: 4, workId: owner.id, attemptId: attempt.id, allowedTools: fixed.tools });
        if (attempt.run_id !== null) {
          const saved = db.query<RunRow, [number]>('SELECT * FROM runs WHERE id=?').get(attempt.run_id);
          if (!saved || runRuntimeKind(db, saved) !== 'durable') throw new Error('invalid_durable_run_binding');
          const snapshot = snapshotFromRow(db, saved);
          if (!isDeepStrictEqual(snapshot.config, config.data) || !isDeepStrictEqual(snapshot.input, record.data)
            || !isDeepStrictEqual(snapshot.scope, scope))
            throw new MemoryCommitFault(appError('state_conflict', 'input', 'This attempt already owns another Run admission.'));
          return saved.id;
        }
        if (owner.status !== 'open' || owner.current_attempt_id !== attempt.id || attempt.stop_requested_at !== null || attempt.stopped_at !== null
          || config.data.durable.attemptId !== attempt.id || !durableConfigMatchesWork(db, config.data, owner) || record.data.goal !== owner.goal
          || input.cleanup.stopped)
          throw new MemoryCommitFault(appError('state_conflict', 'input', 'The product attempt no longer permits this Run admission.'));
        if (!durableSessionAllowsRun(db, owner.session_id))
          throw new MemoryCommitFault(appError('state_conflict', 'session', 'The Work requires its usable Durable Session.'));
        const ownerSession = db.query<{ durable_runtime_id: string }, [number]>('SELECT durable_runtime_id FROM sessions WHERE id=?').get(owner.session_id);
        if (!ownerSession) throw new Error('invalid_durable_run_owner');
        const active = db.query<{ count: number; same: number }, [number, string]>(`SELECT COUNT(*) count,
          COALESCE(SUM(CASE WHEN run.session_id=? THEN 1 ELSE 0 END),0) same FROM runs run JOIN sessions session ON session.id=run.session_id
          WHERE session.runtime_kind='durable' AND run.kind='agent' AND run.status IN ('created','running')
            AND CASE WHEN ?='local' THEN session.durable_runtime_id='local' ELSE session.durable_runtime_id!='local' END`)
          .get(owner.session_id, ownerSession.durable_runtime_id)!;
        if (active.same > 0 || active.count >= (ownerSession.durable_runtime_id === 'local' ? 1 : 2))
          throw new MemoryCommitFault(appError('runtime_busy', 'runtime', 'A Durable product Run is already active.', true));
        const inserted = db.query(`INSERT INTO runs
          (kind,session_id,job_id,scope_json,status,goal,input_json,config_json,cleanup_json,usage_json,created_at)
          VALUES ('agent',?,NULL,?,'created',?,?,?,?,?,?)`)
          .run(owner.session_id, asJson(scope), owner.goal, asJson(record.data), asJson(config.data), asJson(input.cleanup), asJson(input.usage), input.createdAt);
        const id = Number(inserted.lastInsertRowid);
        if (!Number.isSafeInteger(id) || id <= 0) throw new Error('unsafe_run_id');
        if (db.query(`UPDATE invoice_work_attempts SET run_id=? WHERE id=? AND work_id=? AND run_id IS NULL
          AND stop_requested_at IS NULL AND stopped_at IS NULL`).run(id, attempt.id, owner.id).changes !== 1)
          throw new MemoryCommitFault(appError('state_conflict', 'input', 'The product attempt changed before Run binding.'));
        appendRunState(db, events, id, 'run_created');
        db.query('UPDATE sessions SET updated_at=? WHERE id=?').run(input.createdAt, owner.session_id);
        return id;
      });
    },

    createAgent(input) {
      const created = writeTransaction(() => {
        if (db.query("SELECT id FROM runs WHERE kind='subagent' AND session_id=?").get(input.sessionId))
          return fail(appError('subagent_origin_invalid', 'runtime', 'Child Sessions cannot start root Runs.'));
        const session = db.query('SELECT status,metadata_json,native_session_id FROM sessions WHERE id=?').get(input.sessionId) as { status: string; metadata_json: string; native_session_id: string } | null;
        if (!session) return fail(appError('session_not_found', 'session', 'Session 不存在。'));
        if (parseSessionMetadata(session.metadata_json).delete_pending === true) return fail(appError('session_delete_incomplete', 'session', 'Session deletion is incomplete.', true));
        if (session.status !== 'active') return fail(appError('session_archived', 'session', '归档 Session 不能继续执行。'));
        const config = validatedConfig(input.config, 'agent');
        const scope = validatedScope(input.scope);
        if (scope.version === 3 || config.goalMode === 'local-task') return fail(appError('input_invalid', 'input', 'Legacy native Run formats are read only.'));
        if (parseSessionModelUse(session.metadata_json)) return fail(appError('session_scope_revoked', 'session', 'Conversation material access has been revoked.'));
        if (readNativeHistory(db, input.sessionId)?.unusable) return fail(appError('agent_session_unusable', 'session', 'Conversation history is unusable.'));
        const p8 = config.contextPolicyVersion === 'p8-context-v1';
        const inserted = db.query(`INSERT INTO runs
          (kind,session_id,scope_json,status,goal,input_json,config_json${p8 ? ',context_observations_json' : ''},cleanup_json,usage_json,created_at)
          VALUES ('agent',?,?,'created',?,?,?${p8 ? ',?' : ''},?,?,?)`)
          .run(input.sessionId, asJson(input.scope), input.goal, asJson(input.input), asJson(input.config),
            ...(p8 ? [asJson({ version: 1, requests: [], ...(input.collectResourceEvidence ? { resources: emptyResourceJournal() } : {}) })] : []),
            asJson(input.cleanup), asJson(input.usage), input.createdAt);
        const id = Number(inserted.lastInsertRowid);
        if (!Number.isSafeInteger(id) || id <= 0) throw new Error('unsafe_run_id');
        appendRunState(db, events, id, 'run_created');
        db.query('UPDATE sessions SET updated_at=? WHERE id=?').run(input.createdAt, input.sessionId);
        return ok(id);
      });
      return created.ok ? created.data : created;
    },

    createWorkspaceAgent(input, verify) {
      if (db.query("SELECT id FROM runs WHERE kind='subagent' AND session_id=?").get(input.sessionId))
        return fail(appError('subagent_origin_invalid', 'runtime', 'Child Sessions cannot start root Runs.'));
      if (typeof verify !== 'function') return fail(appError('workspace_unavailable', 'storage', 'Workspace verifier is unavailable.', true));
      const created = writeTransaction(() => {
        const expected = WorkspaceExpectationSchema.safeParse(input.expected);
        const target = input.formTarget === undefined ? null : InvoiceFormTargetSchema.safeParse(input.formTarget);
        const fill = input.goalMode === 'fill-form';
        if (!expected.success || input.sessionId !== input.expected.sessionId
          || !['answer', 'save-candidate', 'fill-form'].includes(input.goalMode)
          || (fill ? !target?.success : input.formTarget !== undefined)
          || !fill && 'formTarget' in input.config) {
          return fail(appError('input_invalid', 'input', 'P3 Workspace Run 参数无效。'));
        }
        const session = db.query('SELECT status,metadata_json FROM sessions WHERE id=? AND hidden_at IS NULL').get(input.sessionId) as { status: string; metadata_json: string } | null;
        if (!session || session.status !== 'active') return fail(appError('session_archived', 'session', 'Session 不可用于新 Run。'));
        if (parseSessionMetadata(session.metadata_json).delete_pending === true) return fail(appError('session_delete_incomplete', 'session', 'Session deletion is incomplete.', true));
        if (parseSessionModelUse(session.metadata_json)) return fail(appError('session_scope_revoked', 'session', 'Conversation material access has been revoked.'));
        if (readNativeHistory(db, input.sessionId)?.unusable) return fail(appError('agent_session_unusable', 'session', 'Conversation history is unusable.'));
        const frozen = freezeWorkspaceInput(db, input, verify);
        if (!frozen.ok) return frozen;
        const { document, job, workspaceContext, workspaceInput } = frozen.data;
        const allowedTools = [...invoiceToolNamesForRun(input.goalMode, document !== null, job !== null, input.tableReaderRegistered),
          ...(fill ? [] : input.skillToolNames ?? [])];
        const nativeNames = fill ? [] : input.nativeTools?.allowedTools ?? [];
        const delegationBudget = storedRuntimeBudgetSchema.safeParse(input.config.runtimeBudget);
        if (!fill && delegationBudget.success && delegationBudget.data.maxToolCalls > 0 && delegationBudget.data.maxModelCalls >= 3
          && input.config.extensions?.included.some(item => item.ref.id === 'subagents')) allowedTools.push('Agent');
        const scope = RunScopeSchema.parse({ version: 2, allowedTools: [...allowedTools, ...nativeNames],
          allowedDocumentIds: document ? [document.id] : [],
          allowedArtifactIds: document ? [document.parsed_artifact_id] : [],
          allowedResourcePaths: [],
        });
        const inputRecord = { version: 2, goal: input.goal, text: input.text, messageTimestamp: input.messageTimestamp, workspaceInput };
        let config: SafeConfigSnapshot & { agent: P3AgentConfigFacts | RuntimeAgentConfigFacts; goalMode: GoalMode; workspaceContext: WorkspaceContext; workingDirectory?: string; formTarget?: InvoiceFormTarget } = {
          ...input.config, goalMode: input.goalMode, workspaceContext,
          ...(fill && target?.success ? { formTarget: target.data } : {}),
        };
        const p8 = config.contextPolicyVersion === 'p8-context-v1';
        const inserted = db.query(`INSERT INTO runs(kind,session_id,job_id,scope_json,status,goal,input_json,config_json${p8 ? ',context_observations_json' : ''},cleanup_json,usage_json,created_at)
          VALUES ('agent',?,?,?,?,?,?,?${p8 ? ',?' : ''},?,?,?)`)
          .run(input.sessionId, job?.jobId ?? null, asJson(scope), 'created', input.goal, asJson(inputRecord), asJson(config),
            ...(p8 ? [asJson({ version: 1, requests: [], ...(input.collectResourceEvidence ? { resources: emptyResourceJournal() } : {}) })] : []),
            asJson(input.cleanup), asJson(input.usage), input.createdAt);
        const runId = Number(inserted.lastInsertRowid);
        if (!Number.isSafeInteger(runId) || runId <= 0) throw new Error('unsafe_run_id');
        appendRunState(db, events, runId, 'run_created');
        if (input.nativeTools && !fill) {
          const workingDirectory = input.nativeTools.workingDirectory ?? join(input.nativeTools.runtimeDir, String(runId), 'work');
          if (!isAbsolute(workingDirectory) || /[\x00-\x1f\x7f]/.test(workingDirectory)) throw new Error('invalid_native_runtime_directory');
          config = { ...config, workingDirectory };
          db.query('UPDATE runs SET config_json=? WHERE id=?').run(asJson(config), runId);
        }
        if (job) db.query("UPDATE jobs SET status='running',status_reason=NULL,updated_at=? WHERE id=? AND status!='completed'")
          .run(input.createdAt, job.jobId);
        db.query('UPDATE sessions SET updated_at=? WHERE id=?').run(input.createdAt, input.sessionId);
        return ok({ runId, jobId: job?.jobId ?? null, scope, workspaceContext, workspaceInput,
          ...(fill && target?.success ? { formTarget: target.data } : {}) });
      });
      return created.ok ? created.data : created;
    },

    freezeInput(input, verify) {
      try {
        const raw = db.query('SELECT * FROM runs WHERE id=?').get(input.runId) as RunRow | null;
        if (!raw || raw.kind !== 'agent' || raw.session_id !== input.sessionId || !['created', 'running'].includes(raw.status)
          || raw.cancel_requested_at !== null) return fail(appError('run_state_invalid', 'runtime', 'Input requires its active Run.'));
        const session = db.query('SELECT * FROM sessions WHERE id=? AND hidden_at IS NULL').get(input.sessionId);
        if (!session) return fail(appError('session_not_found', 'session', 'Session does not exist.'));
        const current = readSessionRow(db, session);
        if (current.deletePending) return fail(appError('session_delete_incomplete', 'session', 'Session deletion is incomplete.', true));
        if (current.status !== 'active') return fail(appError('session_archived', 'session', 'Session is archived.'));
        if (current.modelUseBlocked) return fail(appError('session_scope_revoked', 'session', 'Material access was revoked.'));
        if (current.nativeUnusable || current.historyState === 'invalid') return fail(appError('session_history_invalid', 'session', 'Saved history is unusable.'));
        const config = validatedConfig(readJson(raw.config_json, 'config'), 'agent');
        const scope = validatedScope(readJson(raw.scope_json!, 'scope'));
        const goalMode = config.goalMode ?? 'answer';
        if (goalMode === 'fill-form') return fail(appError('input_invalid', 'input', 'Fill does not accept active input.'));
        const research = readResearchContext(db, input.runId);
        if (research) {
          if (input.expected !== undefined || scope.version !== 2 || config.workspaceContext !== undefined) return corruptWorkspace();
          researchMaterialScope(db, research.binding.sourcePolicy);
          return ok({ runId: input.runId, content: { version: 2, text: input.text, research, workspaceContext: null, workspaceInput: null,
            allowedDocumentIds: [...scope.allowedDocumentIds], allowedArtifactIds: [...scope.allowedArtifactIds], promptText: input.text } });
        }
        if (scope.version === 1) {
          const savedInput = validatedInput(readJson(raw.input_json, 'input'));
          if (input.expected !== undefined) return fail(appError('state_conflict', 'input', 'This Chat Run has no Workspace.'));
          if (config.workspaceContext != null || savedInput.version === 2 && savedInput.workspaceInput !== null)
            return fail(appError('storage_corrupt', 'storage', 'Chat Run contains persisted Workspace references.'));
          return ok({ runId: input.runId, content: { version: 2, text: input.text, workspaceContext: null,
            workspaceInput: null, allowedDocumentIds: [], allowedArtifactIds: [], promptText: input.text } });
        }
        if (typeof verify !== 'function') return fail(appError('workspace_unavailable', 'storage', 'Workspace verifier is unavailable.', true));
        if (scope.version !== 2 || input.expected === undefined || !config.workspaceContext)
          return fail(appError('state_conflict', 'input', 'This Run requires its compatible current Workspace.'));
        const original = WorkspaceContextSchema.parse(config.workspaceContext);
        const expected = input.expected;
        if (expected.documentRef?.id !== original.documentRef?.id || expected.documentRef?.version !== original.documentRef?.version
          || expected.jobId !== original.jobId || expected.candidateRef?.id !== original.candidateRef?.id
          || expected.candidateRef?.sequence !== original.candidateRef?.sequence)
          return fail(appError('state_conflict', 'input', 'Input Workspace differs from the Run admission.'));
        const frozen = freezeWorkspaceInput(db, { sessionId: input.sessionId, expected, goalMode: goalMode as GoalMode, createdAt: input.at }, verify);
        if (!frozen.ok) return frozen;
        const { document, workspaceContext, workspaceInput } = frozen.data;
        if (document && (!scope.allowedDocumentIds.includes(document.id) || !scope.allowedArtifactIds.includes(document.parsed_artifact_id)))
          return fail(appError('state_conflict', 'input', 'Input would expand the Run scope.'));
        return ok({ runId: input.runId, content: { version: 2, text: input.text, workspaceContext, workspaceInput,
          allowedDocumentIds: [...scope.allowedDocumentIds], allowedArtifactIds: [...scope.allowedArtifactIds],
          promptText: formatExecutionPrompt({ text: input.text, workspaceInput, workspaceContext, goalMode: goalMode as GoalMode, business: true,
            ...(typeof config.workingDirectory === 'string' ? { workingDirectory: config.workingDirectory } : {}) }) } });
      } catch { return fail(appError('storage_read_failed', 'storage', 'Input admission facts cannot be read.', true)); }
    },

    verifyInputUse(inputs, verify) {
      try { return readTransaction(db, () => {
        const owners: ContextOwnerCache = new Map();
        const verifyOne = ({ content, binding }: RunInputUse): Result<void> => {
          let child: AgentSessionSubagentRunSnapshot | undefined;
          if (binding) {
            const raw = db.query('SELECT * FROM runs WHERE id=?').get(binding.runId) as RunRow | null;
            if (!raw || raw.kind === 'provider' || raw.session_id !== binding.sessionId) return corruptWorkspace();
            if (raw.kind === 'subagent') {
              const snapshot = snapshotFromRow(db, raw); if (snapshot.kind !== 'subagent' || 'runtimeKind' in snapshot) return corruptWorkspace(); child = snapshot;
            }
            const original = readRunContextOwner(db, raw, owners);
            if ((binding.contextSnapshotId === null) !== (original.observations === null)) return corruptWorkspace();
            if (binding.contextSnapshotId !== null) {
              const snapshot = readContextSnapshotOwner(db, binding.contextSnapshotId, raw);
              const expectedPrompt = snapshot.json.goalMode === 'fill-form'
                ? `${formatExecutionPrompt({ text: content.text, goalMode: 'fill-form', business: true,
                  workspaceInput: content.workspaceInput!, workspaceContext: content.workspaceContext! })}\n\nFlowmate Context reference:\n${JSON.stringify({ snapshotId: snapshot.id,
                  policyVersion: snapshot.json.policyVersion, projectionMode: 'fill-reference', gaps: snapshot.json.modelProjection.gaps })}`
                : formatContextPrompt(snapshot, raw.kind === 'subagent');
              if (snapshot.json.text !== content.text || !isDeepStrictEqual(snapshot.json.workspaceContext, content.workspaceContext)
                || !isDeepStrictEqual(snapshot.json.research, content.research)
                || !isDeepStrictEqual(snapshot.json.inputCommand, content.inputCommand)
                || content.inputCommand && !isDeepStrictEqual(content.inputCommand,
                  FrozenInputDefinitionsSchema.parse(validatedConfig(readJson(raw.config_json, 'config'), raw.kind).inputDefinitions).command)
                || !isDeepStrictEqual(snapshot.json.resourceBinding, content.resourceBinding)
                || !isDeepStrictEqual(snapshot.json.allowedDocumentIds, content.allowedDocumentIds)
                || !isDeepStrictEqual(snapshot.json.allowedArtifactIds, content.allowedArtifactIds) || content.promptText !== expectedPrompt) return corruptWorkspace();
            }
          }
          if (child) {
            if (content.workspaceContext !== null || content.workspaceInput !== null
              || !isDeepStrictEqual(content.allowedDocumentIds, child.scope.allowedDocumentIds)
              || !isDeepStrictEqual(content.allowedArtifactIds, child.scope.allowedArtifactIds)) return corruptWorkspace();
            const parent = verifyChildToolParent(db, { runId: child.runId, sessionId: child.sessionId, scope: child.scope });
            if (!parent.ok) return parent;
            if (typeof verify !== 'function') return fail(appError('workspace_unavailable', 'storage', 'Material verification is unavailable.', true));
            for (const id of child.scope.allowedDocumentIds) {
              const document = createDocumentRepository(db).get(id); if (!document.ok) return document;
              if (document.data.status !== 'available' || document.data.isHidden || !child.scope.allowedArtifactIds.includes(document.data.parsedArtifactId))
                return fail(appError('input_unavailable', 'input', 'Frozen child material is unavailable.', true));
              const verified = verify({ documentRef: document.data.documentRef, jobId: null, candidateRef: null, candidate: null, selection: null });
              if (!verified.ok) return verified;
              const valid = requireValidWorkspace(verified.data); if (!valid.ok) return valid;
            }
            return ok(undefined);
          }
          if (content.research) {
            if (!binding || content.workspaceContext !== null || content.workspaceInput !== null
              || !isDeepStrictEqual(content.research, readResearchContext(db, binding.runId))) return corruptWorkspace();
            const scope = researchMaterialScope(db, content.research.binding.sourcePolicy);
            if (!isDeepStrictEqual(content.allowedDocumentIds, scope.allowedDocumentIds)
              || !isDeepStrictEqual(content.allowedArtifactIds, scope.allowedArtifactIds)) return corruptWorkspace();
            return ok(undefined);
          }
          const frozen = content.workspaceContext;
          if (frozen === null) return content.workspaceInput === null && !content.allowedDocumentIds.length && !content.allowedArtifactIds.length
            ? ok(undefined) : fail(appError('storage_corrupt', 'storage', 'Chat input contains Workspace references.'));
          const business = WorkspaceInputSchema.safeParse(content.workspaceInput);
          if (!business.success || business.data.documentRef?.id !== frozen.documentRef?.id || business.data.documentRef?.version !== frozen.documentRef?.version
            || business.data.job?.id !== (frozen.jobId ?? undefined) || business.data.candidate?.id !== frozen.candidateRef?.id
            || business.data.candidate?.sequence !== frozen.candidateRef?.sequence
            || content.allowedDocumentIds.length !== (frozen.documentRef ? 1 : 0)
            || content.allowedArtifactIds.length !== (frozen.documentRef ? 1 : 0))
            return fail(appError('storage_corrupt', 'storage', 'Frozen Workspace projection is inconsistent.'));
          if (typeof verify !== 'function') return fail(appError('workspace_unavailable', 'storage', 'Workspace verifier is unavailable.', true));
          const documents = createDocumentRepository(db);
          if (frozen.documentRef !== null) {
            const document = documents.get(frozen.documentRef.id);
            if (!document.ok) return document;
            if (document.data.status !== 'available' || document.data.isHidden)
              return fail(appError('input_unavailable', 'input', 'Frozen input material is unavailable.', true));
            if (document.data.documentRef.version !== frozen.documentRef.version
              || !content.allowedDocumentIds.includes(frozen.documentRef.id)
              || !content.allowedArtifactIds.includes(document.data.parsedArtifactId))
              return fail(appError('state_conflict', 'input', 'Frozen input material references changed.'));
          }
          for (const id of content.allowedArtifactIds) {
            const artifact = documents.getArtifact(id);
            if (!artifact.ok) return artifact;
          }
          let candidate: WorkspaceInput['candidate'] = null;
          if (frozen.jobId !== null) {
            const job = readJob(db, frozen.jobId);
            const visibility = db.query('SELECT hidden_at FROM jobs WHERE id=?').get(frozen.jobId) as { hidden_at: string | null } | null;
            if (!job || job.documentRef.id !== frozen.documentRef?.id || job.documentRef.version !== frozen.documentRef.version
              || visibility?.hidden_at !== null)
              return fail(appError('state_conflict', 'input', 'Frozen input task references changed.'));
            if (job.status === 'completed') return fail(appError('job_completed', 'input', 'The input task has already completed.'));
            if (frozen.candidateRef !== null) {
              const row = queryCandidateRow(db, frozen.candidateRef.id, frozen.jobId);
              if (!row || candidateSnapshot(db, row).snapshot.sequence !== frozen.candidateRef.sequence)
                return fail(appError('state_conflict', 'input', 'Frozen input candidate references changed.'));
              candidate = workspaceCandidate(db, frozen);
            }
          }
          if (frozen.candidateRef !== null && frozen.jobId === null) return fail(appError('storage_corrupt', 'storage', 'Frozen candidate has no task.'));
          const verified = verify({ documentRef: frozen.documentRef, jobId: frozen.jobId, candidateRef: frozen.candidateRef,
            candidate, selection: frozen.selection });
          return verified.ok ? requireValidWorkspace(verified.data) : verified;
        };
        for (const input of inputs) { const checked = verifyOne(input); if (!checked.ok) return checked; }
        return ok(undefined);
      }); } catch (error) { return workspaceReadFailure<void>(error); }
    },

    start(runId, config, startedAt) {
      try {
        const saved = writeTransaction(() => {
          const owner = db.query<RunRow, [number]>('SELECT * FROM runs WHERE id=?').get(runId);
          if (!owner) return fail(appError('run_state_invalid', 'runtime', 'Run does not exist.', false, runId));
          const runtimeKind = runRuntimeKind(db, owner), checked = validatedConfig(config, owner.kind, runtimeKind);
          if (runtimeKind === 'durable' && owner.kind === 'subagent') {
            const frozen = DurableSubagentConfigSnapshotSchema.parse(checked), scope = DurableSubagentRunScopeSchema.parse(readJson(owner.scope_json ?? 'null', 'scope'));
            const original = durableSubagentOwner(db, owner, frozen, scope); verifyDurableSubagentParent(db, original);
            const session = db.query<{ durable_conversation_id: number | null }, [number | null]>('SELECT durable_conversation_id FROM sessions WHERE id=?').get(owner.session_id);
            if (!isDeepStrictEqual(frozen, readJson(owner.config_json, 'config')) || !z.string().datetime().safeParse(startedAt).success
              || owner.cancel_requested_at !== null || !session?.durable_conversation_id || !durableSessionAllowsRun(db, Number(owner.session_id)))
              return fail(appError('state_conflict', 'runtime', 'The original Durable child admission is no longer startable.', false, runId));
          } else if (runtimeKind === 'durable') {
            const frozen = DurableRunConfigSnapshotSchema.parse(checked);
            const scope = DurableRunScopeSchema.parse(readJson(owner.scope_json ?? 'null', 'scope'));
            const binding = durableRunOwner(db, owner, frozen, scope);
            if (!isDeepStrictEqual(frozen, readJson(owner.config_json, 'config')) || !z.string().datetime().safeParse(startedAt).success
              || owner.cancel_requested_at !== null || binding.owner.status !== 'open' || binding.owner.current_attempt_id !== binding.attempt.id
              || binding.attempt.stop_requested_at !== null || binding.attempt.stopped_at !== null || !durableSessionAllowsRun(db, binding.owner.session_id))
              return fail(appError('state_conflict', 'runtime', 'The original Durable Run admission is no longer startable.', false, runId));
          } else {
            verifyInputCommandOwner(db, owner, checked, true);
            if (owner.kind === 'agent' && Object.hasOwn(checked, 'extensions') && !Object.hasOwn(checked, 'extensionAssembly')) throw new Error('missing_extension_assembly');
          }
          const changed = db
            .query("UPDATE runs SET status='running', config_json=?, started_at=? WHERE id=? AND status='created'")
            .run(asJson(config), startedAt, runId).changes;
          if (changed === 1) appendRunState(db, events, runId, 'run_started');
          return changed === 1
            ? ok(undefined)
            : fail(appError('run_state_invalid', 'runtime', 'Run 不处于可启动状态。', false, runId));
        });
        return saved.ok ? saved.data : saved;
      } catch {
        return fail(databaseError(), runId);
      }
    },

    recordCancel(runId, requestedAt) {
      try {
        return writeTransaction(() => {
          const changed = db
            .query("UPDATE runs SET cancel_requested_at=? WHERE id=? AND status IN ('created','running') AND cancel_requested_at IS NULL")
            .run(requestedAt, runId).changes;
          const row = db.query("SELECT session_id,cancel_requested_at FROM runs WHERE id=? AND status IN ('created','running')")
            .get(runId) as { session_id: number | null; cancel_requested_at: string | null } | null;
          if (changed === 1) events?.appendInTransaction({ runId, sessionId: row!.session_id, toolCallId: null,
            type: 'run_cancel_requested', occurredAt: row!.cancel_requested_at!, dedupeKey: 'run:cancel-requested',
            payload: { version: 1, requestedAt: row!.cancel_requested_at! } });
          return row?.cancel_requested_at != null;
        });
      } catch {
        return fail(databaseError(), runId);
      }
    },

    finish(runId, terminal) {
      const result = writeTransaction(() => {
        const current = db.query('SELECT * FROM runs WHERE id=?').get(runId) as RunRow | null;
        const runtimeKind = current ? runRuntimeKind(db, current) : 'agent_session';
        if (current && runtimeKind === 'durable') {
          if (terminal.nativeHistoryUnusable !== undefined || terminal.inputResults !== undefined || terminal.confirmedUnconsumedInputIds !== undefined)
            throw new MemoryCommitFault(appError('input_invalid', 'input', 'Durable Run terminal facts cannot contain Pi history or input acknowledgements.'));
          if (current.kind === 'subagent') {
            const config = DurableSubagentConfigSnapshotSchema.parse(readJson(current.config_json, 'config'));
            const scope = DurableSubagentRunScopeSchema.parse(readJson(current.scope_json ?? 'null', 'scope'));
            durableSubagentOwner(db, current, config, scope);
            if (terminal.output !== null) {
              const output = DurableSubagentRunOutputSchema.parse(terminal.output);
              if (output.durable.workId !== scope.workId || output.durable.attemptId !== scope.attemptId || !isDeepStrictEqual(output.subagent, config.subagent))
                throw new MemoryCommitFault(appError('state_conflict', 'input', 'The terminal output belongs to another Durable child.'));
            }
          } else {
            const config = DurableRunConfigSnapshotSchema.parse(readJson(current.config_json, 'config'));
            const scope = DurableRunScopeSchema.parse(readJson(current.scope_json ?? 'null', 'scope'));
            durableRunOwner(db, current, config, scope);
            if (terminal.output !== null) {
              const output = DurableRunOutputSchema.parse(terminal.output);
              if (output.durable.workId !== scope.workId || output.durable.attemptId !== scope.attemptId)
                throw new MemoryCommitFault(appError('state_conflict', 'input', 'The terminal output belongs to another Durable attempt.'));
            }
          }
          validatedUsage(terminal.usage); validatedCleanup(terminal.cleanup);
          if (terminal.error !== null) validAppError(terminal.error, 'durable_error', false);
        }
        if (terminal.nativeHistoryUnusable !== undefined && typeof terminal.nativeHistoryUnusable !== 'boolean'
          || terminal.nativeHistoryUnusable === true && current?.kind === 'provider') throw new Error('invalid_native_history_terminal');
        if (current && ['completed', 'failed', 'cancelled'].includes(current.status)) {
          if (terminal.nativeHistoryUnusable === true) {
            const history = db.query('SELECT unusable FROM session_native_history WHERE session_id=?')
              .get(current.session_id) as { unusable: number } | null;
            if (history?.unusable !== 1) return false;
          }
          // Usage may have advanced independently. A repeated terminal only reads its fixed core facts.
          return current.status === terminal.status
            && stableJson(readJson(current.output_json ?? 'null', 'output')) === stableJson(readJson(asJson(terminal.output), 'output'))
            && stableJson(readJson(current.error_json ?? 'null', 'error')) === stableJson(readJson(asJson(terminal.error === null ? null : { version: 1, ...terminal.error }), 'error'))
            && stableJson(readJson(current.cleanup_json, 'cleanup')) === stableJson(readJson(asJson(terminal.cleanup), 'cleanup'))
            && current.ended_at === terminal.endedAt && current.stopped_at === terminal.stoppedAt
            && current.duration_ms === terminal.durationMs
            && current.cancel_requested_at === (terminal.cancelRequestedAt ?? current.cancel_requested_at);
        }
        const active = current && ['created', 'running'].includes(current.status) ? current : null;
        const changed = db
          .query(
            `UPDATE runs SET
              status=?, output_json=?, error_json=?, cleanup_json=?, usage_json=?,
              input_tokens=?, output_tokens=?, total_tokens=?, cost=?, usage_complete=?,
              duration_ms=?, cancel_requested_at=COALESCE(cancel_requested_at,?), ended_at=?, stopped_at=?
             WHERE id=? AND (status='running' OR (status='created' AND ?!='completed'))`,
          )
          .run(
            terminal.status,
            terminal.output === null ? null : asJson(terminal.output),
            terminal.error === null ? null : asJson({ version: 1, ...terminal.error }),
            asJson(terminal.cleanup),
            asJson(terminal.usage),
            terminal.tokens.inputTokens,
            terminal.tokens.outputTokens,
            terminal.tokens.totalTokens,
            terminal.tokens.cost,
            terminal.tokens.usageComplete ? 1 : 0,
            terminal.durationMs,
            terminal.cancelRequestedAt ?? null,
            terminal.endedAt,
            terminal.stoppedAt,
            runId,
            terminal.status,
          ).changes;
        if (changed === 1) {
          if (active?.cancel_requested_at === null && terminal.cancelRequestedAt !== undefined) {
            events?.appendInTransaction({ runId, sessionId: active.session_id, toolCallId: null,
              type: 'run_cancel_requested', occurredAt: terminal.cancelRequestedAt, dedupeKey: 'run:cancel-requested',
              payload: { version: 1, requestedAt: terminal.cancelRequestedAt } });
          }
          appendRunState(db, events, runId,
            terminal.status === 'completed' ? 'run_completed' : terminal.status === 'failed' ? 'run_failed' : 'run_cancelled');
        }
        if (changed === 1 && active && active.kind !== 'provider' && active.session_id !== null) {
          if (terminal.nativeHistoryUnusable === true) markUnusableInTransaction(db, active.session_id);
          db.query('UPDATE sessions SET updated_at=? WHERE id=?').run(terminal.endedAt, active.session_id);
        }
        if (changed === 1 && active?.kind === 'agent' && active.job_id != null) {
          const config = object(readJson(active.config_json, 'config'), 'config');
          const goalMode = config.goalMode === 'save-candidate' ? 'save-candidate' : config.goalMode === 'fill-form' ? 'fill-form' : 'answer';
          const needsInput = terminal.status === 'failed' && terminal.error?.code === 'agent_goal_not_met' && goalMode === 'save-candidate';
          const jobStatus = terminal.status === 'completed' || needsInput ? 'waiting'
            : terminal.status === 'cancelled' ? 'cancelled' : 'failed';
          const reason = needsInput ? 'needs_input'
            : terminal.status === 'completed' ? goalMode === 'save-candidate' ? 'review_candidate' : goalMode === 'fill-form' ? 'review_form' : 'review_answer'
              : terminal.error?.code ?? terminal.status;
          const jobChanged = db.query("UPDATE jobs SET status=?,status_reason=?,updated_at=? WHERE id=? AND status='running'")
            .run(jobStatus, reason, terminal.endedAt, active.job_id).changes;
          if (jobChanged !== 1) throw new Error('job_terminal_state_invalid');
        }
        if (changed === 1 && runtimeKind === 'agent_session' && hasTable(db, 'session_inputs')) {
          for (const batch of terminal.inputResults ?? []) completeSessionInputs(db, runId, batch.inputIds, batch.resultEntryId, terminal.endedAt, events);
          finishSessionInputs(db, runId, terminal.status, terminal.error, terminal.endedAt, terminal.confirmedUnconsumedInputIds, events);
        }
        return changed === 1;
      });
      return result.ok ? result : { ...result, ...(result.error && runId !== undefined ? { runId } : {}) };
    },

    get(runId) {
      try {
        return readTransaction(db, () => {
        const row = db.query('SELECT * FROM runs WHERE id=?').get(runId) as RunRow | null;
        if (!row) return fail(appError('run_not_found', 'input', 'Run 不存在。', false, runId));
        return ok(snapshotFromRow(db, row));
        });
      } catch (error) {
        return evidenceReadFailure(error, 'Run 事实无法读取。', runId);
      }
    },

    listBySession(request) {
      try {
        return readTransaction(db, () => {
        const session = db.query('SELECT id FROM sessions WHERE id=?').get(request.sessionId);
        if (!session) return fail(appError('session_not_found', 'session', 'Session 不存在。'));
        const rows = request.beforeRunId === undefined
          ? db.query("SELECT * FROM runs WHERE session_id=? AND kind='agent' ORDER BY id DESC LIMIT ?")
            .all(request.sessionId, request.limit + 1)
          : db.query("SELECT * FROM runs WHERE session_id=? AND kind='agent' AND id<? ORDER BY id DESC LIMIT ?")
            .all(request.sessionId, request.beforeRunId, request.limit + 1);
        const mapped = (rows as RunRow[]).map((row) => snapshotFromRow(db, row) as AgentRunSnapshot);
        const hasMore = mapped.length > request.limit;
        const items = hasMore ? mapped.slice(0, request.limit) : mapped;
        return ok({ items, nextBeforeRunId: hasMore ? items.at(-1)?.runId ?? null : null });
        });
      } catch (error) {
        return evidenceReadFailure(error, 'Session Run 列表无法读取。');
      }
    },

    supplementUsage(runId, usageValue, tokens) {
      const result = writeTransaction(() => {
        const row = db.query('SELECT session_id,usage_json,input_tokens,output_tokens,total_tokens,cost,usage_complete FROM runs WHERE id=? AND status IN (\'completed\',\'failed\',\'cancelled\')').get(runId) as {
          session_id: number | null; usage_json: string; input_tokens: number | null; output_tokens: number | null;
          total_tokens: number | null; cost: string | null; usage_complete: number } | null;
        if (!row) return false;
        const current = validatedUsage(readJson(row.usage_json, 'usage'));
        const currentTokens: TokenColumns = { inputTokens: row.input_tokens, outputTokens: row.output_tokens,
          totalTokens: row.total_tokens, cost: row.cost, usageComplete: row.usage_complete === 1 };
        if (usageConflicts(current, usageValue) || tokenConflicts(currentTokens, tokens)) return false;
        const merged = mergeUsage(current, usageValue);
        const mergedTokens: TokenColumns = { inputTokens: currentTokens.inputTokens ?? tokens.inputTokens,
          outputTokens: currentTokens.outputTokens ?? tokens.outputTokens, totalTokens: currentTokens.totalTokens ?? tokens.totalTokens,
          cost: currentTokens.cost ?? tokens.cost, usageComplete: currentTokens.usageComplete || tokens.usageComplete };
        if (stableJson({ usage: usageFacts(current), tokens: currentTokens })
          === stableJson({ usage: usageFacts(merged), tokens: mergedTokens })) {
          // A compatible replay is accepted, as before; it writes no new usage or event.
          return true;
        }
        const changed = db
          .query(
            `UPDATE runs SET
              usage_json=?,
              input_tokens=COALESCE(input_tokens,?),
              output_tokens=COALESCE(output_tokens,?),
              total_tokens=COALESCE(total_tokens,?),
              cost=COALESCE(cost,?),
              usage_complete=CASE WHEN usage_complete=1 THEN 1 ELSE ? END
             WHERE id=? AND status IN ('completed','failed','cancelled')`,
          )
          .run(
            asJson(merged), tokens.inputTokens, tokens.outputTokens, tokens.totalTokens,
            tokens.cost, tokens.usageComplete ? 1 : 0, runId,
          ).changes;
        if (changed === 1) events?.appendInTransaction({ runId, sessionId: row.session_id, toolCallId: null,
          type: 'run_usage_updated', occurredAt: merged.updatedAt, payload: { version: 1, tokens: mergedTokens,
            attempts: merged.attempts, attemptsComplete: merged.attemptsComplete, source: merged.source } });
        return changed === 1;
      });
      return result.ok ? result : { ...result, ...(result.error && runId !== undefined ? { runId } : {}) };
    },

    failInterrupted(endedAt) {
      try {
        const error = asJson({ version: 1, ...appError('runtime_interrupted', 'runtime', '上一次进程退出，Run 未收口。') });
        const cleanup = asJson({ version: 1, stopped: false, stopReason: 'process-exit', errors: [], lateObservationRequired: true });
        const recovered = writeTransaction(() => {
          const legacySessions = JSON.stringify(legacyRecoverySessionIds(db));
          const activeRuns = events ? db.query("SELECT id FROM runs WHERE status IN ('created','running') AND (session_id IS NULL OR session_id IN (SELECT value FROM json_each(?))) ORDER BY CASE WHEN kind='subagent' THEN 0 ELSE 1 END,id").all(legacySessions) as { id: number }[] : [];
          const activeTools = events && hasTable(db, 'tool_calls')
            ? db.query("SELECT id FROM tool_calls WHERE status IN ('requested','running') AND session_id IN (SELECT value FROM json_each(?)) ORDER BY id").all(legacySessions) as { id: number }[] : [];
          if (hasTable(db, 'session_native_history')) {
            const affected = db.query(`SELECT DISTINCT session_id FROM runs WHERE kind IN ('agent','subagent') AND status IN ('created','running')
                AND session_id IN (SELECT value FROM json_each(?))
              UNION SELECT DISTINCT session_id FROM tool_calls WHERE status IN ('requested','running')
                AND session_id IN (SELECT value FROM json_each(?))`).all(legacySessions, legacySessions) as { session_id: number }[];
            for (const row of affected) markUnusableInTransaction(db, row.session_id);
          }
          if (hasTable(db, 'tool_calls')) db.query(`UPDATE tool_calls SET status='failed',
              result_json=json_patch(json_object('version',1,'status','failed',
                'error',json_object('code','runtime_interrupted','category','runtime','message','The process exited during this tool call.','retryable',json('true')),
                'committedCandidateId',(SELECT candidate.id FROM invoice_candidates candidate WHERE candidate.tool_call_id=tool_calls.id)),
                CASE WHEN json_type(result_json,'$.formApplication') IS NULL THEN '{}'
                  ELSE json_object('formApplication',json_extract(result_json,'$.formApplication')) END),
              cleanup_json=json_set(cleanup_json,'$.stopReason','process-exit','$.stopped',json(CASE
                WHEN EXISTS(SELECT 1 FROM json_each(tool_calls.cleanup_json,'$.nativeProcesses') process
                  WHERE json_extract(process.value,'$.stopped')=0) THEN 'false'
                WHEN status='requested' AND started_at IS NULL THEN 'true'
                WHEN json_extract(cleanup_json,'$.stopped')=1 AND stopped_at IS NOT NULL THEN 'true'
                ELSE 'false' END)),
              ended_at=COALESCE(ended_at,?),stopped_at=CASE
                WHEN EXISTS(SELECT 1 FROM json_each(tool_calls.cleanup_json,'$.nativeProcesses') process
                  WHERE json_extract(process.value,'$.stopped')=0) THEN NULL
                WHEN json_extract(cleanup_json,'$.stopped')=1 AND stopped_at IS NOT NULL THEN stopped_at
                ELSE NULL END
            WHERE status IN ('requested','running') AND session_id IN (SELECT value FROM json_each(?))`).run(endedAt, legacySessions);
          for (const call of activeTools) appendToolState(db, events, call.id, 'tool_failed', 'recovery');
          // A stopped tool with an unreadable required result makes only its own
          // persisted conversation unsafe to resume. Diagnostic delivery failures
          // are still readable records and do not disable unrelated Sessions.
          if (hasTable(db, 'tool_calls') && hasTable(db, 'session_native_history')) {
            const calls = db.query("SELECT * FROM tool_calls WHERE status IN ('succeeded','failed','cancelled') AND session_id IN (SELECT value FROM json_each(?))")
              .all(legacySessions) as Array<{ session_id: number; status: string; result_json: string | null }>;
            for (const call of calls) {
              try {
                const envelope = readToolEnvelope(call.result_json);
                if (envelope.formApplication !== undefined) toolCallSnapshot(db, call);
                const result = envelope.result;
                if (!result || result.status !== call.status) throw new Error('tool_result_missing');
              }
              catch { markUnusableInTransaction(db, call.session_id); }
            }
          }
          if (hasTable(db, 'jobs')) db.query(`UPDATE jobs SET status='failed',status_reason='runtime_interrupted',updated_at=?
            WHERE status!='completed' AND id IN (
              SELECT job_id FROM runs WHERE kind='agent' AND status IN ('created','running') AND job_id IS NOT NULL
                AND session_id IN (SELECT value FROM json_each(?))
            )`).run(endedAt, legacySessions);
          const children = db.query("UPDATE runs SET status='failed',error_json=?,cleanup_json=?,ended_at=? WHERE kind='subagent' AND status IN ('created','running') AND session_id IN (SELECT value FROM json_each(?))")
            .run(error, cleanup, endedAt, legacySessions).changes;
          const roots = db.query("UPDATE runs SET status='failed',error_json=?,cleanup_json=?,ended_at=? WHERE kind!='subagent' AND status IN ('created','running') AND (session_id IS NULL OR session_id IN (SELECT value FROM json_each(?)))")
            .run(error, cleanup, endedAt, legacySessions).changes;
          const changed = children + roots;
          for (const run of activeRuns) appendRunState(db, events, run.id, 'run_failed', 'recovery');
          if (hasTable(db, 'session_inputs')) recoverSessionInputs(db, endedAt,
            (runId, inputIds, resultEntryId, completed) => qualifyRecoveredInputResult(db, runId, inputIds, resultEntryId, completed), events);
          return changed;
        });
        return recovered;
      } catch (error) {
        return fail(error instanceof MemoryCommitFault ? error.error : databaseError());
      }
    },
  };
}

function qualifyRecoveredInputResult(db: Database, runId: DbId, inputIds: readonly DbId[], resultEntryId: string, completed = false): boolean {
  try {
    const raw = db.query('SELECT * FROM runs WHERE id=?').get(runId) as RunRow | null;
    if (!raw || raw.kind === 'provider' || (completed ? !['completed', 'failed', 'cancelled'].includes(raw.status) : raw.status !== 'completed')
      || raw.session_id === null || raw.stopped_at === null) return false;
    const cleanup = validatedCleanup(readJson(raw.cleanup_json, 'cleanup'));
    if (!cleanup.stopped || cleanup.lateObservationRequired || !completed && cleanup.errors.length) return false;
    const row = db.query('SELECT * FROM sessions WHERE id=?').get(raw.session_id);
    if (!row) return false;
    const session = readSessionRow(db, row);
    if (session.historyState !== 'recoverable' || !completed && (session.deletePending || session.modelUseBlocked || session.nativeUnusable)) return false;
    const config = validatedConfig(readJson(raw.config_json, 'config'), raw.kind);
    const evidence = createSessionInputLedger(db).resultEvidence(runId, inputIds, resultEntryId);
    if (!evidence.ok) return false;
    const all = db.query('SELECT * FROM tool_calls WHERE run_id=?').all(runId);
    const calls = toolCallSnapshots(db, all).filter(call => evidence.data.toolCallIds.includes(call.nativeToolCallId));
    if (calls.length !== new Set(evidence.data.toolCallIds).size || calls.some(call => !call.cleanup.stopped || call.cleanup.errors.length
      || call.cleanup.nativeProcesses?.some(process => !process.stopped))) return false;
    if (config.goalMode === 'save-candidate' && evidence.data.inputs.some(input => input.mode === 'prompt')) {
      return calls.some(call => call.status === 'succeeded' && call.result?.status === 'succeeded'
        && call.result.committedCandidateId !== null && call.delivery.state === 'request_observed');
    }
    if (config.goalMode === 'fill-form') {
      const target = InvoiceFormTargetSchema.parse(config.formTarget);
      const context = WorkspaceContextSchema.parse(config.workspaceContext);
      const job = raw.job_id == null ? null : readJob(db, raw.job_id);
      // A later Run can change this Job without invalidating an already completed input's evidence.
      if (!job || !completed && !['waiting', 'completed'].includes(job.status) || context.candidateRef === null) return false;
      return calls.some(call => {
        const output = FillInvoiceFormOutputSchema.safeParse(call.result?.data);
        const receipt = call.formApplication;
        return call.toolName === 'fill_invoice_form' && call.status === 'succeeded' && call.result?.status === 'succeeded'
          && call.delivery.state === 'request_observed' && receipt?.outcome === 'applied'
          && receipt.runId === runId && receipt.toolCallId === call.toolCallId && receipt.formInstanceId === target.formInstanceId
          && receipt.appliedRevision === target.expectedRevision + 1 && receipt.candidateId === context.candidateRef!.id
          && receipt.candidateSequence === context.candidateRef!.sequence && output.success
          && output.data.candidateId === receipt.candidateId && output.data.candidateSequence === receipt.candidateSequence;
      });
    }
    return true;
  } catch { return false; }
}

/** Recheck persisted stop facts; a controller lease is not actual stop evidence. */
export function inspectRuntimeRecovery(db: Database): AppError | null {
  // ponytail: one O(n) startup scan; index unresolved facts if measured history size makes startup slow.
  let currentRunId: number | undefined;
  let currentSessionId: number | undefined;
  let currentToolCallId: string | undefined;
  const blocked = (message: string) => appError('runtime_recovery_blocked', 'runtime', message, true,
    currentRunId, currentSessionId, currentToolCallId);
  try {
    const legacySessions = JSON.stringify(legacyRecoverySessionIds(db));
    const runs = db.query('SELECT id,session_id,cleanup_json FROM runs WHERE session_id IS NULL OR session_id IN (SELECT value FROM json_each(?)) ORDER BY id').all(legacySessions) as Array<{
      id: number; session_id: number | null; cleanup_json: string;
    }>;
    for (const run of runs) {
      currentRunId = run.id;
      currentSessionId = run.session_id ?? undefined;
      const saved = validatedCleanup(readJson(run.cleanup_json, 'cleanup'));
      if (!saved.stopped || saved.lateObservationRequired) return blocked(
        '原 Run 的实际停止或必要观察尚未确认；可查看原记录，取得实际停止及必要保存证据前不开放新执行。');
    }
    const calls = db.query('SELECT run_id,session_id,native_tool_call_id,cleanup_json FROM tool_calls WHERE session_id IN (SELECT value FROM json_each(?)) ORDER BY id').all(legacySessions) as Array<{
      run_id: number; session_id: number; native_tool_call_id: string; cleanup_json: string;
    }>;
    for (const call of calls) {
      currentRunId = call.run_id;
      currentSessionId = call.session_id;
      currentToolCallId = call.native_tool_call_id;
      const saved = readToolCleanup(readJson(call.cleanup_json, 'tool_call_cleanup'));
      if (!saved.stopped || saved.nativeProcesses?.some((process) => !process.stopped)) return blocked(
        '原 ToolCall 的实际停止尚未确认；旧 Host 退出和取得控制锁不能证明本机命令已停，缺证据时只允许查看原事实。');
    }
    return null;
  } catch {
    return blocked('原对象的必要停止事实无法读取；保留现有记录，只读核验成功前不开放新执行。');
  }
}
