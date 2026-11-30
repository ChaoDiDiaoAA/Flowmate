import { useEffect, useMemo, useRef, useState } from 'react';
import { createCloudPersonalBridge } from './cloud-personal-bridge.ts';
import { OpenVikingManagementPanel } from './openviking-management.tsx';
import { z } from 'zod';
import { MemoryEntriesPageSchema, MemoryEntryDetailSchema, MemoryForgetResultSchema, MemoryOperationsPageSchema, MemoryRecallResultSchema, MemorySearchRequestSchema,
  MemoryRememberRecoveryResultSchema, MemoryRememberRequestSchema, MemoryRememberResultSchema, MemorySettingsViewSchema,
  appError, fail, ok, type CloudDesktopUserCommand, type MemoryApi, type Result, type SessionInputSnapshot, type InvoiceWorkListResult, type InvoiceWorkTimelinePage } from '@flowmate/contracts';

type View = z.infer<typeof MemorySettingsViewSchema>;
type Entry = z.infer<typeof MemoryEntryDetailSchema>;
type Entries = z.infer<typeof MemoryEntriesPageSchema>;
type Operations = z.infer<typeof MemoryOperationsPageSchema>;
const kinds = ['sync', 'remember', 'forget'] as const;
const memoryOperationNames = { sync: '同步', remember: '保存', forget: '删除' };
const memoryStatuses: Record<string, string> = { completed: '已完成', complete: '已完成', pending: '等待确认', unknown: '结果待确认', failed: '失败',
  active: '可用', disabled: '已禁用', forgotten: '已删除', deleted: '已删除', skipped: '已跳过', unavailable: '不可用',
  ready: '已找到相关记忆', conflict: '与原请求不一致', empty: '没有匹配的记忆', no_match: '没有匹配的记忆' };
const memoryStatus = (state: string) => memoryStatuses[state] ?? '状态待确认';
function need<T>(result: Result<T>): T {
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

export function MemorySettingsPanel(props: { hostEpoch: number; ready: boolean; sessionId: number | null }) {
  const [workspace, setWorkspace] = useState<string | null>(null), [target, setTarget] = useState<'local' | 'cloud'>('local');
  const [view, setView] = useState<View | null>(null), [entries, setEntries] = useState<Entries | null>(null), [detail, setDetail] = useState<Entry | null>(null);
  const [operations, setOperations] = useState<Partial<Record<(typeof kinds)[number], Operations>>>({});
  const [provider, setProvider] = useState<'native' | 'openviking'>('native'), [recall, setRecall] = useState(false);
  const [capture, setCapture] = useState<'off' | 'explicit' | 'auto'>('off');
  const [source, setSource] = useState<'session' | 'work'>('session'), [inputId, setInputId] = useState('');
  const [workId, setWorkId] = useState(''), [itemId, setItemId] = useState(''), [phaseId, setPhaseId] = useState('');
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
    setWorks(null); setTimeline(null); setWorkId(''); setItemId(''); setPhaseId(''); setWorkError('');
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
    const [settings, list, ...states] = await Promise.all([client.getSettings(), client.listEntries({ limit: 30 }),
      ...kinds.map(kind => client.listOperations({ kind, limit: 30 }))]);
    if (generation.current !== token) return;
    const next = need(settings); setView(next); setProvider(next.settings.provider); setRecall(next.settings.recallEnabled); setCapture(next.settings.captureMode);
    setEntries(need(list)); setOperations(Object.fromEntries(states.map((value, index) => [kinds[index]!, need(value)]))); setDetail(null); setSearchResult(null);
  }
  useEffect(() => {
    const token = ++generation.current; setBusy(false); setView(null); setEntries(null); setOperations({}); setDetail(null); setError(null); setMessage(null);
    void load(token).catch(cause => { if (generation.current === token) setError(cause instanceof Error ? cause.message : '记忆服务暂不可用。'); });
    return () => { generation.current++; };
  }, [client, props.hostEpoch, props.ready]);
  useEffect(() => { setSearchResult(null); }, [target, source, inputId, workId, itemId, phaseId, searchQuery, props.sessionId]);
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
    catch (cause) { if (generation.current === token) setError(cause instanceof Error ? cause.message : '记忆操作未完成。'); }
    finally { if (generation.current === token) setBusy(false); }
  }
  const completedInputs = chatInputs.filter(item => item.processingStatus === 'completed');
  async function remember(token: number) {
    const originalSource = source === 'session' && target === 'local' && props.sessionId !== null
      ? { kind: 'session' as const, sessionId: props.sessionId, inputId: Number(inputId) }
      : { kind: 'work' as const, workId: Number(workId), itemId: Number(itemId), phaseId: Number(phaseId) };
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
    const originalSource = source === 'session' && target === 'local' && props.sessionId !== null
      ? { kind: 'session' as const, sessionId: props.sessionId, inputId: Number(inputId) }
      : { kind: 'work' as const, workId: Number(workId), itemId: Number(itemId), phaseId: Number(phaseId) };
    const parsed = MemorySearchRequestSchema.safeParse({ query: searchQuery, source: originalSource });
    if (!parsed.success) throw Error('请选择原消息或发票处理记录，并输入搜索内容。');
    const result = need(await client!.search(parsed.data));
    if (generation.current === token) setSearchResult(result);
  }
  const phases = timeline?.entries.filter(entry => entry.kind === 'phase_input_consumed' && entry.itemId !== null && entry.refs.phaseId !== undefined) ?? [];
  const workSource = <div className="memory-source-fields">
    <label>事项 <select value={workId} disabled={busy} onChange={event => {
      workSourceGeneration.current++; setWorkId(event.target.value); setItemId(''); setPhaseId(''); setTimeline(null); setWorkError('');
    }}><option value="">选择发票事项</option>{works?.items.map(item => <option key={item.workId} value={item.workId}>{item.goal}</option>)}</select></label>
    {works?.nextBeforeId && <button type="button" disabled={busy} onClick={() => void run(() => loadWorks(workSourceGeneration.current, works.nextBeforeId!))}>更多事项</button>}
    <label>处理记录 <select value={phaseId} disabled={busy || !workId} onChange={event => {
      const phase = phases.find(entry => String(entry.refs.phaseId) === event.target.value);
      setItemId(phase?.itemId?.toString() ?? ''); setPhaseId(event.target.value);
    }}><option value="">选择处理记录</option>{phases.map((entry, index) => <option key={entry.key} value={entry.refs.phaseId}>
      {new Date(entry.occurredAt).toLocaleString('zh-CN')} · 处理记录 {index + 1}</option>)}</select></label>
    {timeline?.nextBefore && <button type="button" disabled={busy} onClick={() => void run(() => loadPhases(workSourceGeneration.current, timeline.nextBefore))}>更早的处理记录</button>}
    {workError && <p role="alert">{workError}</p>}
  </div>;
  return <section className="panel memory-panel" aria-label="长期记忆">
    <div className="panel-head"><div><h2>长期记忆</h2><p>本机和云端分别保存记忆。</p></div>
      <button type="button" disabled={busy || !client} onClick={() => void run(async token => {
        await load(token); if (target === 'local' && props.ready && props.sessionId !== null) await refreshInputs(token);
      })}>刷新记忆</button></div>
    <label>记忆位置 <select value={target} disabled={busy} onChange={event => { const next = event.target.value as 'local' | 'cloud';
      setTarget(next); setSource(next === 'cloud' ? 'work' : 'session'); }}>
      <option value="local">本机</option><option value="cloud" disabled={!workspace}>已连接的云端工作区</option>
    </select></label>
    <OpenVikingManagementPanel />
    {target === 'local' && <p><button type="button" disabled={busy || !props.ready} onClick={() => void run(async token => {
      const result = need(await window.flowmate.memory.configureFromFile());
      if (generation.current !== token || result.cancelled) return;
      setMessage('已保存本机连接。'); await load(token);
    })}>从文件连接 OpenViking</button></p>}
    {target === 'local' && <><p>连接文件保留在磁盘上。请使用普通用户密钥，密钥将保存到 Windows 安全存储。</p>
      <details><summary>连接文件格式</summary><pre>{`{
  "endpoint": "http://127.0.0.1:19338",
  "accountId": "your-account",
  "userId": "your-user",
  "peerId": "flowmate-agent",
  "apiKey": "your-user-key",
  "recallEnabled": false,
  "captureMode": "off"
}`}</pre></details></>}
    {error && <p role="alert">{error}</p>}{message && <p role="status">{message}</p>}
    {inputError && <p role="alert">{inputError}</p>}
    {view && <>
      <p>当前记忆服务：{view.settings.provider === 'native' ? '本机' : 'OpenViking'}; {view.identity ? '已连接' : '尚未配置外部连接'}.</p>
      <div className="memory-policy"><label>新会话使用的记忆服务 <select value={provider} disabled={busy} onChange={event => setProvider(event.target.value as 'native' | 'openviking')}>
        <option value="native">本机</option><option value="openviking" disabled={!view.identity}>OpenViking</option></select></label>
      <label className="memory-checkbox"><input type="checkbox" checked={recall} disabled={busy || !view.identity} onChange={event => setRecall(event.target.checked)} /> 检索已授权记忆</label>
      <label>保存方式 <select value={capture} disabled={busy || !view.identity} onChange={event => setCapture(event.target.value as typeof capture)}>
        <option value="off">关闭</option><option value="explicit">每次确认</option><option value="auto">自动保存已完成对话</option></select></label></div>
      <p>自动保存会把已完成对话发往 OpenViking。提取的记忆可供此位置中已授权的会话使用。发票事项目前未启用自动保存。</p>
      <button type="button" disabled={busy} onClick={() => void run(async token => {
        if (capture === 'auto' && view.settings.captureMode !== 'auto' && !window.confirm('允许把已完成对话发给 OpenViking 提取记忆？此位置中已授权的会话可以使用提取的记忆。')) return;
        need(await client!.updatePolicy({ expectedRevision: view.settings.revision, provider, recallEnabled: recall, captureMode: capture }));
        if (generation.current === token) { setMessage('记忆设置已保存。'); await load(token); }
      })}>保存记忆设置</button>
      <details><summary>保存记忆</summary>
        <p>请核对内容和来源。会话分支沿用原会话的记忆授权。</p>
        {target === 'local' && <label>来源 <select value={source} disabled={busy} onChange={event => setSource(event.target.value as typeof source)}>
          <option value="session">当前会话</option><option value="work">发票处理记录</option></select></label>}
        {source === 'session' && target === 'local' ? <label>已完成的消息 <select value={inputId} disabled={busy} onChange={event => setInputId(event.target.value)}>
          <option value="">选择原消息</option>{completedInputs.map(input => <option key={input.inputId} value={input.inputId}>{input.content.text.slice(0, 100)}</option>)}</select></label>
          : workSource}
        {source === 'session' && target === 'local' && inputCursor !== null && <button type="button" disabled={busy} onClick={() => void run(olderInputs)}>更早的消息</button>}
        <label>授权范围 <select value={scope} onChange={event => setScope(event.target.value as typeof scope)}><option value="source">当前会话或事项</option><option value="personal">{source === 'session' ? '已授权的会话' : '已授权的发票事项'}</option></select></label>
        <label className="memory-text">记忆内容 <textarea value={content} maxLength={65000} onChange={event => setContent(event.target.value)} /></label>
        <button type="button" disabled={busy || !view.identity || !content.trim()} onClick={() => void run(remember)}>确认并保存记忆</button>
      </details>
      <details><summary>搜索已授权的记忆</summary>
        <p>搜索以所选消息或发票处理记录的授权范围为准。</p>
        {target === 'local' && <label>搜索来源 <select value={source} disabled={busy} onChange={event => setSource(event.target.value as typeof source)}>
          <option value="session">当前会话</option><option value="work">发票处理记录</option></select></label>}
        {source === 'session' && target === 'local' ? <label>原消息 <select value={inputId} disabled={busy} onChange={event => setInputId(event.target.value)}>
          <option value="">选择原消息</option>{completedInputs.map(input => <option key={input.inputId} value={input.inputId}>{input.content.text.slice(0, 100)}</option>)}</select></label>
          : workSource}
        {source === 'session' && target === 'local' && inputCursor !== null && <button type="button" disabled={busy} onClick={() => void run(olderInputs)}>更早的消息</button>}
        <label>搜索内容 <input value={searchQuery} maxLength={500} onChange={event => setSearchQuery(event.target.value)} /></label>
        <button type="button" disabled={busy || !view.identity || !searchQuery.trim()} onClick={() => void run(search)}>搜索记忆</button>
        {searchResult && <div role="status"><p>搜索结果：{memoryStatus(searchResult.status)}</p>{searchResult.items.map(item => <article key={item.uri}>
          {item.truncated && <p>以下为内容摘录。</p>}<pre style={{ whiteSpace: 'pre-wrap' }}>{item.content}</pre></article>)}</div>}
      </details>
      <details><summary>已保存的记忆</summary>
        {entries?.items.map((item, index) => <article key={item.entryId}><p>记忆 {index + 1} · {memoryStatus(item.state)}{item.identityActive ? '' : ' · 原连接已失效'}</p>
          <button type="button" disabled={busy} onClick={() => void run(async token => { const value = need(await client!.readEntry({ entryId: item.entryId }));
            if (generation.current === token) setDetail(value); })}>查看记忆</button>{' '}
          {item.state === 'active' && <button type="button" disabled={busy} onClick={() => void run(async token => {
            if (!window.confirm('确认从原 OpenViking 服务中删除这条记忆？')) return;
            const requestId = crypto.randomUUID(), result = await client!.forget({ entryId: item.entryId, expectedRevision: item.revision, requestId, confirmed: true });
            if (!result.ok) throw Error('删除结果待确认，请在记忆操作中检查原请求。');
            if (generation.current === token) { setMessage(`删除${memoryStatus(result.data.state)}。`); await load(token); }
          })}>删除记忆</button>}</article>)}
        {entries?.nextAfterId && <button type="button" disabled={busy} onClick={() => void run(async token => {
          const next = need(await client!.listEntries({ afterId: entries.nextAfterId!, limit: 30 }));
          if (generation.current === token) setEntries({ items: [...entries.items, ...next.items], nextAfterId: next.nextAfterId });
        })}>更多记忆</button>}
        {detail && <article><h3>记忆内容</h3><pre style={{ whiteSpace: 'pre-wrap' }}>{detail.content ?? '内容已不可用。'}</pre>
          {detail.origin && <p>来源：{detail.origin.inputId !== null ? '对话消息' : '发票处理记录'}</p>}
          <p>授权范围：{detail.grants.map(grant => grant.kind === 'personal' ? '已授权的工作' : grant.kind === 'session' ? '原会话' : '原发票事项').join('、') || '无'}</p></article>}
      </details>
      <details><summary>记忆操作</summary>
        {kinds.map(kind => <div key={kind}><h3>{memoryOperationNames[kind]}</h3>{operations[kind]?.items.map(operation => <p key={operation.operationId}>
          {memoryStatus(operation.state)}{' '}
          {kind === 'remember' && operation.requestId && ['pending', 'unknown'].includes(operation.state) && <button type="button" disabled={busy}
            onClick={() => void run(async token => { const result = need(await client!.reconcileRememberById({ operationId: operation.operationId, requestId: operation.requestId! }));
              if (generation.current === token) { setMessage(`原保存请求：${memoryStatus(result.result.state)}。`); await load(token); } })}>检查原请求</button>}
          {kind === 'sync' && target === 'local' && operation.state === 'unknown' && <button type="button" disabled={busy}
            onClick={() => void run(async token => { const result = need(await client!.reconcileSync(operation.operationId));
              if (generation.current === token) { setMessage(`原同步：${memoryStatus(result.state)}。`); await load(token); } })}>检查原同步</button>}
          {kind === 'sync' && target === 'local' && operation.state === 'unknown' && <button type="button" disabled={busy}
            onClick={() => void run(async token => {
              if (!window.confirm('确认放弃本次同步？远端结果可能仍未知，后续批次将停止发送到原会话。')) return;
              const result = need(await client!.reconcileSync(operation.operationId, true));
              if (generation.current === token) { setMessage(`原同步：${memoryStatus(result.state)}。`); await load(token); }
            })}>放弃同步</button>}
          {kind === 'forget' && operation.entryId && operation.requestId && ['pending', 'unknown'].includes(operation.state) &&
            <button type="button" disabled={busy} onClick={() => void run(async token => {
              const result = need(await client!.forget({ entryId: operation.entryId!, operationId: operation.operationId, requestId: operation.requestId! }));
              if (generation.current === token) { setMessage(`原删除请求：${memoryStatus(result.state)}。`); await load(token); }
            })}>检查原删除请求</button>}
        </p>)}{operations[kind]?.nextAfterId && <button type="button" disabled={busy} onClick={() => void run(async token => {
          const previous = operations[kind]!, next = need(await client!.listOperations({ kind, afterId: previous.nextAfterId!, limit: 30 }));
          if (generation.current === token) setOperations(current => ({ ...current, [kind]: { items: [...previous.items, ...next.items], nextAfterId: next.nextAfterId } }));
        })}>更多{memoryOperationNames[kind]}记录</button>}</div>)}
      </details>
    </>}
  </section>;
}
