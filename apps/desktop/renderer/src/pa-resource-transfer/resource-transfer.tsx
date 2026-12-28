import { useEffect, useRef, useState } from 'react';
import { CLOUD_RESOURCE_CHUNK_BYTES, CloudResourceReceiptSchema, CloudResourceStatusSchema, type CloudResourceReceipt,
  type ResourceManifest, type ResourceRef, type Result } from '@flowmate/contracts';

type Props={
  workspaceId:string;
  uploadId:string;
  refValue:ResourceRef;
  files:ResourceManifest['files'];
  status(signal:AbortSignal):Promise<unknown>;
  resumeUpload(input:{workspaceId:string;ref:ResourceRef}):Promise<Result<CloudResourceReceipt>>;
};

export function ResourceTransfer(props:Props){
  const ref=props.refValue;
  return <Transfer key={JSON.stringify([props.workspaceId,props.uploadId,ref.kind,ref.id,ref.version,props.files])} {...props}/>;
}
function Transfer({workspaceId,uploadId,refValue:ref,files,status,resumeUpload}:Props){
  const totalBytes=files.reduce((sum,file)=>sum+file.bytes,0);
  const totalChunks=files.reduce((sum,file)=>sum+Math.ceil(file.bytes/CLOUD_RESOURCE_CHUNK_BYTES),0);
  const [confirmed,setConfirmed]=useState<{bytes:number;chunks:number}|null>(null);
  const [message,setMessage]=useState('');
  const [ready,setReady]=useState(false);
  const [published,setPublished]=useState(false);
  const [revoked,setRevoked]=useState(false);
  const [busy,setBusy]=useState(false);
  const running=useRef<AbortController|null>(null);
  const offsets=useRef(new Map<string,number>());
  const matches=(receipt:CloudResourceReceipt)=>receipt.workspaceId===workspaceId && receipt.uploadId===uploadId &&
    receipt.ref.kind===ref.kind && receipt.ref.id===ref.id && receipt.ref.version===ref.version;
  function revoke(){
    running.current?.abort();setConfirmed(null);setRevoked(true);
  }
  async function run(write:boolean){
    if(running.current || revoked || write && (!ready || published))return;
    const controller=new AbortController();
    running.current=controller;setBusy(true);setMessage('');setReady(false);
    try{
      if(write){
        const result=await resumeUpload({workspaceId,ref});
        if(controller.signal.aborted)return;
        if(!result.ok){
          if(['forbidden','permission_denied','cloud_workspace_forbidden'].includes(result.error.code)){revoke();return;}
          throw Error();
        }
        if(!matches(CloudResourceReceiptSchema.parse(result.data)))throw Error();
      }
      const raw=await status(controller.signal);
      if(controller.signal.aborted)return;
      if(raw===null){revoke();return;}
      const progress=CloudResourceStatusSchema.parse(raw);
      const count=progress.files.reduce((sum,file)=>sum+file.offset,0);
      const complete=progress.status==='completed';
      const next=new Map(progress.files.map(file=>[file.path,file.offset]));
      if(progress.workspaceId!==workspaceId || progress.uploadId!==uploadId ||
        next.size!==files.length || next.size!==progress.files.length ||
        files.some(file=>{
          const offset=next.get(file.path);
          return offset===undefined || offset>file.bytes || offset<(offsets.current.get(file.path)??0) ||
            (offset<file.bytes && offset%CLOUD_RESOURCE_CHUNK_BYTES!==0);
        }) ||
        complete!==!!progress.receipt || complete && count!==totalBytes ||
        progress.receipt && !matches(progress.receipt))throw Error();
      const chunks=progress.files.reduce((sum,file)=>sum+Math.ceil(file.offset/CLOUD_RESOURCE_CHUNK_BYTES),0);
      offsets.current=next;setConfirmed({bytes:count,chunks});setPublished(complete);setReady(true);
      if(complete)setMessage('原版本已发布。');
      else if(!count)setMessage('还没有已确认的分块。');
      else setMessage('资源传输已中断。仅续传同一版本已授权的剩余内容。');
    }catch{if(!controller.signal.aborted)setMessage('结果待查，请先核对原传输进度。');}
    finally{if(running.current===controller){running.current=null;setBusy(false);}}
  }
  useEffect(()=>{
    void run(false);
    window.addEventListener('flowmate:session-change',revoke);
    return ()=>{running.current?.abort();running.current=null;window.removeEventListener('flowmate:session-change',revoke);};
  },[]);
  if(revoked)return <p role="alert">当前资源不可访问。</p>;
  return <section aria-label="资源续传">
    <h3>{ref.id} · {ref.version}</h3>
    <p>目标 Docker 自托管 · {workspaceId}</p>
    <p role="status">{busy?'正在核对原始传输…':message}</p>
    {confirmed!==null && <><progress aria-label="已确认字节" value={confirmed.bytes} max={totalBytes}/>
      <p>已确认 {confirmed.bytes} / {totalBytes} 字节</p>
      <p>已确认 {confirmed.chunks} / {totalChunks} 分块</p></>}
    <button type="button" disabled={busy} onClick={()=>void run(false)}>核对进度</button>
    {!published && <button type="button" disabled={!ready||busy} onClick={()=>void run(true)}>续传原版本</button>}
  </section>;
}
