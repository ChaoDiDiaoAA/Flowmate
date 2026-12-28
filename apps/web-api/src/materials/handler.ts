import { randomUUID } from 'node:crypto';
import { OperationKey, type Principal } from '@flowmate/contracts';
import type { DbHandle, SqlDatabaseStore } from '../../../../packages/core/src/storage/database.ts';
import { DocumentService } from '../../../../packages/data/src/documents.ts';
import type { RegisteredOriginal, ParsedOriginal } from '../../../../packages/data/src/parsed-document.ts';

type Db = SqlDatabaseStore['db'];
type Row = {
  id: number; version: string; org: string; user: string; todo: number | null; name: string; original: Uint8Array;
  revision: number; hidden: number; state: 'failed' | 'ready' | 'pending'; reason: string | null
};
type Options = {
  database: Pick<DbHandle, 'read' | 'transaction'>;
  allowed(actor: Principal, todoId: number | undefined, documentId?: number): boolean;
  parse(source: RegisteredOriginal): Promise<ParsedOriginal>;
};
const maximum = 10 * 1024 * 1024;
const json = (value: unknown, status = 200) => Response.json(value, { status, headers: { 'Cache-Control': 'no-store' } });
function error(status: number, code: string, requestId: string | null = null) {
  const messages: Record<string, string> = {
    intent_conflict: '同一操作号不能改变请求内容', not_found: '无法读取目标',
    stale_revision: '请刷新后再移出台账', state_conflict: '仅能重试解析失败的版本'
  };
  const message = messages[code] ?? '请检查文件、权限和版本';
  return json({ code, message, retryable: status === 503, requestId }, status);
}

export function installMaterialTables(db: Db) {
  db.exec(`CREATE TABLE material_intake(
    id INTEGER PRIMARY KEY, version TEXT UNIQUE NOT NULL, org TEXT NOT NULL, user TEXT NOT NULL, todo INTEGER,
    name TEXT NOT NULL, original BLOB NOT NULL, revision INTEGER NOT NULL DEFAULT 1, hidden INTEGER NOT NULL DEFAULT 0,
    state TEXT NOT NULL DEFAULT 'pending' CHECK(state IN ('pending','ready','failed')), reason TEXT, pages TEXT,
    CHECK ((state='ready')=(pages IS NOT NULL)));
    CREATE TABLE material_requests(
      org TEXT NOT NULL,user TEXT NOT NULL,request_id TEXT NOT NULL,action TEXT NOT NULL,
      document_id INTEGER NOT NULL REFERENCES material_intake(id), PRIMARY KEY(org,user,request_id));`);
}

function reference(row: Row) { return { id: row.id, version: row.version }; }
function receipt(row: Row) { return { document: reference(row), state: row.state }; }
function find(db: Db, id: number) { return db.query<Row>('SELECT * FROM material_intake WHERE id=?').get(id); }

type Upload = { name: string; original: Buffer; todo: number | null };
function registerDocument(db: Db, actor: Principal, file: Upload) {
  const inserted = db.query('INSERT INTO material_intake(version,org,user,todo,name,original) VALUES(?,?,?,?,?,?)')
    .run(randomUUID(), actor.orgId, actor.userId, file.todo, file.name, file.original);
  return find(db, Number(inserted.lastInsertRowid));
}

/** Recheck the exact version and object grant at the point where the caller consumes the parsed pages. */
export function readRegisteredPages(db: Db, actor: Principal, ref: { id: number; version: string }, allowed: Options['allowed']) {
  const row = db.query<Pick<Row, 'user' | 'todo'> & { pages: string }>(`SELECT user,todo,pages FROM material_intake
    WHERE org=? AND id=? AND version=? AND state='ready' AND hidden=0`).get(actor.orgId, ref.id, ref.version);
  if (!row || (row.user !== actor.userId && !actor.roles.includes('finance')) || !allowed(actor, row.todo ?? undefined, ref.id))
    return null;
  return JSON.parse(row.pages) as ParsedOriginal['pages'];
}

export function createMaterialHandler(options: Options) {
  const { database, allowed } = options;
  const cursors = new Map<string, { user: string; org: string; q: string; todo: number | null; before: number }>();
  const visible = (actor: Principal, row: Row) => actor.orgId === row.org && (actor.userId === row.user || actor.roles.includes('finance'))
    && allowed(actor, row.todo ?? undefined, row.id);

  async function parse(row: Row, actor: Principal) {
    let pages: string | null = null;
    try { pages = JSON.stringify(await DocumentService.parseRegistered({ ...reference(row), name: row.name, bytes: row.original }, options.parse)); }
    catch { /* Retain the immutable original so its owner can retry the parser. */ }
    return database.transaction(({ db }) => {
      const current = find(db, row.id);
      if (!current || !visible(actor, current) || current.version !== row.version || !Buffer.from(current.original).equals(row.original))
        return error(404, 'not_found');
      db.query("UPDATE material_intake SET state=?,pages=?,reason=? WHERE id=? AND version=? AND state='pending'")
        .run(pages ? 'ready' : 'failed', pages, pages ? null : '解析未完成，请核对原件后重试', row.id, row.version);
      return json(receipt(find(db, row.id)!), 202);
    });
  }

  return async (request: Request, actor: Principal) => {
    const url = new URL(request.url), path = url.pathname, method = request.method;
    const list = path === '/api/v1/documents';
    const target = /^\/api\/v1\/documents\/([1-9]\d*)\/versions\/([^/]+)(\/parse)?$/.exec(path);
    const remove = /^\/api\/v1\/ledger\/documents\/([1-9]\d*)$/.exec(path);
    const missing = () => error(404, 'not_found');
    const invalid = () => error(422, 'input_invalid');
    const id = Number(target?.[1] ?? remove?.[1]);
    if (!list && !Number.isSafeInteger(id)) return missing();
    if (method === 'GET' && list) {
      const size = url.searchParams.get('limit') ?? '20', limit = Number(size), q = url.searchParams.get('q') ?? '', cursor = url.searchParams.get('cursor');
      const targetTodo = url.searchParams.get('todoId');
      if (targetTodo !== null && (!/^[1-9]\d*$/.test(targetTodo) || !Number.isSafeInteger(Number(targetTodo)))) return invalid();
      const todo = targetTodo === null ? null : Number(targetTodo);
      if (!/^[1-9]\d*$/.test(size) || limit > 100 || q.length > 256
        || [...url.searchParams.keys()].some(k => !['q', 'cursor', 'limit', 'todoId'].includes(k) || url.searchParams.getAll(k).length !== 1)) return invalid();
      return database.read(({ db }) => {
        const prior = cursor === null ? undefined : cursors.get(cursor);
        if (cursor !== null && (!prior || prior.user !== actor.userId || prior.org !== actor.orgId || prior.q !== q || prior.todo !== todo)) return invalid();
        let before = prior?.before ?? Number.MAX_SAFE_INTEGER;
        const page: Row[] = [];
        while (page.length <= limit) {
          const rows = db.query<Row>(`SELECT id,version,org,user,todo,name,state FROM material_intake
            WHERE org=? AND hidden=0 AND instr(name,?)>0 AND id<? AND (? IS NULL OR todo=?)
            ORDER BY id DESC LIMIT 100`).all(actor.orgId, q, before, todo, todo);
          for (const row of rows) if (visible(actor, row)) page.push(row);
          if (rows.length < 100) break;
          before = rows.at(-1)!.id;
        }
        let next = null;
        if (page.length > limit) {
          next = randomUUID();
          // Old cursors expire on restart or eviction. Reopen the first page with the current grants.
          if (cursors.size >= 512) cursors.delete(cursors.keys().next().value!);
          cursors.set(next, { user: actor.userId, org: actor.orgId, q, todo, before: page[limit - 1]!.id });
        }
        return json({ items: page.slice(0, limit).map(row => ({ ...receipt(row), name: row.name })), next });
      });
    }
    if (url.search) return invalid();
    if (method === 'GET' && target && !target[3]) return database.read(({ db }) => {
      const row = find(db, id);
      return row && row.version === target[2] && visible(actor, row) ? json({ ...receipt(row), reason: row.reason }) : missing();
    });
    if (!(method === 'POST' && (list || target?.[3]) || method === 'DELETE' && remove)) return missing();
    const key = OperationKey.safeParse(request.headers.get('Idempotency-Key'));
    if (!key.success) return invalid();
    const conflict = () => error(409, 'intent_conflict', key.data);
    const denied = () => error(403, 'forbidden', key.data);
    const match = request.headers.get('If-Match');
    const intent = method + ' ' + path + (remove ? ' ' + match : '');
    let upload: Upload | undefined;
    if (list) {
      if (!request.headers.get('content-type')?.startsWith('multipart/form-data;')) return invalid();
      if (Number(request.headers.get('content-length')) > maximum + 65536) return error(413, 'file_too_large');
      let form: FormData;
      try { form = await request.formData(); } catch { return invalid(); }
      const file = form.get('file'), todo = form.get('todoId');
      if (!(file instanceof File) || !file.size || file.size > maximum || !file.name.trim() || file.name.length > 256
        || /[\\/\x00-\x1f]/.test(file.name) || form.getAll('file').length !== 1 || form.getAll('todoId').length > 1
        || [...form.keys()].some(k => k !== 'file' && k !== 'todoId')
        || todo !== null && (typeof todo !== 'string' || !/^[1-9]\d*$/.test(todo) || !Number.isSafeInteger(Number(todo)))) return invalid();
      if (!actor.roles.includes('finance') && !todo) return denied();
      upload = { name: file.name.trim(), todo: todo === null ? null : Number(todo), original: Buffer.from(await file.arrayBuffer()) };
    } else if (request.body) return invalid();
    if (request.signal.aborted) return error(409, 'operation_cancelled', key.data);
    const action = await database.transaction(({ db }) => {
      const prior = db.query<{ document_id: number; action: string }>('SELECT document_id,action FROM material_requests WHERE org=? AND user=? AND request_id=?')
        .get(actor.orgId, actor.userId, key.data);
      if (prior && prior.action !== intent) return conflict();
      let row = list ? null : find(db, id);
      if (prior) row = find(db, prior.document_id);
      if (row && !visible(actor, row)) return missing();
      if (upload) {
        if (!allowed(actor, upload.todo ?? undefined)) return denied();
        if (row) {
          if (row.name !== upload.name || row.todo !== upload.todo || !Buffer.from(row.original).equals(upload.original)) return conflict();
        } else {
          if (prior) return missing();
          row = registerDocument(db, actor, upload);
        }
      }
      if (!row || target && row.version !== target[2]) return missing();
      if (remove) {
        if (!actor.roles.includes('finance')) return denied();
        if (!prior) {
          if (match !== '"' + row.revision + '"' || row.hidden) return error(409, 'stale_revision', key.data);
          db.query('UPDATE material_intake SET hidden=1,revision=revision+1 WHERE id=?').run(row.id);
        }
      } else if (target) {
        if (row.user !== actor.userId) return denied();
        if (!prior && row.state !== 'failed') return error(409, 'state_conflict', key.data);
        if (!prior) db.query("UPDATE material_intake SET state='pending',reason=NULL WHERE id=?").run(row.id);
      }
      if (!prior) db.query('INSERT INTO material_requests VALUES(?,?,?,?,?)').run(actor.orgId, actor.userId, key.data, intent, row.id);
      if (remove) return new Response(null, { status: 204 });
      return prior ? json(receipt(row), 202) : row;
    });
    return action instanceof Response ? action : parse(action, actor);
  };
}
