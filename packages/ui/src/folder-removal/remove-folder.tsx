import {useEffect,useRef,useState} from 'react';

type Folder={id:number;name:string;rev:number;sessionCount:number};
type Progress={operationId:string;state:'pending'|'done'|'failed';remaining:number};
export type RemovalPort={
  folder:Folder;scope:string;
  confirmRemoval(key:string):Promise<string>;
  progress(id:string,signal:AbortSignal):Promise<Progress>;
  invalidate(folderId:number):void;
};

export function RemoveFolder(props:RemovalPort){
  return <Dialog key={JSON.stringify([props.scope,props.folder.id,props.folder.rev])} {...props}/>;
}

function Dialog({folder,confirmRemoval,progress,invalidate}:RemovalPort){
  const modal=useRef<HTMLDialogElement>(null);
  const trigger=useRef<HTMLButtonElement>(null);
  const [operation,record]=useState('');
  const [status,show]=useState<Progress>();
  const [open,toggle]=useState(false),[busy,wait]=useState(false);
  const [message,report]=useState('');
  const original=useRef<string|null>(null);
  const submitting=useRef(false);
  useEffect(()=>{
    if(!operation||!open)return;
    const controller=new AbortController();
    let timer:ReturnType<typeof setTimeout>|undefined;
    async function refresh(){
      try{
        const value=await progress(operation,controller.signal);
        if(controller.signal.aborted)return;
        if(value.operationId!==operation)throw Error('unrelated operation');
        show(value);report('');
        if(value.state==='pending')timer=setTimeout(refresh,1000);
      }catch{
        if(!controller.signal.aborted){show(undefined);report('清理状态不可用，请重新打开核对。');}
      }
    }
    void refresh();
    return ()=>{controller.abort();clearTimeout(timer);};
  },[operation,open,progress]);
  async function submit(){
    if(submitting.current||operation)return;
    submitting.current=true;wait(true);report('');
    original.current??=crypto.randomUUID();
    try{
      const operationId=await confirmRemoval(original.current);
      record(operationId);invalidate(folder.id);
    }catch(error){
      if(typeof error==='number'&&error>=400&&error<500){
        original.current=null;report('目录或权限已变化，请刷新列表。');
      }else report('结果待核对。请用原操作查询。');
    }finally{wait(false);submitting.current=false;}
  }
  return <>
    <button ref={trigger} onClick={()=>{modal.current?.showModal();toggle(true);}}>
      {operation?'查看清理进度':'删除文件夹'}</button>
    <dialog ref={modal} aria-label="删除与清理" onClose={()=>{toggle(false);trigger.current?.focus();}}>
      <h3>{folder.name}</h3>
      {operation?<p role="status">文件夹已失效。清理号 {operation}</p>:<>
        <p>将移除 {folder.sessionCount} 个会话的访问权限。业务原件和正式申请记录保留。</p>
        <button type="button" disabled={busy} onClick={()=>void submit()}>{original.current?'核对原操作':'确认删除'}</button>
      </>}
      {status&&<p role="status">{{pending:'清理中',done:'清理完成',failed:'清理失败，原目录仍不可见'}[status.state]} · 剩余 {status.remaining} 项</p>}
      {message&&<p role="alert">{message}</p>}
      <button onClick={()=>modal.current?.close()}>关闭</button>
    </dialog>
  </>;
}
