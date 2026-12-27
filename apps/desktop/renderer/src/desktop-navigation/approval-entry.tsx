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
  useEffect(()=>{
    let active=true,timer:number|undefined;
    if(props.connected)void window.approvalQuery?.().then(reply=>{
      if(!active||reply.status!==200||!reply.scope)return;
      setScope(reply.scope);
      if(reply.expiresAt)timer=window.setTimeout(()=>{setOpen(false);setScope('');},
        Math.min(2147483647,Math.max(0,Date.parse(reply.expiresAt)-Date.now())));
    }).catch(()=>{});
    return ()=>{active=false;window.clearTimeout(timer);};
  },[props.connected]);
  useEffect(()=>{if(open)dialog.current?.showModal();},[open]);

  async function request(path:string,options?:RequestInit){
    const headers=new Headers(options?.headers);
    const reply=await window.approvalQuery?.({scope,path,...(options?.method==='POST'?{
      key:headers.get('Idempotency-Key')??undefined,revision:JSON.parse(String(options.body)).revision,
    }:{})});
    if(!reply?.status||reply.status===401||reply.status===403){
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
    <LocationPicker {...props} entries={scope?{oa:()=>{setNotice('');setOpen(true);}}:undefined}/>
    {scope&&open&&<dialog ref={dialog} aria-label="团队审批台账" onClose={()=>setOpen(false)}
      style={{width:'min(94vw,900px)',maxHeight:'88vh',border:0,borderRadius:16}}>
      <button onClick={()=>dialog.current?.close()}>返回工作台</button>
      <p role="status">{notice}</p>
      <DesktopFinance scope={scope} roles={['finance']} request={request} openSource={source}/>
    </dialog>}
  </>;
}
