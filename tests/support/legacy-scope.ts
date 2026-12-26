import { Database } from 'bun:sqlite';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { mkdtempSync, deferCleanup } from './resources.ts';
import { openTestDatabase } from './database.ts';

export function legacyScope() {
  const root = mkdtempSync(join(tmpdir(), 'flowmate-scope-'));
  const paths = { root, databaseFile: join(root, 'data/app.sqlite'), logsDir: join(root, 'logs'),
    artifactsDir: join(root, 'artifacts'), outputsDir: join(root, 'outputs'), runtimeDir: join(root, 'runtime') };
  const handle = openTestDatabase(paths);
  if (!handle.ok) throw Error(handle.error.code);
  const db = handle.data.db;
  for (const id of [1, 2, 3]) {
    db.query('INSERT INTO sessions(id,native_session_id,title,created_at,updated_at) VALUES(?,?,?,?,?)')
      .run(id, 'original-' + id, '月末复核', '2026-12-26', '2026-12-26');
  }
  db.exec(`CREATE TABLE pending_operations(request_id TEXT PRIMARY KEY, session_id INTEGER REFERENCES sessions(id), state TEXT);
    INSERT INTO pending_operations VALUES('pending-71',1,'pending')`);
  const backup = join(root, 'backup.sqlite');
  db.query('VACUUM INTO ?').run(backup);
  const original = new Database(backup, { readonly: true });
  deferCleanup(() => original.close());
  const sessions = 'SELECT id, title, native_session_id, runtime_kind, durable_runtime_id,metadata_json FROM sessions ORDER BY id';
  function restore(name: string) {
    const file = join(root, 'trial-' + name + '.sqlite');
    original.query('VACUUM INTO ?').run(file);
    const restored = new Database(file, { create: false });
    restored.exec('PRAGMA foreign_keys=ON');
    deferCleanup(() => restored.close());
    return restored;
  }
  return { original, sessions, restore };
}

export const assignments = [
  { sessionId: 1, orgId: 'one', userId: 'a', folderId: 'month' },
  { sessionId: 2, orgId: 'two', userId: 'b', folderId: 'month' },
];
