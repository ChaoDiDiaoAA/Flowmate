import { useEffect, useRef, useState } from 'react';
import { EvaluationApiSchema, EvaluationHttpJudgeConnectionSchema, SaveEvaluationSettingsSchema,
  type EvaluationCodexModels, type EvaluationConfigurationSnapshot, type EvaluationSettings } from '../../../../packages/contracts/src/evaluation.ts';

type Props = { revision: number; settings: EvaluationSettings | undefined;
  credentials: EvaluationConfigurationSnapshot['credentials'] | undefined; ready: boolean; onSaved(): Promise<void>;
  inEvaluationCenter?: boolean; selectedRole?: 'agent'|'judge' };
const defaultJudgeTimeout = EvaluationHttpJudgeConnectionSchema.shape.timeoutMs.parse(undefined);
const apiLabels = { 'openai-completions': 'OpenAI Chat', 'openai-responses': 'OpenAI Responses',
  'anthropic-messages': 'Anthropic', 'google-generative-ai': 'Google Gemini' };
const effortLabels = { none: '关闭', minimal: '最低', low: '低', medium: '中', high: '高', xhigh: '很高', max: '最高' };
type CodexEffort = keyof typeof effortLabels;

function EvaluationModelForm({ role, revision, settings, credentials, ready, onSaved, inEvaluationCenter }: Props & { role: 'agent' | 'judge' }) {
  const profile = settings?.[role] ?? null, label = role === 'agent' ? '执行模型' : '评分模型';
  const savedNative = profile && 'provider' in profile ? profile : null;
  const savedHttp = profile && 'api' in profile ? profile : null;
  const currentTimeout = profile && 'timeoutMs' in profile ? profile.timeoutMs : defaultJudgeTimeout;
  const [api, setApi] = useState<string>(savedNative ? 'codex-cli' : savedHttp?.api ?? EvaluationApiSchema.options[0]);
  const [baseUrl, setBaseUrl] = useState(savedHttp?.baseUrl ?? ''), [model, setModel] = useState(savedHttp?.model ?? '');
  const [executable, setExecutable] = useState(savedNative?.executable ?? 'codex');
  const [effort, setEffort] = useState<CodexEffort | undefined>(savedNative?.reasoningEffort);
  const [codexModel, setCodexModel] = useState(savedNative?.model ?? '');
  const [manualModel, setManualModel] = useState(savedNative?.model ?? '');
  const [catalog, setCatalog] = useState<EvaluationCodexModels | null>(null);
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [catalogRefresh, refreshCatalog] = useState(0);
  const [catalogLoading, setCatalogLoading] = useState(false);
  const native = api === 'codex-cli';
  const modelOptions = catalog?.models.filter(item => role === 'judge' || item.executionSupported) ?? [];
  const modelChoice = codexModel || modelOptions.find(item => item.isDefault)?.id || modelOptions[0]?.id || '';
  const detectedModel = modelOptions.find(item => item.id === modelChoice);
  const manual = role === 'judge' && (modelChoice === '__manual' || Boolean(modelChoice && !detectedModel && (catalog || catalogError)));
  const selectedEffort = detectedModel ? effort && detectedModel.efforts.includes(effort) ? effort : detectedModel.defaultEffort : effort ?? 'medium';
  const [timeout, setTimeout] = useState(String(currentTimeout)), [apiKey, setApiKey] = useState('');
  const [saving, setSaving] = useState(false), savingRef = useRef(false);
  const [message, setMessage] = useState<{ error: boolean; text: string } | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  useEffect(() => {
    setApi(savedNative ? 'codex-cli' : savedHttp?.api ?? EvaluationApiSchema.options[0]); setBaseUrl(savedHttp?.baseUrl ?? ''); setModel(savedHttp?.model ?? '');
    setExecutable(savedNative?.executable ?? 'codex'); setEffort(savedNative?.reasoningEffort);
    setCodexModel(savedNative?.model ?? ''); setManualModel(savedNative?.model ?? '');
    setTimeout(String(currentTimeout)); setApiKey('');
  }, [profile, currentTimeout]);
  useEffect(() => {
    if (!native) return;
    let current = true;
    setCatalogLoading(true);
    setCatalogError(null);
    void window.flowmate.listEvaluationCodexModels().then(result => {
      if (!current) return;
      if (result.ok) setCatalog(result.data);
      else { setCatalog(null); setCatalogError(result.error.message); }
    }).catch(() => {
      if (current) { setCatalog(null); setCatalogError('无法读取本机 Codex 模型，请刷新后重试。'); }
    }).finally(() => { if (current) setCatalogLoading(false); });
    return () => { current = false; };
  }, [native, catalogRefresh]);
  async function save(clear: boolean) {
    if (savingRef.current || !ready) return;
    const parsed = SaveEvaluationSettingsSchema.safeParse({ expectedRevision: revision, role,
      connection: clear ? null : native ? {
        provider: 'codex-cli', executable: detectedModel ? catalog!.executable : executable.trim(),
        model: detectedModel?.id ?? manualModel.trim(), reasoningEffort: selectedEffort, timeoutMs: Number(timeout),
        catalogPath: detectedModel ? catalog!.catalogPath : savedNative?.executable === executable.trim() ? savedNative.catalogPath : undefined,
      }
        : { api, baseUrl: baseUrl.trim(), model: model.trim(), ...(role === 'judge' ? { timeoutMs: Number(timeout) } : {}) },
      ...(!clear && !native && apiKey.trim() ? { apiKey: apiKey.trim() } : {}) });
    if (!parsed.success) { setMessage({ error: true, text: '请检查接口、模型名称、超时设置和不含凭据的服务地址。' }); return; }
    savingRef.current = true; setSaving(true); setMessage(null); let acknowledged = false;
    try {
      const result = await window.flowmate.saveEvaluationSettings(parsed.data);
      acknowledged = result.ok;
      if (result.ok) { setApiKey(''); setConfirmClear(false); setMessage({ error: false, text: `${label}配置${clear ? '已清除' : '已保存'}。` }); }
      else setMessage({ error: true, text: '配置保存失败，请核对设置后重试。' });
      await onSaved();
    } catch {
      setMessage({ error: true, text: acknowledged ? '配置已保存，暂无法刷新。'
        : '保存结果待确认，请先刷新配置。' });
    } finally { savingRef.current = false; setSaving(false); }
  }
  const credential = credentials?.[role] ?? 'missing';
  return <form className="evaluation-model-card" aria-label={`评测${label}设置`} onSubmit={event => { event.preventDefault(); void save(false); }}>
    <div className="evaluation-model-heading"><h3>{label}</h3>
      <span className={`credential-pill ${credential === 'configured' ? 'ready' : credential}`}>{native ? '本机登录' : credential === 'configured' ? '密钥已保存' : credential === 'unavailable' ? '不可用' : '未配置'}</span></div>
    <p className="evaluation-model-description">{role === 'agent' ? '执行所选评测任务。'
      : '对适用的语义要求评分。只运行确定性检查时无需配置。'}</p>
    <div className="form-grid">
      <label className="field"><span>接口类型</span><select value={api} onChange={event => setApi(event.target.value)} disabled={saving}>
        {EvaluationApiSchema.options.map(value => <option key={value} value={value}>{apiLabels[value]}</option>)}
        <option value="codex-cli">本机 Codex</option>
      </select></label>
      {native ? <>
        <label className="field"><span>Codex 模型</span><select aria-label="Codex 模型" value={manual ? '__manual' : modelChoice}
          disabled={saving || catalogLoading} onChange={event => { setCodexModel(event.target.value); setEffort(undefined); }}>
          <option value="" disabled>{catalogLoading ? '正在读取模型…' : '选择模型'}</option>
          {modelOptions.map(item => <option key={item.id} value={item.id}>{item.name}{item.isDefault ? ' · Codex 默认' : ''}</option>)}
          {role === 'judge' && <option value="__manual">手动填写模型</option>}
        </select></label>
        {manual && <>
          <label className="field full"><span>模型标识</span><input value={manualModel} maxLength={128} spellCheck={false} required disabled={saving}
            onChange={event => setManualModel(event.target.value)} /></label>
          <label className="field full"><span>程序路径</span><input value={executable} maxLength={2048} required disabled={saving}
            onChange={event => setExecutable(event.target.value)} /></label>
        </>}
        <label className="field full"><span>思考强度</span><select aria-label="思考强度" value={selectedEffort} disabled={saving || catalogLoading || !manual && !detectedModel}
          onChange={event => setEffort(event.target.value as CodexEffort)}>
          {(detectedModel?.efforts ?? Object.keys(effortLabels) as CodexEffort[]).map(value => <option key={value} value={value}>{effortLabels[value]}</option>)}
        </select></label>
      </> : <>
        <label className="field"><span>模型标识</span><input value={model} maxLength={128} spellCheck={false} required disabled={saving}
          onChange={event => setModel(event.target.value)} /></label>
        <label className="field full"><span>服务地址</span><input type="url" value={baseUrl} maxLength={2048} spellCheck={false} required disabled={saving}
        placeholder="https://provider.example/v1" onChange={event => setBaseUrl(event.target.value)} /></label>
        <label className="field full"><span>API 密钥</span><input type="password" value={apiKey} maxLength={4096} autoComplete="new-password" disabled={saving}
        placeholder={credential === 'configured' ? '留空可保留已保存的密钥' : '输入此模型使用的密钥'} onChange={event => setApiKey(event.target.value)} /></label></>}
      {role === 'judge' && <label className="field full"><span>超时时间（毫秒）</span><input type="number" min={1} max={300_000} step={1}
        value={timeout} required disabled={saving} onChange={event => setTimeout(event.target.value)} /></label>}
    </div>
    <p className="evaluation-model-credential" role="status">{native ? role === 'agent' && savedNative && credential === 'unavailable'
      ? '本机 Codex 登录不可用。请在 Codex 中登录后刷新。' : '使用现有 Codex 本机登录。' : !profile ? '尚未保存连接。' : credential === 'configured'
      ? '密钥已安全保存。' : credential === 'unavailable' ? '安全凭据存储不可用。' : '请为此模型配置 API 密钥。'}</p>
    {!native && <p className="evaluation-model-description">更改接口或服务地址后，请重新输入密钥。</p>}
    {native && catalogError && <p className="notice bad" role="alert">{catalogError}</p>}
    {native && role === 'agent' && catalog && !catalogLoading && !modelOptions.length
      && <p className="notice bad" role="alert">本机 Codex 目录中暂无可用于执行评测的模型。</p>}
    {message && <div className={`notice ${message.error ? 'bad' : 'good'}`} role={message.error ? 'alert' : 'status'}>{message.text}</div>}
    {confirmClear && <div className="notice" role="group" aria-label={`确认清除${label}`}>
      <p>清除后，后续评测可能需要重新配置{label}。</p>
      <button type="button" className="text-button" disabled={saving} onClick={() => setConfirmClear(false)}>取消</button>
      <button type="button" className="secondary-button" disabled={saving || !ready || !profile} onClick={() => void save(true)}>确认清除</button>
    </div>}
    <div className="evaluation-model-actions">
      <button className="text-button danger-text" type="button" disabled={saving || !ready || !profile} onClick={() => {
        if (inEvaluationCenter) setConfirmClear(true); else void save(true);
      }}>清除{label}</button>
      {native && <button className="text-button" type="button" disabled={saving || catalogLoading}
        onClick={() => refreshCatalog(value => value + 1)}>刷新 Codex 模型</button>}
      <button className="text-button" type="button" disabled={saving} onClick={() => { void onSaved()
        .then(() => setMessage({ error: false, text: '已刷新配置。' }))
        .catch(() => setMessage({ error: true, text: '暂无法刷新配置。' })); }}>刷新{label}配置</button>
      <button className="secondary-button" type="submit" disabled={saving || !ready || native && (catalogLoading || !detectedModel && !manual)}>{saving ? '正在保存…' : `保存${label}`}</button>
    </div>
  </form>;
}
export function EvaluationModels(props: Props) {
  const [activeRole, setActiveRole] = useState<'agent' | 'judge'>('agent');
  if (props.inEvaluationCenter) return <section className="eval-model-configuration" aria-label="配置评测模型">
    <header className="eval-view-heading"><h2>配置评测模型</h2>
      <p>执行模型和评分模型分别保存，用于之后发起的评测。</p></header>
    <div className="eval-tabs" role="tablist" aria-label="评测模型角色">
      {(['agent', 'judge'] as const).map(role => <button key={role} type="button" role="tab" id={`eval-model-tab-${role}`}
        aria-controls={`eval-model-role-${role}`} aria-selected={activeRole === role} tabIndex={activeRole === role ? 0 : -1}
        onClick={() => setActiveRole(role)} onKeyDown={event => {
          if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
          const next = event.key === 'Home' ? 'agent' : event.key === 'End' ? 'judge' : role === 'agent' ? 'judge' : 'agent';
          event.preventDefault(); setActiveRole(next); document.getElementById(`eval-model-tab-${next}`)?.focus();
        }}>{role === 'agent' ? '执行模型' : '评分模型'}</button>)}
    </div>
    {(['agent', 'judge'] as const).map(role => <div key={role} className="panel" id={`eval-model-role-${role}`} role="tabpanel"
      aria-labelledby={`eval-model-tab-${role}`} hidden={activeRole !== role}>
      <EvaluationModelForm role={role} {...props} />
    </div>)}
  </section>;
  return <section className="evaluation-models">
    {(['agent','judge'] as const).map(role=><section key={role} hidden={role!==(props.selectedRole??'agent')}>
      <header className="model-manager-heading"><h2>{role==='agent'?'评测执行模型':'评分模型'}</h2></header>
      <p>评测使用独立模型连接。保存设置不会发起模型请求。</p>
      <EvaluationModelForm role={role} {...props} />
    </section>)}
  </section>;
}
