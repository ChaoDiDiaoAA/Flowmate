import { randomUUID } from 'node:crypto';
import type { Principal } from '../../../contracts/src/identity.ts';
import { folderName, folderReceipt, type PrivateFolder } from '../../../contracts/src/private-folder.ts';
import type { DatabaseCoordinator } from '../storage/write-coordinator.ts';

export class FolderError extends Error {
  constructor(readonly status: number, readonly code: string) { super(code); }
}
type Target = { id: number; rev: number };
export function privateFolders(database: Pick<DatabaseCoordinator, 'read' | 'transaction'>) {
  const cursors = new Map<string, { orgId: string; userId: string; before: number }>();
  async function list({ orgId, userId }: Principal, limit: number, cursor?: string) {
    const previous = cursor ? cursors.get(cursor) : undefined;
    if (cursor !== undefined && (!previous || previous.orgId !== orgId || previous.userId !== userId))
      throw new FolderError(422, 'input_invalid');
    return database.read(async sql => {
      // Only named folders are ready for use. Never infer a name or owner from historical session titles.
      const items = await sql.all<PrivateFolder>(`SELECT f.id,f.name,f.revision rev,
        (SELECT count(*) FROM scoped_sessions b JOIN sessions s ON s.id=b.session_id WHERE b.org_id=f.org_id
          AND b.user_id=f.user_id AND b.folder_id=f.folder_id AND s.hidden_at IS NULL
          AND coalesce(json_extract(s.metadata_json,'$.delete_pending'),0)=0) sessionCount
        FROM scoped_folders f WHERE org_id=? AND user_id=? AND f.name IS NOT NULL AND f.id<? ORDER BY id DESC LIMIT ?`,
        orgId, userId, previous?.before ?? Number.MAX_SAFE_INTEGER, limit + 1);
      if (items.length <= limit) return { items, next: null };
      const next = randomUUID();
      if (cursors.size >= 512) cursors.delete(cursors.keys().next().value!);
      cursors.set(next, { orgId, userId, before: items[limit - 1]!.id });
      return { items: items.slice(0, limit), next };
    });
  }

  function write({ orgId, userId }: Principal, raw: string, key: string, target?: Target) {
    const name = folderName.parse(raw), intent = JSON.stringify([target?.id, target?.rev, name]);
    return database.transaction(async sql => {
      const prior = await sql.get<{ intent: string; receipt: string }>(`SELECT intent,receipt FROM scoped_folder_requests
        WHERE org_id=? AND user_id=? AND request_id=?`, orgId, userId, key);
      if (prior) {
        if (prior.intent !== intent) throw new FolderError(409, 'intent_conflict');
        return folderReceipt.parse(JSON.parse(prior.receipt));
      }
      let folderId: string;
      if (target) {
        const original = await sql.get<{ folder_id: string; revision: number }>(`SELECT folder_id,revision FROM scoped_folders
          WHERE org_id=? AND user_id=? AND id=? AND name IS NOT NULL`, orgId, userId, target.id);
        if (!original) throw new FolderError(404, 'not_found');
        if (original.revision !== target.rev) throw new FolderError(412, 'stale_revision');
        folderId = original.folder_id;
      } else folderId = randomUUID();
      if (await sql.get('SELECT 1 FROM scoped_folders WHERE org_id=? AND user_id=? AND name=? AND folder_id<>?', orgId, userId, name, folderId))
        throw new FolderError(409, 'duplicate_name');
      const row = target ? await sql.get(`UPDATE scoped_folders SET name=?,revision=revision+1 WHERE org_id=? AND user_id=?
        AND id=? AND revision=? RETURNING id,name,revision rev`, name, orgId, userId, target.id, target.rev) :
        await sql.get(`INSERT INTO scoped_folders(org_id,user_id,folder_id,name) VALUES(?,?,?,?) RETURNING id,name,revision rev`, orgId, userId, folderId, name);
      const receipt = folderReceipt.parse(row);
      await sql.run('INSERT INTO scoped_folder_requests VALUES(?,?,?,?,?,?)', orgId, userId, key, folderId, intent, JSON.stringify(receipt));
      return receipt;
    });
  }
  return {
    async resolveFolder({ orgId, userId }: Principal, target: Target) {
      return database.read(async sql => {
        const row = await sql.get<{ folder_id: string }>(`SELECT folder_id FROM scoped_folders
          WHERE org_id=? AND user_id=? AND id=? AND revision=? AND name IS NOT NULL`, orgId, userId, target.id, target.rev);
        return row?.folder_id ?? null;
      });
    },
    list, createFolder: (actor: Principal, name: string, key: string) => write(actor, name, key),
    renameFolder: (actor: Principal, target: Target, name: string, key: string) => write(actor, name, key, target)
  };
}
