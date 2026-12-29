import {z} from 'zod';
import {OperationKey,type AgentPort,type Principal} from '@flowmate/contracts';
import {normalizeSessionTitle} from '../../../../packages/contracts/src/session-title.ts';
import {createDirectorySession} from '../../../../packages/core/src/sessions/service.ts';
import {createSessionRepository} from '../../../../packages/core/src/storage/repositories.ts';
import type {DatabaseCoordinator,SynchronousDatabaseExecutor as Database} from '../../../../packages/core/src/storage/write-coordinator.ts';
import {failure} from '../dispatch.ts';

const id=z.number().int().positive().safe();
const title=z.string().trim().refine(value=>normalizeSessionTitle(value)!==null);
const documentRef=z.object({id,version:z.string().min(1).max(256)}).strict();
type Original=z.infer<typeof documentRef>;
const create=z.object({title,document:documentRef.optional(),referenceIds:z.array(id).max(100).refine(ids=>new Set(ids).size===ids.length).default([])}).strict();
const patch=z.object({title:title.optional(),archived:z.boolean().optional(),document:documentRef.optional()})
  .strict().refine(value=>value.document?Object.keys(value).length===1:Object.keys(value).length>0);
const branch=z.object({title,messageId:id}).strict();
type Options={
  database:Pick<DatabaseCoordinator,'transaction'|'read'>;
  agent:AgentPort;
  reference(db:Database,actor:Principal,id:number):{revision:number;ticket:string}|null;
  // Use the same object grant as the personal material list, including revocation.
  allowedMaterial?(actor:Principal,todoId:number|undefined,documentId:number):boolean;
  invalidate(db:Database,sessionId:number):void;
};
type Row={native:string;sessionId:number;title:string;status:'active'|'archived';updatedAt:string;rev:number};
class Rejected extends Error {constructor(readonly status:number,code:string){super(code);}}
function denied():never{throw new Rejected(404,'not_found');}
const reply=(data:unknown,status=200)=>status===204?new Response(null,{status}):
  Response.json(data,{status,headers:{'Cache-Control':'no-store'}});

export function createFolderSessions(options:Options){
  return async function handle(request:Request,actor:Principal){
    const url=new URL(request.url);
    const path=/^\/api\/v1\/me\/folders\/([1-9]\d*)\/sessions(?:\/([1-9]\d*)(\/branches)?)?$/.exec(url.pathname);
    const method=request.method;
    if(!path||!actor.roles.length)return failure(404,'not_found');
    const {orgId,userId}=actor;
    try{
      const folderId=id.parse(Number(path[1])),sessionId=path[2]?id.parse(Number(path[2])):null;
      const methods=sessionId?['GET','PATCH','DELETE']:['GET','POST'];
      if(path[3]?method!=='POST':!methods.includes(method))denied();
      const query=url.searchParams;
      if((sessionId||method!=='GET')&&url.search || [...query.keys()].some(k=>!['q','limit','cursor','archived'].includes(k)||query.getAll(k).length!==1))
        return failure(422,'input_invalid');
      const limit=id.max(100).parse(Number(query.get('limit')??20));
      const before=id.parse(Number(query.get('cursor')??Number.MAX_SAFE_INTEGER));
      const keyword=z.string().max(120).parse(query.get('q')??'').trim().toLowerCase();
      const archived=z.enum(['true','false']).parse(query.get('archived')??'false')==='true';
      const key=method==='GET'?null:OperationKey.parse(request.headers.get('Idempotency-Key'));
      const revision=sessionId&&key?Number(/^"([1-9]\d*)"$/.exec(request.headers.get('If-Match')??'')?.[1]):null;
      if(revision!==null&&!Number.isSafeInteger(revision))return failure(412,'stale_revision');
      const raw=key&&method!=='DELETE'?await request.json():null;
      if(method==='DELETE'&&request.body)return failure(422,'input_invalid');
      const change=method==='PATCH'?patch.parse(raw):undefined;
      const fresh=method==='POST'&&!sessionId?create.parse(raw):undefined;
      const fork=path[3]?branch.parse(raw):undefined;
      const intent=JSON.stringify({method,sessionId,revision,change,fresh,fork});
      const execute=({synchronous:db}:{synchronous:Database})=>{
        const folder=db.query<{folder_id:string},[string,string,number]>(
          'SELECT folder_id FROM scoped_folders WHERE org_id=? AND user_id=? AND id=? AND name IS NOT NULL').get(orgId,userId,folderId);
        if(!folder)return denied();
        const scope=[orgId,userId,folder.folder_id] as const;
        // Read receipt revisions and material bindings once per directory, not once per search hit.
        const base=`WITH revisions AS (
          SELECT json_extract(receipt,'$.directoryNative') AS native,max(json_extract(receipt,'$.directoryRev')) AS rev
          FROM scoped_folder_requests WHERE org_id=? AND user_id=? AND folder_id=? GROUP BY native)
          SELECT s.id sessionId,s.title,s.status,s.updated_at updatedAt,s.native_session_id AS native,coalesce(r.rev,1) rev
          FROM scoped_sessions b JOIN sessions s ON s.id=b.session_id LEFT JOIN revisions r ON r.native=s.native_session_id
          WHERE b.org_id=? AND b.user_id=? AND b.folder_id=? AND s.runtime_kind='agent_session' AND s.hidden_at IS NULL
          AND coalesce(json_extract(s.metadata_json,'$.delete_pending'),0)=0`;
        const get=(target:number)=>db.query<Row>(base+' AND s.id=?').get(...scope,...scope,target)??denied();
        const bindings=new Map<number,{object_id:number;revision:number}[]>();
        for(const row of db.query<{session_id:number;object_id:number;revision:number}>(
          "SELECT session_id,object_id,revision FROM scoped_references WHERE org_id=? AND user_id=? AND folder_id=? AND kind='source' ORDER BY object_id"
        ).all(...scope)){
          const list=bindings.get(row.session_id)??[];
          list.push(row);
          bindings.set(row.session_id,list);
        }
        const refs=(target:number)=>(bindings.get(target)??[]).map(row=>{
          const source=options.reference(db,actor,row.object_id);
          return source?.revision===row.revision?{...source,id:row.object_id}:null;
        });
        // Source references and registered originals have independent identifiers.
        const permitted=(doc:Original)=>{
          if(!options.allowedMaterial)return false;
          const row=db.query<{todo:number|null}>(`SELECT todo FROM material_intake WHERE id=? AND version=?
            AND org=? AND user=? AND hidden=0 AND state='ready'`).get(doc.id,doc.version,orgId,userId);
          return !!row && options.allowedMaterial(actor,row.todo??undefined,doc.id);
        };
        const originals=new Map<number,Original[]>();
        const installed=db.query("SELECT 1 FROM sqlite_master WHERE type='table' AND name='session_materials'").get();
        const restricted=new Set<number>();
        if(installed)for(const row of db.query<Original & {sessionId:number;visible:number|null;todo:number|null}>(`
          SELECT m.session_id sessionId,m.document_id id,m.version,d.id visible,d.todo
          FROM session_materials m JOIN scoped_sessions b ON m.session_id=b.session_id
          LEFT JOIN material_intake d ON d.id=m.document_id AND d.version=m.version AND d.org=b.org_id AND d.user=b.user_id
            AND d.hidden=0 AND d.state='ready'
          WHERE b.org_id=? AND b.user_id=? AND b.folder_id=? ORDER BY m.document_id`).all(...scope)){
          if(!row.visible||!options.allowedMaterial?.(actor,row.todo??undefined,row.id))restricted.add(row.sessionId);
          const list=originals.get(row.sessionId)??[];
          list.push({id:row.id,version:row.version});
          originals.set(row.sessionId,list);
        }
        const allowed=(target:number)=>!restricted.has(target);
        const project=(row:Row)=>({sessionId:row.sessionId,title:row.title,updatedAt:row.updatedAt,rev:row.rev,archived:row.status==='archived'});
        if(!key&&!sessionId){
          const items=[];
          for(const row of db.query<Row>(base+' AND s.status=? AND s.id<? ORDER BY s.id DESC').all(...scope,...scope,archived?'archived':'active',before)){
            const sources=refs(row.sessionId);
            if(sources.includes(null)||!allowed(row.sessionId))continue;
            if(row.title.toLowerCase().includes(keyword)||sources.some(v=>v?.ticket.toLowerCase().includes(keyword)))items.push(project(row));
            if(items.length>limit)break;
          }
          return reply({items:items.slice(0,limit),next:items.length>limit?String(items[limit-1]!.sessionId):null});
        }
        const prior=key&&db.query<{intent:string;receipt:string;folder_id:string}>(
          'SELECT intent,receipt,folder_id FROM scoped_folder_requests WHERE org_id=? AND user_id=? AND request_id=?').get(orgId,userId,key);
        if(prior){
          if(prior.intent!==intent||prior.folder_id!==folder.folder_id)throw new Rejected(409,'intent_conflict');
          const saved=JSON.parse(prior.receipt);
          if(saved.status!==204&&(get(saved.directorySession).native!==saved.directoryNative||refs(saved.directorySession).includes(null)||!allowed(saved.directorySession)))denied();
          return reply(saved.body,saved.status);
        }
        const current=sessionId?get(sessionId):null;
        const sources=current?refs(current.sessionId):[];
        if(sources.includes(null)||current&&!allowed(current.sessionId))return denied();
        const document=fresh?.document??change?.document;
        if(document&&(!permitted(document)||current?.status==='archived'))return denied();
        const attached=current?originals.get(current.sessionId)??[]:[];
        if(!key&&current)return reply({session:project(current),provider:'native',referenceIds:sources.map(v=>v!.id),...(attached.length?{documents:attached}:{})});
        if(current&&current.rev!==revision)throw new Rejected(412,'stale_revision');
        const at=new Date().toISOString();
        const sessions=createSessionRepository(db);
        let target:number,rev:number,status:number,body:unknown;
        if(fresh||fork){
          const refsToBind=fresh?fresh.referenceIds.map(id=>({id,revision:options.reference(db,actor,id)?.revision??denied()})):sources;
          target=createDirectorySession(db,options.agent,(fresh??fork)!.title,at,fork?{sessionId:sessionId!,messageId:fork.messageId}:undefined);
          db.query('INSERT INTO scoped_sessions VALUES(?,?,?,?)').run(...scope,target);
          for(const source of refsToBind)db.query("INSERT INTO scoped_references VALUES(?,?,?,?,'source',?,?)").run(...scope,target,source!.id,source!.revision);
          rev=1;status=201;
          body=fork?{sessionId:target,parentSessionId:sessionId,rev}:{sessionId:target,rev,provider:'native',messages:[]};
        }else{
          if(!current)return denied();
          target=current.sessionId;rev=current.rev+1;
          if(change){
            if(change.title&&!sessions.rename({sessionId:target,title:change.title,at}).ok)throw new Rejected(409,'session_busy');
            if(change.archived!==undefined&&!sessions.setStatus({sessionId:target,expectedStatus:current.status,
              status:change.archived?'archived':'active',at}).ok)throw new Rejected(409,'session_busy');
            body={session:project({...get(target),rev})};status=200;
          }else{
            const prepared=sessions.prepareDelete(target,at);
            if(!prepared.ok||prepared.data.runtimeKind!=='agent_session')throw new Rejected(409,'session_busy');
            options.invalidate(db,target);
            db.query('DELETE FROM scoped_references WHERE session_id=?').run(target);
            if(installed)db.query('DELETE FROM session_materials WHERE session_id=?').run(target);
            db.query('DELETE FROM scoped_sessions WHERE session_id=?').run(target);
            if(!sessions.delete(target,at).ok)throw new Rejected(409,'session_busy');
            const native=prepared.data.nativeSessionId;
            db.afterCommit?.(()=>options.agent.releaseSession(native));
            status=204;body=null;
          }
        }
        const additions=fork?attached:[];
        if(document)additions.push(document);
        if(additions.length){
          if(!installed)db.exec(`CREATE TABLE session_materials(
            session_id INTEGER NOT NULL REFERENCES scoped_sessions(session_id) ON DELETE CASCADE,
            document_id INTEGER NOT NULL,version TEXT NOT NULL,PRIMARY KEY(session_id,document_id)) STRICT`);
          for(const doc of additions)db.query('INSERT INTO session_materials VALUES(?,?,?) ON CONFLICT(session_id,document_id) DO NOTHING')
            .run(target,doc.id,doc.version);
        }
        db.query('INSERT INTO scoped_folder_requests VALUES(?,?,?,?,?,?)').run(orgId,userId,key!,folder.folder_id,intent,
          JSON.stringify({directorySession:target,directoryNative:status===204?current?.native:get(target).native,directoryRev:rev,body,status}));
        return reply(body,status);
      };
      return await (key?options.database.transaction(execute):options.database.read(execute));
    }catch(error){
      if(error instanceof Rejected)return failure(error.status,error.message);
      if(error instanceof z.ZodError||error instanceof SyntaxError)return failure(422,'input_invalid');
      if(error instanceof Error&&error.message==='session_not_found')return failure(404,'not_found');
      if(error instanceof Error&&error.message==='session_branch_unavailable')return failure(409,'session_branch_unavailable');
      return failure(503,'unavailable');
    }
  };
}
