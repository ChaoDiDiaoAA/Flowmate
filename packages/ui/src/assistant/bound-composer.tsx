import {useEffect,useRef,useState} from 'react';
import './bound-composer.css';

export type Address={folderId:number;sessionId:number};
export type Accepted={sessionId:number;inputId:number;runId:number};
type Frame=Address&{sequence:number;runId:number;kind:'delta'|'done'|'tool';text:string};
export type AssistantPort={
  send(address:Address,key:string,text:string,signal:AbortSignal):Promise<Accepted>;
  query(address:Address,key:string,signal:AbortSignal):Promise<Accepted|null>;
  subscribe(address:Address,run:number,after:number,signal:AbortSignal):AsyncIterable<Frame>;
};
type Turn={question:string;reply:string;tools:string[];key:string;receipt?:Accepted;after:number;done:boolean;sends:number;duplicates:number};
type Thread={draft:string;turns:Turn[];expanded:boolean;notice:string};
const blank=():Thread=>({draft:'',turns:[],expanded:false,notice:''});
const unavailable=(error:unknown)=>['401','403','404'].includes(error instanceof Error?error.message:String(error));

export function BoundComposer({address,scope,port}:{address:Address|null;scope:string;port:AssistantPort}){
  if(!address)return <p>请先在工作区打开会话。</p>;
  return <ScopedThreads key={scope} address={address} port={port}/>;
}

function ScopedThreads({address,port}:{address:Address;port:AssistantPort}){
  const threads=useRef(new Map<string,Thread>());
  const key=JSON.stringify([address.folderId,address.sessionId]);
  return <ThreadView key={key} identity={key} threads={threads.current} address={address} port={port}/>;
}

function ThreadView({identity,threads,address,port}:{identity:string;threads:Map<string,Thread>;address:Address;port:AssistantPort}){
  const thread=useRef<Thread>(threads.get(identity)??blank());
  const [,redraw]=useState(0);
  const controller=useRef<AbortController|null>(null);
  const resume=useRef<HTMLDialogElement>(null);
  const [waiting,setWaiting]=useState(false);
  const [denied,setDenied]=useState(false);
  function render(){
    threads.set(identity,thread.current);
    redraw(value=>value+1);
  }
  const current=thread.current;
  const last=current.turns.at(-1);
  async function follow(turn:Turn,send:boolean){
    if(controller.current||denied)return;
    const request=new AbortController(),signal=request.signal;
    controller.current=request;
    setWaiting(true);current.notice='';
    try{
      if(!turn.receipt){
        if(send)turn.sends++;
        const receipt=send?await port.send(address,turn.key,turn.question,signal):await port.query(address,turn.key,signal);
        if(signal.aborted)return;
        if(!receipt||receipt.sessionId!==address.sessionId)throw Error('unknown');
        turn.receipt=receipt;
        render();
      }
      const {runId}=turn.receipt;
      for await(const event of port.subscribe(address,runId,turn.after,signal)){
        if(signal.aborted)return;
        if(event.sessionId!==address.sessionId||event.folderId!==address.folderId||event.runId!==runId)throw Error('unknown');
        if(event.sequence<=turn.after){turn.duplicates++;continue;}
        if(event.sequence!==turn.after+1)break;
        turn.after=event.sequence;
        if(event.kind==='tool')turn.tools.push(event.text);
        else turn.reply+=event.text;
        if(event.kind==='done')turn.done=true;
        render();
        if(turn.done)break;
      }
      if(!turn.done&&!signal.aborted){
        const saved=await port.query(address,turn.key,signal);
        if(signal.aborted)return;
        if(!saved||saved.sessionId!==address.sessionId||saved.runId!==runId||saved.inputId!==turn.receipt.inputId)throw Error('unknown');
        current.notice='回复尚未完整，请继续读取原运行。';
      }
    }catch(error){
      if(signal.aborted)return;
      if(unavailable(error)){
        threads.delete(identity);thread.current=blank();
        setDenied(true);return;
      }
      current.notice='结果尚未核实，请查原请求。';
    }finally{
      if(controller.current===request){
        controller.current=null;setWaiting(false);
        if(!signal.aborted&&thread.current===current)render();
      }
    }
  }
  useEffect(()=>{
    if(last&&!last.done)void follow(last,false);
    return ()=>{controller.current?.abort();controller.current=null;};
  },[identity]);
  if(denied)return <p role="alert">会话不可用，请重新选择。</p>;
  return <section className="bound-composer" aria-label={'会话 S'+address.sessionId}>
    <h3>会话 S{address.sessionId}</h3>
    {current.turns.map(turn=><article key={turn.key}>
      <p>{turn.question}</p>
      <p>{turn.reply||(turn.receipt?'已受理，等待读取回复。':'正在核对受理结果。')}</p>
      {!!turn.tools.length&&<details open={current.expanded} onToggle={e=>{current.expanded=e.currentTarget.open;}}>
        <summary>工具核验</summary>{turn.tools.map((value,i)=><p key={i}>{value}</p>)}
      </details>}
    </article>)}
    <p role="status">{current.notice}</p>
    {last&&!last.done&&!waiting&&<>
      <button type="button" onClick={()=>{
        if(last.receipt)resume.current?.showModal();
        else void follow(last,false);
      }}>{last.receipt?'继续接收回答':'查原请求'}</button>
      {last.receipt&&<dialog className="resume-answer" aria-label="继续接收回答" ref={resume} closedby="any">
        <span>正在重连</span>
        <button type="button" aria-label="关闭重连窗口" onClick={()=>resume.current?.close()}>×</button>
        <h3>继续接收回答</h3>
        <p>沿用上次输入编号与最后事件序号，恢复后仅补齐缺失消息。</p>
        <dl>
          <div><dt>会话</dt><dd>S{address.sessionId}</dd></div>
          <div><dt>发送次数</dt><dd>{last.sends} 次</dd></div>
          <div><dt>重复消息</dt><dd>{last.duplicates} 条</dd></div>
        </dl>
        <footer>
          <button type="button" onClick={()=>resume.current?.close()}>关闭</button>
          <button type="button" onClick={()=>{resume.current?.close();void follow(last,false);}}>查回回答</button>
        </footer>
      </dialog>}
    </>}
    <form onSubmit={event=>{
      event.preventDefault();
      if(!current.draft.trim()||controller.current||last&&!last.done)return;
      const turn={key:crypto.randomUUID(),question:current.draft,reply:'',tools:[],after:0,done:false,sends:0,duplicates:0};
      current.turns.push(turn);current.draft='';render();void follow(turn,true);
    }}>
      <button type="button" className="assistant-example" disabled={!!current.draft} onClick={event=>{
        current.draft='请列出当前会话中待补的材料、对应原件和下一步操作。';
        render();
        event.currentTarget.form?.querySelector('textarea')?.focus();
      }}>填入示例</button>
      <label>消息<textarea aria-label="消息" value={current.draft} rows={3} maxLength={22000} placeholder="输入问题"
        onKeyDown={event=>{
          if(event.key!=='Enter'||event.shiftKey||event.nativeEvent.isComposing||event.repeat||!matchMedia('(pointer:fine)').matches)return;
          event.preventDefault();
          event.currentTarget.form?.requestSubmit();
        }}
        onChange={event=>{current.draft=event.target.value;render();}}/></label>
      <button type="submit" aria-label="发送" disabled={waiting||!current.draft.trim()||!!last&&!last.done}>发送</button>
    </form>
  </section>;
}
