import {useEffect,useRef,useState} from 'react';
import {z} from 'zod';
import './extension-manager.css';

const row=z.object({extensionId:z.string().min(1),enabled:z.boolean(),instanceId:z.string().uuid().nullable(),
  state:z.enum(['running','stopping','released']),rev:z.number().int().nonnegative().safe()}).strict();
type Item=z.infer<typeof row>;
const page=z.object({items:z.array(row),next:z.null()}).strict();
const status={running:'运行中',stopping:'正在核对释放结果',released:'已释放'};
type Intent={item:Item;key:string;dispose:boolean};
const extensionNames=new Map([['invoice-assist','发票核对'],['subagents','子助手']]);
const instanceStatus=(item:Item)=>item.instanceId?status[item.state]:'尚无实例';

export function ExtensionStatus({scope,csrf}:{scope:string;csrf:string}){
  return <Manager key={scope} csrf={csrf}/>;
}
function Manager({csrf}:{csrf:string}){
  const [items,setItems]=useState<Item[]>([]);
  const [notice,setNotice]=useState('');
  const [denied,setDenied]=useState(false);
  const [refresh,setRefresh]=useState(0);
  const [busy,setBusy]=useState(false);
  const [loading,setLoading]=useState(true);
  const [readError,setReadError]=useState(false);
  const [instancesOnly,setInstancesOnly]=useState(false);
  const [selected,setSelected]=useState<string>();
  const [confirmation,setConfirm]=useState<{item:Item;action:'disable'|'dispose'}|null>(null);
  const [releasing,setReleasing]=useState<string>();
  const [pending,setPending]=useState<Intent>();
  const active=useRef<AbortController|null>(null);
  const base='/api/v1/extensions';
  function clear(){
    active.current?.abort();setDenied(true);setItems([]);setPending(undefined);setConfirm(null);setNotice('');
    setSelected(undefined);setReleasing(undefined);
  }
  useEffect(()=>{
    const controller=new AbortController();
    let timer:number|undefined;
    const leave=()=>{controller.abort();window.clearTimeout(timer);clear();};
    window.addEventListener('flowmate:session-change',leave);
    async function read(){
      try{
        const response=await fetch(base+'?limit=100',{cache:'no-store',redirect:'error',
          signal:AbortSignal.any([controller.signal,AbortSignal.timeout(12000)])});
        if(controller.signal.aborted)return;
        if([401,403,404].includes(response.status)){leave();return;}
        if(!response.ok)throw Error();
        const data=page.parse(await response.json());
        if(controller.signal.aborted)return;
        setItems(data.items);setReadError(false);setLoading(false);
        if(data.items.some(item=>item.state==='stopping')) timer=window.setTimeout(read,1800);
      }catch{
        if(!controller.signal.aborted){setReadError(true);setLoading(false);}
      }
    }
    if(!denied&&!busy)void read();
    return ()=>{controller.abort();window.clearTimeout(timer);window.removeEventListener('flowmate:session-change',leave);};
  },[refresh,denied,busy]);
  useEffect(()=>()=>active.current?.abort(),[]);
  async function save(item:Item,dispose:boolean){
    if(active.current||denied)return;
    if(dispose && (!item.instanceId||item.state!=='running'))return;
    const intent=pending??{item,dispose,key:crypto.randomUUID()};
    const controller=new AbortController();active.current=controller;
    setBusy(true);setNotice('');setConfirm(null);setReleasing(undefined);
    const headers=new Headers({'X-Flowmate-CSRF':csrf,'Idempotency-Key':intent.key,'If-Match':'"'+item.rev+'"'});
    if(!dispose)headers.set('Content-Type','application/json');
    const target=base+'/'+encodeURIComponent(item.extensionId);
    try{
      const response=await fetch(dispose?target+'/instances/'+item.instanceId+'/dispose':target,{
        headers,method:dispose?'POST':'PATCH',redirect:'error',body:dispose?undefined:JSON.stringify({enabled:!item.enabled}),
        signal:AbortSignal.any([controller.signal,AbortSignal.timeout(15000)])});
      if(controller.signal.aborted)return;
      if([401,403,404].includes(response.status)){clear();return;}
      const payload=await response.json();
      if(controller.signal.aborted)return;
      if(response.status===409||response.status===412){
        const blocked=z.array(z.string()).safeParse(payload.blockedBy);
        if(dispose&&response.status===409&&(payload.code==='shared_session'||(blocked.success&&blocked.data.length))){
          const reason=blocked.success&&blocked.data.length?'占用方：'+blocked.data.join('、'):'此会话还有其他活动实例。';
          setNotice('实例正在使用，暂时无法释放。'+reason);
        }else if(blocked.success&&blocked.data.length){
          setNotice('停用前请先调整依赖项 '+blocked.data.join('、'));
        }else if(response.status===412){
          setNotice('原会话或配置已变化，请核对后重试。');
        }else{
          setNotice(dispose?'释放请求未获准，请核对实例。':item.enabled?'暂时无法停用，请核对依赖项。':'暂时无法启用，请核对扩展配置。');
        }
      }else if(!response.ok)throw Error();
      else if(dispose){
        const state=z.enum(['stopping','released']).parse(payload.state);
        if(state==='stopping'&&item.instanceId)setReleasing(item.instanceId);
        else if(state==='released')setNotice('原会话已确认释放。');
      }else{
        z.object({enabled:z.literal(!item.enabled),rev:z.literal(item.rev+1)}).parse(payload);
        setNotice('已保存。配置仅影响后续请求。');
      }
      setPending(undefined);setLoading(true);setRefresh(v=>v+1);
    }catch{if(!controller.signal.aborted){setPending(intent);setNotice('结果待查。请核对原请求。');}}
    finally{if(active.current===controller){active.current=null;setBusy(false);}}
  }
  if(denied)return <p role="alert">当前会话不可访问。</p>;
  const visible=instancesOnly?items.filter(item=>item.instanceId):items;
  const selectedItem=visible.find(item=>item.extensionId===selected);
  const running=visible.filter(item=>item.instanceId&&item.state==='running');
  const confirm=confirmation&&selectedItem&&confirmation.item.extensionId===selectedItem.extensionId&&
    confirmation.item.rev===selectedItem.rev&&confirmation.item.instanceId===selectedItem.instanceId&&
    confirmation.item.state===selectedItem.state?confirmation.action:null;
  const locked=busy||loading||readError||!!pending;
  const released=releasing&&items.some(item=>item.instanceId===releasing&&item.state==='released');
  function select(id?:string){
    setConfirm(null);setSelected(id);
  }
  function requestRelease(item:Item){
    setSelected(item.extensionId);
    setConfirm({item,action:'dispose'});
  }
  return <section className="extension-status" aria-label="扩展实例管理">
    <div className="extension-tools">
      <button type="button" disabled={busy||loading} onClick={()=>{
        setNotice('');setConfirm(null);setLoading(true);setRefresh(v=>v+1);
      }}>刷新状态</button>
      <button type="button" aria-pressed={instancesOnly} onClick={()=>{select();setInstancesOnly(!instancesOnly)}}>仅看有实例的扩展</button>
      {pending&&<button type="button" disabled={busy} onClick={()=>void save(pending.item,pending.dispose)}>核对原请求</button>}
    </div>
    {readError&&<p role="alert">无法核对当前状态，请刷新原会话。</p>}
    <p role="status">{busy?'正在提交请求…':notice||(releasing?
      (released?'原会话已确认释放。':'已请求释放，请等待原实例确认。'):loading?'正在读取扩展…':'')}</p>
    {!loading&&!readError&&!visible.length&&<p className="extension-empty">
      {instancesOnly?'当前会话没有匹配的扩展实例。':'没有可显示的扩展。'}
    </p>}
    {visible.map(item=><article key={item.extensionId}>
      <button type="button" className="extension-row" aria-expanded={selectedItem===item}
        onClick={()=>select(selectedItem===item?undefined:item.extensionId)}>
        <span><strong>{extensionNames.get(item.extensionId)??item.extensionId}</strong>
          <small>{extensionNames.has(item.extensionId)&&item.extensionId+' · '}{instanceStatus(item)}</small>
        </span>
        <span>{item.enabled?'已启用':'已停用'}</span>
      </button>
      {selectedItem===item&&<div className="extension-detail">
        <h3>{item.extensionId} · {item.enabled?'已启用':'已停用'}</h3>
        <p>配置版本 {item.rev} · {instanceStatus(item)} {item.instanceId}</p>
        <button type="button" disabled={locked} onClick={()=>item.enabled?setConfirm({item,action:'disable'}):void save(item,false)}>
          {item.enabled?'停用':'启用'}
        </button>
        {item.instanceId&&item.state==='running'&&<button type="button" disabled={locked}
          onClick={()=>requestRelease(item)}>释放会话运行资源</button>}
        {confirm&&<fieldset disabled={locked}>
          <legend>{confirm==='dispose'?'将结束当前实例，保留历史与配置。':'停用此扩展？'}</legend>
          <p>{confirm==='dispose'?item.instanceId:'只停止后续请求中的新调用，不释放当前实例。'}</p>
          <button type="button" onClick={()=>setConfirm(null)}>返回</button>
          <button type="button" onClick={()=>void save(item,confirm==='dispose')}>
            {confirm==='dispose'?'确认释放':'确认停用'}
          </button>
        </fieldset>}
      </div>}
    </article>)}
    <div className="extension-actions">
      <strong>可用操作</strong>
      {pending?<span>{pending.item.extensionId} · 等待核对原请求</span>:selectedItem?
        <span>停用只影响后续请求。释放会话运行资源前，请核对实例。</span>:running.length?
        running.map(item=><div key={item.extensionId}>
          <span>{extensionNames.get(item.extensionId)??item.extensionId}</span>
          <button type="button" disabled={locked} onClick={()=>requestRelease(item)}>释放会话运行资源</button>
        </div>):<span>选择扩展，查看配置和会话实例。</span>}
    </div>
    <details className="extension-check">
      <summary>扩展检查</summary>
      <h2>扩展实例</h2>
      {items.map(item=><p key={item.extensionId}>{item.extensionId} · {instanceStatus(item)} {item.instanceId}</p>)}
      <p>停用时会检查必需依赖。同一会话有其他活动实例时，无法单独释放。</p>
    </details>
  </section>;
}
