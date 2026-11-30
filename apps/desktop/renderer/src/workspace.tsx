import type { ReactNode } from 'react';
import { invoiceHeaderFields, invoiceLineFields } from '../../../../packages/contracts/src/invoice.ts';
import type { CandidateJobDetail, DocumentOriginalImage, DocumentSnapshot, StoredInvoiceField, InvoiceIssue, InvoiceToolOutput,
  JobSnapshot, SourceRef, WorkspaceSelection, WorkspaceSnapshot, WorkspaceView } from '@flowmate/contracts';
import { invoiceFieldLabels as labels, selectionLabel, sameWorkspaceSelection, type WorkspaceState } from './workspace-state.ts';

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

export function WorkspacePage(props: {
  state: WorkspaceState; workspace: WorkspaceSnapshot | null; document: DocumentSnapshot | null;
  job: JobSnapshot | null; chatName: string | null; candidate: CandidateJobDetail | null;
  candidateLoading: boolean; candidateError: string | null;
  parsedPage: InvoiceToolOutput<'read_invoice_document'> | null; original: DocumentOriginalImage | null;
  pages: readonly number[];
  materialLoading: boolean; materialError: string | null; originalPageSelectable: boolean;
  view: WorkspaceView; dependentReady: boolean; formControls: ReactNode;
  onRefresh(): void; onView(view: WorkspaceView): void; onPage(page: number): void; onMoreBlocks(): void;
  onSelection(selection: WorkspaceSelection | null): void; onSource(source: SourceRef): void;
  onSelectCandidate(jobId: number, candidateId: number): void;
}) {
  const { workspace, document, job, candidate, dependentReady } = props;
  const currentDocument = !!document && document.documentRef.id === workspace?.documentRef?.id && document.documentRef.version === workspace.documentRef.version;
  const parsedPage = currentDocument && props.parsedPage?.documentRef.id === document.documentRef.id
    && props.parsedPage.documentRef.version === document.documentRef.version && props.parsedPage.parsedArtifactId === document.parsedArtifactId ? props.parsedPage : null;
  const original = currentDocument && props.original?.documentRef.id === document.documentRef.id
    && props.original.documentRef.version === document.documentRef.version ? props.original : null;
  const currentParsed = parsedPage !== null;
  const candidateMatches = !!candidate && candidate.candidate.jobId === workspace?.jobId && candidate.candidate.candidateId === workspace?.candidateRef?.id
    && candidate.candidate.sequence === workspace.candidateRef.sequence && candidate.documentRef.id === workspace.documentRef?.id
    && candidate.documentRef.version === workspace.documentRef?.version;
  const selectedCandidate = candidateMatches && !props.candidateError && !props.candidateLoading;
  const sourceSelection = (page: number, block?: string): WorkspaceSelection | null => !document || !currentDocument ? null : {
    formatVersion: 1, kind: 'source', target: 'document', targetId: document.documentRef.id,
    targetVersion: document.documentRef.version, artifactId: document.parsedArtifactId, page, ...(block ? { block } : {}),
  };
  const selected = (selection: WorkspaceSelection | null) => selection !== null && sameWorkspaceSelection(workspace?.selection ?? null, selection);
  const fieldSelection = (path: string): WorkspaceSelection | null => !candidate ? null : { formatVersion: 1, kind: 'field', target: 'candidate',
    targetId: candidate.candidate.candidateId, targetVersion: candidate.candidate.sequence, fieldPath: path };
  const fromSource = (source: SourceRef): WorkspaceSelection => ({ formatVersion: 1, kind: 'source', target: 'document',
    targetId: source.documentId, targetVersion: source.version, artifactId: source.artifactId, page: source.page,
    ...(source.blockId ? { block: source.blockId } : {}) });
  const field = (value: StoredInvoiceField, path: string, label: string) => <article className={`workspace-field ${selected(fieldSelection(path)) ? 'selected' : ''}`} key={path}>
    <div><strong>{label}</strong><InvoiceFieldDetails value={value} path={path} issues={candidate!.candidate.issues} showSources={false} /></div>
    <button className="text-button" disabled={!dependentReady || !selectedCandidate} aria-label={`选择${label}`} aria-pressed={selected(fieldSelection(path))}
      onClick={() => props.onSelection(fieldSelection(path))}>选用字段</button>
    {value.sources.length > 0 && <div className="workspace-sources">{value.sources.map((source, index) => <button key={index} className="text-button"
      disabled={!dependentReady || !selectedCandidate} aria-label={`${label}的依据 ${index + 1}，第 ${source.page} 页`}
      aria-pressed={selected(fromSource(source))}
      onClick={() => props.onSource(source)}>第 {source.page} 页{source.quote ? ` · ${source.quote}` : ''}</button>)}</div>}
  </article>;
  return <section className="page-content workspace-page" data-testid="workspace-page">
    <div className="page-heading"><div><h1>工作区</h1>{workspace?.documentRef && <p>{document?.displayName ?? '正在读取发票…'}</p>}</div>
      <button className="secondary-button" disabled={props.state.status === 'saving'} onClick={props.onRefresh}>刷新工作区</button></div>
    <section className="panel workspace-summary" data-testid="workspace-summary" aria-label="当前工作区">
      {workspace?.documentRef ? <>
        <dl>
          {job && <div><dt>处理任务</dt><dd>{job.goal}</dd></div>}
          {workspace.candidateRef && <div><dt>已选结果</dt><dd>结果 {workspace.candidateRef.sequence}</dd></div>}
          {props.chatName && <div><dt>会话</dt><dd>{props.chatName}</dd></div>}
          <div><dt>当前选材</dt><dd>{selectionLabel(workspace.selection)}</dd></div>
        </dl>
        {workspace.selection && <button className="text-button" disabled={props.state.status === 'saving' || props.state.status === 'loading'}
          onClick={() => props.onSelection(null)}>清除选择</button>}
      </> : <p>请在「发票」中选择一张发票。</p>}
    </section>
    {props.state.status !== 'ready' && <p className={`notice ${props.state.status === 'loading' || props.state.status === 'saving' ? 'info' : 'bad'}`} role="status">
      {props.state.status === 'saving' ? '正在保存选材…' : props.state.status === 'loading' ? '正在恢复工作区…' : props.state.message ?? '无法确认工作区，请刷新后重试。'}</p>}
    {workspace?.documentRef &&
      <section className="panel config-panel workspace-material" aria-label="工作区资料">
        <div className="button-row invoice-tabs" role="tablist" aria-label="工作区视图">{(['original', 'parsed', 'candidate'] as const).map(view =>
          <button key={view} role="tab" aria-selected={props.view === view} className={props.view === view ? 'secondary-button' : 'text-button'}
            disabled={!dependentReady} onClick={() => props.onView(view)}>{view === 'candidate' ? '结果' : view === 'original' ? '原件' : '解析内容'}</button>)}</div>
        {props.materialLoading && <p role="status">正在读取发票资料…</p>}
        {props.materialError && <p role="alert">{props.materialError}<button className="text-button" onClick={props.onRefresh}>重新读取资料</button></p>}
        {props.view === 'original' && <>{original ? <figure className="workspace-original"><img src={`data:${original.mimeType};base64,${original.base64}`} alt="发票原件第 1 页" />
          <figcaption>原件第 1 页</figcaption></figure> : !props.materialLoading && <p>无法读取第 1 页原件。</p>}
          <button className="secondary-button" disabled={!dependentReady || !currentDocument || !!props.materialError || props.materialLoading || !props.originalPageSelectable} aria-pressed={selected(sourceSelection(1))} onClick={() => { const selection = sourceSelection(1); if (selection) props.onSelection(selection); }}>选用第 1 页</button>
          {!props.materialLoading && !props.originalPageSelectable && <p className="config-note">当前无法选用这一页，缺少对应的解析内容。</p>}</>}
        {props.view === 'parsed' && <><div className="button-row"><label className="field"><span>解析页码</span><select aria-label="解析页码" value={parsedPage?.page ?? 1}
          disabled={!dependentReady || props.materialLoading || !document} onChange={event => props.onPage(Number(event.target.value))}>
          {props.pages.map(page => <option key={page} value={page}>第 {page} 页</option>)}</select></label>
          <button className="secondary-button" disabled={!dependentReady || !currentParsed || !!props.materialError || props.materialLoading} aria-pressed={!!parsedPage && selected(sourceSelection(parsedPage.page))} onClick={() => { if (currentParsed && parsedPage) { const selection = sourceSelection(parsedPage.page); if (selection) props.onSelection(selection); } }}>选用当前解析页</button></div>
          {parsedPage ? <div className="workspace-blocks">{parsedPage.blocks.map((block, index) => <article key={block.id} className={`workspace-block ${selected(sourceSelection(parsedPage.page, block.id)) ? 'selected' : ''}`}>
            <div><strong>{block.kind === 'table' ? '表格' : block.kind === 'image' ? '图片说明' : '文本'} · 第 {index + 1} 段</strong><p>{block.text || '未提取到文字'}</p></div>
            <button className="text-button" disabled={!dependentReady || !currentParsed || !!props.materialError || props.materialLoading} aria-label={`选用第 ${index + 1} 段`} data-testid={`workspace-block-${block.id}`} aria-pressed={selected(sourceSelection(parsedPage.page, block.id))} onClick={() => { if (currentParsed) { const selection = sourceSelection(parsedPage.page, block.id); if (selection) props.onSelection(selection); } }}>选用此段</button>
          </article>)}</div> : !props.materialLoading && <p>尚未读取此页的解析内容。</p>}
          {parsedPage?.nextAfterBlockId && <button className="secondary-button" disabled={props.materialLoading} onClick={props.onMoreBlocks}>加载更多内容</button>}</>}
        {props.view === 'candidate' && <>{props.candidateLoading && <p role="status">正在读取已保存的结果…</p>}
          {props.candidateError && <p role="alert">{props.candidateError}<button className="text-button" onClick={props.onRefresh}>重新读取结果</button></p>}
          {!candidate && !props.candidateLoading && <p>请在「发票」或「处理历史」中选择一个结果。</p>}
          {candidate && <div className="workspace-candidate"><h2>结果 {candidate.candidate.sequence}</h2>
            {!candidateMatches && <div className="notice info">当前为预览。使用其中的字段、明细或来源前，请先选用此结果。
              {workspace?.jobId && <button className="secondary-button" disabled={!dependentReady} onClick={() => props.onSelectCandidate(workspace.jobId!, candidate.candidate.candidateId)}>选用此结果</button>}</div>}
            <div className="workspace-fields">{invoiceHeaderFields.map(name => field(candidate.candidate.fields[name], `fields.${name}`, labels[name]))}</div>
            <h3>发票明细</h3>{candidate.candidate.lines.length ? candidate.candidate.lines.map((line, index) => <section className="workspace-line" key={index}>
              <div className="panel-head"><h4>第 {index + 1} 行</h4><button className="secondary-button" disabled={!dependentReady || !selectedCandidate}
                aria-pressed={selected({ formatVersion: 1, kind: 'line', target: 'candidate', targetId: candidate.candidate.candidateId, targetVersion: candidate.candidate.sequence, lineIndex: index })}
                onClick={() => props.onSelection({ formatVersion: 1, kind: 'line', target: 'candidate', targetId: candidate.candidate.candidateId,
                  targetVersion: candidate.candidate.sequence, lineIndex: index })}>选用第 {index + 1} 行</button></div>
              <div className="workspace-fields">{invoiceLineFields.map(name => field(line[name], `lines.${index}.${name}`, `第 ${index + 1} 行 ${labels[name]}`))}</div>
            </section>) : <p>暂无发票明细。</p>}
            <h3>需要核对</h3>{candidate.candidate.issues.length ? <ul>{candidate.candidate.issues.map((issue, index) => <li key={index}>{issue.message}</li>)}</ul> : <p>未发现需要核对的问题。</p>}
            <h3>来源</h3>{candidate.candidate.sources.length ? <div className="workspace-sources">{candidate.candidate.sources.map((source, index) => <button className="text-button" key={index}
              disabled={!dependentReady || !selectedCandidate} aria-label={`结果依据 ${index + 1}，第 ${source.page} 页`} aria-pressed={selected(fromSource(source))} onClick={() => props.onSource(source)}>第 {source.page} 页{source.quote ? ` · ${source.quote}` : ''}</button>)}</div> : <p>没有已保存的来源。</p>}
          </div>}{props.formControls}</>}
      </section>}
  </section>;
}
