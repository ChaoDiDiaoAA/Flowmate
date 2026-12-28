import { z } from 'zod';
import { OperationKey, type Principal } from '@flowmate/contracts';
import type { AssignmentScope } from '../../../../packages/core/src/personal-agent/assignment-scope.ts';
import type { WorkTerminal } from '../../../../packages/core/src/personal-agent/work-access.ts';
import { failure } from '../dispatch.ts';

const member = z.string().min(1).max(128).refine(v => v === v.trim());
const assign = z.object({ assigneeId: member }).strict();
const access = z.object({ member, personal: z.boolean(), mobile: z.boolean() }).strict();
const invalid = () => failure(422, 'input_invalid');
const missing = () => failure(404, 'not_found');
function reply(data: unknown, revision?: number) {
  const headers = new Headers({ 'Cache-Control': 'no-store' });
  if (revision !== undefined) headers.set('ETag', '"' + revision + '"');
  return Response.json(data, { headers });
}

/** Mount once per authenticated terminal and workspace. Do not infer the terminal from a query or user agent. */
export function createAssignmentRoute(scope: AssignmentScope, terminal: WorkTerminal | 'desktop' | 'finance') {
  const cursors = new Map<string, { org: string; user: string; path: string; before: number }>();
  return async (request: Request, actor: Principal): Promise<Response> => {
    const { pathname, searchParams } = new URL(request.url);
    try {
      if (request.method === 'GET' && terminal === 'finance') {
        const path = /^\/api\/v1\/works\/([1-9]\d*)\/access(?:\/operations\/([^/]+))?$/.exec(pathname);
        if (!path || searchParams.size || !Number.isSafeInteger(Number(path[1]))) return missing();
        const workId = Number(path[1]);
        if (path[2]) {
          const key = OperationKey.safeParse(path[2]);
          if (!key.success) return invalid();
          const result = await scope.receipt(actor,workId,key.data);
          return result ? reply({workId,requestId:key.data,revision:result.revision}) : missing();
        }
        // Only the owner can list assignable targets. Member IDs are checked at the time of the change.
        const result = await scope.withWork(actor,'finance',workId,async tx=>{
          const [work] = await tx`SELECT revision FROM pa.works WHERE work_id=${workId}`;
          const targets = await tx`SELECT item_id::float8 AS "itemId",todo_id::float8 AS "todoId"
            FROM pa.todos t JOIN pa.items USING(instance_id,workspace_id,work_id,item_id)
            JOIN pa.works w USING(instance_id,workspace_id,work_id)
            WHERE work_id=${workId} AND t.active AND disposition='unresolved' AND w.status='open'
            ORDER BY item_id,todo_id`;
          return {workId,revision:Number(work.revision),targets:Array.from(targets)};
        });
        return result ? reply(result,result.revision) : missing();
      }
      if (request.method === 'GET') {
        const path = /^\/api\/v1\/me\/(works|todos)(?:\/([1-9]\d*))?$/.exec(pathname);
        if (!path || terminal === 'desktop' || terminal === 'finance') return missing();
        const id = path[2] ? Number(path[2]) : null;
        const limit = searchParams.get('limit') ?? '20', cursor = searchParams.get('cursor');
        if (id !== null && (!Number.isSafeInteger(id) || path[1] === 'todos' && searchParams.size)
          || [...searchParams.keys()].some(k => !['limit','cursor'].includes(k) || searchParams.getAll(k).length > 1)
          || !/^(?:[1-9]\d?|100)$/.test(limit)) return invalid();
        const anchor = cursor === null ? null : cursors.get(cursor);
        if (cursor !== null && (!anchor || anchor.org !== actor.orgId || anchor.user !== actor.userId || anchor.path !== pathname)) return invalid();
        const result = await scope.read(actor, terminal, path[1] === 'todos' ? 'todos' : 'works', id, anchor?.before ?? null, Number(limit));
        if (!result) return missing();
        if (!Array.isArray(result)) return reply(result, result.todo.revision);
        const items = result.slice(0,Number(limit));
        let next: string | null = null;
        if (items.length < result.length) {
          const last = items.at(-1)!;
          const before = 'todoId' in last ? last.todoId : 'attemptId' in last ? last.workId : last.itemId;
          next = crypto.randomUUID();
          if (cursors.size >= 512) cursors.delete(cursors.keys().next().value!);
          cursors.set(next, { org: actor.orgId, user: actor.userId, path: pathname, before });
        }
        return reply({ items, next });
      }
      if (terminal !== 'desktop' && terminal !== 'finance') return missing();
      const path = /^\/api\/v1\/works\/([1-9]\d*)\/(?:access|items\/([1-9]\d*)\/todos\/([1-9]\d*))$/.exec(pathname);
      if (!path || request.method !== (path[2] ? 'PATCH' : 'PUT') || searchParams.size) return missing();
      const key = OperationKey.safeParse(request.headers.get('Idempotency-Key'));
      const revision = /^"(0|[1-9]\d*)"$/.exec(request.headers.get('If-Match') ?? '');
      if (!key.success || !revision || !Number.isSafeInteger(Number(revision[1]))
        || path.slice(1).some(v => v !== undefined && !Number.isSafeInteger(Number(v)))
        || request.headers.get('content-type')?.split(';')[0] !== 'application/json') return invalid();
      const body = await request.json().catch(() => null);
      const parsed = path[2] ? assign.safeParse(body) : access.safeParse(body);
      if (!parsed.success) return invalid();
      const input = 'assigneeId' in parsed.data ? { ...parsed.data, itemId: Number(path[2]), todoId: Number(path[3]) } : parsed.data;
      if (terminal === 'desktop' && ('assigneeId' in input || input.personal || input.mobile)) return missing();
      const result = await scope.change(actor, Number(path[1]), key.data, Number(revision[1]), input);
      if (!result) return missing();
      if (typeof result === 'string') return Response.json({ code: result, requestId: key.data, retryable: false,
        message: result === 'stale_revision' ? '修订已经变化' : '同一操作号不能改变请求内容' },
        { status: result === 'stale_revision' ? 412 : 409, headers: { 'Cache-Control': 'no-store' } });
      return reply(result, result.revision);
    } catch { return failure(503, 'effect_unknown'); }
  };
}
