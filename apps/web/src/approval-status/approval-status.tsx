import { useEffect, useState } from 'react';
import { z } from 'zod';
import './approval-status.css';

const id=z.number().int().positive().safe();
const row=z.object({actionId:id,attemptId:id,kind:z.enum(['browser','desktop']),
  state:z.enum(['pending','approved','denied','expired'])}).strict();
const page=z.object({items:z.array(row).max(100),next:z.string().min(1).max(512).nullable()}).strict();
const status={pending:'请在原设备审批',approved:'已批准一次，执行结果请在原设备核对',denied:'已拒绝',expired:'授权已失效'};

export function ApprovalStatus({scope,workId}:{scope:string;workId:number}) {
  return <ApprovalList key={JSON.stringify([scope,workId])} workId={workId}/>;
}
function ApprovalList({workId}:{workId:number}) {
  const [data,setData]=useState<z.infer<typeof page>>();
  const [cursor,setCursor]=useState<string|null>(null);
  const [refresh,setRefresh]=useState(0);
  const [unavailable,setUnavailable]=useState(false);
  const [error,setError]=useState(false);
  useEffect(()=>{
    const controller=new AbortController();
    const clear=()=>{ controller.abort(); setUnavailable(true); setData(undefined); };
    const reload=()=>{ setCursor(null); setRefresh(v=>v+1); };
    window.addEventListener('flowmate:session-change',clear);
    window.addEventListener('online',reload);
    async function read(){
      setData(undefined); setError(false);
      const q=new URLSearchParams({limit:'20'});
      if(cursor) q.set('cursor',cursor);
      try {
        const response=await fetch('/api/v1/works/'+workId+'/approvals?'+q,{cache:'no-store',redirect:'error',
          signal:AbortSignal.any([controller.signal,AbortSignal.timeout(12000)])});
        if(controller.signal.aborted) return;
        if([401,403,404].includes(response.status)){ clear(); return; }
        if(!response.ok) throw Error();
        const saved=page.parse(await response.json());
        if(!controller.signal.aborted) setData(saved);
      } catch { if(!controller.signal.aborted) setError(true); }
    }
    if(!unavailable) void read();
    return ()=>{
      controller.abort();
      window.removeEventListener('flowmate:session-change',clear);
      window.removeEventListener('online',reload);
    };
  },[workId,cursor,refresh,unavailable]);
  if(unavailable) return <p role="alert">当前事项不可访问。</p>;
  return <section className="approval-status" aria-label="设备审批">
    <h2>设备审批</h2>
    <p>请回到发起请求的桌面端，核对目标后决定是否批准。</p>
    {error && <p role="alert">读取失败，请重新查询。</p>}
    {!error && !data && <p role="status">正在查询审批状态…</p>}
    {data && !data.items.length && <p role="status">暂无设备审批记录。</p>}
    {data && <ul>{data.items.map(item=><li key={item.kind+item.actionId}>
      <strong>{item.kind==='browser'?'网页读取':'桌面操作'} #{item.actionId}</strong>
      <span>尝试 {item.attemptId} · {status[item.state]}</span>
    </li>)}</ul>}
    <button type="button" onClick={()=>{setCursor(null);setRefresh(v=>v+1);}}>刷新状态</button>
    {data?.next && <button type="button" onClick={()=>setCursor(data.next)}>下一页</button>}
  </section>;
}
