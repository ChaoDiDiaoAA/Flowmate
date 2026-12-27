import {useEffect,useRef,useState} from 'react';
import type {ApprovalState} from '../../../contracts/src/oa-state.ts';
import type {DraftRequest} from '../../../contracts/src/oa-claim.ts';
import './claim.css';

type RecordView={sessionId:string;claimId:string;invoiceId:string;workId:string;amountMinor:number;provider:'feishu'|'dingtalk';
  purpose:string;state:ApprovalState;revision:number;stateSeq:number;
  history:Array<{seq:number;revision:number;instanceId?:string;action:string}>};
type Preview={confirmation:string;expiresAt:string;amountMinor:number};
export type EditorProps={
  scope:string;workspaceId:string;csrf:string;sessionId?:string;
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
function Editor({scope,workspaceId,csrf,sessionId,source,openOriginal,onCreated,subscribe,mobile}:EditorProps&{mobile:boolean}){
  const [session,setSession]=useState(sessionId);
  const [view,setView]=useState<RecordView>();
  const [preview,setPreview]=useState<Preview>();
  const [step,setStep]=useState<'source'|'review'|'submit'>('source');
  const [text,setText]=useState(''),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false);
  const [denied,setDenied]=useState(false);
  const version=useRef(0),sending=useRef(false),mounted=useRef(true);
  const intent=useRef<{path:string;body:string;key:string}|null>(null);
  const [unknown,setUnknown]=useState(false);
  const base='/api/v2/workspaces/'+encodeURIComponent(workspaceId)+'/oa/';
  const recoveryKey=JSON.stringify(['oa-confirm',scope,workspaceId,session]);
  function revoke(){
    version.current++;intent.current=null;setView(undefined);setText('');setPreview(undefined);setDenied(true);
  }
  async function request(path:string,options?:RequestInit){
    const response=await fetch(base+path,{credentials:'same-origin',cache:'no-store',signal:AbortSignal.timeout(15000),...options});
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
      const response=await request('claims/'+encodeURIComponent(current.claimId));
      if(response.status===404)revoke();
      if(!response.ok)throw Error();
      const data:RecordView=await response.json();
      if(!mounted.current||ticket!==version.current)return;
      if(data.claimId!==current.claimId||data.sessionId!==session||data.stateSeq<current.stateSeq||
        view&&data.stateSeq<view.stateSeq)throw Error();
      if(!view||view.revision!==data.revision||view.state!==data.state||view.stateSeq!==data.stateSeq){setPreview(undefined);setStep('source');}
      setView(data);setNotice('');
      const key=sessionStorage.getItem(recoveryKey);
      if(key){
        intent.current={key,path:'claims/'+encodeURIComponent(data.claimId)+'/confirm',body:''};
        setUnknown(true);
      }
    }catch{if(ticket===version.current)setNotice('无法核验最新进度，请刷新。');}
  }
  useEffect(()=>{
    mounted.current=true;
    if(!denied)void refresh();
    const onReturn=()=>{if(document.visibilityState==='visible'){setView(undefined);setPreview(undefined);void refresh();}};
    window.addEventListener('pageshow',onReturn);
    return ()=>{mounted.current=false;version.current++;window.removeEventListener('pageshow',onReturn);};
  },[session,denied]);
  useEffect(()=>{
    if(!denied&&view)return subscribe?.(event=>{
      if(view.claimId===event.claimId&&view.stateSeq<event.stateSeq)void refresh();
    });
  },[subscribe,denied,view]);
  function expired(){
    intent.current=null;setUnknown(false);setPreview(undefined);setStep('review');
    setNotice('确认已过期或版本变化，请重新核实预览。');
  }
  async function lookup(key:string){
    const response=await request('operations/by-key?key='+encodeURIComponent(key));
    if(!mounted.current)return;
    if(!response.ok)throw Error();
    const result=await response.json();
    if(!result.operationId||!Object.hasOwn(status,result.state))throw Error();
    sessionStorage.removeItem(recoveryKey);
    setNotice('原操作号 '+result.operationId);
    setView(old=>old&&({...old,state:result.state}));
    setPreview(undefined);intent.current=null;setUnknown(false);
  }
  async function submit(kind:'draft'|'revise'|'preview'|'confirm'){
    if(sending.current||denied)return;
    if(kind==='confirm'&&!intent.current&&(!preview||Date.parse(preview.expiresAt)<=Date.now()))return expired();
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
      if(!mounted.current)return;
      if(command.path==='drafts'){
        setSession(data.sessionId);onCreated?.(data.claimId,data.sessionId);
      }else if(command.path.endsWith('/preview')){
        if(!data.confirmation||!Number.isFinite(Date.parse(data.expiresAt))||data.amountMinor!==view?.amountMinor)return expired();
        setPreview(data);setStep('submit');
      }else if(command.path.endsWith('/confirm')){
        if(!data.operationId||data.state!=='QUEUED')throw Error();
        sessionStorage.removeItem(recoveryKey);
        setView(old=>old&&({...old,state:'QUEUED'}));setPreview(undefined);setNotice('原操作号 '+data.operationId);
      }else{
        setView(old=>old&&({...old,revision:data.revision,state:data.state,stateSeq:data.stateSeq??old.stateSeq,purpose:text}));setNotice('补件已保存，请重新预览。');
      }
      intent.current=null;setUnknown(false);
    }catch{
      if(!mounted.current||!intent.current)return;
      if(command.path.endsWith('/confirm')&&!original){
        try{await lookup(command.key);return;}catch{ /* Keep the key for read-only recovery. */ }
      }
      setUnknown(true);setNotice('回执未确认，请核对原操作。');
    }finally{sending.current=false;if(mounted.current)setBusy(false);}
  }
  if(denied)return <p role="status">无权查看当前申请。</p>;
  const invoice=session?view?.invoiceId:source?.invoiceId;
  const provider=view?.provider??source?.provider;
  const review=!mobile||step!=='source';
  return <section className="oa-claim" aria-label="我的审批">
    <header><h2>我的审批</h2>{session&&<button disabled={busy} onClick={()=>void refresh()}>刷新</button>}</header>
    {mobile&&<ol>{['票据来源','核对申请','本人确认'].map((title,index)=>
      <li key={title} aria-current={['source','review','submit'][index]===step?'step':undefined}>{title}</li>)}</ol>}
    {notice&&<p role="status">{notice}</p>}
    {unknown&&<button disabled={busy} onClick={()=>void submit('confirm')}>核对原操作</button>}
    {invoice&&(!mobile||step==='source')&&<div className="oa-claim-origin"><b>{invoice}</b>
      <button onClick={()=>openOriginal(invoice)}>查看原件</button></div>}
    {view&&<article>
      <header><strong>{money.format(view.amountMinor/100)}</strong><span>{status[view.state]}</span></header>
      <p>{view.purpose}</p><p>{view.claimId} · <b>修订 {view.revision}</b></p>
      <p className="oa-claim-reference">持续事项 {view.workId} · 会话 {view.sessionId}</p>
      <h3>审批平台 · {provider==='feishu'?'飞书':'钉钉'}</h3>
      <details><summary>流转记录 · {view.history.length}</summary>
        {view.history.map(event=><p key={event.seq}>v{event.revision} · {event.instanceId} · {status[event.action]??event.action}</p>)}</details>
    </article>}
    {mobile&&invoice&&<button disabled={busy||unknown} onClick={()=>{setStep(review?'source':'review');setPreview(undefined);}}>
      {review?'返回来源':'核对申请'}</button>}
    {review&&!unknown&&<fieldset disabled={busy}>
      {!session&&source&&<><label>报销事由<textarea value={text} onChange={e=>setText(e.target.value)}/></label>
        <button disabled={!text.trim()} onClick={()=>void submit('draft')}>保存草稿</button></>}
      {view&&['REJECTED','CANCELED'].includes(view.state)&&<>
        <label>补充说明<textarea value={text} onChange={e=>setText(e.target.value)}/></label>
        <button disabled={!text.trim()} onClick={()=>void submit('revise')}>保存补件</button></>}
      {view?.state==='DRAFT'&&(!preview?<button onClick={()=>void submit('preview')}>核实预览</button>:<>
        <p>请核对 {invoice} 的金额和平台。提交后仍需在原生平台审批。</p>
        <button onClick={()=>void submit('confirm')}>确认送审</button></>)}
    </fieldset>}
  </section>;
}
