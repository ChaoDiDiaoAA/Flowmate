import type { Principal } from '@flowmate/contracts';
import type { Citation } from '../../../../packages/contracts/src/answer-blocks.ts';
import { MembershipQuerySchema } from '../../../../packages/contracts/src/identity.ts';
import { replayAnswer } from '../../../../packages/core/src/memory/history.ts';
import { matchesAnswerSource } from '../../../../packages/core/src/context/service.ts';
import type { DatabaseCoordinator,SynchronousDatabaseExecutor as Db } from '../../../../packages/core/src/storage/write-coordinator.ts';
import { failure } from '../dispatch.ts';

type Target={folderId:number;sessionId:number}&({messageId:number}|{start:number;limit:number});
type Reader={
  database:Pick<DatabaseCoordinator,'read'>;
  /** Return the original branch in commit order after checking its entry owners. */
  read(db:Db,user:Principal,target:Target):{revision:number;items:readonly unknown[]}|null;
  source(db:Db,user:Principal,ref:Citation):Parameters<typeof matchesAnswerSource>[1];
};
const missing=()=>failure(404,'not_found');
const invalid=()=>failure(422,'input_invalid');
const reply=(body:unknown)=>Response.json(body,{headers:{'Cache-Control':'no-store'}});

export function createHistoryRoute(reader:Reader){
  const cursors=new Map<string,{scope:string;start:number}>();
  return async(request:Request,user:Principal)=>{
    const {pathname,searchParams}=new URL(request.url);
    const match=/^\/api\/v1\/me\/folders\/([1-9]\d*)\/sessions\/([1-9]\d*)\/messages(?:\/([1-9]\d*)\/sources\/([1-9]\d*))?$/.exec(pathname);
    if(request.method!=='GET'||!user.roles.length||!match)return missing();
    const [folderId,sessionId,messageId,sourceId]=match.slice(1).map(Number);
    const query=Object.fromEntries(searchParams);
    const parsed=MembershipQuerySchema.safeParse(query);
    if(!parsed.success||Object.keys(query).length!==searchParams.size||match[3]&&searchParams.size||
      match.slice(1).some(value=>value!==undefined&&!Number.isSafeInteger(Number(value))))return invalid();
    try{
      return await reader.database.read(({synchronous:db})=>{
        const owner=db.query(`SELECT 1 FROM scoped_folders f JOIN scoped_sessions b USING(org_id,user_id,folder_id)
          JOIN sessions s ON s.id=b.session_id WHERE f.org_id=? AND f.user_id=? AND f.id=? AND f.name IS NOT NULL
          AND s.id=? AND s.runtime_kind='agent_session' AND s.hidden_at IS NULL
          AND coalesce(json_extract(s.metadata_json,'$.delete_pending'),0)=0`).get(user.orgId,user.userId,folderId,sessionId);
        if(!owner)return missing();
        const {cursor,limit}=parsed.data;
        const position=cursor?cursors.get(cursor):undefined;
        if(cursor&&!position)return invalid();
        const start=position?.start??0;
        const history=reader.read(db,user,messageId?{folderId,sessionId,messageId}:{folderId,sessionId,start,limit:limit+1});
        if(!history)return missing();
        const scope=JSON.stringify([user.orgId,user.userId,user.roles,folderId,sessionId,history.revision]);
        if(cursor&&position?.scope!==scope)return invalid();
        const project=(row:unknown)=>replayAnswer(row,sessionId,ref=>matchesAnswerSource(ref,reader.source(db,user,ref)));
        if(messageId){
          const rows=history.items.filter(row=>row&&typeof row==='object'&&'messageId' in row&&row.messageId===messageId);
          if(rows.length!==1)return missing();
          const source=project(rows[0]).sourceRefs.find(ref=>ref.sourceId===sourceId);
          return source?reply({source}):missing();
        }
        const items=history.items.slice(0,limit).map(project);
        let next=null;
        if(limit<history.items.length){
          if(cursors.size>=2048)cursors.delete(cursors.keys().next().value!);
          next=crypto.randomUUID();
          cursors.set(next,{scope,start:start+limit});
        }
        return reply({items,next});
      });
    }catch{return failure(503,'history_unavailable');}
  };
}
