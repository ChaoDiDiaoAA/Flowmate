import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type MouseEvent } from 'react';
import { createPortal } from 'react-dom';
import type { BusinessEventSnapshot, CandidateJobDetail, CandidateSummary, DocumentSnapshot, JobSnapshot, SourceRef, StoredInvoiceField } from '@flowmate/contracts';
import { invoiceHeaderFields, invoiceLineFields } from '../../../../packages/contracts/src/invoice.ts';
import { readInvoiceEvidence } from './invoice-evidence.ts';
import { InvoiceFieldDetails, workspaceIssueLabel } from './workspace.tsx';
import { invoiceFieldLabels } from './workspace-state.ts';
import './processing-history.css';
import './invoice-ledger/invoice-review.css';

const jobStatuses = { pending: '待处理', running: '处理中', waiting: '等待处理', completed: '已完成', failed: '处理失败', cancelled: '已取消' };
const resultStatuses = { generated: '待复核', accepted: '已接受', rejected: '已拒绝' };
const businessActions = { document_imported: '导入发票', task_started: '开始处理', candidate_generated: '保存结果',
  candidate_selected: '选用结果', candidate_edited: '编辑结果', candidate_accepted: '接受结果', candidate_rejected: '拒绝结果', candidate_exported: '导出结果' };
const date = new Intl.DateTimeFormat('zh-CN', { dateStyle: 'medium', timeStyle: 'short' });
const pageSize = 30;

function sameDocument(a: DocumentSnapshot['documentRef'], b: JobSnapshot['documentRef']) {
  return a.id === b.id && a.version === b.version;
}

type HistoryActions = {
  sidebar: HTMLElement | null;
  workspaceJobId: number | null;
  busy: boolean;
  onFollowup(): void;
  onOpenInvoices(): void;
  onOpenWorkspace(job: JobSnapshot): Promise<boolean>;
  onSetResult(job: JobSnapshot, candidate: CandidateSummary): Promise<boolean>;
  onRemove(job: JobSnapshot): Promise<boolean>;
  onOpenRequest(candidate: CandidateSummary, current: () => boolean): void;
};

export function ProcessingHistory({ ready, linkedJobId, documents, ...actions }: HistoryActions & {
  ready: boolean; linkedJobId: number | null; documents: DocumentSnapshot[];
}) {
  const [jobId, setJobId] = useState(linkedJobId);
  const [invoiceId, setInvoiceId] = useState<number | null>(null);
  const [recordTab, setRecordTab] = useState<HistoryTab>('result');
  const [jobs, setJobs] = useState<JobSnapshot[]>([]);
  const [names, setNames] = useState<Record<number, DocumentSnapshot>>({});
  const [cursor, setCursor] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<{ before?: number } | null>(null);
  const listRead = useRef(0);
  const listTitle = useRef<HTMLHeadingElement>(null);
  const returnLocation = useRef<{ button: HTMLButtonElement; scrollTop: number } | null>(null);

  async function loadJobs(documentId: number | null, before?: number) {
    const request = ++listRead.current;
    const current = () => listRead.current === request;
    setError(null);
    setLoading(true);
    try {
      const result = await window.flowmate.listJobs({ limit: pageSize, ...(documentId ? { documentId } : {}),
        ...(before === undefined ? {} : { beforeId: before }) });
      if (!current()) return;
      if (!result.ok || documentId !== null && result.data.items.some(job => job.documentRef.id !== documentId)) throw new Error();
      const page = result.data;
      const known = [...documents, ...Object.values(names)];
      const missing = new Map(page.items.filter(job => !known.some(doc => sameDocument(doc.documentRef, job.documentRef)))
        .map(job => [job.documentRef.id, job.documentRef]));
      const fetched = await Promise.allSettled([...missing].map(async ([id, ref]) => {
        const found = await window.flowmate.queryDocument(id);
        return found.ok && sameDocument(found.data.documentRef, ref) ? found.data : null;
      }));
      if (!current()) return;
      setNames(previous => ({ ...previous, ...Object.fromEntries(fetched.flatMap(result => result.status === 'fulfilled' && result.value
        ? [[result.value.documentRef.id, result.value]] : [])) }));
      setJobs(previous => before === undefined ? page.items : [...previous, ...page.items.filter(job => !previous.some(item => item.jobId === job.jobId))]);
      setCursor(page.nextBeforeId);
    } catch {
      if (current()) setError({ before });
    } finally {
      if (current()) setLoading(false);
    }
  }

  useLayoutEffect(() => {
    if (ready) void loadJobs(invoiceId);
    return () => { listRead.current++; };
  }, [ready]);
  useLayoutEffect(() => {
    if (linkedJobId !== null) setJobId(linkedJobId);
  }, [linkedJobId]);

  function back() {
    setJobId(null);
    actions.onFollowup();
    requestAnimationFrame(() => {
      const location = returnLocation.current;
      const main = listTitle.current?.closest('main');
      if (main) main.scrollTop = location?.scrollTop ?? 0;
      if (location?.button.isConnected) location.button.focus({ preventScroll: true });
      else listTitle.current?.focus({ preventScroll: true });
    });
  }

  function open(job: JobSnapshot, event: MouseEvent<HTMLButtonElement>) {
    returnLocation.current = { button: event.currentTarget, scrollTop: event.currentTarget.closest('main')?.scrollTop ?? 0 };
    setJobId(job.jobId);
    actions.onFollowup();
  }

  const catalog = [...new Map([...Object.values(names), ...documents].map(doc => [doc.documentRef.id, doc])).values()]
    .filter(doc => !doc.isHidden || doc.documentRef.id === invoiceId || jobs.some(job => sameDocument(doc.documentRef, job.documentRef)))
    .sort((a,b) => a.displayName.localeCompare(b.displayName, 'zh-CN'));
  const visibleJob = jobs.find(job => job.jobId === jobId);
  const emptyFollowup = <section className="processing-followup"><h2>本次处理</h2><p>选择一条记录查看结果与依据。</p></section>;
  function filterByDocument(id: number | null) {
    setInvoiceId(id);
    setJobs([]);
    setCursor(null);
    void loadJobs(id);
  }
  return <section className="page-content processing-history invoice-catalog">
    <section aria-label="处理记录列表" hidden={jobId !== null}>
      <h2 className="review-caption">处理历史</h2>
      <h1 className="review-heading" ref={listTitle} tabIndex={-1}>票据处理记录</h1>
      <p className="review-caption">按发票回看每次处理的结果。历史快照只读。</p>
      <div className="review-actions" role="group" aria-label="打开记录时显示">
        <button type="button" aria-pressed={recordTab === 'result'} onClick={() => setRecordTab('result')}>结果版本 ↗</button>
        <button type="button" aria-pressed={recordTab === 'process'} onClick={() => setRecordTab('process')}>操作流水 ↗</button>
      </div>
      <header className="processing-toolbar">
        <div className="review-chips" role="radiogroup" aria-label="按票据快速筛选">
          {[null,...catalog.slice(0,2)].map(doc => {
            const id = doc?.documentRef.id ?? null;
            return <label key={id ?? 'all'}>
              <input type="radio" name="history-invoice" checked={invoiceId === id}
                disabled={!ready} onChange={() => filterByDocument(id)} />
              {doc?.displayName ?? '全部发票'}
            </label>;
          })}
        </div>
        <div className="processing-actions">
          <select aria-label="按发票筛选处理记录" value={invoiceId ?? ''} disabled={!ready}
            onChange={event => {
              const id = event.target.value ? Number(event.target.value) : null;
              filterByDocument(id);
            }}>
            <option value="">全部发票</option>
            {catalog.map(doc => <option key={doc.documentRef.id} value={doc.documentRef.id}>{doc.displayName}</option>)}
          </select>
          <button type="button" className="secondary-button" disabled={!ready || loading} onClick={() => void loadJobs(invoiceId)}>刷新</button>
        </div>
      </header>
      {!ready && <p role="status">暂时无法读取处理记录。服务恢复后将重新读取。</p>}
      {loading && <p role="status">正在读取处理记录…</p>}
      {error && <p role="alert">无法读取处理记录。 <button type="button" className="text-button" onClick={() => void loadJobs(invoiceId, error.before)}>重试</button></p>}
      {ready && !jobs.length && !loading && !error && <div className="processing-empty">
        <p>{invoiceId ? '这张发票还没有处理记录。' : '还没有处理记录。'}</p>
        {invoiceId ? <button type="button" className="secondary-button" onClick={() => { setInvoiceId(null); void loadJobs(null); }}>查看全部发票的记录</button>
          : <button type="button" className="secondary-button" onClick={actions.onOpenInvoices}>打开「发票」</button>}
      </div>}
      {!!jobs.length && <ul className="processing-rows">{jobs.map(job => {
        const doc = [...documents, names[job.documentRef.id]].find(item => item && sameDocument(item.documentRef, job.documentRef));
        return <li key={job.jobId}><button type="button" disabled={!ready} onClick={event => open(job, event)}>
          <span><strong>{doc?.displayName ?? '发票名称不可用'}</strong><time dateTime={job.createdAt}>{date.format(new Date(job.createdAt))}</time></span>
          <span className="processing-list-status"><span className="processing-status" data-status={job.status}>{jobStatuses[job.status]}</span>
            {job.acceptedCandidateId !== null ? <small>结果已接受</small> : job.currentCandidateId !== null ? <small>已有结果</small> : null}</span>
        </button></li>;
      })}</ul>}
      {cursor !== null && <button type="button" className="secondary-button" disabled={!ready || loading}
        onClick={() => void loadJobs(invoiceId, cursor)}>加载更早记录</button>}
    </section>
    {ready && jobId !== null ? <ProcessingRecord key={jobId} {...actions} jobId={jobId} initialTab={recordTab}
      listed={!!visibleJob} back={back} removed={() => {
        setJobs(previous => previous.filter(job => job.jobId !== jobId));
        back();
        void loadJobs(invoiceId);
      }} /> : actions.sidebar && createPortal(emptyFollowup, actions.sidebar)}
    {!ready && jobId !== null && <button type="button" className="secondary-button" onClick={back}>返回处理历史</button>}
  </section>;
}

type HistoryTab = 'result' | 'process';
type Evidence = { source: SourceRef; pending: boolean; text?: string; error?: string | null };

function ProcessingRecord({ jobId, listed, initialTab, back, removed, ...actions }: HistoryActions & {
  jobId: number; listed: boolean; initialTab: HistoryTab; back(): void; removed(): void;
}) {
  const [job, setJob] = useState<JobSnapshot | null>(null);
  const [document, setDocument] = useState<DocumentSnapshot | null>(null);
  const [recordRead, setRecordRead] = useState(0);
  const [recordError, setRecordError] = useState(false);
  const [linkedJobVisible, setLinkedJobVisible] = useState(false);
  const [tab, setTab] = useState<HistoryTab>(initialTab);
  const [options, setOptions] = useState<CandidateSummary[]>([]);
  const [resultCursor, setResultCursor] = useState<number | null>(null);
  const [resultsLoading, setResultsLoading] = useState(false);
  const [resultsError, setResultsError] = useState<{ before?: number } | null>(null);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [result, setResult] = useState<CandidateJobDetail | null>(null);
  const [resultError, setResultError] = useState(false);
  const [events, setEvents] = useState<BusinessEventSnapshot[]>([]);
  const [eventCursor, setEventCursor] = useState<number | null>(null);
  const [eventsLoading, setEventsLoading] = useState(false);
  const [eventsError, setEventsError] = useState<{ before?: number } | null>(null);
  const [evidence, setEvidence] = useState<Evidence | null>(null);
  const [confirmation, setConfirmation] = useState<'select' | 'remove' | null>(null);
  const [pending, setPending] = useState(false);
  const [actionFeedback, setActionFeedback] = useState('');
  const alive = useRef(false);
  const versionRead = useRef(0);
  const sourceRead = useRef(0);
  const requestNavigation = useRef(0);
  const modal = useRef<HTMLDialogElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const record = useRef<HTMLElement>(null);
  const sourceTitle = useRef<HTMLHeadingElement>(null);
  const sourceButton = useRef<HTMLButtonElement | null>(null);

  useLayoutEffect(() => {
    alive.current = true;
    const main = title.current?.closest('main');
    if (main) main.scrollTop = 0;
    title.current?.focus({ preventScroll: true });
    return () => {
      alive.current = false; versionRead.current++; sourceRead.current++; requestNavigation.current++;
    };
  }, []);

  useEffect(() => {
    let current = true;
    setRecordError(false);
    void (async () => {
      try {
        const found = await window.flowmate.queryJob(jobId);
        if (!current) return;
        if (!found.ok || found.data.jobId !== jobId) throw new Error();
        const doc = await window.flowmate.queryDocument(found.data.documentRef.id).catch(() => null);
        if (!current) return;
        setJob(found.data);
        setDocument(doc?.ok && sameDocument(doc.data.documentRef, found.data.documentRef) ? doc.data : null);
        if (!listed) {
          // The listing cursor is exclusive, so a one-row page can verify the linked record is still listed.
          const visible = await window.flowmate.listJobs({ documentId: found.data.documentRef.id, limit: 1,
            ...(jobId < Number.MAX_SAFE_INTEGER ? { beforeId: jobId + 1 } : {}) }).catch(() => null);
          if (current) setLinkedJobVisible(visible?.ok === true && visible.data.items[0]?.jobId === jobId);
        }
      } catch {
        if (current) { setRecordError(true); setJob(null); setDocument(null); }
      }
    })();
    return () => { current = false; };
  }, [jobId, recordRead]);

  async function loadOptions(before?: number) {
    setResultsLoading(true); setResultsError(null);
    try {
      const found = await window.flowmate.listJobCandidates({ jobId, limit: pageSize, ...(before === undefined ? {} : { beforeSequence: before }) });
      if (!alive.current) return;
      if (!found.ok || found.data.items.some(item => item.jobId !== jobId)) throw new Error();
      const page = found.data;
      setOptions(existing => before === undefined ? page.items : [...existing, ...page.items.filter(item => !existing.some(option => option.candidateId === item.candidateId))]);
      setResultCursor(page.nextBeforeSequence);
    } catch {
      if (alive.current) setResultsError({ before });
    } finally {
      if (alive.current) setResultsLoading(false);
    }
  }

  async function loadEvents(before?: number) {
    setEventsLoading(true); setEventsError(null);
    try {
      const found = await window.flowmate.listActivity({ jobId, limit: pageSize, ...(before === undefined ? {} : { beforeId: before }) });
      if (!alive.current) return;
      if (!found.ok || found.data.items.some(item => item.jobId !== jobId)) throw new Error();
      const page = found.data;
      setEvents(existing => before === undefined ? page.items : [...existing, ...page.items.filter(item => !existing.some(event => event.id === item.id))]);
      setEventCursor(page.nextBeforeId);
    } catch {
      if (alive.current) setEventsError({ before });
    } finally {
      if (alive.current) setEventsLoading(false);
    }
  }

  useEffect(() => { void loadOptions(); void loadEvents(); }, []);

  const knownResultId = job?.acceptedCandidateId ?? job?.currentCandidateId ?? null;
  const viewingId = selectedId ?? knownResultId ?? options[0]?.candidateId ?? null;
  const option = options.find(item => item.candidateId === viewingId);
  const documentId = job?.documentRef.id;
  const documentVersion = job?.documentRef.version;

  async function loadResult(id: number, expectedSequence?: number) {
    const request = ++versionRead.current;
    setResult(null); setResultError(false);
    try {
      const found = await window.flowmate.queryJobCandidate({ jobId, candidateId: id });
      if (request !== versionRead.current) return;
      if (!found.ok || found.data.candidate.jobId !== jobId || found.data.candidate.candidateId !== id
        || expectedSequence !== undefined && found.data.candidate.sequence !== expectedSequence
        || found.data.documentRef.id !== documentId || found.data.documentRef.version !== documentVersion) throw new Error();
      setResult(found.data);
    } catch {
      if (request === versionRead.current) setResultError(true);
    }
  }

  useEffect(() => {
    if (viewingId !== null && documentId !== undefined) void loadResult(viewingId, option?.sequence);
    return () => { versionRead.current++; sourceRead.current++; requestNavigation.current++; };
  }, [viewingId, documentId, documentVersion, option?.sequence]);

  const candidate = result?.candidate.candidateId === viewingId && result.candidate.jobId === jobId
    && result.documentRef.id === documentId && result.documentRef.version === documentVersion
    && (!option || result.candidate.sequence === option.sequence) ? result.candidate : null;
  const recordListed = listed || linkedJobVisible;
  const available = recordListed && document?.status === 'available' && !document.isHidden;
  const canSetResult = job && available && job.status !== 'completed' && job.status !== 'running'
    && candidate?.status === 'generated' && candidate.candidateId !== job.currentCandidateId;

  useLayoutEffect(() => {
    if (confirmation === null) return;
    const dialog = modal.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, [confirmation]);

  function changeResult(id: number) {
    versionRead.current++; sourceRead.current++; requestNavigation.current++;
    setEvidence(null); setSelectedId(id); setActionFeedback('');
  }

  async function viewEvidence(source: SourceRef, opener?: HTMLButtonElement) {
    if (source.documentId !== documentId || source.version !== documentVersion || !candidate) return;
    if (opener) sourceButton.current = opener;
    const request = ++sourceRead.current;
    const current = () => sourceRead.current === request;
    actions.onFollowup();
    setEvidence({ source, pending: true });
    requestAnimationFrame(() => { if (current()) sourceTitle.current?.focus(); });
    try {
      const contents = await readInvoiceEvidence(source, current);
      if (current() && contents) setEvidence({ source, pending: false, ...contents });
    } catch {
      if (current()) setEvidence({ source, pending: false, error: '暂时无法核对已保存的原文。' });
    }
  }

  function closeEvidence() {
    sourceRead.current++;
    setEvidence(null);
    requestAnimationFrame(() => { if (sourceButton.current?.isConnected) sourceButton.current.focus(); });
  }

  function focusField(path: string) {
    setTab('result');
    requestAnimationFrame(() => {
      const field = Array.from(record.current?.querySelectorAll<HTMLElement>('[data-history-field]') ?? [])
        .find(node => node.dataset.historyField === path);
      if (field) field.focus();
      else title.current?.focus();
    });
  }

  async function applyAction(action: 'open' | 'select' | 'remove') {
    if (!job || pending || actions.busy) return;
    setPending(true); setActionFeedback('');
    try {
      const success = action === 'open' ? available && await actions.onOpenWorkspace(job)
        : action === 'select' ? canSetResult && await actions.onSetResult(job, candidate)
        : recordListed && await actions.onRemove(job);
      if (!alive.current) return;
      setConfirmation(null);
      if (success && action === 'remove') { removed(); return; }
      if (action === 'select') { setRecordRead(previous => previous + 1); if (!eventsLoading) void loadEvents(); }
      if (success && action === 'select') setActionFeedback('已设为当前结果。');
      if (!success) setActionFeedback('无法确认此操作。请刷新记录后核对当前状态。');
    } catch {
      if (alive.current) { setConfirmation(null); setActionFeedback('无法确认此操作。请刷新记录后核对当前状态。'); }
    } finally {
      if (alive.current) setPending(false);
    }
  }

  function onTabKey(event: KeyboardEvent<HTMLButtonElement>, target: HistoryTab) {
    const next = event.key === 'Home' ? 'result' : event.key === 'End' ? 'process'
      : event.key === 'ArrowLeft' || event.key === 'ArrowRight' ? (target === 'result' ? 'process' : 'result') : null;
    if (!next) return;
    event.preventDefault(); setTab(next);
    record.current?.querySelector<HTMLButtonElement>(`#processing-tab-${next}`)?.focus();
  }

  function field(value: StoredInvoiceField, path: string, label: string) {
    return <div className="processing-field" key={path} data-history-field={path} tabIndex={-1}>
      <strong>{label}</strong><InvoiceFieldDetails value={value} path={path} issues={[]} showSources={false} />
      {value.sources.map((source, index) => <button key={index} type="button" className="text-button"
        aria-label={`查看${label}的依据 ${index + 1}，第 ${source.page} 页`}
        onClick={event => void viewEvidence(source, event.currentTarget)}>查看依据 · 第 {source.page} 页</button>)}
    </div>;
  }

  const issues = [...new Map(candidate?.issues.map(issue => [workspaceIssueLabel(issue), issue.fieldPaths[0]?.split('/').slice(1).join('.')]) ?? [])];
  const followup = evidence ? <section className="processing-followup" aria-label="历史依据">
    <header><h2 ref={sourceTitle} tabIndex={-1}>第 {evidence.source.page} 页依据</h2>
      <button type="button" className="text-button" onClick={closeEvidence}>返回本次处理</button></header>
    {evidence.pending && <p role="status">正在读取原文…</p>}
    {!evidence.pending && !evidence.error && evidence.source.quote && <p>引文：{evidence.source.quote}</p>}
    {evidence.error && <p role="alert">{evidence.error} <button type="button" className="text-button" onClick={() => void viewEvidence(evidence.source)}>重试</button></p>}
    {evidence.text && <blockquote>{evidence.text}</blockquote>}
  </section> : <section className="processing-followup" aria-label="本次处理详情">
    <h2>本次处理</h2>
    {job && <p>{document?.displayName ?? '发票'} · 原件 {job.documentRef.version} · {jobStatuses[job.status]}</p>}
    {!!issues.length && <><h3>待核对</h3><ul>{issues.map(([label, path]) => <li key={label}>{path
      ? <button type="button" className="text-button" onClick={() => focusField(path)}>{label}</button> : label}</li>)}</ul></>}
    {candidate && !issues.length && <p>此结果没有已记录的待核对项。</p>}
    <div className="processing-actions">
      {available && <button type="button" className="secondary-button" disabled={pending || actions.busy}
        onClick={() => void applyAction('open')}>在工作区打开</button>}
      {canSetResult && <button type="button" className="secondary-button" disabled={pending || actions.busy}
        onClick={() => setConfirmation('select')}>设为当前结果</button>}
    </div>
  </section>;

  return <section ref={record} aria-label="处理记录详情">
    <button type="button" className="text-button processing-back" disabled={pending} onClick={back}>← 返回处理历史</button>
    <header className="processing-toolbar"><div>
      <h1 ref={title} tabIndex={-1}>{document?.displayName ?? '处理记录'}</h1>
      {job && <div className="processing-meta"><time dateTime={job.createdAt}>{date.format(new Date(job.createdAt))}</time>
        <span className="processing-status" data-status={job.status}>{jobStatuses[job.status]}</span>
        {!available && <span>只读</span>}</div>}
    </div>{job && recordListed && <button type="button" className="text-button processing-remove" disabled={pending || actions.busy || job.status === 'running'}
      onClick={() => setConfirmation('remove')}>从列表移除</button>}</header>
    {actionFeedback && <p role="status">{actionFeedback} <button type="button" className="text-button" disabled={pending} onClick={() => {
      setRecordRead(previous => previous + 1); setActionFeedback('');
    }}>刷新记录</button></p>}
    {recordError && <p role="alert">无法读取此处理记录。 <button type="button" className="text-button" onClick={() => setRecordRead(previous => previous + 1)}>重试</button></p>}
    {!job && !recordError && <p role="status">正在读取处理记录…</p>}
    {job && <>
      {!available && <p className="processing-note">{!recordListed ? '这条记录可供查阅。' : document?.isHidden ? '此发票已移出发票列表，历史结果仍可查阅。' : '当前发票资料不可用，已保存结果仍可查阅。'}</p>}
      <div className="processing-tabs" role="tablist" aria-label="处理记录内容">
        {(['result', 'process'] as const).map(value => <button type="button" key={value} id={`processing-tab-${value}`} role="tab"
          aria-controls="processing-tab-panel" aria-selected={tab === value} tabIndex={tab === value ? 0 : -1}
          onClick={() => setTab(value)} onKeyDown={event => onTabKey(event, value)}>{value === 'result' ? '结果' : '处理过程'}</button>)}
      </div>
      <div id="processing-tab-panel" role="tabpanel" aria-labelledby={`processing-tab-${tab}`} tabIndex={0}>
        {tab === 'process' ? <>
          <dl className="processing-goal"><dt>处理目标</dt><dd>{job.goal}</dd></dl>
          {eventsLoading && <p role="status">正在读取处理过程…</p>}
          {eventsError && <p role="alert">无法读取处理过程。 <button type="button" className="text-button" onClick={() => void loadEvents(eventsError.before)}>重试</button></p>}
          {!events.length && !eventsLoading && !eventsError && <p>还没有已保存的处理操作。</p>}
          {!!events.length && <ol className="processing-timeline">{events.map(event => <li key={event.id}>
            <strong>{businessActions[event.type]}{event.result === 'failed' ? '失败' : ''}</strong><time dateTime={event.occurredAt}>{date.format(new Date(event.occurredAt))}</time>
          </li>)}</ol>}
          {eventCursor !== null && <button type="button" className="secondary-button" disabled={eventsLoading} onClick={() => void loadEvents(eventCursor)}>加载更早操作</button>}
        </> : <>
          <div className="processing-result-tools">
            {(options.length > 1 || options.length === 1 && !option) && <select aria-label="查看结果版本" value={viewingId ?? ''} disabled={pending}
              onChange={event => changeResult(Number(event.target.value))}>
              {!option && candidate && <option value={candidate.candidateId}>当前使用 · 结果 {candidate.sequence}</option>}
              {options.map(item => <option key={item.candidateId} value={item.candidateId}>
                {item.candidateId === knownResultId ? '当前使用 · ' : ''}结果 {item.sequence} · {resultStatuses[item.status]} · {date.format(new Date(item.createdAt))}
              </option>)}
            </select>}
            {resultCursor !== null && <button type="button" className="text-button" disabled={resultsLoading} onClick={() => void loadOptions(resultCursor)}>加载更早结果</button>}
          </div>
          {resultsError && <p role="alert">无法读取结果版本。 <button type="button" className="text-button" onClick={() => void loadOptions(resultsError.before)}>重试</button></p>}
          {!resultError && (resultsLoading || viewingId !== null && !candidate) && <p role="status">正在读取结果…</p>}
          {resultError && <p role="alert">无法核对保存的结果。 <button type="button" className="text-button" onClick={() => {
            if (viewingId !== null) void loadResult(viewingId, option?.sequence);
          }}>重试</button></p>}
          {!resultsLoading && !resultsError && viewingId === null && <p>这次处理还没有保存结果。</p>}
          {candidate && <section aria-label="已保存结果" className="processing-result">
            <div className="processing-result-tools"><h2>结果 {candidate.sequence} · {resultStatuses[candidate.status]}</h2>
              {candidate.candidateId === knownResultId && <span className="processing-status">当前使用</span>}
              {(candidate.context || candidate.basedOnCandidateId) && <button type="button" className="text-button" onClick={() => {
                const request = ++requestNavigation.current;
                actions.onOpenRequest(candidate, () => requestNavigation.current === request);
              }}>查看原请求所用资料</button>}
            </div>
            <div className="processing-fields">{invoiceHeaderFields.map(name => field(candidate.fields[name], `fields.${name}`, invoiceFieldLabels[name]))}</div>
            {!!candidate.lines.length && <><h3>发票明细</h3>{candidate.lines.map((line,index) => <section key={index} className="processing-line">
              <h4>第 {index + 1} 行</h4><div className="processing-fields">{invoiceLineFields.map(name => field(line[name], `lines.${index}.${name}`, `第 ${index + 1} 行 ${invoiceFieldLabels[name]}`))}</div>
            </section>)}</>}
            {!!candidate.sources.length && <div className="processing-result-tools">{candidate.sources.filter(source => !invoiceHeaderFields.some(name =>
              candidate.fields[name].sources.some(saved => saved.page === source.page && saved.blockId === source.blockId && saved.quote === source.quote))
              && !candidate.lines.some(line => invoiceLineFields.some(name => line[name].sources.some(saved =>
                saved.page === source.page && saved.blockId === source.blockId && saved.quote === source.quote)))).map((source,index) =>
              <button key={index} className="text-button" type="button" onClick={event => void viewEvidence(source, event.currentTarget)}>查看其他依据 · 第 {source.page} 页</button>)}</div>}
          </section>}
        </>}
      </div>
    </>}
    {confirmation && <dialog ref={modal} className="invoice-work-dialog" aria-labelledby="processing-confirm-title"
      onCancel={event => { event.preventDefault(); if (!pending) setConfirmation(null); }}>
      <header><h2 id="processing-confirm-title">{confirmation === 'remove' ? '从列表移除处理记录' : '设为当前结果'}</h2></header>
      <p>{confirmation === 'remove' ? `移除「${document?.displayName ?? '发票'}」的这次处理？已保存的结果和操作记录仍可通过原有关联入口查看。`
        : `将「${document?.displayName ?? '发票'}」的结果 ${candidate?.sequence} 设为当前结果？`}</p>
      {actions.workspaceJobId === jobId && <p>{confirmation === 'remove' ? '这也会清除工作区对此次处理的引用。' : '工作区将使用这个结果，已有选材将清除。'}</p>}
      <div className="processing-actions"><button type="button" className="secondary-button" autoFocus disabled={pending} onClick={() => setConfirmation(null)}>取消</button>
        <button type="button" className={confirmation === 'remove' ? 'secondary-button processing-remove' : 'primary-button'} disabled={pending || actions.busy}
          onClick={() => void applyAction(confirmation)}>{pending ? '正在保存…' : confirmation === 'remove' ? '确认移除' : '确认选用'}</button></div>
    </dialog>}
    {actions.sidebar && createPortal(followup, actions.sidebar)}
  </section>;
}
