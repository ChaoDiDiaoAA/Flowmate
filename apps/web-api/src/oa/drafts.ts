import {z} from 'zod';
import {OperationKey,type Principal} from '@flowmate/contracts';
import {draftRequest,previewRequest,confirmRequest} from '../../../../packages/contracts/src/oa-claim.ts';
import {expenseClaims,type ClaimPolicy} from '../../../../packages/core/src/oa/claims.ts';
import {ApprovalError,type ApprovalDatabase} from '../../../../packages/core/src/oa/reconcile.ts';
import {SourceError} from '../../../../packages/core/src/oa/source.ts';
import {failure} from '../dispatch.ts';

export function createDraftRoute(db:ApprovalDatabase,policy:ClaimPolicy){
  const claims=expenseClaims(db,policy);
  return async(request:Request,user:Principal)=>{
    const url=new URL(request.url);
    const path=/^\/api\/v2\/workspaces\/([^/]+)\/oa\/drafts(?:\/([^/]+)\/(preview|confirm))?$/.exec(url.pathname);
    try{
      if(request.method==='GET'&&url.pathname==='/api/v2/workspaces/'+encodeURIComponent(db.scope.workspaceId)+'/oa/drafts/sources'){
        const cursor=z.string().max(150).regex(/^[1-9]\d{0,18}:.+$/).optional().parse(url.searchParams.get('cursor')??undefined);
        if(url.searchParams.size!==Number(!!cursor))return failure(422,'input_invalid');
        return Response.json(await claims.sources(user,cursor),{headers:{'Cache-Control':'no-store'}});
      }
      if(request.method!=='POST'||!path||path[1]!==db.scope.workspaceId)return failure(404,'not_found');
      if(url.search||request.headers.get('content-type')?.split(';')[0]!=='application/json')return failure(422,'input_invalid');
      const key=OperationKey.parse(request.headers.get('Idempotency-Key'));
      const body=await request.json().catch(()=>null);
      const reply=(data:unknown,status:number)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
      if(!path[2])return reply(await claims.create(user,key,draftRequest.parse(body)),201);
      const id=OperationKey.parse(decodeURIComponent(path[2]));
      const data=path[3]==='confirm'?confirmRequest.parse(body):previewRequest.parse(body);
      if(request.headers.get('If-Match')!=='"'+data.expectedRevision+'"')return failure(422,'input_invalid');
      if('confirmation' in data&&typeof data.confirmation==='string')return reply(await claims.confirmDraft(user,key,id,data.expectedRevision,data.confirmation),202);
      return reply(await claims.preview(user,key,id,data.expectedRevision),200);
    }catch(error){
      if(error instanceof SourceError)return failure(422,'unverified');
      if(error instanceof ApprovalError)return failure(error.status,error.code);
      if(error instanceof z.ZodError||error instanceof URIError)return failure(422,'input_invalid');
      return failure(503,'unavailable');
    }
  };
}
