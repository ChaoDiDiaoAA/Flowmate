import type { Principal } from '@flowmate/contracts';
import { summarize, type LedgerFact } from '../../../../packages/core/src/jobs/invoice-ledger.ts';
import { failure } from '../dispatch.ts';

export function createLedgerRoute(read: (actor: Principal) => Promise<readonly LedgerFact[] | null>) {
  const cursors = new Map<string,{scope:string;before:number}>();
  return async (request: Request,actor: Principal) => {
    const url = new URL(request.url), params = url.searchParams;
    if (request.method !== 'GET' || url.pathname !== '/api/v1/ledger' || !actor.roles.includes('finance')) return failure(404,'not_found');
    const currency = params.get('currency'), work = params.get('workId'), search = params.get('q') ?? '';
    const limit = params.get('limit') ?? '20', cursor = params.get('cursor');
    const invalid = () => failure(422,'input_invalid');
    if (!currency || !/^[A-Z]{3}$/.test(currency) || !/^(?:[1-9]\d?|100)$/.test(limit)
      || work !== null && (!/^[1-9]\d*$/.test(work) || !Number.isSafeInteger(Number(work)))
      || new TextEncoder().encode(search).length > 22000
      || [...params.keys()].some(k => !['q','cursor','limit','currency','workId'].includes(k) || params.getAll(k).length !== 1)) return invalid();
    const scope = JSON.stringify([actor.orgId,actor.userId,currency,work,search]);
    const anchor = cursor === null ? null : cursors.get(cursor);
    if (cursor !== null && anchor?.scope !== scope) return invalid();
    try {
      const rows = await read(actor);
      if (!rows) return failure(404,'not_found');
      const { items,totals,distribution } = summarize(rows,currency,work === null ? undefined : Number(work),search);
      const page = anchor ? items.filter(i => i.jobId < anchor.before) : items;
      const visible = page.slice(0,Number(limit));
      let next: string | null = null;
      if (page.length > visible.length) {
        if (cursors.size >= 512) cursors.delete(cursors.keys().next().value!);
        next = crypto.randomUUID();
        cursors.set(next,{scope,before:visible.at(-1)!.jobId});
      }
      return Response.json({items:visible,totals,distribution,next},{headers:{'Cache-Control':'no-store'}});
    } catch (error) {
      return error instanceof Error && error.message === 'amount_unconfirmed'
        ? failure(409,'amount_unconfirmed') : failure(503,'unavailable');
    }
  };
}
