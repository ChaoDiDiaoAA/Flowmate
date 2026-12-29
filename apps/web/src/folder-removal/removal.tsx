import {useCallback} from 'react';
import {z} from 'zod';
import {useWorkspaceRead} from '../layout/use-workspace-read';
import {RemoveFolder,type RemovalPort} from '../../../../packages/ui/src/folder-removal/remove-folder.tsx';

const receipt=z.object({operationId:z.string().min(1).max(128)});
const status=receipt.extend({state:z.enum(['pending','done','failed']),remaining:z.number().int().nonnegative().safe()});

export function CleanupStatus({operationId}:{operationId:string}){
  const {data,retry,notice}=useWorkspaceRead('/api/v1/me/cleanup/'+encodeURIComponent(operationId),status);
  if(notice)return notice;
  if(!data||data.operationId!==operationId)return <p role="alert">清理回执不匹配。</p>;
  return <div role="status">
    {{pending:'清理中',done:'清理完成',failed:'清理失败，原目录仍不可见'}[data.state]} · 剩余 {data.remaining} 项
    {data.state!=='done'&&<button type="button" onClick={retry}>刷新清理进度</button>}
  </div>;
}

export function FolderRemoval({csrf,onReceipt,...props}:Pick<RemovalPort,'folder'|'scope'|'invalidate'>&{csrf:string;onReceipt?(id:string):void}){
  const progress=useCallback<RemovalPort['progress']>(async(id,signal)=>{
    const response=await fetch('/api/v1/me/cleanup/'+encodeURIComponent(id),{signal,cache:'no-store'});
    if(!response.ok)throw response.status;
    return status.parse(await response.json());
  },[]);
  return <RemoveFolder {...props} progress={progress} confirmRemoval={async key=>{
    const response=await fetch('/api/v1/me/folders/'+props.folder.id+'?confirm=true',{method:'DELETE',
      headers:{'If-Match':'"'+props.folder.rev+'"','Idempotency-Key':key,'X-Flowmate-CSRF':csrf}});
    if(!response.ok)throw response.status;
    const operationId=receipt.parse(await response.json()).operationId;
    onReceipt?.(operationId);
    return operationId;
  }}/>;
}
