import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { CandidateJobDetail, CandidateSummary, DocumentOriginalImage, DocumentSnapshot, JobSnapshot, SourceRef, WorkspaceSnapshot } from '@flowmate/contracts';
import { invoiceFieldLabels } from './workspace-state.ts';
import './invoice-page.css';
import { InvoiceSummary } from './invoice-ledger/invoice-summary';

const pageSize = 20;
const statusLabels = { new: '待处理', pending: '待处理', running: '处理中', waiting: '待核对', completed: '已处理',
  failed: '处理失败', cancelled: '已停止', unavailable: '资料不可用' } as const;
const dateLabel = (value: string) => new Date(value).toLocaleDateString('zh-CN');
type InvoiceStatus = keyof typeof statusLabels;
type Catalog = { documents: readonly DocumentSnapshot[]; jobs: readonly JobSnapshot[] };
type Props = {
  documents: readonly DocumentSnapshot[];
  jobs: readonly JobSnapshot[];
  document: DocumentSnapshot | null;
  historical: boolean;
  historicalView: 'original' | 'candidate';
  currentJob: JobSnapshot | null;
  workspace: WorkspaceSnapshot | null;
  candidates: readonly CandidateSummary[];
  candidate: CandidateJobDetail | null;
  original: DocumentOriginalImage | null;
  materialLoading: boolean;
  materialError: string | null;
  notice: { tone: string; message: string } | null;
  processing: boolean;
  stopping: boolean;
  dependentReady: boolean;
  exportDisabled: boolean;
  importing: boolean;
  importSummary: { successCount: number; issues: readonly { folderName: string; message: string }[] } | null;
  removing: boolean;
  revoking: boolean;
  formControls: ReactNode;
  requestedField: { name: string } | null;
  taskGoal: string;
  onTaskGoalChange(value: string): void;
  onImport(): void;
  onOpen(id: number): void;
  onBack(): void;
  onRefresh(): void;
  onPrepare(): void;
  onStop(): void;
  onRemove(id: number): void;
  onRevoke(): void;
  onExport(format: 'json' | 'csv' | 'markdown'): void;
  onOpenCandidate(jobId: number, candidateId: number): void;
  onSelectCandidate(jobId: number, candidateId: number): void;
  onSource(source: SourceRef): void;
  onView(value: 'original' | 'candidate'): void;
};

function invoiceStatus(document: DocumentSnapshot, job?: JobSnapshot): InvoiceStatus {
  return document.status === 'unavailable' ? 'unavailable' : job?.status ?? 'new';
}

async function readCatalog(): Promise<Catalog> {
  const documents: DocumentSnapshot[] = [], jobs: JobSnapshot[] = [];
  let nextDocument: number | null | undefined, nextJob: number | null | undefined;
  do {
    const [documentPage, jobPage] = await Promise.all([
      nextDocument === null ? null : window.flowmate.listDocuments({ limit: 50, ...(nextDocument === undefined ? {} : { beforeId: nextDocument }) }),
      nextJob === null ? null : window.flowmate.listJobs({ limit: 50, ...(nextJob === undefined ? {} : { beforeId: nextJob }) }),
    ]);
    if (documentPage) {
      if (!documentPage.ok) throw Error('无法读取完整发票列表。');
      documents.push(...documentPage.data.items);
      nextDocument = documentPage.data.nextBeforeId;
    }
    if (jobPage) {
      if (!jobPage.ok) throw Error('无法读取发票处理状态。');
      jobs.push(...jobPage.data.items);
      nextJob = jobPage.data.nextBeforeId;
    }
  } while (nextDocument !== null || nextJob !== null);
  return { documents, jobs };
}

const resultStatus = { generated: '待核对', accepted: '已接受', rejected: '已拒绝' } as const;

function InvoiceEvidenceControl({ sources, label, onSource }: {
  sources: readonly SourceRef[]; label: string; onSource(source: SourceRef): void;
}) {
  const first = sources[0];
  if (!first) return null;
  if (sources.length === 1) return <button type="button" className="text-button" aria-label={`查看${label}的依据`}
    onClick={() => onSource(first)}>查看依据</button>;
  return <select aria-label={`选择${label}的依据`} value="" onChange={event => {
    const source = sources[Number(event.target.value)];
    if (source) onSource(source);
  }}>
    <option value="" disabled>查看依据</option>
    {sources.map((source, index) => <option key={index} value={index}>第 {source.page} 页 · 依据 {index + 1}</option>)}
  </select>;
}

export function InvoicesPage(props: Props) {
  const { document, workspace, candidate, candidates, historical } = props;
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [catalogError, setCatalogError] = useState(false);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [metadataLoading, setMetadataLoading] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const [metadata, setMetadata] = useState<ReadonlyMap<number, CandidateJobDetail>>(new Map());
  const [view, setView] = useState<'original' | 'result'>('original');
  const [intent, setIntent] = useState<{action:'remove'|'revoke'; ref:DocumentSnapshot['documentRef']} | null>(null);
  const confirmDialog = useRef<HTMLDialogElement>(null);
  const listPosition = useRef<{ id: number; top: number } | null>(null);
  const section = useRef<HTMLElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const detailDocumentId = document?.documentRef.id;
  const detailDocumentVersion = document?.documentRef.version;
  const confirmation = intent && intent.ref.id === detailDocumentId && intent.ref.version === detailDocumentVersion
    ? intent.action : null;
  const inDetail = document !== null;
  useEffect(() => {
    if (!props.importSummary?.successCount) return;
    setQuery('');
    setFilter('all');
    setPage(1);
  }, [props.importSummary]);
  useEffect(() => {
    if (inDetail) return;
    let live = true;
    setCatalogLoading(true);
    setCatalogError(false);
    void readCatalog().then(value => { if (live) setCatalog(value); })
      .catch(() => { if (live) setCatalogError(true); })
      .finally(() => { if (live) setCatalogLoading(false); });
    return () => { live = false; };
  }, [inDetail, props.documents, props.jobs, refresh]);

  const allDocuments = catalog?.documents ?? props.documents;
  const allJobs = catalog?.jobs ?? props.jobs;
  const latestJobs = new Map<number, JobSnapshot>();
  const versions = new Map(allDocuments.map(item => [item.documentRef.id, item.documentRef.version]));
  for (const job of allJobs) if (!latestJobs.has(job.documentRef.id) && versions.get(job.documentRef.id) === job.documentRef.version) {
    latestJobs.set(job.documentRef.id, job);
  }
  function invoiceMetadata(document: DocumentSnapshot, job?: JobSnapshot) {
    const record = metadata.get(document.documentRef.id);
    return document.status === 'available' && record && record.documentRef.version === document.documentRef.version && record.candidate.jobId === job?.jobId
      && record.candidate.candidateId === (job?.acceptedCandidateId ?? job?.currentCandidateId) ? record.candidate : null;
  }
  const queryText = query.trim().toLocaleLowerCase();
  const matches = allDocuments.filter(document => {
    const job = latestJobs.get(document.documentRef.id);
    const fields = invoiceMetadata(document, job)?.fields;
    const status = invoiceStatus(document, job);
    const statusMatches = filter === 'all' || filter === status && status !== 'new' || filter === 'pending' && status === 'new'
      || filter === 'review' && (status === 'waiting' || !!job?.acceptedCandidateId || !!job?.currentCandidateId);
    return statusMatches && (!queryText || [document.displayName, fields?.invoiceNumber?.normalized ?? fields?.invoiceNumber?.raw ?? '',
      fields?.sellerName?.normalized ?? fields?.sellerName?.raw ?? '']
      .some(value => value.toLocaleLowerCase().includes(queryText)));
  });
  const pageCount = Math.max(1, Math.ceil(matches.length / pageSize));
  const currentPage = Math.min(page, pageCount);
  const visible = matches.slice((currentPage - 1) * pageSize, currentPage * pageSize);
  // When searching, enrich loaded matching candidates as well as the current page.
  const metadataDocuments = queryText ? allDocuments : visible;
  const metadataKey = metadataDocuments.map(document => {
    const job = latestJobs.get(document.documentRef.id);
    return JSON.stringify([document.documentRef.id, document.documentRef.version, job?.jobId, job?.acceptedCandidateId ?? job?.currentCandidateId]);
  }).join('\n');
  useEffect(() => {
    if (inDetail) return;
    let live = true;
    const pending = metadataDocuments.flatMap(document => {
      const job = latestJobs.get(document.documentRef.id);
      const id = job?.acceptedCandidateId ?? job?.currentCandidateId;
      return document.status !== 'available' || !job || !id || invoiceMetadata(document, job) ? [] : [{ jobId: job.jobId, id }];
    });
    setMetadataLoading(pending.length > 0);
    void (async () => {
      for (let offset = 0; live && offset < pending.length; offset += pageSize) {
        const batch = await Promise.allSettled(pending.slice(offset, offset + pageSize).map(item => window.flowmate.queryJobCandidate({ jobId: item.jobId, candidateId: item.id })));
        if (!live) return;
        setMetadata(previous => {
          const next = new Map(previous);
          for (const item of batch) if (item.status === 'fulfilled' && item.value.ok) next.set(item.value.data.documentRef.id, item.value.data);
          return next;
        });
      }
      if (live) setMetadataLoading(false);
    })();
    return () => { live = false; };
  }, [inDetail, metadataKey]);

  useEffect(() => {
    setIntent(null);
    const savedView = historical ? props.historicalView : workspace?.activeView;
    setView(savedView === 'candidate' ? 'result' : 'original');
    const scroller = section.current?.closest('main');
    if (inDetail) {
      if (scroller) scroller.scrollTop = 0;
      heading.current?.focus({ preventScroll: true });
      return;
    }
    const position = listPosition.current;
    if (position && scroller) {
      scroller.scrollTop = position.top;
      section.current?.querySelector<HTMLButtonElement>(`[data-invoice-document="${position.id}"]`)?.focus({ preventScroll: true });
    }
  }, [detailDocumentId, detailDocumentVersion]);

  useEffect(() => {
    if (inDetail && !historical && workspace?.activeView === 'candidate') setView('result');
  }, [inDetail, historical, workspace?.activeView]);

  useEffect(() => {
    if (!props.requestedField) return;
    setView('result');
    const frame = window.requestAnimationFrame(() => {
      const fieldName = props.requestedField?.name;
      const target = fieldName && documentField(fieldName);
      if (target) {
        target.focus({ preventScroll: true });
        const scroller = section.current?.closest('main');
        if (scroller) scroller.scrollTop += target.getBoundingClientRect().top - scroller.getBoundingClientRect().top - 16;
      }
    });
    return () => window.cancelAnimationFrame(frame);
  }, [props.requestedField]);

  function documentField(fieldName: string) {
    return section.current?.querySelector<HTMLElement>(`[id="invoice-field-${CSS.escape(fieldName)}"]`);
  }

  useEffect(() => {
    if (!confirmation) return;
    const dialog = confirmDialog.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, [confirmation]);

  const result = candidate?.documentRef.id === detailDocumentId && candidate?.documentRef.version === detailDocumentVersion
    ? candidate?.candidate : null;
  const activeCandidate = !!result && result.candidateId === workspace?.candidateRef?.id
    && result.sequence === workspace.candidateRef.sequence && result.jobId === workspace.jobId;
  const status = document ? invoiceStatus(document, props.currentJob ?? undefined) : null;
  const filtering = catalogLoading || (!!queryText && metadataLoading);
  const image = document?.status === 'available' && !props.materialError &&
    props.original?.documentRef.id === detailDocumentId && props.original?.documentRef.version === detailDocumentVersion
    ? props.original : null;
  const viewNotice = props.notice && <p className={`notice ${props.notice.tone}`} role="status">{props.notice.message}</p>;

  return <section ref={section} className={document ? 'page-content invoice-product' : 'page-content invoice-product invoice-catalog'}>
    {document ? <header className="invoice-product-header">
      <button type="button" className="text-button" onClick={props.onBack}>‹ 返回发票列表</button>
      <div className="invoice-product-title"><div><h1 ref={heading} tabIndex={-1}>{document.displayName}</h1>
        <p>{document.pageCount} 页 · 导入于 {dateLabel(document.createdAt)}{status && ` · ${statusLabels[status]}`}</p></div>
        <div className="invoice-product-actions">
          {props.processing ? <button type="button" className="secondary-button" disabled={props.stopping} onClick={props.onStop}>停止本次处理</button>
            : !historical && !result && <button type="button" className="primary-button" disabled={!props.dependentReady} onClick={props.onPrepare}>处理发票</button>}
          {!historical && <details className="invoice-product-menu"><summary>更多</summary>
            <div>
              {result?.status === 'accepted' && activeCandidate && <label className="field"><span>导出结果</span>
                <select aria-label="导出格式" value="" disabled={props.exportDisabled} onChange={event => {
                  const format = event.target.value;
                  if (format === 'json' || format === 'csv' || format === 'markdown') props.onExport(format);
                }}><option value="" disabled>选择格式</option><option value="csv">CSV</option><option value="markdown">Markdown</option><option value="json">JSON</option></select>
              </label>}
              {result && <button type="button" className="text-button" disabled={!props.dependentReady || props.processing} onClick={props.onPrepare}>重新处理</button>}
              <button type="button" className="text-button" disabled={props.revoking} onClick={() => setIntent({action:'revoke',ref:document.documentRef})}>撤销模型访问权限</button>
              <button type="button" className="text-button danger-text" disabled={props.removing} onClick={() => setIntent({action:'remove',ref:document.documentRef})}>从列表移除</button>
            </div>
          </details>}
        </div>
      </div>
    </header> : <header>
      <h2 className="review-caption">发票</h2>
      <h1 ref={heading} tabIndex={-1} className="review-heading">我的发票</h1>
      <div className="review-actions">
        <button type="button" onClick={() => { setFilter('review'); setPage(1); }}>复核与导出 ↗</button>
        <button type="button" onClick={() => {
          setQuery(''); setFilter('all'); setPage(1);
          section.current?.querySelector<HTMLInputElement>('input[type=search]')?.focus();
        }}>发票管理 ↗</button>
      </div>
      <div className="review-import">
        <div className="invoice-product-title">
          <div><strong>发票复核</strong><p>本地资料 · {allDocuments.length} 张</p></div>
          <button type="button" className="primary-button" title="可一次选择多个发票材料文件夹"
            disabled={props.importing} onClick={props.onImport}>{props.importing ? '正在导入…' : '导入发票'}</button>
        </div>
        <p>选择发票材料文件夹，导入后核对原件与候选结果。</p>
        <p>金额按本页票据和币种分别汇总。已接受金额不代表可交付金额。</p>
      </div>
    </header>}
    {viewNotice}
    {!document && !props.importing && props.importSummary && <section aria-label="发票导入结果" className="invoice-product-import-result">
      <p role="status">{props.importSummary.issues.length
        ? `导入成功 ${props.importSummary.successCount} 份，${props.importSummary.issues.length} 份需检查。`
        : `导入成功 ${props.importSummary.successCount} 份。`}</p>
      {props.importSummary.issues.length > 0 && <details>
        <summary>查看未成功的材料</summary>
        <ul>{props.importSummary.issues.map(({ folderName, message }, index) => <li key={index}>
          <strong>{folderName}</strong> · {message}
        </li>)}</ul>
      </details>}
    </section>}
    {!document && <section aria-label="发票列表" className="invoice-product-list">
      {!!visible.length && <InvoiceSummary loading={catalogLoading || metadataLoading}
        rows={visible.map(item => invoiceMetadata(item,latestJobs.get(item.documentRef.id)))} />}
      <div className="review-chips" role="group" aria-label="快速筛选">
        {(['all','pending','waiting','completed'] as const).map(value => (
          <button key={value} type="button" aria-pressed={filter === value} onClick={() => { setFilter(value); setPage(1); }}>
            {value === 'all' ? '全部票据' : statusLabels[value]}<span>{value === 'all' ? allDocuments.length :
              allDocuments.filter(item => {
                const status = invoiceStatus(item, latestJobs.get(item.documentRef.id));
                return status === value || value === 'pending' && status === 'new';
              }).length}</span>
          </button>
        ))}
      </div>
      <div className="invoice-product-filters">
        <strong>筛选结果 · {matches.length}</strong>
        <input type="search" aria-label="查找发票" placeholder="票号、名称或销售方" value={query} onChange={event => { setQuery(event.target.value); setPage(1); }} />
        <select aria-label="发票状态" value={filter} onChange={event => { setFilter(event.target.value); setPage(1); }}>
          <option value="all">全部状态</option>
          <option value="review">复核与导出</option>
          {Object.entries(statusLabels).filter(([value]) => value !== 'new').map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </div>
      {catalogError && <p className="notice bad" role="alert">部分发票或状态未能读取。 <button type="button" className="text-button"
        onClick={() => { setRefresh(value => value + 1); props.onRefresh(); }}>重试</button></p>}
      {filtering && <p role="status" className="invoice-product-hint">正在读取发票…</p>}
      {!matches.length && !filtering && (catalog || catalogError) && <div className="invoice-product-empty">
        {query || filter !== 'all' ? <><h2>没有符合条件的发票</h2><button type="button" className="secondary-button" onClick={() => { setQuery(''); setFilter('all'); setPage(1); }}>清空筛选</button></>
          : catalog && <><h2>还没有发票</h2><p>导入发票后，可查看原件并核对结果。</p></>}
      </div>}
      {visible.length > 0 && <div className="invoice-product-table-wrap"><table className="invoice-product-table">
        <thead><tr><th>销售方 / 票号</th><th>价税合计</th><th>处理状态</th></tr></thead>
        <tbody>{visible.map(item => {
          const id = item.documentRef.id;
          const job = latestJobs.get(id);
          const fields = invoiceMetadata(item, job)?.fields;
          const field = (name: 'invoiceNumber' | 'issueDate' | 'buyerName' | 'sellerName' | 'totalAmount' | 'currency') => fields?.[name]?.normalized ?? fields?.[name]?.raw;
          const status = invoiceStatus(item, job);
          return <tr key={id}>
            <td><button type="button" className="text-button invoice-product-open" data-invoice-document={id} onClick={() => {
              listPosition.current = { id, top: section.current?.closest('main')?.scrollTop ?? 0 };
              props.onOpen(id);
            }}>{item.displayName}</button><small>{[field('sellerName'), field('invoiceNumber'), field('issueDate')].filter(Boolean).join(' · ')}</small>
            {field('buyerName') && <small>购买方 · {field('buyerName')}</small>}</td>
            <td>{field('totalAmount') ? [field('currency'),field('totalAmount')].filter(Boolean).join(' ') : '—'}</td>
            <td><span className="invoice-work-badge" data-state={status === 'completed' ? 'completed' : status === 'failed' ? 'rejected' : 'open'}>{statusLabels[status]}</span></td>
          </tr>;
        })}</tbody>
      </table></div>}
      {pageCount > 1 && <nav aria-label="发票分页" className="invoice-product-actions">
        <button type="button" className="secondary-button" disabled={currentPage === 1} onClick={() => setPage(currentPage - 1)}>上一页</button>
        <span>{currentPage} / {pageCount}</span>
        <button type="button" className="secondary-button" disabled={currentPage === pageCount} onClick={() => setPage(currentPage + 1)}>下一页</button>
      </nav>}
    </section>}
    {document && <>
      {!historical && !result && !props.processing && <details className="invoice-product-goal"><summary>处理要求</summary>
        <label className="field"><span>补充处理要求</span><textarea value={props.taskGoal} onChange={event => props.onTaskGoalChange(event.target.value)}
          maxLength={3500} rows={3} /></label>
      </details>}
      {historical && <p className="notice info" role="status">此发票已从日常列表移除，仅供查阅。</p>}
      <div className="invoice-work-segment invoice-product-tabs" role="group" aria-label="发票视图">
        <button type="button" aria-pressed={view === 'original'} onClick={() => { setView('original'); props.onView('original'); }}>原件</button>
        <button type="button" aria-pressed={view === 'result'} onClick={() => { setView('result'); props.onView('candidate'); }}>结果</button>
      </div>
      <div className="invoice-product-detail" data-view={view}>
        <section className="invoice-product-paper" aria-label="发票原件">
          <h2>原件</h2><p>原件版本 {document.documentRef.version}</p>
          {image ? <figure><img src={`data:${image.mimeType};base64,${image.base64}`} alt="发票原件第 1 页" /></figure>
            : <p className="invoice-product-hint">{props.materialLoading ? '正在读取原件…' : '无法读取原件。'}</p>}
          {props.materialError && <button type="button" className="text-button" onClick={props.onRefresh}>重试读取原件</button>}
        </section>
        <section className="invoice-product-fields" aria-label="发票结果">
          <div className="invoice-product-title"><h2>结果</h2>{result && <span className="invoice-work-badge" data-state={result.status}>{resultStatus[result.status]}</span>}</div>
          {!historical && workspace?.jobId && candidates.length > 0 && <label className="field"><span>查看已保存结果</span>
            <select aria-label="查看已保存结果" value={result?.candidateId ?? ''} onChange={event => props.onOpenCandidate(workspace.jobId!, Number(event.target.value))}>
              <option value="" disabled>选择结果</option>
              {candidates.map(item => <option key={item.candidateId} value={item.candidateId}>{resultStatus[item.status]} · {new Date(item.createdAt).toLocaleString('zh-CN')}</option>)}
            </select>
          </label>}
          {result ? <>
            <p>候选 v{result.sequence} · 原件 {document.documentRef.version}</p>
            {result.issues.length > 0 && <aside className="invoice-product-hint">有 {result.issues.length} 项待核对，请对照原件。</aside>}
            <dl className="invoice-product-values">{Object.entries(result.fields).map(([name, field]) =>
              <div key={name} id={`invoice-field-${name}`} tabIndex={-1}><dt>{invoiceFieldLabels[name]}</dt>
                <dd>{name === 'sellerTaxId' && field.state === 'missing' ? '原件未载明' : field.normalized ?? field.raw ?? '—'} <InvoiceEvidenceControl sources={field.sources}
                  label={invoiceFieldLabels[name] ?? '字段'} onSource={props.onSource} /></dd>
              </div>)}</dl>
            {result.lines.length > 0 && <details><summary>查看发票明细</summary>{result.lines.map((line, index) =>
              <dl className="invoice-product-values" key={index}>{Object.entries(line).map(([name, field]) =>
                <div key={name}><dt>{invoiceFieldLabels[name]}</dt><dd>{field.normalized ?? field.raw ?? '—'} <InvoiceEvidenceControl sources={field.sources}
                  label={`第 ${index + 1} 行${invoiceFieldLabels[name] ?? '字段'}`} onSource={props.onSource} /></dd></div>)}</dl>)}</details>}
            {!historical && !activeCandidate && workspace?.jobId && <button type="button" className="secondary-button"
              onClick={() => props.onSelectCandidate(workspace.jobId!, result.candidateId)}>选用结果</button>}
          </> : <p className="invoice-product-hint">{historical ? '已保存的结果可在处理历史中查询。' : '尚无结果。'}</p>}
          {/* The saved candidate can advance while its original draft still needs a receipt check. */}
          {!historical && workspace?.documentRef?.id === detailDocumentId &&
            workspace?.documentRef?.version === detailDocumentVersion && props.formControls}
        </section>
      </div>
      {confirmation && <dialog ref={confirmDialog} className="invoice-work-dialog" aria-labelledby="invoice-confirm-title"
        onCancel={event => { event.preventDefault(); setIntent(null); }}>
        <header><h2 id="invoice-confirm-title">{confirmation === 'remove' ? '移除发票' : '撤销模型访问权限'}</h2></header>
        <p>{document.displayName}</p>
        <p>{confirmation === 'remove'
          ? '发票将从列表移除。将保留处理历史和已保存结果。相关会话将转为只读。'
          : '正在进行的回复将停止，曾使用此发票的会话将转为只读。已发送到远程模型的内容无法撤回。'}</p>
        <div className="button-row"><button className="secondary-button" type="button" onClick={() => setIntent(null)}>取消</button>
          <button className="secondary-button danger-text" type="button" onClick={() => {
            setIntent(null);
            if (confirmation === 'remove') props.onRemove(document.documentRef.id);
            else props.onRevoke();
          }}>{confirmation === 'remove' ? '确认移除' : '确认撤销'}</button>
        </div>
      </dialog>}
    </>}
  </section>;
}

export function InvoiceFollowup({ document, candidate, currentJob, processing, stopping, onStop, onField }: {
  document: DocumentSnapshot | null; candidate: CandidateJobDetail | null; currentJob: JobSnapshot | null;
  processing: boolean; stopping: boolean; onStop(): void; onField(name: string): void;
}) {
  const result = document && candidate?.documentRef.id === document.documentRef.id && candidate.documentRef.version === document.documentRef.version
    ? candidate.candidate : null;
  const pendingFields = [...new Set(result?.issues.flatMap(issue => issue.fieldPaths.map(path => path.split(/[./]/).at(-1) ?? '')) ?? [])]
    .filter(name => invoiceFieldLabels[name]);
  const status = document ? invoiceStatus(document, currentJob ?? undefined) : null;
  let stateLabel = status ? statusLabels[status] : '';
  if (result) stateLabel = resultStatus[result.status];
  if (processing) stateLabel = '处理中';
  return <aside className="invoice-work-followup" aria-label="发票跟进">
    {!document ? <p className="invoice-sidebar-empty">选择一张发票，查看办理进度。</p> : <>
      <div className="invoice-followup-context"><span>当前发票</span><strong>{document.displayName}</strong></div>
      <section><h3>当前状态</h3>
        <p>{stateLabel}</p>
        {processing && <button type="button" disabled={stopping} onClick={onStop}>停止本次处理</button>}
      </section>
      <section><h3>待核对</h3>
        {pendingFields.length > 0 ? pendingFields.map(name => <button key={name} type="button"
          onClick={() => onField(name)}>{invoiceFieldLabels[name]}</button>)
          : <p>{result ? '当前没有待核对字段。' : '处理后查看待核对字段。'}</p>}
      </section>
      {result?.status === 'generated' && <section><h3>下一步</h3><p>对照原件核对结果。</p></section>}
      {status === 'unavailable' && <section><h3>下一步</h3><p>请检查资料是否可读取。</p></section>}
      {result && <section><h3>已保存结果</h3><p>{resultStatus[result.status]} · {dateLabel(result.createdAt)}</p></section>}
    </>}
  </aside>;
}
