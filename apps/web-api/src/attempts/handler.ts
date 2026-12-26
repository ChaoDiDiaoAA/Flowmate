import { z } from 'zod';
import { OperationKey, type Principal, type AppError } from '@flowmate/contracts';
import type { PersonalTasksService } from '../../../../packages/core/src/personal-agent/tasks.ts';
import type { InvoiceWorkService } from '../../../../packages/core/src/personal-agent/invoice-work.ts';
import { failure } from '../dispatch.ts';
import { hostedAttempt, type HostedAttempts } from './hosted.ts';

type Owner = {
  tasks: Pick<PersonalTasksService,'stop'|'get'>;
  works: Pick<InvoiceWorkService,'get'|'queryOperation'|'continueWork'|'cancelWork'>;
};
const resume = z.object({ expectedAttemptId:z.number().int().positive().safe().nullable() }).strict();
const reply = (data: unknown,status = 200) => Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
const missing = () => failure(404,'not_found');
const invalid = () => failure(422,'input_invalid');
function rejected(error: AppError) {
  if (error.code === 'request_conflict') return failure(409,'intent_conflict');
  if (error.code === 'state_conflict') return failure(412,'stale_revision');
  if (error.category === 'storage') return failure(503,'effect_unknown');
  return missing();
}

/** Resolve services bound to the actor and original workspace. Only the owner may authorize execution. */
export function createAttemptRoute(resolve: (actor: Principal, workId: number) => Promise<Owner | HostedAttempts | null>) {
  return async (request: Request, actor: Principal) => {
    const url = new URL(request.url);
    const path = /^\/api\/v1\/works\/([1-9]\d*)\/(?:attempts\/([1-9]\d*)(\/stop)?|(continue|cancel))$/.exec(url.pathname);
    if (!path || url.search || !actor.roles.includes('finance')) return missing();
    const workId = Number(path[1]), attemptId = Number(path[2]);
    if (!Number.isSafeInteger(workId) || path[2] && !Number.isSafeInteger(attemptId)) return invalid();
    const read = !!path[2] && !path[3];
    if (request.method !== (read ? 'GET' : 'POST')) return missing();
    try {
      const owner = await resolve(actor,workId);
      if (!owner) return missing();
      if (read) {
        if ('scope' in owner) return await hostedAttempt(owner,actor,workId,{kind:'read',attemptId,key:'',revision:0});
        const current = await owner.tasks.get({ workId,attemptId,limit:1 });
        if (!current.ok) return rejected(current.error);
        const { task } = current.data;
        if (task.workId !== workId || task.attempt.attemptId !== attemptId) return missing();
        return reply({attemptId,stopConfirmed:task.stoppedAt !== null,stoppedAt:task.stoppedAt});
      }
      const key = OperationKey.safeParse(request.headers.get('Idempotency-Key'));
      const match = /^"(0|[1-9]\d*)"$/.exec(request.headers.get('If-Match') ?? '');
      if (!match || !Number.isSafeInteger(Number(match[1])) || !key.success || key.data.length>128) return invalid();
      const kind = path[3] ? 'stop' : z.enum(['cancel','continue']).parse(path[4]);
      let expectedAttemptId:number|null = null;
      if (kind==='continue') {
        if (request.headers.get('content-type')?.split(';')[0] !== 'application/json') return invalid();
        const body = resume.safeParse(await request.json().catch(()=>null));
        if (!body.success) return invalid();
        expectedAttemptId=body.data.expectedAttemptId;
      } else if (request.body && (await request.text()).length) return invalid();
      if ('scope' in owner) return await hostedAttempt(owner,actor,workId,{
        kind,attemptId:kind==='stop'?attemptId:expectedAttemptId,key:key.data,revision:Number(match[1])});
      const {tasks,works} = owner;
      const requestId = JSON.stringify([actor.orgId,actor.userId,key.data]);
      if (requestId.length > 128) return invalid();
      const command = {workId,requestId,expectedRevision:Number(match[1])};
      // The repository reports both a stale revision and a reused key as state_conflict.
      async function commandFailure(error: AppError, operation: 'continueWork' | 'cancelWork') {
        if (error.code === 'state_conflict') {
          const saved = await works.queryOperation({workId,requestId,operation});
          if (!saved.ok) return rejected(saved.error);
          if (saved.data) return failure(409,'intent_conflict');
        }
        return rejected(error);
      }
      if (kind==='stop') {
        const result = await tasks.stop({ ...command,attemptId });
        if (!result.ok) return rejected(result.error);
        const { stopConfirmed,stoppedAt } = result.data;
        return reply({attemptId,stopConfirmed,stoppedAt},202);
      }
      if (kind==='cancel') {
        const result = await works.cancelWork(command);
        if (!result.ok) return await commandFailure(result.error,'cancelWork');
        return reply({workId,revision:result.data.revision,cancelled:true});
      }
      const prior = await works.queryOperation({workId,requestId,operation:'continueWork'});
      if (!prior.ok) return rejected(prior.error);
      if (!prior.data) {
        const current = await works.get({view:'work',workId,limit:1});
        if (!current.ok) return rejected(current.error);
        const {work} = current.data;
        if (work.status !== 'open') return failure(409,'invoice_work_closed');
        if (work.revision !== command.expectedRevision || (work.execution.attempt?.attemptId ?? null) !== expectedAttemptId)
          return failure(412,'stale_revision');
        if (work.execution.stopUnconfirmed) return failure(409,'stop_unconfirmed');
      }
      const result = await works.continueWork({ ...command,expectedAttemptId });
      if (!result.ok) return await commandFailure(result.error,'continueWork');
      const {kind:decision,authorizationAccepted,attempt} = result.data.execution;
      return reply({workId,revision:result.data.revision,execution:{kind:decision,authorizationAccepted,attempt}});
    } catch { return failure(503,'effect_unknown'); }
  };
}
