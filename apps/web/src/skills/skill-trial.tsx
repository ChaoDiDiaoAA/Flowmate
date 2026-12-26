import {useEffect,useRef,useState} from 'react';
import {z} from 'zod';
import './skill-trial.css';

const skill=z.object({skillId:z.string().min(1),version:z.string().min(1),state:z.enum(['ready','partial','unavailable']),
  required:z.array(z.string()),optional:z.array(z.string())});
const state=z.enum(['running','done','failed']);
const receipt=z.object({state,output:z.string().nullable(),calls:z.array(z.object({
  tool:z.string(),callId:z.string(),state,input:z.string().nullable(),output:z.string().nullable(),
  elapsedMs:z.number().int().nonnegative().nullable()}))});
type Skill=z.infer<typeof skill>;
const readiness={ready:'可用',partial:'部分就绪',unavailable:'缺少必需能力'};
const status={running:'执行中',done:'已完成',failed:'失败'};
type Props={scope:string;csrf:string;samples:Readonly<Record<string,string>>};

function ToolResult({tool,output}:{tool:string;output:string|null}){
  const [selected,setSelected]=useState<string>();
  if(!output)return null;
  try{
    const value:unknown=JSON.parse(output);
    if(tool==='read_invoice_document'){
      const page=z.object({page:z.number(),blocks:z.array(z.object({id:z.string(),text:z.string()}))}).parse(value);
      return <div>第 {page.page} 页{page.blocks.map(block=><div key={block.id}>
        <button type="button" aria-pressed={selected===block.id} onClick={()=>setSelected(block.id)}>定位原文 {block.id}</button>
        {selected===block.id?<mark>{block.text}</mark>:<span>{block.text}</span>}
      </div>)}</div>;
    }
    if(tool==='save_invoice_candidate'){
      const entry=z.object({sequence:z.number().int().positive(),candidateId:z.number().int().positive()}).parse(value);
      return <p>已保存 · 第 {entry.sequence} 版 · 尚未接受</p>;
    }
  }catch { return <pre>{output}</pre>; }
  return <pre>{output}</pre>;
}
export function SkillTrial(props:Props){
  return <Catalog {...props} key={props.scope}/>;
}
function Catalog({csrf,samples}:Props){
  const [rows,setRows]=useState<Skill[]>([]);
  const [current,setCurrent]=useState<Skill>();
  const [error,setError]=useState('');
  const [refresh,setRefresh]=useState(0);
  const [denied,setDenied]=useState(false);
  function clear(){
    setRows([]);setCurrent(undefined);setDenied(true);
  }
  useEffect(()=>{
    const controller=new AbortController();
    const change=()=>{controller.abort();clear();};
    window.addEventListener('flowmate:session-change',change);
    async function load(){
      setError('');
      try{
        const response=await fetch('/api/v1/skills?limit=100',{signal:AbortSignal.any([controller.signal,AbortSignal.timeout(15000)]),
          cache:'no-store',redirect:'error'});
        if(controller.signal.aborted)return;
        if([401,403,404].includes(response.status)){clear();return;}
        if(!response.ok) throw Error();
        const data=z.object({items:z.array(skill),next:z.null()}).parse(await response.json());
        if(!controller.signal.aborted)setRows(data.items);
      }catch{if(!controller.signal.aborted)setError('无法读取技能清单。');}
    }
    void load();
    return ()=>{controller.abort();window.removeEventListener('flowmate:session-change',change);};
  },[refresh]);
  if(denied)return <p role="alert">技能访问权限已失效。</p>;
  return <section className="skill-trial" aria-label="隔离试用">
    <h2>技能试用</h2>
    {error && <p role="alert">{error} <button type="button" onClick={()=>setRefresh(v=>v+1)}>重新读取</button></p>}
    {!error && !rows.length && <p role="status">没有可显示的技能。</p>}
    <label>技能与版本
      <select value={current?JSON.stringify([current.skillId,current.version]):''}
        onChange={e=>setCurrent(rows.find(item=>JSON.stringify([item.skillId,item.version])===e.target.value))}>
        <option value="">选择试用技能</option>
        {rows.map(item=>{
          const id=JSON.stringify([item.skillId,item.version]);
          return <option key={id} value={id}>{item.skillId} · {item.version} · {readiness[item.state]}</option>;
        })}
      </select>
    </label>
    {current && <Trial key={JSON.stringify([current.skillId,current.version])} item={current} csrf={csrf}
      sample={Object.keys(samples).find(code=>samples[code]===current.skillId)} clear={clear}/>}
  </section>;
}
function Trial({item,sample,csrf,clear}:{item:Skill;sample?:string;csrf:string;clear:()=>void}){
  const [input,setInput]=useState('');
  const [runId,setRunId]=useState<number>();
  const [pending,setPending]=useState<string>();
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [result,setResult]=useState<z.infer<typeof receipt>>();
  const active=useRef<AbortController|null>(null);
  useEffect(()=>()=>active.current?.abort(),[]);
  const path='/api/v1/skills/'+encodeURIComponent(item.skillId)+'/trials';
  async function drive(){
    if(active.current || item.state==='unavailable' || !sample) return;
    const controller=new AbortController();
    active.current=controller;setBusy(true);setError('');
    const key=pending??crypto.randomUUID();
    const signal=AbortSignal.any([controller.signal,AbortSignal.timeout(15000)]);
    let accepted=runId;
    try{
      if(!accepted){
        const response=pending ?
          await fetch('/api/v1/operations/'+encodeURIComponent(key),{signal,redirect:'error',cache:'no-store'}) :
          await fetch(path,{method:'POST',signal,redirect:'error',
            headers:{'Content-Type':'application/json','Idempotency-Key':key,'X-Flowmate-CSRF':csrf},
            body:JSON.stringify({version:item.version,sample,input})});
        if(controller.signal.aborted)return;
        if(pending && response.status===404){setError('尚未查到原请求。');return;}
        if([401,403,404].includes(response.status)){clear();return;}
        if(response.status===409||response.status===422){setError('请核对版本、样例和必需能力。');return;}
        if(!response.ok) throw Error();
        const payload=await response.json();
        if(controller.signal.aborted)return;
        if(pending){
          const saved=z.object({requestId:z.literal(key),resourceId:z.literal(item.skillId),
            operationId:z.string().regex(/^[1-9]\d*$/),state:z.literal('committed')}).parse(payload.operation);
          accepted=Number(saved.operationId);
        }else accepted=payload.runId;
        accepted=z.number().int().positive().safe().parse(accepted);
        setRunId(accepted);setPending(undefined);
      }
      const response=await fetch(path+'/'+accepted,{signal,cache:'no-store',redirect:'error'});
      if(controller.signal.aborted)return;
      if([401,403,404].includes(response.status)){clear();return;}
      if(!response.ok)throw Error();
      const saved=receipt.parse(await response.json());
      if(!controller.signal.aborted)setResult(saved);
    }catch{
      if(controller.signal.aborted)return;
      if(!accepted)setPending(key);
      setError('结果待查，请查询原请求。');
    }finally{if(!controller.signal.aborted){setBusy(false);active.current=null;}}
  }
  const blocked=!sample||item.state==='unavailable';
  return <article>
    <h3>{sample} · {readiness[item.state]}</h3>
    <p>必需能力 · {item.required.join('、')||'无'}</p>
    {!!item.optional.length && <p>可选能力 · {item.optional.join('、')}。缺少时仅运行基础流程。</p>}
    <label>试用输入<textarea rows={4} value={input} readOnly={busy || !!pending || !!runId}
      onChange={e=>setInput(e.target.value)}/></label>
    {sample==='S71' && <p>仅保存到隔离样本，不接受候选。</p>}
    {sample==='S73' && <p>先查看研究计划，确认后再读取资料。</p>}
    <button type="button" disabled={busy||blocked||!input.trim()||new TextEncoder().encode(input).length>65000}
      onClick={()=>void drive()}>{runId||pending?'查询原请求':'开始隔离试用'}</button>
    {error && <p role="alert">{error}</p>}
    {result && <section aria-label="试用结果"><p role="status">运行 {runId} · {status[result.state]}</p>
      <pre>{result.output}</pre>
      {result.calls.map(call=><details key={call.callId}><summary>{call.tool} · {status[call.state]}</summary>
        <pre>{call.input}</pre><ToolResult tool={call.tool} output={call.output}/></details>)}
    </section>}
  </article>;
}
