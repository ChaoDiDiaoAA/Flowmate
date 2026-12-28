import { useEffect, useRef, useState } from 'react';
import { useWorkspaceRead } from '../../../layout/use-workspace-read';
import { z } from 'zod';
import type { EntryKey } from '../../../navigation/entries';
import { EntryIcon } from '../../../navigation/entry-icon';
import { LedgerSummary, type LedgerPage } from '../../../ledger/ledger-summary';
import { MaterialIntake, material, type Material } from '../../../materials/material-intake';
import { EvidenceReader } from '../../../evidence/reader';
import { ReviewHistory } from '../../../../../../packages/ui/src/evidence/evidence-viewer';
import { DeliveryList } from '../../../results/delivery-list';
import { DispositionPanel } from '../../../disposition/disposition-panel';
import { WorkAccessEditor } from '../../../inbox/assigned-works';
import { WorkComposer, WorkProgress } from '../../../works/work-composer';
import { FinanceHome } from './finance-home';
import './finance-desk.css';

type Props = {
  scope:string; csrf:string; view:EntryKey; navigate(key:EntryKey):void;
  batchId?:number; setBatchId(id:number|undefined):void;
  canReview:boolean; creatingBatch:boolean; setCreatingBatch(value:boolean):void;
  selectedJob:number|null; selectJob(job:number|null):void;
};
const id=z.number().int().positive().safe();
const work=z.object({workId:id,revision:z.number().int().nonnegative(),closed:z.boolean(),attemptId:id.nullable()});
const works=z.object({items:z.array(work),next:z.string().min(1).nullable()});
const detail=z.object({work,items:z.array(z.object({itemId:id,document:z.object({id,version:z.string().min(1)}),
  state:z.enum(['pending','waiting','running','review','disposed'])}))});
const versions=z.object({items:z.array(z.object({
  jobId:id,candidateId:id,sequence:id,state:z.enum(['pending','accepted','rejected']),
  total:z.string().regex(/^-?\d+(?:\.\d+)?$/),currency:z.string().regex(/^[A-Z]{3}$/)
})),next:z.string().min(1).nullable()});

function InvoiceDetail({row,scope,csrf,canReview,refresh,close}:Pick<Props,'scope'|'csrf'|'canReview'>&{
  row:LedgerPage['items'][number];refresh(message:string):void;close():void;
}){
  const dialog=useRef<HTMLDialogElement>(null);
  useEffect(()=>dialog.current?.showModal(),[]);
  const [cursor,setCursor]=useState('');
  const {data,notice}=useWorkspaceRead('/api/v1/jobs/'+row.jobId+'/history?limit=100'+
    (cursor?'&cursor='+encodeURIComponent(cursor):''),versions);
  const matched=data?.items.every(v=>v.jobId===row.jobId);
  return <dialog className="finance-dialog" aria-label="票项版本" ref={dialog} onClose={close}>
    <header><strong>发票台账</strong><button aria-label="关闭窗口" onClick={()=>dialog.current?.close()}>×</button></header>
    <h2>{row.name||'任务 '+row.jobId}</h2><small>已选任务 {row.jobId}</small>
    <p>票面 ¥{row.invoice}　税额 ¥{row.tax}　可交付 ¥{row.deliverable}</p>
    {notice}
    {data && (matched ? <>
      <ReviewHistory items={data.items}/>
      {canReview&&row.item&&row.accepted&&!row.item.decisionRef&&<p>未找到本人可用的原接受凭据，请核对办理人和版本。</p>}
      {canReview&&row.item&&(!row.accepted||row.item.decisionRef)&&<DispositionPanel scope={scope} csrf={csrf} {...row.item} canReadClosure refresh={refresh}
        lookup={async(key,signal)=>{
          const item=row.item!;
          const receipt=await fetch('/api/v1/works/'+item.workId+'/items/'+item.itemId+'/disposition?requestId='+encodeURIComponent(key),
            {cache:'no-store',redirect:'error',signal});
          if(!receipt.ok)return null;
          return receipt.json();
        }}/>}
      {!data.items.length && <p>暂无已保存的版本。</p>}
      {data.next && <button onClick={()=>setCursor(data.next!)}>下一页版本</button>}
      {cursor && <button onClick={()=>setCursor('')}>返回最新版本</button>}
    </>:<p role="alert">票项版本不匹配，请返回台账刷新。</p>)}
  </dialog>;
}

function WorkItems({workId,scope,csrf,back,openLedger}:{workId:number;scope:string;csrf:string;back():void;openLedger():void}){
  const {data,notice,retry}=useWorkspaceRead('/api/v1/works/'+workId,detail);
  const [source,setSource]=useState<Material['document']>();
  if(source && data?.work.workId===workId)return <EvidenceReader scope={scope}
    target={{document:source,page:1}} onClose={()=>setSource(undefined)}/>;
  return <>
    <div className="task-actions"><button onClick={back}>‹ 返回批量事项</button><button onClick={retry}>刷新进度</button></div>
    {notice}
    {data && (data.work.workId!==workId ? <p role="alert">事项编号不匹配。</p> : <>
      <div className="task-actions"><button onClick={openLedger}>查看批次台账 ↗</button></div>
      <WorkProgress workId={workId} items={data.items}/>
      <details><summary>事项权限与转派</summary>
        <AssignmentDesk scope={scope} csrf={csrf} workId={workId}/>
      </details>
      <h3>票据原件</h3>
      {data.items.map(item=><button key={item.itemId} className="task-row" onClick={()=>setSource(item.document)}>
        <EntryIcon name="original"/><span>第 {item.itemId} 项<small>原件 {item.document.id} · {item.document.version}</small></span>
        <span>查看原件 ›</span>
      </button>)}
    </>)}
  </>;
}

const accessInfo=z.object({workId:id,revision:z.number().int().nonnegative().safe(),
  targets:z.array(z.object({itemId:id,todoId:id}))});

function AssignmentDesk({scope,csrf,workId}:Pick<Props,'scope'|'csrf'>&{workId:number}){
  const path='/api/v1/works/'+workId+'/access';
  const {data,notice,retry}=useWorkspaceRead(path,accessInfo);
  const [target,select]=useState('');
  const [outcome,setOutcome]=useState('');
  const [pending,setPending]=useState(false);
  if(!data)return notice;
  if(data.workId!==workId)return <p role="alert">事项编号不匹配，请重新选择。</p>;
  const selected=data.targets.find(t=>t.itemId+'/'+t.todoId===target);
  return <section className="task-panel">
    <h3>事项 W{data.workId} · 版本 {data.revision}</h3>
    {outcome&&<p role="status">{outcome}</p>}
    <label>办理操作　<select aria-label="办理操作" value={target} disabled={pending}
      onChange={e=>{select(e.target.value);setOutcome('')}}>
      <option value="">设置终端权限</option>
      {data.targets.map(row=><option key={row.itemId+'/'+row.todoId} value={row.itemId+'/'+row.todoId}>
        第 {row.itemId} 项 · 转派待办 {row.todoId}
      </option>)}
    </select></label>
    {!data.targets.length&&<p>当前没有可转派的待办。</p>}
    <WorkAccessEditor {...{scope,csrf,workId}} revision={data.revision} target={selected}
      onPending={setPending} refresh={message=>{setOutcome(message);select('');retry()}}
      lookup={async(key,signal)=>{
        const response=await fetch(path+'/operations/'+encodeURIComponent(key),{signal,cache:'no-store',redirect:'error'});
        if(!response.ok)return null;
        return z.object({revision:id,workId:z.literal(workId),requestId:z.literal(key)}).parse(await response.json());
      }}/>
  </section>;
}

const agentProfile=z.object({
  personalAgentId:id,location:z.string().min(1),revision:z.number().int().nonnegative().safe(),model:z.string().min(1),
  thinking:z.string(),skills:z.array(z.string()),budget:id,childLimit:z.number().int().nonnegative().safe(),
  device:z.enum(['desktop','browser']).optional(),
});
const invoicePage=z.object({items:z.array(material),next:z.string().nullable()});

function GroupRegistration({scope,csrf,agent}:Pick<Props,'scope'|'csrf'>&{agent:number}){
  const profile=useWorkspaceRead('/api/v1/works/profile?personalAgentId='+agent,agentProfile);
  const docs=useWorkspaceRead('/api/v1/documents?limit=100',invoicePage);
  if(profile.data && profile.data.personalAgentId!==agent)return <p role="alert">助手配置不匹配，请重新核对。</p>;
  const documents=docs.data?.items.filter(item=>item.state==='ready').map(row=>({...row.document,name:row.name}))??[];
  return <>
    {profile.notice}{docs.notice}
    {docs.data?.next && <p>本次列出最近 100 份资料中的已解析票据。</p>}
    {docs.data&&!documents.length&&<p>暂无可选原件。请先在资料库上传并完成解析。</p>}
    {profile.data&&docs.data&&<WorkComposer scope={scope} csrf={csrf} profile={profile.data}
      documents={documents} refreshProfile={profile.retry}/>}
  </>;
}

function NewBatch({scope,csrf,back}:Pick<Props,'scope'|'csrf'>&{back():void}){
  const [agent,setAgent]=useState<number>();
  return <section className="fm-task batch-create">
    <header><h2>新建票据事项</h2><button onClick={back}>返回事项列表</button></header>
    <form className="task-search" onSubmit={event=>{
      event.preventDefault();
      const candidate=Number(new FormData(event.currentTarget).get('agent'));
      if(id.safeParse(candidate).success)setAgent(candidate);
    }}>
      <label>自托管助手编号　<input name="agent" type="number" min="1" max={Number.MAX_SAFE_INTEGER} required
        readOnly={agent!==undefined} placeholder="填写已授权的编号"/></label>
      {agent?<button type="button" onClick={()=>setAgent(undefined)}>更换助手</button>:<button>读取助手配置</button>}
    </form>
    {agent&&<GroupRegistration key={agent} {...{scope,csrf,agent}}/>}
  </section>;
}

function Batches({scope,csrf,navigate,setCreatingBatch,setBatchId,selectJob}:Pick<Props,'scope'|'csrf'|'navigate'|'setCreatingBatch'|'setBatchId'|'selectJob'>){
  const [cursors,setCursors]=useState<string[]>([]);
  const cursor=cursors.at(-1);
  const {data,notice,retry}=useWorkspaceRead('/api/v1/works?limit=20'+(cursor?'&cursor='+encodeURIComponent(cursor):''),works);
  const [current,select]=useState<number>();
  const [filter,setFilter]=useState('全部');
  const [search,setSearch]=useState('');
  const list=data?.items??[];
  if(current && list.some(item=>item.workId===current))return <WorkItems scope={scope} csrf={csrf} workId={current} back={()=>select(undefined)}
    openLedger={()=>{setBatchId(current);selectJob(null);navigate('invoices')}}/>;
  const visible=list.filter(item=>(filter==='全部'||filter===(item.closed?'已结束':'办理中'))&&
    ('W'+item.workId).includes(search.trim().toUpperCase()));
  return <>
    <header><h2>报销持续事项</h2><button onClick={retry}>刷新回执</button></header>
    <div className="task-actions">
      <button onClick={()=>navigate('invoices')}>发票复核 ↗</button>
      <button onClick={()=>navigate('oa')}>OA 审批 ↗</button>
      <button onClick={()=>navigate('team')}>事项权限 ↗</button>
    </div>
    <section className="task-summary">
      <small>自托管模式　/　批量事项</small>
      <h3>财务组 · 复核队列</h3>
      <p>按原事项核对处理进度，选择记录查看每张票据的版本。</p>
      <dl>{['本页事项','办理中','已结束'].map((name,j)=><div key={name}>
        <dt>{name}</dt><dd>{data?(j?list.filter(w=>w.closed===(j===2)).length:list.length):'—'}</dd>
      </div>)}</dl>
    </section>
    <div className="batch-tools">
      <button onClick={()=>navigate('library')}><EntryIcon name="library"/>资料库</button>
      <button onClick={()=>navigate('models')}><EntryIcon name="models"/>助手配置</button>
      <button onClick={()=>navigate('runs')}><EntryIcon name="runs"/>运行记录</button>
    </div>
    <header className="batch-title"><h3>持续事项</h3><button onClick={()=>setCreatingBatch(true)}>＋ 新建事项</button></header>
    <div className="task-search">
      <input type="search" placeholder="搜索事项号" aria-label="搜索事项号" value={search} onChange={e=>setSearch(e.target.value)}/>
      <div className="task-tabs">{['全部','办理中','已结束'].map(k=><button key={k} aria-pressed={filter===k} onClick={()=>setFilter(k)}>{k}</button>)}</div>
    </div>
    {notice}
    {data&&!visible.length&&<p>当前范围没有匹配的事项。</p>}
    {visible.map(row=><button className="task-row" key={row.workId} onClick={()=>select(row.workId)}>
      <EntryIcon name="work"/><span><strong>事项 W{row.workId}</strong>
        <small>版本 {row.revision} · {row.attemptId?'尝试 '+row.attemptId:'尚未开始'}</small></span>
      <span>{row.closed?'已结束':'办理中'}　›</span>
    </button>)}
    <div className="task-actions">
      {cursor && <button onClick={()=>setCursors(cursors.slice(0,-1))}>上一页</button>}
      {data?.next && <button onClick={()=>setCursors([...cursors,data.next!])}>下一页</button>}
    </div>
  </>;
}

export default function FinanceDesk({scope,csrf,view,navigate,selectedJob,selectJob,creatingBatch,setCreatingBatch,batchId,setBatchId,canReview}:Props) {
  const [source,setSource]=useState<Material>();
  const [decisionNotice,setDecisionNotice]=useState('');
  const report=useRef<HTMLDialogElement>(null);
  const [showResults,setShowResults]=useState(false);
  const [ledgerVersion,reloadLedger]=useState(0);
  const [work,setWork]=useState(view==='invoices'&&batchId?String(batchId):'');
  const [workId,setWorkId]=useState<number>();
  if(view==='home'){
    const openJob=(job:number)=>{selectJob(job);navigate('invoices')};
    return <LedgerSummary scope={scope} workId={batchId} currency="CNY" openJob={openJob}
      overview={(page,notice,retry)=><FinanceHome {...{page,notice,retry,navigate,openJob,batchId}}
        clearBatch={()=>{selectJob(null);setBatchId(undefined)}}
        createBatch={()=>{navigate('work');setCreatingBatch(true)}}/>}/>;
  }
  if(view==='work'&&creatingBatch)return <NewBatch scope={scope} csrf={csrf} back={()=>setCreatingBatch(false)}/>;
  if(view==='work')return <section className="fm-task"><Batches scope={scope} csrf={csrf} navigate={navigate} setCreatingBatch={setCreatingBatch} setBatchId={setBatchId} selectJob={selectJob}/></section>;
  if(view==='team')return <section className="fm-task">
    <h2>事项权限</h2>
    <div className="task-summary"><small>团队管理</small><h3>按事项授权</h3>
      <p>办理人只能查看已分配的票项。电脑与手机访问权限分别核对。财务角色不自动取得复核决定权。</p>
      <div className="task-actions"><button onClick={()=>navigate('work')}>查看批量事项 ↗</button></div>
    </div>
    <form className="task-search" onSubmit={event=>{
      event.preventDefault();
      if(id.safeParse(Number(work)).success)setWorkId(Number(work));
    }}>
      <label>事项编号　<input required type="number" value={work} min={1} max={Number.MAX_SAFE_INTEGER}
        onChange={e=>setWork(e.target.value)} readOnly={!!workId} placeholder="输入已授权的事项编号"/></label>
      {workId?<button type="button" onClick={()=>{setWorkId(undefined);setWork('')}}>更换事项</button>:
        <button type="submit">查看权限与待办</button>}
    </form>
    {workId&&<AssignmentDesk scope={scope} csrf={csrf} workId={workId}/>}
  </section>;
  if(view==='library')return <section className="fm-task">
    {source?<EvidenceReader scope={scope} target={{document:source.document,page:1}} onClose={()=>setSource(undefined)}/>:
      <><h2>原件与解析资料</h2><p>当前工作区 · 按原件版本查看解析结果</p>
        <div className="task-actions"><button onClick={()=>navigate('invoices')}>发票复核 ↗</button>
        <button onClick={()=>navigate('work')}>批量事项 ↗</button></div>
        <MaterialIntake csrf={csrf} surface="b" onPreview={setSource}/></>}
  </section>;
  if(view!=='invoices')return null;
  return <section className="fm-task finance-ledger">
    <small>{batchId?'批次 '+String(batchId).padStart(2,'0'):'全部批次'}　/　CNY</small>
    <h2>企业发票台账</h2>
    <div className="task-actions">
      <button onClick={()=>{setShowResults(true);report.current?.showModal()}}>复核与导出 ↗</button>
      <button onClick={()=>navigate('library')}>发票管理 ↗</button>
      <button onClick={()=>navigate('work')}>批量事项 ↗</button>
    </div>
    <dialog ref={report} onClose={()=>setShowResults(false)} className="finance-dialog" aria-label="复核与导出">
      <header><strong>已交付</strong><button aria-label="关闭窗口" onClick={()=>report.current?.close()}>×</button></header>
      {showResults&&<DeliveryList scope={scope}/>}
    </dialog>
    <MaterialIntake csrf={csrf} surface="b" uploadOnly/>
    <form className="task-search" onSubmit={e=>{
      e.preventDefault();setDecisionNotice('');selectJob(null);setBatchId(work?Number(work):undefined);
    }}>
      <label>批次　<input aria-label="事项编号" type="number" min="1" max={Number.MAX_SAFE_INTEGER}
        placeholder="全部事项" value={work} onChange={e=>setWork(e.target.value)}/></label>
      <button>应用批次</button>
    </form>
    {decisionNotice&&<p role="status">{decisionNotice}</p>}
    <LedgerSummary key={ledgerVersion} scope={scope} currency="CNY" workId={batchId} openJob={id=>{setDecisionNotice('');selectJob(id)}} selectedJob={selectedJob}
      details={row=><InvoiceDetail key={row.jobId} row={row} {...{scope,csrf,canReview}}
        refresh={message=>{setDecisionNotice(message);selectJob(null);reloadLedger(value=>value+1)}} close={()=>selectJob(null)}/>}/>
  </section>;
}
