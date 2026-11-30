import { z } from 'zod';
import { appError, fail, ok, AcceptInvoiceCandidateRequestSchema, CloudWorkspaceIdSchema, DocumentRefSchema, InvoiceWorkCreateRequestSchema,
  WorkspaceExpectationSchema, type DesktopBridge, type InvoiceWorkOperationReceipt, type PersonalTaskStopReceipt,
  type BrowserReadDecisionReceipt, type DesktopActionDecisionQuery, type DesktopActionDecisionReceipt, type InvoiceWorkExecutionDecision,
  type InvoiceWorkQueryOperationRequest, type Result } from '@flowmate/contracts';
import { parsePersonalAgentCommand, matchesPersonalAgentResponse, type PersonalAgentCommand } from '../../../../packages/contracts/src/personal-agent-commands.ts';

const writeTypes = new Set<string>(['invoice_work_create', 'invoice_work_continue', 'invoice_work_supplement',
  'invoice_work_dispose_item', 'invoice_work_cancel', 'invoice_work_desktop_decide', 'invoice_work_browser_decide', 'personal_task_stop']);
export type PersonalWriteCommand = Extract<PersonalAgentCommand, { type: 'invoice_work_create' | 'invoice_work_continue'
  | 'invoice_work_supplement' | 'invoice_work_dispose_item' | 'invoice_work_cancel' | 'invoice_work_desktop_decide' | 'invoice_work_browser_decide' | 'personal_task_stop' }>;
export type PersonalWriteReceipt = InvoiceWorkOperationReceipt | PersonalTaskStopReceipt | DesktopActionDecisionReceipt | BrowserReadDecisionReceipt;
export type PersonalWriteBridge = { invoiceWorks: Pick<DesktopBridge['invoiceWorks'], 'create' | 'continueWork' | 'supplement'
  | 'disposeItem' | 'cancelWork' | 'queryOperation' | 'decideDesktopAction' | 'queryDesktopDecision' | 'decideBrowserRead' | 'queryBrowserDecision'>; personalTasks: Pick<DesktopBridge['personalTasks'], 'stop' | 'get'> };
function isWrite(command: PersonalAgentCommand): command is PersonalWriteCommand { return writeTypes.has(command.type); }
export function capturePersonalWrite(raw: unknown): PersonalWriteCommand | null {
  const command = parsePersonalAgentCommand(raw);
  return command && isWrite(command) ? structuredClone(command) : null;
}
export function personalOperationQuery(command: PersonalWriteCommand): InvoiceWorkQueryOperationRequest
  | DesktopActionDecisionQuery | { workId: number; attemptId: number; stopRequestId: string; limit: 1 } {
  const input = command.input;
  switch (command.type) {
    case 'invoice_work_create': return { operation: 'create' as const, personalAgentId: command.input.personalAgentId, requestId: input.requestId };
    case 'invoice_work_continue': return { operation: 'continueWork' as const, workId: command.input.workId, requestId: input.requestId };
    case 'invoice_work_supplement': return { operation: 'supplement' as const, workId: command.input.workId, requestId: input.requestId };
    case 'invoice_work_dispose_item': return { operation: 'disposeItem' as const, workId: command.input.workId, requestId: input.requestId };
    case 'invoice_work_cancel': return { operation: 'cancelWork' as const, workId: command.input.workId, requestId: input.requestId };
    case 'invoice_work_desktop_decide': case 'invoice_work_browser_decide': return { workId: command.input.workId, itemId: command.input.itemId,
      proposalId: command.input.proposalId, requestId: input.requestId };
    case 'personal_task_stop': return { workId: command.input.workId, attemptId: command.input.attemptId, stopRequestId: input.requestId, limit: 1 };
  }
}
const unknownReceipt = () => fail(appError('operation_result_unknown', 'runtime', 'The original receipt is unknown. Check the saved request before retrying.', true));
export async function executePersonalWrite(bridge: PersonalWriteBridge, command: PersonalWriteCommand): Promise<Result<PersonalWriteReceipt>> {
  try {
    let result: Result<PersonalWriteReceipt>;
    switch (command.type) {
      case 'invoice_work_create': result = await bridge.invoiceWorks.create(command.input); break;
      case 'invoice_work_continue': result = await bridge.invoiceWorks.continueWork(command.input); break;
      case 'invoice_work_supplement': result = await bridge.invoiceWorks.supplement(command.input); break;
      case 'invoice_work_dispose_item': result = await bridge.invoiceWorks.disposeItem(command.input); break;
      case 'invoice_work_cancel': result = await bridge.invoiceWorks.cancelWork(command.input); break;
      case 'invoice_work_desktop_decide': result = await bridge.invoiceWorks.decideDesktopAction(command.input); break;
      case 'invoice_work_browser_decide': result = await bridge.invoiceWorks.decideBrowserRead(command.input); break;
      case 'personal_task_stop': result = await bridge.personalTasks.stop(command.input); break;
    }
    return matchesPersonalAgentResponse(command, result) ? result : unknownReceipt();
  } catch { return unknownReceipt(); }
}
export async function recoverPersonalWrite(bridge: PersonalWriteBridge, command: PersonalWriteCommand): Promise<Result<PersonalWriteReceipt | null>> {
  try {
    const query = personalOperationQuery(command);
    if ('stopRequestId' in query) {
      const result = await bridge.personalTasks.get(query); if (!result.ok) return result;
      const receipt = result.data.stopReceipt;
      return receipt === null || matchesPersonalAgentResponse(command, ok(receipt)) ? ok(receipt) : unknownReceipt();
    }
    if ('proposalId' in query) {
      const result = command.type === 'invoice_work_browser_decide' ? await bridge.invoiceWorks.queryBrowserDecision(query)
        : await bridge.invoiceWorks.queryDesktopDecision(query); if (!result.ok) return result;
      return result.data === null || matchesPersonalAgentResponse(command, result) ? result : unknownReceipt();
    }
    const result = await bridge.invoiceWorks.queryOperation(query); if (!result.ok) return result;
    return result.data === null || matchesPersonalAgentResponse(command, result) ? result : unknownReceipt();
  } catch { return unknownReceipt(); }
}

const id = z.number().int().positive().max(Number.MAX_SAFE_INTEGER);
export const PersonalReviewTargetSchema = z.object({ workId: id, itemId: id, documentRef: DocumentRefSchema,
  jobId: id.nullable(), candidateRef: WorkspaceExpectationSchema.shape.candidateRef }).strict();
export type PersonalReviewTarget = z.infer<typeof PersonalReviewTargetSchema>;
const personalDraftSchema = z.object({ version: z.literal(1), selectedWorkId: id.nullable(), goal: z.string().max(22000),
  documents: z.array(DocumentRefSchema), source: InvoiceWorkCreateRequestSchema.innerType().shape.source,
  cloudTimeoutSeconds: z.string().max(12).optional(),
  supplements: z.record(z.string().max(128), z.object({ text: z.string().max(22000), materials: z.array(DocumentRefSchema) }).strict()),
  pending: z.custom<PersonalWriteCommand>(value => capturePersonalWrite(value) !== null).nullable(),
  review: z.object({ target: PersonalReviewTargetSchema, acceptRequest: AcceptInvoiceCandidateRequestSchema.nullable() }).strict().nullable(),
}).strict();
export type PersonalDraft = z.infer<typeof personalDraftSchema>;
export function emptyPersonalDraft(): PersonalDraft { return { version: 1, selectedWorkId: null, goal: '', documents: [], supplements: {}, pending: null, review: null }; }
export const PERSONAL_DRAFT_KEY = 'flowmate.personal-agent.draft.v1';
export function readPersonalDraft(storage: Pick<Storage, 'getItem'>, workspaceId?: string): Result<PersonalDraft> {
  try {
    const key = workspaceId === undefined ? PERSONAL_DRAFT_KEY : `${PERSONAL_DRAFT_KEY}.cloud.${CloudWorkspaceIdSchema.parse(workspaceId)}`;
    const raw = storage.getItem(key); if (raw === null) return ok(emptyPersonalDraft());
    if (new TextEncoder().encode(raw).byteLength > 4 * 1024 * 1024) throw Error('draft_too_large');
    const draft = personalDraftSchema.safeParse(JSON.parse(raw));
    if (!draft.success) throw Error('draft_invalid');
    return ok({ ...draft.data, pending: draft.data.pending === null ? null : capturePersonalWrite(draft.data.pending) });
  } catch { return fail(appError('personal_draft_unavailable', 'storage', 'The saved Personal Agent draft could not be verified. It has not been replaced.', true)); }
}
export function savePersonalDraft(storage: Pick<Storage, 'setItem'>, draft: PersonalDraft, workspaceId?: string): boolean {
  try {
    const key = workspaceId === undefined ? PERSONAL_DRAFT_KEY : `${PERSONAL_DRAFT_KEY}.cloud.${CloudWorkspaceIdSchema.parse(workspaceId)}`;
    const parsed = personalDraftSchema.safeParse(draft); if (!parsed.success) return false;
    const raw = JSON.stringify(parsed.data); if (new TextEncoder().encode(raw).byteLength > 4 * 1024 * 1024) return false;
    storage.setItem(key, raw); return true;
  } catch { return false; }
}
export function executionDecisionText(value: InvoiceWorkExecutionDecision): string {
  switch (value.kind) {
    case 'accepted': return '已获准执行，结果待确认。';
    case 'queued': return '已获准执行，正在排队。';
    case 'pending-boundary': return '内容已保存，将在当前处理完成适当步骤后继续。';
    case 'existing': return '原请求已在处理。';
    case 'waiting': return '已保存，等待继续处理。';
    case 'blocked': return '已保存，当前无法继续执行。';
  }
}
export function personalReceiptText(value: PersonalWriteReceipt): string {
  if ('proposalId' in value) return value.decision === 'approve'
    ? '已批准请求，执行结果待确认。' : '已拒绝请求，将不会执行。';
  if (!('operation' in value)) return value.stopConfirmed ? '已确认停止。' : '已请求停止，结果待确认。';
  if (value.operation === 'cancelWork') return '已取消事项。可查看执行记录以核对停止结果。';
  if (value.operation === 'disposeItem') return `已保存处置：${{ accepted: '通过', rejected: '拒绝', excluded: '排除' }[value.disposition]}。`;
  return (value.operation === 'supplement' ? '补充材料已保存。' : '原请求已保存。') + executionDecisionText(value.execution);
}
