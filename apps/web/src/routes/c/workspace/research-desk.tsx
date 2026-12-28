import {useEffect,useState} from 'react';
import type {Citation} from '../../../../../../packages/contracts/src/answer-blocks';
import {ClaimReader,DetailSchema,ReportSchema} from '../../../../../../packages/ui/src/research-report/claim-reader';
import {EvidenceReader} from '../../../evidence/reader';
import {EntryIcon} from '../../../navigation/entry-icon';
import {z} from 'zod';
import {ResearchPlan} from '../../../research-plan/plan-editor';
import {ResearchReports} from '../../../research-reports/reports';
import {useWorkspaceRead} from '../../../layout/use-workspace-read';
import {material} from '../../../materials/material-intake';
import type {Surface} from '../../../navigation/entries';
import './research-desk.css';

type Props={scope:string;surface:Surface;roles:string[];csrf:string};
const id=z.number().int().positive().safe();
const files=z.object({items:z.array(material),next:z.string().nullable()});
const reports=z.object({items:z.array(ReportSchema),next:z.string().nullable()});
const statuses:Record<string,string>={pending:'待审核',partial:'来源不完整',approved:'已通过',rejected:'已退回'};

const documentPage=z.object({page:id,version:z.string(),text:z.string()});
type Report=z.infer<typeof ReportSchema>;
type Reading={row:Report;citation?:Citation;original?:boolean};

function CitationPreview({citation,open}:{citation:Citation;open():void}){
  const {document,page,start,end}=citation;
  const {data,notice}=useWorkspaceRead('/api/v1/documents/'+document.id+'/pages/'+page+
    '?version='+encodeURIComponent(document.version),documentPage,true);
  if(!data)return notice;
  if(data.page!==page||data.version!==document.version||end>data.text.length)
    return <p role="alert">原件版本或引文位置已变化，请返回报告重新核对。</p>;
  return <section className="task-panel" aria-label="引文原文">
    <h3>引文 {citation.sourceId} · 原件 {document.id}</h3>
    <small>{document.version} · 第 {page} 页 · 区间 {start}–{end}</small>
    <blockquote className="rs-quote">{data.text.slice(start,end)}</blockquote>
    <button onClick={open}>查看原件 ↗</button>
  </section>;
}

function PersonalReport({scope,researchId,reading,show}:{
  scope:string;researchId:number;reading:Reading;show(next:Reading|undefined):void;
}){
  const {row,citation,original}=reading;
  const {data,notice,retry}=useWorkspaceRead('/api/v1/research/'+researchId+'/reports/'+row.reportId,DetailSchema,true);
  if(!data)return notice;
  if(data.report.reportId!==row.reportId||data.report.planId!==row.planId||data.report.revision!==row.revision)
    return <p role="alert">报告版本已变化，请返回列表刷新研究。</p>;
  if(!citation)return <section className="task-panel" aria-label="研究报告">
    <button onClick={retry}>刷新报告</button>
    <ClaimReader detail={data} busy={false} openCitation={ref=>show({row,citation:ref})}/>
  </section>;
  // Re-read the report before revealing the excerpt or the original page.
  const visible=data.claims.some(claim=>claim.citations.some(ref=>ref.sourceId===citation.sourceId &&
    ref.document.id===citation.document.id && ref.document.version===citation.document.version &&
    ref.page===citation.page && ref.start===citation.start && ref.end===citation.end));
  if(!visible)return <p role="alert">引文已不可见，请返回报告重新核对。</p>;
  if(original)return <EvidenceReader personal scope={scope} target={{document:citation.document,page:citation.page}}
    onClose={()=>show(undefined)}/>;
  return <CitationPreview citation={citation} open={()=>show({row,citation,original:true})}/>;
}

const directory=z.object({
  items:z.array(z.object({researchId:id,planId:id,revision:id,question:z.string().optional(),
    confirmed:z.boolean().optional(),sourceCount:id.optional()})),
  next:z.string().regex(/^[1-9]\d*$/).nullable(),
});

function ResearchDirectory({personal,open}:{personal:boolean;open(researchId:number):void}){
  const [cursors,move]=useState<string[]>([]);
  const [query,search]=useState('');
  const cursor=cursors.at(-1);
  const {data,notice,retry}=useWorkspaceRead('/api/v1/research'+(cursor?'?cursor='+cursor:''),directory,personal);
  const rows=data?.items.filter(row=>[row.researchId,row.planId,personal?'':row.question].join(' ')
    .toLowerCase().includes(query.trim().toLowerCase()));
  return <section className="research-directory" aria-label="可查看的研究">
    <header><h3>研究列表</h3><button type="button" onClick={retry}>刷新研究</button></header>
    {notice}
    {data&&<input type="search" aria-label="筛选本页研究" placeholder={personal?'按研究或计划编号筛选':'按研究标题或编号筛选'}
      value={query} onChange={event=>search(event.target.value)}/>}
    {rows?.map(row=><button type="button" className="task-row" key={row.researchId} onClick={()=>open(row.researchId)}>
      <EntryIcon name="research"/>
      <span><strong>{!personal&&row.question||'研究 #'+row.researchId}</strong>
        <small>计划 {row.planId} · 第 {row.revision} 版
          {!personal&&row.sourceCount?' · '+row.sourceCount+' 份资料':''}
          {!personal&&row.confirmed!==undefined&&(row.confirmed?' · 已确认':' · 待确认')}</small></span>
      <span>查看 ›</span>
    </button>)}
    {rows&&!rows.length&&<p>{query?'本页没有匹配的研究。':'本页暂无获准查看的研究。'}</p>}
    {cursors.length>0&&<button type="button" onClick={()=>move(cursors.slice(0,-1))}>上一页</button>}
    {data?.next&&<button type="button" onClick={()=>move([...cursors,data.next!])}>下一页</button>}
  </section>;
}

function PersonalResearch(props:Props){
  const {scope,csrf}=props;
  const saved=globalThis.history?.state?.personalResearch;
  const savedId=id.safeParse(saved?.researchId);
  const initial=saved?.scope===scope&&savedId.success?savedId.data:undefined;
  const [selected,select]=useState<number|undefined>(initial);
  const [query,setQuery]=useState(initial?String(initial):'');
  const [mode,setMode]=useState<'plan'|'reports'>(initial&&saved.mode==='plan'?'plan':'reports');
  const [version,refresh]=useState(0);
  const [invalid,setInvalid]=useState(false);
  const [revoked,setRevoked]=useState(false);
  useEffect(()=>{
    function revoke(){
      setRevoked(true);select(undefined);setQuery('');
      if(history.state?.personalResearch?.scope===scope)
        history.replaceState({...history.state,personalResearch:null},'');
    }
    window.addEventListener('flowmate:session-change',revoke);
    return ()=>window.removeEventListener('flowmate:session-change',revoke);
  },[scope]);
  if(revoked||!props.roles.includes('applicant'))return <p role="alert">当前工作区的研究访问权限已失效。</p>;

  function remember(researchId:number|undefined,view:'plan'|'reports'){
    history.replaceState({...history.state,personalResearch:researchId?{scope,researchId,mode:view}:null},'');
  }
  function choose(researchId?:number){
    setInvalid(false);select(researchId);setQuery(researchId?String(researchId):'');
    if(!researchId)setMode('reports');
    refresh(value=>value+1);
    remember(researchId,mode);
  }
  return <section className="fm-task personal-research" aria-label="我的研究">
    <h2>我的研究</h2>
    <p>按编号查看研究计划和报告，核对引文与原件。历史记录仅供查阅。</p>
    <form onSubmit={event=>{
      event.preventDefault();
      const value=query.trim().replace(/^#/,'');
      if(!/^[1-9]\d*$/.test(value)||!id.safeParse(Number(value)).success){setInvalid(true);return;}
      choose(Number(value));
    }}>
      <div className="task-actions">
        <button type="submit"><EntryIcon name="research"/>查找研究</button>
        {selected&&<button type="button" onClick={()=>refresh(value=>value+1)}><span aria-hidden="true">⟳</span>刷新研究</button>}
      </div>
      <div className="research-lookup">
        <input type="search" name="research" inputMode="numeric" aria-label="研究编号" aria-invalid={invalid}
          placeholder="输入研究编号，按 Enter 查找" value={query} onChange={event=>{setQuery(event.target.value);setInvalid(false)}}/>
        {selected?<button type="button" onClick={()=>choose()}>清除查询</button>:
          <select aria-label="查询内容" value={mode} onChange={event=>setMode(event.target.value==='plan'?'plan':'reports')}>
            <option value="reports">报告与来源</option><option value="plan">研究计划</option>
          </select>}
      </div>
      {invalid&&<p role="alert">请输入有效的正整数研究编号。</p>}
    </form>
    {selected?<div key={version}>
      <div className="task-tabs" role="group" aria-label="研究内容">
        <strong>研究 #{selected}</strong>
        <button aria-pressed={mode==='plan'} onClick={()=>{setMode('plan');remember(selected,'plan')}}>研究计划</button>
        <button aria-pressed={mode==='reports'} onClick={()=>{setMode('reports');remember(selected,'reports')}}>报告与来源</button>
      </div>
      {mode==='plan'?<div className="task-panel">
        <ResearchPlan personal scope={scope} csrf={csrf} researchId={selected} canConfirm={false} documents={[]}/>
      </div>:<ReportList {...props} researchId={selected}/>}
    </div>:<ResearchDirectory personal open={choose}/>}

  </section>;
}

function ReportList({researchId,scope,csrf,roles,surface}:Props&{researchId:number}){
  const [reading,show]=useState<Reading>();
  const [status,filter]=useState('');
  const [cursors,move]=useState<string[]>([]);
  const cursor=cursors.at(-1);
  const {data,notice}=useWorkspaceRead('/api/v1/research/'+researchId+'/reports?limit=20'+
    (cursor?'&cursor='+encodeURIComponent(cursor):''),reports,surface!=='b');
  const canReview=surface==='b'&&roles.includes('researcher');
  const personal=surface==='c';
  if(reading&&data?.items.some(i=>i.reportId===reading.row.reportId)){
    const {row,citation,original}=reading;
    return <>
      <div className="task-actions">
        <button onClick={()=>show(undefined)}>‹ 返回报告列表</button>
        {citation&&<button onClick={()=>show({row})}>返回报告</button>}
        {original&&<button onClick={()=>show({row,citation})}>返回引文</button>}
      </div>
      {personal?<PersonalReport key={original?'original':citation?'citation':'report'}
        scope={scope} researchId={researchId} reading={reading} show={show}/>:
        <ResearchReports personal={surface!=='b'} scope={scope} csrf={csrf} researchId={researchId} reportId={row.reportId} canReview={canReview} full={canReview}/>}
    </>;
  }
  const visible=data?.items.filter(row=>!status||row.state===status);
  return <>{notice}
    {personal&&data&&<div className="research-filter">
      <strong>本页通过审核 {data.items.filter(row=>row.state==='approved').length} / {data.items.length} 份</strong>
      <select aria-label="本页报告状态" value={status} onChange={event=>filter(event.target.value)}>
        <option value="">全部报告</option>
        {Object.entries(statuses).map(([value,label])=><option key={value} value={value}>{label}</option>)}
      </select>
    </div>}
    {visible?.map(row=><button className="task-row" key={row.reportId} onClick={()=>show({row})}>
      {personal&&<EntryIcon name="research"/>}
      <span><strong>报告 R{row.reportId} · 第 {row.revision} 版</strong><small>研究 #{researchId} · 计划 {row.planId}
        {personal&&' · '+statuses[row.state]}</small></span>
      <span>{personal?'阅读报告':statuses[row.state]??'待核对'}　›</span>
    </button>)}
    {data&&!data.items.length&&<p>尚无可读的报告，请先核对研究计划和来源。</p>}
    {data&&data.items.length>0&&!visible?.length&&<p>本页没有符合条件的报告。<button onClick={()=>filter('')}>清除筛选</button></p>}
    {cursor&&<button onClick={()=>move(cursors.slice(0,-1))}>上一页</button>}
    {data?.next&&<button onClick={()=>move([...cursors,data.next!])}>下一页</button>}
  </>;
}

function Plan({scope,csrf,researchId,canConfirm}:{scope:string;csrf:string;researchId?:number;canConfirm:boolean}){
  const [selected,setSelected]=useState<number[]>([]);
  const {data,notice,retry}=useWorkspaceRead('/api/v1/documents?limit=100',files);
  const available=data?.items.filter(row=>row.state==='ready')??[];
  return <>
    {notice}
    <fieldset className="task-panel">
      <legend>本次研究资料</legend>
      {available.map(row=><label key={row.document.version}>
        <input type="checkbox" checked={selected.includes(row.document.id)}
          onChange={e=>setSelected(e.target.checked?[...selected,row.document.id]:selected.filter(i=>i!==row.document.id))}/>
        {row.name} · {row.document.version}
      </label>)}
      {data&&!available.length&&<p>还没有已解析的授权资料。</p>}
      <button onClick={()=>{setSelected([]);retry()}}>刷新资料</button>
    </fieldset>
    {data&&<ResearchPlan scope={scope} csrf={csrf} researchId={researchId} canConfirm={canConfirm}
      documents={available.filter(row=>selected.includes(row.document.id)).map(row=>row.document)}/>}
  </>;
}

export default function ResearchDesk(props:Props){
  if(props.surface==='c')return <PersonalResearch key={props.scope} {...props}/>;
  return <ResearchWorkspace {...props}/>;
}

function ResearchWorkspace(props:Props){
  const {scope,csrf,surface,roles}=props;
  const [selected,select]=useState<number>();
  const [mode,setMode]=useState<'new'|'plan'|'reports'>('reports');
  const [version,refresh]=useState(0);
  const canConfirm=roles.includes('researcher')&&surface==='b';
  return <section className="fm-task">
    <h2>{{b:'团队研究',c:'我的研究',mobile:'随身研究'}[surface]}</h2>
    <p>{canConfirm?'从授权资料发起研究，跟踪计划和报告。':'输入已有研究编号，核对有权查看的计划、报告和来源。'}</p>
    <div className="task-actions">
      {canConfirm&&<button onClick={()=>{select(undefined);setMode('new')}}>＋ 新建研究</button>}
      {(selected||mode==='new')&&<button onClick={()=>{select(undefined);setMode('reports')}}>返回研究列表</button>}
      {selected&&<button onClick={()=>refresh(n=>n+1)}>刷新研究</button>}
    </div>
    <form className="task-actions" onSubmit={e=>{
      e.preventDefault();
      const n=Number(new FormData(e.currentTarget).get('research'));
      if(!id.safeParse(n).success)return;
      select(n);setMode('reports');refresh(v=>v+1);
    }}>
      <input type="number" name="research" min="1" max={Number.MAX_SAFE_INTEGER} aria-label="研究编号" placeholder="研究编号" required/>
      <button>查找研究</button>
    </form>
    {selected&&<div className="task-tabs">
      <button aria-pressed={mode==='plan'} onClick={()=>setMode('plan')}>研究计划</button>
      <button aria-pressed={mode==='reports'} onClick={()=>setMode('reports')}>报告与来源</button>
    </div>}
    <div key={version}>
      {mode==='reports'&&!selected&&<ResearchDirectory personal={surface!=='b'} open={value=>{select(value);setMode('reports')}}/>}
      {mode==='reports'&&selected&&<ReportList {...props} key={selected} researchId={selected}/>}
      {mode==='plan'&&!canConfirm&&<ResearchPlan personal={surface!=='b'} scope={scope} csrf={csrf} researchId={selected} canConfirm={false} documents={[]}/>}
      {mode!=='reports'&&canConfirm&&<Plan {...{scope,csrf,canConfirm}} researchId={selected}/>}
    </div>
  </section>;
}
