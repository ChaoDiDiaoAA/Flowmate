import { lazy, Suspense, useState } from 'react';
import { assignedAmount, type AssignedItem, type AssignedTodo, type AssignedWork } from '../../../inbox/assigned-works';
import type { EntryKey } from '../../../navigation/entries';
import { EntryIcon } from '../../../navigation/entry-icon';

import type {SessionTarget} from '../../mobile/intake/session-binding';

const MobileLibrary=lazy(()=>import('../../mobile/intake/mobile-library'));

type Props = SessionTarget & {
  csrf?:string;
  scope:string; active:boolean;
  view: EntryKey; surface:'c'|'mobile'; navigate(view:EntryKey):void;
  todos: AssignedTodo[] | null; works: AssignedWork[]; items: AssignedItem[];
  message:string; open(id:number, showOriginal:boolean, button:HTMLButtonElement):void; reload():void; inspectWork(id:number):void;
};
const states = { open:'待补材料', submitted:'待复核', closed:'已结束' };
const steps = { pending:'待办理', waiting:'待补充', running:'办理中', review:'待复核', disposed:'已处置' };
const headings:Partial<Record<EntryKey,string>> = {
  matters:'报销持续事项',review:'工作区原件',original:'原件 · 选择票据',invoices:'发票台账',
  process:'处理 · 选择票据',library:'原件与解析资料',supplement:'补充材料',
};

export function AssignedQueue({ scope, csrf, session,onSession,active, view, surface, navigate, todos, works, items, message, open, reload, inspectWork }: Props) {
  const [filter,setFilter]=useState('');
  const [search,setSearch]=useState('');
  const [workId,setWorkId]=useState<number>();
  const [libraryAction,setLibraryAction]=useState<'资料处理'|'绑定资料'>();
  const [bindingTodo,setBindingTodo]=useState<number>();
  const selected=works.find(row=>row.workId===workId);
  const rows=todos??[];
  const visible=rows.filter(row=>(!filter||filter===row.state) &&
    ('待办 '+row.todoId+' 事项 W'+row.workId+' 第 '+row.itemId+' 项 '+(row.invoice?.invoiceNumber??'')+' '+(row.invoice?.sellerName??'')).toLowerCase().includes(search.trim().toLowerCase()));
  const mobile=surface==='mobile';
  const library=mobile&&view==='library';
  const matters=view==='matters';
  const original=view==='original'||view==='review';
  const result=view==='result';
  const concise=original||view==='process'||result;
  const copy=original?'选择一张票据查看原件与定位信息。':view==='library'?'选择本人待办后拍照或上传材料。':
    view==='process'?'选择一张票据查看处理信息。':'补充说明单独保存，原件保持只读。';

  if(library && libraryAction) return <section className="fm-task" aria-label={libraryAction}>
    <button className="return-to-inbox" onClick={()=>{setLibraryAction(undefined);setBindingTodo(undefined)}}>返回资料库</button>
    <h2>{libraryAction}</h2>
    <p>{libraryAction==='资料处理'?'核对资料与处理权限。':'选择原件并确认关联。没有当前会话时，可带着原件创建对话。'}</p>
    {libraryAction==='绑定资料'&&active&&<Suspense fallback={<p role="status">正在读取资料…</p>}>
      <MobileLibrary binding {...{scope,csrf,session,onSession}}/>
    </Suspense>}
    {libraryAction==='绑定资料'&&<h3>待办补件</h3>}
    {message&&<p role="status">{message}<button onClick={reload}>重新加载</button></p>}
    {todos&&!rows.length&&<p>暂无待办</p>}
    {todos&&bindingTodo!==undefined&&!rows.some(row=>row.todoId===bindingTodo)&&<p>待办已变化，请返回资料库重新选择。</p>}
    {rows.filter(row=>bindingTodo===undefined||row.todoId===bindingTodo).map(row=><section className="task-panel" key={row.todoId} aria-label={'待办 '+row.todoId}>
      <strong>{row.invoice?.sellerName||'事项 W'+row.workId}</strong>
      <p>待办 {row.todoId} · {row.invoice?.invoiceNumber} {states[row.state]}</p>
      <div className="task-actions">
        <button onClick={event=>open(row.todoId,true,event.currentTarget)}>查看原件</button>
        <button disabled={row.state!=='open'} onClick={event=>{
          if(libraryAction==='资料处理'){setBindingTodo(row.todoId);setLibraryAction('绑定资料')}
          else open(row.todoId,false,event.currentTarget);
        }}>{libraryAction==='资料处理'?'绑定资料':'选择补件'}</button>
      </div>
    </section>)}
    <div className="task-actions">
      <button onClick={()=>navigate('workspace')}>工作区 ↗</button>
      <button onClick={()=>navigate('result')}>复核与导出 ↗</button>
    </div>
  </section>;

  return <section className="fm-task" aria-label="本人办理范围">
    {!result&&<><header><h2>{headings[view]}</h2>{!concise&&<button onClick={reload}>刷新回执</button>}</header>
      {concise&&<div className="task-actions">
        <button onClick={()=>navigate('result')}>复核与导出 ↗</button>
        {view==='process'&&<button onClick={()=>navigate('matters')}>我的事项 ↗</button>}
      </div>}
      <p>{copy}</p></>}
    {library&&<div className="task-actions">
      <button onClick={()=>setLibraryAction('资料处理')}>资料处理 ↗</button>
      <button onClick={()=>setLibraryAction('绑定资料')}>绑定资料 ↗</button>
    </div>}
    {library&&<section className="task-panel">
      <header className="task-search"><strong>发票复核</strong><button className="intake-start" disabled={!rows.some(row=>row.state==='open')}
        onClick={event=>{
          const options=rows.filter(row=>row.state==='open');
          if(options.length===1)open(options[0]!.todoId,false,event.currentTarget);
          else{setFilter('open');setSearch('');event.currentTarget.closest('section[aria-label]')?.querySelector<HTMLInputElement>('input[aria-label="筛选待办"]')?.focus()}
        }}>拍照 / 上传</button></header>
      <p>先选待办，再按原件版本核对材料。上传不会自动送审。</p>
    </section>}
    {library&&active&&<Suspense fallback={<p role="status">正在读取资料…</p>}><MobileLibrary scope={scope}/></Suspense>}
    {!concise&&!library&&<div className="task-actions">
      {!matters && <button onClick={()=>navigate('matters')}>我的事项 ↗</button>}
      {!original && <button onClick={()=>navigate(mobile?'original':'review')}>查看原件 ↗</button>}
      <button onClick={()=>navigate('result')}>复核与导出 ↗</button>
      {matters && <button onClick={()=>navigate('oa')}>OA 审批 ↗</button>}
      {view==='invoices' && <button onClick={()=>navigate('library')}>拍照 / 上传 ↗</button>}
    </div>}
    {message && <p role="status">{message}{concise&&!todos&&message.includes('重新加载')&&<button onClick={reload}>重新加载</button>}</p>}
    {todos && <>
      {(matters || view==='invoices') && <div className="task-summary">
        {matters && <><small>个人事项</small><h3>{mobile?'随身办理':'我的复核清单'}</h3>
          <p>补齐材料后查收回执，已提交的原件不会被覆盖。</p></>}
        <dl>{Object.entries(states).map(([key,label])=><div key={key}>
          <dt>{label}</dt><dd>{rows.filter(row=>row.state===key).length}</dd>
        </div>)}</dl>
      </div>}
      {matters && works.length>0 && <section aria-label="事项进度">
        <h3>获准事项 · {works.length}</h3>
        {works.map(work=><button className="task-row" key={work.workId} data-work={work.workId}
          aria-expanded={work===selected} onClick={()=>{setWorkId(work.workId);inspectWork(work.workId)}}>
          <span><strong>事项 W{work.workId}</strong><small>修订 {work.revision}</small></span>
          <span>{work.closed?'已结束':'办理中'}　›</span>
        </button>)}
        {selected && items.length>0 && <div className="task-panel">
          <h3>W{selected.workId} · {items.filter(i=>i.state==='disposed').length} / {items.length} 张已处置</h3>
          {items.map(i=><p key={i.itemId}>发票 {i.document.id} · {i.document.version} · {steps[i.state]}</p>)}
        </div>}
      </section>}
      {!concise&&<><div className="task-search">
        <h3>待办清单 · {visible.length}</h3>
        <input type="search" aria-label="筛选待办" placeholder="票号、销售方或事项号" value={search} onChange={e=>setSearch(e.target.value)}/>
      </div>
      <div className="task-tabs" role="group" aria-label="待办状态">
        <button aria-pressed={!filter} onClick={()=>setFilter('')}>全部 {rows.length}</button>
        {Object.entries(states).map(([key,label])=><button key={key} aria-pressed={filter===key}
          onClick={()=>setFilter(key)}>{label} {rows.filter(row=>row.state===key).length}</button>)}
      </div></>}
      {!rows.length ? <p>暂无待办</p> : !visible.length && <p>没有匹配的待办。<button onClick={()=>{setSearch('');setFilter('')}}>清空筛选</button></p>}
      {visible.map(row=><button key={row.todoId} className="task-row" data-todo={row.todoId} onClick={event=>open(row.todoId,false,event.currentTarget)}>
        {!concise&&<EntryIcon name="invoices"/>}
        {row.invoice?<span><strong>{row.invoice.invoiceNumber} · {row.invoice.sellerName}</strong>
          <small>待办 {row.todoId}　·　{assignedAmount(row.invoice)}</small></span>:
          <span><strong>待办 {row.todoId} · 事项 W{row.workId}</strong><small>第 {row.itemId} 项　·　修订 {row.revision}</small></span>}
        <span>{states[row.state]}　›</span>
      </button>)}
    </>}
  </section>;
}
