import {z} from 'zod';
import {OperationKey,type Principal} from '@flowmate/contracts';
import {MembershipQuerySchema} from '../../../../packages/contracts/src/identity.ts';
import {FolderError} from '../../../../packages/core/src/private-folders/repository.ts';
import type {DatabaseCoordinator} from '../../../../packages/core/src/storage/write-coordinator.ts';
import {changePreference,listPreferences,preferencesForInput,preference,type RecallPolicy} from '../../../../packages/core/src/memory/folder-preferences.ts';
import {failure} from '../dispatch.ts';

const page=MembershipQuerySchema.extend({q:z.string().max(2000).default('')});
const recall=z.object({query:z.string().max(2000),limit:z.number().int().min(1).max(100).default(20)}).strict();
const reply=(data:unknown,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
const invalid=()=>failure(422,'input_invalid');

export function createPreferenceRoute({database,allowsRecall}:{database:DatabaseCoordinator;allowsRecall:RecallPolicy}){
  const cursors=new Map<string,{scope:string;before:number}>();
  return async(request:Request,user:Principal)=>{
    const {pathname,searchParams}=new URL(request.url);
    const match=/^\/api\/v1\/me\/folders\/([1-9]\d*)\/(?:memories(?:\/([1-9]\d*))?|sessions\/([1-9]\d*)\/recall)$/.exec(pathname);
    const missing=()=>failure(404,'not_found');
    if(!match||!user.roles.length)return missing();
    if(match.slice(1).some(part=>part!==undefined&&!Number.isSafeInteger(Number(part))))return invalid();
    const [folder,memoryId,sessionId]=match.slice(1).map(Number);
    try{
      if(request.method==='GET'&&!memoryId&&!sessionId){
        const raw=Object.fromEntries(searchParams);
        if(Object.keys(raw).length!==searchParams.size)return invalid();
        const {limit,q,cursor}=page.parse(raw);
        const scope=JSON.stringify([user.orgId,user.userId,folder,q]);
        const position=cursor?cursors.get(cursor):undefined;
        if(cursor&&position?.scope!==scope)return invalid();
        const items=await database.read(({synchronous})=>listPreferences(synchronous,user,folder,q,limit+1,position?.before));
        let next=null;
        if(items.length>limit){
          items.pop();
          if(cursors.size>=2048)cursors.delete(cursors.keys().next().value!);
          next=crypto.randomUUID();cursors.set(next,{scope,before:items.at(-1)!.memoryId});
        }
        return reply({items,next});
      }
      if(searchParams.size)return invalid();
      if(request.method!==(memoryId?'DELETE':'POST'))return missing();
      if(!memoryId&&request.headers.get('Content-Type')?.split(';')[0]!=='application/json')return invalid();
      if(sessionId){
        const {query,limit}=recall.parse(await request.json());
        return reply(await database.read(({synchronous})=>preferencesForInput(synchronous,user,folder,sessionId,query,limit,allowsRecall)));
      }
      const key=OperationKey.parse(request.headers.get('Idempotency-Key'));
      if(memoryId){
        if(request.body)return invalid();
        const tag=request.headers.get('If-Match');
        if(!tag)return failure(428,'revision_required');
        const revision=Number(tag.slice(1,-1));
        if(!/^"[1-9]\d*"$/.test(tag)||!Number.isSafeInteger(revision))return invalid();
        return reply(await database.transaction(({synchronous})=>changePreference(synchronous,user,folder,key,
          {kind:'forget',memoryId,revision})),202);
      }
      const input=preference.parse(await request.json());
      const result=await database.transaction(({synchronous})=>changePreference(synchronous,user,folder,key,{kind:'remember',input}));
      const response=reply(result,201);
      response.headers.set('ETag','"'+result.rev+'"');
      return response;
    }catch(error){
      if(error instanceof FolderError)return failure(error.status,error.code);
      if(error instanceof z.ZodError||error instanceof SyntaxError)return invalid();
      return failure(503,'memory_unavailable');
    }
  };
}
