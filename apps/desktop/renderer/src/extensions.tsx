import { useEffect, useRef, useState } from 'react';
import type { ExtensionCatalog, ExtensionSelection, ExtensionSelectionResult, SessionExtensionView,
  ExtensionCommandReceipt, ExtensionDisposeReceipt, ExtensionInstanceView, ProductSettings, RuntimeState, SessionPage } from '@flowmate/contracts';
import { EMPTY_EXTENSION_SELECTION, extensionRefKey } from '../../../../packages/contracts/src/extensions.ts';
import { useRead, type ContextIdentity } from './context-state.ts';
import { SubagentDefinitions } from './subagent-definitions.tsx';

const extensionNames: Record<string, string> = { 'invoice-assist': '发票核对', subagents: '子助手' };
const extensionName = (id: string) => extensionNames[id] ?? '扩展';

export function ExtensionsPage({ hostEpoch, ready, settings, selectedSessionId, refreshToken, onSaved, summary = false }: {
  hostEpoch: number; ready: boolean; settings: ProductSettings; selectedSessionId: number | null;
  refreshToken: number; onSaved(): Promise<void>; summary?: boolean;
}) {
  const [sessionId, setSessionId] = useState(selectedSessionId ?? 0);
  const [notice, setNotice] = useState(''), [refreshRequired, setRefreshRequired] = useState(false);
  const hostIdentity: ContextIdentity = { hostEpoch, sessionId: 0, runId: null, selectionToken: 0 };
  const identity: ContextIdentity = { hostEpoch, sessionId, runId: null, selectionToken: 0 };
  const catalog = useRead<ExtensionCatalog>(hostIdentity), saving = useRead<ExtensionSelectionResult>(hostIdentity);
  const originalSettings = useRead<ProductSettings>(hostIdentity);
  const sessions = useRead<SessionPage>(hostIdentity);
  const live = useRead<SessionExtensionView>(identity);
  const runtime = useRead<RuntimeState>(hostIdentity), command = useRead<ExtensionCommandReceipt>({ ...identity, runId: null });
  const releasing = useRead<ExtensionDisposeReceipt>({ ...identity, runId: null });
  const epoch = useRef(hostEpoch); epoch.current = hostEpoch;
  const currentSession = useRef(sessionId); currentSession.current = sessionId;
  const catalogRefresh = useRef(0);
  async function refreshCatalog() {
    if (epoch.current !== hostEpoch) return;
    const ticket = ++catalogRefresh.current;
    const value = await catalog.read('catalog', () => window.flowmate.listExtensions(), value => value.revision >= settings.revision);
    if (ticket !== catalogRefresh.current || epoch.current !== hostEpoch) return;
    if (value) { setRefreshRequired(false); return; }
    const saved = await originalSettings.read('settings', async () => {
      const state = await window.flowmate.getState(); return state.ok ? { ok: true, data: state.data.settings } : state;
    }, value => value.revision >= settings.revision);
    if (saved && ticket === catalogRefresh.current && epoch.current === hostEpoch) setRefreshRequired(false);
  }
  async function refreshSession() {
    if (!ready || epoch.current !== hostEpoch || currentSession.current !== sessionId) return;
    await Promise.all([
      runtime.read('runtime', () => window.flowmate.queryRuntimeState(), () => true),
      ...(sessionId ? [
        live.read('instance', () => window.flowmate.querySessionExtensions({ sessionId }), value => value.sessionId === sessionId),
      ] : []),
    ]);
  }
  useEffect(() => {
    setNotice(''); setRefreshRequired(false);
    if (ready) { void refreshCatalog(); void sessions.read('sessions', () => window.flowmate.listSessions(), () => true); void refreshSession(); }
  }, [hostEpoch, ready]);
  useEffect(() => { if (ready) void refreshCatalog(); }, [settings.revision]);
  useEffect(() => { setNotice(''); if (ready) void refreshSession(); }, [sessionId]);
  useEffect(() => { if (ready) void refreshSession(); }, [refreshToken]);
  async function save(selection: ExtensionSelection) {
    const expectedRevision = configuration.revision, originalEpoch = hostEpoch;
    ++catalogRefresh.current; // A catalog read started before this write cannot confirm its unknown receipt.
    setNotice('');
    const result = await saving.read(`save:${expectedRevision}`, () => window.flowmate.updateExtensionSelection({ expectedRevision, selection }),
      value => value.revision === expectedRevision + 1 && JSON.stringify(value.selection) === JSON.stringify(selection));
    if (epoch.current !== originalEpoch) return;
    if (!result) { setRefreshRequired(true); return; }
    setNotice('已保存，将用于后续请求。'); await onSaved(); await refreshCatalog();
  }
  const instances = live.state.data?.instances ?? [], active = runtime.state.data?.active;
  const executing = active?.kind !== 'provider' && active?.sessionId === sessionId;
  const actionPending = command.state.pending || releasing.state.pending;
  const managementBusy = !ready || !sessionId || live.state.pending || runtime.state.pending || !runtime.state.data || Boolean(executing) || actionPending;
  const savedSettings = originalSettings.state.data && originalSettings.state.data.revision > settings.revision ? originalSettings.state.data : settings;
  const configuration = catalog.state.data && catalog.state.data.revision >= savedSettings.revision ? catalog.state.data
    : { revision: savedSettings.revision, selection: savedSettings.extensions ?? EMPTY_EXTENSION_SELECTION };
  const selected = configuration.selection;
  const configurationBusy = !ready || saving.state.pending || refreshRequired;
  async function diagnose(instance: ExtensionInstanceView) {
    if (managementBusy || instance.ref.id !== 'invoice-assist') return;
    const result = await command.read(`command:${instance.instanceId}`, () => window.flowmate.executeExtensionCommand({ sessionId,
      expectedInstanceId: instance.instanceId, name: 'invoice-assist', arguments: '' }),
    value => value.sessionId === sessionId && value.instanceId === instance.instanceId);
    if (result) setNotice('发票核对扩展检查通过。');
    await refreshSession();
  }
  async function release(instance: ExtensionInstanceView) {
    if (managementBusy) return;
    const result = await releasing.read(`release:${instance.instanceId}`, () => window.flowmate.disposeSessionExtensions({ sessionId,
      expectedInstanceId: instance.instanceId }), value => value.sessionId === sessionId && value.instanceId === instance.instanceId);
    if (result) setNotice(result.report.closed ? '已释放会话扩展。' : '释放尚未完成，请核对后重试。');
    await refreshSession();
  }
  return <section className={summary ? 'connection-plugins' : 'page-content'}><div className="page-heading"><div>{summary ? <h2>已连接的扩展</h2> : <h1>扩展</h1>}
    <p>启用或管理 Flowmate 扩展。</p></div>
    <button className="secondary-button" disabled={!ready || saving.state.pending || actionPending}
      onClick={() => { void refreshCatalog(); void refreshSession(); }}>刷新扩展</button></div>
    {notice && <p role="status">{notice}</p>}{!ready && <p role="alert">工作台暂不可用。</p>}
    {[catalog.state.error, originalSettings.state.error, saving.state.error, live.state.error, runtime.state.error, sessions.state.error].some(Boolean) && <p role="alert">暂无法读取扩展状态，请刷新后重试。</p>}
    {command.state.error && <p role="alert">未能确认扩展检查结果，请刷新后核对。</p>}
    {releasing.state.error && <p role="alert">释放结果待确认，请刷新后核对。</p>}
    {refreshRequired && <p role="alert">请先刷新并确认原选择，再重试。</p>}
    <section className="panel plugin-list" aria-label="扩展配置">
      {!summary && <button className="text-button" disabled={configurationBusy} onClick={() => void save(EMPTY_EXTENSION_SELECTION)}>清除扩展选择</button>}
      {catalog.state.data?.items.map(item => {
        const enabled = selected.enabledExtensions.some(ref => extensionRefKey(ref) === extensionRefKey(item.ref));
        return <article className="plugin-row" key={extensionRefKey(item.ref)}><div className="skill-row-main"><div className="skill-row-copy"><h3>{extensionName(item.ref.id)}</h3>
          <p>{item.ref.id === 'invoice-assist' ? '核对发票来源，为复核提供依据。' : item.ref.id === 'subagents' ? '将只读任务交给专门的助手。' : 'Flowmate 已连接的扩展。'}</p>
          <p>{enabled ? '已启用' : '已禁用'}{!item.compatibility.available && ' · 与当前工作台不兼容'}</p></div>
          {!summary && <button type="button" role="switch" aria-checked={enabled} aria-label={`${enabled ? '禁用' : '启用'}${extensionName(item.ref.id)}`}
            className="resource-switch" disabled={configurationBusy || !enabled && !item.compatibility.available}
            onClick={() => void save({ enabledExtensions: enabled ? selected.enabledExtensions.filter(ref => ref.id !== item.ref.id)
              : [...selected.enabledExtensions, item.ref].sort((a, b) => Number(a.id === 'subagents') - Number(b.id === 'subagents')) })}><span /></button>}</div>
          {!summary && item.ref.id === 'subagents' && <details className="plugin-details"><summary>管理子助手</summary>
            <SubagentDefinitions hostEpoch={hostEpoch} ready={ready} /></details>}
        </article>;
      })}
      {selected.enabledExtensions.some(ref => !catalog.state.data?.items.some(item => extensionRefKey(item.ref) === extensionRefKey(ref)))
        && <p role="alert">选中的扩展不可用，请清除选择或选用可用扩展。</p>}
      {!summary && <p className="plugin-save-note">更改用于后续对话，已经启用的会话扩展沿用当前设置。</p>}
    </section>
    {!summary && <><details className="panel plugin-details" aria-label="会话扩展操作"><summary>检查或释放会话扩展</summary><h2>选择要管理的会话</h2>
      <label>会话<select aria-label="会话" value={sessionId} disabled={!ready || actionPending}
        onChange={event => setSessionId(Number(event.target.value))}><option value={0}>选择会话</option>
        {sessions.state.data?.items.map(item => <option key={item.sessionId} value={item.sessionId}>{item.title}</option>)}</select></label>
      {live.state.pending && <p data-testid="extension-session-pending">正在检查会话扩展…</p>}
      {!instances.length && <p>该会话暂未加载扩展。</p>}
      {instances.map(instance => <article key={instance.instanceId} data-testid="extension-instance"><p>{extensionName(instance.ref.id)} · {instance.state === 'disposed' ? '已释放' : instance.state === 'active' && instance.admission === 'open' ? '可用' : '暂不可用'}</p>
        {instance.lastError && <p role="alert">此扩展无法正常使用，请检查或释放后重试。</p>}
        {instance.ref.id === 'invoice-assist' && <button className="secondary-button" disabled={managementBusy || runtime.state.data?.blocked || instance.state !== 'active' || instance.admission !== 'open'} onClick={() => void diagnose(instance)}>检查发票核对扩展</button>}{' '}
        <button className="secondary-button" disabled={managementBusy || instance.state === 'disposed'} onClick={() => void release(instance)}>释放会话扩展</button>
      </article>)}
      {executing && <p>会话正在处理，请等待停止确认后再检查或释放扩展。</p>}
      {executing && active?.runId && <button className="secondary-button" disabled={!ready || actionPending}
        onClick={async () => { await window.flowmate.cancelRun(active.runId!); await refreshSession(); }}>停止本次处理</button>}
    </details></>}
  </section>;
}
