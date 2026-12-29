import {type ReactNode,useEffect,useLayoutEffect,useRef,useState} from 'react';
import type {ApprovalState} from '../../../contracts/src/oa-state.ts';
import {currentClaim, displayedState, historyState} from './claim-state.ts';
import './ledger.css';

export type Claim={claimId:string;provider:'feishu'|'dingtalk';workId:string;invoiceId:string;sessionId?:string;
  revision:number;stateSeq:number;state:ApprovalState;purpose:string;amountMinor:number;instanceId?:string;checkedAt?:string;
  history?:Array<{seq:number;revision:number;action:string;source:string;opinion?:string}>};
export type LedgerProps={
  scope:string;roles:string[];initialClaimId?:string;
  confirmReconcile?(claim:Claim):Promise<boolean>;
  openSource(kind:'invoice'|'work',id:string):void;
  connection?:{id:string;provider:Claim['provider'];revision:number;read:boolean;scope:string[]};
  request(path:string,options?:RequestInit):Promise<Response>;
  subscribe?:(update:(notice:{claimId:string;stateSeq:number})=>void)=>()=>void;
};
const names={feishu:'飞书',dingtalk:'钉钉'};
export const approvalLabels:Record<string,string>={DRAFT:'草稿',QUEUED:'等待发送',SENDING:'发送中',UNKNOWN:'待查原单',HOLD:'待核验',
  PENDING:'审批中',APPROVED:'已通过',REJECTED:'已驳回',CANCELED:'已撤回'};
const money=new Intl.NumberFormat('zh-CN',{style:'currency',currency:'CNY'});
const pageSize=40;
export function ApprovalLedger(props:LedgerProps){
  return <Ledger {...props} key={JSON.stringify([props.scope,props.roles,props.initialClaimId,props.connection])}/>;
}

const statusGroups = [
  ['草稿','DRAFT'], ['审批中','QUEUED','SENDING','PENDING'], ['待核验','UNKNOWN','HOLD'],
  ['已通过','APPROVED'], ['已驳回','REJECTED'], ['已撤回','CANCELED'],
] as const;

export function filterApprovals(rows:Claim[],label:string) {
  const group=statusGroups.find(([name])=>name===label);
  return group?rows.filter(row=>group.some(value=>value===displayedState(row))):rows;
}

export function ApprovalOverview({items,personal,mobile,busy,refresh,filter,select,children}:{
  items:Claim[];personal?:boolean;busy:boolean;refresh():void;
  filter:string;select(label:string):void;children?:ReactNode;mobile?:boolean;
}) {
  const displayed = items.map(displayedState);
  return <div className="oa-overview">
    <small>FLOWMATE　 /　{mobile?'移动办理':personal?'个人申请':'财务复核'}　 ·　当前列表</small>
    <header><h2>{mobile?'随身审批':personal?'我的审批':'团队审批'}</h2>
      <button className="oa-refresh" disabled={busy} onClick={refresh}>刷新</button>{children&&<div className="oa-actions">{children}</div>}</header>
    <dl>{statusGroups.map(([label,...group])=>{
      const count=displayed.filter(state=>group.some(item=>item===state)).length;
      return label==='已撤回' && !count && filter!==label ? null : <div key={label}><dt><button aria-pressed={filter===label} disabled={busy} onClick={()=>select(filter===label?'':label)}>{label}</button></dt><dd>{busy?'—':count}</dd></div>;
    })}</dl>
  </div>;
}
export function LedgerRows({items,open,personal}:{items:Claim[];open:(item:Claim)=>void;personal?:boolean}){
  return <ul className="oa-rows">{items.map(item=><li key={item.claimId}>
    <button data-claim={item.claimId} aria-label={personal?item.purpose+' · '+names[item.provider]:'查看申请 '+item.claimId} onClick={()=>open(item)}>
      <i className="oa-provider" aria-hidden="true">{item.provider==='feishu'?'↗':'ϟ'}</i>
      <span><b>{item.purpose}</b><small>{item.claimId} · {names[item.provider]} · v{item.revision}</small></span>
      <span><b>{money.format(item.amountMinor/100)}</b><small data-state={displayedState(item)}>{approvalLabels[displayedState(item)]}</small></span>
    </button>
    <div className="oa-linkage"><span>{item.claimId} · v{item.revision}　{item.instanceId || '暂无平台单号'}</span>
      {item.sessionId && <small>会话 {item.sessionId}</small>}</div></li>)}</ul>;
}
function Ledger({roles,request,confirmReconcile,openSource,initialClaimId,connection,subscribe}:LedgerProps){
  const [filter,setFilter]=useState('');
  const [provider,setProvider]=useState(''),[exceptions,setExceptions]=useState(false);
  const [items,setItems]=useState<Claim[]>([]),[detail,setDetail]=useState<Claim|null>(null);
  const [offset,setOffset]=useState(0),[next,setNext]=useState<string|null>(null);
  const [notice,setNotice]=useState(''),[denied,setDenied]=useState(false),[busy,setBusy]=useState(false);
  const [confirm,setConfirm]=useState(false),[stopped,setStopped]=useState(false);
  const gate=useRef(false),generation=useRef(0),prior=useRef(''),panel=useRef<HTMLElement>(null);
  const pending=useRef(new Map<string,string>());
  const selection=useRef(initialClaimId);
  const announced=useRef(new Map<string,number>());
  const [stale,setStale]=useState(false);
  const finance=roles.includes('finance');
  function revoke(){
    generation.current++;setDenied(true);setDetail(null);setItems([]);pending.current.clear();
  }
  async function load(id?:string,cursor?:string){
    const token=++generation.current;
    selection.current=id;
    if(!cursor&&!id){setOffset(0);setItems([]);setNext(null);}
    if(!id||id!==detail?.claimId)setDetail(null);
    setNotice('');setConfirm(false);
    try{
      const params=new URLSearchParams();
      if(provider)params.set('provider',provider);
      if(cursor)params.set('cursor',cursor);
      const response=await request(id?'claims/'+encodeURIComponent(id):'claims?'+params);
      if(token!==generation.current)return;
      if([401,403,404].includes(response.status))return revoke();
      if(!response.ok)throw Error();
      const data=await response.json();
      if(token!==generation.current)return;
      if(id){
        const previous=detail?.claimId===id?detail:items.find(row=>row.claimId===id);
        if(data.claimId!==id||provider&&data.provider!==provider||!currentClaim(data,previous,announced.current.get(id)))throw Error();
        announced.current.set(id,data.stateSeq);
        setStale(false);
        setDetail(data);setItems(old=>old.map(row=>row.claimId===id?data:row));
      }else{
        if(!Array.isArray(data.items)||data.items.some((item:Claim)=>!currentClaim(item,undefined,announced.current.get(item.claimId))))throw Error();
        for(const row of data.items)announced.current.set(row.claimId,row.stateSeq);
        setNext(data.next??null);
        setItems(old=>cursor?[...old,...data.items]:data.items);
      }
    }catch{if(token===generation.current){setStale(true);setNotice('平台暂不可用，数据可能已过期。');}}
  }
  useEffect(()=>{void load(initialClaimId);return ()=>{generation.current++;};},[provider,initialClaimId]);
  useEffect(()=>{
    window.addEventListener('flowmate:session-change',revoke);
    return ()=>window.removeEventListener('flowmate:session-change',revoke);
  },[]);
  useEffect(()=>{
    if(denied)return;
    return subscribe?.(message=>{
      if(!Number.isSafeInteger(message.stateSeq)||message.stateSeq<=(announced.current.get(message.claimId)??0))return;
      announced.current.set(message.claimId,message.stateSeq);
      if(detail?.claimId===message.claimId&&detail.stateSeq<message.stateSeq){
        setStale(true);void load(detail.claimId);
      }
      else if(!selection.current)void load();
    });
  },[subscribe,detail,provider,denied]);
  useLayoutEffect(()=>{
    if(detail)panel.current?.querySelector('h3')?.focus();
    else if(prior.current){
      const row=Array.from(panel.current?.querySelectorAll<HTMLButtonElement>('[data-claim]')??[]).find(b=>b.dataset.claim===prior.current);
      if(row){row.focus();prior.current='';}
    }
  },[detail,items]);
  async function act(stop:boolean){
    if(!detail||gate.current||stale||!finance||detail.stateSeq<(announced.current.get(detail.claimId)??0))return;
    if(stop&&(!connection||connection.provider!==detail.provider||!roles.includes('admin')))return;
    gate.current=true;
    const token=generation.current;
    if(!stop&&confirmReconcile){
      // Keep the initiating button enabled so closing the dialog can restore its focus.
      let approved=false;
      try{approved=await confirmReconcile(detail);}
      catch{if(token===generation.current)setNotice('无法打开核验确认，请重试。');}
      if(!approved||generation.current!==token){gate.current=false;return;}
    }
    setBusy(true);
    const path=stop?'connections/'+encodeURIComponent(connection!.id):'claims/'+encodeURIComponent(detail.claimId)+'/reconcile';
    const rev=stop?connection!.revision:detail.revision;
    const intent=path+':'+rev;
    const key=pending.current.get(intent)??crypto.randomUUID();pending.current.set(intent,key);
    try{
      const response=await request(path,{method:stop?'PATCH':'POST',headers:{'Content-Type':'application/json',
        'Idempotency-Key':key,'If-Match':'"'+rev+'"'},body:JSON.stringify(stop?
          {read:connection!.read,send:false,scope:connection!.scope,revision:rev}:{revision:rev})});
      if([401,403,404].includes(response.status))return revoke();
      if(token!==generation.current)return;
      if(response.status===412){pending.current.delete(intent);setStale(true);setNotice('版本已变化，请刷新后重试。');return;}
      if(!response.ok)throw Error();
      const result=await response.json();
      if(token!==generation.current)return;
      if(stop?result.send!==false:result.state!=='QUEUED')throw Error();
      pending.current.delete(intent);
      if(stop)setStopped(true);
      setNotice(stop?'已停写，已有审批仍可核验。':'原单核验已排队，审批结果以平台详情为准。');
    }catch{if(token===generation.current)setNotice('回执待查，请用原操作重试。');}
    finally{setConfirm(false);gate.current=false;setBusy(false);}
  }
  const queue=exceptions?items.filter(row=>['UNKNOWN','HOLD'].includes(displayedState(row))):items;
  const filtered=filterApprovals(queue,filter);
  if(denied)return <p role="status">无权查看当前审批台账。</p>;
  return <section className="oa-ledger" aria-label="团队审批" ref={panel}>
    {detail?<header><h2>团队审批</h2><button disabled={busy} onClick={()=>void load(detail.claimId)}>刷新</button></header>:
      <ApprovalOverview items={queue} filter={filter} select={value=>{setFilter(value);setOffset(0)}} busy={busy||!!notice&&!items.length} refresh={()=>void load()}/>}
    {notice&&<p role="status">{notice}</p>}
    {detail?<article>
      <button onClick={()=>{generation.current++;selection.current=undefined;setNotice('');setDetail(null);setConfirm(false);if(!items.length)void load();}}>返回台账</button>
      <h3 tabIndex={-1}>{detail.purpose} · {money.format(detail.amountMinor/100)}</h3>
      <p>{names[detail.provider]} · {detail.claimId} · v{detail.revision}</p>
      <div className="oa-origin">持续事项 {detail.workId}　·　{detail.invoiceId}　·　序号 {detail.stateSeq}</div>
      <h4>审批回写{detail.sessionId?' · 会话 '+detail.sessionId:''}</h4>
      <div className="oa-receipt"><strong data-state={stale?'HOLD':displayedState(detail)}>{approvalLabels[stale?'HOLD':displayedState(detail)]}</strong>
        {(stale||displayedState(detail)==='HOLD')&&<p>原单信息待核验。请核对平台实例与当前修订。</p>}
        <p>{detail.instanceId??'尚无原生实例号'}</p>
        <small>{detail.checkedAt?'原生详情 · '+new Date(detail.checkedAt).toLocaleString('zh-CN'):'尚未核验原单'}</small>
        {finance&&!stale&&detail.history?.at(-1)?.opinion&&<p className="oa-opinion">审批意见　{detail.history.at(-1)?.opinion}</p>}
        {detail.state==='REJECTED'&&(!finance||stale||!detail.history?.at(-1)?.opinion)&&<p>当前没有可查看的审批意见。</p>}
        <details><summary>流转记录 · {detail.history?.length??0}</summary>
          {!stale&&detail.history?.map(event=><p key={event.seq}>v{event.revision} · {approvalLabels[historyState(event,detail)]??event.action}
            {finance&&!stale&&event.opinion&&event!==detail.history?.at(-1)&&<span> · 审批意见　{event.opinion}</span>}</p>)}</details>
      </div>
      <footer><button onClick={()=>openSource('invoice',detail.invoiceId)}>查看原票</button>
        <button onClick={()=>openSource('work',detail.workId)}>查看持续事项</button>
        {finance&&<button className="oa-primary" disabled={busy||stale} onClick={()=>void act(false)}>核验原单</button>}
        {finance&&connection?.provider===detail.provider&&roles.includes('admin')&&!stopped&&<button disabled={busy||stale} onClick={()=>setConfirm(true)}>停止发送</button>}
      </footer>
      {confirm&&<div role="group" aria-label="暂停新发送"><p>停止新发送，不撤回已提交的申请。</p>
        <button autoFocus onClick={()=>setConfirm(false)}>返回</button><button disabled={busy} onClick={()=>void act(true)}>确认停写</button></div>}
    </article>:<>
      <nav aria-label="平台筛选">{[['','全部平台'],['feishu','飞书'],['dingtalk','钉钉']].map(([id,name])=>
        <button key={id} aria-pressed={provider===id} onClick={()=>{setProvider(id);setFilter('');setOffset(0);}}>{name}</button>)}
        <button aria-pressed={exceptions} onClick={()=>{setExceptions(!exceptions);setFilter('');setOffset(0);}}>异常队列</button></nav>
      <LedgerRows items={filtered.slice(offset,offset+pageSize)} open={row=>{prior.current=row.claimId;void load(row.claimId);}}/>
      {!filtered.length&&<p>暂无匹配的审批记录。</p>}
      <footer><button disabled={offset===0} onClick={()=>setOffset(offset-pageSize)}>上一页</button>
        {offset+pageSize<filtered.length?<button onClick={()=>setOffset(offset+pageSize)}>下一页</button>:
          next&&<button onClick={()=>void load(undefined,next)}>加载更多</button>}</footer>
    </>}
  </section>;
}
