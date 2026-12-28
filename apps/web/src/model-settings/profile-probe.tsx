import {useEffect,useRef,useState} from 'react';
import {z} from 'zod';
import './profile-probe.css';

const names={chat:'普通问答',execution:'业务执行',scoring:'隔离评分'};
const profile=z.object({purpose:z.enum(['chat','execution','scoring']),model:z.string(),profile:z.string(),
  rev:z.number().int().nonnegative().safe()}).strict();
type Profile=z.infer<typeof profile>;
type Purpose=Profile['purpose'];
type Intent={action:'check'|'select';key:string;item:Profile};

export function ProfileProbe({scope,csrf}:{scope:string;csrf:string}){
  return <Settings key={scope} csrf={csrf}/>;
}

function Settings({csrf}:{csrf:string}){
  const [purpose,setPurpose]=useState<Purpose>('chat');
  const [choices,setChoices]=useState<Profile[]>([]);
  const [selected,setSelected]=useState('');
  const [message,setMessage]=useState('');
  const [checked,setChecked]=useState(false);
  const [denied,setDenied]=useState(false);
  const [busy,setBusy]=useState(false);
  const [refresh,setRefresh]=useState(0);
  const pending=useRef(new Map<string,Intent>());
  const active=useRef<AbortController|null>(null);
  const item=choices.find(p=>p.purpose===purpose && p.profile===selected);
  const target=JSON.stringify([purpose,selected]);
  const original=pending.current.get(target);
  const base='/api/v1/model-profiles';
  function clear(){
    active.current?.abort();pending.current.clear();
    setDenied(true);setChoices([]);setSelected('');setMessage('');
  }
  function reset(){
    active.current?.abort();active.current=null;
    setBusy(false);setChecked(false);setMessage('');
  }
  useEffect(()=>{
    const controller=new AbortController();
    const leave=()=>{controller.abort();clear();};
    window.addEventListener('flowmate:session-change',leave);
    async function load(){
      setChoices([]);setSelected('');setChecked(false);
      try{
        const response=await fetch(base+'?purpose='+purpose,{cache:'no-store',redirect:'error',
          signal:AbortSignal.any([controller.signal,AbortSignal.timeout(12000)])});
        if(controller.signal.aborted)return;
        if([401,403,404].includes(response.status)){clear();return;}
        if(!response.ok)throw Error();
        const result=z.object({items:z.array(profile)}).strict().parse(await response.json());
        if(controller.signal.aborted)return;
        if(result.items.some(row=>row.purpose!==purpose))throw Error();
        setChoices(result.items);
      }catch{if(!controller.signal.aborted)setMessage('无法读取模型，请刷新。');}
    }
    void load();
    return ()=>{controller.abort();active.current?.abort();window.removeEventListener('flowmate:session-change',leave);};
  },[purpose,refresh]);
  async function send(action:Intent['action']){
    if(!item || active.current || denied || (!original && action==='select' && !checked))return;
    const intent=original??{action,key:crypto.randomUUID(),item};
    const check=intent.action==='check';
    const controller=new AbortController();
    active.current=controller;pending.current.set(target,intent);
    setChecked(false);setBusy(true);setMessage('');
    const headers=new Headers({'Content-Type':'application/json','Idempotency-Key':intent.key,'X-Flowmate-CSRF':csrf});
    if(!check)headers.set('If-Match','"'+intent.item.rev+'"');
    try{
      const response=await fetch(base+'/'+(check?'probe':purpose),{
        method:check?'POST':'PUT',headers,redirect:'error',signal:AbortSignal.any([controller.signal,AbortSignal.timeout(15000)]),
        body:JSON.stringify(check?{purpose,profile:selected}:{profile:selected,model:intent.item.model})});
      if(controller.signal.aborted)return;
      if([401,403,404].includes(response.status)){clear();return;}
      if(response.status===409||response.status===412||response.status===422){
        pending.current.delete(target);
        setMessage('配置已变化或仍有待核实的请求。请刷新后核对原连接。');return;
      }
      if(!response.ok)throw Error();
      const data=await response.json();
      if(controller.signal.aborted)return;
      if(check){
        const saved=z.object({available:z.boolean(),latencyMs:z.number().nullable(),reason:z.string().nullable()}).strict().parse(data);
        setChecked(saved.available && item.model===intent.item.model && item.rev===intent.item.rev);
        setMessage(saved.available?'连接可用。':'连接不可用，默认配置未更改。');
      }else{
        const saved=profile.parse(data.active);
        if(saved.profile!==selected || saved.purpose!==purpose || saved.model!==intent.item.model || saved.rev!==intent.item.rev+1)throw Error();
        setMessage('已保存，仅对后续请求生效。');setRefresh(n=>n+1);
      }
      pending.current.delete(target);
    }catch{
      if(!controller.signal.aborted)setMessage('结果待查。请核对原请求，避免重复调用。');
    }finally{if(active.current===controller){active.current=null;setBusy(false);}}
  }
  if(denied)return <p role="alert">模型配置不可访问。</p>;
  return <section aria-label="用途配置" className="profile-probe">
    <div className="task-tabs" role="group" aria-label="模型用途">
      {([['chat','普通模型'],['execution','评测执行模型'],['scoring','评分模型']] as const).map(([id,label])=>
        <button type="button" key={id} aria-pressed={purpose===id} onClick={()=>{
          if(purpose!==id){reset();setPurpose(id)}
        }}>{label}</button>)}
    </div>
    <h2>配置连接与思考强度</h2>
    <p>当前配置 {names[purpose]}。推理选项沿用已授权的模型配置。</p>
    <label>用途<select value={purpose} onChange={e=>{reset();setPurpose(profile.shape.purpose.parse(e.target.value));}}>
      {Object.entries(names).map(([key,label])=><option key={key} value={key}>{label}</option>)}
    </select></label>
    <label>模型<select value={selected} onChange={e=>{reset();setSelected(e.target.value);}}>
      <option value="">选择已授权模型</option>
      {choices.map(c=><option key={c.profile} value={c.profile}>{c.profile} · {c.model}</option>)}
    </select></label>
    <p>检查连接可能产生一次模型调用费用。切换默认值只影响当前用途的新请求。</p>
    <p role="status">{message}</p>
    {original ? <button type="button" disabled={busy} onClick={()=>void send(original.action)}>核对原请求</button> :
      <div><button type="button" disabled={busy||!item} onClick={()=>void send('check')}>检查连接</button>
        <button type="button" disabled={busy||!checked} onClick={()=>void send('select')}>设为默认</button></div>}
    <button type="button" disabled={busy} onClick={()=>{reset();setRefresh(v=>v+1);}}>刷新配置</button>
  </section>;
}
