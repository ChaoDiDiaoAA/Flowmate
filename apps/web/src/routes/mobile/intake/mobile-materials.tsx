import {PendingFileSelection} from './file-selection';
import {readAssignedTodo} from '../../../inbox/assigned-works';
import {useContext,useEffect,useRef,useState} from 'react';
import {z} from 'zod';
import {MaterialIntake,type Material} from '../../../materials/material-intake';
import {EvidenceReader} from '../../../evidence/reader';
import {OperationKey} from '../../../../../../packages/contracts/src/operation-envelope';
import './mobile-materials.css';

type Document=Material['document'];
type Props={scope:string;workspaceId?:string;csrf:string;detail:Awaited<ReturnType<typeof readAssignedTodo>>;onRegistered(document:Document):void};
const receipt=z.object({invoiceId:OperationKey,documentVersion:z.number().int().positive().safe(),state:z.literal('registered')});

export default function MobileMaterials({scope,workspaceId,csrf,detail,onRegistered}:Props){
  const {todoId,workId,itemId,revision}=detail.todo;
  const container=useRef<HTMLDivElement>(null);
  const selection=useContext(PendingFileSelection);
  useEffect(()=>{
    if(!selection)return;
    selection.current={
      open:()=>!!container.current?.querySelector('.material-intake dialog[open]'),
      async verify(signal){
        try{
          const next=await readAssignedTodo(todoId,signal);
          return next.todo.workId===workId && next.todo.itemId===itemId && next.todo.revision===revision &&
            next.todo.state==='open' && next.document.id===detail.document.id && next.document.version===detail.document.version;
        }catch{return false}
      },
    };
    return ()=>{selection.current=null};
  },[selection,todoId,workId,itemId,revision,detail.document.id,detail.document.version]);
  const [preview,select]=useState<Document>();
  const [page,turnPage]=useState(1);
  const dialog=useRef<HTMLDialogElement>(null);
  const [pending,setPending]=useState(false);
  const [status,setStatus]=useState('');
  const active=useRef<AbortController|null>(null);
  const [retryKey,retry]=useState('');
  const registered=useRef(new Map<string,string>());
  function identifier(doc:Document){
    return JSON.stringify(['invoice-registration',scope,workspaceId,doc.id,doc.version]);
  }
  const sourceKey=preview?identifier(preview):'';
  useEffect(()=>{
    const revoke=()=>{active.current?.abort();closePreview();setStatus('');retry('');registered.current.clear()};
    window.addEventListener('flowmate:session-change',revoke);
    return ()=>{active.current?.abort();window.removeEventListener('flowmate:session-change',revoke)};
  },[]);
  function closePreview(){
    select(undefined);dialog.current?.close();
  }
  function show(document:Document){
    turnPage(1);select(document);
    const id=identifier(document);
    setStatus(registered.current.get(id)??'');
    try{retry(sessionStorage.getItem(id)??'')}catch{retry('')}
    dialog.current?.showModal();
  }
  async function register(){
    if(!preview||!workspaceId||active.current||registered.current.has(sourceKey))return;
    // Keep only the request ID if a file picker or navigation interrupts the receipt.
    const key=retryKey||crypto.randomUUID();
    try{sessionStorage.setItem(sourceKey,key)}
    catch{setStatus('无法保存原请求号，尚未登记。请检查浏览器设置。');return}
    retry(key);
    const controller=new AbortController();
    active.current=controller;setPending(true);setStatus('');
    try{
      const response=await fetch('/api/v2/workspaces/'+encodeURIComponent(workspaceId)+'/invoices',{
        method:'POST',redirect:'error',cache:'no-store',
        signal:AbortSignal.any([controller.signal,AbortSignal.timeout(15000)]),
        headers:{'X-Flowmate-View':'personal','X-Flowmate-CSRF':csrf,'Idempotency-Key':key,'Content-Type':'application/json'},
        body:JSON.stringify({originalId:String(preview.id)})});
      if(controller.signal.aborted)return;
      if([401,403,404].includes(response.status)){
        closePreview();setStatus('当前材料不再可用，请返回待办核对。');return;
      }
      if(response.status===409||response.status===412){setStatus('原件已变化，请重新核对已上传版本。');return}
      if(response.status!==201)throw Error();
      const value=receipt.parse(await response.json());
      if(controller.signal.aborted)return;
      const message='已登记发票 '+value.invoiceId+' · 第 '+value.documentVersion+' 版，尚未送审。';
      registered.current.set(sourceKey,message);setStatus(message);retry('');
      try{sessionStorage.removeItem(sourceKey)}catch{ /* The same key can still recover the saved receipt. */ }
    }catch{if(!controller.signal.aborted)setStatus('登记结果待查。请使用原请求重试。')}
    finally{if(active.current===controller){active.current=null;setPending(false)}}
  }
  return <div className="mobile-materials" ref={container}>
    <MaterialIntake surface="mobile" csrf={csrf} todoId={todoId} onPreview={item=>show(item.document)}
      onRegistered={doc=>{onRegistered(doc);show(doc)}}/>
    {!preview&&status&&<p role="status">{status}</p>}
    <dialog ref={dialog} aria-label="核对原件" onCancel={event=>{event.preventDefault();if(!pending)closePreview()}}>
      {preview&&<>
        <EvidenceReader personal scope={scope} target={{document:preview,page}} turnPage={turnPage}
          onClose={()=>{if(!pending)closePreview()}}>
        {status&&<p role="status">{status}</p>}
        {workspaceId&&!registered.current.has(sourceKey)&&<div className="invoice-registration">
          <p>登记只关联当前已上传的原件，不会发起审批。</p>
          <button type="button" disabled={pending} onClick={()=>void register()}>
            {retryKey?'核对原登记请求':'登记为发票'}</button>
        </div>}
        </EvidenceReader>
      </>}
    </dialog>
  </div>;
}
