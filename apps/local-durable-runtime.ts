import { appError, fail, type DurableRuntimePort, type Result } from '@flowmate/contracts';
import { Database } from 'bun:sqlite';
import { openDatabase, type DbHandle } from '../packages/core/src/storage/database.ts';
import { resolveProductPaths, validateProductPaths } from '@flowmate/shared';
import type { SessionRow } from '../packages/core/src/storage/repositories.ts';

type LocalBinding = { root: string; owner: 'host' | 'service'; workspaceId: string };
type LocalResume = { writable: false; repaired: 0 } | { writable: true; repaired: number; database: DbHandle };

// Count only the interrupted operations that bootstrapDatabase can reconcile locally.
const pendingRecovery = `SELECT
  (SELECT count(*) FROM invoice_work_desktop_actions WHERE status='claimed') +
  (SELECT count(*) FROM invoice_work_browser_reads WHERE status='claimed') +
  (SELECT count(*) FROM memory_recalls WHERE status='pending') +
  (SELECT count(*) FROM memory_bindings WHERE remote_state='creating') +
  (SELECT count(*) FROM memory_sync WHERE state='sending') +
  (SELECT count(*) FROM memory_remember_requests WHERE state='sending') +
  (SELECT count(*) FROM memory_forget_requests WHERE state='sending') AS pending`;

/** Resume an existing installation selected by its owner. First-run creation stays separate. */
export async function openLocal(registered: LocalBinding, requested: LocalBinding): Promise<LocalResume> {
  const blocked = { writable: false, repaired: 0 } as const;
  if (!registered.workspaceId.trim() || requested.workspaceId !== registered.workspaceId ||
      requested.owner !== registered.owner || requested.root !== registered.root) return blocked;
  const paths = resolveProductPaths(registered.root);
  if (!paths.ok || !validateProductPaths(paths.data).ok) return blocked;
  let before: number;
  try {
    const original = new Database(paths.data.databaseFile, { readonly: true });
    try { before = original.query<{ pending: number }, []>(pendingRecovery).get()!.pending; }
    finally { original.close(); }
  } catch { return blocked; }
  const opened = openDatabase(paths.data);
  if (!opened.ok) return blocked;
  const database = opened.data;
  try {
    const after = await database.read(({ db }) => db.query<{ pending: number }, []>(pendingRecovery).get()!.pending);
    if (!database.recoveryError && after === 0) return { writable: true, repaired: before, database };
  } catch { /* Do not hand out an unverified owner. */ }
  await database.close();
  return blocked;
}

/** A local native store must never receive a cloud-owned Session. */
export function createLocalDurableRuntime(native: DurableRuntimePort, database: Pick<DbHandle, 'read'>): DurableRuntimePort {
  let closing: ReturnType<DurableRuntimePort['close']> | undefined;
  const closed = () => fail(appError('durable_runtime_closed', 'runtime', 'The local runtime is closed.'));
  async function local<T>(input: { sessionId: number }, action: () => Promise<Result<T>>): Promise<Result<T>> {
    if (closing) return closed();
    let session: Result<SessionRow>;
    try { session = await database.read(scope => scope.sessions.get(input.sessionId)); }
    catch { return fail(appError('storage_read_failed', 'storage', 'The original runtime owner could not be read.', true)); }
    if (closing) return closed();
    if (!session.ok) return session;
    if (session.data.runtimeKind !== 'durable' || session.data.durableRuntimeId !== 'local')
      return fail(appError('cloud_runtime_unavailable', 'runtime', 'The original cloud runtime is not connected.', true));
    return action();
  }
  return {
    openConversation: input => local(input, () => native.openConversation(input)),
    prepareModel: input => local(input, () => native.prepareModel(input)),
    restoreModel: input => local(input, () => native.restoreModel(input)),
    submit: input => local(input, () => native.submit(input)),
    getSubmission: input => local(input, () => native.getSubmission(input)),
    observeSubmission: input => local(input, () => native.observeSubmission(input)),
    observeSubagent: input => local(input, () => native.observeSubagent(input)),
    waitForSubmission: input => local(input, () => native.waitForSubmission(input)),
    stopAttempt: input => local(input, () => native.stopAttempt(input)),
    resumeAttempt: input => local(input, () => native.resumeAttempt(input)),
    queryHistory: input => local(input, () => native.queryHistory(input)),
    queryHistoryPage: input => local(input, () => native.queryHistoryPage(input)),
    queryHistoryEntry: input => local(input, () => native.queryHistoryEntry(input)),
    compact: input => local(input, () => native.compact(input)),
    queryCompaction: input => local(input, () => native.queryCompaction(input)),
    cancelCompaction: input => local(input, () => native.cancelCompaction(input)),
    close: () => closing ??= native.close(),
  };
}
