import {useEffect,useRef,useState} from 'react';
import {z} from 'zod';
import './delivery-list.css';

const id=z.number().int().positive().safe();
const format=z.enum(['json','csv','markdown']);
const file=z.object({artifactId:id,candidateId:id,format,bytes:id.max(10*1024*1024),createdAt:z.string().datetime({offset:true})}).strict();
const page=z.object({items:z.array(file).max(100),next:z.string().min(1).max(512).nullable()}).strict();
const mime={json:'application/json',csv:'text/csv',markdown:'text/markdown'};
const labels={json:'JSON',csv:'CSV',markdown:'Markdown'};
type Artifact=z.infer<typeof file>;
type Props={scope:string;publish?:{candidateId:number;csrf:string}};

export function DeliveryList(props:Props){
  return <Results key={JSON.stringify([props.scope,props.publish?.candidateId])} {...props}/>;
}
function Results({publish}:Props){
  const [data,setData]=useState<z.infer<typeof page>>();
  const [cursor,setCursor]=useState<string|null>(null);
  const [notice,setNotice]=useState('');
  const [busy,setBusy]=useState(false);
  const [denied,setDenied]=useState(false);
  const [pending,setPending]=useState<{key:string;format:Artifact['format']}>();
  const [refresh,setRefresh]=useState(0);
  const active=useRef<AbortController|null>(null);
  const base='/api/v1/me/results';
  function clear(){active.current?.abort();setDenied(true);setData(undefined);setNotice('');setPending(undefined);}
  useEffect(()=>{
    const controller=new AbortController();
    const leave=()=>{controller.abort();clear();};
    window.addEventListener('flowmate:session-change',leave);
    async function load(){
      setData(undefined);
      const q=new URLSearchParams({limit:'20'});
      if(cursor)q.set('cursor',cursor);
      try{
        const response=await fetch(base+'?'+q,{cache:'no-store',redirect:'error',
          signal:AbortSignal.any([controller.signal,AbortSignal.timeout(15000)])});
        if(controller.signal.aborted)return;
        if([401,403,404].includes(response.status)){leave();return;}
        if(!response.ok)throw Error();
        const result=page.parse(await response.json());
        if(!controller.signal.aborted)setData(result);
      }catch{if(!controller.signal.aborted)setNotice('结果列表暂不可用，请刷新。');}
    }
    if(!publish && !denied)void load();
    return ()=>{controller.abort();window.removeEventListener('flowmate:session-change',leave);};
  },[cursor,refresh,denied,publish]);
  useEffect(()=>()=>active.current?.abort(),[]);
  async function perform(target:Artifact|Artifact['format']){
    if(denied||active.current)return;
    const controller=new AbortController();
    active.current=controller;setBusy(true);setNotice('');
    const key=pending?.key??crypto.randomUUID();
    const common={cache:'no-store',redirect:'error',signal:AbortSignal.any([controller.signal,AbortSignal.timeout(30000)])} as const;
    try{
      if(typeof target==='string'){
        if(!publish)return;
        const response=pending?
          await fetch('/api/v1/operations/'+encodeURIComponent(key),common):
          await fetch('/api/v1/candidates/'+publish.candidateId+'/exports',{...common,method:'POST',
            headers:{'Content-Type':'application/json','X-Flowmate-CSRF':publish.csrf,'Idempotency-Key':key},
            body:JSON.stringify({format:target})});
        if(controller.signal.aborted)return;
        if(pending && response.status===404){setNotice('暂未查到原回执。');return;}
        if([401,403,404].includes(response.status)){clear();return;}
        if([409,422].includes(response.status)){setNotice('请核对原候选版本和导出格式。');return;}
        if(!response.ok)throw Error();
        const payload=await response.json();
        if(controller.signal.aborted)return;
        let artifactId:number;
        if(pending){
          const value=z.object({requestId:z.literal(key),operationId:z.string(),resourceId:z.literal(String(publish.candidateId)),
            state:z.literal('committed')}).parse(payload.operation);
          artifactId=id.parse(Number(value.operationId));
        }else{
          const saved=file.parse(payload);
          if(saved.candidateId!==publish.candidateId||saved.format!==target)throw Error();
          artifactId=saved.artifactId;
        }
        setPending(undefined);setNotice('交付件 '+artifactId+' 已生成，尚未确认领取。');
        return;
      }
      const response=await fetch(base+'/'+target.artifactId+'/content?candidateId='+target.candidateId,common);
      if(controller.signal.aborted)return;
      if([401,403,404].includes(response.status)){clear();return;}
      if(!response.ok||response.headers.get('Content-Type')?.split(';')[0]!==mime[target.format])throw Error();
      const blob=await response.blob();
      if(controller.signal.aborted)return;
      if(blob.size!==target.bytes)throw Error();
      const link=document.createElement('a');
      link.download='invoice-'+target.candidateId+'.'+(target.format==='markdown'?'md':target.format);
      link.href=URL.createObjectURL(blob);
      try{link.click();setNotice('已请求浏览器保存文件。');}
      finally{URL.revokeObjectURL(link.href);}
    }catch{
      if(!controller.signal.aborted){
        if(typeof target==='string'){setPending({key,format:target});setNotice('生成结果待查，请核对原回执。');}
        else setNotice('下载失败，请重新核对版本和权限。');
      }
    }finally{if(active.current===controller){active.current=null;setBusy(false);}}
  }
  if(denied)return <p role="alert">当前版本不可领取或无权访问。</p>;
  return <section className="delivery-list" aria-label="交付件">
    <h2>{publish?'生成交付件 · 候选 '+publish.candidateId:'我的复核结果'}</h2>
    <p role="status">{notice}</p>
    {publish && !pending && format.options.map(f=><button type="button" key={f} disabled={busy}
      onClick={()=>void perform(f)}>生成 {labels[f]}</button>)}
    {pending && <button type="button" disabled={busy} onClick={()=>void perform(pending.format)}>核对原回执</button>}
    {!publish && <>
      <button type="button" disabled={busy} onClick={()=>{setCursor(null);setRefresh(v=>v+1);setNotice('');}}>刷新结果</button>
      {data && data.items.length===0 && <p>本页没有可领取的交付件。</p>}
      {data?.items.map(item=><article key={item.artifactId}>
        <h3>候选 {item.candidateId} · 交付件 {item.artifactId}</h3>
        <span>{item.bytes} 字节 · {new Date(item.createdAt).toLocaleString('zh-CN')}</span>
        <button type="button" disabled={busy} onClick={()=>void perform(item)}>下载 {labels[item.format]}</button>
      </article>)}
      {data?.next && <button type="button" disabled={busy} onClick={()=>setCursor(data.next)}>下一页</button>}
    </>}
  </section>;
}
