import type { SQL, TransactionSQL } from 'bun';
import { z } from 'zod';
import { InvoiceGroupRegistrationSchema, OperationKey, INVOICE_REVIEW_TOOL_NAMES,
  PERSONAL_BROWSER_TOOL_NAMES, PERSONAL_DESKTOP_TOOL_NAMES, type DocumentRef, type Principal } from '@flowmate/contracts';
import { authorityBinding, createAuthorityStore } from '../../../../packages/core/src/storage/self-hosted/authority-store.ts';
import { failure, type OperationReader } from '../dispatch.ts';

const teamTools = new Set<string>(['Agent', ...INVOICE_REVIEW_TOOL_NAMES, ...PERSONAL_BROWSER_TOOL_NAMES, ...PERSONAL_DESKTOP_TOOL_NAMES]);
const config = z.object({
  revision: z.number().int().nonnegative().safe(), modelId: z.string().regex(/^[a-zA-Z0-9._-]{1,64}$/),
  thinkingLevel: z.enum(['off', 'minimal', 'low', 'medium', 'high', 'xhigh', 'max']),
  skills: z.array(z.string().min(1)), tools: z.array(z.string()).refine(names => {
    if (new Set(names).size !== names.length || names.some(name => !teamTools.has(name))) return false;
    const desktop = PERSONAL_DESKTOP_TOOL_NAMES.filter(name => names.includes(name)).length;
    const browser = PERSONAL_BROWSER_TOOL_NAMES.filter(name => names.includes(name)).length;
    return (!desktop || desktop === PERSONAL_DESKTOP_TOOL_NAMES.length) &&
      (!browser || browser === PERSONAL_BROWSER_TOOL_NAMES.length) && !(desktop && browser);
  }),
  budget: z.number().int().positive().safe(), childLimit: z.number().int().nonnegative().safe(),
}).strict();
const rename = z.object({ title: z.string().trim().min(1).max(256) }).strict();
type Binding = z.input<typeof authorityBinding>;
// Resolve only a registered model and parsed, readable versions in the current transaction.
type ResolveGroup = (tx: TransactionSQL, actor: Principal, agentId: number, documents: DocumentRef[]) =>
  Promise<z.input<typeof config> | null>;

/** Run only as the registered migrator after the Authority tables exist. */
export async function grantWorkRegistration(sql: SQL, database: string) {
  if (!/^flowmate_pa(?:_test_[a-f0-9]{12})?$/.test(database)) throw Error('invalid_database');
  await sql.begin(async tx => {
    const [who] = await tx`SELECT current_database() AS db,current_user AS login`;
    if (who.db !== database || who.login !== database + '_migrator') throw Error('migration_role_required');
    await tx.unsafe('SET LOCAL ROLE ' + database + '_owner');
    await tx.unsafe('GRANT INSERT ON pa.works,pa.items,pa.source_files,pa.model_bindings TO ' + database + '_app');
    await tx.unsafe('GRANT UPDATE (facts) ON pa.works TO ' + database + '_app');
  });
}

const missing = () => failure(404, 'not_found');
const invalid = () => failure(422, 'input_invalid');
function reply(value: unknown, status = 200, revision?: number) {
  const headers = new Headers({ 'Cache-Control': 'no-store' });
  if (revision !== undefined) headers.set('ETag', '"' + revision + '"');
  return Response.json(value, { status, headers });
}

export async function createWorkRoute(sql: SQL, binding: Binding, resolve: ResolveGroup) {
  const { instanceId, workspaceId, scope } = authorityBinding.parse(binding);
  await createAuthorityStore(sql, binding);
  const owns = (actor: Principal) => actor.orgId === scope.orgId && actor.userId === scope.userId && actor.roles.includes('finance');
  const selectWorkspace = (tx: TransactionSQL) =>
    tx`SELECT set_config('pa.instance',${instanceId},true),set_config('pa.workspace',${workspaceId},true)`;
  const operations = (personalAgentId: number): OperationReader => ({
    async lookupOperation(actor, requestId) {
      if (!owns(actor) || !OperationKey.safeParse(requestId).success) return null;
      return sql.begin(async tx => {
        await selectWorkspace(tx);
        const [row] = await tx`SELECT facts,work_id FROM pa.works JOIN pa.operations USING(instance_id,workspace_id,work_id)
          WHERE org_id=${actor.orgId} AND user_id=${actor.userId} AND facts ? 'groupCursor'
          AND request_id=${requestId} AND request->>'personalAgentId'=${String(personalAgentId)}`;
        if (!row || !await resolve(tx, actor, personalAgentId, row.facts.documents)) return null;
        return { orgId: actor.orgId, userId: actor.userId, sequence: 1,
          operation: { requestId, operationId: row.facts.groupCursor, state: 'committed' as const,
            resourceId: String(row.work_id), code: null } };
      });
    },
    // A create receipt is visible only after commit. It has no intermediate event.
    async waitForChange() {},
  });
  async function route(request: Request, actor: Principal) {
    const url = new URL(request.url), method = request.method;
    if (url.pathname === '/api/v1/works/profile') {
      if (method !== 'GET' || !owns(actor)) return missing();
      const raw = url.searchParams.get('personalAgentId');
      if (url.searchParams.size !== 1 || !raw || !/^[1-9]\d*$/.test(raw) || !Number.isSafeInteger(Number(raw))) return invalid();
      const personalAgentId = Number(raw);
      // The profile preview grants no document access. Registration checks the selected versions again.
      try {
        return await sql.begin(async tx => {
          await selectWorkspace(tx);
          const candidate = await resolve(tx, actor, personalAgentId, []);
          if (!candidate) return missing();
          const result = config.safeParse(candidate);
          if (!result.success) return failure(422, 'profile_disabled');
          const {revision,modelId,thinkingLevel,skills,budget,childLimit,tools} = result.data;
          const device = PERSONAL_DESKTOP_TOOL_NAMES.some(tool=>tools.includes(tool)) ? 'desktop'
            : PERSONAL_BROWSER_TOOL_NAMES.some(tool=>tools.includes(tool)) ? 'browser' : undefined;
          return reply({personalAgentId,location:'自托管工作区',revision,model:modelId,thinking:thinkingLevel,skills,budget,childLimit,device});
        });
      } catch { return failure(503, 'unavailable'); }
    }
    const path = /^\/api\/v1\/works(?:\/([1-9]\d*))?$/.exec(url.pathname);
    if (!path || !owns(actor)) return missing();
    const id = path[1] ? Number(path[1]) : null;
    if (id !== null && !Number.isSafeInteger(id)) return invalid();
    if (method !== 'GET' && method !== (id === null ? 'POST' : 'PATCH')) return missing();
    const q = url.searchParams, limit = q.get('limit') ?? '20', cursor = q.get('cursor');
    if ((method !== 'GET' || id !== null) && url.search || !/^(?:[1-9]\d?|100)$/.test(limit)
      || [...q.keys()].some(k => !['cursor','limit'].includes(k) || q.getAll(k).length !== 1)
      || cursor !== null && !z.string().uuid().safeParse(cursor).success) return invalid();
    const key = request.headers.get('Idempotency-Key');
    let group: z.output<typeof InvoiceGroupRegistrationSchema> | undefined;
    let title: string | undefined, expected: number | undefined;
    if (method !== 'GET') {
      if (!OperationKey.safeParse(key).success || request.headers.get('content-type')?.split(';')[0] !== 'application/json') return invalid();
      const body = await request.json().catch(() => null);
      if (method === 'POST') {
        if (!body || typeof body !== 'object' || Array.isArray(body) || 'requestId' in body) return invalid();
        const parsed = InvoiceGroupRegistrationSchema.safeParse({ ...body, requestId: key });
        if (!parsed.success) return invalid();
        group = parsed.data;
      } else {
        const match = /^"(0|[1-9]\d*)"$/.exec(request.headers.get('If-Match') ?? '');
        const parsed = rename.safeParse(body);
        if (!parsed.success || !match || !Number.isSafeInteger(Number(match[1]))) return invalid();
        title = parsed.data.title;
        expected = Number(match[1]);
      }
    }

    try {
      return await sql.begin(async tx => {
        await selectWorkspace(tx);
        const own = tx`org_id=${actor.orgId} AND user_id=${actor.userId} AND facts ? 'groupCursor'`;
        const conflict = () => reply({ code: 'intent_conflict', message: '同一操作号不能改变请求内容', retryable: false, requestId: key }, 409);
        const stale = () => reply({ code: 'stale_revision', message: '修订已经变化', retryable: false, requestId: key }, 412);
        if (group) {
          // Serialize allocation and the first receipt on the existing workspace row.
          const [control] = await tx`SELECT epoch FROM pa.control FOR UPDATE`;
          if (!control) return missing();
          const input = JSON.stringify(group);
          const [prior] = await tx`SELECT facts,request=${input}::text::jsonb AS same,receipt FROM pa.works
            JOIN pa.operations USING(instance_id,workspace_id,work_id) WHERE ${own} AND request_id=${key}
              AND request->>'personalAgentId'=${String(group.personalAgentId)}`;
          const current = await resolve(tx, actor, group.personalAgentId, prior?.facts.documents ?? group.documents);
          if (!current) return missing();
          if (prior) return prior.same ? reply(prior.receipt, 201) : conflict();
          if (current.revision !== group.expectedAgentRevision) return stale();
          if (current.budget <= 0) return failure(422, 'budget_exhausted');
          const parsed = config.safeParse(current);
          if (!parsed.success) return failure(422, 'profile_disabled');
          const [ids] = await tx`SELECT coalesce(max(work_id),0)+1 AS work,
            coalesce(max((facts->>'session_id')::bigint),0)+1 AS session FROM pa.works`;
          const workId = Number(ids.work), sessionId = Number(ids.session);
          if (!Number.isSafeInteger(workId) || !Number.isSafeInteger(sessionId)) throw Error('id_limit');
          const fields = tx`${instanceId},${workspaceId},${workId}`;
          const facts = { session_id: sessionId, personalAgentId: group.personalAgentId, goal: group.goal,
            title: group.goal.slice(0, 256), configuration: parsed.data, groupCursor: crypto.randomUUID(), documents: group.documents };
          await tx`INSERT INTO pa.works VALUES(${fields},${actor.orgId},${actor.userId},1,'open',${JSON.stringify(facts)}::text::jsonb)`;
          const documents = JSON.stringify(group.documents);
          await tx`INSERT INTO pa.items SELECT ${fields},ordinality,'unresolved',value,null
            FROM jsonb_array_elements(${documents}::text::jsonb) WITH ORDINALITY`;
          await tx`INSERT INTO pa.source_files SELECT ${fields},(value->>'id')::bigint,value->>'version',value
            FROM jsonb_array_elements(${documents}::text::jsonb)`;
          await tx`INSERT INTO pa.model_bindings VALUES(${fields},${parsed.data.modelId},${JSON.stringify(parsed.data)}::text::jsonb)`;
          const receipt = { workId, sessionId, revision: 1, execution: { kind: 'waiting', authorizationAccepted: false, attempt: null } };
          await tx`INSERT INTO pa.operations VALUES(${fields},${key},${input}::text::jsonb,${JSON.stringify(receipt)}::text::jsonb)`;
          return reply(receipt, 201);
        }

        let before: string | null = null;
        if (cursor) {
          const [anchor] = await tx`SELECT work_id FROM pa.works WHERE ${own} AND facts->>'groupCursor'=${cursor}`;
          if (!anchor) return invalid();
          before = anchor.work_id;
        }
        const rows = await tx`SELECT work_id,revision,status,facts,
          (SELECT max(attempt_id) FROM pa.attempts a WHERE a.work_id=w.work_id) AS attempt
          FROM pa.works w WHERE ${own} ${id === null ? tx`` : tx`AND work_id=${id}`}
          ${before === null ? tx`` : tx`AND work_id<${before}`} ORDER BY work_id DESC LIMIT ${Number(limit)+1}
          ${title ? tx`FOR UPDATE` : tx``}`;
        const items = [];
        for (const row of rows) {
          const facts = row.facts;
          if (!await resolve(tx, actor, facts.personalAgentId, facts.documents)) return missing();
          const work = { workId: Number(row.work_id), revision: Number(row.revision),
            attemptId: row.attempt === null ? null : Number(row.attempt), closed: row.status !== 'open' };
          if (id === null) { items.push(work); continue; }
          if (title) {
            const intent = JSON.stringify({ title, expected });
            const [prior] = await tx`SELECT request=${intent}::text::jsonb AS same,receipt FROM pa.operations
              WHERE work_id=${id} AND request_id=${key}`;
            if (prior) return prior.same ? reply(prior.receipt) : conflict();
            if (work.revision !== expected) return stale();
            const receipt = { title, revision: work.revision + 1 };
            await tx`UPDATE pa.works SET facts=jsonb_set(facts,'{title}',to_jsonb(${title}::text)),revision=revision+1 WHERE work_id=${id}`;
            await tx`INSERT INTO pa.operations VALUES(${instanceId},${workspaceId},${id},${key},${intent}::text::jsonb,${JSON.stringify(receipt)}::text::jsonb)`;
            return reply(receipt);
          }
          const detail = await tx`SELECT item_id::float8 AS "itemId",
            jsonb_build_object('id',facts->'id','version',facts->'version') AS document,
            CASE WHEN disposition!='unresolved' THEN 'disposed'
              WHEN facts->>'state' IN ('pending','running','review') THEN facts->>'state'
              ELSE 'waiting' END AS state FROM pa.items WHERE work_id=${id} ORDER BY item_id`;
          return reply({ work, items: Array.from(detail) }, 200, work.revision);
        }
        if (id !== null) return missing();
        return reply({ items: items.slice(0, Number(limit)), next: rows.length > Number(limit) ? rows[Number(limit)-1]!.facts.groupCursor : null });
      });
    } catch { return failure(503, 'effect_unknown'); }
  }
  return Object.assign(route, { operations });
}
