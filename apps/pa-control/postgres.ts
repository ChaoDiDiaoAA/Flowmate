import type { SQL, TransactionSQL } from 'bun';
import type { ControlCommand, ControlReceipt, LocalController, StopReceipt } from '../../packages/contracts/src/pa-control.ts';

export async function migrateControl(sql: SQL, database: string, caller: LocalController) {
  if (!/^flowmate_pa(?:_test_[a-f0-9]{12})?$/.test(database)) throw Error('invalid_database');
  await sql.begin(async tx => {
    const [who] = await tx`select current_database() as db, current_user as login`;
    if (who.db !== database || who.login !== database + '_migrator') throw Error('migration_role_required');
    await tx.unsafe('SET LOCAL ROLE ' + database + '_owner');
    await tx`CREATE TABLE pa.control (
      instance_id text NOT NULL,workspace_id text NOT NULL,user_id text NOT NULL,
      revision bigint NOT NULL DEFAULT 0 CHECK(revision BETWEEN 0 AND 9007199254740991),
      epoch bigint NOT NULL DEFAULT 0 CHECK(epoch BETWEEN 0 AND 9007199254740991),
      unclean boolean NOT NULL DEFAULT false, last_stop text,
      PRIMARY KEY(instance_id,workspace_id))`;
    await tx`CREATE TABLE pa.control_requests (
      instance_id text NOT NULL,workspace_id text NOT NULL,request_id text NOT NULL,
      command jsonb NOT NULL, receipt jsonb NOT NULL,
      PRIMARY KEY(instance_id,workspace_id,request_id),
      FOREIGN KEY(instance_id,workspace_id) REFERENCES pa.control)`;
    await tx`INSERT INTO pa.control(instance_id,workspace_id,user_id) VALUES(${caller.instanceId},${caller.workspaceId},${caller.userId})`;
    for (const table of ['control','control_requests']) {
      await tx.unsafe(`ALTER TABLE pa.${table} ENABLE ROW LEVEL SECURITY`);
      await tx.unsafe(`CREATE POLICY registered_controller ON pa.${table} TO ${database}_app
        USING(instance_id=current_setting('pa.instance',true) AND workspace_id=current_setting('pa.workspace',true))`);
    }
    await tx.unsafe(`GRANT SELECT,UPDATE(revision,epoch,unclean,last_stop) ON pa.control TO ${database}_app`);
    await tx.unsafe(`GRANT SELECT,INSERT,UPDATE(receipt) ON pa.control_requests TO ${database}_app`);
  });
}

type State = { controlRevision: number; epoch: number; unclean: boolean; lastStop: string | null };
export async function controlStorage(sql: SQL, owner: LocalController) {
  const [role] = await sql`SELECT current_database() AS db, current_user AS login, rolsuper, rolbypassrls,
    pg_has_role(c.relowner, 'MEMBER') AS owns FROM pg_roles, pg_class c
    WHERE rolname=current_user AND c.oid='pa.control'::regclass AND c.relrowsecurity`;
  if (!role || !/^flowmate_pa(?:_test_[a-f0-9]{12})?$/.test(role.db) || role.login !== role.db + '_app'
    || role.rolsuper || role.rolbypassrls || role.owns) throw Error('invalid_controller_role');
  const { instanceId, workspaceId, userId } = owner;
  const transaction = <T>(fn: (tx: TransactionSQL, state: State) => Promise<T>) => sql.begin(async tx => {
    await tx`SELECT set_config('pa.instance',${instanceId},true), set_config('pa.workspace',${workspaceId},true)`;
    const [row] = await tx`SELECT * FROM pa.control WHERE user_id=${userId} FOR UPDATE`;
    if (!row) throw Error('owner_mismatch');
    return fn(tx, { controlRevision: Number(row.revision), epoch: Number(row.epoch), unclean: row.unclean, lastStop: row.last_stop });
  });
  const read = (tx: TransactionSQL, id: string) => tx<{ command: ControlCommand; receipt: ControlReceipt }[]>
    `SELECT command,receipt FROM pa.control_requests WHERE request_id=${id}`;
  async function save(tx: TransactionSQL, state: State, command?: ControlCommand & { requestId: string }, receipt?: ControlReceipt) {
    await tx`UPDATE pa.control SET revision=${state.controlRevision},epoch=${state.epoch},unclean=${state.unclean},last_stop=${state.lastStop}
      WHERE user_id=${userId}`;
    if (command && receipt)
      await tx`INSERT INTO pa.control_requests VALUES(${instanceId},${workspaceId},${command.requestId},
        ${JSON.stringify(command)}::text::jsonb,${JSON.stringify(receipt)}::text::jsonb)`;
  }
  async function finishStop(id: string, receipt: StopReceipt) {
    return transaction(async (tx, state) => {
      if (state.lastStop !== id || state.controlRevision !== receipt.controlRevision) throw Error('stop_superseded');
      await tx`UPDATE pa.control_requests SET receipt=${JSON.stringify(receipt)}::text::jsonb WHERE request_id=${id}`;
      if (receipt.stopped) await tx`UPDATE pa.control SET unclean=false WHERE user_id=${userId}`;
    });
  }
  return { transaction, read, save, finishStop };
}
