import { useEffect, useRef, useState } from 'react';
import { z } from 'zod';
import './material-intake.css';

export const material = z.object({
  document: z.object({ id:z.number().int().positive().safe(), version:z.string().min(1) }),
  name:z.string().min(1), state:z.enum(['ready','failed','pending'])
});
export type Material = z.infer<typeof material>;
type Props = { uploadOnly?:boolean; csrf:string; todoId?:number; surface:'b'|'c'|'mobile'; onPreview?(row:Material):void;
  onRegistered?(ref:Material['document']):void };
const status = { ready: '已解析', failed: '解析失败', pending: '解析中' };
const endpoint = '/api/v1/documents';

export function MaterialIntake(props: Props) {
  return <MaterialQueue key={JSON.stringify([props.surface, props.todoId, props.csrf])} {...props} />;
}

function MaterialQueue({ uploadOnly, csrf, todoId, surface, onPreview, onRegistered }: Props) {
  const confirmation=useRef<HTMLDialogElement>(null);
  const [selection,setSelection]=useState<File[]>([]);
  const [items, setItems] = useState<Material[]>([]);
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [loadError,setLoadError] = useState('');
  const [loading,setLoading] = useState(!uploadOnly);
  const [next, setNext] = useState<string | null>(null);
  const current = useRef<AbortController | null>(null);
  const lifetime = useRef(new AbortController());
  useEffect(() => {
    lifetime.current = new AbortController();
    return () => lifetime.current.abort();
  }, []);
  const retry = useRef(new Map<string, { url: string; method: string; file?: File }>());
  const finance = surface === 'b';

  async function reload(cursor?: string) {
    current.current?.abort();
    const controller = new AbortController();
    current.current = controller;
    setLoadError(''); setLoading(true);
    const params = new URLSearchParams({ limit: '20', q: query });
    if (!finance && todoId!==undefined) params.set('todoId',String(todoId));
    if (cursor) params.set('cursor', cursor);
    try {
      const response = await fetch(endpoint + '?' + params, {
        cache:'no-store', redirect:'error', headers:finance?undefined:{'X-Flowmate-View':'personal'}, signal:AbortSignal.any([controller.signal,AbortSignal.timeout(10000)])
      });
      if (!response.ok) throw Error();
      const result = z.object({items:z.array(material),next:z.string().min(1).nullable()}).parse(await response.json());
      if (!controller.signal.aborted) {
        setItems(previous => cursor ? previous.concat(result.items) : result.items);
        setNext(result.next);
      }
    } catch {
      if (!controller.signal.aborted) {
        setItems([]); setNext(null); setLoadError('资料列表暂时不可用，请刷新。');
      }
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }

  useEffect(() => {
    if(uploadOnly)return;
    setItems([]); setNext(null); setLoading(true);
    const timer = setTimeout(() => { void reload(); }, 160);
    return () => { clearTimeout(timer); current.current?.abort(); };
  }, [query, csrf, todoId, finance, uploadOnly]);

  async function submit(id: string, request: { url: string; method: string; file?: File }) {
    const headers: Record<string, string> = { 'X-Flowmate-CSRF': csrf, 'Idempotency-Key': id };
    if (!finance) headers['X-Flowmate-View']='personal';
    if (request.method === 'DELETE') headers['If-Match'] = '"1"';
    let body: FormData | undefined;
    if (request.file) {
      body = new FormData();
      body.set('file', request.file);
      if (todoId !== undefined) body.set('todoId', String(todoId));
    }
    try {
      const result = await fetch(request.url, { method: request.method, headers, body, redirect:'error',
        signal:AbortSignal.any([lifetime.current.signal,AbortSignal.timeout(30000)]) });
      if (!result.ok) {
        if(result.status>=500)throw Error();
        retry.current.delete(id);
        return result.status===413?'文件超过 10 MiB 上限。':result.status===415?'文件格式不受支持。':'资料操作未获受理，请核对权限与版本。';
      }
      if(request.method==='POST'){
        const receipt = material.pick({document:true,state:true}).parse(await result.json());
        if(receipt.state==='ready' && !lifetime.current.signal.aborted)onRegistered?.(receipt.document);
        if(receipt.state==='failed'){
          retry.current.delete(id);
          return (request.file?.name??'原件')+' 解析失败，请在资料库核对该版本后重试。';
        }
      }
      retry.current.delete(id);
    } catch { retry.current.set(id, request); }
  }

  async function run(actions: [string, { url: string; method: string; file?: File }][]) {
    if (!actions.length || busy) return;
    setBusy(true);
    setNotice('');
    const rejected: string[]=[];
    for (const [id, request] of actions) {
      if (lifetime.current.signal.aborted) return;
      const failure = await submit(id, request);
      if(failure)rejected.push(failure);
    }
    if (lifetime.current.signal.aborted) return;
    const failures = [...retry.current.values()].map(request => request.file?.name ?? '资料操作');
    setNotice([...rejected,...(failures.length ? ['请核对后重试 '+failures.join('、')] : [])].join(' ') || (uploadOnly?'已登记原件，可在资料库查看解析结果。':'已更新资料列表。'));
    if(!uploadOnly)await reload();
    setBusy(false);
  }

  function register(files:File[]){
    void run(files.map(file => [crypto.randomUUID(), { url:endpoint, method:'POST', file }]));
  }
  const mobile=surface==='mobile';
  const picker=<label className="material-picker">{finance||mobile?'选择文件':'上传原件'}
        <input type="file" disabled={busy || (!finance && !todoId)} multiple={finance}
          accept={finance&&!uploadOnly?'application/pdf,image/png,image/jpeg,text/markdown,.md':'application/pdf,image/png,image/jpeg'}
          onChange={event => {
            const files = Array.from(event.currentTarget.files ?? []);
            event.currentTarget.value = '';
            if (finance||mobile){setSelection(files);return;}
            if (!files.length) return;
            if(files.some(file=>!file.size || file.size>10*1024*1024)){
              setNotice('请选择非空文件，每份不超过 10 MiB。');return;
            }
            if(files.some(file=>!['image/jpeg','image/png','application/pdf'].includes(file.type))){
              setNotice('仅支持 PDF、PNG 和 JPEG。');return;
            }
            register(files);
          }} />
      </label>;
  const file=selection[0];
  const mobileError=file&&(!file.size||!['application/pdf','image/jpeg','image/png'].includes(file.type))
    ? '文件为空或格式不支持。请选择 PDF、PNG 或 JPEG。' : '';
  const invalid = selection.find(file=>!file.size || file.size>10*1024*1024 ||
    !(['image/jpeg','image/png','application/pdf'].includes(file.type)||(!uploadOnly&&/\.md$/i.test(file.name))));
  return <section className={finance?'material-intake invoice-intake':'material-intake'} aria-busy={busy}>
    {finance?<header>
      <div><strong>发票复核</strong><small>按原件版本登记和解析，上传后可在资料库查看结果。</small></div>
      <button className="intake-start" disabled={busy} onClick={()=>confirmation.current?.showModal()}>批量上传</button>
      <dialog className="finance-dialog" aria-label="选择原始票据" ref={confirmation} onClose={()=>setSelection([])}>
        <header><strong>{uploadOnly?'发票台账':'资料库'}</strong>
          <button aria-label="关闭窗口" onClick={()=>confirmation.current?.close()}>×</button></header>
        <h2>选择原始票据</h2>
        <p>仅选择已获授权的材料。支持 PDF、PNG、JPEG{!uploadOnly?' 和 Markdown':''}，每份最大 10 MiB。</p>
        {picker}
        {selection.map((file,i)=><div className="file-choice" key={i}>
          <strong>{file.name}</strong><span>{Math.ceil(file.size/1024)} KiB</span>
        </div>)}
        {invalid&&<p role="alert">{invalid.name} 格式不符、内容为空或超过 10 MiB，请重新选择。</p>}
        <footer><button onClick={()=>confirmation.current?.close()}>取消</button>
          <button disabled={busy||!!invalid||!selection.length} onClick={()=>{
            confirmation.current?.close();register(selection);
          }}>登记原件</button></footer>
      </dialog>
    </header>:mobile?<header>
      <div><strong>发票复核</strong><small>本人待办 {todoId}</small></div>
      <button type="button" className="intake-start" disabled={busy||!todoId} onClick={()=>confirmation.current?.showModal()}>拍照 / 上传</button>
      <dialog ref={confirmation} aria-label="选择原始票据" onClose={()=>setSelection([])}>
        <header><h2>选择原始票据</h2><button type="button" aria-label="关闭窗口" onClick={()=>confirmation.current?.close()}>×</button></header>
        <p>仅选择已获授权的材料。支持 PDF、PNG、JPEG，最大 10 MiB。</p>
        <div className="mobile-pick">{picker}
          <label className="material-picker">拍照<input type="file" capture="environment" accept="image/jpeg,image/png"
            onChange={event=>{setSelection(Array.from(event.currentTarget.files??[]));event.currentTarget.value=''}}/></label>
        </div>
        <div className="file-selection">{file?<><strong>{file.name}</strong>
          <small>文件大小 {file.size.toLocaleString('zh-CN')} 字节</small></>:'尚未选择文件'}
          <small>目标 · 待办 {todoId}</small></div>
        {invalid&&<p role="alert">{mobileError||'文件超过 10 MiB 上限。'}</p>}
        <footer><button type="button" onClick={()=>confirmation.current?.close()}>取消</button>
          <button type="button" className="primary" disabled={!file||!!invalid||busy} onClick={()=>{
            if(file&&!invalid&&confirmation.current?.open){confirmation.current.close();register([file])}
          }}>登记原件</button>
        </footer>
      </dialog>
    </header>:<header><div><h2>补充材料</h2><p>{todoId ? '待办 ' + todoId : '请先选择本人待办'}</p></div>{picker}</header>}
    {!uploadOnly&&<label className="material-search">搜索资料
      <input type="search" disabled={busy} aria-label="搜索资料" placeholder="文件名" value={query} onChange={event => setQuery(event.target.value)} />
    </label>}
    <div role="status">{busy ? '正在处理…' : notice}</div>
    {!!retry.current.size && <button disabled={busy} onClick={() => void run([...retry.current])}>重试未确认项</button>}
    {loadError && <p role="alert">{loadError}<button onClick={()=>void reload()}>重新加载</button></p>}
    {loading && <p role="status">正在读取资料…</p>}
    {!uploadOnly&&<><ul>{items.map(({ document: doc, name, state }) => <li key={doc.id+':'+doc.version}>
      <div><strong>{name}</strong><small>原件 {doc.id} · {doc.version}</small></div>
      <span data-state={state}>{status[state]}</span>
      {onRegistered && state==='ready' && <button disabled={busy} onClick={()=>{onRegistered(doc);setNotice('已加入本次补件的可选材料。')}}>加入补件</button>}
      {onPreview && <button disabled={busy || state!=='ready'} onClick={()=>onPreview({name,state,document:doc})}>查看原件</button>}
      {state === 'failed' && <button disabled={busy} onClick={() => void run([[crypto.randomUUID(), {
        url: endpoint + '/' + doc.id + '/versions/' + encodeURIComponent(doc.version) + '/parse', method: 'POST'
      }]])}>重试解析</button>}
      {finance && <button disabled={busy} onClick={() => void run([[crypto.randomUUID(), {
        url: '/api/v1/ledger/documents/' + doc.id, method: 'DELETE'
      }]])}>移出台账</button>}
    </li>)}</ul>
    {!items.length && !busy && !loading && !loadError && <p>暂无匹配的资料</p>}
    {next && <button disabled={busy} onClick={() => void reload(next)}>加载更多</button>}</>}
  </section>;
}
