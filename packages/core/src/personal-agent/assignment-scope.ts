import type { SQL, TransactionSQL } from 'bun';
import { z } from 'zod';
import type { Principal } from '@flowmate/contracts';
import { authorityBinding, createAuthorityStore } from '../storage/self-hosted/authority-store.ts';
import { canManageWork, canOpenWork, type Assignment, type AccessChange, type TodoChange, type WorkTerminal } from './work-access.ts';

type Target = { revision: number; state: 'open' | 'submitted' | 'closed' } & Assignment;
const invoicePreview = z.object({
  invoiceNumber:z.string().trim().min(1),sellerName:z.string().trim().min(1),
  currency:z.string().regex(/^[A-Z]{3}$/),total:z.string().regex(/^-?\d+(?:\.\d{1,6})?$/),
});
function previewOf(fields:string|null) {
  if(!fields)return;
  try {
    const values=JSON.parse(fields).values;
    return invoicePreview.safeParse({invoiceNumber:values.invoiceNumber.normalized,sellerName:values.sellerName.normalized,
      currency:values.currency.normalized,total:values.totalAmount.normalized}).data;
  } catch { return undefined; }
}
type TodoRow = { fields:string|null; candidate_id:string|null; sequence:string|null; job_id:string|null; submitted:boolean; work_id: string; item_id: string; todo_id: string; revision: string; facts: Parameters<typeof documentOf>[0] };
type WorkRow = { work_id: string; revision: string; status: string; attempt: string | null };
type Item = { itemId: number; document: { id: number; version: string }; state: string };
type MemberCheck = (tx: TransactionSQL, orgId: string, userId: string) => Promise<boolean>;
type Update = AccessChange | TodoChange;
type Stored = { access?: AccessChange[]; assignments?: TodoChange[] };
type Change = { revision: number; todo?: Target };
const active = (key: Assignment, member: string, facts: Stored) => facts.assignments?.some(row =>
  row.todoId === key.todoId && row.itemId === key.itemId && row.assigneeId === member);

export async function createAssignmentScope(sql: SQL, binding: z.input<typeof authorityBinding>, member: MemberCheck) {
  const { instanceId, workspaceId, scope: owner } = authorityBinding.parse(binding);
  await createAuthorityStore(sql, binding);
  async function transaction<T>(actor: Principal, run: (tx: TransactionSQL) => Promise<T>): Promise<T | null> {
    if (actor.orgId !== owner.orgId) return null;
    return sql.begin(async tx => {
      await tx`SELECT set_config('pa.instance',${instanceId},true), set_config('pa.workspace',${workspaceId},true)`;
      if (!await member(tx, owner.orgId, actor.userId)) return null;
      return run(tx);
    });
  }
  const original = (tx: TransactionSQL, workId: number) => tx`SELECT revision, facts, status FROM pa.works
    WHERE work_id=${workId} AND org_id=${owner.orgId} AND user_id=${owner.userId} FOR UPDATE`;
  const todoRow = (tx: TransactionSQL, key: Assignment) => tx`SELECT t.active FROM pa.todos t JOIN pa.items USING(instance_id,workspace_id,work_id,item_id)
    WHERE t.work_id=${key.workId} AND t.item_id=${key.itemId} AND t.todo_id=${key.todoId} AND disposition='unresolved'`;

  async function change(actor: Principal, workId: number, requestId: string, revision: number, input: Update) {
    if (!canManageWork(actor, owner)) return null;
    return transaction<Change | 'intent_conflict' | 'stale_revision' | null>(actor, async tx => {
      const [work] = await original(tx, workId);
      if (!work) return null;
      const assignment = 'assigneeId' in input;
      const intent = JSON.stringify({ actor: actor.userId, revision, input, kind: assignment ? 'assign' : 'access' });
      const [previous] = await tx`SELECT request=${intent}::text::jsonb AS same,receipt FROM pa.operations
        WHERE work_id=${workId} AND request_id=${requestId}`;
      if (previous) return previous.same ? previous.receipt : 'intent_conflict';
      if (revision !== Number(work.revision)) return 'stale_revision';
      const facts: Stored = work.facts;
      const result: Change = { revision: revision + 1 };
      if (assignment) {
        const key = { workId, itemId: input.itemId, todoId: input.todoId };
        const [todo] = await todoRow(tx, key);
        if (work.status !== 'open' || !todo?.active || !await member(tx, owner.orgId, input.assigneeId)) return null;
        facts.assignments = [...(facts.assignments ?? []).filter(row =>
          row.itemId !== key.itemId || row.todoId !== key.todoId), input];
        result.todo = { ...key, revision: result.revision, state: 'open' };
      } else {
        const enabled = input.personal || input.mobile;
        if (enabled && !await member(tx, owner.orgId, input.member)) return null;
        facts.access = (facts.access ?? []).filter(row => row.member !== input.member);
        if (enabled) facts.access.push(input);
      }
      const keys = tx`${instanceId},${workspaceId},${workId},${requestId}`;
      await tx`UPDATE pa.works SET revision=revision+1,facts=${JSON.stringify(facts)}::text::jsonb WHERE work_id=${workId}`;
      await tx`INSERT INTO pa.operations VALUES(${keys},${intent}::text::jsonb,${JSON.stringify(result)}::text::jsonb)`;
      await tx`INSERT INTO pa.events(instance_id,workspace_id,work_id,request_id,revision) VALUES(${keys},${result.revision})`;
      return result;
    });
  }

  // Hold the original row until the caller has checked the action and produced its result.
  async function withWork<T>(actor: Principal, terminal: WorkTerminal | 'finance', workId: number,
    apply: (tx: TransactionSQL, assigned: (itemId: number, todoId: number) => boolean) => Promise<T>) {
    return transaction(actor, async tx => {
      const [work] = await original(tx, workId);
      if (!work) return null;
      if (terminal === 'finance') {
        if (!canManageWork(actor, owner)) return null;
      } else if (!canOpenWork(work.facts.access ?? [], actor.userId, terminal)) return null;
      return apply(tx, (itemId,todoId) => !!active({ workId,itemId,todoId }, actor.userId, work.facts));
    });
  }

  // Supplement admission must hold the same row through the write, including any receipt replay.
  async function withTodo<T>(actor: Principal, terminal: WorkTerminal, key: Assignment,
    apply: (tx: TransactionSQL, revision: number, open: boolean) => Promise<T>) {
    return transaction(actor, async tx => {
      const [work] = await original(tx, key.workId);
      if (!work || !canOpenWork(work.facts.access ?? [], actor.userId, terminal) || !active(key, actor.userId, work.facts)) return null;
      const [todo] = await todoRow(tx, key);
      if (!todo) return null;
      return apply(tx, Number(work.revision), work.status === 'open' && todo.active);
    });
  }

  async function read(actor: Principal, terminal: WorkTerminal, list: 'todos' | 'works', id: number | null, before: number | null, limit: number) {
    const grant = JSON.stringify([{ member: actor.userId, [terminal]: true }]);
    return transaction(actor, async tx => {
      const visible = tx`w.org_id=${owner.orgId} AND w.user_id=${owner.userId}
        AND w.facts->'access' @> ${grant}::text::jsonb`;
      if (list === 'todos') {
        const rows = await tx<TodoRow[]>`SELECT t.work_id,t.item_id,t.todo_id,w.revision,i.facts,
          c.candidate_id,c.sequence,c.facts->>'job_id' AS job_id,c.facts->>'fields_json' AS fields,
          EXISTS (SELECT 1 FROM pa.inputs s JOIN pa.operations o USING(instance_id,workspace_id,work_id,request_id)
            WHERE s.work_id=t.work_id AND s.item_id=t.item_id AND s.todo_id=t.todo_id
              AND o.request->>'actor'=${actor.userId} AND o.receipt->>'operation'='supplement') AS submitted
          FROM pa.todos t
          JOIN pa.works w USING(instance_id,workspace_id,work_id)
          JOIN pa.items i USING(instance_id,workspace_id,work_id,item_id)
          LEFT JOIN pa.candidates c ON (i.instance_id,i.workspace_id,i.work_id,i.item_id)=(c.instance_id,c.workspace_id,c.work_id,c.item_id)
            AND i.facts->>'candidate_id'=c.candidate_id::text AND i.facts->>'candidate_sequence'=c.sequence::text
            AND i.facts->>'job_id'=c.facts->>'job_id'
          WHERE ${visible} AND t.active AND w.status='open' AND i.disposition='unresolved'
            AND w.facts->'assignments' @> jsonb_build_array(jsonb_build_object('assigneeId',${actor.userId}::text,
              'itemId',t.item_id,'todoId',t.todo_id))
            ${id === null ? tx`` : tx`AND t.todo_id=${id}`} ${before === null ? tx`` : tx`AND t.todo_id<${before}`}
          ORDER BY t.todo_id DESC LIMIT ${limit+1}`;
        const todos = Array.from(rows, row => ({ invoice:previewOf(row.fields),workId: Number(row.work_id), itemId: Number(row.item_id),
          todoId: Number(row.todo_id), revision: Number(row.revision), state: row.submitted ? 'submitted' as const : 'open' as const }));
        if (id === null) return todos;
        if (todos.length !== 1) return null;
        const todo = todos[0]!;
        const document = documentOf(rows[0]!.facts);
        // Only a pinned candidate on this assigned item can open the comparison.
        const binding=rows[0]!;
        const candidate=binding.candidate_id&&{jobId:Number(binding.job_id),candidateId:Number(binding.candidate_id),sequence:Number(binding.sequence)};
        return {todo,document,...(candidate&&Object.values(candidate).every(n=>Number.isSafeInteger(n)&&n>0)?{candidate}:{})};
      }
      if (id === null) {
        const rows = await tx<WorkRow[]>`SELECT w.work_id,w.revision,w.status,
          (SELECT max(attempt_id) FROM pa.attempts a WHERE a.work_id=w.work_id) AS attempt FROM pa.works w
          WHERE ${visible} ${before === null ? tx`` : tx`AND w.work_id<${before}`} ORDER BY w.work_id DESC LIMIT ${limit+1}`;
        return Array.from(rows, row => ({ workId: Number(row.work_id), revision: Number(row.revision),
          attemptId: row.attempt === null ? null : Number(row.attempt), closed: row.status !== 'open' }));
      }
      // Filter inside the join, before paging. A work grant cannot recover another member's assigned invoice.
      const rows = await tx`SELECT i.item_id,i.facts,i.disposition FROM pa.works w
        LEFT JOIN pa.items i ON i.work_id=w.work_id ${before === null ? tx`` : tx`AND i.item_id<${before}`}
          AND (NOT coalesce(w.facts->'assignments','[]'::jsonb) @> jsonb_build_array(jsonb_build_object('itemId',i.item_id))
            OR w.facts->'assignments' @> jsonb_build_array(jsonb_build_object('itemId',i.item_id,'assigneeId',${actor.userId}::text)))
        WHERE ${visible} AND w.work_id=${id} ORDER BY i.item_id DESC LIMIT ${limit+1}`;
      if (!rows.length) return null;
      const items: Item[] = [];
      for (const row of rows) {
        if (row.item_id === null) continue;
        const saved = row.facts.state;
        const state = ['review','running','pending','waiting'].includes(saved) ? saved : 'waiting';
        items.push({ itemId: Number(row.item_id), document: documentOf(row.facts), state: row.disposition === 'unresolved' ? state : 'disposed' });
      }
      return items;
    });
  }
  async function receipt(actor: Principal, workId: number, requestId: string): Promise<Change | null> {
    if (!canManageWork(actor, owner)) return null;
    return transaction(actor, async tx => {
      const [row] = await tx`SELECT receipt FROM pa.operations JOIN pa.works USING(instance_id,workspace_id,work_id)
        WHERE work_id=${workId} AND org_id=${actor.orgId} AND user_id=${actor.userId} AND request_id=${requestId}
          AND request->>'actor'=${actor.userId} AND request->>'kind' IN ('assign','access')`;
      return row?.receipt ?? null;
    });
  }
  return { read, change, withTodo, withWork, receipt };
}

function documentOf(facts: { document_id?: number; document_version?: string; id: number; version: string }) {
  return { id: facts.document_id ?? facts.id, version: facts.document_version ?? facts.version };
}
export type AssignmentScope = Awaited<ReturnType<typeof createAssignmentScope>>;
