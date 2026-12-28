import {useEffect,useRef,useState} from 'react';
import {z} from 'zod';
import './prompt-versions.css';

const version=z.string().min(1).max(128);
const receipt=z.object({version,rev:z.number().int().positive().safe()});
const edition=receipt.extend({body:z.string()});
const page=z.object({items:z.array(edition),next:z.string().nullable()});
type Edition=z.infer<typeof edition>;
type Send = (url:string,init:RequestInit)=>Promise<Response>;
export type PromptEditorProps={scope:string;promptId:string}&(
  {csrf:string;request?:Send} | {request:Send;csrf?:never}
);

export function PromptVersions(props:PromptEditorProps) {
  return <Editor key={JSON.stringify([props.scope,props.promptId])} {...props}/>;
}
function Editor({promptId,csrf,request=window.fetch}:PromptEditorProps){
  const [current,setCurrent]=useState<Edition>();
  const [draft,setDraft]=useState('');
  const [preview,setPreview]=useState(false);
  const [notice,setNotice]=useState('');
  const [pending,setPending]=useState<string>();
  const [stale,setStale]=useState(false);
  const [busy,setBusy]=useState(false);
  const [denied,setDenied]=useState(false);
  const active=useRef<AbortController|null>(null);
  const path='/api/v1/prompts/'+encodeURIComponent(promptId);
  const length=new TextEncoder().encode(draft).length;

  function clear(){
    active.current?.abort(); active.current=null;
    setDenied(true); setCurrent(undefined); setDraft(''); setPending(undefined); setPreview(false);
  }
  async function execute(kind:'load'|'preview'|'publish'|'lookup'){
    if(active.current || denied || (kind==='publish' && (!preview || pending))) return;
    const controller=new AbortController();
    active.current=controller; setBusy(true); setNotice('');
    const key=kind==='publish' ? crypto.randomUUID() : pending;
    const signal=AbortSignal.any([controller.signal,AbortSignal.timeout(15000)]);
    async function readCurrent(keep:boolean) {
      const response=await request(path+'/versions?limit=1',{signal,cache:'no-store',redirect:'error'});
      if(controller.signal.aborted) return;
      if([401,403,404].includes(response.status)){clear(); return;}
      if(!response.ok) throw Error();
      const latest=page.parse(await response.json()).items[0];
      if(controller.signal.aborted) return;
      if(!latest){ clear(); return; }
      setCurrent(latest); setPreview(false); setStale(false);
      if(!keep) setDraft(latest.body);
    }
    try {
      if(kind==='load'){await readCurrent(!!current);return;}
      if(!current) return;
      if(kind==='lookup'){
        const response=await request('/api/v1/operations/'+encodeURIComponent(key!),{signal,cache:'no-store',redirect:'error'});
        if(controller.signal.aborted) return;
        if([401,403].includes(response.status)){clear();return;}
        if(response.status===404){await readCurrent(true); setNotice('暂未查到原回执，请稍后再查。');return;}
        if(!response.ok) throw Error();
        const result=z.object({operation:z.object({requestId:z.literal(key!),resourceId:z.literal(promptId),
          operationId:version,state:z.literal('committed')})}).parse(await response.json());
        if(controller.signal.aborted) return;
        await readCurrent(false);
        if(controller.signal.aborted) return;
        setPending(undefined); setNotice('已查到发布版本 '+result.operation.operationId); return;
      }
      const headers=new Headers({'Content-Type':'application/json'});
      if(csrf)headers.set('X-Flowmate-CSRF',csrf);
      if(kind==='publish'){
        headers.set('Idempotency-Key',key!);
        headers.set('If-Match','"'+current.rev+'"');
      }
      const response=await request(path+(kind==='publish'?'/versions':'/preview'),{signal,method:'POST',headers,
        redirect:'error',body:JSON.stringify({base:current.version,body:draft})});
      if(controller.signal.aborted) return;
      if([401,403,404].includes(response.status)){clear();return;}
      if(response.status===412){
        setPreview(false);setStale(true);
        try { await readCurrent(true); } catch {
          if(!controller.signal.aborted) setNotice('版本已更新，读取新版失败。请重新读取，草稿已保留。');
          return;
        }
        if(controller.signal.aborted) return;
        setNotice('版本已更新，已保留草稿。请重新预览。'); return;
      }
      if(response.status===409 || response.status===422){
        setPreview(false);setNotice('请检查指令内容和引用资源，重新预览。');return;
      }
      if(!response.ok) throw Error();
      const result=await response.json();
      if(controller.signal.aborted) return;
      if(kind==='preview'){
        if(result.before!==current.body || result.after!==draft) throw Error();
        setPreview(true);
      } else {
        const saved=receipt.parse(result);
        if(saved.rev!==current.rev+1) throw Error();
        setCurrent({...saved,body:draft}); setPreview(false); setNotice('已发布第 '+saved.rev+' 版。');
      }
    } catch {
      if(controller.signal.aborted) return;
      if(kind==='publish'){setPending(key);setPreview(false);setNotice('发布结果待查，请核对原回执。');}
      else setNotice('读取失败，草稿未变更。');
    } finally {
      if(active.current===controller){active.current=null;setBusy(false);}
    }
  }
  useEffect(()=>{
    void execute('load');
    window.addEventListener('flowmate:session-change',clear);
    return ()=>{active.current?.abort();active.current=null;window.removeEventListener('flowmate:session-change',clear);};
  },[]);
  if(denied) return <p role="alert">当前指令不可访问。</p>;
  return <section className="prompt-versions" aria-label="业务指令发布">
    <h2>业务指令 {current && '· 第 '+current.rev+' 版'}</h2>
    <p role="status">{notice}</p>
    {(!current || stale) && <button type="button" disabled={busy} onClick={()=>void execute('load')}>重新读取</button>}
    {current && <>
      {preview && <div><h3>当前版本</h3><pre>{current.body}</pre></div>}
      <label>草稿<textarea value={draft} readOnly={busy || !!pending} onChange={event=>{
        setDraft(event.target.value);setPreview(false);setNotice('');
      }}/></label>
      <small>{length} / 65000 字节</small>
      {pending && <button type="button" disabled={busy} onClick={()=>void execute('lookup')}>查询原回执</button>}
      {!pending && <footer>
        <button type="button" onClick={()=>{active.current?.abort();active.current=null;setBusy(false);
          setDraft(current.body);setPreview(false);setNotice('');}} disabled={busy && preview}>撤销草稿</button>
        {!preview && <button type="button" disabled={busy || stale || !draft.trim() || draft===current.body || length>65000}
          onClick={()=>void execute('preview')}>预览差异</button>}
        {preview && <button type="button" disabled={busy} onClick={()=>void execute('publish')}>确认发布新版</button>}
      </footer>}
    </>}
  </section>;
}
