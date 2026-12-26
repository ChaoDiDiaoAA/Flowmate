import type { Database } from 'bun:sqlite';
import { realpathSync } from 'node:fs';
import { basename, dirname, relative } from 'node:path';
import { tmpdir } from 'node:os';
import { PACKAGED_MIGRATIONS } from '@flowmate/shared';

export type SessionOwner = { sessionId: number; orgId: string; userId: string; folderId: string };

/** Rehearse the next step on a restored test copy only. The release manifest stays unchanged. */
export function migrateScope(copy: Database, bindings: readonly SessionOwner[]) {
  const filename = realpathSync(copy.filename);
  const directory = relative(realpathSync(tmpdir()), dirname(filename));
  if (!/^flowmate-scope-[a-zA-Z0-9-]+$/.test(directory) || !/^trial-[a-zA-Z0-9-]+\.sqlite$/.test(basename(filename)) ||
      copy.inTransaction) throw Error('Expected isolated scope copy');
  const base = PACKAGED_MIGRATIONS.length;
  const enabled = copy.query<{ foreign_keys: number }, []>('PRAGMA foreign_keys').get();
  if (enabled?.foreign_keys !== 1) throw Error('Foreign keys are required');

  return copy.transaction(() => {
    const versions = copy.query<{ version: number }, []>('SELECT version FROM schema_migrations ORDER BY version').all();
    if (versions.some(({ version }, index) => version !== index + 1) ||
      (versions.length !== base && versions.length !== base + 1)) throw Error('Unexpected migration history');
    if (versions.length === base) {
      copy.exec(`
        CREATE TABLE scoped_folders (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          org_id TEXT NOT NULL, user_id TEXT NOT NULL, folder_id TEXT NOT NULL,
          name TEXT CHECK(length(name) BETWEEN 1 AND 32), revision INTEGER NOT NULL DEFAULT 1 CHECK(revision>0),
          UNIQUE(org_id,user_id,folder_id), UNIQUE(org_id,user_id,name)
        ) STRICT;
        CREATE TABLE scoped_folder_requests (
          org_id TEXT NOT NULL, user_id TEXT NOT NULL, request_id TEXT NOT NULL,
          folder_id TEXT NOT NULL, intent TEXT NOT NULL, receipt TEXT NOT NULL CHECK(json_valid(receipt)),
          PRIMARY KEY(org_id,user_id,request_id),
          FOREIGN KEY(org_id,user_id,folder_id) REFERENCES scoped_folders(org_id,user_id,folder_id)
        ) STRICT;
        CREATE TABLE scoped_sessions (
          org_id TEXT NOT NULL, user_id TEXT NOT NULL, folder_id TEXT NOT NULL,
          session_id INTEGER NOT NULL UNIQUE REFERENCES sessions(id),
          PRIMARY KEY(org_id,user_id,folder_id,session_id),
          FOREIGN KEY(org_id,user_id,folder_id) REFERENCES scoped_folders(org_id,user_id,folder_id)
        ) STRICT;
        CREATE TABLE scoped_references (
          org_id TEXT NOT NULL, user_id TEXT NOT NULL, folder_id TEXT NOT NULL, session_id INTEGER NOT NULL,
          kind TEXT NOT NULL CHECK(kind IN ('message','source','todo')),
          object_id INTEGER NOT NULL, revision INTEGER NOT NULL CHECK(revision > 0),
          PRIMARY KEY(org_id,user_id,folder_id,session_id,kind,object_id),
          FOREIGN KEY(org_id,user_id,folder_id,session_id) REFERENCES scoped_sessions(org_id,user_id,folder_id,session_id)
        ) STRICT;
        CREATE VIEW unassigned_sessions AS SELECT id FROM sessions
          WHERE NOT EXISTS (SELECT 1 FROM scoped_sessions WHERE session_id=sessions.id);
      `);
    }
    const folder = copy.query('INSERT OR IGNORE INTO scoped_folders(org_id,user_id,folder_id) VALUES(?,?,?)');
    const session = copy.query('INSERT INTO scoped_sessions VALUES(?,?,?,?)');
    const bound = copy.query<{ org_id: string; user_id: string; folder_id: string }, [number]>(
      'SELECT org_id,user_id,folder_id FROM scoped_sessions WHERE session_id=?');
    let moved = 0, rejected = 0;
    for (const { sessionId, orgId, userId, folderId } of bindings) {
      if (![orgId, userId, folderId].every(value => value?.trim() && value === value.trim())) {
        rejected++;
        continue;
      }
      const existing = bound.get(sessionId);
      if (existing) {
        if (existing.org_id !== orgId || existing.user_id !== userId || existing.folder_id !== folderId)
          throw Error('Conflicting session ownership');
        continue;
      }
      folder.run(orgId, userId, folderId);
      session.run(orgId, userId, folderId, sessionId);
      moved++;
    }
    if (copy.query('PRAGMA foreign_key_check').get()) throw Error('Invalid ownership');
    if (versions.length === base) copy.query("INSERT INTO schema_migrations(version,applied_at) VALUES(?,strftime('%Y-%m-%dT%H:%M:%fZ','now'))").run(base + 1);
    const { count } = copy.query<{ count: number }, []>('SELECT count(*) count FROM unassigned_sessions').get()!;
    return { moved, quarantined: count, rejected };
  }).immediate();
}
