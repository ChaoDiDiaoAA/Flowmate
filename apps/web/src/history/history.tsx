import {useEffect,useState} from 'react';
import {z} from 'zod';
import {AnswerSchema,CitationSchema,type Answer,type Citation} from '../../../../packages/contracts/src/answer-blocks.ts';
import {MessageBlocks} from '../../../../packages/ui/src/answer-history/message-blocks.tsx';

type Target={scope:string;folderId:number;sessionId:number};
const page=z.object({items:z.array(AnswerSchema).max(100),next:z.string().min(1).max(512).nullable()});
type Query={cursor?:string}|{messageId:number;ref:Citation};

export function AnswerHistory(target:Target){
  return <History key={JSON.stringify([target.scope,target.folderId,target.sessionId])} {...target}/>;
}

function History({folderId,sessionId}:Target){
  const path='/api/v1/me/folders/'+folderId+'/sessions/'+sessionId+'/messages';
  const [items,setItems]=useState<Answer[]>([]);
  const [next,setNext]=useState<string|null>(null);
  const [query,load]=useState<Query|null>({});
  const [source,show]=useState<Citation|null>(null);
  const [error,report]=useState('');
  useEffect(()=>{
    if(!query)return;
    const controller=new AbortController();
    const {signal}=controller;
    show(null);report('');
    async function read(intent:Query){
      const params=new URLSearchParams();
      if('cursor' in intent&&intent.cursor)params.set('cursor',intent.cursor);
      const url='ref' in intent?path+'/'+intent.messageId+'/sources/'+intent.ref.sourceId:path+'?'+params;
      const result=await fetch(url,{signal,cache:'no-store'});
      if(!result.ok)throw result.status;
      const raw=await result.json();
      if(signal.aborted)return;
      if('ref' in intent){
        const ref=CitationSchema.parse(raw.source);
        const original=intent.ref;
        if(ref.sourceId!==original.sourceId||ref.page!==original.page||ref.start!==original.start||ref.end!==original.end||
          ref.document.id!==original.document.id||ref.document.version!==original.document.version)throw 404;
        show(ref);
      }else{
        const saved=page.parse(raw);
        if(saved.items.some(row=>row.sessionId!==sessionId))throw 404;
        setItems(old=>intent.cursor?[...old,...saved.items]:saved.items);
        setNext(saved.next);
      }
      load(null);
    }
    void read(query).catch(status=>{
      if(signal.aborted)return;
      setItems([]);setNext(null);show(null);load(null);
      report([401,403,404].includes(status)?'记录或来源已不可见。':'读取失败，请重试。');
    });
    return ()=>controller.abort();
  },[path,sessionId,query]);
  return <section aria-label="回答历史">
    <button type="button" onClick={()=>load({})}>重新读取</button>
    {query&&<p role="status">正在核对…</p>}
    {error&&<p role="alert">{error}</p>}
    {source&&<p role="status">原件 {source.document.id} · {source.document.version} · 第 {source.page} 页 · 区间 {source.start}–{source.end}</p>}
    {!query&&!error&&!items.length&&<p>暂无保存的消息。</p>}
    {items.map(answer=><MessageBlocks key={answer.messageId} answer={answer}
      revealSource={ref=>load({messageId:answer.messageId,ref})}/>)}
    {next&&<button type="button" disabled={!!query} onClick={()=>load({cursor:next})}>更多消息</button>}
  </section>;
}
