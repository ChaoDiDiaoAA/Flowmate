import {z} from 'zod';
import {OperationKey,type Principal} from '@flowmate/contracts';
import {CitationSchema,type Citation} from '../../../../packages/contracts/src/answer-blocks.ts';
import {MembershipQuerySchema} from '../../../../packages/contracts/src/identity.ts';
import {verifiedCitation} from '../../../../packages/core/src/research/semantic-review.ts';
import type {DatabaseCoordinator,SynchronousDatabaseExecutor as Db} from '../../../../packages/core/src/storage/write-coordinator.ts';
import {failure} from '../dispatch.ts';

const id=z.number().int().positive().safe();
const decision=z.object({verdict:z.enum(['approve','reject']),reason:z.string().trim().min(1).max(256)}).strict();
const format=z.enum(['pdf','markdown']);
type Claim={text:string;callId:string;citations:(Citation & {quote:string})[]};
type Saved={researchId:number;planId:number;reportId:number;revision:number;verified:boolean;full:boolean;claims:Claim[]};
type Port={
  database:DatabaseCoordinator;
  /** Return only snapshots authorized for this subject, with the original review result. */
  list(db:Db,user:Principal,researchId:number):Saved[];
  allowClaim(db:Db,user:Principal,claim:Claim,report:Saved):boolean;
  source(db:Db,user:Principal,ref:Citation):Parameters<typeof verifiedCitation>[1];
  artifact(db:Db,user:Principal,report:{reportId:number;revision:number;planId:number},kind:z.infer<typeof format>):
    {researchId:number;reportId:number;revision:number;planId:number;bytes:Uint8Array<ArrayBuffer>}|null;
};
export function installReportReviews(db:Pick<Db,'exec'>){
  db.exec(`CREATE TABLE IF NOT EXISTS research_report_reviews(
    org_id TEXT NOT NULL,user_id TEXT NOT NULL,request_id TEXT NOT NULL,intent TEXT NOT NULL,
    research INTEGER NOT NULL,report INTEGER NOT NULL,plan INTEGER NOT NULL,revision INTEGER NOT NULL,
    state TEXT NOT NULL CHECK(state IN ('approved','rejected')),PRIMARY KEY(org_id,user_id,request_id),
    UNIQUE(org_id,research,report,plan,revision)
  ) STRICT`);
}
const invalid=()=>failure(422,'input_invalid');
const missing=()=>failure(404,'not_found');
const reply=(data:unknown,revision?:number)=>Response.json(data,{headers:{'Cache-Control':'no-store',...(revision?{ETag:'"'+revision+'"'}:{})}});

export function createReportRoute(port:Port){
  const positions=new Map<string,{owner:string;before:number}>();
  return async(request:Request,user:Principal)=>{
    const {pathname,searchParams}=new URL(request.url);
    const match=/^\/api\/v1\/research\/([1-9]\d*)\/reports(?:\/([1-9]\d*)(?:\/(content|review))?)?$/.exec(pathname);
    if(!match||!user.roles.length||request.method!==(match[3]==='review'?'POST':'GET'))return missing();
    try{
      const research=id.parse(Number(match[1]));
      const reportId=match[2]?id.parse(Number(match[2])):null;
      const owner=JSON.stringify([user.orgId,user.userId,user.roles,research]);
      function view(db:Db,saved:Saved){
        const key=[user.orgId,research,saved.reportId,saved.planId,saved.revision] as const;
        const previous=db.query<{state:'approved'|'rejected'}>(`SELECT state FROM research_report_reviews
          WHERE org_id=? AND research=? AND report=? AND plan=? AND revision=?`).get(...key);
        const visible=saved.claims.filter(claim=>port.allowClaim(db,user,claim,saved));
        const claims=visible.flatMap(claim=>{
          if(!claim.citations.length||!claim.citations.every(ref=>CitationSchema.safeParse(ref).success&&
            verifiedCitation(ref,port.source(db,user,ref))))return [];
          return [{text:claim.text,callId:claim.callId,citations:claim.citations.map(ref=>CitationSchema.parse(ref))}];
        });
        const complete=saved.verified&&claims.length>0&&claims.length===visible.length&&(!saved.full||visible.length===saved.claims.length);
        let state=previous?.state??'pending';
        if(!complete&&state!=='rejected')state='partial';
        const report={reportId:saved.reportId,planId:saved.planId,revision:saved.revision+Number(!!previous),state};
        return {report,claims,key,previous};
      }
      if(!reportId){
        const raw=Object.fromEntries(searchParams);
        if(Object.keys(raw).length!==searchParams.size)return invalid();
        const {cursor,limit}=MembershipQuerySchema.parse(raw);
        const position=cursor?positions.get(cursor):undefined;
        if(cursor&&position?.owner!==owner)return invalid();
        return await port.database.read(({synchronous:db})=>{
          const rows=port.list(db,user,research).filter(row=>row.researchId===research&&(!position||row.reportId<position.before))
            .sort((a,b)=>b.reportId-a.reportId);
          const items=rows.slice(0,limit).map(row=>view(db,row).report);
          let next=null;
          if(rows.length>limit){
            next=crypto.randomUUID();
            if(positions.size>=2048)positions.delete(positions.keys().next().value!);
            positions.set(next,{owner,before:items.at(-1)!.reportId});
          }
          return reply({items,next});
        });
      }
      const load=(db:Db)=>port.list(db,user,research).find(row=>row.researchId===research&&row.reportId===reportId);
      if(match[3]==='content'){
        if(searchParams.size!==1)return invalid();
        const kind=format.parse(searchParams.get('format'));
        return await port.database.read(({synchronous:db})=>{
          const saved=load(db);
          if(!saved?.full)return missing();
          const {report}=view(db,saved);
          if(report.state!=='approved')return missing();
          const file=port.artifact(db,user,report,kind);
          if(!file||file.researchId!==research||file.planId!==report.planId||file.reportId!==reportId||file.revision!==report.revision)return missing();
          return new Response(file.bytes,{headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff',
            'Content-Disposition':'attachment','Content-Type':kind==='pdf'?'application/pdf':'text/markdown; charset=utf-8'}});
        });
      }
      if(searchParams.size)return invalid();
      if(!match[3])return await port.database.read(({synchronous:db})=>{
        const saved=load(db);
        if(!saved)return missing();
        const {report,claims}=view(db,saved);
        return reply({report,claims},report.revision);
      });
      if(!user.roles.includes('researcher'))return missing();
      const tag=request.headers.get('If-Match');
      if(!tag)return failure(428,'revision_required');
      if(!/^"[1-9]\d*"$/.test(tag)||!Number.isSafeInteger(Number(tag.slice(1,-1)))||request.headers.get('Content-Type')?.split(';')[0]!=='application/json')return invalid();
      const key=OperationKey.parse(request.headers.get('Idempotency-Key'));
      const change=decision.parse(await request.json());
      const intent=JSON.stringify({research,reportId,tag,change});
      return await port.database.transaction(({synchronous:db})=>{
        const saved=load(db);
        if(!saved?.full)return missing();
        const current=view(db,saved);
        const prior=db.query<{intent:string;revision:number;plan:number}>(`SELECT intent,revision,plan FROM research_report_reviews
          WHERE org_id=? AND user_id=? AND request_id=?`).get(user.orgId,user.userId,key);
        if(prior){
          if(prior.intent!==intent||prior.revision!==saved.revision||prior.plan!==saved.planId)return failure(409,'intent_conflict');
          return reply({report:current.report},current.report.revision);
        }
        if(tag!=='"'+current.report.revision+'"')return failure(412,'stale_revision');
        if(current.previous||current.report.state==='partial'&&change.verdict==='approve')return failure(409,'state_conflict');
        db.query('INSERT INTO research_report_reviews VALUES(?,?,?,?,?,?,?,?,?)').run(user.orgId,user.userId,key,intent,
          ...current.key.slice(1),change.verdict==='approve'?'approved':'rejected');
        const report=view(db,saved).report;
        return reply({report},report.revision);
      });
    }catch(error){
      if(error instanceof SyntaxError||error instanceof z.ZodError)return invalid();
      return failure(503,'report_unavailable');
    }
  };
}
