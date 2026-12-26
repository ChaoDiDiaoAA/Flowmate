import type { Principal } from '@flowmate/contracts';
import { parseDecimal, toDecimalString } from '../../../shared/src/decimal.ts';
import type { DbHandle, SqlDatabaseStore } from '../storage/database.ts';

type Original = { name: string; currency: string; invoice: string; tax: string; canDeliver: boolean };
type Job = { jobId: number; workId: number | null; documentId: number; version: string };
export type LedgerFact = Job & Original & { candidate: { id: number; amount: string; accepted: boolean } | null };
export type LedgerItem = { jobId: number; candidateId: number | null; invoice: string; tax: string; deliverable: string };
export type Totals = { currency:string; invoice:string; tax:string; candidate:string; deliverable:string };

function amount(value: string, currency: string) {
  const n = parseDecimal(value);
  if (!n || currency === 'CNY' && n.scale > 2) throw Error('amount_unconfirmed');
  return n.coefficient * 10n ** BigInt(6 - n.scale);
}

export function summarize(visible: readonly LedgerFact[], currency: string, workId?: number, search = '') {
  const items: LedgerItem[] = [];
  const included = new Set<number>();
  const query = search.trim().toLowerCase();
  const format = (coefficient: bigint) => {
    const raw = toDecimalString({ coefficient,scale:6 });
    if (currency !== 'CNY') return raw;
    const [whole,fraction = ''] = raw.split('.');
    return whole + '.' + fraction.padEnd(2,'0');
  };
  let invoice = 0n, tax = 0n, candidate = 0n, deliverable = 0n;
  for (const row of visible) {
    if (row.currency !== currency || workId !== undefined && row.workId !== workId
      || !row.name.toLowerCase().includes(query) || included.has(row.jobId)) continue;
    included.add(row.jobId);
    const face = amount(row.invoice,currency), vat = amount(row.tax,currency);
    const current = row.candidate ? amount(row.candidate.amount,currency) : 0n;
    const released = row.canDeliver && row.candidate?.accepted ? current : 0n;
    invoice += face; tax += vat; candidate += current; deliverable += released;
    items.push({ jobId:row.jobId, candidateId:row.candidate?.id ?? null, invoice:format(face), tax:format(vat), deliverable:format(released) });
  }
  items.sort((a,b) => b.jobId - a.jobId);
  const totals: Totals = { currency,invoice:format(invoice),tax:format(tax),candidate:format(candidate),deliverable:format(deliverable) };
  return { items, totals };
}

/** The original amount and grant must come from the same authorized document version, never the edited candidate. */
export function createInvoiceLedger(database: Pick<DbHandle,'read'>,
  grant: (actor: Principal, job: Job, store: SqlDatabaseStore) => Original | null) {
  const rows = (actor: Principal) => database.read(store => {
    const facts: LedgerFact[] = [];
    const saved = store.db.query<Job & { currentId: number | null; total: string | null; accepted: number }, []>(`
      SELECT j.id AS jobId, i.work_id AS workId, d.id AS documentId, d.version,
        c.id AS currentId,json_extract(c.fields_json,'$.values.totalAmount.normalized') AS total,
        j.status='completed' AND j.accepted_candidate_id=c.id AND c.status='accepted' AND c.accepted_at IS NOT NULL
        AND EXISTS(SELECT 1 FROM business_events e WHERE e.job_id=j.id AND e.candidate_id=c.id
          AND e.document_id=d.id AND e.type='candidate_accepted') AS accepted
      FROM jobs j JOIN documents d ON d.id=j.document_id AND d.version=json_extract(j.input_json,'$.documentRef.version')
      LEFT JOIN invoice_work_items i ON i.job_id=j.id AND i.document_id=d.id AND i.document_version=d.version
      LEFT JOIN invoice_candidates c ON c.id=j.current_candidate_id AND c.job_id=j.id AND c.status!='rejected'
      WHERE d.status='available' AND d.hidden_at IS NULL`).all();
    for (const { jobId,workId,documentId,version,currentId,total,accepted } of saved) {
      const identity = {jobId,workId,documentId,version};
      const source = grant(actor,identity,store);
      if (!source) continue;
      if (currentId !== null && total === null) throw Error('amount_unconfirmed');
      facts.push({ ...identity,...source,candidate:currentId === null ? null : {id:currentId,amount:total!,accepted:accepted === 1} });
    }
    return facts;
  });
  return { rows, summarize: async (actor: Principal, currency: string, workId?: number) =>
    summarize(await rows(actor),currency,workId) };
}
