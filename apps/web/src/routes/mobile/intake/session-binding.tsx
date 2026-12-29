import {useEffect,useRef,useState} from 'react';
import {folderClient} from '../../../folders/folder-panel';
import {folderSessionClient} from '../../../sessions/client';
import type {Material} from '../../../materials/material-intake';

type Address={folderId:number;sessionId:number};
export type SessionTarget={session?:Address;onSession?(value:Address):void};
type Props=SessionTarget & {csrf:string;material:Material;close():void};
type Details=Awaited<ReturnType<ReturnType<typeof folderSessionClient>['detail']>>;

export function SessionBinding({session,onSession,csrf,material,close}:Props){
  const dialog=useRef<HTMLDialogElement>(null);
  const [folders,setFolders]=useState<{id:number;name:string}[]>([]);
  const [folderId,setFolder]=useState(session?.folderId);
  const [title,setTitle]=useState(material.name.slice(0,120));
  const [detail,setDetail]=useState<Details>();
  const [notice,setNotice]=useState('正在核对权限…');
  const [busy,setBusy]=useState(false);
  const [receipt,setReceipt]=useState<Address>();
  const [retryKey,setRetryKey]=useState('');
  const lifetime=useRef<AbortController|null>(null);
  const {document}=material;
  const matches=(value:Details)=>value.documents?.some(doc=>doc.id===document.id&&doc.version===document.version);
  useEffect(()=>{
    const controller=new AbortController();
    lifetime.current=controller;
    const signal=AbortSignal.any([controller.signal,AbortSignal.timeout(10000)]);
    const modal=dialog.current!;
    modal.showModal();
    void (async()=>{
      try{
        if(session){
          const value=await folderSessionClient(session.folderId,csrf).detail(session.sessionId,signal);
          if(controller.signal.aborted)return;
          if(value.session.archived){setNotice('会话已归档，无法关联。');return}
          if(matches(value))setReceipt(session);
          setDetail(value);setNotice('');
        }else{
          const list=await folderClient(csrf).list(signal);
          if(controller.signal.aborted)return;
          setFolders(list);setFolder(list[0]?.id);
          setNotice(list.length?'':'请先在工作区创建文件夹。');
        }
      }catch{if(!controller.signal.aborted)setNotice('暂时无法读取会话或工作区，请关闭后重试。')}
    })();
    return ()=>{controller.abort();modal.close()};
  },[csrf,session?.folderId,session?.sessionId,document.id,document.version]);
  async function confirm(){
    const controller=lifetime.current;
    if(!controller||busy||!folderId||receipt||(!session&&!title.trim())||(session&&!detail))return;
    setBusy(true);
    const key=retryKey||crypto.randomUUID();
    const client=folderSessionClient(folderId,csrf);
    try{
      const created=await client.write(detail?{kind:'change',item:detail.session,body:{document}}:
        {kind:'create',body:{title:title.trim(),document}},key);
      const sessionId=session?.sessionId??created;
      if(!sessionId)throw Error('unknown');
      const value=await client.detail(sessionId,AbortSignal.any([controller.signal,AbortSignal.timeout(10000)]));
      if(controller.signal.aborted)return;
      if(!matches(value))throw Error('unknown');
      setReceipt({folderId,sessionId});setNotice('');
    }catch(error){
      if(controller.signal.aborted)return;
      const code=error instanceof Error?error.message:'';
      if(['401','403','404','409','412','422'].includes(code)){
        setDetail(undefined);setFolder(undefined);setNotice('会话、原件或权限已变化，请返回重新核对。');
      }else{
        setRetryKey(key);setNotice('结果待核对，请按原请求重试。');
      }
    }finally{if(!controller.signal.aborted)setBusy(false)}
  }
  const heading=session?'关联'+material.name+'？':'新建对话';
  let action=session?'确认关联':'创建对话';
  if(retryKey)action='按原请求重试';
  if(busy)action='正在核对…';
  return <dialog ref={dialog} aria-label={session?'绑定资料':'新建对话'} onCancel={event=>{event.preventDefault();if(!busy)close()}}>
    <header><strong>{session?'绑定资料':'工作区'}</strong><button disabled={busy} aria-label="关闭窗口" onClick={close}>×</button></header>
    <h2>{receipt?'资料已关联':heading}</h2>
    {receipt?<p role="status">会话 S{receipt.sessionId} · {material.name}</p>:<>
      {detail&&<p>仅为当前会话「{detail.session.title}」选择资料，不扩大访问权限。</p>}
      {!session&&folders.length>0&&<fieldset disabled={busy||!!retryKey||!folderId}>
        <label>工作区<select value={folderId??''} onChange={event=>setFolder(Number(event.target.value))}>
          {folders.map(folder=><option key={folder.id} value={folder.id}>{folder.name}</option>)}
        </select></label>
        <label>会话名称<input maxLength={120} value={title} onChange={event=>setTitle(event.target.value)}/></label>
      </fieldset>}
      <p>关联票据 · {material.name}</p>
    </>}
    <p>原件 {document.id} · {document.version}</p>
    {notice&&<p role="status">{notice}</p>}
    <footer>
      <button disabled={busy} onClick={close}>{receipt?'完成':'取消'}</button>
      {receipt&&onSession&&<button className="primary" onClick={()=>onSession(receipt)}>打开会话</button>}
      {!receipt&&<button className="primary" disabled={busy||!folderId||(session?!detail:!title.trim())} onClick={confirm}>
        {action}</button>}
    </footer>
  </dialog>;
}
