import { useEffect, useRef, useState, type ReactNode } from 'react';
import { invoiceHeaderFields, invoiceLineFields } from '../../../../packages/contracts/src/invoice.ts';
import type { CandidateJobDetail, CandidateSummary, DocumentOriginalImage, DocumentSnapshot, StoredInvoiceField, InvoiceIssue, InvoiceToolOutput,
  JobSnapshot, SourceRef, WorkspaceSelection, WorkspaceSnapshot, WorkspaceView } from '@flowmate/contracts';
import { invoiceFieldLabels as labels, sameWorkspaceSelection, type WorkspaceState } from './workspace-state.ts';

import './workspace-page.css';
import './invoice-ledger/invoice-review.css';
import { PrivateFolders, type DesktopFolders } from './folders/private-folders.tsx';

const fieldStates = { present: '已识别', missing: '缺失', ambiguous: '需要核对', unreadable: '无法识别', not_applicable: '不适用' } as const;

export function InvoiceFieldDetails({ value, path, issues, showSources = true }: {
  value: StoredInvoiceField; path: string; issues: readonly InvoiceIssue[]; showSources?: boolean;
}) {
  const fieldIssues = issues.filter(issue => issue.fieldPaths.includes(`/${path.replaceAll('.', '/')}`));
  return <div className="invoice-field-details" data-field-path={path}>
    <p>{value.normalized ?? value.raw ?? fieldStates[value.state]}</p>
    {value.raw && value.normalized && value.raw !== value.normalized && <p>原文：{value.raw}</p>}
    {value.state !== 'present' && (value.raw || value.normalized) && <p>{fieldStates[value.state]}</p>}
    {value.alternatives.length > 0 && <p>其他可能值：{value.alternatives.join(' · ')}</p>}
    {value.valueOrigin === 'user-provided' && <p>由用户填写</p>}
    {showSources && value.sources.map((source, index) => <p key={index}>第 {source.page} 页{source.quote && ` · ${source.quote}`}</p>)}
    {fieldIssues.map((issue, index) => <p key={index}>{issue.severity === 'error' ? '错误' : '提醒'} · {issue.message}</p>)}
  </div>;
}

type Evidence = { source: SourceRef; text: string | null; loading: boolean; error: string | null };
type DocumentRef = DocumentSnapshot['documentRef'];

function WorkspaceInvoicePicker({ document, onChoose, onClose, onOpenInvoices, inline = false }: {
  inline?: boolean;
  document: DocumentSnapshot | null;
  onChoose(reference: DocumentRef): Promise<boolean>;
  onClose(): void; onOpenInvoices(): void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const live = useRef(false);
  const reading = useRef(false);
  const choosing = useRef(false);
  const [documents, setDocuments] = useState<readonly DocumentSnapshot[]>([]);
  const [cursor, setCursor] = useState<number | null>(null);
  const [filter, setFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [choosingError, setChoosingError] = useState<string | null>(null);
  const [readErrorCursor, setReadErrorCursor] = useState<number | undefined>();

  async function load(beforeId?: number) {
    if (reading.current) return;
    reading.current = true;
    setLoading(true);
    setError(null);
    try {
      const result = await window.flowmate.listDocuments({ limit: 30, ...(beforeId === undefined ? {} : { beforeId }) });
      if (!live.current) return;
      if (!result.ok) throw Error('无法读取发票列表。');
      const page = result.data;
      setDocuments(previous => beforeId === undefined ? page.items : [...previous,
        ...page.items.filter(item => !previous.some(saved => saved.documentRef.id === item.documentRef.id))]);
      setCursor(page.nextBeforeId);
    } catch {
      if (live.current) {
        setReadErrorCursor(beforeId);
        setError('发票列表暂不可用，请重试。');
      }
    } finally {
      reading.current = false;
      if (live.current) setLoading(false);
    }
  }

  useEffect(() => {
    live.current = true;
    const modal = dialog.current;
    modal?.showModal();
    void load();
    return () => { live.current = false; modal?.close(); };
  }, []);

  const matching = documents.filter(item => !item.isHidden && item.displayName.toLocaleLowerCase().includes(filter.trim().toLocaleLowerCase()));

  async function choose(item: DocumentSnapshot) {
    if (choosing.current || item.status !== 'available') return;
    if (item.documentRef.id === document?.documentRef.id && item.documentRef.version === document.documentRef.version) {
      onClose(); return;
    }
    choosing.current = true;
    setSelectedId(item.documentRef.id);
    setChoosingError(null);
    // The unsaved-form confirmation belongs to the workbench rather than this dialog.
    dialog.current?.close();
    let changed = false;
    try {
      changed = await onChoose(item.documentRef);
      if (!live.current) return;
      if (changed) onClose();
      else setChoosingError('未更换发票。请重新选择，或继续查看当前发票。');
    } catch {
      if (live.current) setChoosingError('无法更换发票，请重试。');
    } finally {
      choosing.current = false;
      if (live.current) {
        setSelectedId(null);
        if (!changed && dialog.current?.isConnected && !dialog.current.open) dialog.current.showModal();
      }
    }
  }

  const results = <>
    {loading && <p role="status">正在读取发票…</p>}
    {error && <p role="alert">{error}<button className="text-button" type="button" onClick={() => void load(readErrorCursor)}>重试</button></p>}
    {choosingError && <p role="status">{choosingError}</p>}
    {!matching.length && !loading && !error && <p>{filter ? '已加载的发票中没有匹配项。' : '还没有可选发票。'}</p>}
    {matching.length > 0 && <ul className="workspace-picker-rows">{matching.map(item =>
      <li key={item.documentRef.id}>
        <button className="text-button" type="button" disabled={selectedId !== null || item.status !== 'available'} onClick={() => void choose(item)}>
          <strong>{item.displayName}</strong>
          {inline && item.status === 'available' && <span>{item.pageCount} 页 · {item.documentRef.version}　›</span>}
          {selectedId === item.documentRef.id && <span>正在切换…</span>}
          {selectedId !== item.documentRef.id && item.documentRef.id === document?.documentRef.id && <span>当前发票</span>}
          {item.status !== 'available' && <span>资料不可用</span>}
        </button>
      </li>)}</ul>}
    <footer className="workspace-actions">
      {!documents.length && !loading && !error && <button type="button" className="primary-button" onClick={onOpenInvoices}>前往导入发票</button>}
      {cursor !== null && <button className="secondary-button" type="button" disabled={loading || selectedId !== null} onClick={() => void load(cursor)}>加载更多发票</button>}
    </footer>
  </>;
  if (inline) return <section aria-label="可选原件">{results}</section>;
  return <dialog ref={dialog} className="invoice-work-dialog workspace-invoice-picker" aria-labelledby="workspace-picker-title"
    onCancel={event => { event.preventDefault(); if (!choosing.current) onClose(); }}>
    <header><h2 id="workspace-picker-title">选择发票</h2>
      <button className="text-button" type="button" disabled={selectedId !== null} onClick={onClose}>关闭</button>
    </header>
    <label className="field"><span>查找已加载的发票</span>
      <input type="search" autoFocus value={filter} onChange={event => setFilter(event.target.value)} />
    </label>
    {results}
  </dialog>;
}

const resultStatus = { generated: '待核对', accepted: '已接受', rejected: '已拒绝' } as const;
const tabs = [
  ['original', '原件'], ['parsed', '解析依据'], ['candidate', '结果'],
] as const;

export function workspaceIssueLabel(issue: InvoiceIssue): string {
  const fields = [...new Set(issue.fieldPaths.map(path => {
    const parts = path.split('/');
    const label = labels[parts.at(-1) ?? ''];
    if (!label) return null;
    return parts[1] === 'lines' ? `第 ${Number(parts[2]) + 1} 行${label}` : label;
  }).filter((field): field is string => field !== null))];
  const names = fields.join('、');
  switch (issue.code) {
    case 'required_header_missing': return `${names || '必填字段'}缺失或无法识别，请对照原件补充。`;
    case 'required_header_ambiguous': return `${names || '必填字段'}存在多个可能值，请对照原件核对。`;
    case 'currency_precision_unsupported': return '此币种的金额精度需要手动核对。';
    case 'header_total_mismatch': return '金额与税额的合计和价税合计不一致。';
    default: return names ? `请核对${names}。` : '有一项结果需要对照原件核对。';
  }
}

export function WorkspacePage(props: {
  folders?: DesktopFolders;
  state: WorkspaceState; workspace: WorkspaceSnapshot | null; document: DocumentSnapshot | null;
  job: JobSnapshot | null; candidate: CandidateJobDetail | null;
  candidateLoading: boolean; candidateError: string | null;
  parsedPage: InvoiceToolOutput<'read_invoice_document'> | null; original: DocumentOriginalImage | null;
  pages: readonly number[];
  materialLoading: boolean; materialError: string | null; originalPageSelectable: boolean;
  view: WorkspaceView; dependentReady: boolean; formControls: ReactNode; evidence: Evidence | null;
  onRefresh(): void; onView(view: WorkspaceView): void; onPage(page: number): void; onMoreBlocks(): void;
  onSelection(selection: WorkspaceSelection | null): void; onViewSource(source: SourceRef): void;
  onCloseEvidence(): void; onChooseDocument(reference: DocumentRef): Promise<boolean>; onOpenInvoices(): void;
  onCreateWork(): void; onSettings(): void; onFollowup(): void;
  onSelectCandidate(jobId: number, candidateId: number): void;
}) {
  const { workspace, document, job, dependentReady } = props;
  const [pickerOpen, setPickerOpen] = useState(false);
  const [resultOptions, setResultOptions] = useState<readonly CandidateSummary[]>([]);
  const [resultCursor, setResultCursor] = useState<number | null>(null);
  const [resultListError, setResultListError] = useState(false);
  const [resultListLoading, setResultListLoading] = useState(false);
  const [preview, setPreview] = useState<CandidateJobDetail | null>(null);
  const [previewId, setPreviewId] = useState<number | null>(null);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const previewGeneration = useRef(0);
  const resultListGeneration = useRef(0);
  const pickerButton = useRef<HTMLButtonElement>(null);
  const evidenceTitle = useRef<HTMLHeadingElement>(null);
  const evidenceOrigin = useRef<HTMLButtonElement | null>(null);
  const evidenceScroll = useRef<number | null>(null);

  const currentDocument = !!document && document.documentRef.id === workspace?.documentRef?.id && document.documentRef.version === workspace.documentRef.version;
  const parsedPage = currentDocument && props.parsedPage?.documentRef.id === document.documentRef.id
    && props.parsedPage.documentRef.version === document.documentRef.version && props.parsedPage.parsedArtifactId === document.parsedArtifactId ? props.parsedPage : null;
  const original = currentDocument && document.status === 'available' && !props.materialError && props.original?.documentRef.id === document.documentRef.id
    && props.original.documentRef.version === document.documentRef.version ? props.original : null;
  const workspaceJobId = workspace?.jobId;
  const workspaceCandidateId = workspace?.candidateRef?.id;
  const documentId = workspace?.documentRef?.id;
  const documentVersion = workspace?.documentRef?.version;

  useEffect(() => {
    previewGeneration.current++;
    setPreview(null); setPreviewId(null); setPreviewLoading(false); setPreviewError(null);
    return () => { previewGeneration.current++; };
  }, [workspaceJobId, workspaceCandidateId, documentId, documentVersion]);

  useEffect(() => {
    setResultOptions([]);
    setResultCursor(null); setResultListLoading(false); setResultListError(false);
    if (workspaceJobId) void loadResults();
    return () => { resultListGeneration.current++; };
  }, [workspaceJobId, workspaceCandidateId, documentId, documentVersion, props.candidate?.candidate.candidateId]);

  async function loadResults(beforeSequence?: number) {
    if (!workspaceJobId) return;
    const token = ++resultListGeneration.current;
    setResultListLoading(true); setResultListError(false);
    try {
      const result = await window.flowmate.listJobCandidates({ jobId: workspaceJobId, limit: 30,
        ...(beforeSequence === undefined ? {} : { beforeSequence }) });
      if (token !== resultListGeneration.current) return;
      if (!result.ok || result.data.items.some(item => item.jobId !== workspaceJobId)) throw Error('结果列表不可用');
      const page = result.data;
      setResultOptions(previous => beforeSequence === undefined ? page.items : [...previous,
        ...page.items.filter(item => !previous.some(saved => saved.candidateId === item.candidateId))]);
      setResultCursor(page.nextBeforeSequence);
    } catch {
      if (token === resultListGeneration.current) setResultListError(true);
    } finally {
      if (token === resultListGeneration.current) setResultListLoading(false);
    }
  }

  const viewingPreview = previewId !== null && previewId !== workspaceCandidateId;
  const loaded = viewingPreview ? preview : props.candidate;
  const candidate = currentDocument && loaded && loaded.documentRef.id === documentId &&
    loaded.documentRef.version === documentVersion && loaded.candidate.jobId === workspaceJobId ? loaded : null;
  const candidateMatches = !!candidate && candidate.candidate.jobId === workspaceJobId && candidate.candidate.candidateId === workspaceCandidateId
    && candidate.candidate.sequence === workspace?.candidateRef?.sequence && candidate.documentRef.id === documentId
    && candidate.documentRef.version === documentVersion;
  const selectedCandidate = candidateMatches && !props.candidateError && !props.candidateLoading;
  const evidence = props.evidence && currentDocument && props.evidence.source.documentId === documentId
    && props.evidence.source.version === documentVersion && props.evidence.source.artifactId === document.parsedArtifactId ? props.evidence : null;

  useEffect(() => { if (evidence) evidenceTitle.current?.focus({ preventScroll: true }); }, [evidence?.source]);

  async function previewResult(id: number) {
    const token = ++previewGeneration.current;
    setPreview(null); setPreviewError(null); setPreviewLoading(false);
    if (id === workspaceCandidateId || !workspaceJobId) { setPreviewId(null); return; }
    const expected = resultOptions.find(item => item.candidateId === id);
    if (!expected) return;
    setPreviewId(id);
    setPreviewLoading(true);
    try {
      const result = await window.flowmate.queryJobCandidate({ jobId: workspaceJobId, candidateId: id });
      if (token !== previewGeneration.current) return;
      if (!result.ok || result.data.candidate.candidateId !== id || result.data.candidate.jobId !== workspaceJobId
        || result.data.candidate.sequence !== expected.sequence || result.data.documentRef.id !== documentId
        || result.data.documentRef.version !== documentVersion) {
        setPreviewError('无法验证该结果，请重新选择。'); return;
      }
      setPreview(result.data);
    } catch {
      if (token === previewGeneration.current) setPreviewError('暂时无法查看该结果，请重试。');
    } finally {
      if (token === previewGeneration.current) setPreviewLoading(false);
    }
  }

  const sourceSelection = (page: number, block?: string): WorkspaceSelection | null => !document || !currentDocument ? null : {
    formatVersion: 1, kind: 'source', target: 'document', targetId: document.documentRef.id,
    targetVersion: document.documentRef.version, artifactId: document.parsedArtifactId, page, ...(block ? { block } : {}),
  };
  const selected = (selection: WorkspaceSelection | null) => selection !== null && sameWorkspaceSelection(workspace?.selection ?? null, selection);
  const fieldSelection = (path: string): WorkspaceSelection | null => !candidate ? null : { formatVersion: 1, kind: 'field', target: 'candidate',
    targetId: candidate.candidate.candidateId, targetVersion: candidate.candidate.sequence, fieldPath: path };
  const evidenceSelection = evidence ? sourceSelection(evidence.source.page, evidence.source.blockId ?? undefined) : null;

  function useSelection(selection: WorkspaceSelection | null) {
    if (selection) props.onSelection(selection);
  }

  function openEvidence(source: SourceRef, opener: HTMLButtonElement) {
    evidenceOrigin.current = opener;
    evidenceScroll.current = opener.closest('main')?.scrollTop ?? null;
    props.onViewSource(source);
  }

  function closeEvidence() {
    props.onCloseEvidence();
    const opener = evidenceOrigin.current;
    requestAnimationFrame(() => {
      if (opener?.isConnected) opener.focus({ preventScroll: true });
      else resultTab.current?.focus({ preventScroll: true });
      const main = resultTab.current?.closest('main');
      if (main && evidenceScroll.current !== null) main.scrollTop = evidenceScroll.current;
      evidenceScroll.current = null;
    });
  }
  const resultTab = useRef<HTMLButtonElement>(null);

  function closePicker() {
    setPickerOpen(false);
    requestAnimationFrame(() => pickerButton.current?.focus({ preventScroll: true }));
  }

  const field = (value: StoredInvoiceField, path: string, label: string) => <tr className={selected(fieldSelection(path)) ? 'selected' : undefined} key={path}>
    <th scope="row">{label}</th><td><InvoiceFieldDetails value={value} path={path} issues={[]} showSources={false} /></td>
    <td><div className="workspace-sources">{value.sources.map((source, index) => <button key={index} type="button" className="text-button"
      disabled={!dependentReady || (viewingPreview ? !preview : !selectedCandidate)} aria-label={`${label}的依据 ${index + 1}，第 ${source.page} 页`}
      onClick={event => openEvidence(source, event.currentTarget)}>查看依据 · 第 {source.page} 页</button>)}
      {!value.sources.length && <span>暂无依据</span>}
      <button type="button" className="text-button" disabled={!dependentReady || !selectedCandidate} aria-label={`选择${label}`}
        aria-pressed={selected(fieldSelection(path))} onClick={() => useSelection(fieldSelection(path))}>用于提问</button>
    </div></td>
  </tr>;
  const fieldTable = (rows: ReactNode, caption: string) => <table className="workspace-result-table" aria-label={caption}>
    <thead><tr><th scope="col">字段</th><th scope="col">结果</th><th scope="col">依据与选材</th></tr></thead><tbody>{rows}</tbody>
  </table>;

  return <section className={workspace?.documentRef ? 'page-content workspace-page' : 'page-content workspace-page invoice-catalog'} data-testid="workspace-page">
    {props.folders && <PrivateFolders {...props.folders} />}
    <header className="workspace-object-header">
      <div className="workspace-heading-row">
        <div><h1 className={workspace?.documentRef ? undefined : 'review-heading'}>{workspace?.documentRef ? document?.displayName ?? '正在读取发票…' : '工作区原件'}</h1>
          <p>{workspace?.documentRef ? '本地资料' : '核对发票原件、解析依据和结果。'}</p></div>
        <div className="workspace-actions">
          <button type="button" className="text-button" disabled={props.state.status === 'saving'}
            onClick={props.onRefresh}>刷新工作区</button>
          <button type="button" className="secondary-button" data-workbench-entry="settings" disabled={!dependentReady} onClick={props.onSettings}>事项助手设置</button>
          {workspace?.documentRef && <button ref={pickerButton} type="button" className="secondary-button"
            disabled={!dependentReady} onClick={() => setPickerOpen(true)}>切换发票</button>}
          <button type="button" className="primary-button" data-workbench-entry="create" disabled={!dependentReady} onClick={props.onCreateWork}>＋ 新建事项</button>
        </div>
      </div>
    </header>
    {workspace?.documentRef ? job && <p className="workspace-task-name" data-testid="workspace-summary">当前处理 · {job.goal}</p>
      : <section data-testid="workspace-summary">
        <p className="review-caption">未选择发票 · 选择一张票据查看原件与定位信息。</p>
        <div className="review-actions"><button ref={pickerButton} type="button" disabled={!dependentReady}
          onClick={() => setPickerOpen(true)}>选择发票</button><button type="button" className="secondary-button" onClick={props.onOpenInvoices}>前往发票</button></div>
        {dependentReady && !pickerOpen && <WorkspaceInvoicePicker inline document={null} onChoose={props.onChooseDocument}
          onOpenInvoices={props.onOpenInvoices} onClose={closePicker} />}
      </section>}
    {pickerOpen && <WorkspaceInvoicePicker document={document} onChoose={props.onChooseDocument} onOpenInvoices={props.onOpenInvoices} onClose={closePicker} />}
    {props.state.status !== 'ready' && <div className={`notice ${props.state.status === 'loading' || props.state.status === 'saving' ? 'info' : 'bad'}`} role="status">
      {props.state.status === 'saving' ? '正在保存选材…' : props.state.status === 'loading' ? '正在恢复工作区…' : props.state.message ?? '无法确认工作区，请刷新后重试。'}
    </div>}
    {workspace?.documentRef && <section className="workspace-material" aria-label="工作区资料">
      <div className="workspace-view-tabs" role="tablist" aria-label="工作区视图" onKeyDown={event => {
        if (!dependentReady || !['ArrowLeft','ArrowRight','Home','End'].includes(event.key)) return;
        const index = tabs.findIndex(([view]) => props.view === view);
        const target = event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1
          : (index + tabs.length + (event.key === 'ArrowRight' ? 1 : -1)) % tabs.length;
        event.preventDefault();
        event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]')[target]?.focus();
        props.onView(tabs[target]![0]);
      }}>{tabs.map(([view,label]) =>
        <button key={view} ref={view === 'candidate' ? resultTab : undefined} type="button" role="tab" id={`workspace-tab-${view}`} aria-controls="workspace-active-pane" aria-selected={props.view === view}
          tabIndex={props.view === view ? 0 : -1} disabled={!dependentReady} onClick={() => props.onView(view)}>{label}</button>)}
      </div>
      {props.materialLoading && <p role="status">正在读取发票资料…</p>}
      {props.materialError && <p role="alert">{props.materialError}<button type="button" className="text-button" onClick={props.onRefresh}>重新读取资料</button></p>}
      <div id="workspace-active-pane" role="tabpanel" aria-labelledby={`workspace-tab-${props.view}`} className={`workspace-reading${props.view === 'parsed' && evidence && candidate ? ' with-evidence' : ''}`}>
        {props.view === 'original' && <section className="workspace-reader" aria-label="发票原件">
          <div className="workspace-view-tools"><strong>第 1 页</strong>
            <button type="button" className="secondary-button" aria-label="选用第 1 页"
              disabled={!dependentReady || !currentDocument || !!props.materialError || props.materialLoading || !props.originalPageSelectable}
              aria-pressed={selected(sourceSelection(1))} onClick={() => useSelection(sourceSelection(1))}>用于提问</button>
          </div>
          {original ? <figure className="workspace-original"><img src={`data:${original.mimeType};base64,${original.base64}`} alt="发票原件第 1 页" /></figure>
            : !props.materialLoading && <p>无法读取第 1 页原件。</p>}
          {!props.materialLoading && !props.originalPageSelectable && <p className="config-note">此页缺少可用于提问的解析内容。</p>}
        </section>}
        {props.view === 'parsed' && <section className="workspace-reader" aria-label="发票解析依据">
          {evidence && <section className="workspace-evidence" aria-label="查看依据">
            <header><h2 ref={evidenceTitle} tabIndex={-1}>第 {evidence.source.page} 页的依据</h2>
              <button type="button" className="text-button" onClick={closeEvidence}>返回结果</button>
            </header>
            {evidence.loading && <p role="status">正在读取依据…</p>}
            {evidence.error && <p role="alert">{evidence.error}
              <button type="button" className="text-button" disabled={!dependentReady} onClick={() => props.onViewSource(evidence.source)}>重新读取依据</button>
            </p>}
            {!evidence.loading && evidence.text && <blockquote>{evidence.text}</blockquote>}
            <button type="button" className="secondary-button" disabled={!dependentReady || !selectedCandidate || evidence.loading || !!evidence.error || !evidenceSelection}
              aria-label="用于提问" aria-pressed={selected(evidenceSelection)} onClick={() => useSelection(evidenceSelection)}>用此段提问</button>
          </section>}
          <div className="workspace-view-tools">
            <label className="field"><span id="workspace-page-number">解析页码</span><select aria-labelledby="workspace-page-number" value={parsedPage?.page ?? props.pages[0] ?? 1}
              disabled={!dependentReady || props.materialLoading || !document} onChange={event => props.onPage(Number(event.target.value))}>
              {props.pages.map(page => <option key={page} value={page}>第 {page} 页</option>)}
            </select></label>
            <button type="button" className="secondary-button" aria-label="选用当前解析页" disabled={!dependentReady || !parsedPage || !!props.materialError || props.materialLoading}
              aria-pressed={!!parsedPage && selected(sourceSelection(parsedPage.page))} onClick={() => { if (parsedPage) useSelection(sourceSelection(parsedPage.page)); }}>选用本页</button>
          </div>
          {parsedPage ? <div className="workspace-blocks">{parsedPage.blocks.map((block, index) => <article key={block.id}
            className={`workspace-block ${selected(sourceSelection(parsedPage.page, block.id)) ? 'selected' : ''}${evidence?.source.blockId === block.id && evidence.source.page === parsedPage.page ? ' evidence-match' : ''}`}>
            <div><strong>{block.kind === 'table' ? '表格' : block.kind === 'image' ? '图片说明' : '文本'} · 第 {index + 1} 段</strong><p>{block.text || '未提取到文字'}</p></div>
            <button type="button" className="text-button" disabled={!dependentReady || !!props.materialError || props.materialLoading}
              aria-label={`选用第 ${index + 1} 段`} data-testid={`workspace-block-${block.id}`}
              aria-pressed={selected(sourceSelection(parsedPage.page, block.id))} onClick={() => useSelection(sourceSelection(parsedPage.page, block.id))}>选用此段</button>
          </article>)}</div> : !props.materialLoading && <p>尚未读取此页的解析内容。</p>}
          {parsedPage?.nextAfterBlockId && <button type="button" className="secondary-button" disabled={props.materialLoading} onClick={props.onMoreBlocks}>加载更多内容</button>}
        </section>}
        {(props.view === 'candidate' || (props.view === 'parsed' && evidence && candidate)) && <section className="workspace-reader workspace-result-pane" aria-label="发票结果">
          {(resultOptions.length > 1 || resultOptions.length === 1 && resultOptions[0]?.candidateId !== workspaceCandidateId) && <label className="field workspace-results-select"><span id="workspace-result-choice">查看结果</span>
            <select aria-labelledby="workspace-result-choice" disabled={!dependentReady} value={previewId ?? workspaceCandidateId ?? ''} onChange={event => void previewResult(Number(event.target.value))}>
              <option value="" disabled>选择结果</option>
              {workspaceCandidateId && !resultOptions.some(item => item.candidateId === workspaceCandidateId)
                && <option value={workspaceCandidateId}>当前选用的结果</option>}
              {resultOptions.map(item => <option key={item.candidateId} value={item.candidateId}>
                {item.candidateId === workspaceCandidateId ? '当前选用 · ' : ''}{resultStatus[item.status]} · {new Date(item.createdAt).toLocaleString('zh-CN')} · 结果 {item.sequence}
              </option>)}
            </select></label>}
          {resultListError && <p role="status">结果列表暂不可用。<button type="button" className="text-button" onClick={() => void loadResults()}>重试</button></p>}
          {resultCursor !== null && <button type="button" className="text-button" disabled={resultListLoading} onClick={() => void loadResults(resultCursor)}>加载较早结果</button>}
          {(viewingPreview ? previewLoading : props.candidateLoading) && <p role="status">正在读取已保存的结果…</p>}
          {props.candidateError && !viewingPreview && <p role="alert">{props.candidateError}<button type="button" className="text-button" onClick={props.onRefresh}>重新读取结果</button></p>}
          {previewError && viewingPreview && <p role="alert">{previewError}<button type="button" className="text-button" onClick={() => { if (previewId) void previewResult(previewId); }}>重试</button></p>}
          {!candidate && !props.candidateLoading && !viewingPreview && <p>还没有选用结果。可从「发票」或「处理历史」打开结果。</p>}
          {candidate && <div className="workspace-candidate">
            <div className="workspace-view-tools"><h2>结果</h2><span className="invoice-work-badge">{resultStatus[candidate.candidate.status]}</span></div>
            {!candidateMatches && <div className="workspace-view-tools">
              <span>预览结果</span>{workspaceJobId === candidate.candidate.jobId && candidate.documentRef.id === documentId && candidate.documentRef.version === documentVersion
                && <button type="button" className="secondary-button" disabled={!dependentReady} onClick={() => props.onSelectCandidate(workspaceJobId, candidate.candidate.candidateId)}>选用此结果</button>}
            </div>}
            {candidate.candidate.issues.length > 0 && <section className="workspace-issues" aria-label="待核对项"><h3>待核对</h3>
              <ul>{[...new Set(candidate.candidate.issues.map(workspaceIssueLabel))].map(issue => <li key={issue}>{issue}</li>)}</ul>
              <button className="text-button" type="button" onClick={props.onFollowup}>查看事项跟进</button>
            </section>}
            {fieldTable(invoiceHeaderFields.map(name => field(candidate.candidate.fields[name], `fields.${name}`, labels[name])), '发票字段')}
            <h3>发票明细</h3>{candidate.candidate.lines.length ? candidate.candidate.lines.map((line,index) => <section className="workspace-line" key={index}>
              <div className="workspace-view-tools"><h4>第 {index + 1} 行</h4>
                <button type="button" className="secondary-button" aria-label={`选用第 ${index + 1} 行`} disabled={!dependentReady || !selectedCandidate}
                  aria-pressed={selected({ formatVersion: 1, kind: 'line', target: 'candidate', targetId: candidate.candidate.candidateId, targetVersion: candidate.candidate.sequence, lineIndex: index })}
                  onClick={() => useSelection({ formatVersion: 1, kind: 'line', target: 'candidate', targetId: candidate.candidate.candidateId, targetVersion: candidate.candidate.sequence, lineIndex: index })}>
                  用于提问
                </button>
              </div>
              {fieldTable(invoiceLineFields.map(name => field(line[name], `lines.${index}.${name}`, `第 ${index + 1} 行 ${labels[name]}`)), `第 ${index + 1} 行明细`)}
            </section>) : <p>暂无发票明细。</p>}
            {candidate.candidate.sources.length > 0 && <details className="workspace-all-sources"><summary>查看其他来源</summary>
              <ul>{candidate.candidate.sources.map((source,index) => <li key={index}><button type="button" className="text-button"
                disabled={!dependentReady || (viewingPreview ? !preview : !selectedCandidate)}
                aria-label={`结果依据 ${index + 1}，第 ${source.page} 页`} onClick={event => openEvidence(source,event.currentTarget)}>查看依据 · 第 {source.page} 页</button></li>)}</ul>
            </details>}
          </div>}
          {props.view === 'candidate' && !viewingPreview && props.formControls}
        </section>}
      </div>
    </section>}
  </section>;
}
