import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import type { ForkSessionResult, SessionSnapshot, SessionMessagesPage, SessionRunsPage } from '@flowmate/contracts';
import { SessionMessagesPageSchema } from '@flowmate/contracts';
import { CopilotReply } from './copilot-message.tsx';
import './session-directory.css';

const time = new Intl.DateTimeFormat('zh-CN', { dateStyle: 'medium', timeStyle: 'short' });
const titleOf = (session: SessionSnapshot) => session.title === 'New Session' ? '新建对话' : session.title;

function statusOf(session: SessionSnapshot, activeSessionId: number | null) {
  if (session.deletePending) return '删除结果待确认';
  if (session.status === 'archived') return '已归档';
  if (session.sessionId === activeSessionId || session.availability === 'busy') return '正在回复';
  if (session.historyState === 'legacy-read-only') return '只读';
  if (session.historyState === 'invalid' || session.availability === 'history-unavailable') return '历史不可用';
  if (session.modelUseBlocked) return '模型权限已撤销';
  return session.availability === 'unusable' ? '无法继续' : '';
}

export type DirectoryDetails = {
  sessionId: number;
  sourceSessionId: number;
  runId: number | null;
  token: number;
  messageLabels: ReadonlyMap<string, string>;
  onReturnFromSource(): void;
  onBranch(): void;
  onFork(result: ForkSessionResult, current: () => boolean): Promise<boolean>;
};

type Props = {
  sessions: readonly SessionSnapshot[];
  selectedSessionId: number | null;
  activeSessionId: number | null;
  linkedSession?: SessionSnapshot | null;
  sidebar: HTMLDivElement | null;
  ready: boolean;
  busy: boolean;
  managementBlocked: boolean;
  hasMore: boolean;
  workingDirectory: string;
  onChooseDirectory(): void;
  onClearDirectory(): void;
  onMemory(): void;
  onCreate(title?:string): void;
  onContinue(sessionId: number): void;
  onOpenResearch(researchId: number): void;
  onRename(sessionId: number, title: string): Promise<boolean>;
  onDelete(sessionId: number): Promise<'hidden' | 'permanent' | null>;
  onSetStatus(sessionId: number, status: SessionSnapshot['status']): Promise<boolean>;
  onLoad(append?: boolean): Promise<boolean>;
  renderDetails(detail: DirectoryDetails): ReactNode;
};

export function SessionDirectory(props: Props) {
  const creation=useRef<HTMLDialogElement>(null);
  const [preview, setPreview] = useState<SessionSnapshot | null>(props.linkedSession ?? null);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('active');
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<{ append: boolean } | null>(null);
  const [removed, setRemoved] = useState<'hidden' | 'permanent' | null>(null);
  const listHeading = useRef<HTMLHeadingElement>(null);
  const returnTarget = useRef<{ button: HTMLButtonElement; scroll: number } | null>(null);
  const listGeneration = useRef(0);

  async function load(append = false) {
    const request = ++listGeneration.current;
    setLoading(true); setLoadError(null); setRemoved(null);
    try {
      const success = await props.onLoad(append);
      if (request === listGeneration.current && !success) setLoadError({ append });
    } catch {
      if (request === listGeneration.current) setLoadError({ append });
    } finally {
      if (request === listGeneration.current) setLoading(false);
    }
  }

  useLayoutEffect(() => {
    if (props.ready) void load();
    return () => { listGeneration.current++; };
  }, [props.ready]);
  useLayoutEffect(() => { if (props.linkedSession) setPreview(props.linkedSession); }, [props.linkedSession]);

  function back() {
    setPreview(null);
    requestAnimationFrame(() => {
      const location = returnTarget.current;
      const main = listHeading.current?.closest('main');
      if (main) main.scrollTop = location?.scroll ?? 0;
      if (location?.button.isConnected) location.button.focus({ preventScroll: true });
      else listHeading.current?.focus({ preventScroll: true });
    });
  }

  const matching = props.sessions.filter(session => (!filter || session.status === filter)
    && titleOf(session).toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()));
  const previewSession = preview && (props.sessions.find(session => session.sessionId === preview.sessionId) ?? preview);
  return <section className="page-content session-directory">
    <section aria-label="会话列表" hidden={preview !== null}>
      <div className="directory-location"><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><path d="M3 6a2 2 0 0 1 2-2h5l3 3h7a1 1 0 0 1 1 1v11H3zM4 10h16"/></svg>
        工作区<small>桌面端</small></div>
      <div className="directory-scope">
        <h2>我的文件夹</h2>
        <p>点击会话标题继续对话。打开详情可回看消息、依据与分支。</p>
        <div className="directory-folders">
          <button type="button" className="directory-selected" disabled={!props.ready || props.busy} onClick={props.onChooseDirectory}>
            <strong>{props.workingDirectory.split(/[\\/]/).at(-1)||'本地工作区'}</strong>
            <small>{props.workingDirectory?'更换工作目录':'选择工作目录'}</small>
          </button>
          <button type="button" disabled={!props.ready || props.busy} onClick={props.onMemory}>
            <strong>长期记忆</strong><small>管理记忆与授权　›</small>
          </button>
        </div>
      </div>
      <header className="session-directory-heading">
        <h1 ref={listHeading} tabIndex={-1}>会话</h1>
        <button className="secondary-button" type="button" disabled={props.busy||!props.ready}
          onClick={()=>creation.current?.showModal()}>新建会话</button>
        <dialog ref={creation} aria-label="新建会话">
          <form onSubmit={event=>{
            event.preventDefault();
            const title=String(new FormData(event.currentTarget).get('title')??'').trim();
            if(!title)return;
            creation.current?.close();event.currentTarget.reset();props.onCreate(title);
          }}>
            <label>会话标题<input autoFocus required name="title" maxLength={120}/></label>
            <button type="button" onClick={()=>creation.current?.close()}>取消</button>
            <button type="submit">确认创建</button>
          </form>
        </dialog>
        <button type="button" className="secondary-button" onClick={() => void load()} disabled={loading || !props.ready}>刷新</button>
      </header>
      <div className="session-directory-controls">
        <input type="search" aria-label="查找已加载的会话" placeholder="查找已加载的会话" value={query} onChange={event => setQuery(event.target.value)} />
        <select aria-label="会话状态" value={filter} onChange={event => setFilter(event.target.value)}>
          <option value="">全部会话</option><option value="active">未归档</option><option value="archived">已归档</option>
        </select>
        <WorkingDirectory {...props} />
      </div>
      {props.hasMore && !!filter && <p className="session-directory-note">状态筛选适用于已加载的会话。</p>}
      {removed && <p role="status">{removed === 'permanent' ? '会话及其消息已删除。' : '会话已移除，发票历史和已保存结果仍可查看。'}</p>}
      {loading && <p role="status">正在读取会话…</p>}
      {!props.ready && <p role="status">暂时无法连接工作台。</p>}
      {loadError && <p role="alert">无法读取会话。 <button type="button" className="text-button" onClick={() => void load(loadError.append)}>重试</button></p>}
      {props.ready && !loading && !loadError && !matching.length && <div className="session-directory-empty">
        {props.sessions.length > 0 || props.hasMore || filter === 'archived' || query.trim() ? <><p>已加载的会话中没有匹配项。</p>
          <button type="button" className="text-button" onClick={() => { setFilter(''); setQuery(''); }}>清除筛选</button></>
          : <><p>还没有会话。</p><button type="button" className="primary-button" onClick={()=>creation.current?.showModal()} disabled={props.busy}>创建第一条对话</button></>}
      </div>}
      <p className="directory-count">已加载 · {matching.length} 条会话</p>
      <ul className="session-directory-rows">{matching.map(session => {
        const status = statusOf(session, props.activeSessionId);
        return <li className={`chat-directory-row ${session.sessionId === props.selectedSessionId ? 'selected' : ''}`}
          data-session-id={session.sessionId} key={session.sessionId}>
          <span className="session-symbol" aria-hidden="true">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"><path d="M4 4h16v13H9l-5 4zM8 9h8M8 13h5"/></svg>
          </span>
          {session.status==='active' && !session.deletePending && !session.modelUseBlocked && session.historyState==='recoverable' &&
            <a href={'#session-'+session.sessionId} className="text-button" aria-disabled={!props.ready||props.busy}
              onClick={event=>{event.preventDefault();if(props.ready&&!props.busy)props.onContinue(session.sessionId);}}>{titleOf(session)}</a>}
          <small className="session-origin">S{session.sessionId} · 桌面端 · {session.status==='archived'?'已归档':'进行中'}</small>
          <button type="button" className="chat-directory-open" aria-label={'查看详情 '+titleOf(session)} disabled={!props.ready} onClick={event => {
            returnTarget.current = { button: event.currentTarget, scroll: event.currentTarget.closest('main')?.scrollTop ?? 0 };
            setRemoved(null); setPreview(session);
          }}>
            <strong>{session.status==='archived'||session.deletePending||session.modelUseBlocked||session.historyState!=='recoverable'?titleOf(session):'详情'}</strong><small>{time.format(new Date(session.updatedAt))}</small>
            {status && <span className="session-record-status">{status}</span>}
          </button>
        </li>;
      })}</ul>
      {props.hasMore && <button type="button" className="secondary-button" disabled={!props.ready || loading} onClick={() => void load(true)}>加载更早会话</button>}
    </section>
    {previewSession ? <SessionPreview key={JSON.stringify([previewSession.sessionId, previewSession.nativeSessionId])} {...props} session={previewSession} back={back}
      onRemoved={disposition => { back(); setRemoved(disposition); }} onForked={setPreview} />
      : props.sidebar && createPortal(<section className="session-directory-sidebar" aria-label="会话详情">
        <h2>会话详情</h2><p>选择一条会话，查看消息、资料与分支。</p>
      </section>, props.sidebar)}
  </section>;
}

function WorkingDirectory({ workingDirectory, ready, busy, onChooseDirectory, onClearDirectory }: Props) {
  return <details className="session-directory-menu" onKeyDown={event => {
    if (event.key === 'Escape') { event.currentTarget.removeAttribute('open'); event.currentTarget.querySelector('summary')?.focus(); }
  }}>
    <summary>工作目录</summary>
    <div className="session-menu-body">
      <p>{workingDirectory || '自动使用默认目录'}</p>
      <button type="button" className="text-button" disabled={!ready || busy} onClick={onChooseDirectory}>选择目录</button>
      <button type="button" className="text-button" disabled={!workingDirectory} onClick={onClearDirectory}>恢复默认目录</button>
    </div>
  </details>;
}

type PreviewPage = { kind: 'messages'; page: SessionMessagesPage } | { kind: 'legacy'; page: SessionRunsPage };

function SessionPreview({ session, back, onRemoved, onForked, ...props }: Props & {
  session: SessionSnapshot; back(): void; onRemoved(disposition: 'hidden' | 'permanent'): void; onForked(session: SessionSnapshot): void;
}) {
  const [saved, setSaved] = useState<PreviewPage | null>(null);
  const [pending, setPending] = useState(false);
  const [readError, setReadError] = useState<{ older: boolean } | null>(null);
  const [dialog, setDialog] = useState<'rename' | 'archive' | 'restore' | 'delete' | null>(null);
  const [name, setName] = useState('');
  const [actionPending, setActionPending] = useState(false);
  const [continuing, setContinuing] = useState(false);
  const [linkedResearchId, setLinkedResearchId] = useState<number | null>(null);
  const [actionFeedback, setActionFeedback] = useState('');
  const [source, setSource] = useState({ sessionId: session.sessionId, runId: null as number | null, token: -1 });
  const title = useRef<HTMLHeadingElement>(null);
  const modal = useRef<HTMLDialogElement>(null);
  const actionButton = useRef<HTMLButtonElement | null>(null);
  const readGeneration = useRef(0);
  const sourceGeneration = useRef(0);
  const alive = useRef(false);
  const sessionId = session.sessionId;
  const busyInSession = sessionId === props.activeSessionId || session.availability === 'busy';
  const status = statusOf(session, props.activeSessionId);
  const canContinue = session.status === 'active' && session.historyState === 'recoverable'
    && !session.modelUseBlocked && !session.deletePending && (session.availability === 'ready' || busyInSession);

  function rejectRead(code: string): never {
    if (['session_scope_revoked', 'session_not_found', 'source_invalid'].includes(code)) {
      setSaved(null);
      sourceGeneration.current++;
      setSource(previous => ({ sessionId, runId: null, token: previous.token - 1 }));
    }
    throw new Error('无法读取会话。');
  }

  async function load(older = false) {
    if (!props.ready) return;
    const request = ++readGeneration.current;
    const current = () => alive.current && readGeneration.current === request;
    setPending(true); setReadError(null);
    try {
      if (session.historyState === 'legacy-read-only') {
        const before = older && saved?.kind === 'legacy' ? saved.page.nextBeforeRunId : null;
        const result = await window.flowmate.listSessionRuns({ sessionId, limit: 30, ...(before ? { beforeRunId: before } : {}) });
        if (!current()) return;
        if (!result.ok) rejectRead(result.error.code);
        if (result.data.items.some(run => run.sessionId !== sessionId || before !== null && run.runId >= before)) throw new Error();
        const page = result.data;
        setSaved({ kind: 'legacy', page: { ...page, items: before && saved?.kind === 'legacy' ? [...saved.page.items, ...page.items] : page.items } });
      } else {
        const before = older && saved?.kind === 'messages' ? saved.page.nextBeforeEntryId : null;
        const result = await window.flowmate.listSessionMessages({ sessionId, limit: 50, ...(before ? { beforeEntryId: before } : {}) });
        if (!current()) return;
        if (!result.ok) rejectRead(result.error.code);
        const parsed = SessionMessagesPageSchema.safeParse(result.data);
        if (!parsed.success || parsed.data.session.sessionId !== sessionId || parsed.data.session.nativeSessionId !== session.nativeSessionId) throw new Error();
        const page = parsed.data;
        if (before && saved?.kind === 'messages') {
          if (saved.page.leafId !== page.leafId || saved.page.entryCount !== page.entryCount) {
            setReadError({ older: false }); return;
          }
          const held = new Set(saved.page.items.map(item => item.entryId));
          setSaved({ kind: 'messages', page: { ...page, items: [...page.items.filter(item => !held.has(item.entryId)), ...saved.page.items] } });
        } else setSaved({ kind: 'messages', page });
      }
    } catch {
      if (current()) setReadError({ older });
    } finally {
      if (current()) setPending(false);
    }
  }

  useLayoutEffect(() => {
    const main = title.current?.closest('main');
    if (main) main.scrollTop = 0;
    title.current?.focus({ preventScroll: true });
  }, []);

  useLayoutEffect(() => {
    alive.current = true;
    if (!props.ready || session.historyState === 'invalid') setSaved(null);
    else void load();
    return () => { alive.current = false; readGeneration.current++; sourceGeneration.current++; };
  }, [props.ready, session.nativeSessionId, session.historyState, busyInSession]);

  useEffect(() => {
    if (!props.ready) return;
    let current = true;
    void window.flowmate.queryResearchForSession({ sessionId }).then(result => {
      if (current) setLinkedResearchId(result.ok && result.data?.sessionId === sessionId ? result.data.researchId : null);
    }).catch(() => { if (current) setLinkedResearchId(null); });
    return () => { current = false; };
  }, [props.ready, sessionId]);

  useLayoutEffect(() => {
    if (!dialog) return;
    const element = modal.current;
    element?.showModal();
    return () => {
      element?.close();
      requestAnimationFrame(() => {
        const button = actionButton.current;
        if (button?.isConnected && !button.disabled) button.focus({ preventScroll: true });
        else title.current?.focus({ preventScroll: true });
      });
    };
  }, [dialog]);

  function manage(action: NonNullable<typeof dialog>, button: HTMLButtonElement) {
    actionButton.current = button;
    setName(titleOf(session)); setActionFeedback(''); setDialog(action);
  }

  async function applyAction() {
    if (!dialog || actionPending || props.busy) return;
    setActionPending(true);
    setActionFeedback('');
    try {
      let result: boolean | 'hidden' | 'permanent' | null;
      if (dialog === 'rename') result = await props.onRename(sessionId, name.trim());
      else if (dialog === 'delete') result = await props.onDelete(sessionId);
      else result = await props.onSetStatus(sessionId, dialog === 'archive' ? 'archived' : 'active');
      if (!alive.current) return;
      if (!result) { setActionFeedback('未能确认这次操作。请核对会话状态后重试。'); return; }
      if (result === 'hidden' || result === 'permanent') onRemoved(result);
      setDialog(null);
      if (dialog === 'rename') setActionFeedback('会话已重命名。');
      if (dialog === 'archive') setActionFeedback('会话已归档。');
      if (dialog === 'restore') setActionFeedback('会话已恢复。');
    } catch {
      if (alive.current) setActionFeedback('未能确认这次操作。请核对会话状态后重试。');
    } finally {
      if (alive.current) setActionPending(false);
    }
  }

  async function continueChat() {
    if (continuing || !canContinue) return;
    setContinuing(true); setActionFeedback('');
    try {
      const found = await window.flowmate.querySession(sessionId);
      if (!alive.current) return;
      if (!found.ok || found.data.sessionId !== sessionId || found.data.nativeSessionId !== session.nativeSessionId
        || found.data.status !== 'active' || found.data.historyState !== 'recoverable' || found.data.modelUseBlocked
        || found.data.deletePending || !['ready', 'busy'].includes(found.data.availability)) throw new Error();
      props.onContinue(sessionId);
    } catch {
      if (alive.current) setActionFeedback('暂时无法继续这条会话。请返回列表刷新。');
    } finally {
      if (alive.current) setContinuing(false);
    }
  }

  async function showSource(runId: number) {
    const request = ++sourceGeneration.current;
    setActionFeedback('');
    try {
      const result = await window.flowmate.queryRun(runId);
      if (!alive.current || request !== sourceGeneration.current) return;
      if (!result.ok || result.data.kind !== 'agent' || result.data.runId !== runId || result.data.sessionId === null) throw new Error();
      const owner = result.data.sessionId;
      setSource(previous => ({ sessionId: owner, runId, token: previous.token - 1 }));
      requestAnimationFrame(() => props.sidebar?.querySelector<HTMLButtonElement>('[role="tab"][aria-selected="true"], .session-source-back')?.focus());
    } catch {
      if (alive.current && request === sourceGeneration.current) setActionFeedback('无法读取这条消息的原资料。');
    }
  }
  const messages = saved?.kind === 'messages' ? saved.page.items.filter(item => item.role !== 'toolResult' && item.blocks.some(block => block.type === 'text')) : [];
  const lastReplies = new Map(messages.flatMap(message => message.role === 'assistant' && message.runId !== null
    ? [[message.runId, message.entryId] as const] : []));
  const messageLabels = new Map(messages.flatMap(message => {
    const text = message.blocks.find(block => block.type === 'text' && block.text.trim());
    return message.entryId && text?.type === 'text' ? [[message.entryId, text.text.trim().slice(0, 60)] as const] : [];
  }));
  const legacy = saved?.kind === 'legacy' ? saved.page.items.slice().reverse() : [];
  const hasOlder = saved?.kind === 'messages' ? saved.page.nextBeforeEntryId !== null : Boolean(saved?.page.nextBeforeRunId);
  const dialogTitle = dialog === 'rename' ? '重命名会话' : dialog === 'archive' ? '归档会话' : dialog === 'restore' ? '恢复会话'
    : session.hasBusinessHistory ? '从会话列表移除' : '永久删除会话';
  return <section aria-label="会话回看">
    <button type="button" className="text-button session-back" onClick={back} disabled={actionPending}>返回会话</button>
    <header className="session-directory-heading">
      <div><h1 ref={title} tabIndex={-1}>{titleOf(session)}</h1>
        <div className="session-preview-meta"><time dateTime={session.updatedAt}>{time.format(new Date(session.updatedAt))}</time>
          {status && <span className="session-record-status">{status}</span>}</div></div>
      <div className="session-directory-controls">
        {canContinue && <button type="button" className="primary-button" disabled={!props.ready || props.busy || continuing}
          onClick={() => void continueChat()}>继续对话</button>}
        {linkedResearchId !== null && <button type="button" className="secondary-button" disabled={!props.ready} onClick={() => props.onOpenResearch(linkedResearchId)}>打开关联研究</button>}
        <div role="group" aria-label="会话操作" className="session-preview-tools">
          <button type="button" className="secondary-button" disabled={!props.ready || props.busy || session.status === 'archived' || session.deletePending}
            onClick={event => manage('rename', event.currentTarget)}>重命名</button>
          <button type="button" className="text-button" disabled={props.busy || props.managementBlocked || busyInSession || session.deletePending}
            onClick={event => manage(session.status === 'archived' ? 'restore' : 'archive', event.currentTarget)}>{session.status === 'archived' ? '恢复会话' : '归档'}</button>
          <button type="button" className="text-button session-remove" disabled={!props.ready || props.busy || busyInSession}
            onClick={event => manage('delete', event.currentTarget)}>{session.deletePending ? '检查删除结果' : session.hasBusinessHistory ? '从会话列表移除' : '永久删除会话'}</button>
        </div>
      </div>
    </header>
    {!dialog && actionFeedback && <p role="status">{actionFeedback}</p>}
    {session.status === 'archived' && <p className="session-directory-note">此会话已归档。恢复后可按原权限继续。</p>}
    {session.historyState === 'legacy-read-only' && <p className="session-directory-note">旧会话仅保留已保存的对话摘要。</p>}
    {session.historyState === 'invalid' && <p role="status">历史消息暂不可用。</p>}
    {session.modelUseBlocked && <p className="session-directory-note">模型权限已撤销。仍可查看已保存的内容。</p>}
    <div className="session-preview-tools">
      <button type="button" className="text-button" disabled={!props.ready || pending || session.historyState === 'invalid'} onClick={() => void load()}>刷新消息</button>
      {hasOlder && <button type="button" className="secondary-button" disabled={!props.ready || pending} onClick={() => void load(true)}>加载更早消息</button>}
    </div>
    {pending && <p role="status">正在读取历史消息…</p>}
    {readError && <p role="alert">无法读取所选历史消息。 <button type="button" className="text-button" onClick={() => void load(readError.older)}>重试</button></p>}
    {saved && !pending && !readError && messages.length + legacy.length === 0 && <p>这条会话还没有已保存的消息。</p>}
    <div className="session-preview-messages" aria-label="已保存的消息">
      {messages.map(message => {
        const body = message.blocks.flatMap(block => block.type === 'text' ? [block.text] : []).join('\n\n');
        const runId = message.runId;
        const links = <>
          {message.truncated && <p className="session-directory-note">此处显示节选。可从「分支」查看已保存的正文。</p>}
          {runId !== null && <button type="button" className="text-button" onClick={() => void showSource(runId)}>查看所用资料</button>}
        </>;
        return message.role === 'user'
          ? <div className="chat-user-message" aria-label="用户消息" key={message.entryId}><p>{body}</p>{links}</div>
          : <CopilotReply key={message.entryId} runId={runId} sessionId={sessionId} text={body} state=""
              ended sharedRun={runId !== null && lastReplies.get(runId) !== message.entryId} onInspect={id => void showSource(id)}>{links}</CopilotReply>;
      })}
      {legacy.map(run => <div className="session-preview-messages" key={run.runId}>
        {typeof run.input.text === 'string' && <div className="chat-user-message" aria-label="用户消息"><p>{run.input.text}</p></div>}
        {typeof run.output?.text === 'string' && <CopilotReply runId={run.runId} sessionId={sessionId} text={run.output.text}
          state={run.status} ended onInspect={id => void showSource(id)} />}
      </div>)}
    </div>
    {dialog && <dialog ref={modal} className="invoice-work-dialog" aria-labelledby="session-action-title"
      onCancel={event => { event.preventDefault(); if (!actionPending) setDialog(null); }}>
      <header><h2 id="session-action-title">{dialogTitle}</h2></header>
      <form onSubmit={event => { event.preventDefault(); void applyAction(); }}>
        {dialog === 'rename' ? <label>会话名称<input aria-label="会话名称" autoFocus maxLength={120} value={name} onChange={event => setName(event.target.value)} /></label>
          : <p>「{titleOf(session)}」{dialog === 'archive' ? '将移至已归档，消息和草稿会保留。'
            : dialog === 'restore' ? '将恢复到未归档列表。'
              : session.hasBusinessHistory ? '将从会话列表移除。发票历史和已保存结果仍可查看，此会话将无法继续。'
                : '及其消息将被永久删除。其他会话和连接测试会保留。此操作无法撤销。'}</p>}
        {actionFeedback && <p role="alert">{actionFeedback}</p>}
        <div className="session-directory-controls">
          <button type="button" className="secondary-button" autoFocus={dialog !== 'rename'} disabled={actionPending} onClick={() => setDialog(null)}>取消</button>
          <button type="submit" className={dialog === 'delete' ? 'secondary-button session-remove' : 'primary-button'}
            disabled={actionPending || props.busy || dialog === 'rename' && !name.trim()}>
            {actionPending ? '正在保存…' : dialog === 'rename' ? '保存' : dialog === 'delete' ? '确认删除请求' : '确认'}
          </button>
        </div>
      </form>
    </dialog>}
    {props.sidebar && createPortal(props.renderDetails({ sessionId, sourceSessionId: source.sessionId, runId: source.runId, token: source.token, messageLabels,
      onReturnFromSource: () => setSource(previous => ({ sessionId, runId: null, token: previous.token - 1 })),
      onBranch: () => void load(), onFork: async (result, current) => {
        if (!alive.current || !current()) return false;
        onForked(result.session); return true;
      } }), props.sidebar)}
  </section>;
}
