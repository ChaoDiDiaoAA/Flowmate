import './memory-binding.css';
import {WebPreferences} from '../preferences/preferences';
import {useEffect,useRef,useState} from 'react';
import {z} from 'zod';

const schema=z.object({enabled:z.boolean(),allowRecall:z.boolean(),
  providerForNewSessions:z.enum(['native','openviking']),rev:z.number().int().positive().safe()}).strict();
type Policy=z.infer<typeof schema>;
type Props={managePreferences?:boolean;folderId:number;scope:string;csrf:string;current?:Policy['providerForNewSessions']};
const labels={native:'Native',openviking:'OpenViking'};

export function MemoryBinding(props:Props){
  return <Settings key={JSON.stringify([props.scope,props.folderId])} {...props}/>;
}

function Settings({folderId,csrf,current,scope,managePreferences}:Props){
  const url='/api/v1/me/folders/'+folderId+'/memory-policy';
  const [policy,show]=useState<Policy>();
  const [error,report]=useState('');
  const [retry,again]=useState(0);
  const [busy,wait]=useState(false);
  const [unknown,hold]=useState(false);
  const operation=useRef<{key:string;rev:number;body:string}|null>(null);
  const pending=useRef<AbortController|null>(null);
  useEffect(()=>{
    const controller=new AbortController();
    const {signal}=controller;
    report('');show(undefined);
    void fetch(url,{signal,cache:'no-store'}).then(async response=>{
      if(!response.ok)throw response.status;
      const saved=schema.parse(await response.json());
      if(!signal.aborted)show(saved);
    }).catch(()=>{if(!signal.aborted)report('策略不可用，未切换服务。');});
    return ()=>{controller.abort();pending.current?.abort();};
  },[url,retry]);
  async function change(patch:Partial<Policy>){
    if(!policy||pending.current)return;
    const controller=new AbortController();
    pending.current=controller;
    const intent=operation.current??{key:crypto.randomUUID(),rev:policy.rev,body:JSON.stringify(patch)};
    operation.current=intent;
    wait(true);report('');
    try{
      const response=await fetch(url,{method:'PATCH',signal:controller.signal,body:intent.body,
        headers:{'Content-Type':'application/json','X-Flowmate-CSRF':csrf,'Idempotency-Key':intent.key,'If-Match':'"'+intent.rev+'"'}});
      if(!response.ok)throw response.status;
      const updated=schema.parse(await response.json());
      if(controller.signal.aborted)return;
      show(updated);hold(false);operation.current=null;
      if(unknown)again(n=>n+1);
    }catch(status){
      if(controller.signal.aborted)return;
      if(typeof status==='number'&&status>=400&&status<500){
        operation.current=null;hold(false);show(undefined);report('版本或权限已变化，请重新读取。');
      }else{hold(true);report('结果待确认，请核对原操作。');}
    }finally{pending.current=null;wait(false);}
  }
  return <section className="memory-binding" aria-label="记忆引擎设置">
    <h3>记忆引擎</h3>
    {error&&<p role="alert">{error}</p>}
    {!policy&&!error&&<p role="status">读取策略中…</p>}
    {policy&&<fieldset disabled={busy||unknown}>
      <legend>{current?'当前会话 · '+labels[current]:'当前目录 · 记忆策略'}</legend>
      <label>新会话默认引擎<select value={policy.providerForNewSessions}
        onChange={event=>void change({providerForNewSessions:event.target.value==='native'?'native':'openviking'})}>
        <option value="native">Native</option><option value="openviking">OpenViking</option>
      </select></label>
      <p>现有会话保留原绑定。无法核对权限时停止召回。</p>
      <label><input type="checkbox" checked={policy.enabled} onChange={event=>void change({enabled:event.target.checked})}/>启用目录记忆</label>
      <button type="button" disabled={!policy.enabled} onClick={()=>void change({allowRecall:!policy.allowRecall})}>
        {policy.allowRecall?'暂停召回':'恢复召回'}</button>
      <p role="status">策略版本 {policy.rev}</p>
    </fieldset>}
    {policy&&managePreferences&&<WebPreferences scope={scope} folderId={folderId} csrf={csrf}
      source={{kind:'manual'}} engine={labels[policy.providerForNewSessions]} enabled={policy.enabled&&policy.allowRecall}/>}
    {unknown&&<button disabled={busy} onClick={()=>void change({})}>核对原操作</button>}
    {!policy&&error&&<button onClick={()=>again(n=>n+1)}>重新读取</button>}
  </section>;
}
