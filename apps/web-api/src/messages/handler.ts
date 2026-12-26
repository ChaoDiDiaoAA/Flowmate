import {z} from 'zod';
import {OperationKey,SessionInputAcceptedSchema,type Principal,type SessionInputAccepted} from '@flowmate/contracts';
import {bindMessage,MessageError,type BoundInput,type MessageAddress} from '../../../../packages/core/src/sessions/input-ledger.ts';
import type {DatabaseCoordinator,SynchronousDatabaseExecutor as Database} from '../../../../packages/core/src/storage/write-coordinator.ts';
import {failure} from '../dispatch.ts';

const id=z.number().int().positive().safe();
const post=z.object({clientMessageId:OperationKey,text:z.string().min(1).max(22000).refine(v=>!!v.trim())}).strict();
const envelope=z.object({folderId:id,sessionId:id,runId:id,sequence:id,kind:z.enum(['delta','tool','done']),text:z.string().max(262144)}).strict();
type Run=MessageAddress&{runId:number};
type Port={
  database:Pick<DatabaseCoordinator,'transaction'|'read'>;
  authorized(db:Database,user:Principal,target:MessageAddress,write:boolean):boolean;
  admit(input:BoundInput,user:Principal):Promise<SessionInputAccepted>;
  query(input:BoundInput,user:Principal):Promise<SessionInputAccepted|null>;
  events(input:Run,after:number,signal:AbortSignal):AsyncIterable<z.infer<typeof envelope>>;
};
const missing=()=>failure(404,'not_found');
const reply=(data:unknown,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}});

export function createMessages(port:Port){
  return async function handle(request:Request,actor:Principal){
    const url=new URL(request.url);
    const path=/^\/api\/v1\/me\/folders\/([1-9]\d*)\/sessions\/([1-9]\d*)\/(messages|inputs\/([^/]+)|runs\/([1-9]\d*)\/events)$/.exec(url.pathname);
    if(!path||!actor.roles.length||request.method!==(path[3]==='messages'?'POST':'GET'))return missing();
    try{
      const folderId=id.parse(Number(path[1])),sessionId=id.parse(Number(path[2])),target={folderId,sessionId};
      function guard(db:Database,write=false){
        if(!port.authorized(db,actor,target,write))throw new MessageError(404,'not_found');
      }
      if(path[5]){
        const runId=id.parse(Number(path[5]));
        const cursor=url.searchParams.get('after')??'0';
        if(!/^(0|[1-9]\d*)$/.test(cursor)||url.searchParams.size>1||[...url.searchParams.keys()].some(k=>k!=='after')||
            !Number.isSafeInteger(Number(cursor)))return failure(422,'input_invalid');
        const allowed=()=>port.database.read(({synchronous:db})=>{
          guard(db);
          const saved=db.query<{key:string}>(`SELECT request_id AS key FROM scoped_folder_requests
            WHERE org_id=? AND user_id=? AND json_extract(receipt,'$.accepted.runId')=?
              AND json_extract(receipt,'$.accepted.sessionId')=?`).get(actor.orgId,actor.userId,runId,sessionId);
          return !!saved&&!!bindMessage(db,actor,target,saved.key);
        });
        if(!await allowed())return missing();
        const controller=new AbortController(),signal=AbortSignal.any([request.signal,controller.signal]);
        let sequence=Number(cursor);
        const stream=port.events({...target,runId},sequence,signal)[Symbol.asyncIterator]();
        const encoder=new TextEncoder();
        function stop(){controller.abort();void stream.return?.().catch(()=>{});}
        return new Response(new ReadableStream<Uint8Array>({
          async pull(out){
            try{
              if(signal.aborted||!await allowed()){stop();out.close();return;}
              const row=await stream.next();
              if(row.done||signal.aborted||!await allowed()){stop();out.close();return;}
              const value=envelope.parse(row.value);
              if(value.sessionId!==sessionId||value.folderId!==folderId||value.runId!==runId||value.sequence!==sequence+1){
                stop();out.close();return;
              }
              sequence=value.sequence;
              out.enqueue(encoder.encode('id: '+sequence+'\ndata: '+JSON.stringify(value)+'\n\n'));
              if(value.kind==='done'){stop();out.close();}
            }catch{stop();out.close();}
          },
          cancel:stop,
        },{highWaterMark:0}),{headers:{'Content-Type':'text/event-stream','Cache-Control':'no-store','X-Accel-Buffering':'no'}});
      }
      if(url.search)return failure(422,'input_invalid');
      const writing=request.method==='POST';
      if(writing&&request.headers.get('Content-Type')?.split(';')[0]!=='application/json')return failure(422,'input_invalid');
      const input=writing?post.parse(await request.json()):null;
      const key=OperationKey.parse(writing?request.headers.get('Idempotency-Key'):decodeURIComponent(path[4]!));
      if(input&&input.clientMessageId!==key)return failure(409,'intent_conflict');
      const bound=await port.database.transaction(({synchronous:db})=>{
        guard(db,writing);
        return bindMessage(db,actor,target,key,input?.text);
      });
      if(!bound)return reply({accepted:null});
      const result=bound.fresh?await port.admit(bound.input,actor):await port.query(bound.input,actor);
      if(!result)return writing?failure(503,'input_unknown'):reply({accepted:null});
      const accepted=SessionInputAcceptedSchema.parse(result);
      if(accepted.sessionId!==sessionId)return missing();
      await port.database.transaction(({synchronous:db})=>{
        guard(db);
        const current=bindMessage(db,actor,target,key);
        if(current?.input.clientSequence!==bound.input.clientSequence)throw new MessageError(404,'not_found');
        const prior=db.query<{receipt:string}>('SELECT receipt FROM scoped_folder_requests WHERE org_id=? AND user_id=? AND request_id=?')
          .get(actor.orgId,actor.userId,key);
        if(!prior)throw new MessageError(404,'not_found');
        const existing=JSON.parse(prior.receipt).accepted;
        if(existing){
          if(existing.inputId!==accepted.inputId||existing.runId!==accepted.runId||existing.sessionId!==sessionId)
            throw new MessageError(409,'intent_conflict');
          return;
        }
        const change=db.query(`UPDATE scoped_folder_requests SET receipt=json_set(receipt,'$.accepted',json(?))
          WHERE org_id=? AND user_id=? AND request_id=? AND json_extract(receipt,'$.accepted') IS NULL`)
          .run(JSON.stringify(accepted),actor.orgId,actor.userId,key);
        if(change.changes!==1)throw new MessageError(409,'intent_conflict');
      });
      return writing?reply(accepted,202):reply({accepted});
    }catch(error){
      if(error instanceof MessageError)return failure(error.status,error.message);
      if(error instanceof z.ZodError||error instanceof SyntaxError||error instanceof URIError)return failure(422,'input_invalid');
      return failure(503,'input_unknown');
    }
  };
}
