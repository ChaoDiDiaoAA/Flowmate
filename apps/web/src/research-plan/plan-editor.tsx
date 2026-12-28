import {memo,useEffect,useRef,useState} from 'react';
import {StepOrder} from '../../../../packages/ui/src/research-plan/step-order.tsx';

type Material={id:number;version:string};
type Plan={planId:number;revision:number;steps:string[];documents:Material[];web:boolean;summary?:boolean;confirmed?:boolean};
type Props={scope:string;personal?:boolean;csrf:string;researchId?:number;documents:Material[];canConfirm:boolean};
const Sources=memo(function Sources({items}:{items:Material[]}){
  return <ul>{items.map(item=><li key={item.id}>材料 {item.id} · {item.version}</li>)}</ul>;
});
export function ResearchPlan(props:Props){
  return <Editor key={JSON.stringify([props.scope,props.personal,props.researchId,props.canConfirm])} {...props}/>;
}

function Editor({csrf,personal,researchId,documents,canConfirm}:Props){
  const [target,setTarget]=useState(researchId),[question,setQuestion]=useState('');
  const [plan,setPlan]=useState<Plan>(),[draft,setDraft]=useState<Plan>();
  const [message,setMessage]=useState(''),[busy,setBusy]=useState(false);
  const [refresh,setRefresh]=useState(0),[conflict,setConflict]=useState(false);
  const [run,setRun]=useState<number>();
  const pending=useRef<{key:string;body:string;method:string;path:string;revision?:number}|null>(null);
  const [unknown,setUnknown]=useState(false);
  const root='/api/v1/research';
  const path=root+'/'+target+'/plan';
  const active=useRef(false),mounted=useRef(false);
  function revoke(){
    setPlan(undefined);setDraft(undefined);setRun(undefined);setQuestion('');pending.current=null;setUnknown(false);
    setMessage('研究或材料已不可见。');
  }
  useEffect(()=>{
    mounted.current=true;
    const abort=new AbortController();
    if(target){
      setBusy(true);
      void fetch(path,{cache:'no-store',signal:abort.signal,redirect:'error',headers:personal?{'X-Flowmate-View':'personal'}:undefined}).then(async response=>{
        if(abort.signal.aborted)return;
        if([401,403,404].includes(response.status)){revoke();return;}
        if(!response.ok)throw Error('unavailable');
        const current=await response.json();
        if(!abort.signal.aborted){setPlan(current);setDraft(undefined);setConflict(false);setMessage('');}
      }).catch(()=>{if(!abort.signal.aborted)setMessage('计划读取失败，请刷新。');})
        .finally(()=>{if(!abort.signal.aborted)setBusy(false);});
    }
    return ()=>{mounted.current=false;abort.abort();};
  },[path,refresh,personal]);
  const editable=canConfirm&&!plan?.summary&&!plan?.confirmed&&!run;
  async function submit(kind:'create'|'edit'|'confirm'|'retry'){
    if(active.current||!editable||busy)return;
    const current=draft??plan;
    if(kind!=='retry'){
      if(kind!=='create'&&!current)return;
      const command={key:crypto.randomUUID(),method:'POST',path:root,body:JSON.stringify({question,documents,web:false}),revision:plan?.revision};
      if(kind==='edit'&&current){
        command.method='PATCH';command.path=path;
        command.body=JSON.stringify({steps:current.steps,documents:current.documents,web:current.web});
      }
      if(kind==='confirm'&&plan){
        if(draft||conflict)return;
        command.path=path+'/confirm';command.body=JSON.stringify({planId:plan.planId});
      }
      pending.current=command;
    }
    const input=pending.current;
    if(!input)return;
    active.current=true;setBusy(true);
    try{
      const response=await fetch(input.path,{method:input.method,body:input.body,signal:AbortSignal.timeout(15000),
        headers:{'Content-Type':'application/json','X-Flowmate-CSRF':csrf,'Idempotency-Key':input.key,
          ...(input.revision?{'If-Match':'"'+input.revision+'"'}:{})}});
      if(!mounted.current)return;
      if(response.status>=500)throw Error('unknown');
      if([401,403,404].includes(response.status)){revoke();return;}
      if(!response.ok){
        pending.current=null;setUnknown(false);
        setConflict([409,412].includes(response.status));
        setMessage(response.status===422?'请核对材料和步骤。':'计划已变化，请刷新后重新核对。');
        return;
      }
      const result=await response.json();
      if(!mounted.current)return;
      if(response.status===202){
        if(!Number.isSafeInteger(result.runId)||result.planId!==plan?.planId)throw Error('unknown');
        setRun(result.runId);setMessage('已受理运行 '+result.runId);
      }else{
        if(!Number.isSafeInteger(result.planId))throw Error('unknown');
        if(result.researchId)setTarget(result.researchId);
        setPlan(undefined);setDraft(undefined);setRefresh(n=>n+1);
      }
      pending.current=null;setUnknown(false);
    }catch{if(mounted.current){setUnknown(true);setMessage('受理结果待查，请按原请求重试。');}}
    finally{active.current=false;if(mounted.current)setBusy(false);}
  }
  const current=draft??plan;
  const disabled=busy||unknown||conflict;
  return <section className="review-plan" aria-label="研究计划">
    <header><h2>研究计划</h2>{target&&<button type="button" disabled={busy||unknown} onClick={()=>setRefresh(n=>n+1)}>刷新计划</button>}</header>
    <p role="status">{busy?'正在核对计划…':message}</p>
    {unknown&&<button type="button" disabled={busy} onClick={()=>void submit('retry')}>按原请求重试</button>}
    {!target&&editable&&<>
      <label>研究问题<textarea value={question} disabled={disabled} onChange={e=>setQuestion(e.target.value)}/></label>
      <Sources items={documents}/>
      <button type="button" disabled={disabled||!question.trim()||!documents.length} onClick={()=>void submit('create')}>生成计划</button>
    </>}
    {current&&<p>计划 {current.planId} · 版本 {current.revision}</p>}
    {current&&!editable&&<>
      <p>{current.confirmed||run?'此版本已受理':'只读摘要'}</p>
      <ol>{current.steps?.map((step,index)=><li key={index}>{step}</li>)}</ol>
      {current.documents?.length>0&&<Sources items={current.documents}/>}
    </>}
    {current&&editable&&<>
      <Sources items={current.documents}/>
      <fieldset disabled={disabled}><legend>本次允许使用的材料</legend>
        {documents.map(doc=><label key={doc.id}><input type="checkbox" checked={current.documents.some(d=>d.id===doc.id&&d.version===doc.version)}
          onChange={e=>{
            const selected=current.documents.filter(d=>d.id!==doc.id);
            setDraft({...current,documents:e.target.checked?[...selected,doc]:selected});
          }}/>材料 {doc.id} · {doc.version}</label>)}
      </fieldset>
      <label><input type="checkbox" checked={current.web} disabled={disabled}
        onChange={e=>setDraft({...current,web:e.target.checked})}/>允许公开检索</label>
      <StepOrder key={current.planId+'-'+refresh} steps={current.steps} disabled={disabled} change={steps=>setDraft({...current,steps})}/>
      {draft?<><p>范围或顺序已改动。保存后需重新确认。</p>
        <button type="button" disabled={busy||unknown} onClick={()=>{setDraft(undefined);setRefresh(n=>n+1);}}>取消修改</button>
        <button type="button" disabled={disabled||!draft.documents.length} onClick={()=>void submit('edit')}>保存新版</button></>:
        <button className="confirm" type="button" disabled={disabled} onClick={()=>void submit('confirm')}>确认并开始</button>}
    </>}
  </section>;
}
