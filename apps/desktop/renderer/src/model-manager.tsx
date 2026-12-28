import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import type { ModelCatalogProvider, ModelProfile } from '@flowmate/contracts';
import './model-manager.css';

type CredentialStatus = 'configured' | 'missing' | 'unavailable';
export type ModelCheckStatus = 'unchecked' | 'checking' | 'completed' | 'failed' | 'cancelled';

const checkLabels: Record<ModelCheckStatus, string> = {
  unchecked: '尚未检查连接', checking: '正在检查模型连接…', completed: '连接通过，模型已就绪。',
  failed: '连接失败，请检查模型和密钥。', cancelled: '连接检查已停止。',
};
const checkSummary: Record<ModelCheckStatus, string> = {
  unchecked: '尚未检查', checking: '检查中', completed: '已通过', failed: '检查失败', cancelled: '检查已停止',
};
const roles = [['list','普通模型'],['evaluation','评测执行模型'],['judge','评分模型']] as const;
const protocols = ['openai-completions', 'openai-responses', 'anthropic-messages'];
type Props = {
  models: readonly ModelProfile[];
  catalog: readonly ModelCatalogProvider[];
  credentials: Readonly<Record<string, CredentialStatus | undefined>>;
  usableModels: readonly ModelProfile[];
  defaultId: string | null;
  draft: ModelProfile;
  saved: boolean;
  ready: boolean;
  saving: boolean;
  apiKey: string;
  keyReusable: boolean;
  catalogLoading: boolean;
  catalogError: string | null;
  connection: ModelCheckStatus;
  canTest: boolean;
  stoppingCheck: boolean;
  evaluation?(role:'agent'|'judge'): ReactNode;
  initialView?: 'list' | 'evaluation';
  onAdd(): void;
  onViewModel(id: string | null): void;
  onSelect(id: string): void;
  onDraft(value: ModelProfile): void;
  onKey(value: string): void;
  onRefreshCatalog(): void;
  onSave(useAsDefault: boolean): Promise<boolean>;
  onSetDefault(id: string): void;
  onRemove(replacement: string | null): Promise<boolean>;
  onRemoveKey(): Promise<boolean>;
  onCheck(): void;
  onStopCheck(): void;
};

export function modelProviderName(model: ModelProfile, catalog: readonly ModelCatalogProvider[]) {
  if (model.kind === 'custom') return '自定义连接';
  if (model.kind === 'legacy') return '旧版配置';
  return catalog.find(provider => provider.id === model.providerId)?.name ?? model.providerId ?? '目录模型';
}

function credentialLabel(model: ModelProfile, state?: CredentialStatus) {
  if (model.kind === 'legacy') return '需要重新配置';
  if (state === 'configured') return '已保存凭据';
  if (state === 'unavailable') return '无法读取凭据';
  return '待填写密钥';
}

export function ModelManager(props: Props) {
  const [view, setView] = useState<'list' | 'editor' | 'evaluation' | 'judge'>(props.initialView ?? 'list');
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('');
  const [providerQuery, setProviderQuery] = useState('');
  const [modelQuery, setModelQuery] = useState('');
  const [manualProtocol, setManualProtocol] = useState(false);
  const [confirmation, setConfirmation] = useState<'key' | 'model' | null>(null);
  const [replacement, setReplacement] = useState('');
  const [confirming, setConfirming] = useState(false);
  const [confirmationError, setConfirmationError] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const listHeading = useRef<HTMLHeadingElement>(null);
  const editorHeading = useRef<HTMLHeadingElement>(null);
  const returnTarget = useRef<{ element: HTMLButtonElement; offset: number } | null>(null);
  const actionTrigger = useRef<HTMLButtonElement | null>(null);
  const { draft } = props;
  const editingModel = props.models.find(model => model.id === draft.id);
  const state = props.credentials[draft.id];
  const provider = props.catalog.find(item => item.id === draft.providerId);
  const usable = props.usableModels.some(model => model.id === draft.id);
  const checking = props.connection === 'checking';

  useLayoutEffect(() => {
    if (!confirmation) return;
    const modal = dialog.current;
    modal?.showModal();
    return () => {
      modal?.close();
      requestAnimationFrame(() => { if (actionTrigger.current?.isConnected) actionTrigger.current.focus({ preventScroll: true }); });
    };
  }, [confirmation]);

  useLayoutEffect(() => {
    if (view !== 'editor') return;
    const main = editorHeading.current?.closest('main');
    if (main) main.scrollTop = 0;
    editorHeading.current?.focus({ preventScroll: true });
  }, [view]);

  const { onViewModel } = props;
  const viewedModelId = view === 'editor' ? editingModel?.id ?? null : null;
  useLayoutEffect(() => {
    onViewModel(viewedModelId);
    return () => onViewModel(null);
  }, [onViewModel, viewedModelId]);

  function openEditor(opener: HTMLButtonElement, modelId?: string) {
    returnTarget.current = { element: opener, offset: opener.closest('main')?.scrollTop ?? 0 };
    setProviderQuery(''); setModelQuery(''); setManualProtocol(false);
    setConfirmationError(false);
    if (modelId) props.onSelect(modelId); else props.onAdd();
    setView('editor');
  }

  function returnToList() {
    setView('list');
    requestAnimationFrame(() => {
      const prior = returnTarget.current;
      const main = listHeading.current?.closest('main');
      if (main) main.scrollTop = prior?.offset ?? 0;
      if (prior?.element.isConnected) prior.element.focus({ preventScroll: true });
      else listHeading.current?.focus({ preventScroll: true });
    });
  }

  function changeKind(kind: 'catalog' | 'custom') {
    setProviderQuery(''); setModelQuery(''); setManualProtocol(false);
    props.onKey('');
    props.onDraft({ ...draft, kind, providerId: null, baseUrl: '', api: '', model: '', contextWindow: null, maxTokens: null });
  }

  function ask(action: 'key' | 'model', opener: HTMLButtonElement) {
    actionTrigger.current = opener;
    setReplacement(''); setConfirmationError(false); setConfirmation(action);
  }

  async function confirm() {
    if (!confirmation || confirming) return;
    setConfirming(true); setConfirmationError(false);
    setConfirmation(null);
    try {
      const succeeded = confirmation === 'key' ? await props.onRemoveKey() : await props.onRemove(replacement || null);
      if (!succeeded) { setConfirmationError(true); return; }
      if (confirmation === 'model') returnToList();
    } catch { setConfirmationError(true); }
    finally { setConfirming(false); }
  }

  const matching = props.models.filter(model => {
    const keyState = props.credentials[model.id];
    return (!filter || (filter === 'configured') === (keyState === 'configured' && model.kind !== 'legacy'))
      && model.name.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase());
  });
  const grouped = new Map<string, ModelProfile[]>();
  for (const model of matching) {
    const name = modelProviderName(model, props.catalog);
    const group = grouped.get(name) ?? [];
    group.push(model); grouped.set(name, group);
  }
  const providerOptions = props.catalog.filter(item => item.id === draft.providerId
    || `${item.name} ${item.id}`.toLocaleLowerCase().includes(providerQuery.trim().toLocaleLowerCase()));
  const modelOptions = provider?.models.filter(item => item.id === draft.model
    || `${item.name} ${item.id}`.toLocaleLowerCase().includes(modelQuery.trim().toLocaleLowerCase())) ?? [];
  const apiOptions = [...new Set([...protocols, ...props.catalog.flatMap(item => item.models.map(model => model.api)), draft.api].filter(Boolean))];
  const formBusy = props.saving || checking || confirming;
  const saveDisabled = formBusy || !props.ready || draft.kind === 'legacy'
    || draft.kind === 'catalog' && Boolean(provider && !provider.authMethods.includes('api_key'));
  let connectionText = checkLabels[props.connection];
  if (!editingModel) connectionText = '请先添加模型。';
  else if (!props.saved || props.apiKey.trim()) connectionText = '请先保存模型配置，再检查连接。';
  else if (state !== 'configured') connectionText = '请先保存密钥，再检查连接。';
  const replacingDefault = confirmation === 'model' && draft.id === props.defaultId;

  return <section className="model-manager" aria-label="模型管理">
    {props.evaluation && <p className="model-role-help">普通对话、评测执行和评分分别配置。保存设置后再检查连接。</p>}
    {props.evaluation && <div className="model-tabs" role="tablist" aria-label="模型用途">
      {roles.map(([target,label],index) => {
        const selected = target === view || target==='list' && view==='editor';
        return <button type="button" role="tab" id={`model-tab-${target}`} key={target} aria-selected={selected} tabIndex={selected ? 0 : -1}
          onClick={() => setView(target)} onKeyDown={event => {
            if (!['Home','End','ArrowLeft','ArrowRight'].includes(event.key)) return;
            event.preventDefault();
            const offset=event.key==='ArrowLeft'?-1:1;
            let targetIndex=(index+offset+roles.length)%roles.length;
            if(event.key==='Home')targetIndex=0;
            if(event.key==='End')targetIndex=roles.length-1;
            const next=roles[targetIndex]![0];
            setView(next);
            event.currentTarget.parentElement?.querySelector<HTMLButtonElement>(`#model-tab-${next}`)?.focus();
          }}>{label}</button>;
      })}
    </div>}
    <section aria-label="我的模型" hidden={view !== 'list'}>
      {props.evaluation && <section className="model-current">
        <div><small>普通对话 · 默认模型</small>
          <strong>{props.models.find(model=>model.id===props.defaultId)?.name??'尚未选择默认模型'}</strong></div>
        <span>{props.defaultId && props.usableModels.some(model=>model.id===props.defaultId)?'可用于对话':'待配置'}</span>
      </section>}
      <header className="model-manager-heading"><h2 ref={listHeading} tabIndex={-1}>我的模型</h2>
        <button type="button" className="primary-button" disabled={!props.ready || formBusy} onClick={e => openEditor(e.currentTarget)}>添加模型</button></header>
      <div className="model-manager-controls">
        <input type="search" aria-label="查找模型" placeholder="查找模型" value={query} onChange={event => setQuery(event.target.value)} />
        <select aria-label="配置状态" value={filter} onChange={event => setFilter(event.target.value)}>
          <option value="">全部模型</option><option value="configured">已配置</option><option value="missing">待配置</option>
        </select>
      </div>
      {!matching.length && <p>{props.models.length ? '没有匹配的模型。' : '还没有模型。添加模型即可开始配置。'}</p>}
      {[...grouped].map(([group, models]) => <section className="model-provider-group" key={group} aria-label={group}>
        <h3>{group}</h3><ul className="model-manager-rows">{models.map(model => <li key={model.id}>
          <button type="button" disabled={formBusy} onClick={event => openEditor(event.currentTarget, model.id)}>
            <strong>{model.name}</strong>
            {props.defaultId === model.id && <span className="model-status-tag">新对话默认</span>}
            <span>{credentialLabel(model, props.credentials[model.id])}</span>
          </button>
        </li>)}</ul>
      </section>)}
    </section>
    {(view==='evaluation'||view==='judge') && <section aria-label="评测模型">{props.evaluation?.(view==='judge'?'judge':'agent')}</section>}
    {view === 'editor' && <section className="model-layout">
      <section className="config-panel" aria-label="模型配置">
        <button type="button" className="text-button" disabled={formBusy} onClick={returnToList}>返回模型列表</button>
        <header className="model-manager-heading">
          <div><h2 ref={editorHeading} tabIndex={-1}>{editingModel?.name ?? '添加模型'}</h2>
            {editingModel && <p>{credentialLabel(editingModel, state)}</p>}</div>
          {editingModel && savedDefaultAction()}
        </header>
        <div className="form-grid">
          <div className="field full">
            <span>连接方式</span>
            <div className="model-segment" role="group" aria-label="模型连接方式">
              <button type="button" className="secondary-button" aria-pressed={draft.kind === 'catalog'} disabled={formBusy}
                onClick={() => { if (draft.kind !== 'catalog') changeKind('catalog'); }}>目录模型</button>
              <button type="button" className="secondary-button" aria-pressed={draft.kind === 'custom'} disabled={formBusy}
                onClick={() => { if (draft.kind !== 'custom') changeKind('custom'); }}>自定义模型</button>
            </div>
          </div>
          <label className="field full"><span>显示名称</span><input value={draft.name} disabled={formBusy} maxLength={128}
            onChange={event => props.onDraft({ ...draft, name: event.target.value })} placeholder="常用模型" /></label>
          {draft.kind === 'legacy' && <p className="field full">此旧模型需要重新选择，也可改为自定义模型。</p>}
          {draft.kind === 'catalog' && <>
            <div className="field full model-manager-controls">
              <input type="search" aria-label="查找服务商" placeholder="查找服务商" value={providerQuery} disabled={formBusy}
                onChange={event => setProviderQuery(event.target.value)} />
              <button type="button" className="secondary-button" disabled={props.catalogLoading || formBusy} onClick={props.onRefreshCatalog}>
                {props.catalogLoading ? '加载中…' : draft.providerId ? '刷新模型' : '刷新服务商'}
              </button>
            </div>
            <label className="field full"><span>服务商</span><select aria-label="服务商" value={draft.providerId ?? ''} disabled={formBusy}
              onChange={event => {
                const providerId = event.target.value || null;
                if (draft.providerId && draft.providerId !== providerId) props.onKey('');
                setModelQuery('');
                props.onDraft({ ...draft, providerId, model: '' });
              }}>
              <option value="">选择服务商</option>
              {providerOptions.map(item => <option key={item.id} value={item.id} disabled={!item.authMethods.includes('api_key')}>
                {item.name}{!item.authMethods.includes('api_key') && ' · 无法使用 API 密钥'}</option>)}
            </select></label>
            {props.catalogError && <p className="config-note catalog-error" role="alert">{props.catalogError}</p>}
            {provider && <input type="search" aria-label="查找目录模型" placeholder="查找目录模型" value={modelQuery} disabled={formBusy}
              onChange={event => setModelQuery(event.target.value)} />}
            <label className="field full"><span>目录中的模型</span><select aria-label="目录中的模型" value={draft.model} disabled={formBusy || !provider?.authMethods.includes('api_key')}
              onChange={event => props.onDraft({ ...draft, model: event.target.value })}>
              <option value="">选择模型</option>
              {modelOptions.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select></label>
          </>}
          {draft.kind === 'custom' && <>
            <label className="field full"><span>服务地址</span><input value={draft.baseUrl} disabled={formBusy} placeholder="https://api.example.com/v1"
              onChange={event => { props.onKey(''); props.onDraft({ ...draft, baseUrl: event.target.value }); }} /></label>
            <label className="field full"><span>模型标识</span><input value={draft.model} disabled={formBusy} placeholder="model-name"
              onChange={event => props.onDraft({ ...draft, model: event.target.value })} /></label>
            <label className="field"><span>API 协议</span><select aria-label="API 协议" value={manualProtocol ? '__manual' : draft.api} disabled={formBusy}
              onChange={event => {
                const value = event.target.value;
                setManualProtocol(value === '__manual');
                if (value !== '__manual') { props.onKey(''); props.onDraft({ ...draft, api: value }); }
              }}>
              <option value="">选择协议</option>{apiOptions.map(api => <option key={api} value={api}>{api}</option>)}
              <option value="__manual">手动填写协议</option>
            </select></label>
            {manualProtocol && <label className="field"><span>协议名称</span><input value={draft.api} disabled={formBusy}
              onChange={event => { props.onKey(''); props.onDraft({ ...draft, api: event.target.value }); }} /></label>}
            <label className="field"><span>上下文窗口</span><input type="number" min="1" value={draft.contextWindow ?? ''} disabled={formBusy}
              onChange={event => props.onDraft({ ...draft, contextWindow: event.target.value ? Number(event.target.value) : null })} /></label>
            <label className="field"><span>最大输出词元数</span><input type="number" min="1" value={draft.maxTokens ?? ''} disabled={formBusy}
              onChange={event => props.onDraft({ ...draft, maxTokens: event.target.value ? Number(event.target.value) : null })} /></label>
            <label className="field model-reasoning"><input type="checkbox" checked={draft.reasoning} disabled={formBusy}
              onChange={event => props.onDraft({ ...draft, reasoning: event.target.checked })} /><span>支持思考</span></label>
          </>}
        </div>
        {draft.kind !== 'legacy' && <section className="model-manager-section" aria-labelledby="model-auth-heading">
          <h3 id="model-auth-heading">凭据</h3>
          <label className="field full"><span>API 密钥 <small>{props.keyReusable ? '已保存到系统凭据库' : '仅可写入'}</small></span>
            <input type="password" value={props.apiKey} disabled={formBusy} autoComplete="new-password"
              placeholder={props.keyReusable ? '留空以沿用已保存的密钥' : '输入 API 密钥'} onChange={event => props.onKey(event.target.value)} /></label>
          {props.saved && state === 'configured' && <p role="status">密钥已保存到系统凭据库。</p>}
          {state === 'unavailable' && <p role="status">暂时无法读取系统凭据库。</p>}
          {editingModel && state === 'configured' && !props.keyReusable && <p>连接已更改。请为新连接填写密钥。</p>}
          {props.saved && state === 'missing' && <p role="status">请先保存密钥，再测试连接或发送消息。</p>}
          {draft.kind === 'catalog' && props.saved && state === 'configured' && <button type="button" className="text-button danger-text" disabled={formBusy}
            onClick={event => ask('key', event.currentTarget)}>移除密钥</button>}
        </section>}
        <div className="model-manager-actions">
          {editingModel && <button type="button" className="text-button danger-text" disabled={formBusy || !props.ready}
            onClick={event => ask('model', event.currentTarget)}>移除模型</button>}
          <button type="button" className="primary-button" disabled={saveDisabled}
            onClick={() => void props.onSave(props.defaultId === null && props.models.length === 0)}>
            {props.saving ? '正在保存…' : props.defaultId === null && props.models.length === 0 ? '保存并设为默认' : '保存更改'}
          </button>
        </div>
        {confirmationError && <p role="alert">操作未完成，请核对配置后重试。</p>}
        <section className="model-manager-section model-check" aria-labelledby="model-check-heading">
          <h3 id="model-check-heading">连接检查</h3>
          <p>检查连接会发送一次模型请求，可能产生费用。超时后请先核对原请求。新对话默认模型不会替换进行中的事项模型。</p>
          <p role="status">{connectionText}</p>
          {checking ? <button type="button" className="secondary-button" onClick={props.onStopCheck} disabled={props.stoppingCheck}>停止检查</button>
            : <button type="button" className="secondary-button" onClick={props.onCheck} disabled={formBusy || !props.canTest}>检查连接</button>}
        </section>
      </section>
    </section>}
    {confirmation && <dialog ref={dialog} className="invoice-work-dialog" aria-labelledby="model-confirm-title"
      onCancel={event => { event.preventDefault(); setConfirmation(null); }}>
      <header><h2 id="model-confirm-title">{confirmation === 'key' ? '移除密钥' : '移除模型'}</h2></header>
      <p>「{editingModel?.name}」{confirmation === 'key' ? '的密钥将被移除。重新保存密钥后可再次使用。' : '将从可用模型列表移除。历史对话仍可查看。'}</p>
      {replacingDefault && <label className="field"><span>新的默认模型</span><select value={replacement} onChange={event => setReplacement(event.target.value)}>
        <option value="">暂不设置默认模型</option>
        {props.usableModels.filter(model => model.id !== draft.id).map(model => <option key={model.id} value={model.id}>{model.name}</option>)}
      </select></label>}
      <div className="model-manager-actions">
        <button type="button" className="secondary-button" autoFocus onClick={() => setConfirmation(null)}>取消</button>
        <button type="button" className="secondary-button danger-text" onClick={() => void confirm()}>确认移除</button>
      </div>
    </dialog>}
  </section>;

  function savedDefaultAction() {
    if (!props.saved || !usable || props.defaultId === draft.id) return null;
    return <button type="button" className="secondary-button" disabled={formBusy} onClick={() => props.onSetDefault(draft.id)}>设为新对话默认</button>;
  }
}

export function ModelUsage({ model, defaultModel, assistantModel, sessionTitle, thinking, available, canUse, check, onUse }: {
  model: ModelProfile | null; defaultModel: ModelProfile | null; assistantModel: ModelProfile | null; sessionTitle: string | null;
  thinking: string; available: boolean; canUse: boolean; check: ModelCheckStatus; onUse(): void;
}) {
  return <section className="model-usage" aria-label="模型使用状态">
    <h2>使用状态</h2>
    <dl>
      <div><dt>新对话默认</dt><dd>{defaultModel?.name ?? '未设置'}</dd></div>
      {sessionTitle && <><div><dt>当前会话</dt><dd>{sessionTitle}</dd></div>
        <div><dt>会话模型</dt><dd>{assistantModel?.name ?? '请选择可用模型'}</dd></div>
        <div><dt>思考强度</dt><dd>{thinking}</dd></div></>}
      {model && <><div><dt>正在查看</dt><dd>{model.name} · {available ? '可用于对话' : '待配置'}</dd></div>
        <div><dt>连接检查</dt><dd>{checkSummary[check]}</dd></div></>}
    </dl>
    {sessionTitle && canUse && <button type="button" className="secondary-button" onClick={onUse}>用于当前会话</button>}
  </section>;
}
