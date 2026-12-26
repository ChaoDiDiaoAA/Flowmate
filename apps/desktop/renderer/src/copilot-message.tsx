import { Fragment, useEffect, useMemo, useState, type ReactNode } from 'react';
import { lexer, type Token, type Tokens } from 'marked';
import type { RunSnapshot, RuntimeToolView, SourceSnapshot } from '@flowmate/contracts';

function safeLink(value: string): string | undefined {
  try {
    const url = new URL(value);
    // The desktop opens HTTPS in the system browser and blocks navigation inside the app.
    return url.protocol === 'https:' && !url.username && !url.password ? url.href : undefined;
  } catch { return undefined; }
}

function markdownNodes(tokens: readonly Token[]): ReactNode[] {
  return tokens.map((token, index) => <Fragment key={index}>{markdownNode(token)}</Fragment>);
}

function markdownNode(token: Token): ReactNode {
  switch (token.type) {
    case 'space': case 'def': return null;
    case 'heading': {
      const heading = token as Tokens.Heading;
      const Tag = `h${Math.min(6, heading.depth + 1)}` as 'h2' | 'h3' | 'h4' | 'h5' | 'h6';
      return <Tag>{markdownNodes(heading.tokens)}</Tag>;
    }
    case 'paragraph': return <p>{markdownNodes((token as Tokens.Paragraph).tokens)}</p>;
    case 'blockquote': return <blockquote>{markdownNodes((token as Tokens.Blockquote).tokens)}</blockquote>;
    case 'strong': return <strong>{markdownNodes((token as Tokens.Strong).tokens)}</strong>;
    case 'em': return <em>{markdownNodes((token as Tokens.Em).tokens)}</em>;
    case 'del': return <del>{markdownNodes((token as Tokens.Del).tokens)}</del>;
    case 'br': return <br />;
    case 'hr': return <hr />;
    case 'codespan': return <code>{(token as Tokens.Codespan).text}</code>;
    case 'code': return <pre><code>{(token as Tokens.Code).text}</code></pre>;
    case 'link': {
      const link = token as Tokens.Link;
      const href = safeLink(link.href);
      return href ? <a href={href} target="_blank" rel="noopener noreferrer">{markdownNodes(link.tokens)}</a> : markdownNodes(link.tokens);
    }
    case 'image': return (token as Tokens.Image).text;
    case 'list': {
      const list = token as Tokens.List;
      const items = list.items.map((item, index) => <li key={index}>{markdownNodes(item.tokens)}</li>);
      return list.ordered ? <ol start={typeof list.start === 'number' ? list.start : undefined}>{items}</ol> : <ul>{items}</ul>;
    }
    case 'table': {
      const table = token as Tokens.Table;
      return <div className="copilot-table"><table><thead><tr>{table.header.map((cell, i) =>
        <th scope="col" key={i}>{markdownNodes(cell.tokens)}</th>)}</tr></thead>
        <tbody>{table.rows.map((row, i) => <tr key={i}>{row.map((cell, j) => <td key={j}>{markdownNodes(cell.tokens)}</td>)}</tr>)}</tbody></table></div>;
    }
    case 'text': {
      const text = token as Tokens.Text;
      return text.tokens ? markdownNodes(text.tokens) : text.text;
    }
    // Preserve unsupported constructs as text. React escapes active HTML and attributes.
    default: return token.raw;
  }
}

export function CopilotMarkdown({ text }: { text: string }) {
  const content = useMemo(() => {
    try { return markdownNodes(lexer(text, { gfm: true, breaks: true })); }
    catch { return text; }
  }, [text]);
  return <div className="copilot-markdown">{content}</div>;
}

export function copilotRunMetadata(run: Pick<RunSnapshot, 'config' | 'output' | 'tokens'> | null) {
  const resolved = run?.config.resolvedModel;
  const model = typeof run?.output?.responseModel === 'string' && run.output.responseModel ? run.output.responseModel
    : resolved && typeof resolved === 'object' && 'model' in resolved && typeof resolved.model === 'string' ? resolved.model : '模型未记录';
  const count = run?.tokens.totalTokens ?? run?.tokens.outputTokens;
  const unit = run?.tokens.totalTokens == null ? '输出 Token' : 'Token';
  const tokens = count != null ? `${count.toLocaleString('zh-CN')} ${unit} · 本轮${run?.tokens.usageComplete ? '合计' : '已记录'}` : 'Token 未记录';
  return { model, tokens };
}

const toolLabels: Readonly<Record<string, string>> = {
  read_research_local: '读取本地资料', search_research_web: '搜索公开网页', read_research_web: '读取公开网页',
  save_research_plan: '保存研究计划', save_research_claim: '保存研究结论', save_research_report: '保存研究报告',
  read_invoice_document: '读取发票正文', list_invoice_pages: '列出发票页', list_invoice_tables: '列出发票表格',
  save_invoice_candidate: '保存发票结果', fill_invoice_form: '填写发票表单', read_skill_resource: '读取技能资料',
  read: '读取文件', grep: '搜索文件正文', ls: '查看目录', find: '查找文件', Agent: '委派子助手',
};
export function copilotToolLabel(name: string): string { return Object.hasOwn(toolLabels, name) ? toolLabels[name]! : '工具调用'; }
const toolStates = { requested: '等待运行', running: '运行中', succeeded: '成功', failed: '失败', cancelled: '已取消' } as const;
const toolEffects = { PURE: '计算', READ: '只读', LOCAL_WRITE: '写入' } as const;

type SourceItem = { key: string; title: string; label: string; quote?: string; source?: SourceSnapshot; offset?: number };
const sourceType = { local: '本地文本', document: '解析文档', web: '公开网页' } as const;
const excerpt = (quote: string) => quote.length > 700 ? quote.slice(0, 700) + '…' : quote;
const sourceTime = (source: SourceSnapshot) => new Date(source.fetchedAt).toLocaleString('zh-CN');

async function savedSources(sessionId: number, run: RunSnapshot): Promise<SourceItem[]> {
  const owner = await window.flowmate.queryResearchForSession({ sessionId });
  if (!owner.ok) throw new Error('research_sources_unavailable');
  if (owner.data) {
    const { researchId } = owner.data;
    const reports = await window.flowmate.listResearchReports({ researchId, limit: 30 });
    if (!reports.ok) throw new Error('research_reports_unavailable');
    const report = reports.data.items.find(item => item.runId === run.runId && item.researchId === researchId && item.cited);
    if (report) {
      const doc = await window.flowmate.queryResearchReportDocument({ researchId, reportId: report.reportId });
      if (!doc.ok || doc.data.report.runId !== run.runId || doc.data.researchId !== researchId) throw new Error('research_references_unavailable');
      return doc.data.references.map(ref => ({ key: `reference:${ref.number}`, title: `[${ref.number}] ${ref.source.title}`, source: ref.source,
        label: `${sourceType[ref.source.kind]} · ${ref.relation === 'supports' ? '支持' : '反驳'} · ${sourceTime(ref.source)}`,
        quote: excerpt(ref.locator.quote), offset: ref.locator.start }));
    }
    const result = await window.flowmate.listResearchSources({ researchId, limit: 100 });
    if (!result.ok) throw new Error('research_sources_unavailable');
    return result.data.items.filter(s => s.researchId === researchId && s.runId === run.runId).map(s => ({ key: `research:${s.sourceSnapshotId}`,
      title: s.title, label: `${sourceType[s.kind]} · ${sourceTime(s)}`, source: s }));
  }
  if (run.currentContextSnapshotId === null) return [];
  const context = await window.flowmate.queryContextSnapshot({ sessionId, runId: run.runId, snapshotId: run.currentContextSnapshotId });
  if (!context.ok) throw new Error('run_sources_unavailable');
  return context.data.snapshot.json.modelProjection.fragments.map(piece => ({ key: `${piece.artifactId}:${piece.page}:${piece.blockId}`,
    title: `发票资料 · 第 ${piece.page} 页`, label: '本轮使用的已保存摘录',
    ...(piece.windows[0] ? { quote: excerpt(piece.windows[0].text) } : {}) }));
}

function SourceEntry({ item }: { item: SourceItem }) {
  const [original, setOriginal] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(false);
  async function read() {
    const source = item.source;
    if (!source || pending || original !== null) return;
    setPending(true); setError(false);
    try {
      const result = await window.flowmate.queryResearchEvidence({ researchId: source.researchId, sourceSnapshotId: source.sourceSnapshotId,
        offset: item.offset ?? 0 });
      if (!result.ok || result.data.source.sourceSnapshotId !== source.sourceSnapshotId) setError(true);
      else setOriginal(excerpt(result.data.excerpt.quote));
    } catch { setError(true); }
    finally { setPending(false); }
  }
  return <div className="copilot-source-row"><strong>{item.title}</strong><small>{item.label}</small>
    {original === null && item.quote && <blockquote>{item.quote}</blockquote>}
    {item.source && <button type="button" className="text-button" disabled={pending || original !== null} onClick={() => void read()}>
      {pending ? '正在读取…' : '查看保存原文'}</button>}
    {error && <small role="alert">保存原文暂不可读取。</small>}
    {original && <blockquote>{original}</blockquote>}
  </div>;
}

function ToolRow({ call, onInspect }: { call: RuntimeToolView; onInspect?(): void }) {
  const elapsed = call.startedAt && call.endedAt ? Math.max(0, Date.parse(call.endedAt) - Date.parse(call.startedAt)) : null;
  const location = call.toolName === 'search_research_web' || call.toolName === 'read_research_web' ? 'Tavily'
    : call.toolName === 'read_research_local' ? '本地资料' : call.context && '已关联的资料';
  return <div className="copilot-tool-row"><div><strong>{copilotToolLabel(call.toolName)}</strong>
      <small>{[call.toolName, call.effect && toolEffects[call.effect], location].filter(Boolean).join(' · ')}</small></div>
    <small>{elapsed === null ? '—' : elapsed < 1000 ? `${elapsed} ms` : `${(elapsed / 1000).toFixed(1)} 秒`}</small>
    <span className="copilot-tool-status" data-state={call.status}>{toolStates[call.status]}</span>
    {onInspect && call.context && <button type="button" className="text-button" onClick={onInspect}>核验资料</button>}
  </div>;
}

function CopilotVerification({ run, sessionId, onInspect }: { run: RunSnapshot | null; sessionId: number | null; onInspect?(runId: number): void }) {
  const [toolsOpen, setToolsOpen] = useState(false), [sourcesOpen, setSourcesOpen] = useState(false);
  const [tools, setTools] = useState<RuntimeToolView[] | null>(null);
  const [sources, setSources] = useState<SourceItem[] | null>(null);
  const [toolError, setToolError] = useState(false), [sourceError, setSourceError] = useState(false);
  const [loadingMore,setLoadingMore]=useState(false);
  const [moreTools, setMoreTools] = useState<number | null>(null);
  const runId = run?.runId;
  const runStatus = run?.status;
  useEffect(() => {
    if (!toolsOpen || !runId || sessionId === null) return;
    let live = true; setToolError(false);
    void window.flowmate.listRunToolCalls({ sessionId, runId, limit: 30 }).then(result => {
      if (!live) return;
      if (!result.ok) setToolError(true);
      else { setTools(result.data.items); setMoreTools(result.data.nextBeforeId); }
    }).catch(() => { if (live) setToolError(true); });
    return () => { live = false; };
  }, [runId, runStatus, sessionId, toolsOpen]);
  useEffect(() => {
    if (!sourcesOpen || !run || sessionId === null) return;
    let live = true; setSourceError(false);
    void savedSources(sessionId, run).then(items => { if (live) setSources(items); })
      .catch(() => { if (live) setSourceError(true); });
    return () => { live = false; };
  }, [run, sessionId, sourcesOpen]);
  async function loadMore() {
    if (!runId || sessionId === null || moreTools === null || loadingMore) return;
    setLoadingMore(true);
    const result = await window.flowmate.listRunToolCalls({ sessionId, runId, beforeId: moreTools, limit: 30 }).catch(() => null);
    setLoadingMore(false);
    if (result?.ok) { setToolError(false); setTools(previous => [...(previous ?? []), ...result.data.items]); setMoreTools(result.data.nextBeforeId); }
    else setToolError(true);
  }
  return <div className="copilot-verification">
    <details onToggle={event => setToolsOpen(event.currentTarget.open)}><summary>工具活动{run ? ` · ${run.toolCallCount} 次` : ''}<span>核验</span></summary>
      {!run && <p>工具记录未取得。</p>}
      {toolError && <p role="alert">无法读取原工具回执。</p>}
      {run && tools === null && !toolError && <small>正在读取已保存的回执…</small>}
      {tools?.length === 0 && <p>本轮没有工具调用。</p>}
      {tools?.map(call => <ToolRow key={call.toolCallId} call={call} onInspect={onInspect && runId ? () => onInspect(runId) : undefined} />)}
      {moreTools !== null && <button type="button" className="text-button" disabled={loadingMore} onClick={() => void loadMore()}>更多工具活动</button>}
    </details>
    <details onToggle={event => setSourcesOpen(event.currentTarget.open)}><summary>来源检查器{sources ? ` · ${sources.length} 条已载入` : ''}<span>查看</span></summary>
      {!run && <p>来源记录未取得。</p>}
      {sourceError && <p role="alert">无法核对保存的来源。</p>}
      {run && sources === null && !sourceError && <small>正在读取已保存的来源…</small>}
      {sources?.length === 0 && <p>本轮无可核验来源。</p>}
      {sources?.map(item => <SourceEntry key={item.key} item={item} />)}
    </details>
  </div>;
}

export function CopilotReply({ runId, sessionId, text, state, ended, liveModel, sharedRun = false, children, onInspect }: {
  runId: number | null; sessionId: number | null; text: string; state: string; ended: boolean;
  liveModel?: string | null; sharedRun?: boolean; children?: ReactNode; onInspect?(runId: number): void;
}) {
  const [saved, setSaved] = useState<RunSnapshot | null>(null);
  const run = saved?.runId === runId && saved.sessionId === sessionId ? saved : null;
  useEffect(() => {
    if (!runId || sessionId === null) return;
    let live = true;
    void window.flowmate.queryRun(runId).then(result => {
      if (live && result.ok && result.data.runId === runId && result.data.sessionId === sessionId) setSaved(result.data);
    }).catch(() => { /* Missing metadata is shown as unavailable. */ });
    return () => { live = false; };
  }, [runId, sessionId, ended]);
  const metadata = copilotRunMetadata(run);
  return <div className={`chat-assistant-message ${state}`} aria-label="模型回复">
    <div className="copilot-message-meta"><span>{!ended && liveModel ? liveModel : metadata.model}</span>
      {(!ended || !sharedRun) && <span>{ended ? metadata.tokens : '用量待结算'}</span>}</div>
    {text && <CopilotMarkdown text={text} />}
    {children}
    {ended && (sharedRun ? <small className="copilot-shared-run">工具活动和来源检查器见本轮最后一条回复。</small>
      : <CopilotVerification key={`${sessionId}:${runId}`} run={run} sessionId={sessionId} onInspect={onInspect} />)}
  </div>;
}
