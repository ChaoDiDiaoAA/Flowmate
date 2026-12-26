import { invoiceFieldLabels } from './workspace-state.ts';
import { useEffect, useRef, useState } from 'react';
import { CloudReviewAcceptReceiptSchema, CloudReviewCandidateReceiptSchema, CloudReviewOpenReceiptSchema, CloudReviewOriginalReceiptSchema,
  CloudReviewPageReceiptSchema, CloudReviewRejectReceiptSchema, CloudReviewSaveReceiptSchema, invoiceHeaderFields, invoiceLineFields,
  type AcceptInvoiceCandidateRequest, type CloudDesktopUserCommand, type InvoiceFormDraft } from '@flowmate/contracts';
import { mapInvoiceCandidate } from './invoice-form.ts';
import { clearCloudReviewDraft, readCloudReviewDraft, saveCloudReviewDraft, type CloudReviewDraft } from './cloud-review-state.ts';
import type { PersonalReviewTarget } from './personal-state.ts';
import { InvoiceFieldDetails } from './workspace.tsx';

type Props = { workspaceId: string; target: PersonalReviewTarget; onClose(): void;
  workbench?: true;
  onConnectionLost?(): void;
  onAcceptancePrepared(target: PersonalReviewTarget, request: AcceptInvoiceCandidateRequest): boolean };
type Candidate = ReturnType<typeof CloudReviewCandidateReceiptSchema.parse>;
type Original = ReturnType<typeof CloudReviewOriginalReceiptSchema.parse>;
type Page = ReturnType<typeof CloudReviewPageReceiptSchema.parse>['page'];

function sameTarget(a: PersonalReviewTarget, b: PersonalReviewTarget): boolean {
  return a.workId === b.workId && a.itemId === b.itemId && a.documentRef.id === b.documentRef.id
    && a.documentRef.version === b.documentRef.version && a.jobId === b.jobId
    && a.candidateRef?.id === b.candidateRef?.id && a.candidateRef?.sequence === b.candidateRef?.sequence;
}
function dirty(draft: CloudReviewDraft): boolean {
  return JSON.stringify(draft.draft) !== JSON.stringify(draft.baseline)
    || JSON.stringify(draft.lineOrigins) !== JSON.stringify(draft.baselineLineOrigins);
}

export function CloudInvoiceReview(props: Props) {
  const [initial] = useState(() => readCloudReviewDraft(localStorage, props.workspaceId));
  const [draft, setDraft] = useState<CloudReviewDraft | null>(initial.ok ? initial.data : null), draftRef = useRef(draft);
  const [candidate, setCandidate] = useState<Candidate | null>(null), [original, setOriginal] = useState<Original | null>(null);
  const [page, setPage] = useState<Page | null>(null), [imageError, setImageError] = useState<string | null>(null);
  const [reviewView, setReviewView] = useState<'original' | 'fields'>(props.workbench && props.target.candidateRef ? 'fields' : 'original');
  const [error, setError] = useState<string | null>(initial.ok ? null : '无法读取已保存的复核草稿。'), [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false), [retryReady, setRetryReady] = useState(false);
  const generation = useRef(0), operation = useRef(false);
  const target = props.target, matched = draft !== null && sameTarget(draft.target, target);
  const current = matched ? draft : null;
  const base = { workId: target.workId, itemId: target.itemId, documentRef: target.documentRef };
  const previewOnly = props.workbench && current?.workspaceRevision === null && !current.pending && !dirty(current);

  function persist(value: CloudReviewDraft): boolean {
    if (!saveCloudReviewDraft(localStorage, props.workspaceId, value)) { setError('无法保存云端复核草稿，未发出新操作。'); return false; }
    draftRef.current = value; setDraft(value); return true;
  }
  async function request(command: CloudDesktopUserCommand): Promise<unknown> {
    const token = generation.current;
    const result = await window.flowmate.cloudDesktop.request({ workspaceId: props.workspaceId, command });
    if (token !== generation.current) throw Error('复核对象已切换，请核对原回执。');
    if (!result.ok) {
      if (token === generation.current && (result.error.code === 'cloud_workspace_unavailable' || result.error.code === 'cloud_transport_result_unknown'))
        props.onConnectionLost?.();
      if (result.error.code === 'state_conflict') throw Error('原发票或结果已变化，请返回事项重新打开。');
      throw Error('无法确认复核操作，请检查云端连接或查询原回执。');
    }
    return result.data;
  }
  async function loadPage(number: number, afterBlockId: string | null = null) {
    const token = generation.current;
    const receipt = CloudReviewPageReceiptSchema.parse(await request({ type: 'cloud_review_page', input: { ...base, page: number, afterBlockId, limit: 50 } }));
    if (token !== generation.current) return;
    setPage(previous => afterBlockId && previous?.page === number ? { ...receipt.page, blocks: [...previous.blocks, ...receipt.page.blocks] } : receipt.page);
  }
  async function loadOriginal() {
    const token = generation.current;
    setImageError(null);
    try {
      const receipt = CloudReviewOriginalReceiptSchema.parse(await request({ type: 'cloud_review_original', input: { ...base, page: 1 } }));
      if (token === generation.current) setOriginal(receipt);
    } catch {
      if (token === generation.current) setImageError('无法读取原件。');
    }
  }
  async function loadCandidate(candidateId: number, existing: CloudReviewDraft | null) {
    if (target.jobId === null || target.candidateRef === null) return;
    const token = generation.current;
    const receipt = CloudReviewCandidateReceiptSchema.parse(await request({ type: 'cloud_review_candidate',
      input: { ...base, jobId: target.jobId, candidateId } }));
    if (token !== generation.current) return;
    if (existing && receipt.detail.sequence !== existing.sequence) throw Error('原结果已变更。');
    setCandidate(receipt);
    if (initial.ok && !existing && !draftRef.current) {
      const mapped = mapInvoiceCandidate(receipt.detail.candidate);
      if (!mapped) throw Error('无法准备原结果供复核。');
      const origins = mapped.draft.lines.map((_, index) => index);
      persist({ version: 1, target, candidateId, sequence: receipt.detail.sequence, workspaceRevision: null,
        draft: mapped.draft, lineOrigins: origins, baseline: structuredClone(mapped.draft), baselineLineOrigins: [...origins], pending: null });
    }
  }
  useEffect(() => {
    const token = ++generation.current;
    void loadOriginal();
    void loadPage(1).catch(() => { if (token === generation.current) setError('无法读取解析内容。'); });
    const saved = draftRef.current, existing = saved && sameTarget(saved.target, target) ? saved : null;
    if (target.candidateRef) void loadCandidate(existing?.candidateId ?? target.candidateRef.id, existing)
      .catch(() => { if (token === generation.current) setError('原结果不可用。'); });
    return () => { generation.current++; };
  }, [props.workspaceId, target.workId, target.itemId, target.documentRef.id, target.documentRef.version, target.jobId, target.candidateRef?.id, target.candidateRef?.sequence]);

  async function run(action: () => Promise<void>) {
    if (operation.current) return;
    operation.current = true; setBusy(true); setError(null); setMessage(null);
    try { await action(); } catch (cause) { setError(cause instanceof Error && /^\p{Script=Han}/u.test(cause.message) ? cause.message : '无法确认云端复核，请检查原回执。'); }
    finally { operation.current = false; setBusy(false); }
  }
  async function prepare() {
    const saved = draftRef.current; if (!saved || !sameTarget(saved.target, target) || target.jobId === null || saved.pending) return;
    const opened = CloudReviewOpenReceiptSchema.parse(await request({ type: 'cloud_review_open',
      input: { ...base, jobId: target.jobId, candidateId: saved.candidateId } }));
    if (opened.sequence !== saved.sequence) throw Error('原结果已变更。');
    if (persist({ ...saved, workspaceRevision: opened.workspaceRevision })) setMessage('已准备好原结果，可开始复核。');
  }
  async function received(value: unknown, saved: CloudReviewDraft) {
    const pending = saved.pending; if (!pending) return;
    if (pending.type === 'cloud_review_save') {
      const receipt = CloudReviewSaveReceiptSchema.parse(value), origins = saved.draft.lines.map((_, index) => index);
      const next: CloudReviewDraft = { ...saved, candidateId: receipt.candidateId, sequence: receipt.sequence, workspaceRevision: null,
        baseline: structuredClone(saved.draft), baselineLineOrigins: origins, lineOrigins: origins, pending: null };
      if (!persist(next)) return;
      await loadCandidate(next.candidateId, next); setMessage(receipt.changed ? '已保存发票修改。' : '发票结果没有变更。');
    } else if (pending.type === 'cloud_review_accept') {
      const receipt = CloudReviewAcceptReceiptSchema.parse(value);
      if (receipt.workId !== target.workId || receipt.itemId !== target.itemId ||
          receipt.documentRef.id !== target.documentRef.id || receipt.documentRef.version !== target.documentRef.version ||
          receipt.jobId !== target.jobId || receipt.candidateId !== saved.candidateId || receipt.sequence !== saved.sequence)
        throw Error('回执与当前票据或候选版本不符，请核对原回执。');
      if (persist({ ...saved, workspaceRevision: null, pending: null })) props.onClose();
    } else {
      CloudReviewRejectReceiptSchema.parse(value);
      if (persist({ ...saved, workspaceRevision: null, pending: null })) props.onClose();
    }
  }
  async function send(saved: CloudReviewDraft) {
    const pending = saved.pending; if (!pending) return;
    if (pending.type === 'cloud_review_accept' && !props.onAcceptancePrepared(target, pending.input.request))
      throw Error('无法保存原复核请求，未提交通过。');
    const value = await request(pending);
    await received(value, saved);
  }
  async function start(kind: 'save' | 'accept' | 'reject', reason = '') {
    const saved = draftRef.current; if (!saved || !sameTarget(saved.target, target) || saved.pending || saved.workspaceRevision === null || target.jobId === null) return;
    const common = { operationRef: crypto.randomUUID(), jobId: target.jobId, expectedCandidateId: saved.candidateId, expectedRevision: saved.workspaceRevision };
    const pending: NonNullable<CloudReviewDraft['pending']> = kind === 'save'
      ? { type: 'cloud_review_save', input: { ...base, request: { ...common, basedOnCandidateId: saved.candidateId,
        draft: saved.draft, lineOrigins: saved.lineOrigins } } }
      : kind === 'accept' ? { type: 'cloud_review_accept', input: { ...base, request: { ...common, candidateId: saved.candidateId, dirty: false } } }
      : { type: 'cloud_review_reject', input: { ...base, request: { ...common, candidateId: saved.candidateId, reason } } };
    const next = { ...saved, pending }; if (!persist(next)) return;
    setRetryReady(false); await send(next);
  }
  async function recover(retry = false) {
    const saved = draftRef.current, pending = saved?.pending; if (!saved || !pending || !sameTarget(saved.target, target)) return;
    const command: CloudDesktopUserCommand = pending.type === 'cloud_review_save' ? { type: 'cloud_review_query_save', input: pending.input }
      : pending.type === 'cloud_review_accept' ? { type: 'cloud_review_query_accept', input: pending.input }
      : { type: 'cloud_review_query_reject', input: pending.input };
    const receipt = await request(command);
    if (receipt !== null) { await received(receipt, saved); return; }
    setRetryReady(true); setMessage('没有找到回执，原请求和草稿仍保留。');
    if (retry) await send(saved);
  }
  function change(next: InvoiceFormDraft, lineOrigins = current?.lineOrigins ?? []) {
    if (current && !current.pending) persist({ ...current, draft: next, lineOrigins });
  }

  return <section className="page-content invoice-work-review" aria-label="云端发票复核">
    <header className="invoice-work-header"><div><h1>发票复核</h1>{props.workbench && <p>当前云端事项内的发票</p>}</div>
      <button type="button" className="secondary-button" disabled={busy} onClick={props.onClose}>‹ 返回云端事项</button></header>
    <div className="invoice-work-segment invoice-review-tabs" role="group" aria-label="复核视图">
      <button type="button" aria-pressed={reviewView === 'original'} onClick={() => setReviewView('original')}>发票原件</button>
      <button type="button" aria-pressed={reviewView === 'fields'} onClick={() => setReviewView('fields')}>{props.workbench ? '结果' : '发票字段'}</button>
    </div>
    {error && <p role="alert" className="notice bad">{error}</p>}{message && <p role="status" className="notice">{message}</p>}
    {!initial.ok && <button type="button" onClick={() => { if (clearCloudReviewDraft(localStorage, props.workspaceId)) props.onClose();
      else setError('无法清除不可读取的复核草稿。'); }}>清除不可读的复核草稿</button>}
    {draft && !matched && <section className="notice bad"><p>另一张发票的复核草稿仍保留。</p>
      {!draft.pending && <button type="button" onClick={() => { if (clearCloudReviewDraft(localStorage, props.workspaceId)) { draftRef.current = null; setDraft(null); props.onClose(); }
        else setError('无法清除已保存的复核草稿。'); }}>清除该复核草稿</button>}</section>}
    <div className="invoice-review-layout" data-review-view={reviewView}>
    <section className="panel" data-review-pane="original"><h2>发票原件</h2>
      {original ? <img alt="云端发票原件" src={`data:${original.mimeType};base64,${original.base64}`} /> : <p>{imageError ?? '正在读取原件…'}
        {imageError && <button type="button" className="text-button" onClick={() => void loadOriginal()}>重试</button>}</p>}
      <h3>解析内容</h3>{page && <><label className="field"><span>页码</span><select value={page.page} disabled={busy}
        onChange={event => void run(() => loadPage(Number(event.target.value)))}>{Array.from({ length: page.pageCount }, (_, index) =>
          <option key={index + 1} value={index + 1}>{index + 1}</option>)}</select></label>
        {page.blocks.map(block => <article key={block.id}><p>{block.text}</p></article>)}
        {page.nextAfterBlockId && <button type="button" disabled={busy} onClick={() => void run(() => loadPage(page.page, page.nextAfterBlockId))}>加载更多内容</button>}</>}
    </section>
    {target.jobId === null || target.candidateRef === null ? <section data-review-pane="fields"><p>这张发票暂时没有已保存的结果。</p></section> : candidate && current && <section className="panel" data-review-pane="fields">
      <h2>复核结果 <span className="invoice-work-badge" data-state={candidate.status}>{{ generated: '待复核', accepted: '已通过', rejected: '已拒绝' }[candidate.status]}</span></h2>
      <p>复核后仍需单独确认本票的最终处置。</p>
      {current.pending ? <div className="notice"><p>原复核操作待确认。</p>
        <button type="button" disabled={busy} onClick={() => void run(() => recover())}>检查原回执</button>
        {retryReady && <button type="button" disabled={busy} onClick={() => void run(() => recover(true))}>重试原请求</button>}</div> : <>
        <button type="button" className="secondary-button" disabled={busy} onClick={() => void run(prepare)}>{current.workspaceRevision === null ? '准备复核' : '重新读取复核内容'}</button>
      </>}
      {previewOnly ? <table className="workspace-result-table" aria-label="云端发票字段">
        <thead><tr><th scope="col">字段</th><th scope="col">结果</th><th scope="col">依据</th></tr></thead>
        <tbody>{invoiceHeaderFields.map(name => {
          const value = candidate.detail.candidate.fields[name];
          return <tr key={name}><th scope="row">{invoiceFieldLabels[name]}</th>
            <td><InvoiceFieldDetails value={value} path={`fields.${name}`} issues={[]} showSources={false} /></td>
            <td>{value.sources.length > 0 ? <details className="cloud-review-source">
              <summary>查看依据</summary>{value.sources.map((source, index) => <p key={index}>第 {source.page} 页{source.quote && ` · ${source.quote}`}</p>)}
            </details> : '暂无依据'}</td></tr>;
        })}</tbody>
      </table> : <>
      <fieldset disabled={busy || !!current.pending}><legend>发票字段</legend>{invoiceHeaderFields.map(name => <div key={name}><label className="field"><span>{invoiceFieldLabels[name]}</span>
        <input maxLength={1024} value={current.draft.fields[name]} onChange={event => change({ ...current.draft,
          fields: { ...current.draft.fields, [name]: event.target.value } })} /></label>
        <details><summary>原文依据</summary>{candidate.detail.candidate.fields[name].valueOrigin === 'user-provided' && <p>由用户填写</p>}
          {candidate.detail.candidate.fields[name].sources.map((source, index) => <p key={index}>第 {source.page} 页{source.quote && ` · ${source.quote}`}</p>)}</details></div>)}</fieldset>
      <fieldset disabled={busy || !!current.pending}><legend>发票明细</legend>{current.draft.lines.map((line, index) => <section key={index}><h3>第 {index + 1} 行</h3>
        {invoiceLineFields.map(name => <label className="field" key={name}><span>{invoiceFieldLabels[name]}</span><input maxLength={1024} value={line[name]} onChange={event => {
          const lines = current.draft.lines.map((value, row) => row === index ? { ...value, [name]: event.target.value } : value); change({ ...current.draft, lines }); }} /></label>)}
        <button type="button" onClick={() => change({ ...current.draft, lines: current.draft.lines.filter((_, row) => row !== index) },
          current.lineOrigins.filter((_, row) => row !== index))}>删除第 {index + 1} 行</button></section>)}
        <button type="button" onClick={() => { const line = Object.fromEntries(invoiceLineFields.map(name => [name, ''])) as InvoiceFormDraft['lines'][number];
          change({ ...current.draft, lines: [...current.draft.lines, line] }, [...current.lineOrigins, null]); }}>添加明细</button></fieldset>
      <fieldset disabled={busy || !!current.pending}><legend>备注</legend>{current.draft.notes.map((note, index) => <label className="field" key={index}><span>备注 {index + 1}</span>
        <input maxLength={1024} value={note} onChange={event => change({ ...current.draft, notes: current.draft.notes.map((value, row) => row === index ? event.target.value : value) })} />
        <button type="button" onClick={() => change({ ...current.draft, notes: current.draft.notes.filter((_, row) => row !== index) })}>删除备注</button></label>)}
        <button type="button" onClick={() => change({ ...current.draft, notes: [...current.draft.notes, ''] })}>添加备注</button></fieldset>
      {candidate.detail.issues.map((issue, index) => <p key={index}>{issue.severity === 'error' ? '错误' : '提醒'} · {issue.message}</p>)}
      <div className="button-row"><button type="button" disabled={busy || !!current.pending || current.workspaceRevision === null || !dirty(current)}
        onClick={() => void run(() => start('save'))}>保存修改</button>
        <button type="button" disabled={busy || !!current.pending || current.workspaceRevision === null || dirty(current)}
          onClick={() => void run(() => start('accept'))}>通过复核</button></div>
      <RejectCandidate disabled={busy || !!current.pending || current.workspaceRevision === null || dirty(current)} onReject={reason => void run(() => start('reject', reason))} />
      </>}
    </section>}
    </div>
  </section>;
}

function RejectCandidate(props: { disabled: boolean; onReject(reason: string): void }) {
  const [reason, setReason] = useState('');
  return <form onSubmit={event => { event.preventDefault(); props.onReject(reason); }}><label className="field"><span>拒绝原因</span>
    <input maxLength={256} value={reason} disabled={props.disabled} onChange={event => setReason(event.target.value)} /></label>
    <button type="submit" disabled={props.disabled || !reason.trim()}>拒绝结果</button></form>;
}
