import {randomUUID} from 'node:crypto';
import type {Principal} from '@flowmate/contracts';
import type {DatabaseCoordinator,SynchronousDatabaseExecutor as Db} from '../storage/write-coordinator.ts';
import {createSessionRepository} from '../storage/repositories.ts';
import {FolderError} from '../private-folders/repository.ts';

export type CleanupJob={operationId:string;folderId:number;revision:number;sessionIds:number[]};
type State='pending'|'failed'|'done';
const missing=():never=>{throw new FolderError(404,'not_found');};

export function installFolderCleanup(db:Pick<Db,'exec'>){
  db.exec(`CREATE TABLE IF NOT EXISTS folder_cleanup(
    operation_id TEXT PRIMARY KEY, folder INTEGER NOT NULL UNIQUE REFERENCES scoped_folders(id),
    revision INTEGER NOT NULL, state TEXT NOT NULL CHECK(state IN ('pending','failed','done')),
    external_done INTEGER NOT NULL DEFAULT 0 CHECK(external_done IN (0,1))
  ) STRICT`);
}

function sessions(db:Db,id:number){
  return db.query<{session_id:number}>(`SELECT s.session_id FROM scoped_sessions s JOIN scoped_folders f
    USING(org_id,user_id,folder_id) WHERE f.id=? ORDER BY s.session_id`).all(id).map(row=>row.session_id);
}

export function removeFolder(db:Db,user:Principal,folderId:number,revision:number,key:string,invalidate:(job:CleanupJob)=>void){
  const ids=[user.orgId,user.userId] as const;
  const intent=JSON.stringify({action:'remove-folder',folderId,revision});
  const prior=db.query<{intent:string;receipt:string}>('SELECT intent,receipt FROM scoped_folder_requests WHERE org_id=? AND user_id=? AND request_id=?')
    .get(...ids,key);
  if(prior){
    if(intent!==prior.intent)throw new FolderError(409,'intent_conflict');
    return JSON.parse(prior.receipt) as {operationId:string};
  }
  const folder=db.query<{folder_id:string;revision:number}>('SELECT folder_id,revision FROM scoped_folders WHERE org_id=? AND user_id=? AND id=? AND name IS NOT NULL')
    .get(...ids,folderId);
  if(!folder)return missing();
  if(folder.revision!==revision)throw new FolderError(412,'stale_revision');
  const operationId=randomUUID(),at=new Date().toISOString();
  const job={operationId,folderId,revision:revision+1,sessionIds:sessions(db,folderId)};
  db.query('UPDATE scoped_folders SET name=NULL,revision=revision+1 WHERE id=?').run(folderId);
  db.query('DELETE FROM scoped_references WHERE org_id=? AND user_id=? AND folder_id=?').run(...ids,folder.folder_id);
  for(const session of job.sessionIds){
    db.query("UPDATE sessions SET hidden_at=coalesce(hidden_at,?),updated_at=? WHERE id=?").run(at,at,session);
    db.query(`UPDATE memory_sync SET state='cancelled',updated_at=? WHERE state='pending' AND cursor<=1
      AND remote_task_id IS NULL AND binding_id IN (SELECT id FROM memory_bindings WHERE session_id=?)`).run(at,session);
  }
  db.query("INSERT INTO folder_cleanup(operation_id,folder,revision,state) VALUES(?,?,?,'pending')").run(operationId,folderId,job.revision);
  db.query('INSERT INTO scoped_folder_requests VALUES(?,?,?,?,?,?)').run(...ids,key,folder.folder_id,intent,JSON.stringify({operationId}));
  if(!db.query('SELECT 1 FROM scoped_folders WHERE org_id=? AND user_id=? AND name IS NOT NULL').get(...ids)){
    db.query('INSERT INTO scoped_folders(org_id,user_id,folder_id,name) VALUES(?,?,?,?)')
      .run(...ids,randomUUID(), '新文件夹');
  }
  db.afterCommit!(()=>invalidate(job));
  return {operationId};
}

export function lookupCleanup(db:Db,user:Principal,operationId:string){
  const owner=[operationId,user.orgId,user.userId] as const;
  const row=db.query<{folder:number;state:State;external_done:number}>(`SELECT c.folder,c.state,c.external_done
    FROM folder_cleanup c JOIN scoped_folders f ON f.id=c.folder AND f.revision=c.revision
    WHERE c.operation_id=? AND f.org_id=? AND f.user_id=? AND f.name IS NULL`).get(...owner);
  if(row)return {operationId,state:row.state,remaining:row.state==='done'?0:sessions(db,row.folder).length+1-row.external_done};
  if(db.query("SELECT 1 FROM sqlite_master WHERE name='folder_preferences' AND type='table'").get()&&
    db.query(`SELECT 1 FROM folder_preferences p JOIN scoped_folders f ON f.id=p.folder
      WHERE p.cleanup=? AND f.org_id=? AND f.user_id=? AND p.body IS NULL`).get(...owner))
    return {operationId,state:'done',remaining:0};
  return missing();
}

function originalJob(db:Db,operationId:string){
  const row=db.query<{folderId:number;revision:number;externalDone:number}>(`SELECT f.id folderId,c.revision,c.external_done externalDone
    FROM folder_cleanup c JOIN scoped_folders f ON f.id=c.folder AND f.revision=c.revision
    WHERE c.operation_id=? AND f.name IS NULL AND c.state!='done'`).get(operationId);
  return row?{...row,operationId,sessionIds:sessions(db,row.folderId)}:null;
}

/** Reconcile by the original operation ID. An unknown remote result must not trigger another deletion. */
export async function finishFolderCleanup(database:DatabaseCoordinator,operationId:string,
  reconcile:(job:CleanupJob)=>Promise<State>){
  const job=await database.read(({synchronous:db})=>originalJob(db,operationId));
  if(!job)return;
  if(!job.externalDone){
    const state=await reconcile(job);
    await database.transaction(({synchronous:db})=>{
      const current=originalJob(db,operationId);
      if(!current||current.externalDone||current.folderId!==job.folderId||current.revision!==job.revision)return;
      db.query('UPDATE folder_cleanup SET state=?,external_done=? WHERE operation_id=?')
        .run(state==='done'?'pending':state,Number(state==='done'),operationId);
    });
    if(state!=='done')return;
  }
  await database.transaction(({synchronous:db})=>{
    const current=originalJob(db,operationId);
    if(!current||current.folderId!==job.folderId||current.revision!==job.revision)return;
    if(!current.externalDone)return;
    const repo=createSessionRepository(db);
    const at=new Date().toISOString();
    for(const session of current.sessionIds){
      // A pending business operation can still reference this session. Keep it hidden and retry locally.
      try{
        db.transaction(()=>{
          const prepared=repo.prepareDelete(session,at);
          if(!prepared.ok||prepared.data.runtimeKind!=='agent_session')throw new FolderError(409,'session_busy');
          db.query('DELETE FROM scoped_sessions WHERE session_id=?').run(session);
          const result=repo.delete(session,at);
          if(!result.ok)throw new FolderError(409,'session_busy');
        })();
      }catch(error){
        if(!(error instanceof FolderError))throw error;
      }
    }
    if(db.query("SELECT 1 FROM sqlite_master WHERE type='table' AND name='folder_preferences'").get())
      db.query('DELETE FROM folder_preferences WHERE folder=? AND cleanup IS NULL').run(current.folderId);
    const remaining=sessions(db,current.folderId).length;
    if(!remaining){
      db.query(`UPDATE scoped_folder_requests SET intent='{"removed":true}',receipt='{}'
        WHERE (org_id,user_id,folder_id) IN (SELECT org_id,user_id,folder_id FROM scoped_folders WHERE id=?)
        AND json_extract(receipt,'$.operationId') IS NOT ?`).run(current.folderId,operationId);
    }
    db.query('UPDATE folder_cleanup SET state=?,external_done=1 WHERE operation_id=?')
      .run(remaining?'pending':'done',operationId);
  });
}
