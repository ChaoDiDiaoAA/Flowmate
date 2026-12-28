import type { Principal } from '@flowmate/contracts';
import { parseDecimal, toDecimalString } from '../../../shared/src/decimal.ts';
import type { DbHandle, SqlDatabaseStore } from '../storage/database.ts';

type Original = { name: string; currency: string; invoice: string; tax: string; canDeliver: boolean };
type ItemLink = { workId:number; itemId:number; revision:number; decisionRef?:string };
type Job = { item?:ItemLink; jobId: number; workId: number | null; documentId: number; version: string };
export type LedgerFact = Job & Original & { candidate: { id: number; amount: string; accepted: boolean } | null };
export type LedgerItem = { item?:ItemLink; name:string; accepted:boolean; jobId: number; candidateId: number | null; invoice: string; tax: string; deliverable: string };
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
  // Use original face amounts for the chart. A changed candidate cannot change the invoice breakdown.
  const breakdown={waiting:0n,pending:0n,accepted:0n};
  let hasCredit=false;
  let invoice = 0n, tax = 0n, candidate = 0n, deliverable = 0n;
  for (const row of visible) {
    if (row.currency !== currency || workId !== undefined && row.workId !== workId
      || !row.name.toLowerCase().includes(query) || included.has(row.jobId)) continue;
    included.add(row.jobId);
    const face = amount(row.invoice,currency), vat = amount(row.tax,currency);
    const current = row.candidate ? amount(row.candidate.amount,currency) : 0n;
    const released = row.canDeliver && row.candidate?.accepted ? current : 0n;
    invoice += face; tax += vat; candidate += current; deliverable += released;
    if(face<0n)hasCredit=true;
    const accepted=!!row.candidate?.accepted;
    if(!row.candidate)breakdown.waiting+=face;
    else if(accepted)breakdown.accepted+=face;
    else breakdown.pending+=face;
    items.push({ item:row.item,name:row.name,accepted,jobId:row.jobId, candidateId:row.candidate?.id ?? null, invoice:format(face), tax:format(vat), deliverable:format(released) });
  }
  items.sort((a,b) => b.jobId - a.jobId);
  const totals: Totals = { currency,invoice:format(invoice),tax:format(tax),candidate:format(candidate),deliverable:format(deliverable) };
  const segments=Object.entries(breakdown).map(([state,value])=>({
    state, amount:format(value), percent:hasCredit||invoice<=0n?null:Number(value*10000n/invoice)/100,
  }));
  return { items, totals, distribution:{count:items.length,segments} };
}

/** The original amount and grant must come from the same authorized document version, never the edited candidate. */
export function createInvoiceLedger(database: Pick<DbHandle,'read'>,
  grant: (actor: Principal, job: Job, store: SqlDatabaseStore) => Original | null) {
  const rows = (actor: Principal) => database.read(store => {
    const facts: LedgerFact[] = [];
    const saved = store.db.query<Job & { itemId:number|null; workRevision:number|null; decision:string|null; currentId: number | null; total: string | null; accepted: number }, []>(`
      SELECT j.id AS jobId, i.work_id AS workId, d.id AS documentId, d.version,
        i.id AS itemId, CASE WHEN w.status='open' AND i.disposition='unresolved' THEN w.revision END AS workRevision,
        (SELECT e.operation_ref FROM business_events e WHERE e.job_id=j.id AND e.candidate_id=c.id AND e.document_id=d.id
           AND e.type='candidate_accepted' AND e.result='succeeded' ORDER BY e.id DESC LIMIT 1) AS decision,
        c.id AS currentId,json_extract(c.fields_json,'$.values.totalAmount.normalized') AS total,
        j.status='completed' AND j.accepted_candidate_id=c.id AND c.status='accepted' AND c.accepted_at IS NOT NULL
        AND EXISTS(SELECT 1 FROM business_events e WHERE e.job_id=j.id AND e.candidate_id=c.id
          AND e.document_id=d.id AND e.type='candidate_accepted') AS accepted
      FROM jobs j JOIN documents d ON d.id=j.document_id AND d.version=json_extract(j.input_json,'$.documentRef.version')
      LEFT JOIN invoice_work_items i ON i.job_id=j.id AND i.document_id=d.id AND i.document_version=d.version
      LEFT JOIN invoice_works w ON w.id=i.work_id
      LEFT JOIN invoice_candidates c ON c.id=j.current_candidate_id AND c.job_id=j.id AND c.status!='rejected'
      WHERE d.status='available' AND d.hidden_at IS NULL`).all();
    for (const { jobId,workId,documentId,version,currentId,total,accepted,itemId,workRevision,decision } of saved) {
      const identity = {jobId,workId,documentId,version};
      const source = grant(actor,identity,store);
      if (!source) continue;
      if (currentId !== null && total === null) throw Error('amount_unconfirmed');
      // Only expose the signed-in reviewer's own decision on an unresolved item.
      let item:ItemLink|undefined;
      if (workId && itemId && workRevision!==null && actor.roles.includes('reviewer')) {
        item={workId,itemId,revision:workRevision};
        if(accepted&&decision){
          try {
            const ref:unknown=JSON.parse(decision);
            if(Array.isArray(ref)&&ref.length===3&&ref[0]===actor.orgId&&ref[1]===actor.userId&&typeof ref[2]==='string')
              item.decisionRef=ref[2];
          } catch { /* Older local decisions do not have a Web receipt. */ }
        }
      }
      facts.push({ ...identity,...source,item,candidate:currentId === null ? null : {id:currentId,amount:total!,accepted:accepted === 1} });
    }
    return facts;
  });
  return { rows, summarize: async (actor: Principal, currency: string, workId?: number) =>
    summarize(await rows(actor),currency,workId) };
}
