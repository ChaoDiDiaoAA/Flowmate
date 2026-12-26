import { randomUUID } from 'node:crypto';
import type { SQL, TransactionSQL } from 'bun';
import { z } from 'zod';
import { PrincipalSchema, InvoiceWorkSupplementRequestSchema, InvoiceWorkDisposeItemRequestSchema, type Principal } from '@flowmate/contracts';

export const authorityBinding = z.object({ instanceId: z.string().uuid(), workspaceId: z.string().uuid(), scope: PrincipalSchema }).strict();
const command = z.union([InvoiceWorkSupplementRequestSchema, InvoiceWorkDisposeItemRequestSchema]);
const receipt = z.object({ revision: z.number().int().nonnegative(), receipt: z.string().min(1) }).strict();

export async function createAuthorityStore(sql: SQL, binding: z.input<typeof authorityBinding>, notify?: (revision: number) => void | Promise<void>) {
  const { instanceId, workspaceId, scope } = authorityBinding.parse(binding);
  const [role] = await sql`SELECT current_database() AS db, current_user AS login, rolsuper, rolbypassrls,
      pg_has_role(c.relowner, 'MEMBER') AS owns FROM pg_roles, pg_class c
      WHERE rolname=current_user AND c.oid='pa.works'::regclass AND c.relrowsecurity`;
  if (!role || !/^flowmate_pa(?:_test_[a-f0-9]{12})?$/.test(role.db) || role.login !== role.db + '_app'
    || role.rolsuper || role.rolbypassrls || role.owns) throw Error('invalid_authority_role');

  async function transaction<T>(actor: Principal, workspace: string, workId: number, write: boolean,
    run: (tx: TransactionSQL) => Promise<T>): Promise<T> {
    const caller = PrincipalSchema.parse(actor);
    if (workspace !== workspaceId || scope.userId !== caller.userId || scope.orgId !== caller.orgId) throw Error('scope_denied');
    return sql.begin(async tx => {
      await tx`SELECT set_config('pa.instance',${instanceId},true), set_config('pa.workspace',${workspaceId},true)`;
      const [work] = await tx`SELECT work_id FROM pa.works WHERE work_id=${workId}
        AND user_id=${caller.userId} AND org_id=${caller.orgId} ${write ? tx`FOR UPDATE` : tx`FOR SHARE`}`;
      if (!work) throw Error('scope_denied');
      return run(tx);
    });
  }

  async function queryOperation(actor: Principal, workspace: string, workId: number, requestId: string) {
    return transaction(actor, workspace, workId, false, async tx => {
      const [existing] = await tx`SELECT receipt FROM pa.operations WHERE work_id=${workId} AND request_id=${requestId}`;
      return existing ? receipt.parse(existing.receipt) : null;
    });
  }

  async function commitCommand(actor: Principal, workspace: string, raw: unknown) {
    const input = command.parse(raw);
    const { workId, itemId, expectedRevision, requestId } = input;
    const request = JSON.stringify(input);
    const result = await transaction(actor, workspace, workId, true, async tx => {
      const [saved] = await tx`SELECT receipt, request=${request}::text::jsonb AS matches FROM pa.operations
        WHERE work_id=${workId} AND request_id=${requestId}`;
      if (saved) {
        if (!saved.matches) throw Error('request_conflict');
        return { value: receipt.parse(saved.receipt), fresh: false };
      }
      const [work] = await tx`UPDATE pa.works SET revision=revision+1
        WHERE work_id=${workId} AND revision=${expectedRevision} AND status='open' RETURNING revision`;
      if (!work) throw Error('revision_conflict');
      const value = receipt.parse({ revision: Number(work.revision), receipt: randomUUID() });
      await tx`INSERT INTO pa.operations VALUES (${instanceId},${workspaceId},${workId},${requestId},${request}::text::jsonb,${JSON.stringify(value)}::text::jsonb)`;
      if ('todoId' in input) {
        const [todo] = await tx`SELECT todo_id FROM pa.todos JOIN pa.items USING(instance_id,workspace_id,work_id,item_id)
          WHERE work_id=${workId} AND item_id=${itemId} AND todo_id=${input.todoId} AND active AND disposition='unresolved'`;
        if (!todo) throw Error('todo_unavailable');
        for (const material of input.materials) {
          const [file] = await tx`SELECT document_id FROM pa.source_files WHERE work_id=${workId}
            AND document_id=${material.id} AND version=${material.version}`;
          if (!file) throw Error('source_unavailable');
        }
        await tx`INSERT INTO pa.inputs VALUES(${instanceId},${workspaceId},${workId},${itemId},${input.todoId},${requestId},${request}::text::jsonb)`;
      } else {
        if (input.decision.kind === 'accepted') {
          const ref = input.decision.candidateRef;
          const [candidate] = await tx`SELECT candidate_id FROM pa.candidates WHERE work_id=${workId}
            AND item_id=${itemId} AND candidate_id=${ref.id} AND sequence=${ref.sequence}`;
          if (!candidate) throw Error('candidate_unavailable');
        }
        const [changed] = await tx`UPDATE pa.items SET disposition=${input.decision.kind},decision=${JSON.stringify(input.decision)}::text::jsonb
          WHERE work_id=${workId} AND item_id=${itemId} AND disposition='unresolved' RETURNING item_id`;
        if (!changed) throw Error('decision_conflict');
      }
      await tx`INSERT INTO pa.events(instance_id,workspace_id,work_id,request_id,revision)
        VALUES(${instanceId},${workspaceId},${workId},${requestId},${value.revision})`;
      return { value, fresh: true };
    });
    if (result.fresh && notify) {
      try { await notify(result.value.revision); }
      catch { console.warn('authority_notification_failed'); }
    }
    return result.value;
  }
  return { commitCommand, queryOperation };
}
