import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import type { ExtensionCatalog, ExtensionSelection, ExtensionSelectionResult, SessionExtensionView,
  ExtensionCommandReceipt, ExtensionDisposeReceipt, ExtensionInstanceView, ProductSettings, RuntimeState, SessionPage, ExtensionCatalogItem } from '@flowmate/contracts';
import { EMPTY_EXTENSION_SELECTION, extensionRefKey } from '../../../../packages/contracts/src/extensions.ts';
import { useRead, type ContextIdentity } from './context-state.ts';
import { SubagentDefinitions } from './subagent-definitions.tsx';

const extensionNames: Record<string, string> = { 'invoice-assist': '发票核对', subagents: '子助手' };
const extensionName = (id: string) => extensionNames[id] ?? '扩展';
const extensionDescription = (id: string) => id === 'invoice-assist' ? '核对发票来源，为复核提供依据。' : '将符合条件的只读任务交给专门的助手。';
type ExtensionConfirmation = { kind: 'clear'; revision: number } | { kind: 'release'; sessionId: number; instanceId: string };

export function ExtensionsPage({ hostEpoch, ready, settings, selectedSessionId, selectedSessionTitle, refreshToken, onSaved, sidebar, onSelect, leaveGuard }: {
  hostEpoch: number; ready: boolean; settings: ProductSettings; selectedSessionId: number | null;
  selectedSessionTitle?: string; refreshToken: number; onSaved(): Promise<void>; sidebar: HTMLDivElement | null; onSelect(): void;
  leaveGuard: RefObject<(() => Promise<boolean>) | null>;
}) {
  const [managedSessionId, setManagedSessionId] = useState<number | null>(null);
  const sessionId = managedSessionId ?? selectedSessionId ?? 0;
  const [notice, setNotice] = useState(''), [refreshRequired, setRefreshRequired] = useState(false);
  const [sessionNotice, setSessionNotice] = useState('');
  const [selectedKey, setSelectedKey] = useState<string | null>(null), [managingRoles, setManagingRoles] = useState(false);
  const [confirmation, setConfirmation] = useState<ExtensionConfirmation | null>(null);
  const [stopping, setStopping] = useState(false);
  const [unconfirmedReleases, setUnconfirmedReleases] = useState<Record<number, string>>({});
  const unconfirmedInstance = unconfirmedReleases[sessionId];
  const rowButton = useRef<HTMLButtonElement>(null);
  const actionButton = useRef<HTMLElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const menu = useRef<HTMLDetailsElement>(null);
  const manageRolesButton = useRef<HTMLButtonElement>(null);
  const handlingSession = useRef(false);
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
  const currentExtension = useRef(selectedKey); currentExtension.current = selectedKey;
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
  async function refreshSessions(more = false) {
    if (!ready) return;
    const before = more ? sessions.state.data?.next : null;
    if (more && !before) return;
    await sessions.read('sessions', () => window.flowmate.listSessions(before ? { before } : undefined), () => true,
      more ? (previous, next) => ({ ...next, items: [...(previous?.items ?? []),
        ...next.items.filter(item => !previous?.items.some(old => old.sessionId === item.sessionId))] }) : undefined);
  }
  async function refreshSession(manual = false) {
    if (!ready || epoch.current !== hostEpoch || currentSession.current !== sessionId) return;
    const [, view] = await Promise.all([
      runtime.read('runtime', () => window.flowmate.queryRuntimeState(), () => true),
      ...(sessionId ? [
        live.read('instance', () => window.flowmate.querySessionExtensions({ sessionId }), value => value.sessionId === sessionId),
      ] : []),
    ]);
    if (manual && view && currentSession.current === sessionId && unconfirmedInstance) {
      const original = view.instances.find(item => item.instanceId === unconfirmedInstance);
      if (original?.state === 'disposed') setSessionNotice('已确认会话运行资源已释放。');
      else if (original) setSessionNotice('已核对原会话状态。如需释放，请重新确认。');
      else {
        setSessionNotice('原实例暂时不可见，释放结果仍待确认。');
        return;
      }
      setUnconfirmedReleases(previous => {
        const next = { ...previous }; delete next[sessionId]; return next;
      });
    }
  }
  useEffect(() => {
    setNotice(''); setRefreshRequired(false);
    if (ready) { void refreshCatalog(); void refreshSessions(); }
  }, [hostEpoch, ready]);
  useEffect(() => { if (ready) void refreshCatalog(); }, [settings.revision]);
  useEffect(() => { setSessionNotice(''); }, [hostEpoch, sessionId]);
  useEffect(() => { if (ready) void refreshSession(); }, [hostEpoch, ready, sessionId, refreshToken]);
  useLayoutEffect(() => {
    if (!confirmation) return;
    const element = dialog.current;
    element?.showModal();
    return () => { element?.close(); actionButton.current?.focus({ preventScroll: true }); };
  }, [confirmation]);
  async function save(selection: ExtensionSelection) {
    const expectedRevision = configuration.revision, originalEpoch = hostEpoch;
    ++catalogRefresh.current; // A catalog read started before this write cannot confirm its unknown receipt.
    setNotice('');
    let dependencyBlocked = false;
    const result = await saving.read(`save:${expectedRevision}`, async () => {
      const response = await window.flowmate.updateExtensionSelection({ expectedRevision, selection });
      dependencyBlocked = !response.ok && response.error.code === 'resource_dependency_missing';
      return response;
    },
      value => value.revision === expectedRevision + 1 && JSON.stringify(value.selection) === JSON.stringify(selection));
    if (epoch.current !== originalEpoch) return;
    if (!result) {
      if (dependencyBlocked) setNotice('已选技能或业务指令依赖此扩展。请先调整相关选择。');
      else setRefreshRequired(true);
      return;
    }
    setNotice('已保存，将用于后续请求。'); await onSaved(); await refreshCatalog();
  }
  const items = catalog.state.data?.items ?? [];
  const selectedItem = items.find(item => extensionRefKey(item.ref) === selectedKey);
  const instances = live.state.data?.instances ?? [], active = runtime.state.data?.active;
  const selectedInstance = selectedItem && instances.find(instance => extensionRefKey(instance.ref) === selectedKey);
  const executing = active?.kind !== 'provider' && active?.sessionId === sessionId;
  const actionPending = command.state.pending || releasing.state.pending || stopping;
  const managementBusy = !ready || !sessionId || live.state.pending || Boolean(live.state.error) || runtime.state.pending
    || Boolean(runtime.state.error) || !runtime.state.data || Boolean(executing) || actionPending;
  const savedSettings = originalSettings.state.data && originalSettings.state.data.revision > settings.revision ? originalSettings.state.data : settings;
  const configuration = catalog.state.data && catalog.state.data.revision >= savedSettings.revision ? catalog.state.data
    : { revision: savedSettings.revision, selection: savedSettings.extensions ?? EMPTY_EXTENSION_SELECTION };
  const selected = configuration.selection;
  const configurationBusy = !ready || saving.state.pending || refreshRequired;
  const sessionOptions = sessions.state.data?.items ?? [];
  const chosenSession = sessionOptions.find(item => item.sessionId === sessionId);
  const sessionName = chosenSession?.title || (sessionId === selectedSessionId ? selectedSessionTitle : undefined) || '当前会话';
  const isEnabled = (item: ExtensionCatalogItem) => selected.enabledExtensions.some(ref => extensionRefKey(ref) === extensionRefKey(item.ref));
  function toggle(item: ExtensionCatalogItem) {
    if (configurationBusy || !isEnabled(item) && !item.compatibility.available) return;
    const remaining = selected.enabledExtensions.filter(ref => ref.id !== item.ref.id);
    void save({ enabledExtensions: isEnabled(item) ? remaining : [...remaining, item.ref]
      .sort((a, b) => Number(a.id === 'subagents') - Number(b.id === 'subagents')) });
  }
  async function diagnose(instance: ExtensionInstanceView) {
    if (managementBusy || handlingSession.current || instance.ref.id !== 'invoice-assist') return;
    handlingSession.current = true; setSessionNotice('');
    try {
      const result = await command.read(`command:${instance.instanceId}`, () => window.flowmate.executeExtensionCommand({ sessionId,
        expectedInstanceId: instance.instanceId, name: 'invoice-assist', arguments: '' }),
      value => value.sessionId === sessionId && value.instanceId === instance.instanceId);
      if (currentSession.current === sessionId && currentExtension.current === selectedKey)
        setSessionNotice(result ? '发票核对扩展检查通过。' : '检查结果待确认，请刷新会话状态。');
      await refreshSession();
    } finally { handlingSession.current = false; }
  }
  async function release(instance: ExtensionInstanceView) {
    if (managementBusy || handlingSession.current || unconfirmedInstance) return;
    handlingSession.current = true; setSessionNotice('');
    try {
      const result = await releasing.read(`release:${instance.instanceId}`, () => window.flowmate.disposeSessionExtensions({ sessionId,
        expectedInstanceId: instance.instanceId }), value => value.sessionId === sessionId && value.instanceId === instance.instanceId);
      if (!result?.report.closed) setUnconfirmedReleases(previous => ({ ...previous, [sessionId]: instance.instanceId }));
      if (currentSession.current === sessionId)
        setSessionNotice(result?.report.closed ? '已释放会话扩展。' : '释放结果待确认，请先刷新原会话。');
      await refreshSession();
    } finally { handlingSession.current = false; }
  }
  async function stopSessionRun() {
    if (actionPending || handlingSession.current || !executing || !active?.runId) return;
    handlingSession.current = true; setStopping(true); setSessionNotice('');
    try {
      const result = await window.flowmate.cancelRun(active.runId);
      setSessionNotice(result.ok ? '已请求停止，请核对会话状态。' : '停止结果待确认，请刷新会话状态。');
      await refreshSession();
    } catch { setSessionNotice('停止结果待确认，请刷新会话状态。'); }
    finally { handlingSession.current = false; setStopping(false); }
  }
  function open(item: ExtensionCatalogItem, trigger: HTMLButtonElement) {
    rowButton.current = trigger;
    setSelectedKey(extensionRefKey(item.ref)); setSessionNotice(''); onSelect();
  }
  function closeDetail() {
    setSelectedKey(null); setSessionNotice('');
    rowButton.current?.focus({ preventScroll: true });
  }
  const releaseLocked = Boolean(unconfirmedInstance);
  const canRelease = selectedInstance && selectedInstance.state !== 'disposed' && !managementBusy && !releaseLocked;
  const canConfirm = confirmation?.kind === 'clear' ? !configurationBusy && confirmation.revision === configuration.revision
    : canRelease && confirmation?.sessionId === sessionId && confirmation?.instanceId === selectedInstance?.instanceId;
  function confirmAction() {
    if (!confirmation || !canConfirm) return;
    setConfirmation(null);
    if (confirmation.kind === 'clear') void save(EMPTY_EXTENSION_SELECTION);
    else if (selectedInstance) void release(selectedInstance);
  }
  function switchControl(item: ExtensionCatalogItem) {
    const enabled = isEnabled(item);
    return <button type="button" role="switch" aria-checked={enabled} aria-label={(enabled ? '禁用' : '启用') + extensionName(item.ref.id)}
      className="skills-switch extension-switch" disabled={configurationBusy || !enabled && !item.compatibility.available}
      onClick={() => toggle(item)}><span aria-hidden="true" /></button>;
  }
  const extensionStatus = selectedInstance?.state === 'disposed' ? '已释放'
    : selectedInstance?.state === 'active' && selectedInstance.admission === 'open' ? '已加载 · 可用' : '暂不可用';
  const refresh = () => { void refreshCatalog(); void refreshSessions(); void refreshSession(true); };
  return <section className="page-content extensions-workbench">
    {!managingRoles ? <>
      <div className="work-memory-context"><span>扩展</span><small>桌面端</small></div>
      <header className="page-heading extensions-heading"><div>
        <h1>扩展与权限</h1><p>选择扩展查看命令和依赖，在右侧核对当前会话的运行状态。</p>
      </div>
        <div className="extension-actions">
          <button type="button" className="secondary-button" disabled={!ready || saving.state.pending || actionPending}
            onClick={refresh}>刷新扩展</button>
          <details ref={menu} className="extensions-menu" onKeyDown={event => {
            if (event.key === 'Escape' && menu.current?.open) {
              menu.current.open = false; menu.current.querySelector('summary')?.focus();
            }
          }}>
            <summary className="secondary-button">更多 <span aria-hidden="true">⌄</span></summary>
            <div><button className="text-button" type="button" disabled={configurationBusy} onClick={() => {
              actionButton.current = menu.current?.querySelector('summary') ?? null;
              if (menu.current) menu.current.open = false;
              setConfirmation({ kind: 'clear', revision: configuration.revision });
            }}>清除扩展选择</button></div>
          </details>
        </div>
      </header>
      {notice && <p className="extension-notice" role="status">{notice}</p>}
      {!ready && <p className="extension-notice" role="alert">工作台暂不可用。</p>}
      {(catalog.state.error || originalSettings.state.error) && <p className="extension-notice" role="alert">暂无法读取扩展状态，请刷新后重试。</p>}
      {refreshRequired && <p className="extension-notice" role="alert">请先刷新并确认原选择，再重试。</p>}
      <div className="extensions-split">
        <section className="extensions-directory" aria-label="扩展配置">
          {catalog.state.pending && !items.length && <p className="extension-empty">正在读取扩展…</p>}
          {catalog.state.data && !items.length && <p className="extension-empty">暂无可管理的扩展。</p>}
          {items.map(item => {
            const key = extensionRefKey(item.ref), name = extensionName(item.ref.id);
            return <article className="extension-row" data-selected={selectedKey === key} key={key}>
              <div className="extension-row-copy">
                <button type="button" className="extension-row-name" aria-current={selectedKey === key ? 'true' : undefined}
                  aria-controls={selectedKey ? 'extension-detail-pane' : undefined} onClick={event => open(item, event.currentTarget)}>{name}</button>
                <p>{extensionDescription(item.ref.id)}</p>
              </div>
              {switchControl(item)}
              <div className="extension-row-facts"><span className="extension-badge" data-ready={item.compatibility.available}>
                {item.compatibility.available ? '可用' : '不兼容'}</span><span>{isEnabled(item) ? '已启用' : '已停用'}</span></div>
            </article>;
          })}
          {catalog.state.data && selected.enabledExtensions.some(ref => !items.some(item => extensionRefKey(item.ref) === extensionRefKey(ref)))
            && <p className="extension-empty" role="alert">已保存的扩展选择包含不可用的版本。可在「更多」清除选择。</p>}
        </section>
        {selectedKey && <section className="extension-detail" id="extension-detail-pane" aria-label="扩展详情" onKeyDown={event => {
          if (event.key === 'Escape') { event.preventDefault(); closeDetail(); }
        }}>
          <header className="extension-detail-header">
            <h2>{selectedItem ? extensionName(selectedItem.ref.id) : '扩展不可用'}</h2>
            <button type="button" className="text-button" aria-label="关闭扩展详情" onClick={closeDetail}>关闭</button>
          </header>
          {selectedItem && <div className="extension-detail-content">
            <p>{extensionDescription(selectedItem.ref.id)}</p>
            <section><h3>使用条件</h3>
              <p>{selectedItem.compatibility.available ? '与当前工作台兼容。' : '当前工作台无法加载此版本，请核对可用的扩展。'}</p>
              <p>{selectedItem.ref.id === 'invoice-assist' ? '在允许核对来源的发票任务中使用。' : '子助手仅执行当前任务允许的只读工作。'}</p>
            </section>
            <section><h3>生效范围</h3><p>启停用于后续符合条件的请求。当前会话的加载状态可在右栏核对。</p></section>
            <div className="extension-detail-setting"><span>{isEnabled(selectedItem) ? '已启用' : '已停用'}</span>{switchControl(selectedItem)}</div>
            {selectedItem.ref.id === 'subagents' && <button ref={manageRolesButton} className="secondary-button" type="button"
              onClick={() => setManagingRoles(true)}>管理子助手</button>}
          </div>}
        </section>}
      </div>
    </> : <SubagentDefinitions hostEpoch={hostEpoch} ready={ready} leaveGuard={leaveGuard} onBack={() => {
      setManagingRoles(false); requestAnimationFrame(() => manageRolesButton.current?.focus());
    }} />}
    {confirmation && <dialog ref={dialog} className="invoice-work-dialog extension-dialog" aria-labelledby="extension-confirm-title"
      onCancel={event => { event.preventDefault(); setConfirmation(null); }}>
      <h2 id="extension-confirm-title">{confirmation.kind === 'clear' ? '清除扩展选择' : '释放会话运行资源'}</h2>
      <p>{confirmation.kind === 'clear' ? '将停用所有已保存的扩展选择。当前已加载的会话扩展继续按原配置运行。'
        : `将释放「${sessionName}」的运行资源，包括该会话已加载的扩展。历史与已保存的扩展选择都会保留。`}</p>
      <div className="extension-actions">
        <button type="button" className="secondary-button" autoFocus onClick={() => setConfirmation(null)}>取消</button>
        <button type="button" className="primary-button" disabled={!canConfirm} onClick={confirmAction}>
          {confirmation.kind === 'clear' ? '确认清除选择' : '确认释放'}</button>
      </div>
    </dialog>}
    {sidebar && createPortal(<section className="extension-session" aria-label="会话扩展状态">
      <h2>会话扩展状态</h2>
      <label className="field"><span>会话</span>
        <select aria-label="会话" value={sessionId} disabled={!ready || actionPending}
          onChange={event => setManagedSessionId(Number(event.target.value))}>
          <option value={0}>选择会话</option>
          {!!sessionId && !chosenSession && <option value={sessionId}>{sessionName}</option>}
          {sessionOptions.map(item => <option key={item.sessionId} value={item.sessionId}>
            {item.title || '未命名会话'}{sessionOptions.some(other => other !== item && other.title === item.title)
              ? ' · ' + new Date(item.updatedAt).toLocaleString('zh-CN') : ''}{item.status === 'archived' ? ' · 已归档' : ''}</option>)}
        </select>
      </label>
      {sessions.state.data?.next && <button className="text-button" type="button" disabled={!ready || sessions.state.pending}
        onClick={() => void refreshSessions(true)}>加载更早会话</button>}
      {sessions.state.error && <p role="alert">会话列表无法读取，请刷新扩展。</p>}
      {!sessionId && !sessions.state.pending && sessions.state.data && !sessionOptions.length && <p>暂无可选会话。</p>}
      {!!sessionId && <button className="text-button" type="button" disabled={!ready || actionPending || live.state.pending}
        onClick={() => void refreshSession(true)}>刷新会话状态</button>}
      {live.state.pending && <p data-testid="extension-session-pending">正在读取会话扩展…</p>}
      {live.state.error && <p role="alert">无法读取该会话的扩展状态，请刷新后核对。</p>}
      {runtime.state.error && <p role="alert">暂无法确认会话是否空闲。</p>}
      {!!sessionId && !live.state.pending && live.state.data && !live.state.error && (!selectedItem || !selectedInstance) &&
        <p>{selectedItem ? '该会话暂未加载扩展。' : '从中栏选择一项扩展，查看该会话的状态。'}</p>}
      {selectedItem && selectedInstance && !live.state.error && <article className="extension-instance" data-testid="extension-instance">
        <h3>{extensionName(selectedInstance.ref.id)}</h3><p>{extensionStatus}</p>
        {selectedInstance.lastError && <p>此扩展暂无法正常使用。先刷新核对状态。</p>}
        <div className="extension-actions">
          {selectedInstance.ref.id === 'invoice-assist' && <button className="secondary-button" type="button"
            disabled={managementBusy || chosenSession?.status === 'archived' || runtime.state.data?.blocked
              || selectedInstance.state !== 'active' || selectedInstance.admission !== 'open'}
            onClick={() => void diagnose(selectedInstance)}>检查发票核对扩展</button>}
          <button className="secondary-button" type="button" disabled={!canRelease} onClick={event => {
            actionButton.current = event.currentTarget;
            setConfirmation({ kind: 'release', sessionId, instanceId: selectedInstance.instanceId });
          }}>释放会话运行资源</button>
        </div>
      </article>}
      {executing && active?.runId && <div className="extension-session-busy">
        <p>会话正在处理。停止结果确认后可继续检查或释放。</p>
        <button className="secondary-button" type="button" disabled={!ready || actionPending}
          onClick={() => void stopSessionRun()}>{stopping ? '正在停止…' : '停止本次处理'}</button>
      </div>}
      {releaseLocked && <p role="alert">释放结果待确认。请刷新此会话后核对。</p>}
      {sessionNotice && <p role="status">{sessionNotice}</p>}
    </section>, sidebar)}
  </section>;
}
