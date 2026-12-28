import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { ResourceCatalog, ResourceRef, ResourceSelection, ResourceSelectionResult } from '@flowmate/contracts';
import { EMPTY_RESOURCE_SELECTION, resourceRefKey } from '../../../../packages/contracts/src/resources.ts';
import { useRead, type ContextIdentity } from './context-state.ts';
import { ResourceFile } from './prompt.tsx';
import { skillIntroduction } from './skill-introductions.ts';

type Skill = ResourceCatalog['items'][number];
type Confirmation = { kind: 'replace'; previous: ResourceRef; next: ResourceRef } | { kind: 'restore'; revision: number };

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
const capabilityNames: Record<string, string> = {
  read: '读取本地资料',
  read_research_local: '读取研究资料',
  read_invoice_document: '读取发票原文',
  search_invoice_document: '搜索发票内容',
  read_invoice_evidence: '读取发票依据',
  check_invoice_sources: '核对发票来源',
  normalize_invoice_values: '规范化发票字段',
  validate_invoice_candidate: '校验候选结果',
  calculate_invoice_amounts: '核算发票金额',
  compare_invoice_candidates: '对比候选结果',
  get_invoice_candidate: '读取候选结果',
  list_invoice_candidates: '列出候选结果',
  save_invoice_candidate: '保存候选结果',
  list_invoice_pages: '列出发票页',
  list_invoice_tables: '列出发票表格',
  list_skill_resources: '查看技能资料目录',
  read_skill_resource: '读取技能资料',
};
const extensionNames = new Map([['invoice-assist', '发票核对'], ['subagents', '子助手']]);
const filters = { all: '全部', enabled: '已启用', disabled: '已停用', attention: '需处理' } as const;
function skillName(skill: Skill) {
  if (skill.name !== skill.ref.id) return skill.name;
  if (skill.ref.id === 'invoice' && skill.ref.version === 'v2') return '发票整理（表格增强）';
  return bundledSkillNames[skill.ref.id] ?? skill.name;
}
const unavailableDependencies = (skill: Skill) => skill.dependencyChecks.filter(check => !check.available);
function readiness(skill: Skill) {
  if (unavailableDependencies(skill).length) return '缺少条件';
  if (skill.available && skill.optionalCapabilityChecks?.some(check => !check.available)) return '部分就绪';
  return skill.available ? '可用' : '不可用';
}
function fileTitle(path: string) {
  return (path.split('/').at(-1) ?? '').replace(/\.[^.]+$/, '').replaceAll(/[-_]+/g, ' ');
}

function SkillSwitch({ skill, blocked, onToggle }: {
  skill: Skill; blocked: boolean; onToggle(button: HTMLButtonElement): void;
}) {
  const action = skill.enabled ? '停用' : '启用';
  return <button className="skills-switch" type="button" role="switch" aria-checked={skill.enabled}
    aria-label={action + skillName(skill)} title={action + skillName(skill)} disabled={blocked || !skill.enabled && !skill.available}
    onClick={event => onToggle(event.currentTarget)}><span aria-hidden="true" /></button>;
}

export function SkillsPage({ hostEpoch, ready, revision, sidebar, onSaved, onSelect, onExtensions }: {
  hostEpoch: number; ready: boolean; revision: number; sidebar: HTMLDivElement | null;
  onSaved(): Promise<void>; onSelect(): void; onExtensions(): void;
}) {
  const identity: ContextIdentity = { hostEpoch, sessionId: 0, runId: null, selectionToken: 0 };
  const catalog = useRead<ResourceCatalog>(identity), saving = useRead<ResourceSelectionResult>(identity);
  const [search, setSearch] = useState(''), [filter, setFilter] = useState<keyof typeof filters>('all');
  const [viewedKey, setViewedKey] = useState<string | null>(null), [readingPath, setReadingPath] = useState('');
  const [readingOpen, setReadingOpen] = useState(false);
  const [write, setWrite] = useState<{ key: string; message: string; uncertain: boolean } | null>(null);
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);
  const listSearch = useRef<HTMLInputElement>(null);
  const detailScroll = useRef<HTMLDivElement>(null);
  const selectedTrigger = useRef<HTMLButtonElement | null>(null);
  const confirmationTrigger = useRef<HTMLElement | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const menu = useRef<HTMLDetailsElement>(null);
  const writeInFlight = useRef(false);
  const data = catalog.state.data;
  const items = data?.items.filter(item => item.ref.kind === 'skill')
    .sort((left, right) => left.ref.id.localeCompare(right.ref.id) || left.ref.version.localeCompare(right.ref.version, undefined, { numeric: true })) ?? [];
  const viewed = items.find(item => resourceRefKey(item.ref) === viewedKey);
  const missing = data?.selection.enabledSkills.filter(ref => !items.some(item => resourceRefKey(item.ref) === resourceRefKey(ref))) ?? [];
  const blocked = !ready || !data || data.settingsRevision < revision || catalog.state.pending
    || Boolean(catalog.state.error) || saving.state.pending || Boolean(write?.uncertain);
  const query = search.trim().toLowerCase();
  const visible = items.filter(item => {
    const matchedStatus = filter === 'all' || filter === 'enabled' && item.enabled || filter === 'disabled' && !item.enabled
      || filter === 'attention' && (!item.available || item.diagnostics.length > 0);
    return matchedStatus && [skillName(item), item.name, item.ref.id, skillIntroduction(item.description), ...item.keywords]
      .some(value => value.toLowerCase().includes(query));
  });
  const missingLabel = (ref: ResourceRef) => bundledSkillNames[ref.id] ?? '已失效技能';
  const visibleMissing = filter === 'disabled' ? [] : missing.filter(ref => missingLabel(ref).includes(query));

  async function refresh(minimumRevision = revision) {
    const result = await catalog.read('skills', () => window.flowmate.listResources(), value => value.settingsRevision >= minimumRevision);
    if (result) setWrite(previous => previous?.uncertain ? null : previous);
  }
  useEffect(() => {
    if (ready && !writeInFlight.current && !write?.uncertain) void refresh();
  }, [ready, revision]);
  useLayoutEffect(() => {
    if (detailScroll.current) detailScroll.current.scrollTop = 0;
  }, [viewedKey]);
  useLayoutEffect(() => {
    if (!confirmation) return;
    const element = dialog.current;
    element?.showModal();
    return () => {
      element?.close();
      confirmationTrigger.current?.focus({ preventScroll: true });
    };
  }, [confirmation]);

  function openSkill(skill: Skill, button?: HTMLButtonElement) {
    const key = resourceRefKey(skill.ref);
    if (key !== viewedKey) {
      selectedTrigger.current = button ?? null;
      setViewedKey(key);
      setReadingPath(skill.bodyFile);
      setReadingOpen(false);
    }
    onSelect();
  }
  function closeSkill() {
    setViewedKey(null); setReadingPath('');
    const target = selectedTrigger.current?.isConnected ? selectedTrigger.current : listSearch.current;
    target?.focus({ preventScroll: true });
  }
  async function save(selection: ResourceSelection, key: string) {
    if (!data || blocked || writeInFlight.current) return;
    const expectedRevision = data.settingsRevision;
    writeInFlight.current = true;
    setWrite({ key, message: '正在保存…', uncertain: false });
    try {
      const result = await saving.read('skill-selection', () => window.flowmate.updateResourceSelection({ expectedRevision, selection }),
        value => value.revision === expectedRevision + 1 && JSON.stringify(value.selection) === JSON.stringify(selection));
      if (!result) {
        setWrite({ key, message: '保存结果待确认。请刷新技能，核对当前设置后再试。', uncertain: true });
        return;
      }
      setWrite({ key, message: '已保存，将用于后续请求。', uncertain: false });
      await refresh(result.revision);
      await onSaved();
    } finally { writeInFlight.current = false; }
  }
  function toggle(skill: Skill, button: HTMLButtonElement) {
    if (!data || blocked || !skill.enabled && !skill.available) return;
    const key = resourceRefKey(skill.ref);
    if (skill.enabled) {
      void save({ ...data.selection, enabledSkills: data.selection.enabledSkills.filter(ref => resourceRefKey(ref) !== key) }, key);
      return;
    }
    const previous = data.selection.enabledSkills.find(ref => ref.id === skill.ref.id);
    if (previous) {
      confirmationTrigger.current = button;
      setConfirmation({ kind: 'replace', previous, next: skill.ref });
      return;
    }
    void save({ ...data.selection, enabledSkills: [...data.selection.enabledSkills, skill.ref] }, key);
  }
  const replacement = confirmation?.kind === 'replace' ? confirmation : null;
  const nextSkill = replacement && items.find(item => resourceRefKey(item.ref) === resourceRefKey(replacement.next));
  const canConfirmReplacement = replacement && nextSkill?.available
    && data?.selection.enabledSkills.some(ref => resourceRefKey(ref) === resourceRefKey(replacement.previous));
  const canConfirm = confirmation?.kind === 'restore' ? data?.settingsRevision === confirmation.revision : canConfirmReplacement;
  function confirmChange() {
    if (!data || blocked || !confirmation) return;
    if (confirmation.kind === 'restore' && data.settingsRevision === confirmation.revision) {
      setConfirmation(null);
      void save(EMPTY_RESOURCE_SELECTION, 'restore');
    } else if (replacement && canConfirmReplacement) {
      setConfirmation(null);
      void save({ ...data.selection, enabledSkills: [...data.selection.enabledSkills.filter(ref => ref.id !== replacement.next.id), replacement.next] },
        resourceRefKey(replacement.next));
    }
  }
  function resetFilters() { setFilter('all'); setSearch(''); listSearch.current?.focus(); }

  const viewedPath = viewed?.files.some(file => file.path === readingPath) ? readingPath : viewed?.bodyFile;
  const pickedDependencies = viewed ? unavailableDependencies(viewed) : [];
  const capabilities = new Map<string, boolean>();
  for (const { dependency, available } of viewed?.dependencyChecks ?? []) {
    let name: string;
    if (dependency.kind === 'tool') {
      name = Object.hasOwn(capabilityNames, dependency.name) ? capabilityNames[dependency.name]! : '其他所需工具';
    } else if (dependency.kind === 'extension') {
      const extension = extensionNames.get(dependency.id);
      name = extension ? extension + '扩展' : '所需扩展';
    } else {
      const required = items.find(item => item.ref.id === dependency.id && item.ref.version === dependency.version);
      name = required ? skillName(required) + '技能' : '所需技能';
    }
    capabilities.set(name, (capabilities.get(name) ?? true) && available);
  }
  const hasListIssue = data?.diagnostics.some(issue => issue.resourceId === null || items.some(item => item.ref.id === issue.resourceId));
  const savedStateKnown = ready && data && !catalog.state.error && !write?.uncertain && data.settingsRevision >= revision;
  return <section className="page-content skills-workbench">
    <div className="work-memory-context"><span>技能</span><small>桌面端</small></div>
    <header className="page-heading skills-heading"><div>
      <h1 tabIndex={-1} id="skills-page-heading">技能中心</h1>
      <p>查看技能的用途、执行条件和当前版本。选择技能可以查看详情。</p>
    </div>
      <div className="skills-actions">
        <button type="button" className="secondary-button" disabled={!ready || catalog.state.pending || saving.state.pending}
          onClick={() => void refresh()}>刷新技能</button>
        <details className="skills-menu" ref={menu} onKeyDown={event => {
          if (event.key === 'Escape' && menu.current?.open) {
            event.preventDefault(); menu.current.open = false;
            menu.current.querySelector('summary')?.focus();
          }
        }}>
          <summary className="secondary-button">更多 <span aria-hidden="true">⌄</span></summary>
          <div><button type="button" className="text-button" disabled={blocked || !data || !data.selection.prompt && !data.selection.enabledSkills.length}
            onClick={() => {
              if (!data) return;
              confirmationTrigger.current = menu.current?.querySelector('summary') ?? null;
              if (menu.current) menu.current.open = false;
              setConfirmation({ kind: 'restore', revision: data.settingsRevision });
            }}>恢复资源设置</button></div>
        </details>
      </div>
    </header>
    {!ready && <p className="skills-notice" role="status">工作台暂不可用。</p>}
    {catalog.state.error && <p className="skills-notice" role="alert">无法读取最新技能，请刷新后再试。</p>}
    {hasListIssue && !catalog.state.error && <p className="skills-notice" role="status">部分技能需要检查。</p>}
    {write && <p className="skills-notice" role={write.uncertain ? 'alert' : 'status'}>{write.message}</p>}
    <div className="skills-split">
      <section className="skills-directory" aria-label="技能列表">
        <div className="skill-controls">
          <label className="field"><span className="sr-only">搜索技能</span><input ref={listSearch} type="search"
            placeholder="名称、分类或 ID" value={search} onChange={event => setSearch(event.target.value)} /></label>
          <div className="skill-filters" role="group" aria-label="技能状态">
            {(Object.keys(filters) as (keyof typeof filters)[]).map(status =>
              <button className="text-button" type="button" key={status} aria-pressed={status === filter}
                onClick={() => setFilter(status)}>{filters[status]}</button>)}
          </div>
        </div>
        <div className="skills-directory-scroll">
          {ready && !data && !catalog.state.error && <p className="skills-empty" role="status">正在读取技能…</p>}
          {data && !visible.length && !visibleMissing.length && <div className="skills-empty">
            {items.length || missing.length ? <><p>没有符合条件的技能。</p><button type="button" className="text-button" onClick={resetFilters}>清除筛选</button></>
              : <p>暂无技能。可以刷新检查。</p>}
          </div>}
          {visibleMissing.map(ref => <div className="skills-missing-selection" key={resourceRefKey(ref)}>
            <strong>{missingLabel(ref)}</strong><p>已启用的技能版本不可用。</p>
            <button type="button" className="text-button" disabled={blocked || !data}
              onClick={() => data && void save({ ...data.selection, enabledSkills: data.selection.enabledSkills.filter(item => resourceRefKey(item) !== resourceRefKey(ref)) },
                resourceRefKey(ref))}>停用失效版本<span className="sr-only"> {missingLabel(ref)}</span></button>
          </div>)}
          <div className="skill-list">{visible.map(item => {
            const key = resourceRefKey(item.ref), name = skillName(item), summary = skillIntroduction(item.description);
            const showVersion = items.some(other => other !== item && (other.ref.id === item.ref.id || skillName(other) === name));
            return <article className="skill-row" key={key} data-selected={key === viewedKey} data-skill={item.ref.id} data-resource-version={item.ref.version}>
              <div className="skill-row-copy">
                <svg className="skill-catalog-icon" aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6">
                  <path d="M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14"/>
                </svg>
                <button type="button" className="skill-name" title={summary || undefined} aria-current={key === viewedKey ? 'true' : undefined}
                  aria-controls={viewedKey ? 'skills-detail-pane' : undefined} onClick={event => openSkill(item, event.currentTarget)}>{name}</button>
                {showVersion && <span className="skills-version">{item.ref.version}</span>}
                {summary && <p title={summary}>{summary}</p>}
              </div>
              <SkillSwitch skill={item} blocked={blocked} onToggle={button => toggle(item, button)} />
              <div className="skill-readiness">
                <span data-warning={!item.available}>{readiness(item)}</span>
                <span>{item.enabled ? '已启用' : '已停用'}</span>
                {write?.key === key && saving.state.pending && <span>正在保存</span>}
              </div>
            </article>;
          })}</div>
        </div>
      </section>
      {viewedKey && <section className="skills-detail" id="skills-detail-pane" aria-label="技能详情"
        onKeyDown={event => { if (event.key === 'Escape' && !(event.target instanceof HTMLSelectElement)) { event.preventDefault(); closeSkill(); } }}>
          <header className="skills-detail-heading">
            <p className="skills-contract-label">技能契约详情</p>
            <button type="button" className="text-button skills-close" aria-label="关闭技能详情" title="关闭详情"
              onClick={closeSkill}>关闭</button>
            <div className="skills-contract-title">
              <h2>{viewed ? skillName(viewed) : '技能已不可用'}</h2>
              {viewed && <span className="skills-contract-badge" data-ready={Boolean(savedStateKnown && viewed.available)}>
                {savedStateKnown ? readiness(viewed) : '待确认'}</span>}
            </div>
          </header>
          <div className="skills-detail-scroll" ref={detailScroll}>
            {viewed ? <>
              <p className="skills-contract-description">{skillIntroduction(viewed.description) || '此技能暂无用途说明。'}</p>
              <section className="skills-detail-group" aria-labelledby="skills-required-capabilities">
                <h3 id="skills-required-capabilities">必需能力</h3>
                {capabilities.size ? <ul className="skills-capabilities">
                  {[...capabilities].map(([name, available]) => <li key={name} data-ready={available}>
                    {name}<span>{available ? '已就绪' : '未就绪'}</span>
                  </li>)}
                </ul> : <p>此技能未声明必需能力。</p>}
                {!viewed.available && !pickedDependencies.length && <p>当前无法使用，请刷新后核对。</p>}
                {pickedDependencies.filter(({ dependency }) => dependency.kind !== 'tool').map(({ dependency }, index) => {
                  if (dependency.kind === 'extension') {
                    const name = extensionNames.get(dependency.id);
                    return <div className="skills-condition" key={index}><p>{name ? `需要启用「${name}」扩展。` : '需要启用相关扩展。'}</p>
                      {name && <button type="button" className="text-button" onClick={onExtensions}>查看扩展</button>}</div>;
                  }
                  if (dependency.kind === 'skill') {
                    const required = items.find(item => item.ref.id === dependency.id && item.ref.version === dependency.version);
                    return <div className="skills-condition" key={index}><p>{required ? `需要启用「${skillName(required)}」。` : '所需技能目前不可用。'}</p>
                      {required && <button type="button" className="text-button" onClick={() => openSkill(required)}>查看所需技能</button>}</div>;
                  }
                  return null;
                })}
              </section>
              <section className="skills-detail-group" aria-labelledby="skills-optional-capabilities">
                <h3 id="skills-optional-capabilities">可选增强能力</h3>
                {viewed.optionalCapabilityChecks?.length ? <>
                  <ul className="skills-capabilities">
                    {viewed.optionalCapabilityChecks.map(({ dependency, available }) => <li key={dependency.name} data-ready={Boolean(savedStateKnown && available)}>
                      {capabilityNames[dependency.name]}<span>{savedStateKnown ? available ? '已就绪' : '未就绪' : '待确认'}</span>
                    </li>)}
                  </ul>
                  <p>状态反映当前工作台环境。实际使用取决于本次任务的权限和资料。</p>
                </> : <p>此技能未声明可选增强能力。</p>}
              </section>
              <section className="skills-contract-boundary" aria-labelledby="skills-security-boundary">
                <h3 id="skills-security-boundary">安全边界</h3>
                <p>只读取当前技能版本已登记的文件。目录外路径和符号链接会被拒绝。</p>
                <p>技能只使用当前任务允许的工具和资料。需要确认的操作仍由你确认。</p>
                {viewed.disableModelInvocation && <p>此技能仅手动使用，可在普通对话中选择。</p>}
              </section>
              <div className="skills-contract-control">
                <span>{viewed.enabled ? '已启用' : '已停用'}</span>
                <SkillSwitch skill={viewed} blocked={blocked} onToggle={button => toggle(viewed, button)} />
              </div>
              <details className="skills-contract-reading" open={readingOpen} onToggle={event => setReadingOpen(event.currentTarget.open)}>
                <summary>技能内容</summary>
                {readingOpen && (!viewed.enabled ? <p>启用此技能后可查看文件。</p> : !viewed.available ? <p>满足使用条件后可阅读技能内容。</p> :
                  viewedPath && <>
                    {viewed.files.length > 1 && <label className="field skills-reading"><span>阅读内容</span><select aria-label="阅读内容" value={viewedPath}
                      onChange={event => setReadingPath(event.target.value)}>
                      {viewed.files.map(file => <option key={file.path} value={file.path}>{file.path === viewed.bodyFile ? '使用说明' : fileTitle(file.path)}</option>)}
                    </select></label>}
                    <ResourceFile key={viewedKey + '/' + viewedPath} identity={identity} ref={viewed.ref} path={viewedPath} enabled={ready} retryOnly />
                  </>)}
              </details>
            </> : <p className="skills-empty">此版本已从目录中移除。可以选择列表中的其他技能。</p>}
          </div>
      </section>}
    </div>
    {confirmation && <dialog className="invoice-work-dialog skills-dialog" ref={dialog} aria-labelledby="skills-confirm-title"
      onCancel={event => { event.preventDefault(); setConfirmation(null); }}>
      <h2 id="skills-confirm-title">{replacement ? '更换技能版本' : '恢复资源设置'}</h2>
      {replacement ? <p>{nextSkill ? skillName(nextSkill) : '此技能'}将从 {replacement.previous.version} 切换到 {replacement.next.version}。</p>
        : <p>将停用所有已启用的技能，并清除当前业务指令选择。</p>}
      <div className="skills-actions">
        <button type="button" className="secondary-button" autoFocus onClick={() => setConfirmation(null)}>取消</button>
        <button type="button" className="primary-button" disabled={blocked || !canConfirm}
          onClick={confirmChange}>{replacement ? '确认更换' : '确认清除选择'}</button>
      </div>
    </dialog>}
    {sidebar && createPortal(<section className="skills-usage" aria-label="技能使用">
      {viewed ? <><h2>{skillName(viewed)}</h2>
        <p>{savedStateKnown ? viewed.enabled ? '已启用' : '已停用' : '等待确认设置'} · {readiness(viewed)}</p></>
        : <h2>桌面默认技能</h2>}
      <p>用于后续符合条件的桌面请求。事项技能在对应事项中管理。</p>
    </section>, sidebar)}
  </section>;
}
