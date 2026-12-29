import {useEffect,useRef,useState} from 'react';

type Source={kind:'manual'}|{kind:'message';sourceSessionId:number;sourceMessageId:number};
type Memory={memoryId:number;rev:number;text:string;source:Source;consentAt:string};
type Change={kind:'save';text:string;source:Source}|{kind:'forget';memoryId:number;rev:number}|{kind:'policy';enabled:boolean};
export type PreferencePort={
  policyManaged?:boolean;scope:string;folderId:number;engine:string;enabled:boolean;source:Source;
  list(query:string,cursor:string|null,signal:AbortSignal):Promise<{items:Memory[];next:string|null}>;
  change(intent:Change,key:string):Promise<{operationId?:string}>;
};
const describe=(source:Source)=>source.kind==='manual'?'手动录入':'会话 '+source.sourceSessionId+' · 消息 '+source.sourceMessageId;

export function FolderPreferences(props:PreferencePort){
  return <Preferences key={JSON.stringify([props.scope,props.folderId,props.source])} {...props}/>;
}

function Preferences({policyManaged,engine,enabled,source,list,change}:PreferencePort){
  const confirmation=useRef<HTMLDialogElement>(null);
  const [proposed,propose]=useState<Change>();
  function review(intent:Change){
    if(policyManaged){propose(intent);confirmation.current?.showModal();return}
    if(intent.kind!=='forget'||window.confirm('遗忘此偏好并停止召回？'))void submit(intent);
  }
  const [text,edit]=useState(''),[confirmed,confirm]=useState(false);
  const [search,searchFor]=useState(''),[query,request]=useState({q:'',cursor:null as string|null});
  const [items,setItems]=useState<Memory[]>([]),[next,setNext]=useState<string|null>(null);
  const [loading,load]=useState(true),[saving,save]=useState(false);
  const [message,notify]=useState('');
  const [denied,setDenied]=useState(false);
  const [pending,hold]=useState<{intent:Change;key:string}|null>(null);
  const busy=useRef(false);
  function restrict(){
    confirmation.current?.close();propose(undefined);
    setDenied(true);setItems([]);setNext(null);
    edit('');confirm(false);searchFor('');hold(null);
    notify('当前目录的偏好已不可用，请重新检查访问权限。');
  }
  useEffect(()=>{
    const controller=new AbortController();
    const {signal}=controller;
    load(true);
    if(!query.cursor){setItems([]);setNext(null);}
    void list(query.q,query.cursor,signal).then(page=>{
      if(signal.aborted)return;
      setItems(old=>query.cursor?[...old,...page.items]:page.items);
      setNext(page.next);load(false);setDenied(false);
    },error=>{
      if(signal.aborted)return;
      load(false);
      if([401,403,404].includes(Number(error instanceof Error?error.message:error)))return restrict();
      setItems([]);setNext(null);notify('无法读取偏好，请重新查询。');
    });
    return ()=>controller.abort();
  },[list,query,enabled]);
  async function submit(intent:Change){
    if(busy.current)return;
    busy.current=true;save(true);notify('');
    const operation=pending??{intent,key:crypto.randomUUID()};
    try{
      const result=await change(operation.intent,operation.key);
      if(operation.intent.kind==='save'){edit('');confirm(false);}
      hold(null);
      notify(result.operationId?'已停止召回，清理操作号 '+result.operationId:'已更新。');
    }catch(status){
      const code=Number(status instanceof Error?status.message:status);
      if(code>=400&&code<500){
        hold(null);
        if([401,403,404].includes(code))return restrict();
        notify('记录或权限已变化，请重新核对。');
      }else{
        hold(operation);notify('操作结果待确认，请核对原操作。');
      }
    }finally{
      busy.current=false;save(false);
    }
    request({q:query.q,cursor:null});
  }
  return <section aria-label="文件夹偏好">
    <h3>文件夹偏好</h3>
    <p>当前服务 {engine} · {enabled?'允许召回':'召回已暂停'}</p>
    <fieldset disabled={loading||saving||!!pending||denied}>
      <legend>{denied?'来源已不可用':describe(source)}</legend>
      <label>偏好内容<textarea value={text} maxLength={2000} onChange={e=>{edit(e.target.value);confirm(false);}}/></label>
      <label><input type="checkbox" checked={confirmed} onChange={e=>confirm(e.target.checked)}/>仅在本人的当前文件夹中跨会话使用</label>
      <button type="button" disabled={!confirmed||!text.trim()} onClick={()=>review({kind:'save',source,text})}>确认保存偏好</button>
      {!policyManaged&&<button type="button" onClick={()=>void submit({kind:'policy',enabled:!enabled})}>{enabled?'暂停召回':'恢复召回'}</button>}
    </fieldset>
    {pending&&<button disabled={saving} type="button" onClick={()=>void submit(pending.intent)}>核对原操作</button>}
    {message&&<p role="status">{message}</p>}
    <form onSubmit={event=>{event.preventDefault();notify('');request({q:search,cursor:null});}}>
      <label>搜索偏好<input value={search} onChange={e=>searchFor(e.target.value)}/></label>
      <button disabled={saving}>查询偏好</button>
    </form>
    {loading&&<p role="status">读取中…</p>}
    {!loading&&!items.length&&<p>没有可见偏好。</p>}
    <ul>{items.map(item=><li key={item.memoryId}>
      <p>{item.text}</p><small>{describe(item.source)} · {new Date(item.consentAt).toLocaleString('zh-CN')}</small>
      <button type="button" disabled={saving||!!pending} onClick={()=>{
        review({kind:'forget',memoryId:item.memoryId,rev:item.rev});
      }}>遗忘</button>
    </li>)}</ul>
    {policyManaged&&<dialog ref={confirmation} aria-label="确认偏好" onClose={()=>propose(undefined)}>
      {proposed&&<>
        <h3>{proposed.kind==='save'?'保存事项偏好？':'遗忘这项偏好？'}</h3>
        <p>{proposed.kind==='forget'?items.find(item=>item.memoryId===proposed.memoryId)?.text:text}</p>
        <p>{proposed.kind==='forget'?'从当前文件夹的后续召回中移除，保留原会话。':'仅在本人的当前文件夹中跨会话使用。'}</p>
        <footer>
          <button type="button" onClick={()=>confirmation.current?.close()}>取消</button>
          <button type="button" disabled={denied||saving} onClick={()=>{
            if(!confirmation.current?.open)return;
            confirmation.current.close();void submit(proposed);
          }}>{proposed.kind==='save'?'确认保存':'确认遗忘'}</button>
        </footer>
      </>}
    </dialog>}
    {next&&<button type="button" disabled={loading||saving} onClick={()=>request({...query,cursor:next})}>更多偏好</button>}
  </section>;
}
