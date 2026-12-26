import { test, expect } from 'bun:test';
import { Database } from 'bun:sqlite';
import { assignments, legacyScope } from '../support/legacy-scope.ts';
import { migrateScope } from '../../packages/core/src/storage/scope-migration.ts';

test('a read-only backup restores the actual session identities before any ownership change', () => {
  const { original, sessions, restore } = legacyScope();
  const copy = restore('restored');
  expect(copy.query('PRAGMA integrity_check').get()).toEqual({ integrity_check: 'ok' });
  expect(copy.query('PRAGMA foreign_key_check').all()).toEqual([]);
  expect(copy.query(sessions).all()).toEqual(original.query(sessions).all());
  expect(copy.query(sessions).all()).toHaveLength(3);
});

test('the session ID alone allows foreign references, full ownership rejects all three mismatches', () => {
  const { restore, original, sessions } = legacyScope();
  const weak = restore('weak');
  weak.exec('CREATE TABLE loose_links(org TEXT, user TEXT, folder TEXT, session INTEGER REFERENCES sessions(id))');
  const wrong = [['two', 'a', 'month'], ['one', 'b', 'month'], ['one', 'a', 'travel']];
  for (const fields of wrong) expect(weak.query('INSERT INTO loose_links VALUES(?,?,?,1)').run(...fields).changes).toBe(1);

  const copy = restore('scoped');
  expect(migrateScope(copy, assignments)).toEqual({ moved: 2, quarantined: 1, rejected: 0 });
  expect(copy.query('SELECT * FROM unassigned_sessions').all()).toEqual([{ id: 3 }]);
  const insert = copy.query("INSERT INTO scoped_references VALUES(?,?,?,1,?,71,2)");
  for (const kind of ['message', 'source', 'todo']) {
    expect(insert.run('one', 'a', 'month', kind).changes).toBe(1);
    for (const fields of wrong) expect(() => insert.run(...fields, kind)).toThrow(/FOREIGN KEY/);
    expect(() => insert.run('one', null, 'month', kind)).toThrow(/NOT NULL/);
  }
  const update = copy.query(`UPDATE scoped_references SET revision=revision+1 WHERE
    org_id='one' AND user_id='a' AND folder_id='month' AND session_id=1 AND kind='todo' AND object_id=71 AND revision=?`);
  expect(update.run(1).changes).toBe(0);
  expect(update.run(2).changes).toBe(1);
  expect(migrateScope(copy, assignments).moved).toBe(0);
  expect(() => migrateScope(copy, [{ ...assignments[0], userId: 'other' }])).toThrow(/Conflicting/);
  expect(copy.query(sessions).all()).toEqual(original.query(sessions).all());
  expect(copy.query('PRAGMA foreign_key_check').all()).toEqual([]);
});

test('interruption rolls back DDL, pending work and the version record before a clean restore', () => {
  const { original, sessions, restore } = legacyScope();
  const copy = restore('interrupted');
  copy.exec("CREATE TRIGGER simulate_stop BEFORE INSERT ON schema_migrations BEGIN SELECT RAISE(ABORT,'interrupted'); END");
  const before = copy.query('SELECT * FROM schema_migrations').all();
  expect(() => migrateScope(copy, assignments)).toThrow(/interrupted/);
  expect(copy.query('SELECT * FROM schema_migrations').all()).toEqual(before);
  expect(copy.query("SELECT name FROM sqlite_master WHERE name LIKE 'scoped_%'").all()).toEqual([]);
  expect(copy.query(sessions).all()).toEqual(original.query(sessions).all());
  const restored = restore('retry');
  expect(migrateScope(restored, assignments)).toMatchObject({ moved: 2, quarantined: 1 });
  expect(migrateScope(restored, assignments)).toMatchObject({ moved: 0, quarantined: 1 });
  expect(restored.query('SELECT * FROM pending_operations').all()).toEqual(original.query('SELECT * FROM pending_operations').all());
  expect(restored.query('PRAGMA integrity_check').get()).toEqual({ integrity_check: 'ok' });
  expect(() => migrateScope(original, assignments)).toThrow();
});

test('busy copy does not partially migrate, and incomplete evidence never fills a default owner', () => {
  const { restore } = legacyScope();
  const copy = restore('contention');
  const holder = new Database(copy.filename, { create: false });
  try {
    holder.exec('BEGIN IMMEDIATE');
    copy.exec('PRAGMA busy_timeout=30');
    const start = performance.now();
    expect(() => migrateScope(copy, assignments)).toThrow(/locked|busy/i);
    console.log('scope lock wait ms', performance.now() - start);
    expect(copy.query("SELECT name FROM sqlite_master WHERE name='scoped_folders'").get()).toBeNull();
  } finally { holder.close(); }
  expect(migrateScope(copy, [...assignments, { ...assignments[0], sessionId: 3, orgId: '' }]))
    .toEqual({ moved: 2, quarantined: 1, rejected: 1 });
});

test('repeatable scope rehearsal preserves every legacy row and measures first and repeat writes', () => {
  const { restore, original, sessions } = legacyScope();
  const first: number[] = [], repeat: number[] = [];
  for (let run = 0; run < 24; run++) {
    const copy = restore('run-' + run);
    const start = performance.now();
    const migrated = migrateScope(copy, assignments);
    const middle = performance.now();
    const replay = migrateScope(copy, assignments);
    const end = performance.now();
    expect([migrated.moved, replay.moved, replay.quarantined]).toEqual([2, 0, 1]);
    expect(copy.query(sessions).all()).toEqual(original.query(sessions).all());
    first.push(+(middle - start).toFixed(3));
    repeat.push(+(end - middle).toFixed(3));
  }
  console.log(JSON.stringify({ first, repeat }));
});
