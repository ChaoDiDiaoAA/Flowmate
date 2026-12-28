import {WorkMemoryConsent} from './work-memory/consent.tsx';
import {FolderPreferences,type PreferencePort} from '../../../../packages/ui/src/preferences/folder-preferences.tsx';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { createCloudPersonalBridge } from './cloud-personal-bridge.ts';
import { z } from 'zod';
import { MemoryEntriesPageSchema, MemoryEntryDetailSchema, MemoryForgetResultSchema, MemoryOperationsPageSchema, MemoryRecallResultSchema, MemorySearchRequestSchema,
  MemoryRememberRecoveryResultSchema, MemoryRememberRequestSchema, MemoryRememberResultSchema, MemorySettingsViewSchema,
  appError, fail, ok, type CloudDesktopUserCommand, type MemoryApi, type MemoryRememberRequest, type Result, type SessionInputSnapshot, type InvoiceWorkListResult, type InvoiceWorkTimelinePage } from '@flowmate/contracts';
import './memory-settings.css';
import './work-memory/desktop-research-memory.css';

type View = z.infer<typeof MemorySettingsViewSchema>;
type Entry = z.infer<typeof MemoryEntryDetailSchema>;
type Entries = z.infer<typeof MemoryEntriesPageSchema>;
type Operations = z.infer<typeof MemoryOperationsPageSchema>;
const kinds = ['sync', 'remember', 'forget'] as const;
const memoryOperationNames = { sync: '同步', remember: '保存', forget: '删除' };
const memorySections = [
  { id: 'policy', label: '连接与策略' },
  { id: 'library', label: '记忆库' },
  { id: 'operations', label: '待确认操作' },
] as const;
const memoryGrantLabels = { personal: '已授权的工作', session: '原会话', work: '原发票事项', workspace: '原工作区' };
const memoryStatuses: Record<string, string> = { completed: '已完成', complete: '已完成', pending: '等待确认', unknown: '结果待确认', failed: '失败',
  active: '可用', disabled: '已禁用', forgotten: '已删除', deleted: '已删除', skipped: '已跳过', unavailable: '不可用',
  ready: '已找到相关记忆', conflict: '与原请求不一致', empty: '没有匹配的记忆', no_match: '没有匹配的记忆',
  sending: '正在发送', appended: '内容已发送', commit_pending: '等待完成同步', accepted: '已受理', running: '处理中',
  cancelled: '已取消', abandoned: '已放弃' };
const memoryStatus = (state: string) => memoryStatuses[state] ?? '状态待确认';

export function visibleMemoryEntry(item: Entries['items'][number], detail: Entry | null) {
  return item.state === 'active' && item.identityActive && detail?.state === 'active' && detail.identityActive
    && detail.entryId === item.entryId && detail.revision === item.revision && detail.uri === item.uri
    && detail.endpoint === item.endpoint && detail.grants.some(grant =>
      item.grants.some(saved => saved.kind === grant.kind && saved.scopeId === grant.scopeId)) ? detail : null;
}

export function recallPolicy(settings: View['settings']) {
  return { expectedRevision: settings.revision, provider: settings.provider,
    captureMode: settings.captureMode, recallEnabled: !settings.recallEnabled };
}

function need<T>(result: Result<T>): T {
  if (!result.ok && result.error.code === 'memory_scope_denied') throw Error('原来源已不可用，请检查授权。');
  if (!result.ok && result.error.code === 'memory_unavailable') throw Error('记忆服务暂不可用，请检查原连接。');
  if (!result.ok) throw Error(/[\u4e00-\u9fff]/u.test(result.error.message) ? result.error.message : '暂无法确认记忆操作，请先检查连接和原操作。');
  return result.data;
}

function cloudMemory(workspaceId: string): MemoryApi {
  async function call<T>(command: CloudDesktopUserCommand, schema: z.ZodType<T>): Promise<Result<T>> {
    const result = await window.flowmate.cloudDesktop.request({ workspaceId, command });
    if (!result.ok) return result;
    const parsed = schema.safeParse(result.data);
    return parsed.success ? ok(parsed.data) : fail(appError('memory_unavailable', 'runtime', '无法确认记忆服务的响应。', true));
  }
  return {
    getSettings: () => call({ type: 'cloud_memory_get_settings', input: {} }, MemorySettingsViewSchema),
    listEntries: input => call({ type: 'cloud_memory_list_entries', input: { ...input, limit: input.limit ?? 30 } }, MemoryEntriesPageSchema),
    readEntry: input => call({ type: 'cloud_memory_read_entry', input }, MemoryEntryDetailSchema),
    listOperations: input => call({ type: 'cloud_memory_list_operations', input: { ...input, limit: input.limit ?? 30 } }, MemoryOperationsPageSchema),
    search: input => call({ type: 'cloud_memory_search', input }, MemoryRecallResultSchema),
    updatePolicy: input => call({ type: 'cloud_memory_update_policy', input }, MemorySettingsViewSchema),
    remember: input => call({ type: 'cloud_memory_remember', input }, MemoryRememberResultSchema),
    reconcileRemember: input => call({ type: 'cloud_memory_reconcile_remember', input }, MemoryRememberResultSchema),
    reconcileRememberById: input => call({ type: 'cloud_memory_reconcile_remember_by_id', input }, MemoryRememberRecoveryResultSchema),
    forget: input => call({ type: 'cloud_memory_forget', input }, MemoryForgetResultSchema),
    reconcileSync: async () => fail(appError('memory_unavailable', 'runtime', '云端发票事项未启用自动记忆。', true)),
  };
}

export type MemoryContext = { preferences?: PreferencePort; hostEpoch?: number; ready: boolean; sessionId: number | null;
  onWorkspace?():void; onNewChat?():void };

export function MemoryWorkspace({ context }: { context: MemoryContext }) {
  return <section className="memory-home">
    <div className="work-memory-context"><span>长期记忆</span><small>桌面端</small></div>
    <h1>长期记忆</h1>
    <p>记忆按来源和授权范围使用。暂停召回或遗忘记忆会保留原会话。</p>
    {context.ready ? <MemorySettingsPanel key={context.hostEpoch+':'+context.sessionId} {...context} standalone /> : <p role="status">正在读取工作区…</p>}
  </section>;
}

function AuthorizedMemory({entry,enabled,busy,close,toggle}:{
  entry:Entry; enabled:boolean; busy:boolean; close():void; toggle():void;
}) {
  const dialog=useRef<HTMLDialogElement>(null);
  useEffect(()=>{dialog.current?.showModal()},[]);
  return <dialog className="authorized-memory" ref={dialog} aria-label="已授权的偏好" onClose={close}>
    <header><strong>长期记忆</strong><button type="button" aria-label="关闭窗口" onClick={()=>dialog.current?.close()}>×</button></header>
    <h2>已授权的偏好</h2>
    <p className="memory-settings-copy">{entry.content??'内容已不可用。'}</p>
    <dl>
      <div><dt>范围</dt><dd>{entry.grants.map(grant=>memoryGrantLabels[grant.kind]).join('、')}</dd></div>
      {entry.origin&&<div><dt>来源</dt><dd>{entry.origin.inputId!==null?'对话消息 #'+entry.origin.inputId:'发票处理阶段 #'+entry.origin.phaseId}</dd></div>}
      <div><dt>当前服务召回</dt><dd>{enabled?'已开启':'已暂停'}</dd></div>
    </dl>
    <footer>
      <button type="button" className="secondary-button" onClick={()=>dialog.current?.close()}>关闭</button>
      <button type="button" className="primary-button" disabled={busy} onClick={toggle}>{enabled?'暂停召回':'恢复召回'}</button>
    </footer>
  </dialog>;
}

export function MemorySettingsPanel(props: MemoryContext & { standalone?: boolean; onOpenManagement?: () => void }) {
  const sectionId = useId();
  const [section, setSection] = useState<(typeof memorySections)[number]['id']>(props.standalone ? 'library' : 'policy');
  const [entryQuery, setEntryQuery] = useState('');
  const [workspace, setWorkspace] = useState<string | null>(null), [target, setTarget] = useState<'local' | 'cloud'>('local');
  const [view, setView] = useState<View | null>(null), [entries, setEntries] = useState<Entries | null>(null), [detail, setDetail] = useState<Entry | null>(null);
  const [operations, setOperations] = useState<Partial<Record<(typeof kinds)[number], Operations>>>({});
  const [provider, setProvider] = useState<'native' | 'openviking'>('native'), [recall, setRecall] = useState(false);
  const [capture, setCapture] = useState<'off' | 'explicit' | 'auto'>('off');
  const [source, setSource] = useState<'session' | 'work'>('session'), [inputId, setInputId] = useState('');
  const [phaseId, setPhaseId] = useState('');
  const [works, setWorks] = useState<InvoiceWorkListResult | null>(null);
  const [timeline, setTimeline] = useState<InvoiceWorkTimelinePage | null>(null);
  const [workError, setWorkError] = useState('');
  const workSourceGeneration = useRef(0);
  const [scope, setScope] = useState<'personal' | 'source'>('source'), [content, setContent] = useState('');
  const [searchQuery, setSearchQuery] = useState(''), [searchResult, setSearchResult] = useState<z.infer<typeof MemoryRecallResultSchema> | null>(null);
  const [chatInputs, setChatInputs] = useState<readonly SessionInputSnapshot[]>([]), [inputCursor, setInputCursor] = useState<number | null>(null);
  const [inputError, setInputError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false), [error, setError] = useState<string | null>(null), [message, setMessage] = useState<string | null>(null);
  const generation = useRef(0);
  const inputGeneration = useRef(0);
  const client = useMemo(() => target === 'local' ? window.flowmate.memory : workspace ? cloudMemory(workspace) : null, [target, workspace]);

  const personal = useMemo(() => target === 'local' ? window.flowmate : workspace ? createCloudPersonalBridge(window.flowmate.cloudDesktop, workspace) : null, [target, workspace]);
  const [workSelection, setWorkSelection] = useState<{ id: string; personal: typeof personal; hostEpoch?: number } | null>(null);
  // The same work number can refer to a different invoice in another workspace.
  const workId = workSelection?.personal === personal && workSelection.hostEpoch === props.hostEpoch ? workSelection.id : '';
  async function loadWorks(ticket: number, beforeId?: number) {
    if (!personal) return;
    const assistant = need(await personal.personalAgent.get());
    const page = need(await personal.invoiceWorks.list({ personalAgentId: assistant.personalAgentId, limit: 30, ...(beforeId ? { beforeId } : {}) }));
    if (workSourceGeneration.current === ticket) setWorks(previous => ({ ...page, items: beforeId && previous ? [...previous.items, ...page.items] : page.items }));
  }
  async function loadPhases(ticket: number, before?: InvoiceWorkTimelinePage['nextBefore']) {
    if (!personal || !workId) return;
    const page = need(await personal.invoiceWorks.timeline({ workId: Number(workId), limit: 50, ...(before ? { before } : {}) }));
    if (workSourceGeneration.current === ticket && page.workId === Number(workId))
      setTimeline(previous => ({ ...page, entries: before && previous ? [...previous.entries, ...page.entries] : page.entries }));
  }
  useEffect(() => {
    workSourceGeneration.current++;
    setWorks(null); setTimeline(null); setWorkSelection(null); setPhaseId(''); setWorkError('');
  }, [personal, props.hostEpoch]);
  useEffect(() => {
    if (source !== 'work' || !personal || target === 'local' && !props.ready) return;
    const ticket = workSourceGeneration.current;
    void loadWorks(ticket).catch(() => { if (workSourceGeneration.current === ticket) setWorkError('暂无法读取发票事项。'); });
  }, [source, personal, props.hostEpoch, props.ready]);
  useEffect(() => {
    if (source !== 'work' || !workId) return;
    const ticket = workSourceGeneration.current;
    void loadPhases(ticket).catch(() => { if (workSourceGeneration.current === ticket) setWorkError('暂无法读取发票处理阶段。'); });
  }, [source, personal, workId]);

  useEffect(() => { let live = true; void window.flowmate.cloudDesktop.state().then(result => {
    if (live) setWorkspace(result.ok ? result.data.workspaceId : null);
  }); return () => { live = false; }; }, [props.hostEpoch]);
  async function load(token: number) {
    if (!client || target === 'local' && !props.ready) return;
    setDetail(null); setSearchResult(null);
    const [settings, list, ...states] = await Promise.all([client.getSettings(), client.listEntries({ limit: 30 }),
      ...kinds.map(kind => client.listOperations({ kind, limit: 30 }))]);
    if (generation.current !== token) return;
    const next = need(settings); setView(next); setProvider(next.settings.provider); setRecall(next.settings.recallEnabled); setCapture(next.settings.captureMode);
    setEntries(need(list)); setOperations(Object.fromEntries(states.map((value, index) => [kinds[index]!, need(value)])));
  }
  useEffect(() => {
    const token = ++generation.current; setBusy(false); setView(null); setEntries(null); setOperations({}); setDetail(null); setSearchResult(null); setEntryQuery(''); setError(null); setMessage(null);
    void load(token).catch(cause => { if (generation.current === token) setError(cause instanceof Error ? cause.message : '记忆服务暂不可用。'); });
    return () => { generation.current++; };
  }, [client, props.hostEpoch, props.ready]);
  useEffect(() => { setContent(''); setScope('source'); }, [target, workspace, source, inputId, workId, phaseId, props.hostEpoch]);
  useEffect(() => { setSearchResult(null); }, [target, source, inputId, workId, phaseId, searchQuery, props.sessionId]);
  async function readChatInputs(sessionId: number, beforeInputId?: number) {
    const page = need(await window.flowmate.listSessionInputs({ sessionId, ...(beforeInputId === undefined ? {} : { beforeInputId }), limit: 50 }));
    if (page.items.some((input, index) => input.sessionId !== sessionId
      || input.inputId >= (index ? page.items[index - 1]!.inputId : beforeInputId ?? Infinity))
      || page.nextBeforeInputId !== null && (page.items.length !== 50 || page.nextBeforeInputId !== page.items.at(-1)?.inputId))
      throw Error('已保存的消息与当前会话不符。');
    return page;
  }
  useEffect(() => {
    const token = ++inputGeneration.current, sessionId = props.sessionId;
    setChatInputs([]); setInputCursor(null); setInputId(''); setInputError(null);
    if (!props.ready || target !== 'local' || sessionId === null) return;
    void readChatInputs(sessionId).then(page => {
      if (inputGeneration.current === token) { setChatInputs(page.items); setInputCursor(page.nextBeforeInputId); }
    }).catch(() => { if (inputGeneration.current === token) setInputError('暂无法读取已保存的消息。'); });
    return () => { inputGeneration.current++; };
  }, [props.sessionId, props.hostEpoch, props.ready, target]);
  async function olderInputs(token: number) {
    if (props.sessionId === null || inputCursor === null) return;
    const expected = inputGeneration.current, page = await readChatInputs(props.sessionId, inputCursor);
    if (generation.current === token && inputGeneration.current === expected) {
      setChatInputs(current => [...current, ...page.items]); setInputCursor(page.nextBeforeInputId);
    }
  }
  async function refreshInputs(token: number) {
    if (props.sessionId === null) return;
    const expected = ++inputGeneration.current, page = await readChatInputs(props.sessionId);
    if (generation.current === token && inputGeneration.current === expected) {
      setChatInputs(page.items); setInputCursor(page.nextBeforeInputId); setInputError(null);
    }
  }
  async function run(action: (token: number) => Promise<void>) {
    if (busy || !client) return;
    const token = ++generation.current; setBusy(true); setError(null); setMessage(null);
    try { await action(token); }
    catch (cause) {
      if (generation.current === token) {
        setDetail(null); setSearchResult(null);
        setError(cause instanceof Error ? cause.message : '记忆操作未完成。');
      }
    }
    finally { if (generation.current === token) setBusy(false); }
  }
  const completedInputs = chatInputs.filter(item => item.processingStatus === 'completed');
  const phases = timeline?.entries.filter(entry => entry.kind === 'phase_input_consumed' && entry.itemId !== null && entry.refs.phaseId !== undefined) ?? [];
  const selectedPhase = phases.find(entry => String(entry.refs.phaseId) === phaseId && String(entry.workId) === workId);
  const selectedInput = completedInputs.find(input => String(input.inputId) === inputId && input.sessionId === props.sessionId);
  const selectedWork = works?.items.find(item => String(item.workId) === workId);
  const sourceIsSession = source === 'session' && target === 'local';
  let originalSource: MemoryRememberRequest['source'] | null = null;
  if (sourceIsSession) {
    if (selectedInput) originalSource = { kind: 'session', sessionId: selectedInput.sessionId, inputId: selectedInput.inputId };
  } else if (selectedPhase && selectedPhase.itemId !== null && selectedPhase.refs.phaseId !== undefined) {
    originalSource = { kind: 'work', workId: selectedPhase.workId, itemId: selectedPhase.itemId, phaseId: selectedPhase.refs.phaseId };
  }
  async function remember(token: number) {
    if (!originalSource) throw Error('请选择原消息或发票处理记录。');
    const requestedScope = scope === 'personal' ? { kind: 'personal' as const } : originalSource.kind === 'session'
      ? { kind: 'session' as const, sessionId: originalSource.sessionId } : { kind: 'work' as const, workId: originalSource.workId };
    const parsed = MemoryRememberRequestSchema.safeParse({ requestId: crypto.randomUUID(), source: originalSource, content, scope: requestedScope, confirmed: true });
    if (!parsed.success) throw Error('请选择原消息或发票处理记录，并输入要保存的内容。');
    const runtimeScope = originalSource.kind === 'session' ? '已授权的会话' : '已授权的发票事项';
    const sourceScope = originalSource.kind === 'session' ? '当前会话' : '当前事项';
    const scopeText = requestedScope.kind === 'personal' ? runtimeScope : sourceScope;
    if (!window.confirm(`确认将显示的文本保存到${target === 'local' ? '本机' : '当前云端工作区'}的 OpenViking，并授权给${scopeText}使用？`)) return;
    const result = need(await client!.remember(parsed.data));
    if (generation.current !== token) return;
    setMessage(result.state === 'completed' ? '记忆已保存。' : `保存${memoryStatus(result.state)}。请核对原操作再重试。`);
    if (result.state === 'completed') setContent('');
    await load(token);
  }
  async function search(token: number) {
    setSearchResult(null); setDetail(null);
    const sessionGeneration = inputGeneration.current;
    const parsed = MemorySearchRequestSchema.safeParse({ query: searchQuery, source: originalSource });
    if (!parsed.success) throw Error('请选择原消息或发票处理记录，并输入搜索内容。');
    const result = need(await client!.search(parsed.data));
    if (generation.current === token && inputGeneration.current === sessionGeneration)
      setSearchResult(result.status === 'ready' ? result : { ...result, items: [] });
  }
  const workSource = <>
    <div className="memory-settings-fields">
      <label>事项 <select aria-label="事项" value={workId} disabled={busy} onChange={event => {
        workSourceGeneration.current++;
        setWorkSelection({ id: event.target.value, personal, hostEpoch: props.hostEpoch });
        setPhaseId(''); setTimeline(null); setWorkError('');
      }}><option value="">选择发票事项</option>{works?.items.map(item => <option key={item.workId} value={item.workId}>{item.goal}</option>)}</select></label>
      <label>处理记录 <select aria-label="处理记录" value={phaseId} disabled={busy || !workId} onChange={event => setPhaseId(event.target.value)}>
        <option value="">选择处理记录</option>{phases.map((entry, index) => <option key={entry.key} value={entry.refs.phaseId}>
        {new Date(entry.occurredAt).toLocaleString('zh-CN')} · 处理记录 {index + 1}</option>)}</select></label>
    </div>
    <div className="memory-settings-actions">
      {works?.nextBeforeId && <button type="button" disabled={busy} onClick={() => void run(() => loadWorks(workSourceGeneration.current, works.nextBeforeId!))}>更多事项</button>}
      {timeline?.nextBefore && <button type="button" disabled={busy} onClick={() => void run(() => loadPhases(workSourceGeneration.current, timeline.nextBefore))}>更早的处理记录</button>}
    </div>
    {selectedPhase && <div className="memory-settings-source">
      <strong>{selectedWork?.goal}</strong>
      <p>发票处理记录 · <time dateTime={selectedPhase.occurredAt}>{new Date(selectedPhase.occurredAt).toLocaleString('zh-CN')}</time></p>
    </div>}
    {workError && <p role="alert">{workError}</p>}
  </>;
  function sourceFields(purpose: 'save' | 'search') {
    return <fieldset className="memory-settings-source-fields">
      <legend>{purpose === 'save' ? '来源' : '搜索来源'}</legend>
      {target === 'local' && <div className="memory-settings-fields">
        <select aria-label={purpose === 'save' ? '来源' : '搜索来源'} value={source} disabled={busy} onChange={event => setSource(event.target.value as typeof source)}>
          <option value="session">当前会话</option><option value="work">发票处理记录</option>
        </select>
        {sourceIsSession && <label>{purpose === 'save' ? '已完成的消息' : '原消息'}
          <select aria-label={purpose === 'save' ? '已完成的消息' : '原消息'} value={inputId} disabled={busy} onChange={event => setInputId(event.target.value)}>
            <option value="">选择原消息</option>
            {completedInputs.map(input => <option key={input.inputId} value={input.inputId}>{input.content.text.slice(0, 100) || '无文字内容'}</option>)}
          </select>
        </label>}
      </div>}
      {sourceIsSession ? <>
        {inputError && <p role="alert">{inputError}</p>}
        {inputCursor !== null && <button type="button" disabled={busy} onClick={() => void run(olderInputs)}>更早的消息</button>}
        {selectedInput && <div className="memory-settings-source"><strong>原消息</strong><p className="memory-settings-copy">{selectedInput.content.text || '无文字内容。'}</p></div>}
      </> : workSource}
    </fieldset>;
  }
  function selectTarget(next: 'local' | 'cloud') {
    if (next === target || busy || next === 'cloud' && !workspace) return;
    setView(null);
    setTarget(next);
    setSource(next === 'cloud' ? 'work' : 'session');
  }
  const nativeName = target === 'local' ? '本机' : '云端内置记忆';
  function toggleRecall() {
    if (!client || !view?.identity || busy) return;
    void run(async token=>{
      const updated=need(await client.updatePolicy(recallPolicy(view.settings)));
      if(token!==generation.current)return;
      setView(updated); setRecall(updated.settings.recallEnabled);
      setDetail(null); setSearchResult(null);
      setMessage(updated.settings.recallEnabled?'已恢复召回。':'已暂停召回。原会话仍可查看。');
    });
  }
  const location = target === 'local' ? '本机工作区' : '云端工作区';
  const filteredEntries = entries?.items.filter(item => {
    const term = entryQuery.trim();
    return !term || String(item.entryId) === term.replace(/^#/, '') || item.grants.some(grant => memoryGrantLabels[grant.kind].includes(term));
  });
  return <section className="memory-settings" aria-label="长期记忆">
    <header className="memory-settings-header">
      <div className="memory-settings-location" role="group" aria-label="记忆位置">
        <button type="button" aria-pressed={target === 'local'} disabled={busy} onClick={() => selectTarget('local')}>本机</button>
        <button type="button" aria-pressed={target === 'cloud'} disabled={busy || !workspace} onClick={() => selectTarget('cloud')}>已连接的云端工作区</button>
      </div>
      <div className="memory-settings-actions">
        <button type="button" disabled={busy || !client || target === 'local' && !props.ready} onClick={() => void run(async token => {
          await load(token); if (target === 'local' && props.ready && props.sessionId !== null) await refreshInputs(token);
        })}>刷新记忆</button>
        {props.onOpenManagement && <button className="memory-settings-link" type="button" id="settings-openviking-entry" onClick={props.onOpenManagement}>打开 OpenViking</button>}
      </div>
    </header>
    {props.standalone && view && <section className="memory-location" aria-label="记忆范围">
      <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6">
        <path d="M2 6a2 2 0 0 1 2-2h5l3 3h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2Z"/></svg>
      <div><small>当前位置</small>
        <strong>{location}{target === 'cloud' ? ` · ${workspace}` : props.sessionId ? ` · 会话 #${props.sessionId}` : ' · 未选择会话'}</strong>
        {target === 'local' && <span>{props.preferences ? `当前目录 #${props.preferences.folderId}` : '目录偏好不可用'}</span>}
      </div>
    </section>}
    {props.standalone && target==='local' && <div className="memory-settings-actions">
      {props.onWorkspace && <button type="button" disabled={busy} onClick={props.onWorkspace}>返回工作区</button>}
      {props.onNewChat && <button type="button" disabled={busy} onClick={props.onNewChat}>新建对话</button>}
    </div>}
    {target === 'local' && props.ready && props.preferences &&
      <FolderPreferences key={props.hostEpoch} {...props.preferences}/>}
    {props.standalone && view && <section className="memory-service" aria-label="记忆服务">
      <svg aria-hidden="true" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
        <ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M3 5v14a9 3 0 0 0 18 0V5M3 12a9 3 0 0 0 18 0"/></svg>
      <div><small>新会话记忆服务</small><strong>{view.settings.provider === 'native' ? nativeName : 'OpenViking'}</strong></div>
      <span>{!view.identity ? '未配置 OpenViking' : view.settings.recallEnabled ? 'OpenViking 召回已开启' : 'OpenViking 召回已暂停'}</span>
      {view.identity && <button type="button" disabled={busy} onClick={toggleRecall}>{view.settings.recallEnabled ? '暂停召回' : '恢复召回'}</button>}
    </section>}
    <div className="memory-settings-tabs" role="tablist" aria-label="长期记忆功能">
      {memorySections.map(({ id, label }, index) => <button key={id} type="button" role="tab"
        id={`${sectionId}-tab-${id}`} aria-controls={`${sectionId}-panel-${id}`}
        aria-selected={section === id} tabIndex={section === id ? 0 : -1} onClick={() => setSection(id)} onKeyDown={event => {
          const last = memorySections.length - 1;
          let next: number;
          switch (event.key) {
            case 'Home': next = 0; break;
            case 'End': next = last; break;
            case 'ArrowLeft': next = index === 0 ? last : index - 1; break;
            case 'ArrowRight': next = index === last ? 0 : index + 1; break;
            default: return;
          }
          event.preventDefault();
          setSection(memorySections[next]!.id);
          event.currentTarget.parentElement?.querySelectorAll('button')[next]?.focus();
        }}>{props.standalone && id === 'policy' ? '服务与同步' : label}</button>)}
    </div>
    {error && <p className="memory-settings-notice" role="alert">{error}</p>}
    {message && <p className="memory-settings-notice" role="status">{message}</p>}
    {!view && !error && <p className="memory-settings-muted" role="status">
      {target === 'cloud' && !workspace ? '云端工作区未连接。' : target === 'local' && !props.ready ? '本机服务未就绪。' : '正在读取记忆设置。'}
    </p>}
    <div className="memory-settings-content" role="tabpanel" id={`${sectionId}-panel-policy`} aria-labelledby={`${sectionId}-tab-policy`} tabIndex={0} hidden={section !== 'policy'}>
      <h3>当前连接</h3>
      {view && <dl className="memory-settings-facts">
        <div><dt>当前记忆服务</dt><dd>{view.settings.provider === 'native' ? nativeName : 'OpenViking'}</dd></div>
        <div><dt>OpenViking 连接</dt><dd className="memory-settings-connection" data-connected={Boolean(view.identity)}>
          {view.identity ? '已连接' : '尚未配置外部连接'}
        </dd></div>
      </dl>}
      {target === 'local' && <div className="memory-settings-connection-row">
        <p>请使用普通用户的连接文件。Windows 会保护连接密钥。</p>
        <button type="button" disabled={busy || !props.ready} onClick={() => void run(async token => {
          const result = need(await window.flowmate.memory.configureFromFile());
          if (generation.current !== token || result.cancelled) return;
          setMessage('已保存本机连接。'); await load(token);
        })}>从文件连接 OpenViking</button>
      </div>}
      {view && <div className="memory-settings-block">
        <h3>新会话默认策略</h3>
        <div className="memory-settings-fields">
          <label>新会话使用的记忆服务 <select aria-label="新会话使用的记忆服务" value={provider} disabled={busy} onChange={event => setProvider(event.target.value as typeof provider)}>
            <option value="native">{nativeName}</option><option value="openviking" disabled={!view.identity}>OpenViking</option>
          </select></label>
          <label>保存方式 <select aria-label="保存方式" value={capture} disabled={busy || !view.identity} onChange={event => setCapture(event.target.value as typeof capture)}>
            <option value="off">关闭</option><option value="explicit">每次确认</option><option value="auto">自动保存已完成对话</option>
          </select></label>
        </div>
        <label className="memory-settings-check"><input type="checkbox" checked={recall} disabled={busy || !view.identity} onChange={event => setRecall(event.target.checked)} /> 检索已授权记忆</label>
        <p className="memory-settings-muted">自动保存会将已完成的对话发送到 OpenViking。提取的记忆供此位置中已授权的会话使用。发票事项未启用自动保存。</p>
        <button type="button" className="memory-settings-primary" disabled={busy} onClick={() => void run(async token => {
          if (capture === 'auto' && view.settings.captureMode !== 'auto' && !window.confirm('允许把已完成对话发给 OpenViking 提取记忆？此位置中已授权的会话可以使用提取的记忆。')) return;
          need(await client!.updatePolicy({ expectedRevision: view.settings.revision, provider, recallEnabled: recall, captureMode: capture }));
          if (generation.current === token) { setMessage('记忆设置已保存。'); await load(token); }
        })}>保存记忆设置</button>
      </div>}
    </div>
    <div className="memory-settings-content" role="tabpanel" id={`${sectionId}-panel-library`} aria-labelledby={`${sectionId}-tab-library`} tabIndex={0} hidden={section !== 'library'}>
      {view && <>
        {props.standalone && <input type="search" className="work-memory-search" aria-label="筛选已加载的记忆"
          placeholder="按记忆编号或授权范围筛选已加载的记忆" value={entryQuery} onChange={event => setEntryQuery(event.target.value)} />}
        {!view.identity && <p className="memory-settings-muted">在“{props.standalone ? '服务与同步' : '连接与策略'}”中连接 OpenViking 后即可搜索和保存记忆。</p>}
        <details className="memory-settings-disclosure" hidden={props.standalone && !view.identity}>
          <summary>搜索已授权的记忆</summary>
          <div className="memory-settings-form">
            <p className="memory-settings-muted">搜索范围以所选原消息或发票处理记录的授权为准。</p>
            {sourceFields('search')}
            <label>搜索内容 <input value={searchQuery} maxLength={500} disabled={busy} onChange={event => setSearchQuery(event.target.value)} /></label>
            <button type="button" className="memory-settings-primary" disabled={busy || !view.identity || !originalSource || !searchQuery.trim()} onClick={() => void run(search)}>搜索记忆</button>
            {searchResult && <div className="memory-settings-results" role="status">
              <p>{searchResult.status === 'unavailable' ? 'OpenViking 暂不可用，请检查原连接。' : memoryStatus(searchResult.status)}</p>
              {searchResult.items.map(item => <article className="memory-settings-source" key={item.uri}>
                {item.truncated && <strong>内容摘录</strong>}<p className="memory-settings-copy">{item.content}</p>
              </article>)}
            </div>}
          </div>
        </details>
        <details className="memory-settings-disclosure" hidden={props.standalone && !view.identity}>
          <summary>保存记忆</summary>
          <div className="memory-settings-form">
            <p className="memory-settings-muted">会话分支沿用原会话的记忆授权。</p>
            {sourceFields('save')}
            {originalSource?.kind === 'work' && <WorkMemoryConsent {...originalSource} local={target === 'local'} shared={scope === 'personal'}/>}
            <label>记忆内容 <textarea value={content} maxLength={65000} disabled={busy} onChange={event => setContent(event.target.value)} /></label>
            <label>授权范围 <select aria-label="授权范围" value={scope} disabled={busy} onChange={event => setScope(event.target.value as typeof scope)}>
              <option value="source">{sourceIsSession ? '当前会话' : '当前事项'}</option>
              <option value="personal">{sourceIsSession ? '已授权的会话' : '已授权的发票事项'}</option>
            </select></label>
            <button type="button" className="memory-settings-primary" disabled={busy || !view.identity || !originalSource || !content.trim()} onClick={() => void run(remember)}>确认并保存记忆</button>
          </div>
        </details>
        <div className="memory-settings-block">
          <h3>已保存的记忆{props.standalone && filteredEntries && ` · ${filteredEntries.length} 条${entries?.nextAfterId ? '（已加载）' : ''}`}</h3>
          {filteredEntries?.length === 0 && <p className="work-memory-empty">{entryQuery.trim() ? '已加载的记忆中没有匹配项。' : '此位置没有已保存的记忆。'}</p>}
          {filteredEntries && filteredEntries.length > 0 && <ul className="memory-settings-list">
            {filteredEntries.map(item => {
              const selected = visibleMemoryEntry(item, detail);
              return <li key={item.entryId}>
                <div className="memory-settings-record">
                  <div><strong>记忆 #{item.entryId}</strong><p className="memory-settings-muted">{memoryStatus(item.state)}{item.identityActive ? '' : ' · 原连接已失效'}
                    {item.grants.map(grant => ' · ' + memoryGrantLabels[grant.kind])}</p></div>
                  <div className="memory-settings-actions">
                    <button type="button" aria-expanded={Boolean(selected)} disabled={busy || !item.identityActive || !item.grants.length
                      || item.state !== 'active' || !view.identity || searchResult?.status === 'unavailable'} onClick={() => {
                      if (selected) { setDetail(null); return; }
                      setDetail(null);
                      void run(async token => {
                        const value = need(await client!.readEntry({ entryId: item.entryId }));
                        if (generation.current !== token) return;
                        if (!visibleMemoryEntry(item, value)) throw Error('记忆或授权已变化，请刷新后核对。');
                        setDetail(value);
                      });
                    }}>{selected ? '收起记忆' : '查看记忆'}</button>
                    {item.state === 'active' && <button className="memory-settings-danger" type="button" disabled={busy || !view.identity || !item.identityActive} onClick={() => void run(async token => {
                      if (!window.confirm(`遗忘记忆 #${item.entryId}？将从原 OpenViking 服务中删除这条记忆，保留原会话。`)) return;
                      setDetail(null); setSearchResult(null);
                      const requestId = crypto.randomUUID(), result = await client!.forget({ entryId: item.entryId, expectedRevision: item.revision, requestId, confirmed: true });
                      if (!result.ok) throw Error('删除结果待确认，请在待确认操作中检查原删除请求。');
                      if (generation.current === token) { setMessage(`删除${memoryStatus(result.data.state)}。`); await load(token); }
                    })}>{props.standalone ? '遗忘' : '删除记忆'}</button>}
                  </div>
                </div>
                {selected && props.standalone && <AuthorizedMemory entry={selected} enabled={view.settings.recallEnabled}
                  busy={busy} close={()=>setDetail(null)} toggle={toggleRecall}/>}
                {selected && !props.standalone && <div className="memory-settings-source">
                  <strong>记忆内容</strong><p className="memory-settings-copy">{selected.content ?? '内容已不可用。'}</p>
                  {selected.origin && <p>来源 · {selected.origin.inputId !== null ? `对话消息 #${selected.origin.inputId}` : `发票处理阶段 #${selected.origin.phaseId}`}</p>}
                  <p>授权范围 · {selected.grants.map(grant => memoryGrantLabels[grant.kind]).join('、') || '无'}</p>
                </div>}
              </li>;
            })}
          </ul>}
          {entries?.nextAfterId && <button type="button" disabled={busy} onClick={() => void run(async token => {
            const next = need(await client!.listEntries({ afterId: entries.nextAfterId!, limit: 30 }));
            if (generation.current === token) setEntries({ items: [...entries.items, ...next.items], nextAfterId: next.nextAfterId });
          })}>更多记忆</button>}
        </div>
      </>}
    </div>
    <div className="memory-settings-content" role="tabpanel" id={`${sectionId}-panel-operations`} aria-labelledby={`${sectionId}-tab-operations`} tabIndex={0} hidden={section !== 'operations'}>
      {view && kinds.map(kind => <div className="memory-settings-block" key={kind}>
        <h3>{memoryOperationNames[kind]}记录</h3>
        {operations[kind]?.items.length === 0 && <p className="memory-settings-muted">暂无{memoryOperationNames[kind]}记录。</p>}
        <ul className="memory-settings-list">{operations[kind]?.items.map(operation => <li className="memory-settings-record" key={operation.operationId}>
          <div><strong>{memoryStatus(operation.state)}</strong>
            <p className="memory-settings-muted"><time dateTime={operation.updatedAt}>{new Date(operation.updatedAt).toLocaleString('zh-CN')}</time></p>
          </div>
          <div className="memory-settings-actions">
            {kind === 'remember' && operation.requestId && ['pending', 'unknown'].includes(operation.state) && <button type="button" disabled={busy}
              onClick={() => void run(async token => { const result = need(await client!.reconcileRememberById({ operationId: operation.operationId, requestId: operation.requestId! }));
                if (generation.current === token) { setMessage(`原保存请求：${memoryStatus(result.result.state)}。`); await load(token); } })}>检查原保存请求</button>}
            {kind === 'sync' && target === 'local' && operation.state === 'unknown' && <>
              <button type="button" disabled={busy}
                onClick={() => void run(async token => { const result = need(await client!.reconcileSync(operation.operationId));
                  if (generation.current === token) { setMessage(`原同步：${memoryStatus(result.state)}。`); await load(token); } })}>检查原同步</button>
              <button type="button" className="memory-settings-danger" disabled={busy}
                onClick={() => void run(async token => {
                  if (!window.confirm('确认放弃本次同步？远端结果可能仍未知，后续批次将停止发送到原会话。')) return;
                  const result = need(await client!.reconcileSync(operation.operationId, true));
                  if (generation.current === token) { setMessage(`原同步：${memoryStatus(result.state)}。`); await load(token); }
                })}>放弃同步</button>
            </>}
            {kind === 'forget' && operation.entryId && operation.requestId && ['pending', 'unknown'].includes(operation.state) &&
              <button type="button" disabled={busy} onClick={() => void run(async token => {
                const result = need(await client!.forget({ entryId: operation.entryId!, operationId: operation.operationId, requestId: operation.requestId! }));
                if (generation.current === token) { setMessage(`原删除请求：${memoryStatus(result.state)}。`); await load(token); }
              })}>检查原删除请求</button>}
          </div>
        </li>)}</ul>
        {operations[kind]?.nextAfterId && <button type="button" disabled={busy} onClick={() => void run(async token => {
          const previous = operations[kind]!, next = need(await client!.listOperations({ kind, afterId: previous.nextAfterId!, limit: 30 }));
          if (generation.current === token) setOperations(current => ({ ...current, [kind]: { items: [...previous.items, ...next.items], nextAfterId: next.nextAfterId } }));
        })}>更多{memoryOperationNames[kind]}记录</button>}
      </div>)}
    </div>
  </section>;
}
