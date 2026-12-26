import {z} from 'zod';
import {OperationKey,type Principal} from '@flowmate/contracts';
import type {DatabaseCoordinator} from '../../../../packages/core/src/storage/write-coordinator.ts';
import {FolderError} from '../../../../packages/core/src/private-folders/repository.ts';
import {removeFolder,lookupCleanup,type CleanupJob} from '../../../../packages/core/src/memory/folder-cleanup.ts';
import {failure} from '../dispatch.ts';

export function createFolderOperations(database:DatabaseCoordinator,invalidate:(job:CleanupJob)=>void){
  return async(request:Request,user:Principal)=>{
    const {pathname,searchParams}=new URL(request.url);
    const cleanup=/^\/api\/v1\/me\/cleanup\/([^/]+)$/.exec(pathname);
    const target=/^\/api\/v1\/me\/folders\/([1-9]\d*)$/.exec(pathname);
    const missing=()=>failure(404,'not_found');
    const invalid=()=>failure(422,'input_invalid');
    const headers={'Cache-Control':'no-store'};
    if(!user.roles.length)return missing();
    try{
      if(request.method==='GET'&&cleanup){
        if(searchParams.size)return invalid();
        const operationId=OperationKey.parse(decodeURIComponent(cleanup[1]));
        return Response.json(await database.read(({synchronous})=>lookupCleanup(synchronous,user,operationId)),{headers});
      }
      if(!target||request.method!=='DELETE')return missing();
      const id=Number(target[1]);
      if(request.body||!Number.isSafeInteger(id)||searchParams.size!==1||searchParams.get('confirm')!=='true')return invalid();
      const key=OperationKey.parse(request.headers.get('Idempotency-Key'));
      const tag=request.headers.get('If-Match');
      if(!tag)return failure(428,'revision_required');
      const revision=Number(tag.slice(1,-1));
      if(!/^"[1-9]\d*"$/.test(tag)||!Number.isSafeInteger(revision+1))return invalid();
      const receipt=await database.transaction(({synchronous})=>removeFolder(synchronous,user,id,revision,key,invalidate));
      return Response.json(receipt,{status:202,headers});
    }catch(error){
      if(error instanceof FolderError)return failure(error.status,error.code);
      if(error instanceof URIError||error instanceof z.ZodError)return invalid();
      return failure(503,'cleanup_unavailable');
    }
  };
}
