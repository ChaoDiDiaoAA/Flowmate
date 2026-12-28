import { PromptVersions, type PromptEditorProps } from '../../../web/src/prompts/prompt-versions.tsx';
import { useEffect, useRef, useState } from 'react';
import type { ResourceFilePage, ResourceRef, RunResourceView } from '@flowmate/contracts';
import { resourceRefKey } from '../../../../packages/contracts/src/resources.ts';
import { useRead, type ContextIdentity } from './context-state.ts';

const label = (ref: ResourceRef) => `${ref.id} ${ref.version}`;
type EditionResponse={status:number;scope?:string;expiresAt?:string;body?:unknown};
declare global {
  interface Window {
    promptEditions?(input?:{scope:string;command:object}):Promise<EditionResponse>;
  }
}

// Only named operations cross preload. The authenticated host supplies the CSRF header.
function editionRequest(scope:string,promptId:string):NonNullable<PromptEditorProps['request']> {
  const path='/api/v1/prompts/'+encodeURIComponent(promptId);
  return async (url,init)=>{
    init?.signal?.throwIfAborted();
    let command:object;
    if(url===path+'/versions?limit=1')command={kind:'current',promptId};
    else if(typeof url==='string' && url.startsWith('/api/v1/operations/')){
      command={kind:'receipt',promptId,key:url.slice('/api/v1/operations/'.length)};
    }else{
      if(init?.method!=='POST'||typeof init.body!=='string')throw Error('invalid_input');
      const draft=JSON.parse(init.body);
      if(url===path+'/preview')command={kind:'preview',promptId,draft};
      else if(url===path+'/versions'){
        const headers=new Headers(init.headers);
        const rev=Number(/^"([1-9]\d*)"$/.exec(headers.get('If-Match')??'')?.[1]);
        command={kind:'publish',promptId,draft,rev,key:headers.get('Idempotency-Key')};
      }else throw Error('invalid_command');
    }
    const response=await window.promptEditions?.({scope,command});
    init?.signal?.throwIfAborted();
    if(!response)throw Error('workspace_unavailable');
    return Response.json(response.body??null,{status:response.status});
  };
}

function AuthorizedEditions({promptId}:{promptId:string}){
  const [scope,allow]=useState<string>();
  const [opened,show]=useState(false);
  const [attempt,refresh]=useState(0);
  useEffect(()=>{
    let current=true;
    let timer:ReturnType<typeof setTimeout>|undefined;
    function reset(){current=false;allow(undefined);show(false)}
    function visibility(){if(document.hidden)reset();else refresh(value=>value+1)}
    document.addEventListener('visibilitychange',visibility);
    void window.promptEditions?.().then(reply=>{
      const expires=Date.parse(reply.expiresAt??'');
      if(current&&reply.status===200&&reply.scope&&expires>Date.now()){
        allow(reply.scope);
        timer=setTimeout(reset,Math.min(2147483647,expires-Date.now()));
      }
    }).catch(reset);
    return ()=>{current=false;clearTimeout(timer);document.removeEventListener('visibilitychange',visibility)};
  },[promptId,attempt]);
  if(!scope)return null;
  return <section className="authorized-editions">
    {!opened?<button className="secondary-button" type="button" onClick={()=>show(true)}>管理工作区版本</button>:
      <PromptVersions scope={scope} promptId={promptId} request={editionRequest(scope,promptId)}/>}
  </section>;
}

export function InstructionDraft({title, version, body, stale}:{
  title:string;version:string;body:string;stale:boolean;
}) {
  const dialog=useRef<HTMLDialogElement>(null);
  const [draft,edit]=useState(body);
  const [compare,preview]=useState(false);
  function open(showBoth:boolean){
    edit(body);preview(showBoth);
    dialog.current?.showModal();
  }
  return <div className="instruction-draft">
    <button type="button" className="secondary-button" onClick={()=>open(false)}>编辑草稿</button>
    <button type="button" className="text-button" onClick={()=>open(true)}>版本对照</button>
    <dialog ref={dialog} className="instruction-preview" aria-label="业务指令草稿">
      <header><span>业务指令 · {version}</span>
        <button type="button" className="text-button" aria-label="关闭窗口" onClick={()=>dialog.current?.close()}>×</button>
      </header>
      <h2>{compare?'预览草稿':title}</h2>
      <p>只在此窗口预览。已采用的版本和历史任务保持不变。</p>
      {stale&&<p role="alert">指令版本已变化。请保留草稿并重新核对当前版本。</p>}
      {compare?<div className="instruction-compare">
        <section><h3>已保存 · {version}</h3><pre>{body}</pre></section>
        <section><h3>草稿</h3><pre>{draft}</pre></section>
      </div>:<label className="field"><span>指令正文</span>
        <textarea rows={10} value={draft} onChange={event=>edit(event.target.value)}/>
      </label>}
      <footer><button type="button" className="secondary-button" onClick={()=>dialog.current?.close()}>取消</button>
        <button type="button" className="primary-button" disabled={!compare&&!draft.trim()} onClick={()=>preview(!compare)}>
          {compare?'返回编辑':'预览新版本'}
        </button>
      </footer>
    </dialog>
  </div>;
}

export function ResourceFile({ identity, ref: resource, path, run, enabled = true, retryOnly = false, editor }: {
  editor?:{title:string;stale:boolean};
  identity: ContextIdentity; ref: ResourceRef; path: string; run?: { sessionId: number; runId: number }; enabled?: boolean; retryOnly?: boolean;
}) {
  const file = useRead<ResourceFilePage>(identity, `${resourceRefKey(resource)}:${path}`);
  async function load(offset = 0) {
    await file.read(`file:${offset}`, () => run
      ? window.flowmate.readRunResourceFile({ ...run, ref: resource, path, offset })
      : window.flowmate.readResourceFile({ ref: resource, path, offset }), value => resourceRefKey(value.ref) === resourceRefKey(resource)
        && value.path === path && value.offset === offset && (offset === 0 || value.totalBytes === file.state.data?.totalBytes),
      offset === 0 ? undefined : (previous, next) => ({ ...next, text: (previous?.text ?? '') + next.text }));
  }
  useEffect(() => { if (enabled) void load(); }, [identity.hostEpoch, identity.selectionToken, resourceRefKey(resource), path, enabled]);
  return <section aria-label="资源文件">
    {!enabled && <p>启用此技能后可查看文件。</p>}
    {file.state.error && <p role="alert">无法读取文件，请重试。</p>}
    {file.state.pending && <p>正在加载资源…</p>}
    {enabled && file.state.data && <>
      {editor&&!run&&resource.kind==='prompt'&&file.state.data.nextOffset===null&&!file.state.error&&
        <><InstructionDraft key={resourceRefKey(resource)} {...editor} version={resource.version} body={file.state.data.text}/>
          <AuthorizedEditions key={identity.hostEpoch+':'+resource.id} promptId={resource.id}/></>}
      <pre data-testid="resource-file" style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{file.state.data.text}</pre>
      {file.state.data.nextOffset !== null && <button className="secondary-button" disabled={file.state.pending}
        onClick={() => void load(file.state.data!.nextOffset!)}>继续阅读</button>}</>}
    {enabled && (!retryOnly || file.state.error) && <button className="text-button" disabled={file.state.pending}
      onClick={() => void load()}>{retryOnly ? '重试读取' : '重新加载文件'}</button>}
  </section>;
}

export function RunResources({ identity, ready, refreshToken }: { identity: ContextIdentity; ready: boolean; refreshToken: number }) {
  const facts = useRead<RunResourceView>(identity), [selected, setSelected] = useState<{ ref: ResourceRef; path: string } | null>(null);
  async function refresh() { if (identity.runId !== null) await facts.read('run-resources', () => window.flowmate.queryRunResources({ sessionId: identity.sessionId, runId: identity.runId! }),
    value => value.sessionId === identity.sessionId && value.runId === identity.runId); }
  useEffect(() => { setSelected(null); if (ready) void refresh(); }, [identity.hostEpoch, identity.sessionId, identity.runId, identity.selectionToken, ready]);
  useEffect(() => { if (ready) void refresh(); }, [refreshToken]);
  const data = facts.state.data;
  return <section aria-label="请求使用的资源"><h3>请求使用的资源</h3><button className="text-button" disabled={!ready || identity.runId === null || facts.state.pending} onClick={() => void refresh()}>刷新资源记录</button>
    {facts.state.error && <p role="alert">无法读取已使用的资源。</p>}{facts.state.pending && <p>正在加载资源…</p>}
    {data && <>{data.gap && <p>此请求的资源记录不可用。</p>}
      {data.frozen?.prompt && <p>业务指令：{label(data.frozen.prompt)}</p>}
      {!!data.frozen?.selectedSkills.length && <p>所选技能：{data.frozen.selectedSkills.map(label).join('、')}</p>}
      {[...(data.frozen?.prompt ? [data.frozen.prompt] : []), ...(data.frozen?.discoveredSkills ?? [])].map(ref => <button className="text-button" key={resourceRefKey(ref)} disabled={!ready || data.gap !== null}
        onClick={() => setSelected({ ref, path: ref.kind === 'prompt' ? 'prompt.md' : 'SKILL.md' })}>查看 {label(ref)}</button>)}
      {selected && <><label>资源文件路径<input aria-label="资源文件路径" value={selected.path} onChange={event => setSelected({ ...selected, path: event.target.value })} /></label>
        <ResourceFile key={`${identity.runId}:${resourceRefKey(selected.ref)}:${selected.path}`} identity={identity} ref={selected.ref} path={selected.path}
          run={{ sessionId: identity.sessionId, runId: identity.runId! }} enabled={ready} /></>}
    </>}
  </section>;
}
