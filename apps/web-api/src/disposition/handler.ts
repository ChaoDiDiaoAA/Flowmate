import { z } from 'zod';
import { AcceptInvoiceCandidateRequestSchema, OperationKey, type Principal, type InvoiceWorkDispositionDecision } from '@flowmate/contracts';
import type { DbHandle, SqlDatabaseStore } from '../../../../packages/core/src/storage/database.ts';
import { pendingInvoiceWrites } from '../../../../packages/core/src/personal-agent/repository.ts';
import { failure } from '../dispatch.ts';

const body = z.object({ decision:z.discriminatedUnion('kind',[
  z.object({ kind:z.literal('accepted'), decisionRef:OperationKey }).strict(),
  z.object({ kind:z.literal('rejected'),reason:z.string().trim().min(1).max(2048) }).strict(),
  z.object({ kind:z.literal('excluded'),reason:z.string().trim().min(1).max(2048) }).strict(),
]) }).strict();
const invalid = () => failure(422,'input_invalid');
const missing = () => failure(404,'not_found');
const reply = (value: unknown) => Response.json(value,{headers:{'Cache-Control':'no-store'}});

function acceptedDecision(store: SqlDatabaseStore, actor: Principal, ref: string): InvoiceWorkDispositionDecision | null {
  const operationRef = JSON.stringify([actor.orgId,actor.userId,ref]);
  const row = store.db.query<{id:number;job_id:number;sequence:number;request:string},[string]>(`
    SELECT c.id,c.job_id,c.sequence,json_extract(e.safe_summary,'$.requestFacts') AS request
    FROM business_events e JOIN invoice_candidates c ON c.id=e.candidate_id AND c.job_id=e.job_id
    WHERE e.type='candidate_accepted' AND e.result='succeeded' AND e.operation_ref=? AND c.status='accepted'`).get(operationRef);
  if (!row) return null;
  const parsed = AcceptInvoiceCandidateRequestSchema.safeParse(JSON.parse(row.request));
  if (!parsed.success || parsed.data.operationRef !== operationRef || parsed.data.jobId !== row.job_id ||
      parsed.data.candidateId !== row.id || parsed.data.expectedCandidateId !== row.id) return null;
  return { kind:'accepted',candidateRef:{id:row.id,sequence:row.sequence},acceptRequest:parsed.data };
}

export function createDispositionRoute(database: Pick<DbHandle,'read'|'transaction'>, now: () => string,
  granted: (actor: Principal, workId: number, itemId: number | null, store: SqlDatabaseStore) => boolean) {
  async function lookup(actor: Principal,workId: number,itemId: number,key: string) {
    if (!actor.roles.includes('reviewer') || !OperationKey.safeParse(key).success) return null;
    const requestId = JSON.stringify([actor.orgId,actor.userId,key]);
    return database.read(store => {
      if (!granted(actor,workId,itemId,store)) return null;
      const prior = store.invoiceWorks.queryOperation({ operation:'disposeItem',workId,requestId });
      if (!prior.ok || prior.data?.operation !== 'disposeItem' || prior.data.itemId !== itemId) return null;
      return { ...prior.data,requestId:key };
    });
  }
  async function route(request: Request, actor: Principal): Promise<Response> {
    const url = new URL(request.url);
    const path = /^\/api\/v1\/works\/([1-9]\d*)\/(?:closure|items\/([1-9]\d*)\/disposition)$/.exec(url.pathname);
    if (!path) return missing();
    if(path[2]&&request.method==='GET'){
      const workId=Number(path[1]),itemId=Number(path[2]);
      const key=url.searchParams.get('requestId');
      if(!key||url.searchParams.size!==1||!Number.isSafeInteger(workId)||!Number.isSafeInteger(itemId))return invalid();
      try {
        const receipt=await lookup(actor,workId,itemId,key);
        return receipt?reply(receipt):missing();
      } catch { return failure(503,'unavailable'); }
    }
    if (url.search || request.method !== (path[2] ? 'POST' : 'GET')) return missing();
    const workId = Number(path[1]);
    if (!Number.isSafeInteger(workId)) return invalid();
    try {
      if (!path[2]) {
        if (!actor.roles.includes('finance')) return missing();
        return await database.read(store => {
          if (!granted(actor,workId,null,store)) return missing();
          const value = store.invoiceWorks.get({view:'work',workId,limit:1});
          if (!value.ok) return value.error.code === 'invoice_work_not_found' ? missing() : failure(503,'unavailable');
          const {work} = value.data;
          const unresolved = work.counts.unresolved, pendingWrites = pendingInvoiceWrites(store.db,workId);
          const closed = work.status === 'completed' && unresolved === 0 && pendingWrites === 0 && !work.execution.stopUnconfirmed;
          return reply({unresolved,pendingWrites,closed});
        });
      }
      if (!actor.roles.includes('reviewer')) return missing();
      const itemId = Number(path[2]), key = OperationKey.safeParse(request.headers.get('Idempotency-Key'));
      const match = /^"(0|[1-9]\d*)"$/.exec(request.headers.get('If-Match') ?? '');
      if (!key.success || !match || !Number.isSafeInteger(itemId) || !Number.isSafeInteger(Number(match[1]))
        || request.headers.get('content-type')?.split(';')[0] !== 'application/json') return invalid();
      const parsed = body.safeParse(await request.json().catch(()=>null));
      if (!parsed.success) return invalid();
      const requestId = JSON.stringify([actor.orgId,actor.userId,key.data]);
      if (requestId.length > 128) return invalid();
      const expectedRevision = Number(match[1]);
      return await database.transaction(store => {
        if (!granted(actor,workId,itemId,store)) return missing();
        const input = parsed.data.decision;
        const decision = input.kind === 'accepted' ? acceptedDecision(store,actor,input.decisionRef) : input;
        if (!decision) return missing();
        const previous = store.invoiceWorks.queryOperation({operation:'disposeItem',workId,requestId});
        if (!previous.ok) return failure(503,'effect_unknown');
        if (!previous.data) {
          const original = store.invoiceWorks.get({view:'item',workId,itemId,limit:1});
          if (!original.ok) return missing();
          if (original.data.work.revision !== expectedRevision) return failure(412,'stale_revision');
        }
        const result = store.invoiceWorks.disposeItem({workId,itemId,requestId,expectedRevision,decision},{at:now()});
        if (!result.ok) return result.error.category === 'storage' ? failure(503,'effect_unknown') : failure(409,'intent_conflict');
        return reply({workId,itemId,revision:result.data.revision,disposition:result.data.disposition});
      });
    } catch { return failure(503,'effect_unknown'); }
  }
  return Object.assign(route,{lookup});
}
