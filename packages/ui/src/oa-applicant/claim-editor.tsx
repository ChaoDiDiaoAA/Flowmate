import {useEffect,useEffectEvent,useRef,useState} from 'react';
import type {ApprovalState} from '../../../contracts/src/oa-state.ts';
import type {DraftRequest} from '../../../contracts/src/oa-claim.ts';
import {currentClaim, displayedState, historyState} from '../oa-finance/claim-state.ts';
import './claim.css';

type RecordView={sessionId:string;claimId:string;invoiceId:string;workId:string;amountMinor:number;provider:'feishu'|'dingtalk';
  purpose:string;state:ApprovalState;revision:number;stateSeq:number;checkedAt?:string;instanceId?:string;
  history:Array<{seq:number;revision:number;instanceId?:string;action:string}>};
type Preview={confirmation:string;expiresAt:string;amountMinor:number;claimId:string;revision:number;stateSeq:number};
export type EditorProps={
  scope:string;workspaceId:string;csrf:string;sessionId?:string;claimId?:string;
  source?:Omit<DraftRequest,'purpose'> & {invoiceId:string};
  openOriginal(invoiceId:string):void;
  subscribe?:(callback:(event:{claimId:string;stateSeq:number})=>void)=>()=>void;
  onCreated?:(claimId:string,sessionId:string)=>void;
};
const status:Record<string,string>={DRAFT:'草稿',QUEUED:'已在本地排队',SENDING:'发送中',PENDING:'审批中',
  APPROVED:'已通过',REJECTED:'已驳回',CANCELED:'已撤回',HOLD:'等待核验',UNKNOWN:'结果待查'};
const money=new Intl.NumberFormat('zh-CN',{style:'currency',currency:'CNY'});

export function ClaimEditor(props:EditorProps & {mobile:boolean}){
  return <Editor {...props} key={JSON.stringify([props.scope,props.workspaceId,props.sessionId,props.source])}/>;
}
function Editor({scope,workspaceId,csrf,sessionId,claimId,source,openOriginal,onCreated,subscribe,mobile}:EditorProps&{mobile:boolean}){
  const [session,setSession]=useState(sessionId);
  const [view,setView]=useState<RecordView>();
  const [preview,setPreview]=useState<Preview>();
  const [step,setStep]=useState<'source'|'review'|'submit'>('source');
  const [text,setText]=useState(''),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false);
  const [denied,setDenied]=useState(false);
  const version=useRef(0),sending=useRef(false),mounted=useRef(true);
  const announced=useRef(0);
  const [stale,setStale]=useState(false);
  const confirmationDialog=useRef<HTMLDialogElement>(null);
  const expiryDialog=useRef<HTMLDialogElement>(null);
  const [timedOut,setTimedOut]=useState(false);
  const intent=useRef<{path:string;body:string;key:string}|null>(null);
  const [unknown,setUnknown]=useState(false);
  const base='/api/v2/workspaces/'+encodeURIComponent(workspaceId)+'/oa/';
  const recoveryKey=JSON.stringify(['oa-confirm',scope,workspaceId,session]);
  function revoke(){
    version.current++;intent.current=null;setView(undefined);setText('');setPreview(undefined);setDenied(true);
  }
  async function request(path:string,options?:RequestInit){
    const headers=new Headers(options?.headers);
    headers.set('X-Flowmate-View','personal');
    const response=await fetch(base+path,{credentials:'same-origin',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(15000),...options,headers});
    if([401,403].includes(response.status)){revoke();throw Error('denied');}
    return response;
  }
  async function refresh(){
    if(!session||sending.current||denied)return;
    const ticket=++version.current;
    try{
      const binding=await request('sessions/'+encodeURIComponent(session)+'/claim');
      if(!binding.ok){if(binding.status===404)revoke();throw Error();}
      const current=await binding.json();
      if(!mounted.current||ticket!==version.current)return;
      if(claimId&&current.claimId!==claimId)return revoke();
      const response=await request('claims/'+encodeURIComponent(current.claimId));
      if(response.status===404)revoke();
      if(!response.ok)throw Error();
      const data:RecordView=await response.json();
      if(!mounted.current||ticket!==version.current)return;
      if(data.claimId!==current.claimId||data.sessionId!==session||data.revision<current.revision||
        !currentClaim(data,view,Math.max(current.stateSeq,announced.current)))throw Error();
      if(!view||view.revision!==data.revision||view.state!==data.state||view.stateSeq!==data.stateSeq){
        setPreview(undefined);setStep('source');setTimedOut(false);
      }
      announced.current=data.stateSeq;
      setView(data);setNotice('');setStale(false);
      const key=sessionStorage.getItem(recoveryKey);
      if(key){
        intent.current={key,path:'claims/'+encodeURIComponent(data.claimId)+'/confirm',body:''};
        setUnknown(true);
      }
    }catch{if(ticket===version.current){
      setStale(true);setPreview(undefined);setNotice('无法核验最新进度，请刷新。');
    }}
  }
  // Recover only the recorded confirmation. Never repeat another write on reconnect.
  const reconnect=useEffectEvent(()=>{
    if(!mobile||sending.current||denied||!unknown||!intent.current?.path.endsWith('/confirm'))return;
    if(stale){void refresh();return}
    void submit('confirm');
  });
  useEffect(()=>{
    if(!mobile)return;
    window.addEventListener('online',reconnect);
    return ()=>window.removeEventListener('online',reconnect);
  },[mobile]);
  useEffect(()=>{
    if(mobile&&preview&&!unknown)confirmationDialog.current?.showModal();
  },[mobile,preview,unknown]);
  const refreshVisible=useEffectEvent(()=>{
    if(document.visibilityState!=='visible'||denied)return;
    setPreview(undefined);
    if(!sending.current)void refresh();
  });
  useEffect(()=>{
    mounted.current=true;
    if(!denied)void refresh();
    window.addEventListener('pageshow',refreshVisible);
    window.addEventListener('flowmate:session-change',revoke);
    return ()=>{
      mounted.current=false;version.current++;
      window.removeEventListener('pageshow',refreshVisible);
      window.removeEventListener('flowmate:session-change',revoke);
    };
  },[session,denied]);
  useEffect(()=>{
    if(!denied&&view)return subscribe?.(event=>{
      if(event.claimId!==view.claimId||!Number.isSafeInteger(event.stateSeq)||
        event.stateSeq<=Math.max(view.stateSeq,announced.current))return;
      announced.current=event.stateSeq;
      setPreview(undefined);setStale(true);
      void refresh();
    });
  },[subscribe,denied,view]);
  function expired(){
    intent.current=null;setUnknown(false);setPreview(undefined);setStep('review');
    setNotice('确认已过期或版本变化，请重新核实预览。');
  }
  useEffect(()=>{
    if(!preview||busy||unknown)return;
    const timer=window.setTimeout(()=>{
      expired();
      setTimedOut(true);
    },Math.max(0,Date.parse(preview.expiresAt)-Date.now()));
    return ()=>window.clearTimeout(timer);
  },[preview,busy,unknown]);
  useEffect(()=>{if(timedOut)expiryDialog.current?.showModal();},[timedOut]);
  async function lookup(key:string){
    const response=await request('operations/by-key?key='+encodeURIComponent(key));
    if(!mounted.current)return;
    if(!response.ok)throw Error();
    const result=await response.json();
    if(!mounted.current||intent.current?.key!==key)return;
    if(!result.operationId||!Object.hasOwn(status,result.state)||
      (result.claimId!==undefined&&result.claimId!==view?.claimId)||
      (result.revision!==undefined&&result.revision!==view?.revision))throw Error();
    sessionStorage.removeItem(recoveryKey);
    setNotice('原操作号 '+result.operationId);
    // A queue receipt cannot prove the final platform decision.
    setView(old=>old&&old.state==='DRAFT'&&result.state==='QUEUED'?{...old,state:'QUEUED'}:old);
    setPreview(undefined);intent.current=null;setUnknown(false);
  }
  async function submit(kind:'draft'|'revise'|'preview'|'confirm'){
    if(sending.current||denied||stale)return;
    if(kind==='confirm'&&!intent.current&&(!preview||Date.parse(preview.expiresAt)<=Date.now()||
      preview.claimId!==view?.claimId||preview.revision!==view.revision||preview.stateSeq!==view.stateSeq||
      announced.current>view.stateSeq||view.state!=='DRAFT'))return expired();
    const id=encodeURIComponent(view?.claimId??'');
    const path=kind==='draft'?'drafts':kind==='revise'?'claims/'+id+'/revise':'drafts/'+id+'/'+kind;
    const expectedRevision=view?.revision;
    const body=JSON.stringify(kind==='draft'?{workId:source?.workId,itemId:source?.itemId,provider:source?.provider,
      dispositionRequestId:source?.dispositionRequestId,purpose:text.trim()}:kind==='revise'?
      {expectedRevision,expectedSeq:view?.stateSeq,reason:text.trim()}:kind==='preview'?{expectedRevision}:{expectedRevision,confirmation:preview?.confirmation});
    const original=intent.current;
    const command=intent.current??={path,body,key:crypto.randomUUID()};
    sending.current=true;version.current++;setBusy(true);setNotice('');
    try{
      if(original?.path.endsWith('/confirm'))return await lookup(original.key);
      if(command.path.endsWith('/confirm'))sessionStorage.setItem(recoveryKey,command.key);
      const response=await request(command.path,{method:'POST',headers:{'Content-Type':'application/json','X-Flowmate-CSRF':csrf,
        'Idempotency-Key':command.key,...(expectedRevision?{'If-Match':'"'+expectedRevision+'"'}:{})},body:command.body});
      if(command.path.endsWith('/confirm')&&response.status>=400&&response.status<500)sessionStorage.removeItem(recoveryKey);
      if(response.status===412)return expired();
      if(response.status===404)return revoke();
      if(response.status>=500)throw Error();
      if(!response.ok){intent.current=null;setUnknown(false);setNotice('操作未完成，请刷新原申请。');return;}
      const data=await response.json();
      if(!mounted.current||intent.current!==command)return;
      if(command.path==='drafts'){
        setSession(data.sessionId);onCreated?.(data.claimId,data.sessionId);
      }else if(command.path.endsWith('/preview')){
        if(!view||!data.confirmation||!(Date.parse(data.expiresAt)>Date.now())||
          data.amountMinor!==view.amountMinor||announced.current>view.stateSeq)return expired();
        setPreview({...data,claimId:view.claimId,revision:view.revision,stateSeq:view.stateSeq});setStep('submit');
      }else if(command.path.endsWith('/confirm')){
        if(!data.operationId||data.state!=='QUEUED')throw Error();
        sessionStorage.removeItem(recoveryKey);
        setView(old=>old&&({...old,state:'QUEUED'}));setPreview(undefined);setNotice('原操作号 '+data.operationId);
      }else{
        if(!view||data.claimId!==view.claimId||data.revision!==view.revision+1||
          data.state!=='DRAFT'||!currentClaim(data,view,announced.current))throw Error();
        setView(old=>old&&({...old,revision:data.revision,state:data.state,stateSeq:data.stateSeq??old.stateSeq,purpose:text}));setNotice('补件已保存，请重新预览。');
      }
      intent.current=null;setUnknown(false);
    }catch{
      if(!mounted.current||!intent.current)return;
      if(command.path.endsWith('/confirm')&&!original){
        try{await lookup(command.key);return;}catch{ /* Keep the key for read-only recovery. */ }
      }
      setUnknown(true);setNotice('回执未确认，请核对原操作。');
    }finally{
      sending.current=false;
      if(mounted.current){
        setBusy(false);
        if(view&&announced.current>view.stateSeq)void refresh();
      }
    }
  }
  if(denied)return <p role="status">无权查看当前申请。</p>;
  const invoice=session?view?.invoiceId:source?.invoiceId;
  const provider=view?.provider??source?.provider;
  const review=!mobile||step!=='source';
  const confirming=unknown&&intent.current?.path.endsWith('/confirm');
  let summary=view?displayedState(view):undefined;
  if(stale)summary='HOLD';
  if(confirming)summary='UNKNOWN';
  return <section className={mobile?'oa-claim oa-mobile':'oa-claim'} aria-label="我的审批">
    <header><h2>我的审批</h2>{session&&<button disabled={busy} onClick={()=>void refresh()}>刷新</button>}</header>
    {mobile&&<ol>{['票据来源','核对申请','本人确认'].map((title,index)=>
      <li key={title} aria-current={['source','review','submit'][index]===step?'step':undefined}>{title}</li>)}</ol>}
    {mobile&&confirming&&view&&<aside className="oa-recovery">
      <strong>送审结果待查</strong><p>已保留原操作。重连后只查询回执，请勿重复送审。</p>
      <span>{view.claimId} · v{view.revision} · {money.format(view.amountMinor/100)}</span>
    </aside>}
    {notice&&<p role="status">{notice}</p>}
    {unknown&&<button disabled={busy||stale} onClick={()=>void submit('confirm')}>核对原操作</button>}
    {timedOut&&view&&view.state==='DRAFT'&&!stale&&<dialog className="oa-expiry" aria-label="确认已过期"
      ref={expiryDialog} closedby="any" onClose={()=>setTimedOut(false)}>
      <span>已过期</span><h3>确认已过期</h3>
      <p>未发送任何申请。请重新核实原票与最新申请版本。</p>
      <dl><div><dt>申请</dt><dd>{view.claimId} · v{view.revision}</dd></div>
        <div><dt>发送次数</dt><dd>0 次</dd></div></dl>
      <footer><button onClick={()=>expiryDialog.current?.close()}>稍后办理</button>
        <button disabled={busy} onClick={()=>{expiryDialog.current?.close();void submit('preview');}}>重新预览</button></footer>
    </dialog>}
    {invoice&&(!mobile||step==='source')&&<div className="oa-claim-origin"><b>{invoice}</b>
      <button onClick={()=>openOriginal(invoice)}>查看原件</button></div>}
    {view&&<article>
      <header><strong>{money.format(view.amountMinor/100)}</strong><span>{summary&&status[summary]}</span></header>
      <p>{view.purpose}</p><p>{view.claimId} · <b>修订 {view.revision}</b></p>
      <p className="oa-claim-reference">持续事项 {view.workId} · 会话 {view.sessionId}</p>
      <h3>审批平台 · {provider==='feishu'?'飞书':'钉钉'}</h3>
      <details><summary>流转记录 · {view.history.length}</summary>
        {!stale&&view.history.map(event=><p key={event.seq}>v{event.revision} · {event.instanceId} · {status[historyState(event,view)]??event.action}</p>)}</details>
    </article>}
    {mobile&&invoice&&<button disabled={busy||unknown} onClick={()=>{setStep(review?'source':'review');setPreview(undefined);}}>
      {review?'返回来源':'核对申请'}</button>}
    {review&&!unknown&&<fieldset disabled={busy||stale}>
      {!session&&source&&<><label>报销事由<textarea value={text} onChange={e=>setText(e.target.value)}/></label>
        <button disabled={!text.trim()} onClick={()=>void submit('draft')}>保存草稿</button></>}
      {view&&['REJECTED','CANCELED'].includes(view.state)&&<>
        <label>补充说明<textarea value={text} onChange={e=>setText(e.target.value)}/></label>
        <button disabled={!text.trim()} onClick={()=>void submit('revise')}>保存补件</button></>}
      {view?.state==='DRAFT'&&!preview&&<button onClick={()=>void submit('preview')}>核实预览</button>}
      {view?.state==='DRAFT'&&preview&&mobile&&
        <dialog ref={confirmationDialog} className="oa-expiry oa-confirm" aria-label="确认送审" onCancel={event=>{
          event.preventDefault();if(!busy){setPreview(undefined);setStep('review')}
        }}>
          <span>本人确认</span>
          <h3>{view.revision>1?'核对修订版本':'确认送审？'}</h3>
          <p>本次只提交一笔报销。后续需要在{provider==='feishu'?'飞书':'钉钉'}办理审批。</p>
          <dl>
            <div><dt>申请</dt><dd>{view.claimId} · v{view.revision}</dd></div>
            <div><dt>原会话</dt><dd>{view.sessionId}</dd></div>
            <div><dt>事由</dt><dd>{view.purpose}</dd></div>
            <div><dt>送审金额</dt><dd>{money.format(preview.amountMinor/100)}</dd></div>
          </dl>
          <footer><button type="button" onClick={()=>{setPreview(undefined);setStep('review')}}>返回修改</button>
            <button type="button" onClick={()=>void submit('confirm')}>确认送审</button></footer>
        </dialog>}
      {view?.state==='DRAFT'&&preview&&!mobile&&<>
        <p>请核对 {invoice} 的金额和平台。提交后仍需在原生平台审批。</p>
        <button onClick={()=>void submit('confirm')}>确认送审</button></>}
    </fieldset>}
  </section>;
}
