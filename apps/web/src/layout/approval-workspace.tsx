import {useEffect,useState} from 'react';
import {WebFinance} from '../routes/b/oa/finance';
import {ApplicantClaim} from '../routes/c/oa/claim';
import {MobileClaim} from '../routes/mobile/oa/claim';
import type {Surface} from '../navigation/entries';

type Props={scope:string;workspaceId:string;csrf:string;roles:string[];surface:Surface};
type Row={sessionId?:string;claimId:string;purpose:string;provider:'feishu'|'dingtalk'};

export default function ApprovalWorkspace({scope,workspaceId,csrf,roles,surface}:Props){
  const [session,setSession]=useState<string>();
  const [rows,setRows]=useState<Row[]>([]);
  const [cursor,setCursor]=useState(''),[next,setNext]=useState<string>();
  const [notice,setNotice]=useState('');
  const [source,setSource]=useState<{kind:'invoice'|'work';id:string}>();
  const base='/api/v2/workspaces/'+encodeURIComponent(workspaceId);
  const finance=surface==='b';
  useEffect(()=>{
    const controller=new AbortController();
    setNotice('');setRows([]);setNext(undefined);
    if(!source&&(finance||session))return;
    const path=source?.kind==='work'?'/api/v1/works/'+encodeURIComponent(source.id):
      source?base+'/invoices/'+encodeURIComponent(source.id)+'/trace':
      base+'/oa/claims'+(cursor?'?cursor='+encodeURIComponent(cursor):'');
    fetch(path,{cache:'no-store',signal:AbortSignal.any([controller.signal,AbortSignal.timeout(15000)])})
      .then(async response=>{
        if(!response.ok)throw Error();
        const data=await response.json();
        if(controller.signal.aborted)return;
        if(source){
          if(source.kind==='work'){
            if(String(data.work.workId)!==source.id)throw Error();
            setNotice('持续事项 '+source.id+' · 版本 '+data.work.revision+' · 共 '+data.items.length+' 项');
            return;
          }
          setNotice('原票 '+source.id+' · 事项 '+(data.workId??'待核对')+' · 票项 '+(data.itemId??'待核对'));
          return;
        }
        const items=data.items.filter((row:Row)=>row.sessionId);
        setRows(items);setNext(data.next);
        if(!items.length)setNotice('本页暂无可查看的申请。');
      }).catch(()=>{if(!controller.signal.aborted)setNotice('无法读取记录，请核对当前权限后重试。');});
    return ()=>controller.abort();
  },[source,session,base,finance,cursor]);
  const common={scope,workspaceId,csrf};
  const Claim=surface==='mobile'?MobileClaim:ApplicantClaim;
  if(source)return <section><p role="status">{notice||'正在查找来源…'}</p>
    <button onClick={()=>setSource(undefined)}>返回审批</button></section>;
  if(finance)return <WebFinance {...common} roles={roles} openSource={(kind,id)=>setSource({kind,id})}/>;
  return <section className={session?undefined:'oa-ledger'}>
    {session?<><button onClick={()=>setSession(undefined)}>返回申请列表</button>
      <Claim {...common} sessionId={session} openOriginal={id=>setSource({kind:'invoice',id})}/></>:
      <><p role="status">{notice}</p>
        <ul className="oa-rows">{rows.map(row=><li key={row.claimId}>
          <button onClick={()=>setSession(row.sessionId)}>{row.purpose} · {row.provider==='feishu'?'飞书':'钉钉'}</button>
        </li>)}</ul>
        {cursor&&<button onClick={()=>setCursor('')}>回到首页</button>}
        {next&&<button onClick={()=>setCursor(next)}>下一页</button>}</>}
  </section>;
}
