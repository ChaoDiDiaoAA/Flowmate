import {useEffect,useRef,useState} from 'react';

type Props={scope:string;executionId:string;reportVersion:number;target:string;csrf:string;operationId?:string;
  rememberOperation(id:string):void};
const messages={pending:'已受理，等待远端核实',sent:'已核对远端记录',failed:'传输失败，本地报告已保留',unknown:'结果待查，请核对原操作'};

export function ExportReceipt(props:Props){
  return <Receipt key={JSON.stringify([props.scope,props.executionId,props.reportVersion,props.target,props.operationId])} {...props}/>;
}

function Receipt({csrf,executionId,reportVersion,target,operationId,rememberOperation}:Props){
  const [operation,setOperation]=useState(operationId);
  const [busy,setBusy]=useState(false),[denied,setDenied]=useState(false);
  const [message,setMessage]=useState(operationId?messages.unknown:'仅保存在本地');
  const key=useRef(''),sending=useRef(false),mounted=useRef(true);
  useEffect(()=>{mounted.current=true;return ()=>{mounted.current=false;};},[]);
  async function queryExport(){
    if(sending.current||denied)return;
    sending.current=true;setBusy(true);
    const path='/api/v1/evaluations/'+encodeURIComponent(executionId)+'/exports';
    try{
      if(!operation)key.current||=crypto.randomUUID();
      const request:RequestInit={cache:'no-store',redirect:'error',signal:AbortSignal.timeout(15000)};
      const response=operation?await fetch(path+'/'+encodeURIComponent(operation),request):await fetch(path,{
        ...request,
        method:'POST',headers:{'Content-Type':'application/json','X-Flowmate-CSRF':csrf,'Idempotency-Key':key.current},
        body:JSON.stringify({reportVersion,target})});
      if(!mounted.current)return;
      if([401,403,404].includes(response.status)){setDenied(true);setOperation(undefined);return;}
      if(!response.ok){setMessage(response.status>=500?messages.unknown:'未获准导出，请核对报告版本、目标和脱敏结果。');return;}
      const data=await response.json();
      if(!mounted.current)return;
      if(operation){setMessage(messages[data.state as keyof typeof messages]??messages.unknown);return;}
      if(typeof data.operationId!=='string'||!data.operationId)throw Error();
      setOperation(data.operationId);setMessage(messages.pending);rememberOperation(data.operationId);
    }catch{if(mounted.current)setMessage(messages.unknown);}
    finally{sending.current=false;if(mounted.current)setBusy(false);}
  }
  if(denied)return <p role="status">当前无权查看导出记录。</p>;
  return <section aria-label="导出观测证据">
    <h3>导出观测证据</h3>
    <p>{executionId} · 报告 v{reportVersion} · {target}</p>
    {operation&&<p>操作号 {operation}</p>}
    <p role="status">{message}</p>
    <button type="button" disabled={busy} onClick={()=>void queryExport()}>
      {operation?'核对远端回执':key.current?'查回原操作':'导出脱敏证据'}</button>
  </section>;
}
