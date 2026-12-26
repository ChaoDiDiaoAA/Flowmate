import {useEffect,useRef,useState} from 'react';
import {z} from 'zod';
import './extension-manager.css';

const row=z.object({extensionId:z.string().min(1),enabled:z.boolean(),instanceId:z.string().uuid().nullable(),
  state:z.enum(['running','stopping','released']),rev:z.number().int().nonnegative().safe()}).strict();
type Item=z.infer<typeof row>;
const page=z.object({items:z.array(row),next:z.null()}).strict();
const status={running:'运行中',stopping:'正在核对释放结果',released:'已释放'};
type Intent={item:Item;key:string;dispose:boolean};

export function ExtensionStatus({scope,csrf}:{scope:string;csrf:string}){
  return <Manager key={scope} csrf={csrf}/>;
}
function Manager({csrf}:{csrf:string}){
  const [items,setItems]=useState<Item[]>([]);
  const [notice,setNotice]=useState('');
  const [denied,setDenied]=useState(false);
  const [refresh,setRefresh]=useState(0);
  const [busy,setBusy]=useState(false);
  const [confirm,setConfirm]=useState<string|null>(null);
  const [pending,setPending]=useState<Intent>();
  const active=useRef<AbortController|null>(null);
  const base='/api/v1/extensions';
  function clear(){
    active.current?.abort();setDenied(true);setItems([]);setPending(undefined);setConfirm(null);setNotice('');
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
        setItems(data.items);
        if(data.items.some(item=>item.state==='stopping')) timer=window.setTimeout(read,1800);
      }catch{if(!controller.signal.aborted)setNotice('无法核对当前状态，请刷新原会话。');}
    }
    if(!denied)void read();
    return ()=>{controller.abort();window.clearTimeout(timer);window.removeEventListener('flowmate:session-change',leave);};
  },[refresh,denied]);
  useEffect(()=>()=>active.current?.abort(),[]);
  async function save(item:Item,dispose:boolean){
    if(active.current||denied)return;
    if(dispose && (!item.instanceId||item.state!=='running'))return;
    const intent=pending??{item,dispose,key:crypto.randomUUID()};
    const controller=new AbortController();active.current=controller;
    setBusy(true);setNotice('');setConfirm(null);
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
        setNotice(blocked.success?'停用前请先调整依赖项 '+blocked.data.join('、'):'原会话或配置已变化，请核对后重试。');
      }else if(!response.ok)throw Error();
      else if(dispose){
        const state=z.enum(['stopping','released']).parse(payload.state);
        setNotice(state==='released'?'原会话已确认释放。':'已请求释放，请等待原实例确认。');
      }else{
        z.object({enabled:z.literal(!item.enabled),rev:z.literal(item.rev+1)}).parse(payload);
        setNotice('已保存。配置仅影响后续请求。');
      }
      setPending(undefined);setRefresh(v=>v+1);
    }catch{if(!controller.signal.aborted){setPending(intent);setNotice('结果待查。请核对原请求。');}}
    finally{if(active.current===controller){active.current=null;setBusy(false);}}
  }
  if(denied)return <p role="alert">当前会话不可访问。</p>;
  return <section className="extension-status" aria-label="扩展实例管理">
    <h2>扩展实例</h2>
    <p>停用只影响后续请求。释放会话运行资源前，请核对实例。</p>
    <p role="status">{notice}</p>
    <button type="button" disabled={busy} onClick={()=>{setNotice('');setConfirm(null);setRefresh(v=>v+1);}}>刷新状态</button>
    {pending && <button type="button" disabled={busy} onClick={()=>void save(pending.item,pending.dispose)}>核对原请求</button>}
    {items.map(item=><article key={item.extensionId}>
      <h3>{item.extensionId} · {item.enabled?'已启用':'已停用'}</h3>
      <p>{item.instanceId?status[item.state]:'尚无实例'} {item.instanceId}</p>
      <button type="button" disabled={busy||!!pending} onClick={()=>void save(item,false)}>{item.enabled?'停用':'启用'}</button>
      {item.instanceId && item.state==='running' && <button type="button" disabled={busy||!!pending}
        onClick={()=>setConfirm(item.instanceId)}>释放会话运行资源</button>}
      {item.instanceId && item.state==='running' && confirm===item.instanceId &&
        <fieldset disabled={busy||!!pending}><legend>将结束当前实例，保留历史与配置。</legend>
          <button type="button" onClick={()=>setConfirm(null)}>返回</button>
          <button type="button" onClick={()=>void save(item,true)}>确认释放</button>
        </fieldset>}
    </article>)}
  </section>;
}
