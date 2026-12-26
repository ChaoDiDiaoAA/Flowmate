import {useEffect,useRef,useState} from 'react';
import {z} from 'zod';

const id=z.number().int().positive().safe();
const progress=z.object({runId:id,state:z.enum(['running','stopping','stopped','failed','done']),revision:id,sources:z.array(id)});
const labels={running:'采集中',stopping:'停止待确认',stopped:'已停止',failed:'采集失败',done:'已完成'};
type Props={scope:string;researchId:number;planId:number;runId:number;csrf:string;onResume:(runId:number)=>void};
type Command={action:'stop'|'resume';key:string;rev:number};

export function SourceProgress(props:Props){
  return <Panel key={JSON.stringify([props.scope,props.researchId,props.planId,props.runId])} {...props}/>;
}
function Panel({researchId,runId,planId,csrf,onResume}:Props){
  const path='/api/v1/research/'+researchId+'/runs/'+runId;
  const [view,show]=useState<z.infer<typeof progress>>();
  const [message,notify]=useState('');
  const [busy,wait]=useState(false);
  const [pending,hold]=useState<Command>();
  const current=useRef<AbortController|null>(null);
  async function load(command?:Command){
    if(current.current)return;
    const controller=new AbortController();
    const {signal}=controller;
    current.current=controller;wait(true);notify('');
    try{
      if(command){
        const headers=new Headers({'X-Flowmate-CSRF':csrf,'Idempotency-Key':command.key,'If-Match':'"'+command.rev+'"'});
        const resume=command.action==='resume';
        if(resume)headers.set('Content-Type','application/json');
        const response=await fetch(path+'/'+command.action,{method:'POST',headers,signal,body:resume?JSON.stringify({planId}):undefined});
        if(!response.ok)throw response.status;
        const receipt=await response.json();
        if(signal.aborted)return;
        if(resume){
          const next=id.parse(receipt.runId);
          hold(undefined);show(undefined);onResume(next);return;
        }
        if(receipt.runId!==runId||!['stopping','stopped'].includes(receipt.state))throw Error('invalid receipt');
        hold(undefined);show(undefined);command=undefined;
      }
      const response=await fetch(path,{cache:'no-store',signal});
      if(!response.ok)throw response.status;
      const value=progress.parse(await response.json());
      if(value.runId!==runId)throw 404;
      if(!signal.aborted)show(value);
    }catch(status){
      if(signal.aborted)return;
      show(undefined);
      if(command&&!(typeof status==='number'&&status>=400&&status<500)){
        hold(command);notify('操作结果待确认。');
      }else{
        hold(undefined);notify('进度或权限已变化，请重新读取。');
      }
    }finally{
      if(current.current===controller){current.current=null;wait(false);}
    }
  }
  useEffect(()=>{
    void load();
    return ()=>{current.current?.abort();current.current=null;};
  },[path]);
  return <section aria-label="采集进度">
    {message&&<p role="alert">{message}</p>}
    {busy&&<p role="status">正在核对进度…</p>}
    {view&&<>
      <h3>{labels[view.state]}</h3>
      <p>已保存 {view.sources.length} 份来源</p>
      <ol>{view.sources.map(source=><li key={source}>快照 {source}</li>)}</ol>
      {view.state==='running'&&<button disabled={busy} onClick={()=>void load({action:'stop',rev:view.revision,key:crypto.randomUUID()})}>停止采集</button>}
      {view.state==='stopped'&&<button disabled={busy} onClick={()=>void load({action:'resume',rev:view.revision,key:crypto.randomUUID()})}>继续采集</button>}
    </>}
    <button disabled={busy} onClick={()=>void load(pending)}>{pending?'核对原操作':'刷新进度'}</button>
  </section>;
}
