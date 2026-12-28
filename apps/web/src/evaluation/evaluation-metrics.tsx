import './evaluation-metrics.css';
import {ReportActions} from '../components/b/resources/report-actions';
import {useEffect,useRef,useState} from 'react';
import type {Binding,Scores,Selection} from '../../../web-api/src/evaluation-runner/worker.ts';

type Evaluation=Binding & {executionId:string;rev:number;state:string};
type Result=Scores & {evaluation:Evaluation};
const percent=new Intl.NumberFormat('zh-CN',{style:'percent',maximumFractionDigits:1});
const outcomes:Record<string,string>={ERROR:'评测异常',UNJUDGEABLE:'无法判定',FAIL:'未通过',NOT_RUN:'未运行'};
const states:Record<string,string>={running:'运行中',stopping:'等待停止确认',stopped:'已停止',completed:'已完成',unknown:'需核对原执行'};
const groupNames:Record<string,string>={task:'任务完成',tool:'工具使用',skill:'技能',context:'上下文',memory:'历史与记忆',
  subagent:'子代理',runtime:'运行控制',research:'深度研究',safety:'安全与权限'};
type Metric=Scores['metrics'][number];
function MetricDetail({metric}:{metric:Metric}){
  const ratio=metric.numerator!==null&&metric.denominator?metric.numerator+' / '+metric.denominator:'无可用比率';
  const label='label' in metric?metric.label:metric.name;
  const value=metric.value===null?'未评分':percent.format(metric.value);
  const direction:Record<string,string>={higher:'越高越好',lower:'越低越好'};
  return <details>
    <summary>{metric.name==='trialsPassed'?'门禁通过率':label} · {metric.state==='na'?'不适用':value}</summary>
    <p>{ratio} {metric.unit==='trials'?'次试验':metric.unit} · {direction[metric.direction??'']??'方向未知'}
      {' · 覆盖 '}{metric.coverage===null?'未知':percent.format(metric.coverage)}</p>
  </details>;
}

export function EvaluationMetrics({result,inspectScore}:{result:Result;inspectScore:(trial:string)=>void}){
  const {evaluation:run,metrics,details}=result;
  const passed=metrics.find(item=>item.name==='trialsPassed');
  const scores=metrics.filter(item=>item!==passed);
  const groups=new Map<string,Metric[]>();
  for(const row of scores){
    const name=('group' in row&&row.group)||'其他';
    if(!groups.has(name))groups.set(name,[]);
    groups.get(name)!.push(row);
  }
  const scored=scores.filter(row=>row.value!==null).length;
  const covered=Array.from(groups.values()).filter(rows=>rows.some(row=>row.value!==null)).length;
  return <section aria-label="评分明细" key={run.executionId}>
    <div className="evaluation-summary">
      <article>试验通过率<strong>{typeof passed?.value!=='number'?'未评分':percent.format(passed.value)}</strong>
        {passed?.denominator?<small>{passed.numerator} / {passed.denominator} 次试验</small>:<small>暂无试验</small>}</article>
      <article>评分覆盖<strong>{scored} / {scores.length}</strong><small>已评分指标</small></article>
      <article>维度覆盖<strong>{covered} / {groups.size}</strong><small>有评分的分类</small></article>
    </div>
    <h3>{run.datasetId} v{run.datasetVersion} · {states[run.state]}</h3>
    <p>执行器 {run.runner} v{run.runnerVersion} · 评分器 {run.scorer} v{run.scorerVersion} · 评分版本 {run.scoringVersion}</p>
    <p className="evaluation-gate">{result.saved?'报告已保存':'等待报告'}<strong data-pass={result.gate==='passed'}>{result.gate==='passed'?'门禁通过':'门禁未通过'}</strong></p>
    <h3>用例复盘</h3>
    {!details.length&&<p>本次记录没有列出异常用例。</p>}
    {details.map(row=><details className="evaluation-issue" key={row.trialId}>
      <summary onClick={()=>inspectScore(row.trialId)}>{row.trialId} · {row.execution==='timeout'?'执行超时':outcomes[row.status]??row.status}</summary>
      <p>{row.reason}</p>
    </details>)}
    <h3>评分维度</h3>
    {passed&&<MetricDetail metric={passed}/>}
    {Array.from(groups,([name,rows],index)=><details className="metric-group" key={name}>
      <summary>{String(index+1).padStart(2,'0')}　{groupNames[name]??name}
        <span>{rows.filter(row=>row.value!==null).length} / {rows.length} 项</span></summary>
      {rows.map(row=><MetricDetail metric={row} key={row.name}/>)}
    </details>)}
  </section>;
}

type Props={scope:string;csrf:string;roles?:string[];selection?:Selection;inspectScore:(trial:string)=>void};
export function TeamEvaluation(props:Props){
  return <Workspace key={JSON.stringify([props.scope,props.selection])} {...props}/>;
}
function Workspace({scope,roles,csrf,selection,inspectScore}:Props){
  const [result,setResult]=useState<Result|null>(null);
  const [runs,setRuns]=useState<Evaluation[]>([]);
  const [next,setNext]=useState<string|null>(null);
  const [notice,setNotice]=useState('');
  const [busy,setBusy]=useState(false);
  const pending=useRef<{key:string;run?:Evaluation}|null>(null);
  const sending=useRef(false),generation=useRef(0);
  const path='/api/v1/evaluations';
  function denied(){
    generation.current++;setLoading(false);
    compare(undefined);setResult(null);setRuns([]);setNext(null);pending.current=null;setNotice('当前无权查看该评测。');
  }
  const [loading,setLoading]=useState(true);
  const [comparison,compare]=useState<Result>();
  async function compareWith(executionId:string) {
    const current=result?.evaluation;
    compare(undefined);
    const version=++generation.current;
    if(!current||!executionId)return;
    try{
      const response=await fetch(path+'/'+encodeURIComponent(executionId),{cache:'no-store',redirect:'error',signal:AbortSignal.timeout(10000)});
      if(version!==generation.current)return;
      if([401,403,404].includes(response.status))return denied();
      if(!response.ok)throw Error();
      const other:Result=await response.json();
      if(version!==generation.current)return;
      if(!other.saved||other.evaluation.executionId!==executionId||
        other.evaluation.datasetId!==current.datasetId||other.evaluation.datasetVersion!==current.datasetVersion)
        throw Error();
      compare(other);setNotice('');
    }catch{if(version===generation.current)setNotice('无法核对同一数据版本，请刷新评分记录。')}
  }
  async function read(id?:string,cursor?:string,latest=false){
    setLoading(true);compare(undefined);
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
      }else {
        setRuns(previous=>cursor?[...previous,...data.items]:data.items);setNext(data.next);
        const recent=data.items.find((item:Evaluation)=>item.state==='completed');
        if(latest&&recent)await read(recent.executionId);
      }
    }catch{if(token===generation.current)setNotice('读取失败，请刷新。');}
    finally{if(token===generation.current)setLoading(false)}
  }
  useEffect(()=>{void read(undefined,undefined,!!roles);return ()=>{generation.current++;};},[]);
  async function submit(run?:Evaluation){
    if(sending.current||!run&&!selection&&!pending.current)return;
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
    <h2>{result?'结果概览':'评分记录'}</h2>
    {loading&&<p role="status">正在读取评测…</p>}
    <p role="status">{notice}</p>
    <button disabled={busy||!selection&&!pending.current} onClick={()=>void submit()}>{pending.current?'核对原请求':'发起隔离评测'}</button>
    <button disabled={busy} onClick={()=>void read(result?.evaluation.executionId)}>刷新</button>
    {result?<><button disabled={busy} onClick={()=>{setNotice('');void read();}}>返回历史</button>
      {result.evaluation.state==='running'&&<button disabled={busy||!!pending.current} onClick={()=>void submit(result.evaluation)}>申请取消</button>}
      {roles&&result.saved&&<ReportActions key={result.evaluation.executionId} {...{scope,roles,csrf}} run={result.evaluation}
        refresh={()=>void read(result.evaluation.executionId)}/>}
      {roles&&result.saved&&<details className="compare-evaluations">
        <summary>对比实验</summary>
        <label>同一数据集和版本的记录<select value={comparison?.evaluation.executionId??''} onChange={event=>void compareWith(event.target.value)}>
          <option value="">选择对照实验</option>
          {runs.filter(item=>item.executionId!==result.evaluation.executionId&&item.state==='completed'&&
            item.datasetId===result.evaluation.datasetId&&item.datasetVersion===result.evaluation.datasetVersion)
            .map(item=><option key={item.executionId}>{item.executionId}</option>)}
        </select></label>
        {comparison&&<div className="task-panel">{[result,comparison].map(({evaluation:run,metrics})=>{
          const score=metrics.find(metric=>metric.name==='trialsPassed');
          return <p key={run.executionId}>{run.executionId} · {run.runner} v{run.runnerVersion} · {run.scorer} v{run.scorerVersion}
            <strong>　{typeof score?.value==='number'?percent.format(score.value):'未评分'}</strong></p>;
        })}</div>}
      </details>}
      <EvaluationMetrics result={result} inspectScore={inspectScore}/></>:
      <>{!loading&&!runs.length&&!notice&&<p>暂无评测记录。</p>}<ul>{runs.map(run=><li key={run.executionId}><button disabled={busy} onClick={()=>void read(run.executionId)}>{run.executionId} · {states[run.state]}</button></li>)}</ul>{next&&<button disabled={busy} onClick={()=>void read(undefined,next)}>更多记录</button>}</>}
  </section>;
}
