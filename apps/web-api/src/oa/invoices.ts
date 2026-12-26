import { z } from 'zod';
import { OperationKey, type Principal } from '@flowmate/contracts';
import { invoiceRegistration, reviewRequest, transferRequest, type ReviewRequest } from '../../../../packages/contracts/src/oa-source.ts';
import { checkReview, SourceError, type ExpenseScope, type expenseTransfers } from '../../../../packages/core/src/oa/source.ts';
import { failure } from '../dispatch.ts';

type Intake = {
  allowed(scope:ExpenseScope, action:'register'|'review'|'trace'|'transfer'|'lookup', id?:string):Promise<boolean>;
  register(scope:ExpenseScope, key:string, source:File|string):Promise<{invoiceId:string; documentVersion:number}>;
  original(scope:ExpenseScope, id:string):Promise<{documentVersion:number; face:unknown}>;
  review(scope:ExpenseScope, id:string, key:string, version:number, input:ReviewRequest):
    Promise<{reviewId:string; workId?:string; dispositionRequestId?:string}>;
  trace(scope:ExpenseScope, id:string, version?:number):
    Promise<{workId?:string;itemId?:string;claimId?:string;stateSeq:number;allowed:string[]}>;
  transfers:ReturnType<typeof expenseTransfers>;
};
const response=(body:unknown,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'no-store'}});
const missing=()=>failure(404,'not_found');
const version=z.coerce.number().int().positive().safe();
const limit=10*1024*1024;

/** The authenticated workspace entry supplies the actor. File isolation and idempotent writes belong to the intake service. */
export function createInvoiceSourceRoute(port:Intake) {
  return async (request:Request, actor:Principal):Promise<Response>=>{
    const url=new URL(request.url);
    const match=/^\/api\/v2\/workspaces\/([^/]+)\/(?:invoices(?:\/([^/]+)\/(trace|reviews))?|oa\/transfers(?:\/([^/]+))?)$/.exec(url.pathname);
    if(!match)return missing();
    try {
      const workspaceId=OperationKey.parse(decodeURIComponent(match[1]!));
      const scope={...actor,workspaceId};
      const id=match[2] && OperationKey.parse(decodeURIComponent(match[2]));
      if(request.method==='GET'){
        if(id && match[3]==='trace'){
          if(!await port.allowed(scope,'trace',id))return missing();
          const raw=url.searchParams.get('documentVersion');
          const {workId,itemId,claimId,stateSeq,allowed}=await port.trace(scope,id,raw===null?undefined:version.parse(raw));
          return response({workId,itemId,claimId,stateSeq,allowed,...(!workId||!itemId?{state:'pending'}:{})});
        }
        if(!match[4]||url.search)return missing();
        const transferId=OperationKey.parse(decodeURIComponent(match[4]));
        if(!await port.allowed(scope,'lookup',transferId))return missing();
        return response(await port.transfers.find(scope,transferId));
      }
      if(request.method!=='POST'||match[4]||match[3]==='trace'||url.search)return missing();
      const key=OperationKey.parse(request.headers.get('Idempotency-Key'));
      if(id){
        if(!actor.roles.includes('reviewer')||!await port.allowed(scope,'review',id))return missing();
        const tag=/^"([1-9]\d*)"$/.exec(request.headers.get('If-Match')??'');
        if(!tag)return failure(412,'revision_conflict');
        const expected=version.parse(tag[1]);
        const input=reviewRequest.parse(await request.json());
        const original=await port.original(scope,id);
        if(original.documentVersion!==expected)return failure(412,'revision_conflict');
        if(input.decision==='ACCEPT')checkReview(original.face,input);
        const result=await port.review(scope,id,key,expected,input);
        if(input.decision==='RETURN')return response({reviewId:result.reviewId},201);
        return response({reviewId:result.reviewId,workId:result.workId,dispositionRequestId:result.dispositionRequestId},201);
      }
      if(url.pathname.endsWith('/invoices')){
        if(!actor.roles.includes('finance')&&!actor.roles.includes('applicant'))return missing();
        let source:string|File;
        if(request.headers.get('Content-Type')?.startsWith('multipart/form-data')){
          if(Number(request.headers.get('Content-Length'))>limit+65536)return failure(413,'too_large');
          const form=await request.formData(),file=form.get('file');
          if(!(file instanceof File)||Array.from(form.keys()).length!==1)return failure(422,'input_invalid');
          if(file.size>limit)return failure(413,'too_large');
          if(!file.size||!['application/pdf','image/png','image/jpeg'].includes(file.type))return failure(415,'unsupported_media');
          source=file;
        } else source=invoiceRegistration.parse(await request.json()).originalId;
        if(!await port.allowed(scope,'register',typeof source==='string'?source:undefined))return missing();
        const {invoiceId,documentVersion}=await port.register(scope,key,source);
        return response({invoiceId,documentVersion,state:'registered'},201);
      }
      const input=transferRequest.parse(await request.json());
      if(!actor.roles.includes('applicant')||!await port.allowed(scope,'transfer',input.workId))return missing();
      const {receipt,expenseId}=await port.transfers.accept(scope,key,input);
      return response({receipt,expenseId},201);
    } catch(error){
      if(error instanceof SourceError)return failure(error.status,error.message);
      if(error instanceof z.ZodError||error instanceof SyntaxError||error instanceof URIError)return failure(422,'input_invalid');
      return failure(503,'unavailable');
    }
  };
}
