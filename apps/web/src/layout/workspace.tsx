import { lazy, Suspense } from 'react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { PanelFrame } from '@flowmate/ui';
import { locationEntry, menus, resolveEntry, type EntryKey } from '../navigation/entries';
import { EntryIcon } from '../navigation/entry-icon';
import { usePreferences } from '../account/use-preferences';
import { Preferences } from '../account/preferences';
import { SessionAssistant } from '../assistant/session-assistant.tsx';
import { FolderPanel } from '../folders/folder-panel';
import { WorkHandoff } from './work-handoff.tsx';

const ApprovalWorkspace = lazy(() => import('./approval-workspace'));

export function Brand() {
  return <div className="brand"><svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true">
    <rect width="28" height="28" rx="8" fill="#1261dd"/>
    <path d="M7 20V11q0-4 4-4h10M7 15h8l4-4" fill="none" stroke="white" strokeWidth="3" strokeLinecap="round"/>
  </svg>Flowmate</div>;
}

export function Workspace({ scope, roles, account, csrf, workspaceId }: { workspaceId?: string; scope: string; roles: string[]; account?: ReactNode; csrf?: string }) {
  const [session,setSession]=useState<{scope:string;folderId:number;sessionId:number}>();
  const [path, setPath] = useState(location.pathname + location.hash);
  const [narrow, setNarrow] = useState(() => innerWidth < 724);
  const preferences = usePreferences(scope);
  const shortcuts = useRef<HTMLDialogElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const [pathname, fragment] = path.split('#');
  const entry = locationEntry(pathname);
  const surface = entry?.surface ?? (roles.includes('finance') ? 'b' : 'c');
  const route = entry && !entry.route && fragment === 'agent' ? (surface === 'b' ? 'work' : 'matters') :
    entry?.route ?? (pathname === '/' ? '' : 'unknown');
  const { view, returnTo } = resolveEntry(surface, roles, route);
  const menu = menus[surface];
  const name = menu.find(item => item.key === view)?.label;
  useEffect(() => {
    const back = () => setPath(location.pathname + location.hash);
    const query = matchMedia('(max-width: 723px)');
    const resize = () => setNarrow(query.matches);
    query.addEventListener('change', resize);
    window.addEventListener('popstate', back);
    return () => {
      query.removeEventListener('change', resize);
      window.removeEventListener('popstate', back);
    };
  }, []);
  useEffect(() => {
    title.current?.focus();
    document.title = (name ?? '无法打开页面') + ' · Flowmate';
  }, [name, path]);

  if (!view) return <main className="session"><Brand /><h1>无法打开页面</h1>
    <p>地址无效，或当前账号没有访问权限。</p>{returnTo !== '/' && <a href={returnTo}>返回工作台</a>}</main>;

  function navigate(key: EntryKey) {
    if (!resolveEntry(surface, roles, key).canEnter) return;
    shortcuts.current?.close();
    const next = '/' + surface + '/' + key;
    if (next !== location.pathname) history.pushState(null, '', next);
    setPath(next);
  }
  const links = menu.map(({ key, label }) => <button key={key} aria-current={key === view ? 'page' : undefined}
    onClick={() => navigate(key)} title={label}><EntryIcon name={key} />{label}</button>);
  const mobile = surface === 'mobile' || narrow;
  const handoff = csrf && surface !== 'b' && ['todos','matters','supplement','process'].includes(view);
  const primary = surface === 'b' ? ['home', 'work', 'oa', 'account'] : ['todos', 'result', 'assistant', 'account'];
  const assistant=csrf?<SessionAssistant scope={scope} csrf={csrf} address={session?.scope===scope?session:null}/>:null;
  const content = <>
    <header className="work-header">
      {mobile ? <Brand /> : <span>{surface === 'b' ? '财务工作台' : '个人工作台'}</span>}
      {account}
      <button onClick={() => shortcuts.current?.showModal()}>{mobile ? '全部功能' : '快捷指令'}</button>
    </header>
    <dialog className="fm-confirm commands" ref={shortcuts} aria-label="全部功能">
      <button onClick={() => shortcuts.current?.close()}>关闭</button><div>{links}</div>
    </dialog>
    <div className="work-content" key={view}>
      <h1 tabIndex={-1} ref={title}>{name}</h1>
      {view === 'account' && <Preferences {...preferences} />}
      {view === 'workspace' && csrf && <FolderPanel scope={scope} csrf={csrf} active={session} onSession={value=>{
        setSession(value);
        if(value&&mobile&&surface!=='b')navigate('assistant');
      }}/>}
      {handoff && csrf && <WorkHandoff scope={scope} csrf={csrf} />}
      {view === 'oa' && (workspaceId && csrf ?
        <Suspense fallback={<p role="status">正在读取审批记录…</p>}>
          <ApprovalWorkspace key={workspaceId} {...{scope, workspaceId, csrf, roles, surface}} />
        </Suspense> : <p role="status">当前账号没有可用的审批工作区。</p>)}
      {!handoff && view !== 'oa' && view !== 'assistant' && view !== 'account' && !(view === 'workspace' && csrf) &&
        <div className="unavailable"><p>此功能尚未接入</p><button onClick={() => navigate('account')}>个人设置</button></div>}
    </div>
  </>;
  if (mobile) return <div className="fm-frame mobile-workspace" data-theme={preferences.settings.theme}>
    <main>{content}<div hidden={view!=='assistant'&&surface!=='b'}>{assistant}</div></main>
    <nav aria-label="主要功能">{menu.filter(item => primary.includes(item.key)).map(item =>
      <button key={item.key} aria-current={view === item.key ? 'page' : undefined} onClick={() => navigate(item.key)}>
        <EntryIcon name={item.key} />{item.label}
      </button>)}</nav>
  </div>;
  return <PanelFrame theme={preferences.settings.theme}
    navigation={<div className="work-nav"><Brand />{links}</div>}
    assistant={<section className="work-assistant"><h2>{surface === 'b' ? '企业助手' : '经办助手'}</h2>{assistant}</section>}>
    {content}
  </PanelFrame>;
}
