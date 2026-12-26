import { z } from 'zod';
import {
  InvoiceFormDraftSchema, InvoiceFormLineOriginsSchema, OperationKey, invoiceFieldDisplayValue, invoiceLineFields, invoiceHeaderFields,
  type Principal
} from '@flowmate/contracts';
import type { InvoiceEditService } from '../../../../packages/core/src/invoice-edit/service.ts';
import type { SqlDatabaseStore } from '../../../../packages/core/src/storage/database.ts';
import { failure } from '../dispatch.ts';

const bodies = {
  revisions: z.object({ draft: InvoiceFormDraftSchema, lineOrigins: InvoiceFormLineOriginsSchema.optional() }).strict()
    .refine(row => !row.lineOrigins || row.lineOrigins.length === row.draft.lines.length),
  accept: z.object({ dirty: z.literal(false) }).strict(),
  reject: z.object({ reason: z.string().trim().min(1).max(256) }).strict(),
};
type Action = keyof typeof bodies | 'read';
type Grant = (actor: Principal, jobId: number, candidateId: number, action: Action, store: SqlDatabaseStore) => string | null;

/** The grant resolves the original ledger currency and verifies this action on this exact invoice. */
export function createDecisionRoute(service: InvoiceEditService, grant: Grant) {
  return async (request: Request, actor: Principal) => {
    const url = new URL(request.url);
    const match = /^\/api\/v1\/jobs\/([1-9]\d*)\/candidates\/([1-9]\d*)(?:\/(revisions|accept|reject))?$/.exec(url.pathname);
    const missing = () => failure(404, 'not_found');
    const invalid = () => failure(422, 'input_invalid');
    if (!match || url.search || request.method !== (match[3] ? 'POST' : 'GET')) return missing();
    const jobId = Number(match[1]), candidateId = Number(match[2]), action = (match[3] ?? 'read') as Action;
    if (!Number.isSafeInteger(jobId) || !Number.isSafeInteger(candidateId)) return invalid();
    let command = null, decisionRef: string | undefined;
    if (action !== 'read') {
      const revision = /^"(0|[1-9]\d*)"$/.exec(request.headers.get('If-Match') ?? '');
      const key = OperationKey.safeParse(request.headers.get('Idempotency-Key'));
      if (!revision || !Number.isSafeInteger(Number(revision[1])) || !key.success || request.headers.get('content-type')?.split(';')[0] !== 'application/json') return invalid();
      const parsed = bodies[action].safeParse(await request.json().catch(() => null));
      if (!parsed.success) return invalid();
      const operationRef = JSON.stringify([actor.orgId, actor.userId, key.data]);
      if (operationRef.length > 256) return invalid();
      const base = { operationRef, jobId, expectedCandidateId: candidateId, expectedRevision: Number(revision[1]) };
      command = action === 'revisions' ? { kind: 'save', request: { ...base, basedOnCandidateId: candidateId, ...parsed.data } } :
        { kind: action, request: { ...base, candidateId, ...parsed.data } };
      if (action === 'accept') decisionRef = key.data;
    }
    let currency = '';
    const result = await service.decideCandidate(jobId, candidateId, command, store => {
      currency = grant(actor, jobId, candidateId, action, store) ?? '';
      return /^[A-Z]{3}$/.test(currency);
    });
    if (!result.ok) {
      const issue = result.error;
      if (issue.code === 'state_conflict') return issue.retryable ? failure(412, 'stale_revision') : failure(409, 'intent_conflict');
      if (issue.code === 'job_completed') return failure(412, 'stale_revision');
      if (issue.code === 'input_invalid') return invalid();
      if (issue.category === 'storage') return failure(503, 'effect_unknown');
      return missing();
    }
    const { workspace, candidate, changed } = result.data;
    const revision = workspace.revision;
    const total = candidate.fields.totalAmount.normalized;
    if (!total || !/^[-]?\d+(?:\.\d+)?$/.test(total)) return failure(409, 'amount_unconfirmed');
    const summary = { jobId, candidateId: candidate.candidateId, sequence: candidate.sequence, state: candidate.status === 'generated' ? 'pending' : candidate.status, total, currency };
    const headers = new Headers({ 'Cache-Control': 'no-store', ETag: '"' + revision + '"' });
    if (action === 'read') {
      const fields = Object.fromEntries(invoiceHeaderFields.map(key => [key, invoiceFieldDisplayValue(key, candidate.fields[key])]));
      const lines = candidate.lines.map(line => Object.fromEntries(invoiceLineFields.map(key => [key, invoiceFieldDisplayValue(key, line[key])])));
      const draft = InvoiceFormDraftSchema.parse({ fields, lines, notes: candidate.notes });
      headers.set('X-Flowmate-Read-Only', String(workspace.jobId !== jobId || workspace.candidateRef?.id !== candidateId || candidate.status !== 'generated'));
      return Response.json({ candidate: summary, draft, revision }, { headers });
    }
    return Response.json({ candidate: summary, revision, ...(decisionRef ? { decisionRef } : {}) }, { status: changed ? 201 : 200, headers });
  };
}
