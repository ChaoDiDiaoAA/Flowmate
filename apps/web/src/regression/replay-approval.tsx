import {useRef,useState} from 'react';
import './replay-approval.css';

type Props={
  scope:string;csrf:string;executionId:string;caseId:string;callId:string;scorer:string;
  repetitions:number;reviewer:boolean;refresh():void;
  current?:{sampleId:string;rev:number;criteria:string;approved:boolean;passingExecutionId?:string};
};
type Command={action:'feedback'|'edit'|'review'|'replay'|'publish';body:object;key:string};
export function ReplayApproval(props:Props){
  const {scope,executionId,caseId,callId,scorer,repetitions}=props;
  return <Review key={JSON.stringify([scope,executionId,caseId,callId,scorer,repetitions,props.current])} {...props}/>;
}

function Review(props:Props){
  const [sample,setSample]=useState<{sampleId:string;rev:number}|null>(props.current??null);
  const [reason,setReason]=useState(''),[criteria,setCriteria]=useState(props.current?.criteria??'');
  const [dirty,setDirty]=useState(false);
  const [approved,setApproved]=useState(props.current?.approved??false),[run,setRun]=useState(props.current?.passingExecutionId??'');
  const [notice,setNotice]=useState(''),[pending,setPending]=useState<Command|null>(null);
  const [denied,setDenied]=useState(false),[published,setPublished]=useState(false);
  const sending=useRef(false);
  const [busy,setBusy]=useState(false);
  function invalidate(){setApproved(false);setRun('');}
  async function send(action:Command['action'],body:object){
    if(sending.current||denied||published)return;
    sending.current=true;setBusy(true);
    const command=pending??{action,body,key:crypto.randomUUID()};
    const base='/api/v1/samples/'+sample?.sampleId;
    const path=command.action==='feedback'?'/api/v1/evaluations/'+encodeURIComponent(props.executionId)+'/feedback':
      command.action==='edit'?base:base+'/'+command.action;
    try{
      const response=await fetch(path,{method:command.action==='edit'?'PATCH':'POST',
        headers:{'Content-Type':'application/json','X-Flowmate-CSRF':props.csrf,'Idempotency-Key':command.key,
          ...(sample?{'If-Match':'"'+sample.rev+'"'}:{})},body:JSON.stringify(command.body)});
      if([401,403,404].includes(response.status)){
        invalidate();setDenied(true);setPending(null);setSample(null);setReason('');setCriteria('');return;
      }
      if(response.status>=500)throw Error();
      if(!response.ok){
        invalidate();setPending(null);
        setNotice(response.status===412?'样本版本已变，请核对原输入。':'未通过校验，请检查审核记录和回放条件。');
        if(response.status===412)props.refresh();
        return;
      }
      const result=await response.json();
      setPending(null);
      switch(command.action){
        case 'feedback':setSample({sampleId:result.sampleId,rev:result.rev});setReason('');setNotice('反馈已保存，等待审核。');break;
        case 'edit':setDirty(false);setSample({...sample!,rev:result.rev});invalidate();setNotice('条件已更新，请重新审核。');break;
        case 'review':setApproved(result.approved);setRun('');setNotice(result.approved?'审核通过，请回放。':'已拒绝，原失败记录保留。');break;
        case 'replay':setRun(result.status==='PASS'?result.executionId:'');setNotice(result.status==='PASS'?'回放通过。':'尚无通过凭据，禁止发布。');break;
        case 'publish':setPublished(true);setNotice('已发布 '+result.datasetId+' v'+result.datasetVersion);break;
      }
    }catch{setPending(command);setNotice('尚未查到回执，请核对原操作。');}
    finally{setBusy(false);sending.current=false;}
  }
  if(denied)return <p role="status">当前无权查看该样本。</p>;
  return <section className="replay-approval" aria-label="回归样本审核">
    <h2>回归样本审核</h2>
    <p>{props.executionId} · {props.caseId} · {props.callId}</p>
    <p role="status">{notice}</p>
    {pending&&<button disabled={busy} onClick={()=>void send(pending.action,pending.body)}>核对原操作</button>}
    <fieldset disabled={busy||!!pending||published}>
      <legend>{sample?'当前修订 '+sample.rev:'原调用反馈'}</legend>
      <label>{sample?'审核理由':'反馈说明'}<textarea value={reason} onChange={e=>setReason(e.target.value)}/></label>
      {!sample?<button disabled={!reason.trim()} onClick={()=>void send('feedback',{reason,caseId:props.caseId,callId:props.callId})}>保存反馈</button>:<>
        <label>验收条件<textarea value={criteria} onChange={e=>{setCriteria(e.target.value);setDirty(true);invalidate();}}/></label>
        <button disabled={!dirty||!criteria.trim()} onClick={()=>void send('edit',{criteria})}>保存修订</button>
        {props.reviewer&&<>
          <button disabled={dirty||!reason.trim()} onClick={()=>void send('review',{verdict:'approve',reason})}>批准</button>
          <button disabled={dirty||!reason.trim()} onClick={()=>void send('review',{verdict:'reject',reason})}>拒绝</button>
        </>}
        <p>{props.scorer} · 每次回放 {props.repetitions} 次</p>
        <button disabled={!approved} onClick={()=>void send('replay',{scorer:props.scorer,repetitions:props.repetitions})}>受控回放</button>
        {props.reviewer&&<button disabled={!approved||!run} onClick={()=>void send('publish',{executionId:run})}>发布回归版本</button>}
      </>}
    </fieldset>
  </section>;
}
