import {z} from 'zod';
import {OperationKey,type Principal} from '@flowmate/contracts';
import {providerSchema,permissionChange,connectionCheck} from '../../../../packages/contracts/src/oa-connection.ts';
import {ConnectionFailure,type connectionAuthority} from '../../../../packages/core/src/oa/identity.ts';
import {failure} from '../dispatch.ts';

type Authority=ReturnType<typeof connectionAuthority>;
const reply=(body:unknown)=>Response.json(body,{headers:{'Cache-Control':'no-store'}});
const missing=()=>failure(404,'not_found');
const invalid=()=>failure(422,'input_invalid');

// Receipts have the same lifetime as the connector. A prior request cannot re-enable a stopped grant.
export function createConnectionRoute(authorities:readonly Authority[]){
  const receipts=new Map<string,{intent:string;result:Promise<unknown>}>();
  return async(request:Request,actor:Principal):Promise<Response>=>{
    const url=new URL(request.url);
    const match=/^\/api\/v2\/workspaces\/([^/]+)\/oa\/(capabilities|connections\/([^/]+)(?:\/(check|templates))?)$/.exec(url.pathname);
    if(!match)return missing();
    try{
      const workspace=OperationKey.parse(decodeURIComponent(match[1]));
      const id=match[3]?OperationKey.parse(decodeURIComponent(match[3])):undefined;
      const provider=providerSchema.optional().parse(url.searchParams.get('provider')??undefined);
      if(url.searchParams.size!==Number(!!provider))return invalid();
      const choices=authorities.filter(a=>a.workspaceId===workspace&&a.orgId===actor.orgId&&a.allowed(actor));
      if(!choices.length)return failure(403,'forbidden');
      const matches=choices.filter(a=>(!id||a.connectionId===id)&&(!provider||a.provider===provider));
      if(matches.length!==1)return missing();
      const target=matches[0];
      if(request.method==='GET'){
        if(id&&match[4]!=='templates')return missing();
        if(id&&!provider)return invalid();
        return reply(await target.capabilities(actor,!!id));
      }
      const check=match[4]==='check';
      if(!id||match[4]==='templates'||request.method!==(check?'POST':'PATCH'))return missing();
      if(!actor.roles.includes('admin'))return failure(403,'forbidden');
      if(provider||request.headers.get('content-type')?.split(';')[0]!=='application/json')return invalid();
      const key=OperationKey.parse(request.headers.get('Idempotency-Key'));
      const body=await request.json().catch(()=>null);
      const input=check?connectionCheck.parse(body):permissionChange.parse(body);
      if('revision' in input&&request.headers.get('If-Match')!=='"'+input.revision+'"')return invalid();
      const owner=JSON.stringify([actor.orgId,workspace,actor.userId,key]);
      const intent=JSON.stringify([id,input]);
      let receipt=receipts.get(owner);
      if(receipt&&receipt.intent!==intent)return failure(409,'intent_conflict');
      if(!receipt){
        const result='configRef' in input?target.inspect(actor,input.configRef):target.configure(actor,input);
        receipt={intent,result};
        receipts.set(owner,receipt);
        void result.catch(()=>{receipts.delete(owner);});
      }
      const response=await receipt.result;
      return target.allowed(actor)?reply(response):failure(403,'forbidden');
    }catch(error){
      if(error instanceof ConnectionFailure)return failure(error.status,error.code);
      if(error instanceof z.ZodError||error instanceof URIError)return invalid();
      return failure(503,'unavailable');
    }
  };
}
