import { Database } from 'bun:sqlite';
import { z } from 'zod';

const { mode, file, relay, target, alpha, beta } = process.env;
if (!relay || !mode || (!file && !target)) throw Error('Missing isolated test configuration');
const db = file ? new Database(file, { create: false }) : undefined;
const note = z.object({ text: z.string().trim().min(1), materials: z.array(z.never()).max(0) }).strict();
type Principal = { orgId: string; userId: string };
type Command = { principal: Principal; key: string; text?: string; revision?: number };
type Row = { id: number; org: string; member: string; request: string; note: string; received: string };
const reject = (status: number) => Response.json({ code: status }, { status });

function receipt(row: Row) {
  return { workId: 7, itemId: 1, todoId: 71, requestId: row.request, inputId: row.id, revision: row.id + 1,
    operation: 'supplement', saved: true, receivedAt: row.received,
    execution: { kind: 'waiting', authorizationAccepted: false, attempt: null } };
}

// Both modes run the same transaction. The only seeded item belongs to alpha.
function accept({ principal, key, text, revision }: Command) {
  if (!db) throw Error('Authority required');
  const { orgId, userId } = principal;
  // Inject the membership change after the ingress accepted the session.
  if (key === 'revoked' && text !== undefined) db.run('UPDATE membership SET active=0 WHERE org=?', [orgId]);
  return db.transaction(() => {
    if (!db.query('SELECT 1 FROM membership WHERE org=? AND active=1').get(orgId)) return reject(403);
    if (orgId !== 'alpha' || userId !== 'finance') return reject(404);
    const find = db.query<Row, [string]>('SELECT * FROM receipts WHERE request=?');
    const existing = find.get(key);
    if (existing && (existing.org !== orgId || existing.member !== userId)) return reject(404);
    if (text === undefined) return Response.json({ receipt: existing ? receipt(existing) : null });
    if (existing) return existing.note === text ? Response.json(receipt(existing)) : reject(409);
    const current = db.query<{ revision: number }, []>('SELECT count(*) + 1 AS revision FROM receipts').get();
    if (current?.revision !== revision) return reject(412);
    db.run('INSERT INTO receipts(org, member, request, note, received) VALUES (?,?,?,?,?)',
      [orgId, userId, key, text, new Date().toISOString()]);
    return Response.json(receipt(find.get(key)!));
  }).immediate();
}

async function dispatch(command: Command) {
  if (!target) return accept(command);
  try {
    const response = await fetch(target, { method: 'POST', headers: { authorization: relay! },
      body: JSON.stringify(command), signal: AbortSignal.timeout(2000) });
    return Response.json(await response.json(), { status: response.status });
  } catch { return reject(503); }
}

const server = Bun.serve({
  hostname: '127.0.0.1', port: 0,
  async fetch(req) {
    const url = new URL(req.url);
    if (url.pathname === '/metrics') {
      if (req.headers.get('authorization') !== relay) return reject(403);
      const rssKiB = process.resourceUsage().maxRSS;
      const downstream = target ? await (await fetch(target + '/metrics', { headers: { authorization: relay! } })).json() : null;
      return Response.json({ rssKiB, downstream });
    }
    if (mode === 'authority') {
      if (req.method !== 'POST' || req.headers.get('authorization') !== relay) return reject(403);
      return accept(await req.json() as Command);
    }
    const session = req.headers.get('cookie');
    const orgId = session === 'session=' + alpha ? 'alpha' : session === 'session=' + beta ? 'beta' : null;
    if (!orgId) return reject(401);
    const principal = { orgId, userId: 'finance' };
    if (req.method === 'GET') {
      if (url.pathname === '/') return new Response('Synthetic workspace ' + orgId);
      const match = /^\/api\/v1\/works\/7\/operations\/([\w-]+)$/.exec(url.pathname);
      if (!match || url.search !== '?operation=supplement') return reject(404);
      return dispatch({ principal, key: match[1] });
    }
    if (req.method !== 'POST' || url.pathname !== '/api/v1/works/7/items/1/todos/71/supplements') return reject(404);
    if (req.headers.get('origin') !== url.origin) return reject(403);
    const key = req.headers.get('idempotency-key');
    const version = /^"(\d+)"$/.exec(req.headers.get('if-match') ?? '');
    const body = note.safeParse(await req.json().catch(() => null));
    if (!key || !/^[\w-]+$/.test(key) || !version || !body.success) return reject(422);
    const response = await dispatch({ principal, key, text: body.data.text, revision: Number(version[1]) });
    // The fixture loses the response after SQLite commits but before the browser sees it.
    if (response.ok && key.startsWith('disconnect-') && key === process.env.drop) process.exit(0);
    return response;
  },
});
console.log(server.url.origin);
