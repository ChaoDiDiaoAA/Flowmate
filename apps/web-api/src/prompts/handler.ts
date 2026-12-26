import { z } from 'zod';
import { OperationKey, ResourceIdSchema, RESOURCE_LIMITS, type Principal } from '@flowmate/contracts';
import type { DbHandle, SqlDatabaseStore } from '../../../../packages/core/src/storage/database.ts';
import { promptEditions } from '../../../../packages/core/src/prompt-templates.ts';
import { failure, type OperationReader } from '../dispatch.ts';

type Grant={ original:string; available(version:string):boolean; count:number };
const input=z.object({base:ResourceIdSchema,body:z.string().refine(body=>body.trim().length>0 &&
  Buffer.byteLength(body)<=65000 && Buffer.from(body).toString()===body)}).strict();
const missing=()=>failure(404,'not_found');
const invalid=()=>failure(422,'input_invalid');
const reply=(payload:unknown,status=200)=>Response.json(payload,{status,headers:{'Cache-Control':'no-store'}});

type Authorize=(store:SqlDatabaseStore,actor:Principal,id:string)=>Grant|null;
const requestOwner=(user:Principal,key:string)=>JSON.stringify([user.orgId,user.userId,key]);
function receipt(store:SqlDatabaseStore,ownerId:string) {
  const saved=store.contents.read({ownerKind:'prompt-publish',ownerId,relativePath:'receipt'});
  return saved ? z.object({id:ResourceIdSchema,rev:z.number().int().min(2).safe()}).parse(JSON.parse(Buffer.from(saved).toString())) : null;
}

export function promptOperations(database:Pick<DbHandle,'read'>,root:string,authorize:Authorize):OperationReader {
  return {
    async lookupOperation(user,key) {
      if(!user.roles.includes('configurator') || !OperationKey.safeParse(key).success) return null;
      return database.read(store=>{
        const saved=receipt(store,requestOwner(user,key));
        if(!saved) return null;
        const grant=authorize(store,user,saved.id);
        if(!grant) return null;
        const item=promptEditions(store,root,saved.id,grant.original).edition(saved.rev);
        if(!grant.available(item.version)) return null;
        return {orgId:user.orgId,userId:user.userId,sequence:1,
          operation:{requestId:key,operationId:item.version,resourceId:saved.id,state:'committed' as const,code:null}};
      });
    },
    // Publication is visible only after commit.
    async waitForChange() {},
  };
}

/** Bind this route to one trusted workspace and its imported resource directory. */
export function createPromptRoute(database:Pick<DbHandle,'transaction'>,root:string,
  authorize:Authorize) {
  const pages=new Map<string,{actor:string;before:number}>();
  return async(request:Request,user:Principal)=>{
    const {pathname,searchParams:q}=new URL(request.url);
    const path=/^\/api\/v1\/prompts\/([^/]+)\/(versions|preview)$/.exec(pathname);
    if(!path || !user.roles.includes('configurator')) return missing();
    const list=request.method==='GET' && path[2]==='versions';
    if(!list && request.method!=='POST') return missing();
    let id:string;
    try { id=ResourceIdSchema.parse(decodeURIComponent(path[1]!)); } catch { return invalid(); }
    const actor=JSON.stringify([user.orgId,user.userId,id]);
    const size=q.get('limit')??'20',cursor=q.get('cursor');
    if((!list && q.size) || !/^[1-9]\d*$/.test(size) || Number(size)>100 ||
      [...q.keys()].some(k=>!['limit','cursor'].includes(k)||q.getAll(k).length!==1)) return invalid();
    if(!list && request.headers.get('content-type')?.split(';')[0]!=='application/json') return invalid();
    const draft=list?null:input.safeParse(await request.json().catch(()=>null));
    if(draft && !draft.success) return invalid();
    try {
      return await database.transaction(store=>{
        const grant=authorize(store,user,id);
        if(!grant) return missing();
        const book=promptEditions(store,root,id,grant.original);
        if(!draft){
          const page=cursor===null?undefined:pages.get(cursor);
          if(cursor!==null && page?.actor!==actor) return invalid();
          let rev=(page?.before??book.latest+1)-1;
          const items=[];
          for(;rev>=1 && items.length<Number(size);rev--){
            const row=book.edition(rev);
            if(grant.available(row.version)) items.push(row);
          }
          let next:string|null=null;
          if(rev>=1){
            next=crypto.randomUUID();
            if(pages.size>=512) pages.delete(pages.keys().next().value!);
            pages.set(next,{before:rev+1,actor});
          }
          return reply({items,next});
        }
        const {base,body}=draft.data;
        const current=book.edition(book.latest);
        if(path[2]==='preview'){
          if(base!==current.version) return failure(412,'stale_revision');
          if(!grant.available(base)) return failure(409,'resource_required_unavailable');
          return reply({before:current.body,after:body});
        }
        const key=OperationKey.safeParse(request.headers.get('Idempotency-Key'));
        const match=/^"(0|[1-9]\d*)"$/.exec(request.headers.get('If-Match')??'');
        if(!key.success || !match || !Number.isSafeInteger(Number(match[1]))) return invalid();
        const owner=requestOwner(user,key.data);
        const saved=receipt(store,owner);
        if(saved){
          if(saved.id!==id) return failure(409,'intent_conflict');
          const prior=book.edition(saved.rev);
          if(!grant.available(prior.version)) return missing();
          if(prior.body!==body || prior.rev!==Number(match[1])+1 || book.edition(prior.rev-1).version!==base)
            return failure(409,'intent_conflict');
          return reply({version:prior.version,rev:prior.rev},201);
        }
        if(current.version!==base || current.rev!==Number(match[1])) return failure(412,'stale_revision');
        if(!grant.available(base) || grant.count>=RESOURCE_LIMITS.packages) return failure(409,'resource_required_unavailable');
        return reply(book.publishPrompt(current,body,owner),201);
      });
    } catch {return failure(503,'effect_unknown');}
  };
}
