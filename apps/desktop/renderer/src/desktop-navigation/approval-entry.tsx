import {useEffect,useRef,useState,type ComponentProps} from 'react';
import {LocationPicker} from './location-picker';
import {DesktopFinance} from '../oa/finance';

type Reply={status:number;scope?:string;expiresAt?:string;body?:unknown};
declare global {
  interface Window {
    approvalQuery?:(query?:{scope:string;path:string;revision?:number;key?:string})=>Promise<Reply>;
  }
}

type Position=ComponentProps<typeof LocationPicker>;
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
  const decide=useRef<((approved:boolean)=>void)|null>(null);
  const [ledger,setLedger]=useState(0);
  const [check,setCheck]=useState(0);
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
      if(reply.expiresAt)timer=window.setTimeout(()=>{
        setOpen(false);setScope('');setReason('财务权限已过期，请重新连接。');
      },
        Math.min(2147483647,Math.max(0,Date.parse(reply.expiresAt)-Date.now())));
    }).catch(()=>{if(active)setReason(unavailable);});
    return ()=>{active=false;window.clearTimeout(timer);};
  },[props.connected,check]);
  useEffect(()=>{
    if(open)dialog.current?.showModal();
    return ()=>{decide.current?.(false);decide.current=null;};
  },[open]);

  function finish(approved:boolean){
    const resolve=decide.current;
    if(!resolve)return;
    decide.current=null;
    confirmation.current?.close();
    if(!approved){
      // End this ledger attempt without presenting cancellation as a lost receipt.
      setLedger(value=>value+1);
      setNotice('已取消核验，未提交请求。');
    }
    resolve(approved);
  }

  async function request(path:string,options?:RequestInit){
    if(options?.method==='POST'){
      if(decide.current||!confirmation.current)return new Response(null,{status:409});
      setNotice('');
      confirmation.current.showModal();
      const approved=await new Promise<boolean>(resolve=>{decide.current=resolve;});
      if(!approved||!dialog.current?.open)return new Response(null,{status:409});
    }
    const headers=new Headers(options?.headers);
    const reply=await window.approvalQuery?.({scope,path,...(options?.method==='POST'?{
      key:headers.get('Idempotency-Key')??undefined,revision:JSON.parse(String(options.body)).revision,
    }:{})});
    if(!reply?.status||reply.status===401||reply.status===403||reply.status===503){
      setReason(reply?.status===403||reply?.status===401?'当前财务权限已失效。':unavailable);
      setScope('');setOpen(false);
      return Response.json({},{status:403});
    }
    return Response.json(reply.body??{},{status:reply.status});
  }
  async function source(kind:'work'|'invoice',id:string){
    setNotice('正在读取来源…');
    try{
      const response=await request(kind==='invoice'?'invoices/'+encodeURIComponent(id)+'/trace':'works/'+encodeURIComponent(id));
      if(!response.ok)throw Error();
      const result=await response.json();
      setNotice(kind==='invoice'?'原票 '+id+' · 事项 '+(result.workId??'待核对'):
        '持续事项 '+result.work.workId+' · 版本 '+result.work.revision+' · 共 '+result.items.length+' 项');
    }catch{setNotice('来源不可用，请检查权限。');}
  }
  return <>
    <LocationPicker {...props} approvalReason={reason} onShow={()=>{
      setScope('');setReason('正在核对财务权限…');setCheck(value=>value+1);
    }} entries={scope?{oa:()=>{setNotice('');setOpen(true);}}:undefined}/>
    {scope&&open&&<dialog ref={dialog} aria-label="团队审批台账" onClose={event=>{
      if(event.target===event.currentTarget)setOpen(false);
    }}
      style={{width:'min(94vw,900px)',maxHeight:'88vh',border:0,borderRadius:16}}>
      <button onClick={()=>dialog.current?.close()}>返回工作台</button>
      <p role="status">{notice}</p>
      <DesktopFinance key={ledger} scope={scope} roles={['finance']} request={request} openSource={source}/>
      <dialog ref={confirmation} className="desktop-locations" aria-label="核验原单"
        onCancel={event=>{event.preventDefault();finish(false);}}>
        <h2>核验原单</h2>
        <p>是否向审批平台查询这笔申请的最新状态？</p>
        <div>
          <button onClick={()=>finish(false)}>取消核验</button>
          <button onClick={()=>finish(true)}>确认核验</button>
        </div>
      </dialog>
    </dialog>}
  </>;
}
