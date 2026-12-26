import type { Principal } from '@flowmate/contracts';
import { MembershipQuerySchema } from '../../../../packages/contracts/src/identity.ts';
import { projectActivity, type ActivitySnapshot } from '../../../../packages/core/src/personal-agent/timeline.ts';
import { failure } from '../dispatch.ts';
import { z } from 'zod';

const states={requested:'running',running:'running',succeeded:'done',failed:'failed',cancelled:'failed'} as const;
const id=z.string().regex(/^[1-9]\d*$/).transform(Number).pipe(z.number().int().safe());
const activityQuery=MembershipQuerySchema.extend({todoId:id.optional(),workId:id.optional()});

export function createTimelineRoute(read:(user:Principal,runId?:number)=>ActivitySnapshot|null){
  const positions=new Map<string,{scope:string,eventId:number}>();
  return (request:Request,user:Principal)=>{
    const {pathname,searchParams}=new URL(request.url);
    const run=/^\/api\/v1\/runs\/(\d+)\/timeline$/.exec(pathname);
    const missing=()=>failure(404,'not_found');
    const invalid=()=>failure(422,'input_invalid');
    if(request.method!=='GET'||(!run&&pathname!=='/api/v1/activity'))return missing();
    const query=Object.fromEntries(searchParams);
    if(Object.keys(query).length!==searchParams.size||run&&('todoId' in query||'workId' in query))return invalid();
    const parsed=activityQuery.safeParse(query);
    if(!parsed.success||run&&!id.safeParse(run[1]).success)return invalid();
    const runId=run?Number(run[1]):undefined;
    const {todoId,workId,limit,cursor}=parsed.data;
    try{
      const snapshot=read(user,runId);
      if(!snapshot)return missing();
      const scope=JSON.stringify([user.orgId,user.userId,snapshot.finance,runId,todoId,workId]);
      const position=cursor?positions.get(cursor):undefined;
      if(cursor&&position?.scope!==scope)return invalid();
      const visible=(row:{orgId:string,ownerId:string})=>row.orgId===user.orgId&&(snapshot.finance||row.ownerId===user.userId);
      const timing=runId?snapshot.timings.find(row=>row.runId===runId&&visible(row)):undefined;
      if(runId&&!timing)return missing();
      const rows=projectActivity(snapshot.records.filter(row=>visible(row)&&(!runId||row.runId===runId&&row.ownerId===timing?.ownerId)
        &&(!todoId||row.todoId===todoId)&&(!workId||row.workId===workId)),!!runId);
      const start=position?rows.findIndex(row=>row.eventId===position.eventId)+1:0;
      if(position&&!start)return invalid();
      const page=rows.slice(start,start+limit);
      let next=null;
      if(start+limit<rows.length){
        next=crypto.randomUUID();
        if(positions.size>=2048)positions.delete(positions.keys().next().value!);
        positions.set(next,{scope,eventId:page.at(-1)!.eventId});
      }
      const data=timing?{items:page.map(row=>({
        callId:String(row.toolCallId),tool:snapshot.finance?row.toolName:'progress',
        state:states[row.status],
        elapsedMs:row.elapsedMs,input:null,output:null,
      })),modelMs:timing.modelMs,waitMs:timing.waitMs,next}
      :{items:page.map(row=>({eventId:row.eventId,runId:row.runId,sequence:row.sequence,occurredAt:row.occurredAt,
        label:snapshot.finance?`待办 ${row.todoId} · 发票 ${row.documentId} · ${row.actorId} · 调用 ${row.toolCallId}`:row.progress})),next};
      return Response.json(data,{headers:{'Cache-Control':'no-store'}});
    }catch{return failure(503,'storage_read_failed');}
  };
}
