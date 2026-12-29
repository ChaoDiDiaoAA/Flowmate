import {createPortal} from 'react-dom';
import '../oa/approval-entry.css';
import {useEffect,useLayoutEffect,useRef,useState,type ComponentProps} from 'react';
import {LocationPicker} from './location-picker';
import {DesktopFinance} from '../oa/finance';
import type {Claim} from '@flowmate/ui';

type Reply={status:number;scope?:string;expiresAt?:string;body?:unknown};
declare global {
  interface Window {
    approvalQuery?:(query?:{scope:string;path:string;revision?:number;key?:string})=>Promise<Reply>;
  }
}

type Position=ComponentProps<typeof LocationPicker> & {
  approvalSlot?: HTMLDivElement|null;
  approvalPanel?: HTMLDivElement|null;
  openPanel?():void;
  closePanel?():void;
};
export function ApprovalEntry(props:Position){
  return <ConnectedApproval key={JSON.stringify([props.connected,props.mode,props.revision])} {...props}/>;
}

function ConnectedApproval(props:Position){
  const [scope,setScope]=useState('');
  const [open,setOpen]=useState(false);
  const dialog=useRef<HTMLDialogElement>(null);
  const [notice,setNotice]=useState('');
  const [reason,setReason]=useState('正在核对财务权限…');
  const confirmation=useRef<HTMLDialogElement>(null);
  const trace=useRef<HTMLDialogElement>(null);
  const [sourceSummary,setSourceSummary]=useState('');
  const [claim,setClaim]=useState<Claim>();
  const selection=useRef(0);
  const queued=useRef<{scope:string;claim:Claim;reply:Reply} | null>(null);
  const decide=useRef<((approved:boolean)=>void)|null>(null);
  const [ledger,setLedger]=useState(0);
  const [check,setCheck]=useState(0);
  const [direct,setDirect]=useState(false);
  const panel=props.approvalPanel;
  // A navigation change must not reuse the permission check from the shortcut menu.
  useLayoutEffect(()=>{
    if(panel)checkFinance(false);
  },[panel]);
  const unavailable='审批服务不可用。请在「诊断」中检查连接。';
  useEffect(()=>{
    if(!check||!props.connected)return;
    let active=true,timer:number|undefined;
    if(!window.approvalQuery)setReason(unavailable);
    void window.approvalQuery?.().then(reply=>{
      if(!active)return;
      if(reply.status!==200||!reply.scope){
        setReason(reply.status===403?'当前工作区未授予财务权限。':unavailable);
        return;
      }
      setScope(reply.scope);
      if(direct)setOpen(true);
      if(reply.expiresAt)timer=window.setTimeout(()=>{
        setOpen(false);setScope('');setReason('财务权限已过期，请重新连接。');
      },
        Math.min(2147483647,Math.max(0,Date.parse(reply.expiresAt)-Date.now())));
    }).catch(()=>{if(active)setReason(unavailable);});
    return ()=>{active=false;window.clearTimeout(timer);};
  },[props.connected,check,direct]);
  useEffect(()=>{
    if(open)dialog.current?.showModal();
    return ()=>{selection.current++;decide.current?.(false);decide.current=null;};
  },[open,panel,scope]);

  function finish(approved:boolean){
    const resolve=decide.current;
    if(!resolve)return;
    decide.current=null;
    confirmation.current?.close();
    if(!approved){
      // The shortcut returns to its list. The workspace keeps the selected claim and focus.
      if(!panel)setLedger(value=>value+1);
      setNotice('已取消核验，未提交请求。');
    }
    resolve(approved);
  }

  async function confirmReconcile(row:Claim){
    if(!claim||row.claimId!==claim.claimId||row.revision!==claim.revision||row.stateSeq!==claim.stateSeq||
      decide.current||!confirmation.current)return false;
    const token=selection.current;
    setNotice('');
    confirmation.current.showModal();
    const approved=await new Promise<boolean>(resolve=>{decide.current=resolve;});
    return approved&&Boolean(dialog.current?.open||panel?.isConnected)&&token===selection.current;
  }

  async function request(path:string,options?:RequestInit){
    const verify=options?.method==='POST';
    if(options?.method && !verify && options.method!=='GET')return new Response(null,{status:403});
    const token=verify?selection.current:++selection.current;
    const headers=new Headers(options?.headers);
    const revision=verify?JSON.parse(String(options?.body)).revision:undefined;
    let reply:Reply|undefined;
    if(verify){
      if(!claim||path!=='claims/'+encodeURIComponent(claim.claimId)+'/reconcile'||revision!==claim.revision)
        return new Response(null,{status:409});
      // A repeat confirmation of the same snapshot must not enqueue another lookup.
      const prior=queued.current?.claim;
      if(prior && queued.current?.scope===scope && prior.claimId===claim.claimId && prior.revision===revision && prior.stateSeq===claim.stateSeq &&
        prior.instanceId===claim.instanceId && prior.checkedAt===claim.checkedAt){
        const authorization=await window.approvalQuery?.();
        if(token!==selection.current)return new Response(null,{status:409});
        reply=authorization?.status===200 && authorization.scope===scope ? queued.current?.reply : {status:403};
      }
    }
    reply??=await window.approvalQuery?.({scope,path,...(verify?{
      key:headers.get('Idempotency-Key')??undefined,revision,
    }:{})});
    if(token!==selection.current)return new Response(null,{status:409});
    if(!reply?.status||reply.status===401||reply.status===403||reply.status===503){
      setReason(reply?.status===403||reply?.status===401?'当前财务权限已失效。':unavailable);
      setScope('');setOpen(false);
      return Response.json({},{status:403});
    }
    if(reply.status===200 && /^claims\/[\w-]+$/.test(path)){
      const row=reply.body as Claim | undefined;
      if(!row || path!=='claims/'+row.claimId)return new Response(null,{status:409});
      setClaim(row);
    }
    if(verify && claim && [200,202].includes(reply.status) && (reply.body as {state?:unknown})?.state==='QUEUED')
      queued.current={scope,claim,reply};
    return Response.json(reply.body??{},{status:reply.status});
  }
  async function source(kind:'work'|'invoice',id:string){
    if(!claim||!trace.current||trace.current.open||id!==(kind==='invoice'?claim.invoiceId:claim.workId))return;
    setSourceSummary('正在读取来源…');
    trace.current.showModal();
    const pending=request(kind==='invoice'?'invoices/'+encodeURIComponent(id)+'/trace':'works/'+encodeURIComponent(id));
    const token=selection.current;
    try{
      const response=await pending;
      if(!response.ok)throw Error();
      const result=await response.json();
      if(token!==selection.current)return;
      if(kind==='invoice'){
        if(result.claimId!==claim.claimId || result.workId!==claim.workId || result.stateSeq!==claim.stateSeq ||
          !result.itemId || ('itemId' in claim && result.itemId!==claim.itemId))throw Error();
        setSourceSummary('原票 '+id+' · 事项 '+result.workId+' · 票项 '+result.itemId);
      }else{
        if(String(result.work?.workId)!==claim.workId||!Array.isArray(result.items))throw Error();
        setSourceSummary('持续事项 '+result.work.workId+' · 版本 '+result.work.revision+' · 共 '+result.items.length+' 项');
      }
    }catch{if(token===selection.current)setSourceSummary('来源不可用，请检查权限和原申请版本。');}
  }
  function checkFinance(openAfterCheck:boolean){
    setDirect(openAfterCheck);
    setScope('');setClaim(undefined);setNotice('');setReason('正在核对财务权限…');
    setCheck(value=>value+1);
  }
  const content=scope&&<>
      <p role="status">{notice}</p>
      <DesktopFinance key={ledger} scope={scope} roles={['finance']} request={request} confirmReconcile={confirmReconcile} openSource={source}/>
      <dialog ref={trace} className="desktop-locations" aria-label="原单来源"
        onClose={()=>{selection.current++;setSourceSummary('');}}>
        <h2>原单来源</h2>
        <p role="status">{sourceSummary}</p>
        <button type="button" onClick={()=>trace.current?.close()}>返回原单</button>
      </dialog>
      <dialog ref={confirmation} className="desktop-locations" aria-label="核验原单"
        onCancel={event=>{event.preventDefault();finish(false);}}>
        <h2>核验原单</h2>
        {claim&&<p>{claim.claimId} · v{claim.revision} · {claim.instanceId??'实例待核对'} · ¥{(claim.amountMinor/100).toFixed(2)}</p>}
        <p>是否向审批平台查询这笔申请的最新状态？</p>
        <div>
          <button onClick={()=>finish(false)}>取消核验</button>
          <button onClick={()=>finish(true)}>确认核验</button>
        </div>
      </dialog>
  </>;
  const approvalButton=<>
    <button type="button" className={panel?'nav-item active':'nav-item'} aria-label="打开 OA 审批" title="OA 审批"
      aria-current={panel?'page':undefined} aria-haspopup={props.openPanel?undefined:'dialog'}
      disabled={!props.connected} onClick={()=>{
        if(panel){if(!scope)checkFinance(false);}
        else if(props.openPanel)props.openPanel();
        else checkFinance(true);
      }}>
      <span className="nav-glyph" aria-hidden="true"><svg viewBox="0 0 24 24">
        <rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V2h6v2m-7 9 3 3 5-6"/>
      </svg></span><span>OA 审批</span>
    </button>
    {direct&&!scope&&<small role="status">{reason}</small>}
  </>;
  return <>
    {props.approvalSlot ? createPortal(approvalButton,props.approvalSlot) : approvalButton}
    <LocationPicker {...props} approvalReason={reason} onShow={()=>{if(!panel)checkFinance(false)}}
      entries={scope?{oa:()=>{if(!panel){setNotice('');setOpen(true)}}}:undefined}/>
    {panel?createPortal(<section className="approval-page" aria-label="团队审批台账">
      <header><h1>OA 审批</h1><button onClick={props.closePanel}>返回工作台</button></header>
      {content||<p role="status">{props.connected?reason:'已断开连接。'}</p>}
    </section>,panel):scope&&open&&<dialog ref={dialog} className="approval-browser" aria-label="团队审批台账" onClose={event=>{
      if(event.target===event.currentTarget)setOpen(false);
    }}>
      <button onClick={()=>dialog.current?.close()}>返回工作台</button>
      {content}
    </dialog>}
  </>;
}
