import { useEffect, useRef, useState, type RefObject } from 'react';
import {
  INVOICE_REVIEW_TOOL_NAMES, SKILL_RESOURCE_TOOL_NAMES, PERSONAL_DESKTOP_TOOL_NAMES,
  PERSONAL_BROWSER_TOOL_NAMES, PERSONAL_INVOICE_FORM_TOOL_NAMES, resourceRefKey,
  type DesktopBridge, type DesktopState, type ModelProfile, type PersonalAgentConfiguration,
  type PersonalAgentSnapshot, type ResourceCatalog, type ResourceRef,
} from '@flowmate/contracts';

const thinkingLabels = { off: '关闭', minimal: '最低', low: '低', medium: '中', high: '高', xhigh: '很高', max: '最高' } as const;
const desktopReadTools = ['desktop_list_windows', 'desktop_observe_window'] as const;
const externalTools: readonly string[] = [...PERSONAL_BROWSER_TOOL_NAMES, ...PERSONAL_DESKTOP_TOOL_NAMES];
const externalPermissions = [
  { id: 'none', label: '不使用外部资料', description: '使用事项已有的资料。', tools: [] },
  { id: 'web', label: '读取网页', description: '经授权后读取指定网页。', tools: PERSONAL_BROWSER_TOOL_NAMES },
  { id: 'desktop-read', label: '仅读取桌面窗口', description: '读取你指定的窗口内容。', tools: desktopReadTools },
  { id: 'desktop-actions', label: '允许申请桌面操作', description: '可读取指定窗口。点击和填写等操作需在事项中审批。', tools: PERSONAL_DESKTOP_TOOL_NAMES },
] as const;
const formTools: readonly string[] = PERSONAL_INVOICE_FORM_TOOL_NAMES;
const businessPermissions = [
  { label: '协作核对', tools: ['Agent'] },
  { label: '协助填写发票表单', tools: formTools },
];
type CatalogItem = ResourceCatalog['items'][number];

type Props = {
  api: DesktopBridge['personalAgent'];
  models: readonly ModelProfile[];
  modelThinkingLevels: DesktopState['modelThinkingLevels'];
  cloudWorkspaceId?: string;
  leaveGuard: RefObject<(() => Promise<boolean>) | null>;
  onRead(saved: PersonalAgentSnapshot): void;
  onClose(saved?: PersonalAgentSnapshot): void;
  onModels(): void;
};

function replacePermission(value: PersonalAgentConfiguration, group: readonly string[], tools: readonly string[]): PersonalAgentConfiguration {
  const kept = value.tools.filter(tool => !group.includes(tool) || tools.includes(tool));
  return { ...value, tools: [...kept, ...tools.filter(tool => !kept.includes(tool))] };
}

function matchingExternalPermission(tools: readonly string[]) {
  const selected = tools.filter(tool => externalTools.includes(tool));
  return externalPermissions.find(option => option.tools.length === selected.length
    && option.tools.every(tool => selected.includes(tool)));
}

function sameConfiguration(saved: PersonalAgentConfiguration, edited: PersonalAgentConfiguration): boolean {
  return JSON.stringify({ ...saved, tools: [] }) === JSON.stringify({ ...edited, tools: [] })
    && saved.tools.length === edited.tools.length && saved.tools.every(tool => edited.tools.includes(tool));
}

export function PersonalConfiguration({ api, models, modelThinkingLevels, cloudWorkspaceId, leaveGuard, onRead, onClose, onModels }: Props) {
  const [base, setBase] = useState<PersonalAgentSnapshot | null>(null);
  const [draft, setDraft] = useState<PersonalAgentConfiguration | null>(null);
  const [latest, setLatest] = useState<PersonalAgentSnapshot | null>(null);
  const [conflict, setConflict] = useState(false);
  const [saving, setSaving] = useState(false);
  const [reading, setReading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [resources, setResources] = useState<ResourceCatalog | null>(null);
  const [resourceStatus, setResourceStatus] = useState<'loading' | 'ready' | 'failed'>('loading');
  const [choosingSkills, setChoosingSkills] = useState(false);
  const title = useRef<HTMLHeadingElement>(null);
  const leaveDialog = useRef<HTMLDialogElement>(null);
  const confirmLeave = useRef<((leave: boolean) => void) | null>(null);
  const live = useRef(false);
  const operation = useRef(false);
  const dirty = base !== null && draft !== null && !sameConfiguration(base.configuration, draft);
  const cloud = cloudWorkspaceId !== undefined;

  async function readSettings(compare = false) {
    if (operation.current) return;
    operation.current = true;
    setReading(true);
    setError(null);
    try {
      const result = await api.get();
      if (!live.current) return;
      if (!result.ok) {
        setError('无法读取助手设置，请重试。');
        return;
      }
      onRead(result.data);
      if (compare) setLatest(result.data);
      else {
        setBase(result.data);
        setDraft(result.data.configuration);
      }
    } catch {
      if (live.current) setError('无法读取助手设置，请重试。');
    } finally {
      operation.current = false;
      if (live.current) setReading(false);
    }
  }

  async function readResources() {
    setResourceStatus('loading');
    try {
      const result = await window.flowmate.listResources();
      if (!live.current) return;
      if (result.ok) {
        setResources(result.data);
        setResourceStatus('ready');
      } else setResourceStatus('failed');
    } catch {
      if (live.current) setResourceStatus('failed');
    }
  }

  useEffect(() => {
    live.current = true;
    title.current?.focus({ preventScroll: true });
    void readSettings();
    void readResources();
    return () => { live.current = false; };
  }, []);

  function settleLeave(leave: boolean) {
    const resolve = confirmLeave.current;
    confirmLeave.current = null;
    leaveDialog.current?.close();
    resolve?.(leave);
  }

  useEffect(() => {
    leaveGuard.current = () => {
      if (operation.current || confirmLeave.current) return Promise.resolve(false);
      if (!dirty) return Promise.resolve(true);
      const dialog = leaveDialog.current;
      if (!dialog) return Promise.resolve(false);
      return new Promise<boolean>(resolve => {
        confirmLeave.current = resolve;
        dialog.showModal();
      });
    };
    return () => { leaveGuard.current = null; };
  }, [leaveGuard, dirty]);
  useEffect(() => () => { confirmLeave.current?.(false); }, []);

  async function closeSettings() {
    if (await leaveGuard.current?.()) onClose();
  }

  const resourceItems = resources?.items ?? [];
  const prompts = resourceItems.filter(item => item.ref.kind === 'prompt');
  const skills = resourceItems.filter(item => item.ref.kind === 'skill');
  const selectedSkills = draft?.resources.enabledSkills ?? [];
  const selectedSkill = (ref: ResourceRef) => selectedSkills.some(item => resourceRefKey(item) === resourceRefKey(ref));
  const findResource = (ref: ResourceRef) => resourceItems.find(item => resourceRefKey(item.ref) === resourceRefKey(ref));
  const resourceName = (item: CatalogItem) => resourceItems.some(other => other !== item && other.ref.kind === item.ref.kind && other.name === item.name)
    ? `${item.name} · ${item.ref.version}` : item.name;

  function resourceProblem(item: CatalogItem, visiting: readonly string[] = []): string | null {
    const key = resourceRefKey(item.ref);
    if (visiting.includes(key)) return '所选技能存在循环依赖。';
    if (item.diagnostics.some(diagnostic => diagnostic.code !== 'resource_dependency_missing')) return '此资源暂不可用。';
    for (const dependency of item.dependencies) {
      if (dependency.kind === 'extension') return '发票事项暂不支持此资源所需的扩展。';
      if (dependency.kind === 'tool') {
        if (draft?.tools.includes(dependency.name)) continue;
        if ((PERSONAL_BROWSER_TOOL_NAMES as readonly string[]).includes(dependency.name)) return '需要允许读取网页。';
        if ((PERSONAL_DESKTOP_TOOL_NAMES as readonly string[]).includes(dependency.name)) {
          return desktopReadTools.some(tool => tool === dependency.name) ? '需要允许读取桌面窗口。' : '需要允许申请桌面操作。';
        }
        const permission = businessPermissions.find(option => option.tools.includes(dependency.name));
        if (permission && (!cloud || !formTools.includes(dependency.name))) return `需要开启「${permission.label}」。`;
        if ([...INVOICE_REVIEW_TOOL_NAMES, ...SKILL_RESOURCE_TOOL_NAMES].some(tool => tool === dependency.name)) return '此事项缺少该资源所需的基础能力。';
        return '发票事项暂不支持所需能力。';
      }
      const ref: ResourceRef = { kind: 'skill', id: dependency.id, version: dependency.version };
      const required = findResource(ref);
      if (!required) return '此资源依赖的技能暂不可用。';
      if (!selectedSkill(ref)) return `需要先选用「${resourceName(required)}」。`;
      const problem = resourceProblem(required, [...visiting, key]);
      if (problem) return problem;
    }
    return null;
  }

  const selectableModels = models.filter(model => model.kind !== 'legacy');
  const selectedModel = selectableModels.find(model => model.id === draft?.modelId);
  const levels = !cloud && selectedModel ? modelThinkingLevels?.[selectedModel.id] : undefined;
  const unsupportedThinking = !!levels?.length && !!draft && !levels.includes(draft.thinkingLevel);
  const selectedPermission = matchingExternalPermission(draft?.tools ?? [])?.id;
  const selectedPrompt = draft?.resources.prompt ?? null;
  const missingResource = (ref: ResourceRef) => {
    if (resourceStatus !== 'ready') return null;
    const item = findResource(ref);
    return item ? resourceProblem(item) : '已选资源不可用，请替换或移除。';
  };
  const promptProblem = selectedPrompt && missingResource(selectedPrompt);
  const invalidResources = !!promptProblem || selectedSkills.some(missingResource);
  const resourcesNeedChecking = resourceStatus !== 'ready' && (cloud
    || JSON.stringify(draft?.resources) !== JSON.stringify(base?.configuration.resources));
  const busy = reading || saving;
  const saveDisabled = !dirty || busy || conflict || unsupportedThinking || invalidResources || resourcesNeedChecking && (!!selectedPrompt || selectedSkills.length > 0)
    || !!draft?.extensions.enabledExtensions.length;

  async function saveSettings() {
    if (saveDisabled || !draft || !base || operation.current) return;
    operation.current = true;
    setSaving(true);
    setError(null);
    try {
      if (cloudWorkspaceId) {
        const refs = selectedPrompt ? [selectedPrompt, ...selectedSkills] : selectedSkills;
        for (const ref of refs) {
          const result = await window.flowmate.cloudDesktop.uploadResource({ workspaceId: cloudWorkspaceId, ref });
          if (!live.current) return;
          if (!result.ok || result.data.workspaceId !== cloudWorkspaceId || resourceRefKey(result.data.ref) !== resourceRefKey(ref)) {
            setError('无法同步所选规则或技能。草稿已保留。请核对自托管工作区和资源版本，确认无误后再次保存以续传。');
            return;
          }
        }
      }
      const result = await api.update({ personalAgentId: base.personalAgentId, expectedRevision: base.revision, configuration: draft });
      if (!live.current) return;
      if (result.ok) {
        onClose(result.data);
        return;
      }
      if (result.error.code === 'state_conflict') {
        setConflict(true);
        setError('此工作区的设置已更新。请读取最新设置并核对改动。草稿已保留。');
      } else if (result.error.code === 'operation_result_unknown') {
        setConflict(true);
        setError('保存结果待确认。请读取最新设置核对。草稿已保留。');
      } else setError('无法保存设置，请核对当前配置后重试。草稿已保留。');
    } catch {
      if (live.current) {
        setConflict(true);
        setError('保存结果待确认。请读取最新设置核对。草稿已保留。');
      }
    } finally {
      operation.current = false;
      if (live.current) setSaving(false);
    }
  }

  async function chooseFolder() {
    if (operation.current || !draft) return;
    try {
      const result = await window.flowmate.chooseWorkingDirectory();
      if (!live.current) return;
      if (!result.ok) setError('无法选择办理文件夹，请重试。');
      else if (result.data !== null) {
        const workingDirectory = result.data;
        setDraft(current => current && { ...current, workingDirectory });
      }
    } catch {
      if (live.current) setError('无法选择办理文件夹，请重试。');
    }
  }

  return <section className="invoice-assistant-settings" aria-labelledby="invoice-settings-title">
    <header className="invoice-settings-header">
      <button className="text-button" type="button" disabled={saving} onClick={() => void closeSettings()}>‹ 返回发票事项</button>
      <div><h1 ref={title} id="invoice-settings-title" tabIndex={-1}>助手设置</h1>
        <span className="invoice-work-badge">{cloud ? '云端工作区' : '本地工作区'}</span></div>
      <p>设置用于此工作区的新建发票事项。</p>
    </header>
    <form onSubmit={event => { event.preventDefault(); void saveSettings(); }}>
      <div className="invoice-settings-content">
        {!draft && reading && <p role="status">正在读取助手设置…</p>}
        {draft && <>
          <section className="invoice-settings-group" aria-labelledby="invoice-settings-skills">
            <div className="invoice-settings-row">
              <h2 id="invoice-settings-skills">事项技能</h2>
              <button className="secondary-button" type="button" disabled={busy || resourceStatus !== 'ready'} aria-expanded={choosingSkills}
                onClick={() => setChoosingSkills(!choosingSkills)}>{choosingSkills ? '收起技能列表' : '添加技能'}</button>
            </div>
            {!selectedSkills.length && <p>未选用技能。</p>}
            {selectedSkills.length > 0 && <ul className="invoice-settings-list">{selectedSkills.map(ref => {
              const item = findResource(ref);
              const name = item ? resourceName(item) : '已选技能';
              const problem = missingResource(ref);
              return <li key={resourceRefKey(ref)} className="invoice-settings-row"><div><strong>{name}</strong>
                {problem && <p>{problem}</p>}</div>
                <button type="button" className="text-button" aria-label={`移除 ${name}`} disabled={busy} onClick={() =>
                  setDraft({ ...draft, resources: { ...draft.resources, enabledSkills: selectedSkills.filter(skill => resourceRefKey(skill) !== resourceRefKey(ref)) } })}>移除</button>
              </li>;
            })}</ul>}
            {choosingSkills && <ul className="invoice-settings-list">{skills.filter(item => !selectedSkill(item.ref)).map(item => {
              const name = resourceName(item);
              const problem = resourceProblem(item);
              return <li key={resourceRefKey(item.ref)} className="invoice-settings-row"><div><strong>{name}</strong>
                {problem && <p>{problem}</p>}</div>
                <button type="button" className="secondary-button" aria-label={`添加 ${name}`} disabled={busy || !!problem || resourceStatus !== 'ready'} onClick={() =>
                  setDraft({ ...draft, resources: { ...draft.resources, enabledSkills: [...selectedSkills.filter(ref => ref.id !== item.ref.id), item.ref] } })}>添加</button>
              </li>;
            })}</ul>}
            {choosingSkills && !skills.some(item => !selectedSkill(item.ref)) && <p>没有可添加的技能。</p>}
            {resourceStatus === 'loading' && <p role="status">正在读取业务规则和技能…</p>}
            {resourceStatus === 'failed' && <div className="invoice-settings-row"><p role="alert">暂时无法读取业务规则和技能。</p>
              <button type="button" className="text-button" onClick={() => void readResources()}>重试</button></div>}
            {!!draft.extensions.enabledExtensions.length && <div className="invoice-settings-row"><p>已有配置中有当前事项不支持的选项。移除后可以保存。</p>
              <button type="button" className="text-button" disabled={busy} onClick={() =>
                setDraft({ ...draft, extensions: { enabledExtensions: [] } })}>移除失效选项</button>
            </div>}
          </section>

          <section className="invoice-settings-group" aria-labelledby="invoice-settings-permissions">
            <h2 id="invoice-settings-permissions">使用权限</h2>
            <fieldset className="invoice-settings-permissions" disabled={busy}>
              <legend>外部资料</legend>
              {selectedPermission === undefined && <p role="status">当前为自定义权限。选择新选项后会替换已有权限。</p>}
              {externalPermissions.map(option => <label key={option.id} className="invoice-settings-permission">
                <input type="radio" name="invoice-external-permission" aria-label={option.label} checked={selectedPermission === option.id}
                  onChange={() => setDraft(replacePermission(draft, externalTools, option.tools))} />
                <span><strong>{option.label}</strong><small>{option.description}</small></span>
              </label>)}
            </fieldset>
            {businessPermissions.filter(permission => !cloud || permission.tools !== formTools).map(permission => {
              const enabled = permission.tools.every(tool => draft.tools.includes(tool));
              const partial = !enabled && permission.tools.some(tool => draft.tools.includes(tool));
              return <div key={permission.label} className="invoice-settings-row">
                <label className="invoice-settings-permission">
                  <input type="checkbox" aria-label={permission.label} disabled={busy} checked={enabled}
                    onChange={event => setDraft(replacePermission(draft, permission.tools, event.target.checked ? permission.tools : []))} />
                  <span><strong>{permission.label}</strong>{partial && <small>当前为自定义权限。</small>}</span>
                </label>
                {partial && <button type="button" className="text-button" disabled={busy} onClick={() =>
                  setDraft(replacePermission(draft, permission.tools, []))}>关闭此权限</button>}
              </div>;
            })}
          </section>
          <details className="invoice-settings-advanced">
            <summary>模型与办理规则</summary>
          <section className="invoice-settings-group" aria-labelledby="invoice-settings-model">
            <h2 id="invoice-settings-model">模型</h2>
            <div className="invoice-settings-fields">
              {cloud ? <div className="invoice-settings-value"><span>事项模型</span><strong>{draft.modelId ? '由云端工作区配置' : '云端尚未选择模型'}</strong></div> :
                <label className="field"><span id="invoice-config-model">事项模型</span><select aria-labelledby="invoice-config-model" value={draft.modelId ?? ''} disabled={busy} onChange={event => {
                  const modelId = event.target.value || null;
                  const supported = modelId ? modelThinkingLevels?.[modelId] : undefined;
                  let thinkingLevel = draft.thinkingLevel;
                  if (supported?.length && !supported.includes(thinkingLevel)) {
                    thinkingLevel = supported.includes('off') ? 'off' : supported[0]!;
                  }
                  setDraft({ ...draft, modelId, thinkingLevel });
                }}>
                  <option value="">未选择模型</option>
                  {draft.modelId && !selectedModel && <option value={draft.modelId} disabled>已选模型不可用</option>}
                  {selectableModels.map(model => <option key={model.id} value={model.id}>{model.name}</option>)}
                </select></label>}
              {!cloud && draft.modelId && !selectedModel && <p role="alert">原模型不可用。请核对原连接，已有事项不会自动改用其他模型。</p>}
              <label className="field"><span id="invoice-config-thinking">事项思考强度</span><select aria-labelledby="invoice-config-thinking" value={draft.thinkingLevel} disabled={busy || !levels?.length}
                onChange={event => {
                  const thinkingLevel = levels?.find(level => level === event.target.value);
                  if (thinkingLevel) setDraft({ ...draft, thinkingLevel });
                }}>
                {unsupportedThinking && <option value={draft.thinkingLevel} disabled>请选择可用档位</option>}
                {(levels?.length ? levels : [draft.thinkingLevel]).map(level => <option key={level} value={level}>{thinkingLabels[level]}</option>)}
              </select></label>
            </div>
            {!cloud && !selectableModels.length && <button className="text-button" type="button" disabled={saving} onClick={onModels}>管理模型</button>}
          </section>

          <section className="invoice-settings-group" aria-labelledby="invoice-settings-rules">
            <h2 id="invoice-settings-rules">处理规则</h2>
            <label className="field"><span id="invoice-config-rule">业务规则</span><select aria-labelledby="invoice-config-rule" value={selectedPrompt ? resourceRefKey(selectedPrompt) : ''}
              disabled={busy || resourceStatus !== 'ready'} onChange={event => {
                const prompt = prompts.find(item => resourceRefKey(item.ref) === event.target.value)?.ref ?? null;
                setDraft({ ...draft, resources: { ...draft.resources, prompt } });
              }}>
              <option value="">不使用业务规则</option>
              {selectedPrompt && !findResource(selectedPrompt) && <option value={resourceRefKey(selectedPrompt)} disabled>已选规则</option>}
              {prompts.map(item => {
                const problem = resourceProblem(item);
                return <option key={resourceRefKey(item.ref)} value={resourceRefKey(item.ref)} disabled={!!problem}>
                  {resourceName(item)}{problem ? `（${problem}）` : ''}
                </option>;
              })}
            </select></label>
            {promptProblem && <div className="invoice-settings-row"><p role="status">{promptProblem}</p>
              <button className="text-button" type="button" disabled={busy} onClick={() => setDraft({ ...draft, resources: { ...draft.resources, prompt: null } })}>移除规则</button>
            </div>}
            <label className="field"><span id="invoice-config-preferences">补充处理要求</span><textarea aria-labelledby="invoice-config-preferences" maxLength={22000} value={draft.preferences}
              disabled={busy} placeholder="例如优先核对购买方名称和价税合计" onChange={event => setDraft({ ...draft, preferences: event.target.value })} /></label>
            {!cloud && <div className="invoice-settings-row">
              <div className="invoice-settings-value"><span>办理文件夹</span><strong>{draft.workingDirectory ?? '自动选择'}</strong></div>
              <div className="button-row">
                <button type="button" className="secondary-button" disabled={busy} onClick={() => void chooseFolder()}>选择文件夹</button>
                {draft.workingDirectory && <button type="button" className="text-button" disabled={busy} onClick={() => setDraft({ ...draft, workingDirectory: null })}>自动选择</button>}
              </div>
            </div>}
          </section>
          </details>
        </>}
      </div>
      <footer className="invoice-settings-footer">
        {error && <p className="notice bad" role="alert">{error}</p>}
        {!base && !reading && <button type="button" className="text-button" onClick={() => void readSettings()}>重试读取设置</button>}
        {conflict && !latest && <button type="button" className="text-button" disabled={reading} onClick={() => void readSettings(true)}>读取最新设置</button>}
        {latest && <div className="invoice-settings-conflict">
          <details><summary>核对最新设置</summary><dl>
            <dt>事项模型</dt><dd>{cloud ? '由云端工作区配置' : models.find(model => model.id === latest.configuration.modelId)?.name ?? '未选择可用模型'}</dd>
            <dt>事项思考强度</dt><dd>{thinkingLabels[latest.configuration.thinkingLevel]}</dd>
            <dt>业务规则</dt><dd>{latest.configuration.resources.prompt ? findResource(latest.configuration.resources.prompt)?.name ?? '已选业务规则' : '不使用业务规则'}</dd>
            <dt>事项技能</dt><dd>{latest.configuration.resources.enabledSkills.map(ref => findResource(ref)?.name ?? '已选技能').join('、') || '未选用技能'}</dd>
            <dt>外部资料</dt><dd>{matchingExternalPermission(latest.configuration.tools)?.label ?? '自定义权限'}</dd>
            {!cloud && <><dt>办理文件夹</dt><dd>{latest.configuration.workingDirectory ?? '自动选择'}</dd>
              <dt>协助填写发票表单</dt><dd>{formTools.every(tool => latest.configuration.tools.includes(tool)) ? '开启' : '关闭或自定义'}</dd></>}
            <dt>协作核对</dt><dd>{latest.configuration.tools.includes('Agent') ? '开启' : '关闭'}</dd>
            <dt>补充处理要求</dt><dd>{latest.configuration.preferences || '未填写'}</dd>
          </dl></details>
          <button type="button" className="secondary-button" onClick={() => {
            setBase(latest); setDraft(latest.configuration); setLatest(null); setConflict(false); setError(null);
          }}>使用最新设置并放弃草稿</button>
        </div>}
        <div className="button-row">
          <button type="button" className="secondary-button" disabled={saving} onClick={() => void closeSettings()}>取消</button>
          <button type="submit" className="primary-button" disabled={saveDisabled}>{saving ? '正在保存…' : '保存设置'}</button>
        </div>
      </footer>
    </form>
    <dialog ref={leaveDialog} className="invoice-work-dialog" aria-label="助手设置有未保存的更改"
      onCancel={event => { event.preventDefault(); settleLeave(false); }}>
      <h2>助手设置有未保存的更改</h2>
      <p>离开此页会丢弃本次修改。</p>
      <div className="button-row">
        <button type="button" className="primary-button" onClick={() => settleLeave(false)}>继续编辑</button>
        <button type="button" className="secondary-button" onClick={() => settleLeave(true)}>放弃修改</button>
      </div>
    </dialog>
  </section>;
}
