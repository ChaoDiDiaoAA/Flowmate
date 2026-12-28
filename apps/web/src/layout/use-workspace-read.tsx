import { useEffect, useState } from 'react';

// Discard stale data when the requested object changes or the session is revoked.
export function useWorkspaceRead<T>(url:string, schema:{parse(input:unknown):T}, personal?:boolean) {
  const [value,setValue]=useState<{url:string;personal?:boolean;data:T}>();
  const [failure,setFailure]=useState('');
  const [revision,refresh]=useState(0);
  useEffect(()=>{
    const controller=new AbortController();
    setFailure('');setValue(undefined);
    const deny=()=>{controller.abort();setValue(undefined);setFailure('当前工作区的访问权限已失效。')};
    window.addEventListener('flowmate:session-change',deny);
    void (async()=>{
      try{
        const r=await fetch(url,{headers:personal===undefined?undefined:{'X-Flowmate-View':personal?'personal':'finance'},cache:'no-store',redirect:'error',
          signal:AbortSignal.any([controller.signal,AbortSignal.timeout(10000)])});
        if(controller.signal.aborted)return;
        if([401,403,404].includes(r.status))return deny();
        if(!r.ok)throw Error();
        const data=schema.parse(await r.json());
        if(!controller.signal.aborted)setValue({url,personal,data});
      }catch{if(!controller.signal.aborted)setFailure('暂时无法读取，请检查服务连接。')}
    })();
    return ()=>{controller.abort();window.removeEventListener('flowmate:session-change',deny)};
  },[url,schema,revision,personal]);
  const retry=()=>refresh(x=>x+1);
  const data=value?.url===url&&value.personal===personal?value.data:undefined;
  return {data,retry,notice:failure?<p role="alert">{failure} <button onClick={retry}>重试</button></p>:
    !data?<p role="status">正在读取…</p>:null};
}
