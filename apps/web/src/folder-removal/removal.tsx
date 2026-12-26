import {useCallback} from 'react';
import {z} from 'zod';
import {RemoveFolder,type RemovalPort} from '../../../../packages/ui/src/folder-removal/remove-folder.tsx';

const receipt=z.object({operationId:z.string().min(1).max(128)});
const status=receipt.extend({state:z.enum(['pending','done','failed']),remaining:z.number().int().nonnegative().safe()});

export function FolderRemoval({csrf,...props}:Pick<RemovalPort,'folder'|'scope'|'invalidate'>&{csrf:string}){
  const progress=useCallback<RemovalPort['progress']>(async(id,signal)=>{
    const response=await fetch('/api/v1/me/cleanup/'+encodeURIComponent(id),{signal,cache:'no-store'});
    if(!response.ok)throw response.status;
    return status.parse(await response.json());
  },[]);
  return <RemoveFolder {...props} progress={progress} confirmRemoval={async key=>{
    const response=await fetch('/api/v1/me/folders/'+props.folder.id+'?confirm=true',{method:'DELETE',
      headers:{'If-Match':'"'+props.folder.rev+'"','Idempotency-Key':key,'X-Flowmate-CSRF':csrf}});
    if(!response.ok)throw response.status;
    return receipt.parse(await response.json()).operationId;
  }}/>;
}
