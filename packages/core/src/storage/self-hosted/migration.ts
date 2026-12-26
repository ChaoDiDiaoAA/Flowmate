import type { SQL } from 'bun';
import { Database } from 'bun:sqlite';
import { InvoiceWorkOperationReceiptSchema } from '@flowmate/contracts';
import { authorityBinding } from './authority-store.ts';

// The login can assume the database owner only during an explicit migration.
export async function migrateAuthority(sql: SQL, database: string) {
  if (!/^flowmate_pa(?:_test_[a-f0-9]{12})?$/.test(database)) throw Error('invalid_authority_database');
  await sql.begin(async tx => {
    const [identity] = await tx`SELECT current_database() AS db, current_user AS login`;
    if (identity.db !== database || identity.login !== database + '_migrator') throw Error('migration_role_required');
    await tx.unsafe('SET LOCAL ROLE ' + database + '_owner');
    await tx`CREATE SCHEMA pa`;
    await tx`CREATE TABLE pa.works (
      instance_id uuid NOT NULL, workspace_id uuid NOT NULL, work_id bigint NOT NULL,
      org_id text NOT NULL, user_id text NOT NULL, revision bigint NOT NULL CHECK (revision BETWEEN 0 AND 9007199254740991),
      status text NOT NULL CHECK (status IN ('open','completed','cancelled')), facts jsonb NOT NULL,
      PRIMARY KEY (instance_id, workspace_id, work_id))`;
    const work = 'instance_id,workspace_id,work_id';
    const item = work + ',item_id';
    const tables = {
      items: `item_id bigint NOT NULL, disposition text NOT NULL CHECK(disposition IN ('unresolved','accepted','rejected','excluded')),
        facts jsonb NOT NULL, decision jsonb, PRIMARY KEY (${item})`,
      todos: `item_id bigint NOT NULL, todo_id bigint NOT NULL, active boolean NOT NULL, facts jsonb NOT NULL,
        PRIMARY KEY(${item},todo_id), FOREIGN KEY (${item}) REFERENCES pa.items`,
      candidates: `item_id bigint NOT NULL, candidate_id bigint NOT NULL, sequence bigint NOT NULL, facts jsonb NOT NULL,
        PRIMARY KEY(${item},candidate_id), FOREIGN KEY (${item}) REFERENCES pa.items`,
      source_files: `document_id bigint NOT NULL, version text NOT NULL, facts jsonb NOT NULL, PRIMARY KEY(${work},document_id,version)`,
      model_bindings: `model_id text NOT NULL, facts jsonb NOT NULL, PRIMARY KEY(${work})`,
      attempts: `attempt_id bigint NOT NULL, facts jsonb NOT NULL, PRIMARY KEY(${work},attempt_id)`,
      stop_requests: `attempt_id bigint NOT NULL, request_id text NOT NULL, receipt jsonb NOT NULL,
        PRIMARY KEY(${work},attempt_id,request_id), FOREIGN KEY (${work},attempt_id) REFERENCES pa.attempts`,
      memory_grants: `entry_id bigint NOT NULL, facts jsonb NOT NULL, PRIMARY KEY(${work},entry_id)`,
      business_events: `item_id bigint NOT NULL, original_id bigint NOT NULL, facts jsonb NOT NULL,
        PRIMARY KEY(${work},original_id), FOREIGN KEY (${item}) REFERENCES pa.items`,
      operations: `request_id text NOT NULL, request jsonb NOT NULL, receipt jsonb NOT NULL, PRIMARY KEY(${work},request_id)`,
      inputs: `item_id bigint NOT NULL, todo_id bigint NOT NULL, request_id text NOT NULL, facts jsonb NOT NULL,
        PRIMARY KEY(${work},request_id), FOREIGN KEY (${item},todo_id) REFERENCES pa.todos,
        FOREIGN KEY (${work},request_id) REFERENCES pa.operations`,
      events: `event_id bigint GENERATED ALWAYS AS IDENTITY, request_id text NOT NULL, revision bigint NOT NULL,
        PRIMARY KEY(${work},event_id), UNIQUE(${work},revision), FOREIGN KEY (${work},request_id) REFERENCES pa.operations`,
    };
    for (const [name, fields] of Object.entries(tables)) {
      await tx.unsafe(`CREATE TABLE pa.${name} (
        instance_id uuid NOT NULL, workspace_id uuid NOT NULL, work_id bigint NOT NULL,
        ${fields}, FOREIGN KEY (${work}) REFERENCES pa.works)`);
    }
    const runtime = database + '_app';
    await tx.unsafe('GRANT USAGE ON SCHEMA pa TO ' + runtime);
    for (const name of ['works', ...Object.keys(tables)]) {
      await tx.unsafe(`ALTER TABLE pa.${name} ENABLE ROW LEVEL SECURITY`);
      await tx.unsafe(`CREATE POLICY authority_scope ON pa.${name} TO ${runtime}
        USING (instance_id = nullif(current_setting('pa.instance',true),'')::uuid
           AND workspace_id = nullif(current_setting('pa.workspace',true),'')::uuid)`);
    }
    await tx.unsafe('GRANT SELECT ON ALL TABLES IN SCHEMA pa TO ' + runtime);
    await tx.unsafe('GRANT UPDATE (revision) ON pa.works TO ' + runtime);
    await tx.unsafe('GRANT UPDATE (disposition,decision) ON pa.items TO ' + runtime);
    await tx.unsafe('GRANT INSERT ON pa.operations, pa.inputs, pa.events TO ' + runtime);
  });
}

/** Import one operator-selected Work from a stopped, read-only copy. Never open the live product database for writing. */
export async function importOfflineWork(sql: SQL, binding: typeof authorityBinding._input, copy: string, workId: number) {
  const { instanceId, workspaceId, scope } = authorityBinding.parse(binding);
  const db = new Database(copy, { readonly: true, strict: true });
  try {
    db.exec('BEGIN');
    if (db.query('PRAGMA foreign_key_check').get() || !db.query('SELECT 1 FROM schema_migrations WHERE version=30').get())
      throw Error('invalid_business_copy');
    const work = db.query('SELECT * FROM invoice_works WHERE id=?').get(workId) as { revision: number; status: string } | null;
    if (!work) throw Error('work_not_found');
    const rows = (query: string) => db.query<Record<string, string | number | null>, [number]>(query).all(workId);
    await sql.begin(async tx => {
      const [identity] = await tx`SELECT current_database() AS db, current_user AS login`;
      if (!/^flowmate_pa(?:_test_[a-f0-9]{12})?$/.test(identity.db) || identity.login !== identity.db + '_migrator')
        throw Error('migration_role_required');
      await tx.unsafe('SET LOCAL ROLE ' + identity.db + '_owner');
      const keys = tx`${instanceId},${workspaceId},${workId}`;
      await tx`INSERT INTO pa.works VALUES(${keys},${scope.orgId},${scope.userId},${work.revision},${work.status},${JSON.stringify(work)}::text::jsonb)`;
      for (const item of rows('SELECT * FROM invoice_work_items WHERE work_id=?')) {
        await tx`INSERT INTO pa.items VALUES(${keys},${item.id},${item.disposition},${JSON.stringify(item)}::text::jsonb,${item.decision_json}::text::jsonb)`;
      }
      const files = rows(`SELECT d.*,a.relative_path,a.bytes FROM documents d JOIN artifacts a ON a.id=d.original_artifact_id
        JOIN invoice_work_items i ON i.document_id=d.id AND i.document_version=d.version WHERE i.work_id=?`);
      if (files.length !== rows('SELECT id FROM invoice_work_items WHERE work_id=?').length) throw Error('source_version_mismatch');
      for (const file of files)
        await tx`INSERT INTO pa.source_files VALUES(${keys},${file.id},${file.version},${JSON.stringify(file)}::text::jsonb)`;
      for (const event of rows(`SELECT e.*,i.id AS item_id FROM business_events e JOIN jobs j ON j.id=e.job_id
        JOIN invoice_work_items i ON i.job_id=j.id WHERE i.work_id=? AND json_extract(j.input_json,'$.version')=2
        AND json_extract(j.input_json,'$.workId')=i.work_id AND json_extract(j.input_json,'$.itemId')=i.id`))
        await tx`INSERT INTO pa.business_events VALUES(${keys},${event.item_id},${event.id},${JSON.stringify(event)}::text::jsonb)`;
      for (const candidate of rows(`SELECT c.*,i.id AS item_id FROM invoice_candidates c JOIN invoice_work_items i
        ON i.candidate_id=c.id AND i.candidate_sequence=c.sequence WHERE i.work_id=?`))
        await tx`INSERT INTO pa.candidates VALUES(${keys},${candidate.item_id},${candidate.id},${candidate.sequence},${JSON.stringify(candidate)}::text::jsonb)`;
      for (const todo of rows('SELECT * FROM invoice_work_todos WHERE work_id=?'))
        await tx`INSERT INTO pa.todos VALUES(${keys},${todo.item_id},${todo.id},${todo.superseded_at === null},${JSON.stringify(todo)}::text::jsonb)`;
      for (const attempt of rows('SELECT * FROM invoice_work_attempts WHERE work_id=?'))
        await tx`INSERT INTO pa.attempts VALUES(${keys},${attempt.id},${JSON.stringify(attempt)}::text::jsonb)`;
      for (const stop of rows('SELECT * FROM invoice_work_attempt_stop_requests WHERE work_id=?'))
        await tx`INSERT INTO pa.stop_requests VALUES(${keys},${stop.attempt_id},${stop.request_id},${stop.receipt_json}::text::jsonb)`;
      for (const model of rows('SELECT * FROM invoice_work_model_bindings WHERE work_id=?'))
        await tx`INSERT INTO pa.model_bindings VALUES(${keys},${model.model_id},${JSON.stringify(model)}::text::jsonb)`;
      for (const grant of rows("SELECT * FROM memory_grants WHERE scope_kind='work' AND scope_id=CAST(? AS TEXT)"))
        await tx`INSERT INTO pa.memory_grants VALUES(${keys},${grant.entry_id},${JSON.stringify(grant)}::text::jsonb)`;
      for (const op of rows('SELECT * FROM invoice_work_operations WHERE work_id=? ORDER BY id')) {
        const old = InvoiceWorkOperationReceiptSchema.parse(JSON.parse(String(op.receipt_json)));
        if (old.workId !== workId || old.operation !== op.kind || old.requestId !== op.request_id || old.revision > work.revision)
          throw Error('operation_mismatch');
        await tx`INSERT INTO pa.operations VALUES(${keys},${op.request_id},${op.request_json}::text::jsonb,
          jsonb_build_object('revision',${old.revision}::bigint,'receipt',${op.receipt_json}::text))`;
      }
      for (const input of rows('SELECT * FROM invoice_work_inputs WHERE work_id=?'))
        await tx`INSERT INTO pa.inputs VALUES(${keys},${input.item_id},${input.todo_id},${input.request_id},${JSON.stringify(input)}::text::jsonb)`;
    });
  } finally { db.close(); }
}
