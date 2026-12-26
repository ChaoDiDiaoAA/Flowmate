import {z} from 'zod';
import {OperationKey,type Principal} from '@flowmate/contracts';
import {FolderError} from '../../../../packages/core/src/private-folders/repository.ts';
import {preferenceFolder} from '../../../../packages/core/src/memory/folder-preferences.ts';
import {folderPolicy,policyChange} from '../../../../packages/core/src/openviking/manager.ts';
import type {DatabaseCoordinator} from '../../../../packages/core/src/storage/write-coordinator.ts';
import {failure} from '../dispatch.ts';

const reply=(policy:ReturnType<typeof folderPolicy>)=>Response.json(policy,{headers:{'Cache-Control':'no-store',ETag:'"'+policy.rev+'"'}});
export function createPolicyRoute(database:DatabaseCoordinator){
  return async(request:Request,user:Principal)=>{
    const url=new URL(request.url);
    const match=/^\/api\/v1\/me\/folders\/([1-9]\d*)\/memory-policy$/.exec(url.pathname);
    if(!match||!user.roles.length||!['GET','PATCH'].includes(request.method))return failure(404,'not_found');
    const folder=Number(match[1]);
    const invalid=()=>failure(422,'input_invalid');
    if(url.search||!Number.isSafeInteger(folder))return invalid();
    try{
      if(request.method==='GET')return await database.read(({synchronous:db})=>{
        preferenceFolder(db,user,folder);
        return reply(folderPolicy(db,folder));
      });
      const tag=request.headers.get('If-Match');
      if(!tag)return failure(428,'revision_required');
      if(!/^"[1-9]\d*"$/.test(tag)||!Number.isSafeInteger(Number(tag.slice(1,-1)))||
          request.headers.get('Content-Type')?.split(';')[0]!=='application/json')return invalid();
      const key=OperationKey.parse(request.headers.get('Idempotency-Key'));
      const change=policyChange.parse(await request.json());
      const intent=JSON.stringify({kind:'memory-policy',folder,tag,change});
      return await database.transaction(({synchronous:db})=>{
        const name=preferenceFolder(db,user,folder);
        const ids=[user.orgId,user.userId,key] as const;
        const prior=db.query<{intent:string;receipt:string}>('SELECT intent,receipt FROM scoped_folder_requests WHERE org_id=? AND user_id=? AND request_id=?').get(...ids);
        if(prior)return prior.intent===intent?reply(JSON.parse(prior.receipt)):failure(409,'intent_conflict');
        const saved=folderPolicy(db,folder);
        if(tag!=='"'+saved.rev+'"')return failure(412,'stale_revision');
        const next={...saved,...change,rev:saved.rev+1};
        db.query(`INSERT INTO folder_memory_policy(folder,enabled,recall,provider,revision) VALUES(?,?,?,?,?)
          ON CONFLICT(folder) DO UPDATE SET enabled=excluded.enabled,recall=excluded.recall,
          provider=excluded.provider,revision=excluded.revision`)
          .run(folder,Number(next.enabled),Number(next.allowRecall),next.providerForNewSessions,next.rev);
        db.query('INSERT INTO scoped_folder_requests VALUES(?,?,?,?,?,?)').run(...ids,name,intent,JSON.stringify(next));
        return reply(next);
      });
    }catch(error){
      if(error instanceof FolderError)return failure(error.status,error.code);
      if(error instanceof SyntaxError||error instanceof z.ZodError)return invalid();
      return failure(503,'memory_unavailable');
    }
  };
}
