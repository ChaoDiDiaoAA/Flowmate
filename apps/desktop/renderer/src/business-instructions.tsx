import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { resourceRefKey, type ResourceCatalog, type ResourceRef, type ResourceSelectionResult } from '@flowmate/contracts';
import { useRead, type ContextIdentity } from './context-state.ts';
import { ResourceFile } from './prompt.tsx';

type Instruction = ResourceCatalog['items'][number];

function instructionName(item: Instruction) {
  if (item.name !== item.ref.id) return item.name;
  if (item.ref.id === 'invoice') return '发票整理指令';
  if (item.ref.id === 'research') return '深度研究指令';
  return item.name;
}

function instructionDescription(item: Instruction) {
  if (item.ref.id === 'invoice' && item.ref.version === 'v1') return '整理发票字段，标明缺失和冲突。';
  if (item.ref.id === 'research' && item.ref.version === 'v6') return '按已确认的范围规划研究，引用证据并说明结论。';
  return item.description;
}

export function BusinessInstructions({ active, sidebar, hostEpoch, ready, revision, onSaved }: {
  active: boolean; sidebar: HTMLDivElement | null; hostEpoch: number; ready: boolean; revision: number;
  onSaved(): Promise<void>;
}) {
  const identity: ContextIdentity = { hostEpoch, sessionId: 0, runId: null, selectionToken: 0 };
  const library = useRead<ResourceCatalog>(identity), saving = useRead<ResourceSelectionResult>(identity);
  const [search, setSearch] = useState(''), [filter, setFilter] = useState('all');
  const [viewedKey, setViewedKey] = useState<string | null>(null), [filePath, setFilePath] = useState('');
  const [feedback, setFeedback] = useState(''), [needsRefresh, setNeedsRefresh] = useState(false);
  const [replacement, setReplacement] = useState<{ from: ResourceRef; to: Instruction } | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const detailHeading = useRef<HTMLHeadingElement>(null);
  const searchBox = useRef<HTMLInputElement>(null);
  const rowOrigin = useRef<{ button: HTMLButtonElement; scroll: number } | null>(null);
  const actionOrigin = useRef<HTMLButtonElement | null>(null);
  const catalog = library.state.data;
  const instructions = catalog?.items.filter(item => item.ref.kind === 'prompt') ?? [];
  const adopted = catalog?.selection.prompt ?? null;
  const adoptedKey = adopted ? resourceRefKey(adopted) : null;
  const current = instructions.find(item => resourceRefKey(item.ref) === adoptedKey);
  const viewed = instructions.find(item => resourceRefKey(item.ref) === viewedKey);
  const missingAdopted = adopted !== null && (!current || !current.available);
  const blocked = !ready || !catalog || catalog.settingsRevision < revision || library.state.pending || Boolean(library.state.error)
    || saving.state.pending || needsRefresh;

  async function refresh(minimumRevision = revision) {
    const result = await library.read('instructions', () => window.flowmate.listResources(), value => value.settingsRevision >= minimumRevision);
    if (result) setNeedsRefresh(false);
  }
  useEffect(() => { if (active && ready && !saving.state.pending && !needsRefresh) void refresh(); }, [active, ready, hostEpoch, revision]);
  useEffect(() => {
    setViewedKey(null); setFeedback(''); setNeedsRefresh(false); setReplacement(null);
  }, [hostEpoch]);
  useLayoutEffect(() => {
    if (active && viewedKey) detailHeading.current?.focus({ preventScroll: true });
  }, [active, viewedKey]);
  useLayoutEffect(() => {
    if (!active || !replacement) return;
    const modal = dialog.current;
    modal?.showModal();
    return () => {
      modal?.close();
      if (!actionOrigin.current?.disabled) actionOrigin.current?.focus({ preventScroll: true });
    };
  }, [active, replacement]);

  const query = search.trim().toLowerCase();
  const visible = instructions.filter(item => {
    const selected = resourceRefKey(item.ref) === adoptedKey;
    const matches = filter === 'all' || filter === 'adopted' && selected || filter === 'available' && item.available && !selected
      || filter === 'unavailable' && !item.available;
    return matches && [instructionName(item), instructionDescription(item), ...item.keywords].some(value => value.toLowerCase().includes(query));
  });

  function open(item: Instruction, button: HTMLButtonElement) {
    const main = button.closest('main');
    rowOrigin.current = { button, scroll: main?.scrollTop ?? 0 };
    setViewedKey(resourceRefKey(item.ref)); setFilePath(item.bodyFile);
    if (main) main.scrollTop = 0;
  }
  function back() {
    const origin = rowOrigin.current;
    setViewedKey(null);
    requestAnimationFrame(() => {
      const button = origin?.button;
      const target = button?.isConnected && !button.closest('[hidden]') ? button : searchBox.current;
      target?.focus({ preventScroll: true });
      const main = target?.closest('main');
      if (main) main.scrollTop = origin?.scroll ?? 0;
    });
  }
  async function saveInstruction(prompt: ResourceRef | null) {
    if (!catalog || blocked) return;
    const selection = { ...catalog.selection, prompt }, expectedRevision = catalog.settingsRevision;
    setFeedback('');
    const result = await saving.read('instruction-selection', () => window.flowmate.updateResourceSelection({ expectedRevision, selection }),
      value => value.revision === expectedRevision + 1 && JSON.stringify(value.selection) === JSON.stringify(selection));
    if (!result) { setNeedsRefresh(true); return; }
    setFeedback('已保存，将用于后续请求。');
    await refresh(result.revision);
    await onSaved();
  }
  function adopt(item: Instruction, trigger: HTMLButtonElement) {
    if (blocked || !item.available) return;
    if (!adopted) { void saveInstruction(item.ref); return; }
    actionOrigin.current = trigger;
    setReplacement({ from: adopted, to: item });
  }

  const currentName = current ? instructionName(current) : '当前指令';
  const currentStatus = missingAdopted ? '当前指令不可用' : adopted ? currentName : '尚未采用业务指令';
  const viewedIsAdopted = viewedKey === adoptedKey;
  const viewedStatus = viewedIsAdopted && viewed?.available ? '当前采用' : viewed?.available ? '可采用' : '不可用';
  const confirmedPath = viewed?.files.some(file => file.path === filePath) ? filePath : viewed?.bodyFile;
  const currentKnown = ready && catalog && !needsRefresh && !library.state.error && catalog.settingsRevision >= revision;
  return <section id="prompt-view-instructions" role="tabpanel" aria-labelledby="prompt-tab-instructions" hidden={!active}>
    <section className="instruction-library" aria-label="业务指令列表" hidden={viewedKey !== null}>
      <div className="instruction-toolbar">
        <label className="field"><span>搜索指令</span><input ref={searchBox} type="search" placeholder="搜索名称或用途"
          value={search} onChange={event => setSearch(event.target.value)} /></label>
        <label className="field"><span>状态</span><select value={filter} onChange={event => setFilter(event.target.value)}>
          <option value="all">全部</option><option value="adopted">当前采用</option>
          <option value="available">可采用</option><option value="unavailable">不可用</option>
        </select></label>
        <button type="button" className="secondary-button" disabled={!ready || library.state.pending || saving.state.pending}
          onClick={() => void refresh()}>刷新指令</button>
      </div>
      {missingAdopted && <div className="instruction-recovery">
        <p>当前指令不可用。刷新后仍无法使用时，可以停用。</p>
        <button type="button" className="secondary-button" disabled={blocked} onClick={() => void saveInstruction(null)}>停用指令</button>
      </div>}
      {catalog && visible.length > 0 && <ul className="instruction-rows">
        {visible.map(item => {
          const key = resourceRefKey(item.ref), name = instructionName(item);
          const duplicates = instructions.some(other => other !== item && instructionName(other) === name);
          return <li key={key}><button type="button" className="instruction-row" aria-label={duplicates ? name + ' ' + item.ref.version : name}
            onClick={event => open(item, event.currentTarget)}>
            <span><strong>{name}{duplicates && <small> · {item.ref.version}</small>}</strong>
              {instructionDescription(item) && <small>{instructionDescription(item)}</small>}</span>
            <span className="instruction-status" data-tone={!item.available ? 'warning' : key === adoptedKey ? 'positive' : undefined}>
              {!item.available ? '不可用' : key === adoptedKey ? '当前采用' : '可采用'}</span>
          </button></li>;
        })}
      </ul>}
      {catalog && !library.state.pending && !library.state.error && !visible.length &&
        <p className="prompt-empty">{instructions.length ? '没有符合条件的指令。' : '暂无可用的业务指令。可以刷新检查。'}</p>}
    </section>
    {viewedKey && <section className="instruction-detail" aria-label="业务指令详情">
      <button type="button" className="text-button prompt-back" onClick={back}>← 返回指令列表</button>
      <div className="instruction-detail-heading">
        <div><h2 ref={detailHeading} tabIndex={-1}>{viewed ? instructionName(viewed) : '指令不可用'}</h2>
          {viewed && <p>{instructionDescription(viewed)}</p>}</div>
        {viewed && <div className="instruction-actions">
          <span className="instruction-status" data-tone={viewedIsAdopted && viewed.available ? 'positive' : viewed.available ? undefined : 'warning'}>{viewedStatus}</span>
          {viewedIsAdopted ? <button type="button" className="secondary-button" disabled={blocked}
            onClick={() => void saveInstruction(null)}>停用指令</button>
            : <button type="button" className="primary-button" disabled={blocked || !viewed.available}
              onClick={event => adopt(viewed, event.currentTarget)}>采用指令</button>}
        </div>}
      </div>
      {viewed && !viewed.available && <p className="prompt-notice" role="status">当前无法采用这条指令。请刷新并核对所需功能是否可用。</p>}
      {viewed && confirmedPath && active && <div className="instruction-reading">
        {viewed.files.length > 1 ? <label className="field"><span>阅读内容</span><select value={confirmedPath}
          onChange={event => setFilePath(event.target.value)}>
          {viewed.files.map((file, index) => <option key={file.path} value={file.path}>
            {file.path === viewed.bodyFile ? '指令正文' : '附加内容 ' + (index + 1)}</option>)}
        </select></label> : <h3>指令正文</h3>}
        <ResourceFile key={viewedKey + '/' + confirmedPath} identity={identity} ref={viewed.ref} path={confirmedPath} enabled={ready} retryOnly
          editor={confirmedPath===viewed.bodyFile?{title:instructionName(viewed),stale:blocked||!viewed.available}:undefined} />
      </div>}
    </section>}
    {!ready && <p className="prompt-notice" role="status">工作台暂不可用。</p>}
    {ready && !catalog && library.state.pending && <p className="prompt-notice" role="status">正在读取业务指令…</p>}
    {library.state.error && <p className="prompt-notice" role="alert">无法读取指令，请刷新后重试。
      {viewedKey && !needsRefresh && <button type="button" className="text-button" onClick={() => void refresh()}>刷新指令</button>}
    </p>}
    {needsRefresh && <div className="prompt-notice" role="alert">保存结果待确认，请先刷新并核对当前采用的指令。
      {viewedKey && <button type="button" className="text-button" disabled={library.state.pending} onClick={() => void refresh()}>刷新指令</button>}
    </div>}
    {saving.state.pending && <p className="prompt-notice" role="status">正在保存…</p>}
    {feedback && !needsRefresh && <p className="prompt-notice" role="status">{feedback}</p>}
    {active && replacement && <dialog className="invoice-work-dialog prompt-dialog" ref={dialog} aria-labelledby="instruction-replace-title"
      onCancel={event => { event.preventDefault(); setReplacement(null); }}>
      <h2 id="instruction-replace-title">更换业务指令</h2>
      <p>后续请求将从「{currentName}」改用「{instructionName(replacement.to)}」。</p>
      <div className="instruction-actions">
        <button type="button" autoFocus className="secondary-button" onClick={() => setReplacement(null)}>取消</button>
        <button type="button" className="primary-button" disabled={blocked || !adopted || resourceRefKey(replacement.from) !== adoptedKey
          || !instructions.some(item => resourceRefKey(item.ref) === resourceRefKey(replacement.to.ref) && item.available)}
          onClick={() => { setReplacement(null); void saveInstruction(replacement.to.ref); }}>确认采用</button>
      </div>
    </dialog>}
    {active && sidebar && createPortal(<section className="instruction-usage" aria-label="指令使用">
      <h2>当前采用</h2>
      <p className="instruction-current">{currentKnown ? currentStatus : '等待确认当前指令'}</p>
      {currentKnown && adopted && current?.available && <p>用于后续请求。已发出的请求和历史记录保留原设置。</p>}
      {viewed && <div className="instruction-viewed"><h3>正在查看</h3><p>{instructionName(viewed)} <span className="instruction-status">{viewedStatus}</span></p></div>}
    </section>, sidebar)}
  </section>;
}
