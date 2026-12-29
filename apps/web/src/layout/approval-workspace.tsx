import {useEffect,useRef,useState} from 'react';
import {z} from 'zod';
import {WebFinance} from '../routes/b/oa/finance';
import {PersonalClaimPage,sourceSchema,type ClaimSource,type ClaimAddress} from '../components/c/applicant/personal-claim';
import {ApprovalSource} from '../evidence/approval-source';
import {ApprovalOverview,LedgerRows,approvalLabels,filterApprovals,type Claim as Row} from '../../../../packages/ui/src/oa-finance/approval-ledger';
import {currentClaim,historyState} from '../../../../packages/ui/src/oa-finance/claim-state';
import {OperationKey} from '../../../../packages/contracts/src/operation-envelope';
import {approvalState} from '../../../../packages/contracts/src/oa-state';
import {useWorkspaceRead} from './use-workspace-read';
import type {Surface} from '../navigation/entries';

type Props={scope:string;workspaceId:string;csrf:string;roles:string[];surface:Surface;review():void};
const positive=z.number().int().positive().safe();
const rowSchema=z.object({
  sessionId:OperationKey.optional(),claimId:OperationKey,revision:positive,stateSeq:z.number().int().nonnegative().safe(),
  invoiceId:OperationKey,workId:OperationKey,state:approvalState,provider:sourceSchema.shape.provider,
  purpose:z.string(),amountMinor:positive,instanceId:z.string().nullish().transform(value=>value??undefined),
  checkedAt:z.string().nullish().transform(value=>value??undefined),
});
const list=z.object({items:z.array(rowSchema),next:OperationKey.nullish()});
const details=rowSchema.extend({history:z.array(z.object({seq:positive,revision:positive,action:approvalState,source:z.string()}))});
const sources=z.object({items:z.array(sourceSchema),next:z.string().min(1).max(150).nullish()});

function SessionHistory({base,link,personal,close}:{base:string;link:ClaimAddress;personal:boolean;close():void}){
  const dialog=useRef<HTMLDialogElement>(null);
  useEffect(()=>dialog.current?.showModal(),[]);
  const {data,notice}=useWorkspaceRead(base+'/oa/claims/'+encodeURIComponent(link.claimId),details,personal);
  const verified=data&&data.claimId===link.claimId&&data.sessionId===link.sessionId&&currentClaim(data);
  return <dialog ref={dialog} onClose={close} aria-label="审批会话">
    <header><h2>会话 {link.sessionId}</h2><button onClick={()=>dialog.current?.close()}>返回审批</button></header>
    {notice}
    {data&&(verified?<><h3>{data.purpose}</h3><p>{data.claimId} · v{data.revision}</p>
      <ol>{data.history.map(event=><li key={event.seq}>v{event.revision} · {approvalLabels[historyState(event,data)]} · 序号 {event.seq}</li>)}</ol>
      {!data.history.length&&<p>暂无流转记录。</p>}</>:<p role="alert">申请与会话不匹配。</p>)}
  </dialog>;
}

function SourcePicker({base,choose}:{base:string;choose(item:ClaimSource):void}){
  const [selected,setSelected]=useState<ClaimSource>();
  const [cursor,setCursor]=useState('');
  const {data,notice}=useWorkspaceRead(base+'/oa/drafts/sources'+(cursor?'?cursor='+encodeURIComponent(cursor):''),sources,true);
  return <section className="fm-task">
    <h2>选择可报销的票据</h2>
    <p>只列出本人已确认处置且尚未关联申请的费用。</p>
    {notice}
    {data&&!data.items.length&&<p>没有可新建申请的已复核票据。请先核对原件和平台授权。</p>}
    {data?.items.map(item=><button className="task-row" key={JSON.stringify([item.workId,item.dispositionRequestId])} aria-pressed={selected===item} onClick={()=>setSelected(item)}>
      <span>原票 {item.invoiceId}<small>事项 {item.workId} · 票项 {item.itemId}</small></span>
      <span>{item.provider==='feishu'?'飞书':'钉钉'} ›</span></button>)}
    {cursor&&<button onClick={()=>setCursor('')}>回到首页</button>}
    {data?.next&&<button onClick={()=>setCursor(data.next!)}>下一页</button>}
    <footer className="task-actions"><button disabled={!selected||!data?.items.includes(selected)}
      onClick={()=>{if(selected&&data?.items.includes(selected))choose(selected)}}>填写申请</button></footer>
  </section>;
}

function ApplicantLedger({base,mobile,provider,setProvider,cursor,setCursor,filter,setFilter,create,open,review,prior}:{
  base:string;mobile:boolean;provider:string;setProvider(value:string):void;cursor:string;setCursor(value:string):void;
  filter:string;setFilter(value:string):void;create():void;open(row:Row):void;review():void;prior?:string;
}){
  const params=new URLSearchParams();
  if(provider)params.set('provider',provider);
  if(cursor)params.set('cursor',cursor);
  const {data,notice,retry}=useWorkspaceRead(base+'/oa/claims'+(params.size?'?'+params:''),list,true);
  const panel=useRef<HTMLElement>(null);
  const restore=useRef(prior);
  useEffect(()=>{
    if(!data||!restore.current)return;
    Array.from(panel.current?.querySelectorAll<HTMLButtonElement>('[data-claim]')??[])
      .find(btn=>btn.dataset.claim===restore.current)?.focus();
    restore.current=undefined;
  },[data]);
  const items=data?.items.filter(row=>row.sessionId)??[];
  if(items.some(row=>!currentClaim(row)||provider&&row.provider!==provider))return <p role="alert">申请与当前平台不匹配。</p>;
  const visible=filterApprovals(items,filter);
  return <section className="oa-ledger" ref={panel}>
    <ApprovalOverview personal mobile={mobile} items={items} filter={filter} select={setFilter} busy={!data} refresh={retry}>
      <button onClick={review}>发票复核</button>
      <button className="oa-primary" onClick={create}>＋ 新申请</button>
    </ApprovalOverview>
    <nav aria-label="审批平台">{[['','全部'],['feishu','飞书'],['dingtalk','钉钉']].map(([id,label])=>
      <button key={id} aria-pressed={provider===id} onClick={()=>{setCursor('');setFilter('');setProvider(id!);}}>{label}</button>)}</nav>
    {notice}
    {data&&!visible.length&&<p role="status">本页暂无可查看的申请。</p>}
    <LedgerRows personal items={visible} open={open}/>
    {cursor&&<button onClick={()=>setCursor('')}>回到首页</button>}
    {data?.next&&<button onClick={()=>setCursor(data.next!)}>下一页</button>}
  </section>;
}

export default function ApprovalWorkspace({scope,workspaceId,csrf,roles,surface,review}:Props){
  const [provider,setProvider]=useState('');
  const [cursor,setCursor]=useState('');
  const [filter,setFilter]=useState('');
  const [creating,create]=useState(false);
  const [source,select]=useState<ClaimSource>();
  const [claim,open]=useState<ClaimAddress|undefined>(()=>{
    const saved=history.state?.mobileClaim;
    if(surface==='mobile'&&saved?.scope===scope&&saved.workspaceId===workspaceId&&
      OperationKey.safeParse(saved.claimId).success&&OperationKey.safeParse(saved.sessionId).success)
      return {claimId:saved.claimId,sessionId:saved.sessionId};
  });
  const [original,showOriginal]=useState<string>();
  const [link,openSession]=useState<ClaimAddress>();
  const [denied,deny]=useState(false);
  const prior=useRef<string|undefined>(undefined);
  const createDialog=useRef<HTMLDialogElement>(null);
  useEffect(()=>{if(creating)createDialog.current?.showModal()},[creating]);
  const base='/api/v2/workspaces/'+encodeURIComponent(workspaceId);
  const common={scope,workspaceId,csrf,roles,openSession};
  const personal=surface!=='b';
  function back(){
    if(surface==='mobile')history.replaceState({...history.state,mobileClaim:null},'');
    open(undefined);select(undefined);create(false);showOriginal(undefined);openSession(undefined);
  }
  function openClaim(claimId:string,sessionId:string){
    if(surface==='mobile')history.replaceState({...history.state,mobileClaim:{scope,workspaceId,claimId,sessionId}},'');
    prior.current=claimId;
    open({claimId,sessionId});select(undefined);create(false);
  }
  if(denied)return <p role="alert">申请权限已失效。</p>;
  const editor=<PersonalClaimPage {...common} mobile={surface==='mobile'} claim={claim} source={source}
    onCreated={openClaim} openOriginal={showOriginal} onRevoked={()=>{back();deny(true)}}/>;
  return <div className="approval-workspace">
    {!personal&&<WebFinance {...common}/>}
    {personal&&claim&&<><button onClick={back}>返回申请列表</button>{editor}</>}
    {personal&&!claim&&<ApplicantLedger mobile={surface==='mobile'} {...{base,provider,setProvider,cursor,setCursor,filter,setFilter,review}} prior={prior.current}
        create={()=>create(true)} open={row=>{if(row.sessionId)openClaim(row.claimId,row.sessionId)}}/>}
    {creating&&<dialog ref={createDialog} aria-label="新建报销申请" onClose={back}>
      <header><strong>本人费用</strong><button onClick={()=>createDialog.current?.close()}>取消</button></header>
      {source?editor:<SourcePicker base={base} choose={select}/>}
    </dialog>}
    {original&&<ApprovalSource personal source={{kind:'invoice',id:original}} base={base} scope={scope} close={()=>showOriginal(undefined)}/>}
    {link&&<SessionHistory base={base} link={link} personal={personal} close={()=>openSession(undefined)}/>}
  </div>;
}
