import { useEffect, useRef, useState } from 'react';
import { z } from 'zod';
import { EvidenceReader } from '../../../evidence/reader';
import { useWorkspaceRead } from '../../../layout/use-workspace-read';
import { material, type Material } from '../../../materials/material-intake';
import {SessionBinding,type SessionTarget} from './session-binding';
import './mobile-materials.css';

const documents = z.object({items:z.array(material),next:z.string().min(1).nullable()});
const stateLabels = {ready:'已解析', pending:'解析中', failed:'解析失败'};

export default function MobileLibrary({scope,csrf,binding,session,onSession}:SessionTarget & {scope:string;csrf?:string;binding?:boolean}) {
  const [link,setLink]=useState<{material:Material;create:boolean}>();
  const [search,setSearch]=useState('');
  const [query,setQuery]=useState('');
  const [cursors,setCursors]=useState<string[]>([]);
  const [selected,select]=useState<Material>();
  const [page,turnPage]=useState(1);
  const dialog=useRef<HTMLDialogElement>(null);
  const params=new URLSearchParams({limit:'20',q:query});
  const cursor=cursors.at(-1);
  if(cursor)params.set('cursor',cursor);
  const {data,notice,retry}=useWorkspaceRead('/api/v1/documents?'+params,documents,true);
  useEffect(()=>{
    if(search===query)return;
    const timer=setTimeout(()=>{setCursors([]);setQuery(search)},160);
    return ()=>clearTimeout(timer);
  },[search,query]);
  const close=()=>{dialog.current?.close();select(undefined)};
  return <section className="mobile-materials library-files" aria-label="个人资料">
    <label>搜索资料<input type="search" placeholder="文件名" maxLength={256}
      value={search} onChange={event=>setSearch(event.target.value)}/></label>
    {search!==query?<p role="status">正在查找资料…</p>:<>
      {notice}
      {data&&!data.items.length&&<p>{query?'没有匹配的资料':'暂无可查看的资料'}</p>}
      {data?.items.map(item=><div key={item.document.id}><button className="task-row" disabled={item.state!=='ready'}
        onClick={()=>{turnPage(1);select(item);dialog.current?.showModal()}}>
        <span><strong>{item.name}</strong><small>原件 {item.document.id} · {item.document.version}</small></span>
        <span>{stateLabels[item.state]} {item.state==='ready'&&'›'}</span>
      </button>
        {binding&&csrf&&item.state==='ready'&&<div className="task-actions">
          {session&&<button onClick={()=>setLink({material:item,create:false})}>绑定资料</button>}
          <button onClick={()=>setLink({material:item,create:true})}>创建会话</button>
        </div>}
      </div>)}
      {csrf&&link&&data&&<SessionBinding csrf={csrf} material={link.material} session={link.create?undefined:session}
        onSession={onSession} close={()=>setLink(undefined)}/>}
      <div className="task-actions">
        {cursor&&<button onClick={()=>setCursors(cursors.slice(0,-1))}>上一页资料</button>}
        {data?.next&&<button onClick={()=>setCursors([...cursors,data.next!])}>下一页资料</button>}
        {data&&<button onClick={()=>{if(cursor)setCursors([]);else retry()}}>刷新资料</button>}
      </div>
    </>}
    <dialog ref={dialog} aria-label="查看资料原件" onCancel={close}>
      {selected&&<EvidenceReader personal scope={scope} target={{document:selected.document,page}} turnPage={turnPage} onClose={close}/>}
    </dialog>
  </section>;
}
