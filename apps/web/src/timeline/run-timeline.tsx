import './run-timeline.css';
import {useEffect,useState} from 'react';

type Target={scope:string;runId:number;personal?:boolean;todoId?:number;workId?:number};
type Activity={eventId:number;runId:number;label:string;occurredAt:string};
type Call={callId:string;tool:string;state:'done'|'running'|'failed';elapsedMs:number|null};
type Page<T>={items:T[];next:string|null;modelMs?:number|null;waitMs?:number|null};
const duration=(value?:number|null)=>value===null||value===undefined?'不可用':value+' 毫秒';

export function RunTimeline(target:Target){
  return <History key={JSON.stringify([target.scope,target.personal,target.runId,target.todoId,target.workId])} {...target}/>;
}

function History({runId,todoId,workId,personal}:Target){
  const filters=new URLSearchParams();
  if(todoId)filters.set('todoId',String(todoId));
  if(workId)filters.set('workId',String(workId));
  const [denied,setDenied]=useState(false);
  const [failed,setFailed]=useState(false);
  const [activity,setActivity]=useState<Page<Activity>>();
  const [calls,setCalls]=useState<Page<Call>>();
  const [query,request]=useState<{kind:'all'|'calls'|'activity';cursor?:string}|null>({kind:'all'});
  const filter=filters.toString();
  useEffect(()=>{
    if(!query)return;
    const controller=new AbortController();
    const {signal}=controller;
    async function read<T>(path:string,params:string):Promise<Page<T>>{
      const search=new URLSearchParams(params);
      if(query?.cursor)search.set('cursor',query.cursor);
      const result=await fetch('/api/v1/'+path+'?'+search,{signal,cache:'no-store',redirect:'error',headers:personal?{'X-Flowmate-View':'personal'}:undefined});
      if(!result.ok)throw result.status;
      return result.json();
    }
    const merge=<T,>(page:Page<T>,previous:Page<T>|undefined,key:(row:T)=>number|string)=>{
      const items=new Map((query.cursor?previous?.items:[])?.map(row=>[key(row),row]));
      for(const row of page.items)items.set(key(row),row);
      return {...page,items:Array.from(items.values())};
    };
    void Promise.all([
      query.kind==='calls'?null:read<Activity>('activity',filter),
      query.kind==='activity'?null:read<Call>('runs/'+runId+'/timeline',''),
    ]).then(([events,tools])=>{
      if(signal.aborted)return;
      if(events)setActivity(old=>merge({...events,items:events.items.filter(row=>row.runId===runId)},old,row=>row.eventId));
      if(tools)setCalls(old=>merge(tools,old,row=>row.callId));
      request(null);
    }).catch(status=>{
      if(signal.aborted)return;
      setActivity(undefined);setCalls(undefined);request(null);
      if([401,403,404].includes(status))setDenied(true);
      else setFailed(true);
    });
    return ()=>controller.abort();
  },[query,filter,runId,personal]);
  const measured=calls?.items.filter(call=>call.elapsedMs!==null)??[];
  const total=measured.reduce((sum,row)=>sum+row.elapsedMs!,0);
  const slowest=measured.reduce<Call|undefined>((best,row)=>!best||row.elapsedMs!>best.elapsedMs!?row:best,undefined);
  return <section aria-label="活动与调用" className="run-timeline">
    <button type="button" disabled={!!query} onClick={()=>{
      setDenied(false);setFailed(false);request({kind:'all'});
    }}>重新读取</button>
    {query&&<p role="status">正在读取记录…</p>}
    {denied&&<p role="alert">记录不可见。</p>}
    {failed&&<p role="alert">读取失败，请重试。</p>}
    {activity&&<>
      <h3>办理进度</h3>
      {!activity.items.length&&<p>暂无活动。</p>}
      <ol>{activity.items.map(row=><li key={row.eventId}>{row.label} · 运行 {row.runId} · <time dateTime={row.occurredAt}>
        {new Date(row.occurredAt).toLocaleString('zh-CN')}</time></li>)}</ol>
      {activity.next&&<button disabled={!!query} onClick={()=>request({kind:'activity',cursor:activity.next!})}>更多活动</button>}
    </>}
    {calls&&<>
      <h3>运行 {runId}</h3>
      <p>模型 {duration(calls.modelMs)} · 等待 {duration(calls.waitMs)}</p>
      {slowest&&<p>已加载的实测调用中，最慢的是调用 {slowest.callId}，耗时 {duration(slowest.elapsedMs)}
        {total>0&&'，占实测工具耗时的 '+(100*slowest.elapsedMs!/total).toFixed(1)+'%'}</p>}
      {!calls.items.length&&<p>暂无调用。</p>}
      <ol>{calls.items.map(row=><li key={row.callId}>调用 {row.callId} · {row.tool==='progress'?'办理步骤':row.tool} · {
        {done:'已完成',running:'进行中',failed:'未完成'}[row.state]} · {duration(row.elapsedMs)}</li>)}</ol>
      {calls.next&&<button disabled={!!query} onClick={()=>request({kind:'calls',cursor:calls.next!})}>更多调用</button>}
    </>}
  </section>;
}
