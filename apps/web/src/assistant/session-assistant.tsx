import {AnswerHistory} from '../history/history';
import './answer-history.css';
import {useMemo,useRef,useState} from 'react';
import {z} from 'zod';
import {BoundComposer,type AssistantPort,type Address} from '../../../../packages/ui/src/assistant/bound-composer.tsx';

const id=z.number().int().safe().positive();
const accepted=z.object({sessionId:id,inputId:id,runId:id}).strict();
const frame=z.object({folderId:id,sessionId:id,runId:id,sequence:id,kind:z.enum(['delta','done','tool']),text:z.string().max(262144)}).strict();
function client(csrf:string):AssistantPort{
  const path=(address:Address)=>'/api/v1/me/folders/'+id.parse(address.folderId)+'/sessions/'+id.parse(address.sessionId);
  async function request(url:string,options:RequestInit){
    const result=await fetch(url,{cache:'no-store',redirect:'error',...options});
    if(!result.ok)throw Error(String(result.status));
    return result;
  }
  return {
    async send(address,key,text,signal){
      const result=await request(path(address)+'/messages',{signal:AbortSignal.any([signal,AbortSignal.timeout(15000)]),
        method:'POST',headers:{'Content-Type':'application/json','Idempotency-Key':key,'X-Flowmate-CSRF':csrf},
        body:JSON.stringify({clientMessageId:key,text})});
      return accepted.parse(await result.json());
    },
    async query(address,key,signal){
      const result=await request(path(address)+'/inputs/'+encodeURIComponent(key),{signal});
      return accepted.nullable().parse((await result.json()).accepted);
    },
    async *subscribe(address,run,after,signal){
      const response=await request(path(address)+'/runs/'+id.parse(run)+'/events?after='+after,{signal});
      if(!response.body||!response.headers.get('content-type')?.startsWith('text/event-stream'))throw Error('unknown');
      const reader=response.body.pipeThrough(new TextDecoderStream()).getReader();
      let data='';
      try{
        while(!signal.aborted){
          const chunk=await reader.read();
          if(chunk.done)break;
          data=(data+chunk.value).replaceAll('\r\n','\n');
          let end=data.indexOf('\n\n');
          while(end>=0){
            const lines=data.slice(0,end).split('\n').filter(line=>line.startsWith('data:'));
            data=data.slice(end+2);end=data.indexOf('\n\n');
            if(lines.length)yield frame.parse(JSON.parse(lines.map(line=>line.slice(5)).join('\n')));
          }
          if(data.length>2_000_000)throw Error('invalid_event');
        }
      }finally{await reader.cancel().catch(()=>{});}
    }
  };
}
export function SessionAssistant({scope,csrf,address}:{scope:string;csrf:string;address:Address|null}){
  const port=useMemo(()=>client(csrf),[csrf]);
  return <>
    {address&&<SavedAnswers key={JSON.stringify([scope,address.folderId,address.sessionId])} scope={scope} address={address}/>}
    <BoundComposer key={scope} scope={scope} port={port} address={address}/>
  </>;
}

function SavedAnswers({scope,address}:{scope:string;address:Address}){
  const dialog=useRef<HTMLDialogElement>(null);
  const [reading,read]=useState(false);
  return <div className="assistant-history">
    <button type="button" aria-haspopup="dialog" onClick={()=>{read(true);dialog.current?.showModal()}}>回答历史</button>
    <dialog ref={dialog} aria-label="已保存的回答" onClose={()=>read(false)}>
      <header><h2>会话 S{address.sessionId} · 回答历史</h2>
        <button type="button" onClick={()=>dialog.current?.close()}>关闭</button>
      </header>
      {reading&&<AnswerHistory scope={scope} folderId={address.folderId} sessionId={address.sessionId}/>}
    </dialog>
  </div>;
}
