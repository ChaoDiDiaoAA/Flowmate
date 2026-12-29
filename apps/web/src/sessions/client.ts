import {z} from 'zod';
import type {DirectoryPort} from '../../../../packages/ui/src/session-directory/session-directory.tsx';

const id=z.number().positive().int().safe();
const row=z.object({sessionId:id,rev:id,title:z.string(),archived:z.boolean(),updatedAt:z.string()});
const list=z.object({items:z.array(row),next:z.string().nullable()});
const detail=z.object({session:row,provider:z.literal('native'),referenceIds:z.array(id),documents:z.array(z.object({id,version:z.string().min(1)})).optional()});

export function folderSessionClient(folderId:number,csrf:string):DirectoryPort{
  const base='/api/v1/me/folders/'+id.parse(folderId)+'/sessions';
  async function send(path:string,options:RequestInit){
    const response=await fetch(base+path,{...options,cache:'no-store',redirect:'error'});
    if(!response.ok)throw Error(String(response.status));
    return response;
  }
  return {
    async list(q,archived,cursor,signal){
      const query=new URLSearchParams({q,archived:String(archived),limit:'25'});
      if(cursor)query.set('cursor',cursor);
      return list.parse(await (await send('?'+query,{signal})).json());
    },
    async detail(target,signal){
      const data=detail.parse(await (await send('/'+target,{signal})).json());
      if(data.session.sessionId!==target)throw Error('404');
      return data;
    },
    async write(command,key){
      const {kind,item,body}=command;
      const path=item?'/'+item.sessionId:'';
      const method={create:'POST',branch:'POST',change:'PATCH',remove:'DELETE'}[kind];
      const response=await send(path+(kind==='branch'?'/branches':''),{
        method,headers:{'Idempotency-Key':key,'X-Flowmate-CSRF':csrf,'Content-Type':'application/json',...(item?{'If-Match':'"'+item.rev+'"'}:{})},
        body:JSON.stringify(body),signal:AbortSignal.timeout(15000)
      });
      if(kind==='remove'&&response.status===204)return;
      if(kind==='change'&&response.status===200){
        if(row.parse((await response.json()).session).sessionId!==item?.sessionId)throw Error('unknown');
        return;
      }
      if(response.status!==201)throw Error('unknown');
      const receipt=await response.json();
      if(kind==='branch'&&receipt.parentSessionId!==item?.sessionId)throw Error('unknown');
      return id.parse(receipt.sessionId);
    }
  };
}
