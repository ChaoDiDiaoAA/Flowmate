import type { SQL } from 'bun';
import { isDeepStrictEqual } from 'node:util';
import { controlCommand, type ControlReceipt, type LocalController, type Selection,
  type StopReceipt, type StorageStatus, type WorkCheck } from '../../packages/contracts/src/pa-control.ts';
import { controlStorage } from './postgres.ts';

type Dependencies = {
  sql: SQL;
  caller: LocalController;
  worker(): string | undefined;
  status(): Promise<StorageStatus>;
  inspect(workId: number): Promise<WorkCheck>;
  drain(): Promise<{ stopped: boolean; pendingEffects: number }>;
  drainTimeoutMs?: number;
  now?(): number;
};
type Permit = { epoch: number; worker: string; expires: number; selected: Map<number, Selection> };
function failure(code: string, requestId?: string) {
  return { code, message: 'Check the original controller and its current state.', retryable: code === 'effect_unknown'
    || code === 'stale_control_revision', ...(requestId ? { requestId } : {}) };
}
function eligible(item: Selection, check: WorkCheck) {
  return item.workId === check.workId && item.revision === check.revision && item.attemptId === check.attemptId
    && check.pendingEffects === 0 && check.state === 'resumable';
}

export async function createPaControl(deps: Dependencies) {
  const caller = Object.freeze(deps.caller), now = deps.now ?? Date.now;
  const timeout = deps.drainTimeoutMs ?? 120_000;
  if (!Number.isSafeInteger(timeout) || timeout <= 0 || timeout > 120_000) throw Error('drain_timeout_invalid');
  const db = await controlStorage(deps.sql, caller);
  const boot = await db.transaction(async (tx, state) => {
    state.epoch++;
    state.controlRevision++;
    await db.save(tx, state);
    return state;
  });
  let epoch = boot.epoch, permit: Permit | undefined, generation = 0, lastTime = now();
  let execution: 'OFF' | 'ON' | 'BLOCKED' | 'DRAINING' = 'OFF';
  // Even a read-only probe holds the single lease on this installation's native volume.
  let volume = Promise.resolve();
  function probe<T>(read: () => Promise<T>) {
    const next = volume.then(read);
    volume = next.then(() => undefined, () => undefined);
    return next;
  }
  async function inspect(workIds: number[]) {
    const items: WorkCheck[] = [];
    for (const id of workIds) {
      const item = await probe(() => deps.inspect(id));
      if (item.workId !== id) throw Error('work_mismatch');
      items.push(item);
    }
    return items;
  }
  function revoke() {
    generation++;
    permit = undefined;
    if (execution === 'ON') execution = 'BLOCKED';
  }
  function active() {
    const time = now();
    if (permit && (permit.worker !== deps.worker() || time >= permit.expires || time < lastTime || !Number.isFinite(time))) revoke();
    lastTime = time;
    return permit;
  }
  async function handle(cmd: import('../../packages/contracts/src/pa-control.ts').ControlCommand): Promise<ControlReceipt> {
    if (cmd.instanceId !== caller.instanceId || cmd.workspaceId !== caller.workspaceId) return failure('owner_mismatch');
    if (cmd.type === 'pa.describe') {
      if (cmd.protocol !== 'pa/1') return failure('protocol_mismatch');
      return { instanceId: caller.instanceId, workspaceId: caller.workspaceId, protocol: 'pa/1', storageFormat: 2, capabilities: ['read'] };
    }
    if (cmd.type === 'pa.reconcile') return { items: await inspect(cmd.workIds) };
    const started = generation;
    // A stored decision survives a native volume outage. Release the row before probing the worker.
    if (cmd.type === 'pa.enable' || cmd.type === 'pa.continueSelected') {
      const decision = await db.transaction(async (tx, state) => {
        if (state.epoch !== epoch) { revoke(); return failure('owner_mismatch'); }
        const [previous] = await db.read(tx, cmd.requestId);
        if (previous) return isDeepStrictEqual(previous.command, cmd) ? previous.receipt : failure('request_conflict', cmd.requestId);
        if (cmd.expectedControlRevision !== state.controlRevision) return failure('stale_control_revision', cmd.requestId);
      });
      if (decision) return decision;
    }
    const storage = cmd.type === 'pa.status' || cmd.type === 'pa.enable' ? await probe(() => deps.status()) : undefined;
    const checks = cmd.type === 'pa.continueSelected' ? await inspect(cmd.items.map(i => i.workId)) : [];
    active();
    const worker = deps.worker();
    let apply: (() => void) | undefined;
    let drain = false;
    const result = await db.transaction<ControlReceipt>(async (tx, state) => {
      if (state.epoch !== epoch) { revoke(); return failure('owner_mismatch'); }
      if (cmd.type === 'pa.status') {
        const id = cmd.stopRequestId ?? state.lastStop;
        const stop = id ? (await db.read(tx, id))[0] : undefined;
        const lastStop = stop?.command.type === 'pa.stop' && 'stopped' in stop.receipt ? stop.receipt : undefined;
        return { ...storage!, controlRevision: state.controlRevision, epoch, execution,
          previousShutdown: boot.unclean ? 'unclean' : 'clean', ...(lastStop ? { lastStop } : {}) };
      }
      if (cmd.type === 'pa.stop') {
        const [previous] = await db.read(tx, cmd.requestId);
        if (previous) return isDeepStrictEqual(previous.command, cmd) ? previous.receipt : failure('request_conflict', cmd.requestId);
      }
      if (cmd.expectedControlRevision !== state.controlRevision) return failure('stale_control_revision', cmd.requestId);
      const controlRevision = ++state.controlRevision;
      let receipt: ControlReceipt;
      if (cmd.type === 'pa.enable') {
        const expires = Date.parse(cmd.validUntil);
        if (!worker || !storage || Object.values(storage.stores).some(s => s !== 'ready') || storage.pendingEffects
          || execution === 'DRAINING' || execution === 'BLOCKED' || !Number.isFinite(expires) || expires <= now())
          return failure('profile_disabled', cmd.requestId);
        state.unclean = true;
        state.epoch++;
        receipt = { controlRevision, epoch: state.epoch, validUntil: cmd.validUntil, capabilities: ['select'] };
        apply = () => {
          epoch = state.epoch;
          if (started !== generation || deps.worker() !== worker || now() >= expires) { revoke(); return; }
          permit = { worker, epoch, expires, selected: new Map() };
          execution = 'ON';
        };
      } else if (cmd.type === 'pa.continueSelected') {
        const current = active();
        if (!current || current.epoch !== cmd.epoch) return failure('execution_off', cmd.requestId);
        const items = cmd.items.map((item, index) => {
          const check = checks[index]!;
          const state = eligible(item, check) ? 'selected' : check.state === 'resumable' ? 'blocked' : check.state;
          return { workId: item.workId, state } as const;
        });
        receipt = { controlRevision, items };
        apply = () => {
          if (active() !== current) return;
          for (const [i, item] of cmd.items.entries()) {
            if (items[i]!.state === 'selected') current.selected.set(item.workId, item);
            else current.selected.delete(item.workId);
          }
        };
      } else {
        if (cmd.epoch !== epoch) return failure('execution_off', cmd.requestId);
        revoke();
        execution = 'DRAINING';
        state.lastStop = cmd.requestId;
        drain = true;
        receipt = { controlRevision, execution: 'DRAINING', pendingEffects: 0, stopped: false };
      }
      await db.save(tx, state, cmd, receipt);
      return receipt;
    });
    apply?.();
    if (!drain || cmd.type !== 'pa.stop' || !('stopped' in result)) return result;
    let outcome, timer: ReturnType<typeof setTimeout> | undefined;
    try {
      outcome = await Promise.race([deps.drain(), new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(Error('drain_timeout')), timeout);
      })]);
    }
    catch { outcome = { stopped: false, pendingEffects: 1 }; }
    finally { clearTimeout(timer); }
    const stopped = outcome.stopped && outcome.pendingEffects === 0;
    const final: StopReceipt = { controlRevision: result.controlRevision, execution: stopped ? 'OFF' : 'BLOCKED',
      stopped, pendingEffects: outcome.pendingEffects };
    await db.finishStop(cmd.requestId, final);
    execution = final.execution;
    return final;
  }

  let tail = Promise.resolve();
  function control(raw: unknown, origin: LocalController) {
    if (origin !== caller) return Promise.resolve(failure('owner_mismatch'));
    const input = controlCommand.safeParse(raw);
    if (!input.success) return Promise.resolve(failure('input_invalid'));
    const read = !('requestId' in input.data);
    const start = generation;
    const next = (read ? Promise.resolve() : tail).then(() => {
      if (!read && start !== generation && input.data.type !== 'pa.stop') return failure('execution_off');
      return handle(input.data);
    }).catch(() => { revoke(); return failure('effect_unknown'); });
    if (!read) tail = next.then(() => undefined);
    return next;
  }
  async function dispatch(expected: number, worker: string, item: Selection, send: () => void) {
    const current = active();
    if (!current || current.epoch !== expected || current.worker !== worker || !isDeepStrictEqual(current.selected.get(item.workId), item))
      return false;
    const check = await probe(() => deps.inspect(item.workId));
    if (!eligible(item, check) || !await db.transaction(async (_, state) => state.epoch === expected && state.unclean)) return false;
    if (active() !== current || !isDeepStrictEqual(current.selected.get(item.workId), item)) return false;
    send();
    return true;
  }
  return { control, dispatch, revoke };
}
