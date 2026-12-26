import { z } from 'zod';
import { isDeepStrictEqual } from 'node:util';
import { appError, fail, ok, AppErrorSchema, DurableRunConfigSnapshotSchema, DurableWorkBudgetSchema, PersonalAgentConfigurationSchema, RUNTIME_CONFIG,
  type InvoiceWorkContextBuildInput, type AppError, type DurableAttemptIdentity, type DurableAttemptStopResult, type DurableModelBinding, type DurableRunConfigSnapshot,
  type DurableRuntimePort, type DurableSubmissionQuery, type DurableSubmissionView, type PersonalAgentConfiguration,
  type PersonalTaskView, type Result, type UsageRecord } from '@flowmate/contracts';
import type { DbHandle, SqlDatabaseStore } from '../storage/database.ts';
import type { DurableInvoiceGovernor } from './admission.ts';
import type { InvoiceWorkModelService } from './models.ts';
import type { InvoiceWorkContextSnapshot, InvoiceWorkPhaseContextService, InvoiceWorkPhaseObserver } from './phase-context.ts';
import type { InvoiceWorkPhase, InvoiceWorkTodoDefinition } from './repository.ts';
import type { PersonalTasksService } from './tasks.ts';
import { invoiceCandidateTodos } from './invoice-todos.ts';
import { createInvoiceWorkApprovalWait } from './approval-wait.ts';
import { invoiceWorkPhaseItemProgress } from './tool-scope.ts';

export type ItemProgress = {
  item: { itemId: number; document: { id: number; version: string }; state: 'pending' | 'waiting' | 'running' | 'review' | 'disposed' };
  attemptId: number | null;
  reason: string | null;
};

/** The caller verifies membership and document access in the same read scope. */
export function readProgress(store: SqlDatabaseStore, workId: number, itemId: number): ItemProgress | null {
  const found = store.invoiceWorks.get({ view: 'item', workId, itemId, limit: 100 });
  if (!found.ok) {
    if (found.error.code === 'invoice_work_not_found' || found.error.code === 'invoice_work_item_not_found') return null;
    throw new CoordinationFault(found.error);
  }
  if (found.data.view !== 'item') return null;
  const { item, work } = found.data;
  const phase = store.db.query<{ attempt_id: number; closed_at: string | null; scheduler_state: string }, [number, number]>(
    'SELECT attempt_id,closed_at,scheduler_state FROM invoice_work_phases WHERE work_id=? AND item_id=? ORDER BY id DESC LIMIT 1'
  ).get(workId, itemId);
  const attemptId = phase?.attempt_id ?? null;
  const project = (state: ItemProgress['item']['state'], reason: string | null = null): ItemProgress =>
    ({ item: { itemId, document: item.documentRef, state }, attemptId, reason });
  if (item.disposition !== 'unresolved') return project('disposed');
  if (work.status !== 'open') return project('waiting', '事项已结束');
  let page = found.data;
  for (;;) {
    const todo = page.todos.find(t => t.applicable && t.action !== 'review');
    if (todo) return project('waiting', todo.needed);
    if (page.nextAfterTodoId === null) break;
    const next = store.invoiceWorks.get({ view: 'item', workId, itemId, afterTodoId: page.nextAfterTodoId, limit: 100 });
    if (!next.ok) throw new CoordinationFault(next.error);
    if (next.data.view !== 'item') return null;
    page = next.data;
  }
  if (phase && phase.attempt_id === work.execution.attempt?.attemptId && !phase.closed_at) {
    if (phase.scheduler_state === 'waiting_approval') return project('waiting', '等待设备操作确认');
    if (work.execution.runStatus === 'running' && phase.scheduler_state !== 'ready') return project('running');
  }
  if (item.candidateRef) return project('review');
  return project('pending');
}

export type InvoiceWorkCoordinatorOptions = {
  database: Pick<DbHandle, 'read' | 'transaction' | 'recoveryError'>;
  /** An optional item allowance can narrow, but never increase, the shared Work budget. */
  itemModelCallsLeft?: (store: SqlDatabaseStore, target: { workId: number; attemptId: number; itemId: number }) => number;
  runtime: DurableRuntimePort;
  modelService: Pick<InvoiceWorkModelService, 'prepare' | 'restore'>;
  contexts: Pick<InvoiceWorkPhaseContextService, 'freezeInStore' | 'recoverFrozen'>;
  phaseObserver: Pick<InvoiceWorkPhaseObserver, 'reconcile'>;
  governor: DurableInvoiceGovernor;
  tasks: Pick<PersonalTasksService, 'reconcileStop' | 'reconcileChildren'>;
  runtimeScope?: 'local' | 'cloud';
  now: () => string;
  sdk: DurableRunConfigSnapshot['sdk'];
  verifyResources: (configuration: PersonalAgentConfiguration, configurationRevision: number) => Result<void> | Promise<Result<void>>;
  queueCancelled?: (input: DurableSubmissionQuery & { nativeSubmissionId: number }) => Promise<Result<boolean>>;
  onError?: (error: AppError) => void;
};
type WorkRow = { id: number; session_id: number; current_attempt_id: number | null; status: string;
  configuration_json: string; budget_json: string; agent_revision: number; goal: string; created_at: string };
type State = { row: WorkRow; task: PersonalTaskView; phases: Array<InvoiceWorkPhase & { closedAt: string | null; schedulerState: string }> };
class CoordinationFault extends Error { constructor(readonly fact: AppError) { super(fact.code); } }
function need<T>(value: Result<T>): T { if (!value.ok) throw new CoordinationFault(value.error); return value.data; }
const active = (status: string | null) => status === 'created' || status === 'running';
const identity = (state: State): DurableAttemptIdentity => ({ workId: state.row.id, sessionId: state.row.session_id,
  attemptId: state.task.attempt.attemptId });
const query = (state: State, phase: InvoiceWorkPhase): DurableSubmissionQuery => ({ ...identity(state),
  ...(phase.basis.executionMode === 'item-lane-approval-v1' && phase.itemId !== null ? { itemId: phase.itemId } : {}),
  ...(phase.basis.participant ? { participant: phase.basis.participant } : {}), requestId: phase.requestId });

/** Reconcile persisted business commands at native boundaries; native Harness remains the execution scheduler. */
export class InvoiceWorkCoordinator {
  private pending = false;
  private recovering = false;
  private closed = false;
  private running: Promise<Result<void>> | null = null;
  private readonly ownedDeadlines = new Map<number, ReturnType<typeof setTimeout>>();
  private readonly timedOut = new Set<number>();
  private readonly recoveryPending = new Set<number>();
  private readonly cloudActive = new Map<number, Promise<void>>();
  private readonly cloudPaused = new Map<number, number>();
  private readonly cloudRecovery = new Set<number>();
  private cloudGeneration = 0;
  private readonly cloudFailures = new Map<number, AppError>();

  constructor(private readonly options: InvoiceWorkCoordinatorOptions) {}

  wake(): void {
    if (this.closed) return;
    if (this.options.runtimeScope === 'cloud') this.cloudGeneration++;
    this.schedule();
  }

  private schedule(): void {
    if (this.closed) return;
    this.pending = true;
    if (this.running) return;
    this.running = this.pump().finally(() => {
      this.running = null;
      if (this.pending && !this.closed) this.schedule();
    });
  }

  async drain(): Promise<Result<void>> {
    let result: Result<void> = ok(undefined);
    while (this.running || this.cloudActive.size) {
      if (this.running) {
        const next = await this.running;
        if (!next.ok) result = next;
      } else await Promise.all(this.cloudActive.values());
    }
    const failure = this.cloudFailures.values().next().value;
    if (failure) { result = fail(failure); this.cloudFailures.clear(); }
    return result;
  }

  startRecovery(): Result<void> {
    if (this.closed) return fail(appError('durable_runtime_closed', 'runtime', 'Invoice Work coordination is closed.'));
    this.recovering = true;
    this.wake();
    return ok(undefined);
  }

  async recover(): Promise<Result<void>> {
    const started = this.startRecovery();
    return started.ok ? this.drain() : started;
  }

  async close(): Promise<Result<void>> {
    this.closed = true;
    this.pending = false;
    for (const timer of this.ownedDeadlines.values()) clearTimeout(timer);
    this.ownedDeadlines.clear();
    return this.drain();
  }

  private report(error: AppError): void {
    try { this.options.onError?.(error); } catch { /* The original persisted facts remain available for recovery. */ }
  }

  private async pump(): Promise<Result<void>> {
    let first: AppError | null = null;
    while (this.pending && !this.closed) {
      this.pending = false;
      const recovering = this.recovering;
      this.recovering = false;
      try {
        if (this.options.database.recoveryError) throw new CoordinationFault(this.options.database.recoveryError);
        const cloud = this.options.runtimeScope === 'cloud';
        const owner = cloud ? "s.durable_runtime_id!='local'" : "s.durable_runtime_id='local'";
        const attempts = await this.options.database.read(scope => scope.db.query<
          { work_id: number; id: number; run_id: number | null; stop_requested_at: string | null; status: string }, []>(
          `SELECT a.work_id,a.id,a.run_id,a.stop_requested_at,w.status FROM invoice_work_attempts a JOIN invoice_works w ON w.id=a.work_id
           JOIN sessions s ON s.id=w.session_id
           WHERE a.stopped_at IS NULL AND ${owner} ORDER BY w.created_at,w.id,a.id`).all());
        if (cloud) {
          const currentAttempts = new Set(attempts.map(attempt => attempt.id));
          for (const attemptId of this.cloudFailures.keys()) if (!currentAttempts.has(attemptId)) this.cloudFailures.delete(attemptId);
          if (recovering) for (const attempt of attempts) this.cloudRecovery.add(attempt.id);
          for (const attempt of attempts) {
            if (this.closed || this.cloudActive.has(attempt.id) || this.cloudPaused.get(attempt.id) === this.cloudGeneration) continue;
            if (attempt.run_id === null && attempt.stop_requested_at === null && attempt.status === 'open') {
              const admission = await this.options.governor.assess(attempt.work_id);
              if (!admission.ok) { this.cloudFailures.set(attempt.id, admission.error); this.report(admission.error); continue; }
              this.cloudFailures.delete(attempt.id);
              if (admission.data.kind !== 'ready') continue;
            }
            const generation = this.cloudGeneration, recoverAttempt = this.cloudRecovery.has(attempt.id);
            const active = (async () => {
              try {
                await this.advance(attempt.work_id, attempt.id, recoverAttempt);
                this.cloudFailures.delete(attempt.id);
                if (recoverAttempt) this.cloudRecovery.delete(attempt.id);
              }
              catch (error) {
                if (!this.closed) {
                  const fact = error instanceof CoordinationFault ? error.fact : appError('invoice_work_coordination_failed', 'runtime',
                    'The original invoice Work could not be advanced.', true);
                  this.cloudFailures.set(attempt.id, fact); this.report(fact);
                }
              }
            })().finally(() => {
              this.cloudActive.delete(attempt.id); this.cloudPaused.set(attempt.id, generation); this.schedule();
            });
            this.cloudActive.set(attempt.id, active);
          }
          continue;
        }
        for (const attempt of attempts) {
          if (this.closed) break;
          try { await this.advance(attempt.work_id, attempt.id, recovering); }
          catch (error) {
            if (this.closed) break;
            const fact = error instanceof CoordinationFault ? error.fact : appError('invoice_work_coordination_failed', 'runtime',
              'The original invoice Work could not be advanced.', true);
            first ??= fact; this.report(fact);
          }
        }
      } catch (error) {
        if (!this.closed) {
          const fact = error instanceof CoordinationFault ? error.fact : appError('storage_read_failed', 'storage',
            'Persisted invoice Work coordination facts could not be read.', true);
          first ??= fact; this.report(fact);
        }
      }
    }
    return first ? fail(first) : ok(undefined);
  }

  private state(workId: number, attemptId: number): Promise<State> {
    return this.options.database.read(scope => {
      const row = scope.db.query<WorkRow, [number]>('SELECT * FROM invoice_works WHERE id=?').get(workId);
      if (!row) throw new CoordinationFault(appError('invoice_work_not_found', 'input', 'The original invoice Work does not exist.'));
      const task = need(scope.invoiceWorkAttempts.get({ workId, attemptId })).task;
      const phases = scope.db.query<{ request_id: string; closed_at: string | null; scheduler_state: string }, [number, number]>(
        'SELECT request_id,closed_at,scheduler_state FROM invoice_work_phases WHERE work_id=? AND attempt_id=? ORDER BY id').all(workId, attemptId)
        .map(value => ({ ...need(scope.invoiceWorks.getPhase({ workId, attemptId, requestId: value.request_id }))!,
          closedAt: value.closed_at, schedulerState: value.scheduler_state }));
      return { row, task, phases };
    });
  }

  private async advance(workId: number, attemptId: number, recovering: boolean): Promise<void> {
    let state = await this.state(workId, attemptId);
    need(await this.options.tasks.reconcileChildren(identity(state)));
    if (state.task.stoppedAt !== null) return;
    if (state.task.stopRequestedAt !== null || state.row.status === 'cancelled') {
      this.clearDeadline(attemptId); need(await this.options.tasks.reconcileStop({ workId, attemptId })); return;
    }
    if (state.row.status !== 'open' || state.row.current_attempt_id !== attemptId) return;
    if (state.task.runStatus !== null && !active(state.task.runStatus)) {
      for (const phase of state.phases.filter(phase => phase.closedAt === null)) need(await this.options.phaseObserver.reconcile(query(state, phase)));
      await this.finish(state, null); return;
    }
    const review = state.phases.find(phase => phase.basis.participant === 'reviewer');
    if (review) {
      await this.advancePeerReview(state, review, recovering);
      return;
    }
    let completedPhaseId: number | undefined;
    while (!this.closed) {
      state = await this.state(workId, attemptId);
      if (state.task.stopRequestedAt !== null || state.row.status === 'cancelled') {
        this.clearDeadline(attemptId); need(await this.options.tasks.reconcileStop({ workId, attemptId })); return;
      }
      if (state.task.stoppedAt !== null || state.row.status !== 'open' || state.row.current_attempt_id !== attemptId) return;
      if (this.timedOut.has(attemptId)) {
        await this.finish(state, appError('agent_timeout', 'runtime', 'The authorized invoice Work time budget ended.')); return;
      }
      if (recovering && state.task.runStatus === 'running') {
        const remaining = need(await this.options.governor.remainingBudget(workId));
        if (remaining.timeoutMs === 0) {
          await this.finish(state, appError('agent_timeout', 'runtime', 'The original invoice Work time budget ended before recovery.')); return;
        }
        const submitted = state.phases.filter(phase => phase.closedAt === null && phase.nativeSubmissionId !== null);
        for (const phase of submitted) need(await this.options.modelService.restore(query(state, phase)));
        if (submitted.some(phase => phase.basis.executionMode === 'item-lane-approval-v1')) this.recoveryPending.add(attemptId);
      }
      let existing = state.phases.find(phase => phase.closedAt === null && ['legacy', 'active'].includes(phase.schedulerState));
      if (!existing) {
        const ready = state.phases.find(phase => phase.closedAt === null && phase.schedulerState === 'ready');
        if (ready) {
          if (!await this.activateApproval(state, ready)) return;
          state = await this.state(workId, attemptId);
          existing = state.phases.find(phase => phase.phaseId === ready.phaseId);
          if (this.recoveryPending.has(attemptId)) {
            need(await this.options.runtime.resumeAttempt(identity(state))); this.recoveryPending.delete(attemptId);
          }
        }
      }
      let phase: InvoiceWorkPhase | undefined = existing;
      if (!phase) {
        const latest = state.phases.filter((candidate, index) => candidate.itemId === null ? index === state.phases.length - 1
          : !state.phases.slice(index + 1).some(other => other.itemId === candidate.itemId));
        for (const prior of latest) {
          const original = need(await this.options.runtime.getSubmission(query(state, prior)));
          if (original && prior.closedAt === null && (original.status === 'done' || original.status === 'unanswered')) {
            const observed = need(await this.options.runtime.observeSubmission(query(state, prior)));
            if (!observed || observed.execution !== 'closed') continue;
            need(await this.options.phaseObserver.reconcile(query(state, prior)));
          }
          if (original?.status === 'done') await this.recordWaiting(state, prior);
          else if (original?.status === 'unanswered') {
            if (await this.cancelledQueueInput(state, prior, original)) await this.recordWaiting(state, prior, true);
            else { await this.finish(state, appError('durable_phase_unanswered', 'runtime', original.reason ?? 'The original invoice phase failed.')); return; }
          }
        }
        state = await this.state(workId, attemptId);
        const assessed = need(await this.options.governor.assess(workId));
        if (assessed.kind !== 'ready') {
          if (assessed.kind === 'waiting' && state.phases.some(phase => phase.closedAt === null && phase.schedulerState === 'waiting_approval')) {
            if (this.recoveryPending.has(attemptId)) {
              need(await this.options.runtime.resumeAttempt(identity(state))); this.recoveryPending.delete(attemptId);
            }
            await this.armDeadline(state); return;
          }
          if (state.task.attempt.runId !== null && assessed.kind === 'waiting') await this.finish(state, null, completedPhaseId);
          else if (state.task.attempt.runId !== null && assessed.kind === 'blocked') await this.finish(state, assessed.reason);
          return;
        }
        const selected = await this.options.database.read(scope => need(this.options.governor.nextItemInStore(scope, workId)));
        if (selected.itemId === null) return;
        const configuration = PersonalAgentConfigurationSchema.parse(JSON.parse(state.row.configuration_json));
        need(await this.options.verifyResources(configuration, state.row.agent_revision));
        if (this.closed) return;
        if (this.options.runtimeScope === 'cloud') {
          const current = need(await this.options.database.read(scope => scope.sessions.get(state.row.session_id)));
          if (current.runtimeKind !== 'durable' || current.durableRuntimeId === 'local')
            throw new CoordinationFault(appError('runtime_scope_mismatch', 'runtime', 'The Work does not belong to this cloud runtime.'));
          if (current.durableConversationId === null) {
            const allocated = need(await this.options.runtime.openConversation({ workId, sessionId: state.row.session_id }));
            if (allocated.workId !== workId || allocated.sessionId !== state.row.session_id)
              throw new CoordinationFault(appError('source_invalid', 'runtime', 'The native Session belongs to another Work.'));
            await this.options.database.transaction(scope => {
              const task = need(scope.invoiceWorkAttempts.get({ workId, attemptId })).task;
              if (task.sessionId !== allocated.sessionId || task.stopRequestedAt !== null || task.stoppedAt !== null)
                throw new CoordinationFault(appError('state_conflict', 'runtime', 'The original Work no longer permits Session binding.'));
              need(scope.sessions.bindDurableConversation(allocated.sessionId, allocated.nativeConversationId, this.options.now()));
            });
          }
        }
        const preparation = { ...identity(state), requestId: `invoice-item:${selected.itemId}` };
        const binding = need(await this.options.modelService.prepare(preparation));
        if (this.closed) return;
        if (state.task.attempt.runId === null) {
          const budget = need(await this.options.governor.remainingBudget(workId));
          await this.createRun(state, binding, budget);
          state = await this.state(workId, attemptId);
        } else if (state.task.runStatus === 'created') {
          await this.options.database.transaction(scope => {
            const run = need(scope.runs.get(state.task.attempt.runId!));
            need(scope.runs.start(run.runId, DurableRunConfigSnapshotSchema.parse(run.config), this.options.now()));
          });
        }
        const prepared = await this.options.database.transaction(scope => {
          const selection = need(this.options.governor.nextItemInStore(scope, workId));
          if (selection.itemId === null) return null;
          const current = need(scope.invoiceWorks.get({ view: 'item', workId, itemId: selection.itemId }));
          if (current.view !== 'item') throw Error('invoice_item_required');
          const left = this.options.itemModelCallsLeft?.(scope, { workId, attemptId, itemId: current.item.itemId });
          if (left !== undefined) {
            const item = current.item;
            if (current.work.execution.attempt?.attemptId !== attemptId) return null;
            if (!Number.isSafeInteger(left) || left < 0) throw Error('invalid_item_allowance');
            if (left === 0) {
              // Never replace an outstanding user decision or a live native submission.
              if (item.todoCount || item.execution && item.execution.state !== 'closed') return null;
              need(scope.invoiceWorks.replaceTodos({ workId, itemId: item.itemId, expectedRevision: item.revision,
                at: this.options.now(), todos: [{ actor: 'user', action: 'repair', fieldPath: null,
                  problem: '当前发票的模型调用预算已用完。', needed: '当前发票的模型调用预算已用完，请核对授权。',
                  satisfiedBy: '核对原事项的授权后再继续。', basis: { origin: 'rule', documentRefs: [item.documentRef],
                    sourceRefs: [], inputIds: [], candidateRef: item.candidateRef } }] }));
              return 'item_waiting' as const;
            }
          }
          need(scope.invoiceWorks.prepareItemJob({ workId, itemId: current.item.itemId, expectedRevision: current.item.revision, at: this.options.now() }));
          return { ...need(scope.invoiceWorks.selectPhaseInput({ workId, attemptId, itemId: current.item.itemId })), left };
        });
        if (prepared === 'item_waiting') continue;
        if (!prepared || this.closed) return;
        const shared = need(await this.options.governor.remainingBudget(workId));
        const remainingBudget = prepared.left === undefined ? shared : { ...shared, modelCalls: Math.min(shared.modelCalls, prepared.left) };
        const freezeRequest = { workId, attemptId, itemId: prepared.itemId,
          requestId: `invoice-item:${prepared.itemId}:revision:${prepared.basis.itemRevision}`, kind: 'prompt' as const,
          basis: { ...prepared.basis, executionMode: 'item-lane-approval-v1' as const }, remainingBudget };
        let frozen: InvoiceWorkContextSnapshot | null;
        try {
          frozen = await this.options.database.transaction(scope => {
            const admission = need(this.options.governor.assessInStore(scope, workId));
            return admission.kind === 'ready' ? need(this.options.contexts.freezeInStore(scope, freezeRequest)) : null;
          });
        } catch (error) {
          if (error instanceof CoordinationFault) throw error;
          frozen = need(await this.options.contexts.recoverFrozen(freezeRequest));
        }
        if (!frozen || this.closed) return;
        phase = need(await this.options.database.read(scope => scope.invoiceWorks.getPhase({ workId, attemptId,
          requestId: frozen.context.phase.requestId })))!;
        state = await this.state(workId, attemptId);
      }
      const completed = await this.executePhase(state, phase, recovering);
      recovering = false;
      if (!completed || this.closed) return;
      completedPhaseId = phase.phaseId;
    }
  }

  private async advancePeerReview(state: State, phase: State['phases'][number], recovering: boolean): Promise<void> {
    const owner = query(state, phase);
    if (phase.closedAt !== null) {
      await this.finish(state, null, phase.phaseId);
      return;
    }
    if (state.task.attempt.runId === null) {
      const admitted = need(await this.options.governor.assess(state.row.id));
      if (admitted.kind !== 'ready') return;
      const binding = need(await this.options.modelService.prepare(owner));
      const budget = need(await this.options.governor.remainingBudget(state.row.id));
      if (this.closed) return;
      await this.createRun(state, binding, budget, true);
      state = await this.state(owner.workId, owner.attemptId);
    }
    if (this.timedOut.has(owner.attemptId)) {
      await this.finish(state, appError('agent_timeout', 'runtime', 'The authorized Work time budget ended.'));
      return;
    }
    if (await this.executePhase(state, phase, recovering)) await this.finish(state, null, phase.phaseId);
  }

  private async createRun(state: State, binding: DurableModelBinding,
    remaining: InvoiceWorkContextBuildInput['remainingBudget'], reviewer = false): Promise<void> {
    const fixed = PersonalAgentConfigurationSchema.parse(JSON.parse(state.row.configuration_json));
    const originalBudget = DurableWorkBudgetSchema.parse(JSON.parse(state.row.budget_json)), provider = binding.configuration;
    if (!reviewer && remaining.toolFeedbackBytes <= 0) throw new CoordinationFault(appError('tool_context_limit', 'runtime', 'The shared Work tool feedback budget is exhausted.'));
    const config = DurableRunConfigSnapshotSchema.parse({ version: 3, runtimeKind: 'durable', name: provider.name, revision: provider.revision,
      requestedModel: provider.modelRef, resolvedModel: null, api: provider.connection?.api ?? null, endpoint: provider.connection?.baseUrl ?? null,
      sdk: this.options.sdk, parameters: provider.parameters,
      runtimeBudget: { ...originalBudget.runtimeBudget, maxModelCalls: reviewer ? 1 : remaining.modelCalls, maxToolCalls: reviewer ? 0 : remaining.toolCalls,
        maxToolFeedbackBytes: reviewer ? originalBudget.runtimeBudget.maxToolFeedbackBytes : remaining.toolFeedbackBytes }, limits: originalBudget.limits,
      durable: { workId: state.row.id, attemptId: state.task.attempt.attemptId, configurationRevision: state.row.agent_revision },
      resources: fixed.resources, extensions: fixed.extensions, workingDirectory: fixed.workingDirectory });
    await this.options.database.transaction(scope => {
      const admitted = need(this.options.governor.assessInStore(scope, state.row.id));
      if (admitted.kind !== 'ready') throw new CoordinationFault(admitted.kind === 'blocked' ? admitted.reason
        : appError('invoice_work_admission_waiting', 'runtime', 'Another qualified execution owns admission.', true));
      const at = this.options.now(), usage: UsageRecord = { version: 1, source: 'not-requested', reason: 'durable-not-started',
        sdkValues: null, attempts: 0, attemptsComplete: true, costSource: null, updatedAt: at };
      const runId = need(scope.runs.createDurable({ workId: state.row.id, attemptId: state.task.attempt.attemptId, config,
        input: { version: 1, goal: state.row.goal, text: state.row.goal, messageTimestamp: Date.parse(state.row.created_at) }, usage,
        cleanup: { version: 1, stopped: false, stopReason: null, errors: [], lateObservationRequired: false }, createdAt: at }));
      need(scope.runs.start(runId, config, at));
    });
  }

  private async executePhase(state: State, phase: InvoiceWorkPhase, recovering: boolean): Promise<boolean> {
    const original = query(state, phase);
    const configuration = PersonalAgentConfigurationSchema.parse(JSON.parse(state.row.configuration_json));
    if (!original.participant) need(await this.options.verifyResources(configuration, state.row.agent_revision));
    if (this.closed) return false;
    let submission = need(await this.options.runtime.getSubmission(original));
    if (this.closed) return false;
    const current = await this.state(state.row.id, state.task.attempt.attemptId);
    if (current.task.stopRequestedAt !== null || current.row.status === 'cancelled') {
      need(await this.options.tasks.reconcileStop({ workId: state.row.id, attemptId: state.task.attempt.attemptId })); return false;
    }
    if (current.task.stoppedAt !== null) return false;
    if (submission) {
      need(await this.options.modelService.restore(original));
      need(await this.options.phaseObserver.reconcile(original));
      if ((recovering || this.recoveryPending.has(state.task.attempt.attemptId)) && (submission.status === 'queued' || submission.status === 'placed')) {
        need(await this.options.governor.verifyModelUse(identity(state)));
        need(await this.options.runtime.resumeAttempt(identity(state)));
        this.recoveryPending.delete(state.task.attempt.attemptId);
      }
    } else {
      if (phase.nativeSubmissionId !== null) throw new CoordinationFault(appError('storage_corrupt', 'storage', 'The original native phase receipt is unavailable.'));
      const binding = need(await this.options.modelService.prepare(original));
      if (this.closed) return false;
      if (phase.basis.executionMode === 'item-lane-approval-v1') {
        const session = need(await this.options.database.read(scope => scope.sessions.get(state.row.session_id)));
        if (session.runtimeKind !== 'durable') throw new CoordinationFault(appError('source_invalid', 'runtime', 'The original Session is not Durable.'));
        if (session.durableConversationId === null) {
          const root = need(await this.options.runtime.openConversation({ workId: state.row.id, sessionId: state.row.session_id }));
          need(await this.options.database.transaction(scope => scope.sessions.bindDurableConversation(state.row.session_id, root.nativeConversationId, this.options.now())));
        }
      }
      need(await this.options.runtime.openConversation({ workId: state.row.id, sessionId: state.row.session_id,
        ...(original.itemId === undefined ? {} : { itemId: original.itemId }),
        ...(original.participant ? { participant: original.participant } : {}) }));
      submission = need(await this.options.runtime.submit({ ...original, config: binding.configuration, binding,
        thinkingLevel: PersonalAgentConfigurationSchema.parse(JSON.parse(state.row.configuration_json)).thinkingLevel,
        text: original.participant === 'reviewer' ? 'Review the confirmed invoice fields.' : `Process the committed invoice phase ${phase.phaseId}; read its saved working context.` }));
      if (this.closed) return false;
      need(await this.options.phaseObserver.reconcile(original));
      if (this.recoveryPending.has(state.task.attempt.attemptId)) {
        need(await this.options.runtime.resumeAttempt(identity(state))); this.recoveryPending.delete(state.task.attempt.attemptId);
      }
    }
    let failure: AppError | null = null;
    if (submission.status === 'queued' || submission.status === 'placed') {
      if (!original.participant && phase.basis.executionMode === 'item-lane-approval-v1'
        && (configuration.tools.includes('browser_request_read') || configuration.tools.includes('desktop_propose_action'))) {
        await this.armDeadline(state); return false;
      }
      const remaining = need(await this.options.governor.remainingBudget(state.row.id));
      let timer: ReturnType<typeof setTimeout> | undefined;
      try {
        const settled = await Promise.race([this.options.runtime.waitForSubmission(original),
          new Promise<Result<DurableSubmissionView>>(resolve => {
            timer = setTimeout(() => resolve(fail(appError('agent_timeout', 'runtime', 'The authorized invoice Work time budget ended.'))), remaining.timeoutMs);
          })]);
        if (this.closed) return false;
        if (settled.ok) submission = settled.data;
        else failure = settled.error;
      } finally { if (timer !== undefined) clearTimeout(timer); }
    }
    if (this.closed) return false;
    const latest = await this.state(state.row.id, state.task.attempt.attemptId);
    if (latest.task.stopRequestedAt !== null || latest.row.status === 'cancelled') {
      need(await this.options.tasks.reconcileStop({ workId: state.row.id, attemptId: state.task.attempt.attemptId })); return false;
    }
    if (latest.task.stoppedAt !== null) return false;
    if (original.participant === 'reviewer' && failure?.code === 'cloud_transport_result_unknown') {
      await this.armDeadline(latest);
      return false;
    }
    if (failure) { await this.finish(state, failure); return false; }
    need(await this.options.phaseObserver.reconcile(original));
    const observed = need(await this.options.runtime.observeSubmission(original));
    if (this.closed || !observed) return false;
    if (observed.execution !== 'closed') {
      if (submission.status === 'done' || submission.status === 'unanswered') {
        const attemptId = state.task.attempt.attemptId;
        if (!this.ownedDeadlines.has(attemptId)) {
          const remaining = need(await this.options.governor.remainingBudget(state.row.id));
          this.ownedDeadlines.set(attemptId, setTimeout(() => {
            this.ownedDeadlines.delete(attemptId); this.timedOut.add(attemptId); this.wake();
          }, remaining.timeoutMs));
        }
      }
      return false;
    }
    this.clearDeadline(state.task.attempt.attemptId);
    if (submission.status === 'unanswered') {
      if (!original.participant && await this.cancelledQueueInput(state, phase, submission)) { await this.recordWaiting(state, phase, true); return true; }
      await this.finish(state, appError('durable_phase_unanswered', 'runtime', submission.reason ?? 'The original invoice phase failed.'));
      return false;
    }
    if (!original.participant) await this.recordWaiting(state, phase);
    return true;
  }

  private clearDeadline(attemptId: number): void {
    const timer = this.ownedDeadlines.get(attemptId);
    if (timer !== undefined) clearTimeout(timer);
    this.ownedDeadlines.delete(attemptId);
  }

  private async armDeadline(state: State): Promise<void> {
    const attemptId = state.task.attempt.attemptId;
    if (this.ownedDeadlines.has(attemptId)) return;
    const remaining = need(await this.options.governor.remainingBudget(state.row.id));
    this.ownedDeadlines.set(attemptId, setTimeout(() => {
      this.ownedDeadlines.delete(attemptId); this.timedOut.add(attemptId); this.wake();
    }, remaining.timeoutMs));
  }

  private async activateApproval(state: State, phase: InvoiceWorkPhase): Promise<boolean> {
    const sources = await this.options.database.read(scope => scope.db.query<{ native_tool_call_id: string; proposal_id: number; kind: 'browser' | 'desktop' }, [number, number]>(`
      SELECT t.native_tool_call_id,a.id proposal_id,'browser' kind FROM invoice_work_tool_calls b JOIN tool_calls t ON t.id=b.tool_call_id
        JOIN invoice_work_browser_reads a ON a.proposal_tool_call_id=t.id WHERE b.phase_id=? AND b.feedback_native_entry_id IS NULL AND a.status IN ('approved','rejected')
      UNION ALL SELECT t.native_tool_call_id,a.id,'desktop' FROM invoice_work_tool_calls b JOIN tool_calls t ON t.id=b.tool_call_id
        JOIN invoice_work_desktop_actions a ON a.proposal_tool_call_id=t.id WHERE b.phase_id=? AND b.feedback_native_entry_id IS NULL AND a.status IN ('approved','rejected')`).all(phase.phaseId, phase.phaseId));
    const source = sources.length === 1 ? sources[0] : undefined;
    const task = source && /^durable-task:([1-9]\d*)$/.exec(source.native_tool_call_id);
    if (!source || !task || !Number.isSafeInteger(Number(task[1])) || phase.itemId === null || phase.nativeConversationId === null)
      throw new CoordinationFault(appError('state_conflict', 'runtime', 'The original approval identity is unavailable.'));
    const approvals = createInvoiceWorkApprovalWait({ database: this.options.database, now: this.options.now });
    const result = need(await approvals.activate({ ...identity(state), itemId: phase.itemId, phaseId: phase.phaseId, requestId: phase.requestId,
      nativeConversationId: phase.nativeConversationId, nativeTaskId: Number(task[1]), proposalId: source.proposal_id, kind: source.kind }));
    return result.activated;
  }

  private async cancelledQueueInput(state: State, phase: InvoiceWorkPhase, submission: DurableSubmissionView): Promise<boolean> {
    if (this.options.runtimeScope !== 'cloud' || submission.reason !== 'cloud-queue-cancelled' || !this.options.queueCancelled) return false;
    return need(await this.options.queueCancelled({ ...query(state, phase), nativeSubmissionId: submission.nativeSubmissionId }));
  }

  private async recordWaiting(state: State, phase: InvoiceWorkPhase, cancelled = false): Promise<void> {
    if (phase.itemId === null) return;
    await this.options.database.transaction(scope => {
      const found = need(scope.invoiceWorks.get({ view: 'item', workId: state.row.id, itemId: phase.itemId! }));
      if (found.view !== 'item' || found.item.disposition !== 'unresolved' || found.work.execution.requiresContinue) return;
      if (scope.db.query(`SELECT d.id FROM invoice_work_desktop_actions d JOIN invoice_work_tool_calls t ON t.tool_call_id=d.proposal_tool_call_id
        WHERE d.work_id=? AND d.item_id=? AND d.status='waiting' AND t.phase_id=? LIMIT 1`).get(state.row.id, phase.itemId!, phase.phaseId)) return;
      if (scope.db.query(`SELECT b.id FROM invoice_work_browser_reads b JOIN invoice_work_tool_calls t ON t.tool_call_id=b.proposal_tool_call_id
        WHERE b.work_id=? AND b.item_id=? AND b.status='waiting' AND t.phase_id=? LIMIT 1`).get(state.row.id, phase.itemId!, phase.phaseId)) return;
      const input = need(scope.invoiceWorks.selectPhaseInput({ workId: state.row.id, attemptId: state.task.attempt.attemptId, itemId: phase.itemId! }));
      if (input.basis.inputIds.some(inputId => !phase.basis.inputIds.includes(inputId))) return;
      const candidate = found.item.candidateRef;
      if (candidate === null && found.item.revision !== phase.basis.itemRevision) {
        const saved = need(scope.invoiceWorkContexts.get({ workId: state.row.id, attemptId: state.task.attempt.attemptId, requestId: phase.requestId }));
        if (phase.basis.executionMode !== 'item-lane-approval-v1' || !saved
          || !invoiceWorkPhaseItemProgress(scope.db, saved.context, { revision: found.item.revision, latestInputId: found.item.latestInputId,
            candidateId: null, jobId: found.item.jobId }).current) return;
      }
      const todos = scope.db.query<{ id: number; revision: number; definition_json: string }, [number, number]>(
        'SELECT id,revision,definition_json FROM invoice_work_todos WHERE work_id=? AND item_id=? AND superseded_at IS NULL ORDER BY id')
        .all(state.row.id, phase.itemId!);
      const human: InvoiceWorkTodoDefinition[] = todos.map(todo => JSON.parse(todo.definition_json)).filter(todo => todo.actor === 'user');
      if (cancelled && human.length) return;
      for (const todo of human) {
        if (todo.basis.origin !== 'rule') return;
        if (todo.fieldPath === null && (todo.problem === 'An original invoice candidate awaits human review.'
          || todo.problem === 'The completed model phase saved no invoice candidate.')) continue;
        if (todo.basis.candidateRef === null || found.item.jobId === null) return;
        const original = need(scope.candidates.readByJob({ jobId: found.item.jobId, candidateId: todo.basis.candidateRef.id }));
        const prior = invoiceCandidateTodos({ candidate: original.candidate, documentRefs: todo.basis.documentRefs, inputIds: todo.basis.inputIds });
        // Replace only this rule's original facts; externally supplied human Todos keep their own authority.
        if (!prior.some(definition => isDeepStrictEqual(definition, todo))) return;
      }
      let definitions: InvoiceWorkTodoDefinition[];
      if (cancelled) definitions = [{ actor: 'user', action: 'continue', fieldPath: null,
        problem: 'The queued invoice input was cancelled before execution.', needed: 'Explicitly continue or provide clarification to review the original invoice.',
        satisfiedBy: 'A new explicit continuation or original clarification is accepted.',
        basis: { origin: 'rule', documentRefs: [found.item.documentRef], sourceRefs: [], inputIds: [...phase.basis.inputIds], candidateRef: candidate } }];
      else if (candidate && found.item.jobId !== null) {
        const original = need(scope.candidates.readByJob({ jobId: found.item.jobId, candidateId: candidate.id }));
        definitions = invoiceCandidateTodos({ candidate: original.candidate, documentRefs: phase.basis.documentRefs, inputIds: phase.basis.inputIds });
      } else definitions = [{ actor: 'user', action: 'continue', fieldPath: null,
        problem: 'The completed model phase saved no invoice candidate.', needed: 'Review the original invoice or explicitly continue.',
        satisfiedBy: 'A new explicit continuation or original clarification is accepted.',
        basis: { origin: 'rule', documentRefs: [found.item.documentRef], sourceRefs: [], inputIds: [...phase.basis.inputIds], candidateRef: candidate } }];
      if (isDeepStrictEqual(todos.map(todo => JSON.parse(todo.definition_json)), definitions)) return;
      need(scope.invoiceWorks.replaceTodos({ workId: state.row.id, itemId: phase.itemId!, expectedRevision: found.item.revision,
        at: this.options.now(), todos: definitions }));
    });
  }

  private async finish(state: State, failure: AppError | null, completedPhaseId?: number): Promise<void> {
    if (this.closed || state.task.attempt.runId === null) return;
    const latest = await this.state(state.row.id, state.task.attempt.attemptId);
    if (latest.task.stopRequestedAt !== null || latest.row.status === 'cancelled') {
      need(await this.options.tasks.reconcileStop({ workId: state.row.id, attemptId: state.task.attempt.attemptId })); return;
    }
    const run = need(await this.options.database.read(scope => scope.runs.get(latest.task.attempt.runId!)));
    const config = DurableRunConfigSnapshotSchema.parse(run.config);
    let stopResult: DurableAttemptStopResult | undefined;
    if (failure && active(run.status) && latest.phases.length > 0) {
      const stopped = need(await this.options.runtime.stopAttempt({ ...identity(latest), stopGraceMs: config.limits.stopGraceMs }));
      if (!stopped.stopped || this.closed) return;
      stopResult = stopped;
    }
    for (const phase of latest.phases) {
      if (stopResult?.reason === 'not-started') {
        if (need(await this.options.runtime.getSubmission(query(latest, phase))) !== null)
          throw new CoordinationFault(appError('source_invalid', 'runtime', 'The native not-started proof conflicts with its original submission.'));
        need(await this.options.database.transaction(scope => scope.invoiceWorks.closeUnsubmittedPhase({ workId: state.row.id,
          attemptId: state.task.attempt.attemptId, requestId: phase.requestId, stopResult: stopResult!, at: this.options.now() })));
        continue;
      }
      need(await this.options.phaseObserver.reconcile(query(latest, phase)));
      if (active(run.status)) {
        const observed = need(await this.options.runtime.observeSubmission(query(latest, phase)));
        if (!observed || observed.execution !== 'closed') return;
      }
    }
    if (this.closed) return;
    need(await this.options.tasks.reconcileChildren(identity(latest)));
    const lastClosed = latest.phases.filter(phase => phase.closedAt !== null)
      .sort((left, right) => Date.parse(left.closedAt!) - Date.parse(right.closedAt!) || left.phaseId - right.phaseId).at(-1);
    const last = (!failure ? latest.phases.find(phase => phase.phaseId === completedPhaseId) ?? lastClosed : undefined) ?? latest.phases.at(-1);
    const result = last ? need(await this.options.runtime.getSubmission(query(latest, last))) : null;
    const reviewer = last?.basis.participant === 'reviewer';
    if (reviewer && !failure) {
      const observed = need(await this.options.runtime.observeSubmission(query(latest, last)));
      if (!observed || observed.participant !== 'reviewer' || observed.execution !== 'closed'
        || observed.status !== 'done' || !observed.nativeAnswerEntryId || !result || result.participant !== 'reviewer'
        || observed.nativeConversationId !== result.nativeConversationId || observed.nativeSubmissionId !== result.nativeSubmissionId
        || !result.answer?.trim() || Buffer.byteLength(result.answer, 'utf8') > 8192)
        failure = appError('peer_review_unverified', 'runtime', 'The independent review has no verified answer.');
      else if (this.options.runtimeScope === 'cloud') {
        const receipt = await this.options.database.read(scope => scope.db.query(`SELECT r.receipt_id
          FROM cloud_native_result_receipts r JOIN sessions s ON s.durable_runtime_id=r.durable_runtime_id
          WHERE s.id=? AND r.work_id=? AND r.attempt_id=? AND r.native_conversation_id=? AND r.native_submission_id=?
            AND json_extract(r.event_json,'$.participant')='reviewer'
            AND json_extract(r.event_json,'$.nativeAnswerEntryId')=?
            AND json_extract(r.event_json,'$.answer')=?`).get(latest.row.session_id, latest.row.id, last.attemptId,
          observed.nativeConversationId, observed.nativeSubmissionId, observed.nativeAnswerEntryId!, result.answer));
        if (!receipt) return;
      }
    }
    const oversized = this.options.runtimeScope === 'cloud' && result?.answer !== null && result?.answer !== undefined
      && new TextEncoder().encode(result.answer).byteLength > RUNTIME_CONFIG.llmPayload.maxOutputTextBytes;
    if (oversized && !failure) failure = appError('cloud_result_too_large', 'runtime', 'The original answer exceeds the delivery limit and remains in native history.');
    const cancelled = !reviewer && !failure && last && result?.status === 'unanswered'
      ? await this.cancelledQueueInput(latest, last, result) : false;
    const outputText = oversized || (reviewer && failure) ? null : result?.answer ?? (cancelled ? 'The queued invoice input was cancelled before execution.' : null);
    await this.options.database.transaction(scope => {
      const current = need(scope.invoiceWorkAttempts.get({ workId: state.row.id, attemptId: state.task.attempt.attemptId })).task;
      if (current.stopRequestedAt !== null || current.stoppedAt !== null) return;
      const original = need(scope.runs.get(run.runId)), at = this.options.now();
      if (active(original.status)) {
        // A supplement committing before this transaction keeps its original root and is selected next.
        if (!reviewer && !failure && need(this.options.governor.nextItemInStore(scope, state.row.id)).itemId !== null) { this.pending = true; return; }
        const finished = need(scope.runs.finish(run.runId, { status: failure ? 'failed' : 'completed',
          output: outputText === null ? null : { version: 3, text: outputText, partial: failure !== null,
            stopReason: failure?.code ?? (cancelled ? 'cloud-queue-cancelled' : 'phase-boundary'), responseId: null, responseModel: null,
            durable: { workId: state.row.id, attemptId: current.attempt.attemptId } }, error: failure,
          usage: original.usage, tokens: original.tokens, cleanup: { version: 1, errors: z.array(AppErrorSchema).parse(original.cleanup.errors), stopped: true,
            stopReason: failure?.code ?? 'native-scope-closed', lateObservationRequired: false }, endedAt: at, stoppedAt: at,
          durationMs: original.startedAt === null ? null : Math.max(0, Date.parse(at) - Date.parse(original.startedAt)) }));
        if (!finished) throw new CoordinationFault(appError('operation_result_unknown', 'storage', 'The original root outcome could not be confirmed.', true));
      }
      const closed = need(scope.invoiceWorkAttempts.finish({ workId: state.row.id, attemptId: current.attempt.attemptId,
        runId: run.runId, at, effectsReconciled: true }));
      if (closed.closed) {
        need(scope.invoiceWorks.reconcile({ workId: state.row.id, at }));
        this.clearDeadline(current.attempt.attemptId); this.timedOut.delete(current.attempt.attemptId);
      }
    });
  }
}
