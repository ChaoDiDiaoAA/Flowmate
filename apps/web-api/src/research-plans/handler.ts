import {z} from 'zod';
import {OperationKey,type Principal} from '@flowmate/contracts';
import type {DatabaseCoordinator} from '../../../../packages/core/src/storage/write-coordinator.ts';
import {proposeResearch,editResearch,researchReview,ReviewError,type ResearchReviewPort} from '../../../../packages/core/src/research/workflow.ts';
import {failure} from '../dispatch.ts';

const id=z.number().int().positive().safe();
const confirm=z.object({planId:id}).strict();
export function createResearchPlans(options:ResearchReviewPort&{database:Pick<DatabaseCoordinator,'read'|'transaction'>}){
  return async (request:Request,actor:Principal)=>{
    const url=new URL(request.url);
    const path=/^\/api\/v1\/research(?:\/([1-9]\d*)\/plan(\/confirm)?)?$/.exec(url.pathname);
    if(!path||!actor.roles.length)return failure(404,'not_found');
    try{
      const researchId=path[1]?id.parse(Number(path[1])):null;
      if(!researchId&&request.method==='GET'){
        const cursor=url.searchParams.get('cursor');
        if(url.searchParams.size!==Number(cursor!==null)||cursor!==null&&!/^[1-9]\d*$/.test(cursor))
          return failure(422,'input_invalid');
        const before=cursor?id.parse(Number(cursor)):undefined;
        const page=await options.database.read(({synchronous})=>researchReview(synchronous,actor,options).list(before));
        return Response.json(page,{headers:{'Cache-Control':'no-store'}});
      }
      if(url.search)return failure(404,'not_found');
      if(researchId&&!path[2]&&request.method==='GET'){
        const plan=await options.database.read(({synchronous})=>researchReview(synchronous,actor,options).read(researchId));
        return Response.json(plan,{headers:{'Cache-Control':'no-store',ETag:'"'+plan.revision+'"'}});
      }
      if(!actor.roles.includes('researcher')||request.method!==(researchId&&!path[2]?'PATCH':'POST'))return failure(404,'not_found');
      const key=OperationKey.parse(request.headers.get('Idempotency-Key'));
      if(request.headers.get('Content-Type')?.split(';')[0]!=='application/json')return failure(422,'input_invalid');
      const body=await request.json();
      const version=Number(/^"([1-9]\d*)"$/.exec(request.headers.get('If-Match')??'')?.[1]);
      if(researchId&&!Number.isSafeInteger(version))return failure(412,'stale_revision');
      const result=await options.database.transaction(({synchronous})=>{
        const review=researchReview(synchronous,actor,options);
        if(!researchId)return review.save(key,proposeResearch.parse(body));
        if(path[2])return review.confirmPlan(researchId,confirm.parse(body).planId,version,key);
        const {planId,revision}=review.save(key,editResearch.parse(body),{researchId,revision:version});
        return {planId,revision};
      });
      const status=path[2]?202:researchId?200:201;
      return Response.json(result,{status,headers:{'Cache-Control':'no-store'}});
    }catch(error){
      if(error instanceof ReviewError)return failure(error.status,error.message);
      if(error instanceof z.ZodError||error instanceof SyntaxError)return failure(422,'input_invalid');
      return failure(503,'unavailable');
    }
  };
}
