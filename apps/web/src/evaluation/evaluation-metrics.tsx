import './evaluation-metrics.css';
import {useEffect,useRef,useState} from 'react';
import type {Binding,Scores,Selection} from '../../../web-api/src/evaluation-runner/worker.ts';

type Evaluation=Binding & {executionId:string;rev:number;state:string};
type Result=Scores & {evaluation:Evaluation};
const percent=new Intl.NumberFormat('zh-CN',{style:'percent',maximumFractionDigits:1});
const outcomes:Record<string,string>={ERROR:'评测异常',UNJUDGEABLE:'无法判定',FAIL:'未通过',NOT_RUN:'未运行'};
const states:Record<string,string>={running:'运行中',stopping:'等待停止确认',stopped:'已停止',completed:'已完成',unknown:'需核对原执行'};
export function EvaluationMetrics({result,inspectScore}:{result:Result;inspectScore:(trial:string)=>void}){
  const {evaluation:run,metrics,details}=result;
  return <section aria-label="评分明细" key={run.executionId}>
    <h3>{run.datasetId} v{run.datasetVersion} · {states[run.state]}</h3>
    <p>执行器 {run.runner} v{run.runnerVersion} · 评分器 {run.scorer} v{run.scorerVersion} · 评分版本 {run.scoringVersion}</p>
    <p className="evaluation-gate">{result.saved?'报告已保存':'等待报告'}<strong data-pass={result.gate==='passed'}>{result.gate==='passed'?'门禁通过':'门禁未通过'}</strong></p>
    {details.map(row=><details className="evaluation-issue" key={row.trialId}>
      <summary onClick={()=>inspectScore(row.trialId)}>{row.trialId} · {row.execution==='timeout'?'执行超时':outcomes[row.status]??row.status}</summary>
      <p>{row.reason}</p>
    </details>)}
    {metrics.map(metric=><details key={metric.name}>
      <summary>{metric.name==='trialsPassed'?'门禁通过率':'label' in metric?metric.label:metric.name} · {metric.state==='na'?'不适用':metric.value===null?'未评分':percent.format(metric.value)}</summary>
      <p>{metric.numerator!==null&&metric.denominator?metric.numerator+' / '+metric.denominator:'无可用比率'} {metric.unit==='trials'?'次试验':metric.unit}
        {' · '}{metric.direction==='higher'?'越高越好':metric.direction==='lower'?'越低越好':'方向未知'}
        {' · 覆盖 '}{metric.coverage===null?'未知':percent.format(metric.coverage)}</p>
    </details>)}
  </section>;
}

type Props={scope:string;csrf:string;selection:Selection;inspectScore:(trial:string)=>void};
export function TeamEvaluation(props:Props){
  return <Workspace key={JSON.stringify([props.scope,props.selection])} {...props}/>;
}
function Workspace({csrf,selection,inspectScore}:Props){
  const [result,setResult]=useState<Result|null>(null);
  const [runs,setRuns]=useState<Evaluation[]>([]);
  const [next,setNext]=useState<string|null>(null);
  const [notice,setNotice]=useState('');
  const [busy,setBusy]=useState(false);
  const pending=useRef<{key:string;run?:Evaluation}|null>(null);
  const sending=useRef(false),generation=useRef(0);
  const path='/api/v1/evaluations';
  function denied(){
    generation.current++;
    setResult(null);setRuns([]);setNext(null);pending.current=null;setNotice('当前无权查看该评测。');
  }
  async function read(id?:string,cursor?:string){
    const token=++generation.current;
    setResult(null);
    try{
      const response=await fetch(id?path+'/'+encodeURIComponent(id):cursor?path+'?cursor='+encodeURIComponent(cursor):path);
      const data=response.ok?await response.json():null;
      if(token!==generation.current)return;
      if([401,403,404].includes(response.status))return denied();
      if(!data)throw Error();
      if(id){
        if(data.evaluation.executionId!==id)throw Error();
        if(data.evaluation.state!=='running'&&data.evaluation.state!=='stopping')setNotice('');
        setResult(data);
      }else {setRuns(previous=>cursor?[...previous,...data.items]:data.items);setNext(data.next);}
    }catch{if(token===generation.current)setNotice('读取失败，请刷新。');}
  }
  useEffect(()=>{void read();return ()=>{generation.current++;};},[]);
  async function submit(run?:Evaluation){
    if(sending.current)return;
    sending.current=true;setBusy(true);
    const command=pending.current??={key:crypto.randomUUID(),run};
    const current=command.run;
    try{
      const response=await fetch(current?path+'/'+encodeURIComponent(current.executionId)+'/cancel':path,{
        method:'POST',headers:{'X-Flowmate-CSRF':csrf,'Idempotency-Key':command.key,
          ...(current?{'If-Match':'"'+current.rev+'"'}:{'Content-Type':'application/json'})},
        body:current?undefined:JSON.stringify(selection)});
      if([401,403,404].includes(response.status))return denied();
      if(response.status===412||response.status===409||response.status===422){
        pending.current=null;setNotice('操作未执行，请核对最新版本。');await read(current?.executionId);return;
      }
      if(response.status!==202)throw Error();
      const receipt=await response.json();
      pending.current=null;
      setNotice(current?'已申请取消，请核对停止回执。':'已受理，请刷新查看结果。');
      await read(current?.executionId??receipt.executionId);
    }catch{setNotice('响应未确认，请用原请求核对。');}
    finally{sending.current=false;setBusy(false);}
  }
  return <section className="team-evaluation" aria-label="团队评测">
    <h2>团队评测</h2>
    <p role="status">{notice}</p>
    <button disabled={busy} onClick={()=>void submit()}>{pending.current?'核对原请求':'发起隔离评测'}</button>
    <button disabled={busy} onClick={()=>void read(result?.evaluation.executionId)}>刷新</button>
    {result?<><button disabled={busy} onClick={()=>{setNotice('');void read();}}>返回历史</button>
      {result.evaluation.state==='running'&&<button disabled={busy||!!pending.current} onClick={()=>void submit(result.evaluation)}>申请取消</button>}
      <EvaluationMetrics result={result} inspectScore={inspectScore}/></>:
      <><ul>{runs.map(run=><li key={run.executionId}><button disabled={busy} onClick={()=>void read(run.executionId)}>{run.executionId} · {states[run.state]}</button></li>)}</ul>{next&&<button disabled={busy} onClick={()=>void read(undefined,next)}>更多记录</button>}</>}
  </section>;
}
