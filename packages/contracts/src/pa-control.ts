import { z } from 'zod';

const key = z.string().min(1).max(128).refine(v => v === v.trim());
const revision = z.number().int().nonnegative().safe();
const id = revision.positive();
const owner = z.object({ instanceId: key, workspaceId: key }).strict();
const write = owner.extend({ requestId: key, expectedControlRevision: revision });
const item = z.object({ workId: id, revision, attemptId: id }).strict();
export const controlCommand = z.discriminatedUnion('type', [
  owner.extend({ type: z.literal('pa.describe'), protocol: key }),
  owner.extend({ type: z.literal('pa.status'), stopRequestId: key.optional() }),
  owner.extend({ type: z.literal('pa.reconcile'), workIds: z.array(id).min(1).refine(ids => new Set(ids).size === ids.length) }),
  write.extend({ type: z.literal('pa.enable'), validUntil: z.string().datetime({ offset: true }) }),
  write.extend({ type: z.literal('pa.continueSelected'), epoch: revision,
    items: z.array(item).min(1).refine(items => new Set(items.map(i => i.workId)).size === items.length) }),
  write.extend({ type: z.literal('pa.stop'), epoch: revision }),
]);
export type ControlCommand = z.infer<typeof controlCommand>;
export type LocalController = z.infer<typeof owner> & { readonly userId: string };
export type Selection = z.infer<typeof item>;
export type WorkCheck = Selection & { state: 'resumable' | 'requiresContinue' | 'blocked' | 'expired'; pendingEffects: number };
export type StorageStatus = { pendingEffects: number; stores: Record<'business' | 'native' | 'materials', 'ready' | 'unknown' | 'blocked'> };
export type StopReceipt = { controlRevision: number; execution: 'OFF' | 'DRAINING' | 'BLOCKED'; stopped: boolean; pendingEffects: number };
export type ControlReceipt =
  | { code: string; message: string; requestId?: string; retryable: boolean }
  | (z.infer<typeof owner> & { protocol: 'pa/1'; storageFormat: 2; capabilities: string[] })
  | (StorageStatus & { execution: 'OFF' | 'ON' | 'DRAINING' | 'BLOCKED' | 'unknown'; controlRevision: number; epoch: number;
      previousShutdown: 'clean' | 'unclean'; lastStop?: StopReceipt })
  | { epoch: number; controlRevision: number; validUntil: string; capabilities: string[] }
  | { items: WorkCheck[] }
  | { controlRevision: number; items: { workId: number; state: 'selected' | 'requiresContinue' | 'blocked' | 'expired' }[] }
  | StopReceipt;
