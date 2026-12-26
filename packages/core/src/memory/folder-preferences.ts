import {hasCredentialMarker} from '../openviking/privacy.ts';
import {MemoryRecallResultSchema,type MemoryRecallItem} from '../../../contracts/src/openviking-memory.ts';
import {z} from 'zod';
import type {Principal} from '@flowmate/contracts';
import type {SynchronousDatabaseExecutor as Db} from '../storage/write-coordinator.ts';
import {FolderError} from '../private-folders/repository.ts';

const id=z.number().int().positive().safe();
export const preference=z.object({
  text:z.string().trim().min(1).max(2000).refine(value=>!hasCredentialMarker(value)),confirmed:z.literal(true),
  source:z.discriminatedUnion('kind',[
    z.object({kind:z.literal('manual')}).strict(),
    z.object({kind:z.literal('message'),sourceSessionId:id,sourceMessageId:id}).strict(),
  ]),
}).strict();
type Input=z.infer<typeof preference>;
type RecordView={memoryId:number;rev:number;text:string;consentAt:string;session:number|null;message:number|null};
export type RecallPolicy=(db:Db,user:Principal,folderId:number,sessionId:number)=>boolean;

/** The storage owner installs this on an initialized scoped database. No automatic migration. */
export function installFolderPreferences(db:Pick<Db,'exec'>){
  db.exec(`CREATE TABLE IF NOT EXISTS folder_preferences(
    id INTEGER PRIMARY KEY AUTOINCREMENT, folder INTEGER NOT NULL REFERENCES scoped_folders(id),
    body TEXT, consent_at TEXT NOT NULL, revision INTEGER NOT NULL DEFAULT 1,
    source_session INTEGER, source_message INTEGER, source_revision INTEGER, cleanup TEXT UNIQUE,
    CHECK((source_session IS NULL AND source_message IS NULL AND source_revision IS NULL)
      OR (source_session IS NOT NULL AND source_message IS NOT NULL AND source_revision IS NOT NULL)),
    CHECK((cleanup IS NULL)=(body IS NOT NULL))
  ) STRICT;
  CREATE INDEX IF NOT EXISTS preferences_by_folder ON folder_preferences(folder,id);`);
}

const missing=():never=>{throw new FolderError(404,'not_found');};
export function preferenceFolder(db:Db,user:Principal,folder:number,session?:number){
  const row=db.query<{folder_id:string}>(`SELECT f.folder_id FROM scoped_folders f
    WHERE f.id=? AND f.org_id=? AND f.user_id=? AND f.name IS NOT NULL
    AND (? IS NULL OR EXISTS (SELECT 1 FROM scoped_sessions b JOIN sessions s ON s.id=b.session_id
      WHERE b.org_id=f.org_id AND b.user_id=f.user_id AND b.folder_id=f.folder_id AND s.id=?
      AND s.hidden_at IS NULL AND s.status='active' AND coalesce(json_extract(s.metadata_json,'$.delete_pending'),0)=0))`)
    .get(folder,user.orgId,user.userId,session??null,session??null);
  return row?.folder_id??missing();
}

export function listPreferences(db:Db,user:Principal,folder:number,query:string,limit:number,before=Number.MAX_SAFE_INTEGER){
  preferenceFolder(db,user,folder);
  const rows=db.query<RecordView>(`SELECT p.id memoryId,p.revision rev,p.body text,p.consent_at consentAt,
    p.source_session session,p.source_message message FROM folder_preferences p JOIN scoped_folders f ON f.id=p.folder
    WHERE p.folder=? AND p.id<? AND p.cleanup IS NULL AND instr(lower(p.body),lower(?))>0
    AND (p.source_session IS NULL OR EXISTS(
      SELECT 1 FROM scoped_references r JOIN sessions s ON s.id=r.session_id
      WHERE r.org_id=f.org_id AND r.user_id=f.user_id AND r.folder_id=f.folder_id
      AND r.kind='message' AND r.session_id=p.source_session AND r.object_id=p.source_message
      AND r.revision=p.source_revision AND s.hidden_at IS NULL AND s.status='active'
      AND coalesce(json_extract(s.metadata_json,'$.delete_pending'),0)=0))
    ORDER BY p.id DESC LIMIT ?`).all(folder,before,query,limit);
  return rows.map(({session,message,...facts})=>({...facts,source:session===null
    ?{kind:'manual' as const}:{kind:'message' as const,sourceSessionId:session,sourceMessageId:message!}}));
}

/** Invoke again at model input assembly. Search results are not proof of current permission. */
export function preferencesForInput(db:Db,user:Principal,folder:number,session:number,query:string,limit:number,allows:RecallPolicy){
  preferenceFolder(db,user,folder,session);
  if(hasCredentialMarker(query))return {items:[],reason:'查询包含敏感信息'};
  if(!allows(db,user,folder,session))return {items:[],reason:'召回已暂停'};
  return {items:listPreferences(db,user,folder,query,limit).map(({memoryId,text,source})=>({
    memoryId,text,sourceSessionId:source.kind==='message'?source.sourceSessionId:null,
  })),reason:null};
}

type Mutation={kind:'remember';input:Input}|{kind:'forget';memoryId:number;revision:number};
export function changePreference(db:Db,user:Principal,folder:number,key:string,change:Mutation){
  const name=preferenceFolder(db,user,folder);
  const identity=[user.orgId,user.userId,key] as const;
  // Keep private text only in the live preference. Forgetting removes its last copy.
  const intent=JSON.stringify(change.kind==='remember'?{kind:change.kind,folder,source:change.input.source}:{...change,folder});
  const previous=db.query<{intent:string;receipt:string}>('SELECT intent,receipt FROM scoped_folder_requests WHERE org_id=? AND user_id=? AND request_id=?').get(...identity);
  if(previous){
    if(previous.intent!==intent)throw new FolderError(409,'intent_conflict');
    const saved=JSON.parse(previous.receipt);
    if(change.kind==='remember'){
      const original=listPreferences(db,user,folder,'',1,saved.memoryId+1)[0];
      if(original?.memoryId!==saved.memoryId)return missing();
      if(original.text!==change.input.text)throw new FolderError(409,'intent_conflict');
    }
    return saved;
  }
  let receipt;
  if(change.kind==='remember'){
    const {source,text}=preference.parse(change.input);
    let session=null,message=null,rev=null;
    if(source.kind==='message'){
      session=source.sourceSessionId;
      message=source.sourceMessageId;
      preferenceFolder(db,user,folder,session);
      rev=db.query<{revision:number}>(`SELECT revision FROM scoped_references WHERE org_id=? AND user_id=?
        AND folder_id=? AND session_id=? AND kind='message' AND object_id=?`).get(user.orgId,user.userId,name,session,message)?.revision??missing();
    }
    const consentAt=new Date().toISOString();
    const result=db.query(`INSERT INTO folder_preferences(folder,body,consent_at,source_session,source_message,source_revision)
      VALUES(?,?,?,?,?,?)`).run(folder,text,consentAt,session,message,rev);
    receipt={memoryId:Number(result.lastInsertRowid),rev:1,consentAt};
  }else{
    const row=db.query<{revision:number}>('SELECT revision FROM folder_preferences WHERE folder=? AND id=?').get(folder,change.memoryId);
    if(!row)return missing();
    if(row.revision!==change.revision)throw new FolderError(412,'stale_revision');
    if(listPreferences(db,user,folder,'',1,change.memoryId+1)[0]?.memoryId!==change.memoryId)return missing();
    const operationId=crypto.randomUUID();
    db.query('UPDATE folder_preferences SET body=NULL,cleanup=?,revision=revision+1 WHERE folder=? AND id=?')
      .run(operationId,folder,change.memoryId);
    receipt={operationId};
  }
  db.query('INSERT INTO scoped_folder_requests VALUES(?,?,?,?,?,?)').run(...identity,name,intent,JSON.stringify(receipt));
  return receipt;
}

/** Enforce the model input byte and item budget independently of the directory list. */
export function nativePreferenceInput(db:Db,user:Principal,folder:number,session:number,query:string,allows:RecallPolicy){
  const result=preferencesForInput(db,user,folder,session,query,100,allows);
  const items:MemoryRecallItem[]=[];
  for(const row of result.items){
    if(hasCredentialMarker(row.text))continue;
    const item={uri:'native://folder/'+folder+'/memory/'+row.memoryId,content:row.text,revision:1,truncated:false};
    if(MemoryRecallResultSchema.safeParse({status:'ready',items:[...items,item]}).success)items.push(item);
  }
  if(result.reason)return MemoryRecallResultSchema.parse({status:'disabled',items:[]});
  return MemoryRecallResultSchema.parse({status:items.length?'ready':'empty',items});
}
