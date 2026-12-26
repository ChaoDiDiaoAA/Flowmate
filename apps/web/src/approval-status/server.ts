import type { Principal } from '@flowmate/contracts';
import type { DbHandle } from '../../../../packages/core/src/storage/database.ts';
import { readApprovalStatuses } from '../../../../packages/core/src/personal-agent/approval-wait.ts';
import { failure } from '../../../web-api/src/dispatch.ts';

type Reader = Pick<DbHandle,'read'>;
type Cursor = { user:string; org:string; workId:number; before:Parameters<typeof readApprovalStatuses>[3] };

/** Server entry only. Resolve the original authorized store on every read, including pagination. */
export function createApprovalStatusRoute(resolve:(actor:Principal,workId:number)=>Promise<Reader|null>,
  now=()=>new Date().toISOString()) {
  const pages=new WeakMap<Reader,Map<string,Cursor>>();
  return async (request:Request,actor:Principal) => {
    const {pathname,searchParams:q}=new URL(request.url);
    const path=/^\/api\/v1\/works\/([1-9]\d*)\/approvals$/.exec(pathname);
    if (request.method!=='GET' || !path || !actor.roles.includes('finance')) return failure(404,'not_found');
    const workId=Number(path[1]), size=q.get('limit')??'20', key=q.get('cursor');
    if (!Number.isSafeInteger(workId) || !/^[1-9]\d*$/.test(size) || Number(size)>100 ||
      [...q.keys()].some(k=>!['limit','cursor'].includes(k) || q.getAll(k).length!==1)) return failure(422,'input_invalid');
    try {
      const db=await resolve(actor,workId);
      if (!db) return failure(404,'not_found');
      const cursors=pages.get(db) ?? new Map<string,Cursor>();
      const page=key===null ? undefined : cursors.get(key);
      if (key!==null && (!page || page.workId!==workId ||
        page.user!==actor.userId || page.org!==actor.orgId)) return failure(422,'input_invalid');
      const rows=await db.read(s=>readApprovalStatuses(s.db,workId,Number(size),page?.before,now()));
      let next:string|null=null;
      if (rows.length>Number(size)) {
        rows.pop();
        next=crypto.randomUUID();
        if (cursors.size>=512) cursors.delete(cursors.keys().next().value!);
        cursors.set(next,{user:actor.userId,org:actor.orgId,workId,before:rows.at(-1)});
        pages.set(db,cursors);
      }
      return Response.json({items:rows.map(({kind,attemptId,actionId,state})=>({kind,attemptId,actionId,state})),next},
        {headers:{'Cache-Control':'no-store'}});
    } catch { return failure(503,'unavailable'); }
  };
}
