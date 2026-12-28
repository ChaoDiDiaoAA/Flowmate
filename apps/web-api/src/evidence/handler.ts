import { z } from 'zod';
import { OperationKey, type DocumentRef, type Principal } from '@flowmate/contracts';

const ratio = z.number().finite().min(0).max(1);
const box = z.object({ x: ratio, y: ratio, width: ratio, height: ratio }).strict()
  .refine(b => b.x + b.width <= 1 && b.y + b.height <= 1);
const id = z.number().int().positive().safe();
const candidate = z.object({
  candidateId: id, jobId: id, sequence: id, state: z.enum(['pending', 'accepted', 'rejected']),
  total: z.string().regex(/^-?\d+(?:\.\d+)?$/), currency: z.string().regex(/^[A-Z]{3}$/)
}).strict();
const historyPage = z.object({ items: z.array(candidate), next: z.string().min(1).max(512).nullable() }).strict();
export interface EvidenceSource {
  allowed(actor: Principal, kind: 'document' | 'job', id: number, version?: string, field?: string): Promise<boolean>;
  readEvidence(actor: Principal, document: DocumentRef, page: number, field?: string): Promise<{
    document: DocumentRef; page: number; pageCount?:number; text: string; boxes: z.infer<typeof box>[];
  } | null>;
  original(actor: Principal, document: DocumentRef): Promise<{ document: DocumentRef; bytes: Uint8Array; mime: string } | null>;
  history(actor: Principal, jobId: number, limit: number, cursor?: string): Promise<z.infer<typeof historyPage> | null>;
}

const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
const missing = () => json({ code: 'not_found', message: '无法读取目标', requestId: null, retryable: false }, 404);

export function createEvidenceRoute(source: EvidenceSource) {
  return async (request: Request, actor: Principal) => {
    if (request.method !== 'GET') return missing();
    const url = new URL(request.url), q = url.searchParams;
    const validKeys = (...allowed: string[]) => [...q.keys()].every(k => allowed.includes(k) && q.getAll(k).length === 1);
    const history = /^\/api\/v1\/jobs\/([1-9]\d*)\/history$/.exec(url.pathname);
    if (history) {
      const jobId = Number(history[1]), size = q.get('limit') ?? '20', cursor = q.get('cursor') ?? undefined;
      if (!validKeys('limit', 'cursor') || !/^[1-9]\d*$/.test(size) || Number(size) > 100 || !Number.isSafeInteger(jobId)
        || cursor !== undefined && (!cursor || cursor.length > 512) || !await source.allowed(actor, 'job', jobId)) return missing();
      const page = historyPage.safeParse(await source.history(actor, jobId, Number(size), cursor));
      if (!page.success || page.data.items.length > Number(size) || page.data.items.some((item, i, items) => item.jobId !== jobId ||
        i > 0 && item.sequence <= items[i - 1]!.sequence) || !await source.allowed(actor, 'job', jobId)) return missing();
      return json(page.data);
    }
    const target = /^\/api\/v1\/documents\/([1-9]\d*)\/(?:pages\/([1-9]\d*)|original)$/.exec(url.pathname);
    if (!target) return missing();
    const documentId = Number(target[1]), version = q.get('version'), field = q.get('field') ?? undefined;
    if (!Number.isSafeInteger(documentId) || !version || version.length > 512 || !validKeys('field', 'version')
      || field !== undefined && (!target[2] || !OperationKey.safeParse(field).success)) return missing();
    const document = { id: documentId, version };
    const permitted = () => !request.signal.aborted && source.allowed(actor, 'document', documentId, version, field);
    const matches = (saved: DocumentRef) => saved.id === documentId && saved.version === version;
    if (!await permitted()) return missing();
    if (!target[2]) {
      const file = await source.original(actor, document);
      if (!file || !matches(file.document) || !['image/png', 'image/jpeg', 'application/pdf', 'text/markdown'].includes(file.mime)
        || !await permitted()) return missing();
      return new Response(Uint8Array.from(file.bytes), { headers: { 'Content-Type': file.mime, 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store' } });
    }
    const page = Number(target[2]);
    if (!Number.isSafeInteger(page)) return missing();
    const row = await source.readEvidence(actor, document, page, field);
    if (!row || row.page !== page || !matches(row.document) || typeof row.text !== 'string') return missing();
    const boxes = z.array(box).safeParse(row.boxes);
    if (!boxes.success || !await permitted()) return missing();
    if(row.pageCount!==undefined && (!Number.isSafeInteger(row.pageCount)||row.pageCount<page))return missing();
    return json({ page, version, pageCount:row.pageCount, text: row.text, boxes: boxes.data });
  };
}
