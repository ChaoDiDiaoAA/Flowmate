import { lazy, Suspense } from 'react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { PanelFrame } from '@flowmate/ui';
import { locationEntry, menus, resolveEntry, type EntryKey, type Surface } from '../navigation/entries';
import { EntryIcon } from '../navigation/entry-icon';
import { usePreferences } from '../account/use-preferences';
import { Preferences } from '../account/preferences';
import { SessionAssistant } from '../assistant/session-assistant.tsx';
import { FolderPanel } from '../folders/folder-panel';
import { MobileProfile } from '../routes/mobile/workspace/mobile-profile';
import { MobileMenu } from '../routes/mobile/navigation/mobile-menu';
import { WorkHandoff } from './work-handoff';
import './review-home.css';
import './surface-shell.css';

const Resources = lazy(()=>import('../routes/b/configuration/resources'));
const ResearchDesk = lazy(()=>import('../routes/c/workspace/research-desk'));
const ActivityDesk = lazy(()=>import('../routes/b/workspace/activity-desk'));
const SkillCatalog = lazy(()=>import('../skills/skill-catalog'));
const FinanceDesk = lazy(() => import('../routes/b/ledger/finance-desk'));
const ApprovalWorkspace = lazy(() => import('./approval-workspace'));

export function Brand() {
  return <div className="brand"><svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true">
    <rect width="28" height="28" rx="8" fill="#1261dd"/>
    <path d="m5 10 9-5 9 5-9 5zM5 14l9 5 9-5M5 18l9 5 9-5" strokeLinejoin="round" fill="none" stroke="white" strokeWidth="1.7" strokeLinecap="round"/>
  </svg>Flowmate</div>;
}

export function Workspace({ scope, roles, account, csrf, workspaceId }: { workspaceId?: string; scope: string; roles: string[]; account?: ReactNode; csrf?: string }) {
  const [session,setSession]=useState<{scope:string;folderId:number;sessionId:number}>();
  const mobileQueue=useRef({filter:'',top:0});
  const [path, setPath] = useState(location.pathname + location.hash);
  const [narrow, setNarrow] = useState(() => innerWidth < 724);
  const [systemDark, setSystemDark] = useState(() => matchMedia('(prefers-color-scheme: dark)').matches);
  const preferences = usePreferences(scope);
  const shortcuts = useRef<HTMLDialogElement>(null);
  const [choosingSession,chooseSession]=useState(false);
  const sessionPicker=useRef<HTMLDialogElement>(null);
  useEffect(()=>{ if(choosingSession)sessionPicker.current?.showModal(); },[choosingSession]);
  const [creatingBatch,setCreatingBatch]=useState(false);
  const [batchId,setBatchId]=useState<number>();
  const [selectedJob,setSelectedJob] = useState<number | null>(null);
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
    const back = () => { setCreatingBatch(false);setPath(location.pathname + location.hash); };
    const query = matchMedia('(max-width: 723px)');
    const resize = () => setNarrow(query.matches);
    const scheme = matchMedia('(prefers-color-scheme: dark)');
    const changeTheme = () => setSystemDark(scheme.matches);
    scheme.addEventListener('change', changeTheme);
    query.addEventListener('change', resize);
    window.addEventListener('popstate', back);
    return () => {
      scheme.removeEventListener('change', changeTheme);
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
    setCreatingBatch(false);
    shortcuts.current?.close();
    const next = '/' + surface + '/' + key;
    if (next !== location.pathname) history.pushState(null, '', next);
    const main=title.current?.closest('main');
    if(surface==='mobile'&&view==='todos'&&main?.querySelector('.home-container:not([hidden])')){
      mobileQueue.current.top=main.scrollTop;
    }
    main?.scrollTo(0,0);
    setPath(next);
  }
  const links = menu.map(({ key, label }) => <button key={key} aria-current={key === view ? 'page' : undefined}
    onClick={() => { if(key==='invoices')setSelectedJob(null); navigate(key); }} title={label}><EntryIcon name={key} />{label}</button>);
  const mobile = surface === 'mobile' || narrow;
  const financeDesk = surface==='b' && ['home','library','work','invoices','team'].includes(view);
  const resources = surface==='b' && ['models','prompts','evaluation','extensions'].includes(view);
  const directory = view==='workspace'||view==='memory';
  const dark = preferences.settings.theme === 'dark' || preferences.settings.theme === 'system' && systemDark;
  const toggleTheme = <button className="theme-toggle" aria-label={dark?'切换浅色模式':'切换深色模式'}
    onClick={()=>preferences.update({theme:dark?'light':'dark'})}>{dark?'☀':'☾'}</button>;
  const quickMenu = <button className="workspace-commands" aria-label={mobile?'全部功能':'快捷指令'}
    aria-haspopup="dialog" onClick={() => shortcuts.current?.showModal()}>{mobile?'☰':'⌘　快捷指令'}</button>;
  const handoff = surface !== 'b' && ['todos','matters','supplement','process','review','original','invoices','library','result'].includes(view);
  const shortcutsBySurface:Record<Surface,EntryKey[]>={
    b:['home','invoices','runs'],c:['todos','review','history'],mobile:['todos','invoices','runs']
  };
  const conciseLabels:Partial<Record<EntryKey,string>>={
    home:'工作台',todos:'待办',invoices:'台账',review:'复核',runs:'运行',history:'运行',result:'结果'
  };
  const memoryTitle=surface==='b'?'私有记忆库':'我的长期记忆';
  const directoryHint=surface==='mobile'?'轻触会话即可进入助手，返回后保留选中状态。':'按事项整理资料和对话。团队成员无法访问你的私有会话。';
  const primary = surface === 'b' ? ['home', 'work', 'oa', 'account'] : ['todos', 'result', 'assistant', 'account'];
  const activeSession=session?.scope===scope?session:undefined;
  const assistant=csrf?<div className="assistant-body">
    <div className="assistant-quick">
      <button onClick={()=>navigate(surface==='b'?'invoices':surface==='mobile'?'original':'review')}>核验依据</button>
      <button onClick={()=>navigate('memory')}>记忆管理</button>
      <button onClick={()=>navigate(surface==='c'?'history':'runs')}>运行记录</button>
    </div>
    {activeSession ? <SessionAssistant scope={scope} csrf={csrf} address={activeSession}/> :
      <section className="assistant-start">
        <EntryIcon name="assistant"/>
        <h3>{surface==='b'?'开始团队复核':'开始处理票据'}</h3>
        <p>请先在工作区打开会话。</p>
        <button onClick={()=>chooseSession(true)}>＋ 新建或继续对话</button>
      </section>}
  </div>:null;
  const content = <>
    <header className="work-header">
      {mobile && <>{quickMenu}<strong>{surface==='b'?'团队':'个人'}</strong>
        {shortcutsBySurface[surface].map(key=>
          <button key={key} aria-current={view===key?'page':undefined} onClick={()=>navigate(key)}>
            {conciseLabels[key]}
          </button>)}</>}
      <h1 tabIndex={-1} ref={title} className={mobile?'visually-hidden':''}><EntryIcon name={view}/>{name}</h1>
      {account}
      {!mobile && <small>{surface === 'b' ? '财务工作台' : '个人工作台'}</small>}
      {view!=='account' && toggleTheme}
    </header>
    {choosingSession && csrf && <dialog className="session-picker" aria-label="选择工作区会话"
      ref={sessionPicker}
      onClose={()=>chooseSession(false)}>
      <header><h2>工作区会话</h2><button onClick={()=>sessionPicker.current?.close()}>关闭</button></header>
      <FolderPanel scope={scope} csrf={csrf} active={activeSession} onSession={value=>{
        setSession(value);
        if(value)sessionPicker.current?.close();
      }}/>
    </dialog>}
    {surface==='mobile'?<MobileMenu dialog={shortcuts} current={view} navigate={navigate}/>:
    <dialog className="fm-confirm commands" ref={shortcuts} aria-label="全部功能">
      <button onClick={() => shortcuts.current?.close()}>关闭</button><div>{links}</div>
    </dialog>}
    <div className="work-content" key={view}>
      {financeDesk && (csrf ?
        <Suspense fallback={<p role="status">正在打开财务工作台…</p>}>
          <FinanceDesk {...{scope,csrf,view,navigate,selectedJob,creatingBatch,setCreatingBatch,batchId,setBatchId}} canReview={roles.includes('reviewer')} selectJob={setSelectedJob}/>
        </Suspense> : <p role="alert">当前工作区没有可用的财务权限。</p>)}
      {view==='account'&&surface==='mobile'&&<MobileProfile navigate={navigate}><Preferences {...preferences}/></MobileProfile>}
      {view==='account' && surface!=='mobile' && <section className="fm-task profile-settings">
        <h2>个人偏好</h2>
        <Preferences {...preferences} />
        <h3>常用功能</h3>
        {menu.filter(item=>['workspace','memory','skills','research','library','matters','oa','runs','history'].includes(item.key))
          .map(item=><button className="task-row" key={item.key} onClick={()=>navigate(item.key)}>
            <EntryIcon name={item.key}/><span>{item.label}</span><span>›</span>
          </button>)}
      </section>}
      {view==='assistant' && <section className="fm-task phone-assistant-header">
        <header><h2><EntryIcon name="assistant"/>随身助手</h2>
          <button disabled={!csrf} onClick={()=>chooseSession(true)}>＋ 新对话</button>
          <button aria-label="关闭助手" onClick={()=>navigate('todos')}>×</button>
        </header>
        <button className="assistant-location" onClick={()=>navigate('workspace')}><EntryIcon name="workspace"/>
          {activeSession?'目录 '+activeSession.folderId+' / 会话 S'+activeSession.sessionId:'选择工作区会话'}<span>›</span>
        </button>
      </section>}
      {directory && <section className={surface==='mobile'?'fm-task phone-folders':'fm-task'}>
        <h2>{view==='workspace'?'我的文件夹':memoryTitle}</h2>
        <p>{view==='memory'?'只管理当前绑定文件夹的记忆策略。切换目录后，记忆与会话一起切换。':directoryHint}</p>
        <div className="task-actions">
          <button onClick={()=>navigate(view==='memory'?'workspace':'memory')}>{view==='memory'?'返回工作区':'记忆管理'} ↗</button>
        </div>
        {csrf && <FolderPanel scope={scope} csrf={csrf} active={session} memory={view==='memory'} onSession={value=>{
          setSession(value);
          if(value&&mobile&&surface==='mobile')navigate('assistant');
        }}/>}
      </section>}
      <Suspense fallback={<p role="status">正在加载业务页面…</p>}>
        {csrf && resources && <Resources {...{view,scope,csrf,roles}}/>}
        {csrf && view==='skills' && <SkillCatalog {...{scope,csrf}}/>}
        {csrf && view==='research' && <ResearchDesk {...{scope,surface,roles,csrf}}/>}
        {(view==='runs'||view==='history') && <ActivityDesk scope={scope} personal={surface!=='b'}/>}
        {handoff && <WorkHandoff session={activeSession} onSession={address=>{
          setSession({scope,...address});
          navigate('assistant');
        }} queue={surface==='mobile'?mobileQueue:undefined} workspaceId={workspaceId} scope={scope} csrf={csrf} view={view} navigate={navigate} surface={surface==='mobile'?'mobile':'c'} phone={mobile}/>}
      </Suspense>
      {(resources || directory || ['skills','research','assistant'].includes(view)) && !csrf && <p role="alert">当前工作区没有可用的办理权限。</p>}
      {view === 'oa' && (workspaceId && csrf ?
        <Suspense fallback={<p role="status">正在读取审批记录…</p>}>
          <ApprovalWorkspace key={JSON.stringify([scope,workspaceId,surface])} {...{scope, workspaceId, csrf, roles, surface}}
            review={()=>navigate(surface==='mobile'?'original':'review')} />
        </Suspense> : <p role="status">当前账号没有可用的审批工作区。</p>)}
    </div>
  </>;
  const mobileNavigation = mobile && <nav aria-label="主要功能">{menu.filter(item => primary.includes(item.key)).map(item =>
      <button key={item.key} aria-current={view === item.key ? 'page' : undefined} onClick={() => navigate(item.key)}>
        <EntryIcon name={item.key} />{conciseLabels[item.key]??item.label}
      </button>)}</nav>;
  return <PanelFrame theme={preferences.settings.theme} mobileNavigation={mobileNavigation}
    navigation={<div className="work-nav"><Brand /><small>{surface==='b'?'财务工作台':'个人工作台'}</small>
      <div className="work-links"><small>工作</small>{links.map((link,j)=>menu[j]!.key!=='account'&&<div key={menu[j]!.key}>
        {menu[j]!.key==='models' && <small>管理</small>}{link}</div>)}</div>
      <small>快捷入口</small>{quickMenu}
      <div className="account-entry">{links[menu.findIndex(item=>item.key==='account')]}</div></div>}
    assistant={<section className="work-assistant">
      <header><h2><EntryIcon name="assistant"/>{surface === 'b' ? '企业助手' : '经办助手'}</h2>
        <button onClick={()=>chooseSession(true)} disabled={!csrf}>＋ 新对话</button></header>
      <button className="assistant-location" onClick={()=>navigate('workspace')}><EntryIcon name="workspace"/>
        {activeSession ? '目录 '+activeSession.folderId+' / 会话 '+activeSession.sessionId : '选择工作区会话'}<span>›</span></button>
      {assistant}</section>}>
    {content}
    {mobile && <div className="mobile-assistant" hidden={surface==='mobile'?view!=='assistant':view!=='workspace'}>
      {assistant}
    </div>}
  </PanelFrame>;
}
