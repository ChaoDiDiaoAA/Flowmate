import { useEffect, useRef, useState } from 'react';
import { INVOICE_REVIEW_TOOL_NAMES, SKILL_RESOURCE_TOOL_NAMES, PERSONAL_DESKTOP_TOOL_NAMES, PERSONAL_BROWSER_TOOL_NAMES, PERSONAL_INVOICE_FORM_TOOL_NAMES, resourceRefKey, type ModelProfile,
  type PersonalAgentConfiguration, type ResourceCatalog, type ResourceRef } from '@flowmate/contracts';

const baseTools: readonly string[] = [...INVOICE_REVIEW_TOOL_NAMES, ...SKILL_RESOURCE_TOOL_NAMES, 'Agent'];
const thinkingLevels = ['off', 'minimal', 'low', 'medium', 'high', 'xhigh', 'max'] as const;
const levelLabels = { off: '关闭', minimal: '最低', low: '低', medium: '中', high: '高', xhigh: '很高', max: '最高' } as const;
const capabilityNames: Record<string, string> = {
  list_invoice_pages: '查看发票页码', read_invoice_document: '读取发票', search_invoice_document: '搜索发票内容',
  list_invoice_tables: '读取表格', read_invoice_evidence: '查看原文依据', check_invoice_sources: '核对发票来源',
  normalize_invoice_values: '整理发票字段', calculate_invoice_amounts: '核算发票金额', validate_invoice_candidate: '核对发票结果',
  list_invoice_candidates: '列出发票结果', get_invoice_candidate: '读取发票结果', compare_invoice_candidates: '比较发票结果',
  save_invoice_candidate: '保存发票结果', list_skill_resources: '查看技能资料', read_skill_resource: '读取技能资料', Agent: '分派核对工作',
  desktop_list_windows: '列出桌面窗口', desktop_observe_window: '读取桌面窗口', desktop_propose_action: '提出桌面操作',
  desktop_execute_approved: '执行已批准的桌面操作', personal_observe_invoice_form: '读取发票表单', personal_fill_invoice_form: '填写发票表单',
};
type Props = { ready: boolean; hostEpoch: number; disabled: boolean; models: readonly ModelProfile[];
  cloud?: boolean;
  configuration: { revision: number; value: PersonalAgentConfiguration } | null;
  onChange(value: PersonalAgentConfiguration): void; onSave(): void; onReload(): void; onModels(): void };

export function PersonalConfiguration(props: Props) {
  const tools: readonly string[] = props.cloud ? [...baseTools, ...PERSONAL_DESKTOP_TOOL_NAMES, ...PERSONAL_BROWSER_TOOL_NAMES]
    : [...baseTools, ...PERSONAL_DESKTOP_TOOL_NAMES, ...PERSONAL_BROWSER_TOOL_NAMES, ...PERSONAL_INVOICE_FORM_TOOL_NAMES];
  const [expanded, setExpanded] = useState(false), [pending, setPending] = useState(false);
  const [resources, setResources] = useState<ResourceCatalog | null>(null);
  const [error, setError] = useState<string | null>(null), generation = useRef(0);
  async function refresh() {
    const token = ++generation.current; setPending(true); setError(null);
    try {
      const resourceResult = await window.flowmate.listResources();
      if (token !== generation.current) return;
      setResources(resourceResult.ok ? resourceResult.data : null);
      setError(resourceResult.ok ? null : '无法读取助手资源。');
    } catch { if (token === generation.current) { setResources(null); setError('无法读取本地资源，设置草稿仍保留。'); } }
    finally { if (token === generation.current) setPending(false); }
  }
  useEffect(() => { if (props.ready && expanded) void refresh(); return () => { generation.current++; }; }, [props.ready, props.hostEpoch, expanded]);
  const value = props.configuration?.value;
  const browserEnabled = PERSONAL_BROWSER_TOOL_NAMES.every(name => value?.tools.includes(name));
  const selected = (ref: ResourceRef) => value?.resources.enabledSkills.some(item => resourceRefKey(item) === resourceRefKey(ref)) === true;
  function resourceProblem(item: ResourceCatalog['items'][number], visiting: readonly string[] = []): string | null {
    const key = resourceRefKey(item.ref);
    if (visiting.includes(key)) return '所选技能的依赖相互引用，暂不可用。';
    const diagnostic = item.diagnostics.find(diagnostic => diagnostic.code !== 'resource_dependency_missing');
    if (diagnostic) return diagnostic.message;
    for (const dependency of item.dependencies) {
      if (dependency.kind === 'extension') return '发票事项暂不支持所需扩展。';
      if (dependency.kind === 'tool') {
        if (!tools.includes(dependency.name)) return '发票事项暂不支持所需能力。';
        if (!value?.tools.includes(dependency.name)) return `请先启用「${capabilityNames[dependency.name] ?? '所需能力'}」。`;
      } else {
        const ref: ResourceRef = { kind: 'skill', id: dependency.id, version: dependency.version };
        if (!selected(ref)) return `请先启用「${label(ref)}」。`;
        const required = resources?.items.find(candidate => resourceRefKey(candidate.ref) === resourceRefKey(ref));
        if (!required) return '所需技能不可用。';
        const problem = resourceProblem(required, [...visiting, key]); if (problem) return problem;
      }
    }
    return null;
  }
  const label = (ref: ResourceRef) => {
    const item = resources?.items.find(item => resourceRefKey(item.ref) === resourceRefKey(ref));
    return item ? `${item.name} · ${ref.version}` : '不可用的资源';
  };
  const models = props.models.filter(model => model.kind !== 'legacy');
  return <details className="panel personal-configuration" onToggle={event => setExpanded(event.currentTarget.open)}><summary>助手设置</summary>
    {value && props.configuration ? <form onSubmit={event => { event.preventDefault(); props.onSave(); }}>
      <p>更改只用于新事项，已有事项沿用原设置。</p>
      <label className="field"><span id="personal-agent-model-label">事项模型</span><select aria-labelledby="personal-agent-model-label" value={value.modelId ?? ''} disabled={props.disabled || props.cloud}
        onChange={event => props.onChange({ ...value, modelId: event.target.value || null })}>
        <option value="">请选择已保存的模型</option>{!props.cloud && value.modelId && !models.some(model => model.id === value.modelId) && <option value={value.modelId} disabled>已选模型不可用</option>}
        {props.cloud && value.modelId && !models.some(model => model.id === value.modelId) && <option value={value.modelId}>云端已选模型</option>}
        {models.map(model => <option key={model.id} value={model.id}>{model.name}</option>)}</select></label>
      <label className="field"><span id="personal-agent-thinking-label">思考强度</span><select aria-labelledby="personal-agent-thinking-label" value={value.thinkingLevel} disabled={props.disabled}
        onChange={event => { const thinkingLevel = thinkingLevels.find(level => level === event.target.value); if (thinkingLevel) props.onChange({ ...value, thinkingLevel }); }}>
        {thinkingLevels.map(level => <option key={level} value={level}>{levelLabels[level]}</option>)}</select></label>
      <label className="field"><span id="personal-agent-preferences-label">助手偏好</span><textarea aria-labelledby="personal-agent-preferences-label" maxLength={22000} value={value.preferences} disabled={props.disabled}
        onChange={event => props.onChange({ ...value, preferences: event.target.value })} /></label>
      <label className="field"><span id="personal-agent-directory-label">事项工作目录</span><input aria-labelledby="personal-agent-directory-label" maxLength={4096} value={value.workingDirectory ?? ''} disabled={props.disabled || props.cloud}
        placeholder="自动选择工作目录" onChange={event => props.onChange({ ...value, workingDirectory: event.target.value || null })} /></label>
      <fieldset disabled={props.disabled}><legend>可用能力</legend><p>桌面操作和网页读取默认关闭，只应用于新事项。二者不能同时启用。</p>
        <label className="personal-document-option"><input type="checkbox" aria-label="启用网页读取" checked={browserEnabled}
          onChange={event => props.onChange({ ...value, tools: event.target.checked
            ? [...value.tools.filter(name => !([...PERSONAL_BROWSER_TOOL_NAMES, ...PERSONAL_DESKTOP_TOOL_NAMES] as readonly string[]).includes(name)), ...PERSONAL_BROWSER_TOOL_NAMES]
            : value.tools.filter(name => !(PERSONAL_BROWSER_TOOL_NAMES as readonly string[]).includes(name)) })} />网页读取</label>
        {[...new Set([...tools.filter(name => !(PERSONAL_BROWSER_TOOL_NAMES as readonly string[]).includes(name)),
          ...value.tools.filter(name => !(PERSONAL_BROWSER_TOOL_NAMES as readonly string[]).includes(name))])].map(name => <label className="personal-document-option" key={name}>
        <input type="checkbox" aria-label={`启用${capabilityNames[name] ?? '不可用的能力'}`} data-testid={`personal-capability-${name}`} checked={value.tools.includes(name)} disabled={browserEnabled && (PERSONAL_DESKTOP_TOOL_NAMES as readonly string[]).includes(name)} onChange={event => props.onChange({ ...value,
          tools: event.target.checked ? [...value.tools, name] : value.tools.filter(tool => tool !== name) })} />{capabilityNames[name] ?? '不可用的能力'}{!tools.includes(name) && <small>此能力暂不可用，请取消选择。</small>}</label>)}</fieldset>
      <div className="button-row"><button type="button" disabled={!props.ready || pending || props.disabled} onClick={() => void refresh()}>刷新助手资源</button></div>
      {pending && <p role="status">正在读取本地资源…</p>}{error && <p role="alert">{error}</p>}
      <label className="field"><span id="personal-agent-prompt-label">事项提示词</span><select aria-labelledby="personal-agent-prompt-label" value={value.resources.prompt ? resourceRefKey(value.resources.prompt) : ''} disabled={props.disabled || pending || !resources}
        onChange={event => { const prompt = resources?.items.find(item => resourceRefKey(item.ref) === event.target.value)?.ref ?? null;
          props.onChange({ ...value, resources: { ...value.resources, prompt } }); }}>
        <option value="">不使用业务提示词</option>
        {value.resources.prompt && !resources?.items.some(item => resourceRefKey(item.ref) === resourceRefKey(value.resources.prompt!))
          && <option value={resourceRefKey(value.resources.prompt)} disabled>已选提示词不可用</option>}
        {resources?.items.filter(item => item.ref.kind === 'prompt').map(item => { const problem = resourceProblem(item); return <option key={resourceRefKey(item.ref)} value={resourceRefKey(item.ref)} disabled={problem !== null}>
          {label(item.ref)}{problem ? ` · ${problem}` : ''}</option>; })}</select></label>
      {value.resources.prompt && <button type="button" disabled={props.disabled} onClick={() => props.onChange({ ...value, resources: { ...value.resources, prompt: null } })}>取消选用提示词</button>}
      <fieldset disabled={props.disabled}><legend>事项技能</legend>{resources?.items.filter(item => item.ref.kind === 'skill').map(item => {
        const enabled = selected(item.ref), problem = resourceProblem(item);
        return <div key={resourceRefKey(item.ref)}><label className="personal-document-option"><input type="checkbox" aria-label={`启用技能 ${label(item.ref)}`} checked={enabled}
          disabled={pending || !enabled && problem !== null} onChange={event => props.onChange({ ...value, resources: { ...value.resources,
            enabledSkills: event.target.checked ? [...value.resources.enabledSkills.filter(ref => ref.id !== item.ref.id), item.ref]
              : value.resources.enabledSkills.filter(ref => resourceRefKey(ref) !== resourceRefKey(item.ref)) } })} />{label(item.ref)}</label>
          {problem && <p>{problem}</p>}</div>;
      })}{resources && !resources.items.some(item => item.ref.kind === 'skill') && <p>没有可用技能。</p>}
        {value.resources.enabledSkills.filter(ref => !resources?.items.some(item => resourceRefKey(item.ref) === resourceRefKey(ref))).map(ref => <p key={resourceRefKey(ref)}>
          已选技能不可用。 <button type="button" onClick={() => props.onChange({ ...value, resources: { ...value.resources,
            enabledSkills: value.resources.enabledSkills.filter(item => resourceRefKey(item) !== resourceRefKey(ref)) } })}>移除技能</button></p>)}</fieldset>
      {!!resources?.diagnostics.length && <p role="status">部分资源不可用，请查看对应项目。</p>}
      {value.extensions.enabledExtensions.length > 0 && <fieldset disabled={props.disabled}><legend>不再支持的扩展选择</legend>
        {value.extensions.enabledExtensions.map(ref => <p key={`${ref.id}:${ref.version}`}>此事项暂不支持已选扩展。{' '}
          <button type="button" onClick={() => props.onChange({ ...value, extensions: { enabledExtensions: value.extensions.enabledExtensions.filter(item => item.id !== ref.id) } })}>移除选择</button></p>)}</fieldset>}
      <div className="button-row"><button type="submit" disabled={props.disabled}>保存助手设置</button>{!props.cloud && <button type="button" onClick={props.onModels}>管理已保存的模型</button>}
        <button type="button" disabled={!props.ready || props.disabled} onClick={props.onReload}>重新读取已保存设置</button></div>
    </form> : <p>助手设置暂不可用。</p>}
  </details>;
}
