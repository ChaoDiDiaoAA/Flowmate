import { useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { assignedAmount, type AssignedTodo } from '../../../inbox/assigned-works';
import { EntryIcon } from '../../../navigation/entry-icon';
import type { EntryKey } from '../../../navigation/entries';

type Navigate = (key: EntryKey) => void;
type OpenTodo = (id: number, showOriginal: boolean, button: HTMLButtonElement) => void;
type QueueRow = { id: number; name: string; description: string; status: string; value?: string };
const day = new Intl.DateTimeFormat('zh-CN', {month:'2-digit', day:'2-digit'});

function Launch({items, navigate}: {items: [EntryKey,string][]; navigate(key: EntryKey, button: HTMLButtonElement):void}) {
  return <div className="launch199">{items.map(([key,label]) =>
    <button key={key} onClick={event => navigate(key,event.currentTarget)}><EntryIcon name={key} />{label}</button>)}</div>;
}

type SavedQueue=RefObject<{filter:string;top:number}>;
function Queue({rows, open, title, more, label,queue}: {
  queue?:SavedQueue;
  rows: QueueRow[]; open: OpenTodo; title: string; more(): void; label: string;
}) {
  const [filter,setFilter] = useState(()=>queue?.current.filter??'');
  const statuses = [...new Set(rows.map(row => row.status))];
  const active = statuses.includes(filter) ? filter : '';
  return <section className="queue199">
    <div className="space"><h2>{title}</h2><button onClick={more}>{label} ↗</button></div>
    <div className="qfilter" role="group" aria-label="队列筛选">{['',...statuses].map(status =>
      <button key={status} aria-pressed={active===status} onClick={() => {setFilter(status);if(queue)queue.current.filter=status}}>
        {status || '全部'} {status ? rows.filter(item=>item.status===status).length : rows.length}
      </button>)}</div>
    {rows.filter(row => !active || row.status===active).map(row =>
      <button className="qbill" key={row.id} onClick={event => open(row.id,false,event.currentTarget)}>
        <i><EntryIcon name="invoices" /></i>
        <span><b>{row.name}</b><small>{row.description}</small></span>
        <span>{row.value && <b>{row.value}</b>}<small>{row.status}</small></span>
        <span aria-hidden="true">›</span>
      </button>)}
  </section>;
}

const todoStatus = {open:'待补材料',submitted:'待复核',closed:'已结束'};
export function PersonalHome({todos, message, open, reload, phone, navigate,queue}: {
  queue?:SavedQueue;
  todos: AssignedTodo[] | null; message: string; open: OpenTodo; reload(): void; phone:boolean; navigate:Navigate;
}) {
  const home=useRef<HTMLDivElement>(null);
  const restored=useRef(false);
  useLayoutEffect(()=>{
    if(!queue||!todos||restored.current)return;
    const main=home.current?.closest('main');
    if(main)main.scrollTop=queue.current.top;
    restored.current=true;
  },[todos,queue]);
  const first = todos?.find(row=>row.state==='open') ?? todos?.[0];
  const invoice=first?.invoice;
  const active = first ? ({open:1,submitted:2,closed:3})[first.state] : -1;
  const shortcuts: [EntryKey,string][] = [[phone?'original':'review','看原件'],['research','深度研究'],['workspace','工作区']];
  return <div ref={home} className={phone?'home199 phone199':'home199 personal199'}>
    <div className="space"><h2 className="home-title">{phone?'随身待办':'你好，今天先处理哪一笔？'}</h2><small>{day.format(new Date())}</small></div>
    <button className="home-route" onClick={()=>navigate('matters')}>我的事项　·　补件、复核与回执 →</button>
    {phone && <button className="home-route" onClick={()=>navigate('oa')}>OA 审批　·　飞书与钉钉 →</button>}
    <section className={phone?'pass199':'focus199'} aria-label="优先待办">
      {first ? <>
        {phone ? <div className="pass-cap"><span><EntryIcon name="todos"/>待办 {first.todoId}</span><b>{invoice?.invoiceNumber??'W'+first.workId}</b></div>
          : <small>待办 {first.todoId}　/　{todoStatus[first.state]}</small>}
        <h2>{first.state==='open'?'补充票据材料':todoStatus[first.state]}</h2>
        <p>{invoice ? [invoice.sellerName,...(phone?[]:[invoice.invoiceNumber]),assignedAmount(invoice)].join('　·　') :
          '事项 W'+first.workId+'　·　第 '+first.itemId+' 项　·　版本 '+first.revision}</p>
        {!phone && <div className="snippet199"><span><EntryIcon name="review"/>原件与补件说明</span><b>{todoStatus[first.state]}</b></div>}
        <button className="home-primary" onClick={event=>open(first.todoId,false,event.currentTarget)}>{first.state==='open'?phone?'现在补料':'填写补充材料':'查看待办'}　→</button>
        {!phone && <button onClick={event=>open(first.todoId,true,event.currentTarget)}><EntryIcon name="original"/>看原件</button>}
      </> : <>
        <small>我的待办</small>
        <h2>{todos ? '暂无待办' : message || '正在读取待办…'}</h2>
        {todos && <p>收到指派后，可在这里核对原票和补充材料。</p>}
        <button className="home-primary" onClick={reload}>重新加载</button>
      </>}
    </section>
    {message && first && <p role="status">{message}</p>}
    {phone ? <Launch navigate={(key,button)=>key==='original'&&first?open(first.todoId,true,button):navigate(key)} items={shortcuts}/> : <ol className="journey199">
      {['登记原件','补充材料','人工复核','查看结果'].map((label,j)=>
        <li key={label} className={j<=active?'current':''}><i>{j<active?'✓':j+1}</i>{label}</li>)}
    </ol>}
    <Queue queue={queue} rows={(todos??[]).map(row=>({id:row.todoId,name:row.invoice?.sellerName??'待办 '+row.todoId,
      description:row.invoice?row.invoice.invoiceNumber+'　待办 '+row.todoId:'事项 W'+row.workId+' · 第 '+row.itemId+' 项',
      value:row.invoice&&assignedAmount(row.invoice),status:todoStatus[row.state]}))}
      title={phone?'我的票据':'待办与进度'} label={phone?'完整台账':'处理结果'} more={()=>navigate(phone?'invoices':'result')} open={open}/>
    {!phone && <><h2>常用操作</h2><Launch navigate={navigate} items={shortcuts}/></>}
  </div>;
}
