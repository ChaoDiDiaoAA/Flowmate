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
const filters=[['','全部'],['ready','可用'],['partial','部分就绪'],['unavailable','需处理']] as const;
const skillNames=new Map([
  ['invoice','发票初审'],['invoice-evidence-discovery','证据定位'],['invoice-header-extraction','抬头提取'],
  ['invoice-party-role-review','购销方核对'],['invoice-date-currency-review','日期与币种'],
  ['invoice-line-item-extraction','明细提取'],['invoice-line-calculation-review','明细计算'],
  ['invoice-amount-reconciliation','发票金额核对'],['invoice-conflict-review','发票冲突复核'],
  ['invoice-missing-info-review','缺失资料核对'],['invoice-candidate-comparison','候选结果对比'],
  ['invoice-candidate-issue-triage','候选问题分级'],['invoice-form-readiness-review','表单资料检查'],
  ['invoice-source-audit','发票来源核对'],['invoice-candidate-save','保存候选结果'],
  ['invoice-review-handoff','发票复核交接'],['deep-research','深度研究'],
]);
const skillKey=(item:Skill)=>JSON.stringify([item.skillId,item.version]);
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
  const [query,search]=useState('');
  const [filter,chooseState]=useState('');
  const selectedRow=useRef<HTMLButtonElement>(null);
  const [scopeOpen,setScopeOpen]=useState(false);
  const [loading,setLoading]=useState(true);
  const keyword=query.trim().toLowerCase();
  const shown=rows.filter(row=>(!filter||row.state===filter)&&
    [skillNames.get(row.skillId),row.skillId,row.version].join(' ').toLowerCase().includes(keyword));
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
      setError('');setLoading(true);
      try{
        const items:Skill[]=[];
        const signal=AbortSignal.any([controller.signal,AbortSignal.timeout(15000)]);
        let cursor:string|null=null;
        do{
          const params=new URLSearchParams({limit:'100'});
          if(cursor)params.set('cursor',cursor);
          const response=await fetch('/api/v1/skills?'+params,{signal,cache:'no-store',redirect:'error'});
          if(controller.signal.aborted)return;
          if([401,403,404].includes(response.status)){clear();return;}
          if(!response.ok)throw Error();
          const data=z.object({items:z.array(skill),next:z.string().min(1).nullable()}).parse(await response.json());
          if(controller.signal.aborted)return;
          items.push(...data.items);
          cursor=data.next;
        }while(cursor);
        setRows(items);
      }catch{if(!controller.signal.aborted)setError('无法读取技能清单。');}
      finally{if(!controller.signal.aborted)setLoading(false);}
    }
    void load();
    return ()=>{controller.abort();window.removeEventListener('flowmate:session-change',change);};
  },[refresh]);
  if(denied)return <p role="alert">技能访问权限已失效。</p>;
  function reload(){
    setCurrent(undefined);setRefresh(v=>v+1);
  }
  return <section className="skill-trial" aria-label="隔离试用">
    <header>
      <h2>技能中心{!loading&&!error&&` (${rows.length})`}</h2>
      <p>选择技能查看契约和示例。试用只使用已获授权的版本。</p>
    </header>
    <div className="skill-controls">
      <button type="button" aria-expanded={scopeOpen} onClick={()=>setScopeOpen(!scopeOpen)}>技能访问范围</button>
      <button type="button" disabled={loading} onClick={reload}>刷新技能</button>
      <select aria-label="技能与版本" value={current?skillKey(current):''} disabled={!shown.length||loading||!!error}
        onChange={e=>{
          setCurrent(shown.find(item=>skillKey(item)===e.target.value));
          requestAnimationFrame(()=>selectedRow.current?.focus());
        }}>
        <option value="">选择试用技能</option>
        {shown.map(item=><option key={skillKey(item)} value={skillKey(item)}>
          {item.skillId} · {item.version} · {readiness[item.state]}
        </option>)}
      </select>
    </div>
    {scopeOpen&&<div className="skill-scope">
      <p>这里只列出当前账号在本端获准查看的版本。试用使用隔离样本。</p>
      <p>部分就绪的技能可运行基础流程。缺少必需能力时，需先补齐依赖。</p>
    </div>}
    <div className="task-search">
      <label className="skill-search">
        <svg aria-hidden="true" viewBox="0 0 24 24"><circle cx="10" cy="10" r="7.5"/><path d="m16 16 5 5"/></svg>
        <input type="search" aria-label="搜索技能" placeholder="名称、技能 ID 或版本" value={query}
          onChange={e=>{search(e.target.value);setCurrent(undefined)}}/>
      </label>
      <div className="task-tabs" role="group" aria-label="技能状态">
        {filters.map(([key,label])=>
          <button type="button" key={key} aria-pressed={filter===key} onClick={()=>{chooseState(key);setCurrent(undefined)}}>{label}</button>)}
      </div>
    </div>
    {loading&&<p role="status">正在读取技能清单…</p>}
    {error&&<p role="alert">{error} <button type="button" onClick={reload}>重新读取</button></p>}
    {!loading&&!error&&!rows.length&&<p role="status">没有可显示的技能。</p>}
    {!loading&&!error&&rows.length>0&&!shown.length&&<p role="status">没有匹配的技能。
      <button type="button" onClick={()=>{search('');chooseState('')}}>重置筛选</button>
    </p>}
    <div className="skill-list">
      {shown.map(row=>{
        const sample=Object.keys(samples).find(code=>samples[code]===row.skillId);
        const name=skillNames.get(row.skillId);
        return <div key={skillKey(row)}>
          <button type="button" className="task-row" aria-expanded={row===current} disabled={loading||!!error}
            ref={row===current?selectedRow:null}
            onClick={()=>setCurrent(current===row?undefined:row)}>
            <span className="skill-identity">
              <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M12 6Q8 3 2 5v15q6-2 10 1 4-3 10-1V5q-6-2-10 1v15"/></svg>
              <span><strong>{name??row.skillId}</strong>{name&&<small>{row.skillId}</small>}
                <code>版本 {row.version}{sample&&` · ${sample}`}</code>
              </span>
            </span>
            <span className="skill-availability">
              <span data-state={row.state}>{readiness[row.state]}</span>
              {current===row?'收起':sample&&row.state!=='unavailable'?'试用':'查看'}
            </span>
          </button>
          {current===row&&<Trial item={row} csrf={csrf} sample={sample} clear={clear}/>}
        </div>;
      })}
    </div>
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
  const tooLong=new TextEncoder().encode(input).length>65000;
  return <article aria-label="技能试用">
    <h3>技能试用 · {sample??item.skillId} · {readiness[item.state]}</h3>
    {!sample&&<p>此技能没有可用的隔离样例。</p>}
    <p>必需能力 · {item.required.join('、')||'无'}</p>
    {!!item.optional.length && <p>可选能力 · {item.optional.join('、')}。缺少时仅运行基础流程。</p>}
    <label>试用输入<textarea rows={4} value={input} disabled={blocked} readOnly={busy || !!pending || !!runId}
      onChange={e=>setInput(e.target.value)}/></label>
    {tooLong&&<p role="alert">输入超过 65,000 字节，请缩短后再试。</p>}
    {sample==='S71' && <p>仅保存到隔离样本，不接受候选。</p>}
    {sample==='S73' && <p>先查看研究计划，确认后再读取资料。</p>}
    <button type="button" disabled={busy||blocked||!input.trim()||tooLong}
      onClick={()=>void drive()}>{runId||pending?'查询原请求':'开始隔离试用'}</button>
    {error && <p role="alert">{error}</p>}
    {result && <section aria-label="试用结果"><p role="status">运行 {runId} · {status[result.state]}</p>
      <pre>{result.output}</pre>
      {result.calls.map(call=><details key={call.callId}><summary>{call.tool} · {status[call.state]}</summary>
        <pre>{call.input}</pre><ToolResult tool={call.tool} output={call.output}/></details>)}
    </section>}
  </article>;
}
