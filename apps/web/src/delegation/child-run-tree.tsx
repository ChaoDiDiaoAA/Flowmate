import {memo,useEffect,useRef,useState} from 'react';
import {z} from 'zod';
import './child-run-tree.css';

const id=z.number().positive().int().safe();
const child=z.object({childId:id,parentRunId:id,callId:id,revision:id,description:z.string(),status:z.string(),
  stopping:z.boolean(),occupied:z.boolean(),generated:z.boolean(),received:z.boolean()});
const page=z.object({items:z.array(child),occupied:z.number().nonnegative().int(),next:z.string().nullable()});
type Row=z.infer<typeof child>;

const Child=memo(function Child({item,stop,disabled}:{item:Row;stop?:()=>void;disabled:boolean}){
  return <details>
    <summary>{item.description} · 调用 {item.callId}</summary>
    <p>{item.generated?'报告已生成':'尚无报告'} · {item.received?'父任务已接收':'父任务未确认接收'}</p>
    <p>{item.occupied?'仍占用名额':'已确认停止，名额已释放'}</p>
    {stop&&item.occupied&&<button disabled={disabled||item.stopping} type="button" onClick={stop}>
      {item.stopping?'正在停止':'停止分工'}</button>}
  </details>;
});

export function ChildRunTree(props:{scope:string;runId:number;csrf?:string}){
  return <Tree key={JSON.stringify([props.scope,props.runId,!!props.csrf])} {...props}/>;
}
function Tree({runId,csrf}:{runId:number;csrf?:string}){
  const url='/api/v1/runs/'+id.parse(runId)+'/delegations';
  const [data,setData]=useState<z.infer<typeof page>>();
  const [notice,setNotice]=useState('');
  const [busy,setBusy]=useState(false);
  const [pending,setPending]=useState<{item:Row;key:string}>();
  const request=useRef<AbortController|null>(null);
  const gate=useRef(false);
  function denied(status:number){
    if(![401,403,404].includes(status))return false;
    setData(undefined);setPending(undefined);setNotice('分工记录不可见。');return true;
  }
  async function read(cursor?:string){
    request.current?.abort();
    const call=new AbortController();
    request.current=call;
    setBusy(true);
    try{
      const response=await fetch(url+(cursor?'?cursor='+encodeURIComponent(cursor):''),{signal:call.signal,cache:'no-store',redirect:'error'});
      if(call.signal.aborted||denied(response.status))return;
      if(!response.ok)throw Error('unavailable');
      const result=page.parse(await response.json());
      if(call.signal.aborted)return;
      if(result.items.some(row=>row.parentRunId!==runId))throw Error('wrong_parent');
      setData(old=>{
        if(!old||!cursor)return result;
        const rows=new Map(old.items.map(row=>[row.childId,row]));
        for(const row of result.items)rows.set(row.childId,row);
        return {...result,items:[...rows.values()]};
      });
      setPending(old=>old&&result.items.some(row=>row.childId===old.item.childId&&(!row.occupied||row.stopping))?undefined:old);
    }catch{if(!call.signal.aborted)setNotice('分工读取失败，请刷新。');}
    finally{if(!call.signal.aborted)setBusy(false);}
  }
  useEffect(()=>{void read();return ()=>request.current?.abort();},[]);
  async function stop(item:Row){
    if(!csrf||gate.current||pending&&pending.item.childId!==item.childId)return;
    gate.current=true;setBusy(true);
    const command=pending??{item,key:crypto.randomUUID()};
    setPending(command);
    const signal=request.current?.signal;
    try{
      const response=await fetch(url+'/'+item.childId+'/stop',{method:'POST',signal,
        headers:{'Idempotency-Key':command.key,'If-Match':'"'+command.item.revision+'"','X-Flowmate-CSRF':csrf}});
      if(signal?.aborted||denied(response.status))return;
      if(response.status>=500)throw Error('unknown');
      setPending(undefined);
      setNotice(response.ok?'停止请求已受理，请核对名额。':'状态已变化，请核对原执行。');
      await read();
    }catch{if(!signal?.aborted)setNotice('停止结果待查，请刷新原记录。');}
    finally{gate.current=false;if(!signal?.aborted)setBusy(false);}
  }
  return <section className="child-run-tree" aria-label="执行分工">
    <header><h2>执行分工</h2><button type="button" disabled={busy} onClick={()=>void read()}>刷新分工</button></header>
    <p role="status">{busy?'正在核对…':notice}</p>
    {data&&<p>已占用 {data.occupied} 个名额</p>}
    {data&&!data.items.length&&<p>暂时没有分工。</p>}
    {data?.items.map(item=><Child key={item.callId} item={item} stop={csrf?()=>void stop(item):undefined} disabled={busy||!!pending&&pending.item.childId!==item.childId}/>)}
    {data?.next&&<button type="button" disabled={busy} onClick={()=>void read(data.next!)}>更早的分工</button>}
  </section>;
}
