import {useEffect,useRef,useState} from 'react';
import './directory.css';

type Row={sessionId:number;title:string;rev:number;archived:boolean;updatedAt:string};
type DocumentRef={id:number;version:string};
type Command={kind:'create'|'branch'|'change'|'remove';item?:Row;body?:{document?:DocumentRef;title?:string;referenceIds?:number[];archived?:boolean;messageId?:number}};
type Details={session:Row;provider:string;referenceIds:number[];documents?:DocumentRef[]};
export type DirectoryPort={
  list(q:string,archived:boolean,cursor:string|null,signal:AbortSignal):Promise<{items:Row[];next:string|null}>;
  detail(id:number,signal:AbortSignal):Promise<Details>;
  write(command:Command,key:string):Promise<number|void>;
};

export function SessionDirectory({port,open,unbind,referenceIds=[],message}:{
  port:DirectoryPort;open(id:number):void;unbind?(id:number):void;referenceIds?:number[];message?:{sessionId:number;messageId:number};
}){
  const [query,setQuery]=useState(''),[archived,setArchived]=useState(false);
  const [items,setItems]=useState<Row[]>([]),[next,setNext]=useState<string|null>(null);
  const [loading,setLoading]=useState(false),[notice,setNotice]=useState('');
  const [detail,setDetail]=useState<Details>(),[refresh,setRefresh]=useState(0);
  const modal=useRef<HTMLDialogElement>(null);
  const [editing,setEditing]=useState<Command>(),[title,setTitle]=useState('');
  const [pending,setPending]=useState<{command:Command;key:string}>();
  const [busy,setBusy]=useState(false);
  const active=useRef(false),mounted=useRef(false),reading=useRef<AbortController|null>(null);
  function beginRead(){
    reading.current?.abort();
    const controller=new AbortController();
    reading.current=controller;
    return controller.signal;
  }
  function failure(error:unknown){
    const code=error instanceof Error?error.message:'';
    if(['401','403','404'].includes(code)){
      setItems([]);setNext(null);setDetail(undefined);setEditing(undefined);setPending(undefined);setTitle('');
      setNotice('目录、会话或材料已不可用。');
    }else if(code==='412'){
      setNotice('会话已变化。请核对最新版本后再操作。');
      setRefresh(n=>n+1);
    }else setNotice('暂时无法读取或保存，请核对后重试。');
  }
  async function load(cursor:string|null){
    const signal=beginRead();
    setLoading(true);
    try{
      const result=await port.list(query,archived,cursor,signal);
      if(!signal.aborted){
        setItems(previous=>cursor?[...previous,...result.items]:result.items);
        setNext(result.next);
      }
    }catch(error){if(!signal.aborted)failure(error);}
    finally{if(!signal.aborted)setLoading(false);}
  }
  useEffect(()=>{
    mounted.current=true;
    return ()=>{mounted.current=false;reading.current?.abort();};
  },[]);
  useEffect(()=>{
    setDetail(undefined);setNext(null);setItems([]);
    void load(null);
    return ()=>reading.current?.abort();
  },[port,query,archived,refresh]);

  async function inspect(item:Row,activate=false){
    const signal=beginRead();
    setLoading(true);setNotice('');setDetail(undefined);
    try{
      const data=await port.detail(item.sessionId,signal);
      if(signal.aborted)return;
      if(data.session.sessionId!==item.sessionId)throw Error('404');
      if(activate&&!data.session.archived)open(data.session.sessionId);
      else setDetail(data);
    }catch(error){if(!signal.aborted)failure(error);}
    finally{if(!signal.aborted)setLoading(false);}
  }
  useEffect(()=>{if(editing&&!modal.current?.open)modal.current?.showModal();},[editing]);
  function edit(command:Command){
    setTitle(command.item?.title??'');setEditing(command);setNotice('');
  }
  async function commit(command:Command){
    if(active.current)return;
    if(command.kind==='branch'&&(!message||message.sessionId!==command.item?.sessionId||
      message.messageId!==command.body?.messageId)){
      setEditing(undefined);setTitle('');setNotice('原消息已变化，请重新选择。');
      return;
    }
    active.current=true;setBusy(true);setNotice('');
    const operation=pending??{command,key:crypto.randomUUID()};
    try{
      const created=await port.write(operation.command,operation.key);
      if(!mounted.current)return;
      setPending(undefined);setEditing(undefined);setDetail(undefined);setTitle('');
      setNotice('会话已更新。');setRefresh(n=>n+1);
      const applied=operation.command;
      if(applied.item&&(applied.kind==='remove'||applied.body?.archived))unbind?.(applied.item.sessionId);
      if(created)open(created);
    }catch(error){
      if(!mounted.current)return;
      if(error instanceof Error&&['401','403','404','409','412','422'].includes(error.message)){
        setPending(undefined);failure(error);
      }else{
        setPending(operation);setNotice('结果尚未确认，保留了原请求。');
      }
    }finally{active.current=false;if(mounted.current)setBusy(false);}
  }
  const blocked=!!pending||busy;
  const selected=detail?.session;
  return <section aria-label="目录会话" className="folder-session-list">
    <header><h2>会话</h2>
      <button type="button" disabled={blocked} onClick={()=>edit({kind:'create'})}>新建会话</button>
    </header>
    <label>查找会话<input type="search" placeholder="标题或票号" value={query}
      onChange={event=>{setQuery(event.target.value);setNotice('');}}/></label>
    <label><input type="checkbox" checked={archived} onChange={()=>{setArchived(!archived);setNotice('');}}/>查看已归档</label>
    <p role="status">{loading?'正在读取会话…':notice}</p>
    {pending&&!editing&&<button type="button" disabled={busy} onClick={()=>void commit(pending.command)}>按原请求重试</button>}
    {!items.length&&!loading&&!notice&&<p>未找到会话。</p>}
    <ul>{items.map(item=><li key={item.sessionId}>
      <button type="button" disabled={item.archived||blocked} onClick={()=>void inspect(item,true)}>{item.title}</button>
      <button type="button" disabled={blocked} aria-label={'详情 '+item.title} onClick={()=>void inspect(item)}>详情</button>
    </li>)}</ul>
    {next&&<button type="button" disabled={loading} onClick={()=>void load(next)}>加载更多</button>}
    {selected&&detail&&<section aria-label="会话详情">
      <h3>{selected.title}</h3><p>版本 {selected.rev} · 引用 {detail.referenceIds.length+(detail.documents?.length??0)} 份材料</p>
      {detail.documents?.map(doc=><p key={doc.id}>原件 {doc.id} · {doc.version}</p>)}
      <button type="button" onClick={()=>setDetail(undefined)}>返回目录</button>
      <button type="button" disabled={blocked} onClick={()=>edit({kind:'change',item:selected})}>重命名</button>
      <button type="button" disabled={blocked} onClick={()=>void commit({kind:'change',item:selected,body:{archived:!selected.archived}})}>
        {selected.archived?'恢复':'归档'}</button>
      {message?.sessionId===selected.sessionId&&!selected.archived&&<button type="button" disabled={blocked}
        onClick={()=>edit({kind:'branch',item:selected,body:{messageId:message.messageId}})}>从所选消息分支</button>}
      <button type="button" disabled={blocked} onClick={()=>edit({kind:'remove',item:selected})}>删除</button>
    </section>}
    {editing&&<dialog ref={modal} aria-label="会话操作" onCancel={event=>{event.preventDefault();if(!blocked)setEditing(undefined);}}><form onSubmit={event=>{
      event.preventDefault();
      const command={...editing,body:{...editing.body,title:title.trim(),...(editing.kind==='create'?{referenceIds}:{})}};
      void commit(editing.kind==='remove'?editing:command);
    }}>
      {editing.kind==='remove'?<p>删除此会话并解除来源偏好？业务票据会保留。</p>:
        <label>会话标题<input autoFocus value={title} maxLength={120} disabled={blocked} onChange={e=>setTitle(e.target.value)}/></label>}
      {notice&&<p role="alert">{notice}</p>}
      {pending&&<button type="button" disabled={busy} onClick={()=>void commit(pending.command)}>按原请求重试</button>}
      <button type="button" disabled={blocked} onClick={()=>setEditing(undefined)}>取消</button>
      <button type="submit" disabled={blocked||editing.kind!=='remove'&&!title.trim()}>确认</button>
    </form></dialog>}
  </section>;
}
