import { useEffect, useRef, useState } from 'react';
import { skillIntroduction } from './skill-introductions.ts';
import type { ResourceCatalog, ResourceFilePage, ResourceRef, ResourceSelection, ResourceSelectionResult, RunResourceView } from '@flowmate/contracts';
import { EMPTY_RESOURCE_SELECTION, resourceRefKey } from '../../../../packages/contracts/src/resources.ts';
import { useRead, type ContextIdentity } from './context-state.ts';

type Item = ResourceCatalog['items'][number];
const label = (ref: ResourceRef) => `${ref.id} ${ref.version}`;
const bundledSkillNames: Record<string, string> = {
  invoice: '发票整理', 'deep-research': '深度研究', 'invoice-amount-reconciliation': '发票金额核对',
  'invoice-candidate-comparison': '候选结果对比', 'invoice-candidate-issue-triage': '候选问题归类',
  'invoice-candidate-save': '保存候选结果', 'invoice-conflict-review': '发票冲突复核',
  'invoice-date-currency-review': '发票日期与币种核对', 'invoice-evidence-discovery': '查找发票依据',
  'invoice-form-readiness-review': '检查表单资料', 'invoice-header-extraction': '提取发票基本信息',
  'invoice-line-calculation-review': '发票明细金额核对', 'invoice-line-item-extraction': '提取发票明细',
  'invoice-missing-info-review': '核对发票缺失信息', 'invoice-party-role-review': '核对发票买卖方',
  'invoice-review-handoff': '交接发票复核', 'invoice-source-audit': '发票来源核对',
};
const skillName = (item: Item) => item.name === item.ref.id ? bundledSkillNames[item.ref.id] ?? item.name : item.name;
const skillFilters = { all: '全部', ready: '已启用且可用', partial: '缺少依赖', disabled: '已禁用' };
export function ResourceFile({ identity, ref: resource, path, run, enabled = true }: {
  identity: ContextIdentity; ref: ResourceRef; path: string; run?: { sessionId: number; runId: number }; enabled?: boolean;
}) {
  const file = useRead<ResourceFilePage>(identity, `${resourceRefKey(resource)}:${path}`);
  async function load(offset = 0) {
    await file.read(`file:${offset}`, () => run
      ? window.flowmate.readRunResourceFile({ ...run, ref: resource, path, offset })
      : window.flowmate.readResourceFile({ ref: resource, path, offset }), value => resourceRefKey(value.ref) === resourceRefKey(resource)
        && value.path === path && value.offset === offset && (offset === 0 || value.totalBytes === file.state.data?.totalBytes),
      offset === 0 ? undefined : (previous, next) => ({ ...next, text: (previous?.text ?? '') + next.text }));
  }
  useEffect(() => { if (enabled) void load(); }, [identity.hostEpoch, identity.selectionToken, resourceRefKey(resource), path, enabled]);
  return <section aria-label="资源文件">
    {!enabled && <p>启用此技能后可查看文件。</p>}
    {file.state.error && <p role="alert">无法读取文件，请重试。</p>}
    {file.state.pending && <p>正在加载资源…</p>}
    {enabled && file.state.data && <>
      <pre data-testid="resource-file" style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{file.state.data.text}</pre>
      {file.state.data.nextOffset !== null && <button className="secondary-button" disabled={file.state.pending}
        onClick={() => void load(file.state.data!.nextOffset!)}>继续阅读</button>}</>}
    {enabled && <button className="text-button" disabled={file.state.pending} onClick={() => void load()}>重新加载文件</button>}
  </section>;
}

export function ResourcePage({ kind, hostEpoch, ready, revision, onSaved, embedded = false }: {
  kind: 'prompt' | 'skill'; hostEpoch: number; ready: boolean; revision: number; onSaved(): Promise<void>; embedded?: boolean;
}) {
  const identity: ContextIdentity = { hostEpoch, sessionId: 0, runId: null, selectionToken: 0 };
  const catalog = useRead<ResourceCatalog>(identity), saving = useRead<ResourceSelectionResult>(identity);
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  const [search, setSearch] = useState(''), [filter, setFilter] = useState('all');
  const [selected, setSelected] = useState<Item | null>(null), [path, setPath] = useState('');
  const [notice, setNotice] = useState(''), [refreshRequired, setRefreshRequired] = useState(false);
  async function refresh() {
    const value = await catalog.read('catalog', () => window.flowmate.listResources(), value => value.settingsRevision >= revision);
    if (value) { setRefreshRequired(false); setSelected(current => current && value.items.find(item => resourceRefKey(item.ref) === resourceRefKey(current.ref)) || null); }
  }
  useEffect(() => { setNotice(''); setRefreshRequired(false); setSelected(null); if (ready) void refresh(); }, [hostEpoch, ready]);
  useEffect(() => { if (ready && !saving.state.pending && !refreshRequired) void refresh(); }, [revision]);
  async function save(selection: ResourceSelection) {
    if (!ready || saving.state.pending || refreshRequired) return;
    const expectedRevision = catalog.state.data?.settingsRevision ?? revision;
    setNotice('');
    const result = await saving.read(`save:${expectedRevision}`, () => window.flowmate.updateResourceSelection({ expectedRevision, selection }),
      value => value.revision === expectedRevision + 1 && JSON.stringify(value.selection) === JSON.stringify(selection));
    if (!alive.current) return;
    if (!result) { setRefreshRequired(true); return; }
    setNotice('已保存，将用于后续请求。'); await onSaved(); if (alive.current) await refresh();
  }
  const data = catalog.state.data;
  const blocked = !ready || !data || data.settingsRevision < revision || catalog.state.pending || saving.state.pending || refreshRequired;
  const visible = data?.items.filter(item => item.ref.kind === kind && (filter === 'all' || filter === 'ready' && item.enabled && item.available || filter === 'disabled' && !item.enabled
    || filter === 'partial' && !item.available && item.dependencyChecks.some(check => !check.available))
    && `${skillName(item)} ${item.name} ${item.ref.id} ${item.ref.version} ${skillIntroduction(item.description)} ${item.keywords.join(' ')}`.toLowerCase().includes(search.toLowerCase())) ?? [];
  const title = kind === 'prompt' ? '业务指令' : '技能';
  return <section className={embedded ? 'embedded-resources' : 'page-content'}>{kind === 'prompt' ? <div className="page-heading"><div>{embedded ? <h2>{title}</h2> : <h1>{title}</h1>}
    <p>为后续对话选择业务指令。</p></div>
    <button className="secondary-button" disabled={!ready || catalog.state.pending || saving.state.pending} onClick={() => void refresh()}>刷新资源</button></div>
    : embedded ? <h2 className="sr-only">技能</h2> : <div className="page-heading"><h1>技能</h1></div>}
    {notice && <p role="status">{notice}</p>}{!ready && <p role="alert">工作台暂不可用。</p>}
    {catalog.state.error && <p role="alert">无法加载资源，请刷新后重试。</p>}{saving.state.error && <p role="alert">保存结果待确认，请刷新资源。</p>}
    {refreshRequired && <p role="alert">请先刷新并确认原选择，再重试。</p>}
    {kind === 'skill' && <div className="skill-controls"><div className="skill-search"><label className="field"><span className="sr-only">搜索技能</span>
      <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10" cy="10" r="6" /><path d="m15 15 5 5" /></svg>
      <input aria-label="搜索技能" placeholder="搜索技能…" value={search} onChange={event => setSearch(event.target.value)} /></label>
      <button className="skill-refresh text-button" aria-label="刷新资源" title="刷新资源" disabled={!ready || catalog.state.pending || saving.state.pending} onClick={() => void refresh()}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 7v5h-5M4 17v-5h5M6 7a7 7 0 0 1 12-2l2 2M18 17a7 7 0 0 1-12 2l-2-2" /></svg></button></div>
      <div className="skill-filters" aria-label="技能状态">{Object.entries(skillFilters).map(([status, name]) =>
        <button key={status} className="secondary-button" aria-pressed={filter === status} onClick={() => setFilter(status)}>{name}</button>)}</div></div>}
    {kind === 'prompt' && <button className="text-button" disabled={!ready || catalog.state.pending || saving.state.pending || refreshRequired}
      onClick={() => void save(EMPTY_RESOURCE_SELECTION)}>清除资源选择</button>}
    {kind === 'prompt' && <p>已选： {data?.selection.prompt ? label(data.selection.prompt) : '无'} <button className="text-button" disabled={blocked || !data?.selection.prompt}
      onClick={() => data && void save({ ...data.selection, prompt: null })}>停用业务指令</button></p>}
    {!!data?.diagnostics.length && <p role="alert">部分资源无法读取，请刷新后核对。</p>}
    {data?.selection.enabledSkills.filter(ref => !data.items.some(item => resourceRefKey(item.ref) === resourceRefKey(ref))).map(ref => <p key={resourceRefKey(ref)}>
      已启用的资源不可用： {label(ref)} <button disabled={blocked} onClick={() => void save({ ...data.selection,
        enabledSkills: data.selection.enabledSkills.filter(item => resourceRefKey(item) !== resourceRefKey(ref)) })}>停用 {label(ref)}</button></p>)}
    <div className={kind === 'skill' ? 'skill-list' : 'model-list'}>{visible.map(item => {
      const missingDependencies = item.dependencyChecks.some(check => !check.available);
      const open = () => { setSelected(item); setPath(item.bodyFile); };
      return <article className={kind === 'skill' ? 'skill-row' : 'panel'} key={resourceRefKey(item.ref)} data-skill={kind === 'skill' ? item.ref.id : undefined} data-resource-version={kind === 'skill' ? item.ref.version : undefined}>
      {kind === 'skill' ? <><div className="skill-row-main"><div className="skill-row-copy"><h3>
        <button className="skill-name" title={skillName(item)} onClick={open}>{skillName(item)}</button></h3>
        <p title={skillIntroduction(item.description)}>{skillIntroduction(item.description)}</p></div>
        <div className="skill-readiness"><span className={`skill-capability-mark ${missingDependencies ? 'partial' : item.available ? 'ready' : 'unavailable'}`} aria-hidden="true" />
          <span className="skill-capability-count">{missingDependencies ? '缺少依赖' : !item.available ? '不可用' : item.enabled ? '可用' : '已禁用'}</span>
          {missingDependencies && <button type="button" className="text-button" onClick={open}>查看缺项</button>}</div>
        <button type="button" role="switch" aria-checked={item.enabled} aria-label={`${item.enabled ? '禁用' : '启用'}${skillName(item)}`}
          className="resource-switch" disabled={blocked || !item.enabled && !item.available} onClick={() => data && void save({ ...data.selection,
            enabledSkills: item.enabled ? data.selection.enabledSkills.filter(ref => resourceRefKey(ref) !== resourceRefKey(item.ref))
              : [...data.selection.enabledSkills.filter(ref => ref.id !== item.ref.id), item.ref] })}><span /></button></div>
      </> : <><h3>{label(item.ref)}</h3><p>{item.description}</p>
      <p>{item.enabled ? '已启用' : '已禁用'} · {item.available ? '可用' : '不可用'}{item.disableModelInvocation && ' · 仅可手动调用'}</p>
      <button className="text-button" onClick={() => { setSelected(item); setPath(item.bodyFile); }}>查看 {label(item.ref)}</button>{' '}
      <button className="secondary-button" disabled={blocked || !item.enabled && !item.available} onClick={() => data && void save(kind === 'prompt'
        ? { ...data.selection, prompt: item.ref } : { ...data.selection, enabledSkills: item.enabled
          ? data.selection.enabledSkills.filter(ref => resourceRefKey(ref) !== resourceRefKey(item.ref))
          : [...data.selection.enabledSkills.filter(ref => ref.id !== item.ref.id), item.ref] })}>{kind === 'prompt' ? '选用' : item.enabled ? '禁用' : '启用'} {label(item.ref)}</button>
      {!!item.diagnostics.length && <p role="alert">此资源存在读取问题，请刷新后核对。</p>}</>}</article>;
    })}</div>
    {data && visible.length === 0 && <p>找不到符合条件的资源。</p>}
    {kind === 'skill' && <details className="skill-recovery"><summary>恢复资源设置</summary>
      <button className="text-button" disabled={!ready || catalog.state.pending || saving.state.pending || refreshRequired}
        onClick={() => void save(EMPTY_RESOURCE_SELECTION)}>清除资源选择</button></details>}
    {selected && <section className="panel" aria-label="资源内容"><h3>{skillName(selected)}</h3>
      <p>{selected.ref.kind === 'skill' ? skillIntroduction(selected.description) : selected.description}</p>
      {!!selected.diagnostics.length && <p role="alert">此资源存在读取问题，请刷新后核对。</p>}
      {selected.dependencyChecks.some(check => !check.available) && <><h4>需要补齐的依赖</h4><ul>
        {selected.dependencyChecks.filter(check => !check.available).map((check, index) => <li key={index}>
          {check.dependency.kind === 'tool' ? '所需工具不可用，请核对工具配置。' : `请启用所需${check.dependency.kind === 'skill' ? '技能' : '扩展'} ${check.dependency.kind === 'skill' ? bundledSkillNames[check.dependency.id] ?? check.dependency.id : check.dependency.id === 'invoice-assist' ? '发票核对' : check.dependency.id === 'subagents' ? '子助手' : check.dependency.id}。`}
        </li>)}</ul></>}
      {kind === 'skill' && selected.disableModelInvocation && <p>此技能需要手动调用。</p>}
      <label>查看文件<select aria-label="查看资源文件" value={path} onChange={event => setPath(event.target.value)}>{selected.files.map(file => <option key={file.path} value={file.path}>{file.path}</option>)}</select></label>
      <ResourceFile key={`${resourceRefKey(selected.ref)}:${path}`} identity={identity} ref={selected.ref} path={path} enabled={ready && (kind === 'prompt' || selected.enabled)} />
    </section>}

  </section>;
}

export function RunResources({ identity, ready, refreshToken }: { identity: ContextIdentity; ready: boolean; refreshToken: number }) {
  const facts = useRead<RunResourceView>(identity), [selected, setSelected] = useState<{ ref: ResourceRef; path: string } | null>(null);
  async function refresh() { if (identity.runId !== null) await facts.read('run-resources', () => window.flowmate.queryRunResources({ sessionId: identity.sessionId, runId: identity.runId! }),
    value => value.sessionId === identity.sessionId && value.runId === identity.runId); }
  useEffect(() => { setSelected(null); if (ready) void refresh(); }, [identity.hostEpoch, identity.sessionId, identity.runId, identity.selectionToken, ready]);
  useEffect(() => { if (ready) void refresh(); }, [refreshToken]);
  const data = facts.state.data;
  return <section aria-label="请求使用的资源"><h3>请求使用的资源</h3><button className="text-button" disabled={!ready || identity.runId === null || facts.state.pending} onClick={() => void refresh()}>刷新资源记录</button>
    {facts.state.error && <p role="alert">无法读取已使用的资源。</p>}{facts.state.pending && <p>正在加载资源…</p>}
    {data && <>{data.gap && <p>此请求的资源记录不可用。</p>}
      {data.frozen?.prompt && <p>业务指令：{label(data.frozen.prompt)}</p>}
      {!!data.frozen?.selectedSkills.length && <p>所选技能：{data.frozen.selectedSkills.map(label).join('、')}</p>}
      {[...(data.frozen?.prompt ? [data.frozen.prompt] : []), ...(data.frozen?.discoveredSkills ?? [])].map(ref => <button className="text-button" key={resourceRefKey(ref)} disabled={!ready || data.gap !== null}
        onClick={() => setSelected({ ref, path: ref.kind === 'prompt' ? 'prompt.md' : 'SKILL.md' })}>查看 {label(ref)}</button>)}
      {selected && <><label>资源文件路径<input aria-label="资源文件路径" value={selected.path} onChange={event => setSelected({ ...selected, path: event.target.value })} /></label>
        <ResourceFile key={`${identity.runId}:${resourceRefKey(selected.ref)}:${selected.path}`} identity={identity} ref={selected.ref} path={selected.path}
          run={{ sessionId: identity.sessionId, runId: identity.runId! }} enabled={ready} /></>}
    </>}
  </section>;
}
