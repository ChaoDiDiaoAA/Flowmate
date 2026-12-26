import {useEffect,useRef,useState} from 'react';
import {z} from 'zod';
import {workEntry,type WorkEntry} from '../../../../packages/contracts/src/work-memory.ts';

type Target={location:string;workspace:string;workId:number;itemId:number;phaseId:number;revision:number;csrf:string;
  operation:(id:string,signal:AbortSignal)=>Promise<'pending'|'saved'|'forgotten'>};
type Intent={key:string;revision:number;path:string;method:'POST'|'DELETE'|'PATCH';body?:string};
const page=z.object({items:z.array(workEntry),next:z.string().nullable()});
const policy=z.object({allowRecall:z.boolean(),rev:z.number().int().safe()});
const receipt=z.object({operationId:z.string().min(1).max(128)});

export function WorkMemoryConsent(props:Target){
  return <Panel key={JSON.stringify([props.location,props.workspace,props.workId,props.itemId,props.phaseId])} {...props}/>;
}
function Panel({location,workId,itemId,phaseId,revision,csrf,operation}:Target){
  const root='/api/v1/works/'+workId;
  const current=useRef<AbortController|null>(null);
  const [items,setItems]=useState<WorkEntry[]>([]),[next,setNext]=useState<string|null>(null);
  const [binding,show]=useState<z.infer<typeof policy>>();
  const [pending,hold]=useState<Intent>(),[ticket,save]=useState('');
  const [text,edit]=useState(''),[query,search]=useState(''),[shared,share]=useState(false);
  const [busy,wait]=useState(false),[notice,notify]=useState('');
  async function refresh(intent?:Intent,cursor?:string){
    if(current.current)return;
    const controller=new AbortController();
    current.current=controller;wait(true);notify('');
    const {signal}=controller;
    async function request(path:string,init?:RequestInit){
      const response=await fetch(root+path,{...init,signal,cache:'no-store'});
      if(!response.ok)throw response.status;
      return response.json();
    }
    try{
      let id=ticket;
      if(intent){
        const result=await request(intent.path,{method:intent.method,body:intent.body,headers:{
          'X-Flowmate-CSRF':csrf,'Idempotency-Key':intent.key,'If-Match':'"'+intent.revision+'"','Content-Type':'application/json'}});
        if(intent.method!=='PATCH')id=receipt.parse(result).operationId;
        hold(undefined);save(id);intent=undefined;
      }
      if(id){
        const state=await operation(id,signal);
        if(state==='pending')notify('原操作待确认。');
        else{
          notify(state==='saved'?'偏好已保存。':'偏好已遗忘。');
          save('');if(state==='saved')edit('');
        }
      }
      const params=new URLSearchParams({q:query});
      if(cursor)params.set('cursor',cursor);
      const updated=policy.parse(await request('/memory-policy'));
      const data=page.parse(await request('/memories?'+params));
      if(signal.aborted)return;
      show(updated);
      setItems(old=>cursor?[...old,...data.items]:data.items);
      setNext(data.next);
    }catch(error){
      if(signal.aborted)return;
      setItems([]);setNext(null);show(undefined);
      if(intent&&!(typeof error==='number'&&error>=400&&error<500)){
        hold(intent);notify('结果未知，请核对原操作。');
      }else{
        hold(undefined);
        if([401,403,404].includes(Number(error))){edit('');search('');save('');}
        notify('无法确认当前授权或版本，请重新查询。');
      }
    }finally{if(current.current===controller){current.current=null;wait(false);}}
  }
  useEffect(()=>{
    void refresh();
    return ()=>{current.current?.abort();current.current=null;};
  },[root]);
  const blocked=busy||!!ticket||!!pending;
  return <section aria-label="事项记忆">
    <p>{location} · 事项 {workId} · 票项 {itemId} · 阶段 {phaseId}</p>
    <label>搜索记忆<input disabled={busy} value={query} onChange={event=>{search(event.target.value);setNext(null);setItems([]);}}/></label>
    <button disabled={busy} onClick={()=>void refresh(pending)}>{ticket||pending?'核对原操作':'查询'}</button>
    {notice&&<p role="status">{notice}</p>}
    {binding&&<>
      <button disabled={blocked} onClick={()=>void refresh({key:crypto.randomUUID(),path:'/memory-policy',revision:binding.rev,
        method:'PATCH',body:JSON.stringify({allowRecall:!binding.allowRecall})})}>{binding.allowRecall?'暂停召回':'恢复召回'}</button>
      <label>要记住的偏好<textarea disabled={blocked} value={text} maxLength={2000} onChange={e=>edit(e.target.value)}/></label>
      <label><input type="checkbox" disabled={blocked} checked={shared} onChange={e=>share(e.target.checked)}/>允许同位置的本人其他获准事项使用</label>
      <button disabled={blocked||!text.trim()} onClick={()=>{
        if(window.confirm('确认保存填写的偏好？'))void refresh({key:crypto.randomUUID(),path:'/memories',method:'POST',
          revision,body:JSON.stringify({itemId,phaseId,text,confirmed:true,scope:shared?'location':'work'})});
      }}>确认保存</button>
      {!busy&&!items.length&&<p>暂无可见记忆。</p>}
      <ul>{items.map(row=><li key={row.memoryId}>
        <p>{row.text}</p><small>事项 {row.workId} · 票项 {row.itemId} · 阶段 {row.phaseId}</small>
        {row.workId===workId&&<button disabled={blocked} onClick={()=>{
          if(window.confirm('确认遗忘这条偏好？'))void refresh({key:crypto.randomUUID(),path:'/memories/'+row.memoryId,
            revision:row.rev,method:'DELETE'});
        }}>遗忘</button>}
      </li>)}</ul>
      {next&&<button disabled={blocked} onClick={()=>void refresh(undefined,next)}>更多记忆</button>}
    </>}
  </section>;
}
