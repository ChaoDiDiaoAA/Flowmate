import {z} from 'zod';
import {OperationKey,type Principal} from '@flowmate/contracts';
import {MembershipQuerySchema} from '../../../../packages/contracts/src/identity.ts';
import {workConsent,workPolicy,type WorkChange} from '../../../../packages/contracts/src/work-memory.ts';
import type {openWorkMemory} from '../../../../packages/core/src/self-hosted/work-memory/store.ts';
import {failure} from '../dispatch.ts';

type Store=Awaited<ReturnType<typeof openWorkMemory>>;
const page=MembershipQuerySchema.extend({q:z.string().max(500).default('')});
const missing=()=>failure(404,'not_found');
const invalid=()=>failure(422,'input_invalid');
const reply=(value:unknown,status=200)=>Response.json(value,{status,headers:{'Cache-Control':'no-store'}});

export function createWorkMemoryRoute(store:Store){
  const positions=new Map<string,{owner:string;before:number}>();
  return async(request:Request,user:Principal)=>{
    const {pathname,searchParams}=new URL(request.url);
    const match=/^\/api\/v1\/works\/([1-9]\d*)\/(memory-policy|memories)(?:\/([1-9]\d*))?$/.exec(pathname);
    if(!match||!user.roles.length)return missing();
    const work=Number(match[1]),memoryId=Number(match[3]),policy=match[2]==='memory-policy';
    if(!Number.isSafeInteger(work)||match[3]&&!Number.isSafeInteger(memoryId)||policy&&match[3])return invalid();
    try{
      if(request.method==='GET'&&!memoryId){
        if(policy){
          if(searchParams.size)return invalid();
          const value=await store.policy(user,work);
          const response=reply(value);response.headers.set('ETag','"'+value.rev+'"');return response;
        }
        const raw=Object.fromEntries(searchParams);
        if(Object.keys(raw).length!==searchParams.size)return invalid();
        const {q,limit,cursor}=page.parse(raw);
        const owner=JSON.stringify([user.orgId,user.userId,work,q]);
        const last=cursor?positions.get(cursor):undefined;
        if(cursor&&last?.owner!==owner)return invalid();
        const {items,before}=await store.list(user,work,q,limit,last?.before);
        let next=null;
        if(before){
          next=crypto.randomUUID();
          if(positions.size>=2048)positions.delete(positions.keys().next().value!);
          positions.set(next,{owner,before});
        }
        return reply({items,next});
      }
      if(searchParams.size)return invalid();
      const tag=request.headers.get('If-Match');
      if(!tag)return failure(428,'revision_required');
      const expected=Number(tag.slice(1,-1));
      if(!/^"(0|[1-9]\d*)"$/.test(tag)||!Number.isSafeInteger(expected+1))return invalid();
      const key=OperationKey.parse(request.headers.get('Idempotency-Key'));
      let change:WorkChange;
      if(memoryId&&request.method==='DELETE'&&!request.body)change={kind:'forget',memoryId};
      else{
        if(memoryId||request.method!==(policy?'PATCH':'POST'))return missing();
        if(request.headers.get('Content-Type')?.split(';')[0]!=='application/json')return invalid();
        const body=await request.json();
        change=policy?{kind:'policy',...workPolicy.parse(body)}:{kind:'remember',input:workConsent.parse(body)};
      }
      return reply(await store.change(user,work,key,expected,change),policy?200:202);
    }catch(error){
      if(error instanceof SyntaxError||error instanceof z.ZodError)return invalid();
      if(error instanceof Error){
        if(error.message==='scope_denied')return missing();
        if(error.message==='request_conflict')return failure(409,'intent_conflict');
        if(error.message==='stale_revision')return failure(412,'stale_revision');
        if(error.message==='invalid_input')return invalid();
      }
      return failure(503,'memory_unavailable');
    }
  };
}
