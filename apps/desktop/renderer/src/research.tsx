import { useEffect, useRef, useState } from 'react';
import { researchCitationKey } from '@flowmate/contracts';
import type { ResearchReference, ResearchReportDocument, ResearchSentence } from '@flowmate/contracts';
import type { DocumentSnapshot, ResearchTask, ResearchPlan, ResearchReport, ResearchMaterial, SourceSnapshot,
  Claim, ResearchIntent, ResearchPlanBody, Result } from '@flowmate/contracts';

type Props = { ready: boolean; canRun: boolean; selectedId: number | null; refreshToken: string; restoreError: string | null;
  documents: DocumentSnapshot[]; onSelect(task: ResearchTask, draft?: string): void; onUpdated(task: ResearchTask): void;
  onFocusAssistant(): void; running: boolean; stopping: boolean; onStop(): void;
  onRun(text: string, intent: ResearchIntent, execution?: ResearchPlanBody['execution']): void };
function need<T>(result: Result<T>): T { if (!result.ok) throw new Error(result.error.message); return result.data; }

export function ResearchPage(props: Props) {
  const [tasks, setTasks] = useState<ResearchTask[]>([]), [taskCursor, setTaskCursor] = useState<number | null>(null);
  const [task, setTask] = useState<ResearchTask | null>(null), [plan, setPlan] = useState<ResearchPlan | null>(null);
  const [currentRunStopped, setCurrentRunStopped] = useState(false);
  const [report, setReport] = useState<ResearchReport | null>(null), [reports, setReports] = useState<ResearchReport[]>([]), [reportCursor, setReportCursor] = useState<number | null>(null);
  const [planChanges, setPlanChanges] = useState('');
  const [format, setFormat] = useState<'markdown' | 'pdf'>('markdown');
  const [document, setDocument] = useState<ResearchReportDocument | null>(null);
  const [referenceNumber, setReferenceNumber] = useState<number | null>(null);
  const referencePanel = useRef<HTMLElement>(null);
  const [documentError, setDocumentError] = useState<string | null>(null);
  const [sources, setSources] = useState<SourceSnapshot[]>([]), [sourceCursor, setSourceCursor] = useState<number | null>(null);
  const [claims, setClaims] = useState<Claim[]>([]), [claimCursor, setClaimCursor] = useState<number | null>(null);
  const [materials, setMaterials] = useState<ResearchMaterial[]>([]), [materialCursor, setMaterialCursor] = useState<number | null>(null);
  const [view, setView] = useState<'Plan' | 'Evidence' | 'Report'>('Plan'), [creating, setCreating] = useState(false);
  const [question, setQuestion] = useState(''), [scope, setScope] = useState('');
  const [webEnabled, setWebEnabled] = useState(false), [webConfigured, setWebConfigured] = useState<boolean | null>(null);
  const [artifactIds, setArtifactIds] = useState<number[]>([]), [documentIds, setDocumentIds] = useState<number[]>([]);
  const [loading, setLoading] = useState(false), [saving, setSaving] = useState(false), [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [evidence, setEvidence] = useState<{ source: SourceSnapshot; excerpt: { start: number; end: number; quote: string }; nextOffset: number | null } | null>(null);
  const generation = useRef(0), evidenceGeneration = useRef(0);
  const initializedTask = useRef<number | null>(null), operation = useRef(false);
  const questionInput = useRef<HTMLTextAreaElement>(null), newResearchButton = useRef<HTMLButtonElement>(null);
  async function refresh() {
    const token = ++generation.current; setLoading(true); setError(null);
    try {
      const [listed, local] = await Promise.all([window.flowmate.listResearchTasks({ limit: 30 }), window.flowmate.listResearchMaterials({ limit: 30 })]);
      const next = need(listed), imported = need(local);
      if (token !== generation.current) return;
      setTasks(next.items); setTaskCursor(next.nextBeforeId); setMaterials(imported.items); setMaterialCursor(imported.nextBeforeId);
      if (props.selectedId === null) { setTask(null); setPlan(null); setReport(null); return; }
      const selected = need(await window.flowmate.queryResearchTask(props.selectedId));
      const [savedPlan, savedSources, savedReports, savedRun] = await Promise.all([
        selected.currentPlanId ? window.flowmate.queryResearchPlan({ researchId: selected.researchId, planId: selected.currentPlanId }) : null,
        window.flowmate.listResearchSources({ researchId: selected.researchId, limit: 30 }),
        window.flowmate.listResearchReports({ researchId: selected.researchId, limit: 100 }),
        selected.currentRunId === null ? null : window.flowmate.queryRun(selected.currentRunId).catch(() => null)]);
      const currentPlan = savedPlan ? need(savedPlan) : null, sourcePage = need(savedSources), reportPage = need(savedReports);
      const currentReport = reportPage.items.find(item => item.reportId === selected.currentReportId) ?? null;
      const claimPage = currentPlan ? need(await window.flowmate.listResearchClaims({ researchId: selected.researchId, planId: currentPlan.planId, limit: 30 })) : null;
      if (token !== generation.current) return;
      const run = savedRun?.ok ? savedRun.data : null;
      setCurrentRunStopped(run !== null && run.runId === selected.currentRunId && run.sessionId === selected.sessionId
        && ['completed', 'failed', 'cancelled'].includes(run.status)
        && run.stoppedAt !== null && run.cleanup.stopped !== false && run.cleanup.lateObservationRequired !== true);
      setTask(selected); props.onUpdated(selected); setPlan(currentPlan); setSources(sourcePage.items); setSourceCursor(sourcePage.nextBeforeId);
      setReports(previous => [...reportPage.items, ...previous.filter(item => item.researchId === selected.researchId && !reportPage.items.some(next => next.reportId === item.reportId))]);
      setReportCursor(reportPage.nextBeforeId);
      setReport(previous => previous?.researchId === selected.researchId ? previous : currentReport ?? reportPage.items[0] ?? null);
      setClaims(claimPage?.items ?? []); setClaimCursor(claimPage?.nextBeforeId ?? null);
      if (initializedTask.current !== selected.researchId) {
        initializedTask.current = selected.researchId;
        setView(reportPage.items.length ? 'Report' : 'Plan');
      }
    } catch (cause) { if (token === generation.current) setError(cause instanceof Error ? cause.message : '无法读取研究任务。'); }
    finally { if (token === generation.current) setLoading(false); }
  }
  useEffect(() => { if (props.ready) void refresh(); return () => { generation.current++; evidenceGeneration.current++; }; }, [props.ready, props.selectedId, props.refreshToken]);
  useEffect(() => { setEvidence(null); setView('Plan'); setCreating(false); setPlanChanges(''); setMessage(null); }, [props.selectedId]);
  useEffect(() => { if (creating) questionInput.current?.focus(); }, [creating]);
  useEffect(() => {
    if ((!creating && props.selectedId === null) || !props.ready) return;
    let current = true;
    void window.flowmate.queryResearchWebStatus().then(result => {
      if (current) setWebConfigured(result.ok && result.data.configured);
    }).catch(() => { if (current) setWebConfigured(false); });
    return () => { current = false; };
  }, [creating, props.ready, props.selectedId]);

  async function operate(action: () => Promise<void>) {
    if (operation.current) return; operation.current = true; setSaving(true); setError(null); setMessage(null);
    try { await action(); } catch (cause) { setError(cause instanceof Error ? cause.message : '操作未成功，请刷新后重试。'); }
    finally { operation.current = false; setSaving(false); }
  }
  async function create() {
    if (!props.ready || webEnabled && webConfigured !== true) return;
    await operate(async () => {
      const session = need(await window.flowmate.createSession({ title: [...question.trim()].slice(0, 80).join('') }));
      const created = need(await window.flowmate.createResearchTask({ sessionId: session.sessionId, title: [...question.trim()].slice(0, 120).join(''),
        sourcePolicy: { web: webEnabled, domains: [], artifactIds, documentIds } }));
      setCreating(false); props.onSelect(created, `${question.trim()}${scope.trim() ? `\n\n研究范围： ${scope.trim()}` : ''}`);
      setMessage('已创建研究。请在助手中发送问题以生成计划，确认计划后开始研究。');
    });
  }
  const webRunBusy = props.running || props.stopping || (task !== null && task.currentRunId !== null && !currentRunStopped);
  const webChangeBlocked = !props.ready || loading || saving || webRunBusy;
  const regeneratePlan = props.canRun ? '请在助手中生成并确认新计划后继续。'
    : '助手就绪后，请生成并确认新计划。';
  let webStatus = '';
  if (webRunBusy) webStatus = '请等当前研究停止后再更改联网设置。';
  else if (webConfigured === null) webStatus = '正在检查网页搜索设置…';
  else if (!webConfigured) webStatus = '网页搜索尚未配置。配置 Tavily 连接后即可使用。';
  async function updateWebAccess(web: boolean) {
    if (!task || task.researchId !== props.selectedId || webChangeBlocked || web && webConfigured !== true) return;
    await operate(async () => {
      const updated = need(await window.flowmate.updateResearchWebAccess({ researchId: task.researchId, web, expectedWeb: task.sourcePolicy.web }));
      setTask(updated); props.onUpdated(updated);
      setPlan(current => current?.planId === updated.currentPlanId ? current : null);
      await refresh();
      setMessage('已更新联网设置。' + regeneratePlan);
    });
  }
  const citedReportId = report?.cited ? report.reportId : undefined;
  const citedResearchId = report?.cited ? report.researchId : undefined;
  useEffect(() => {
    setDocument(null); setReferenceNumber(null); setDocumentError(null); setFormat('markdown');
    if (view !== 'Report' || !props.ready || citedReportId === undefined || citedResearchId === undefined) return;
    let current = true;
    void window.flowmate.queryResearchReportDocument({ researchId: citedResearchId, reportId: citedReportId })
      .then(result => {
        if (!current) return;
        if (result.ok) setDocument(result.data);
        else setDocumentError(result.error.message);
      }).catch(() => { if (current) setDocumentError('无法读取报告中的引用。'); });
    return () => { current = false; };
  }, [view, props.ready, props.refreshToken, citedReportId, citedResearchId]);

  const activeDocument = document?.reportId === citedReportId && document?.researchId === citedResearchId ? document : null;
  const reference = activeDocument?.references.find(item => item.number === referenceNumber);
  useEffect(() => { if (reference) referencePanel.current?.focus(); }, [reference]);
  const referenceByCitation = new Map(activeDocument?.references.map(item => [researchCitationKey(item), item]));
  function renderCitation(citation: ResearchSentence['citations'][number]) {
    const key = researchCitationKey(citation);
    const item = referenceByCitation.get(key);
    if (!item) return null;
    return <button key={key} type="button" className="text-button"
      aria-label={`引用 ${item.number}`} aria-expanded={referenceNumber === item.number}
      onClick={() => setReferenceNumber(item.number)}>[{item.number}]</button>;
  }
  function renderSentences(sentences: ResearchSentence[]) {
    return sentences.map((sentence, index) => <span key={index}>{sentence.text.trim()}{sentence.citations.map(citation => renderCitation(citation))}{' '}</span>);
  }
  function renderReference(item: ResearchReference) {
    const { source, locator } = item;
    return <section ref={referencePanel} tabIndex={-1} className="research-source" aria-label="选中的引用">
      <h3>引用 [{item.number}]</h3>
      <p><strong>{source.title}</strong>{source.kind === 'web' && ` · ${source.address}`}</p>
      {source.kind === 'web' && <p className="research-help">{source.publishedAt ? `发布日期：${source.publishedAt}` : '发布日期未知'}</p>}
      <p className="research-help">收录于 {new Date(source.fetchedAt).toLocaleString('zh-CN')} · {statusLabel(item.relation)}</p>
      <pre className="research-prose">{locator.quote}</pre>
      <button type="button" className="text-button" onClick={() => void readEvidence(source.sourceSnapshotId, locator.start, Math.min(4000, locator.end - locator.start))}>查看保存的原文</button>
      <button type="button" className="text-button" onClick={() => void readClaim(item.claimId)}>查看依据</button>
      {source.kind === 'web' && <button type="button" className="text-button" onClick={() => void openWebSource(source)}>打开网页</button>}
    </section>;
  }

  async function openWebSource(source: SourceSnapshot) {
    await operate(async () => { need(await window.flowmate.openResearchSource({ researchId: source.researchId, sourceSnapshotId: source.sourceSnapshotId })); });
  }
  async function readEvidence(sourceSnapshotId: number, offset = 0, limit = 4000) {
    if (!task) return; const token = ++evidenceGeneration.current;
    try { const result = need(await window.flowmate.queryResearchEvidence({ researchId: task.researchId, sourceSnapshotId, offset, limit }));
      if (token === evidenceGeneration.current) { setEvidence(result); setView('Evidence'); } }
    catch (cause) { if (token === evidenceGeneration.current) setError(cause instanceof Error ? cause.message : '无法读取来源。'); }
  }
  async function readClaim(claimId: number) {
    if (!task) return; const token = ++evidenceGeneration.current;
    try { const claim = need(await window.flowmate.queryResearchClaim({ researchId: task.researchId, claimId }));
      if (token === evidenceGeneration.current) { setClaims([claim]); setClaimCursor(null); setEvidence(null); setView('Evidence'); } }
    catch (cause) { if (token === evidenceGeneration.current) setError(cause instanceof Error ? cause.message : '无法读取结论依据。'); }
  }
  const toggle = (ids: number[], id: number) => ids.includes(id) ? ids.filter(item => item !== id) : [...ids, id];
  const labels: Record<string, string> = { planning: '准备计划', awaiting_confirmation: '待确认计划', researching: '研究中', completed: '已完成', partial: '部分完成', failed: '未成功', cancelled: '已停止', interrupted: '已中断', pending: '待处理', running: '处理中', succeeded: '已取得', unverified: '尚未核对', supported: '有证据支持', refuted: '有反证', conflicted: '证据冲突', insufficient: '证据不足', error: '核对失败', covered: '已覆盖', gap: '有缺口', conflict: '存在冲突', supports: '支持', refutes: '反驳', full: '完整报告', Plan: '计划', Evidence: '证据', Report: '报告' };
  const statusLabel = (value: string) => labels[value] ?? '尚未确认';
  const questionText = (id: string) => plan?.body.dimensions.flatMap(dimension => dimension.questions).find(item => item.id === id)?.question;
  const dateRange = { day: '一天', week: '一周', month: '一个月', year: '一年' } as const;
  const reportFeedback = !creating && view === 'Report' && report !== null && task?.researchId === props.selectedId;
  return <section className="page-content research-page" aria-label="深度研究工作区">
    <header className="page-heading research-heading">
      <div><h1>深度研究</h1><p>用所选资料研究问题，并查看结论依据。</p></div>
      <div className="button-row">
        <button type="button" className="text-button" disabled={!props.ready || loading || saving} onClick={() => void refresh()}>刷新研究</button>
        <button ref={newResearchButton} type="button" className="primary-button" disabled={!props.ready || saving || creating} onClick={() => { setWebEnabled(false); setWebConfigured(null); setCreating(true); setError(null); setMessage(null); }}>新建研究</button>
      </div>
    </header>
    <ol className="research-steps" aria-label="研究流程"><li>问题与资料</li><li>确认计划</li><li>研究报告</li></ol>
    {props.restoreError && <p role="alert" className="notice bad research-error">{props.restoreError}</p>}
    {error && !reportFeedback && <p role="alert" className="notice bad research-error">{error}</p>}
    {message && !reportFeedback && <p role="status" className="notice research-feedback">{message}</p>}
    {loading && <p role="status" className="research-loading">正在读取研究…</p>}
    {creating ? <form className="research-create panel" onSubmit={event => { event.preventDefault(); void create(); }}>
      <div className="research-form-head"><div><h2>新建研究</h2><p>写下问题，再选择研究资料。</p></div></div>
      <div className="research-form-body">
        <label className="field"><span>研究问题</span><textarea ref={questionInput} required maxLength={16000} placeholder="例如：根据团队政策，比较三种部署方案。" value={question} onChange={event => setQuestion(event.target.value)} /></label>
        <details className="research-scope"><summary>范围与限制 <span>可选</span></summary><label className="field"><span>研究范围与限制</span><textarea maxLength={16000} placeholder="例如：部署环境、费用限制、必需能力…" value={scope} onChange={event => setScope(event.target.value)} /></label></details>
        <section className="research-materials" aria-label="研究资料">
          <div className="research-materials-head"><div><h3>研究资料</h3><p>文本、Markdown 和已解析文档</p></div><span className="research-badge">{artifactIds.length + documentIds.length} 份已选</span></div>
          <label className="secondary-button research-import"><span aria-hidden="true">＋</span> 导入文本或 Markdown
            <input type="file" aria-label="导入文本或 Markdown" accept=".txt,.md,.markdown,text/plain,text/markdown" disabled={saving} onChange={event => {
              const file = event.target.files?.[0]; event.target.value = ''; if (!file) return;
              void operate(async () => { if (file.size > 2_000_000) throw new Error('请选择不超过 2 MB 的 UTF-8 文本文件。');
                const text = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(await file.arrayBuffer());
                const material = need(await window.flowmate.importResearchMaterial({ title: file.name, format: /\.(md|markdown)$/i.test(file.name) ? 'markdown' : 'text', text }));
                setMaterials(items => [material, ...items.filter(item => item.artifactId !== material.artifactId)]); setArtifactIds(ids => [...new Set([...ids, material.artifactId])]);
              });
            }} />
          </label>
          <div className="research-material-list">
            {!materials.length && !props.documents.length && <p className="research-material-empty">导入文件以添加研究资料。</p>}
            {materials.map(item => <label className="research-material" key={item.artifactId}><input type="checkbox" disabled={!!item.verificationGap} checked={artifactIds.includes(item.artifactId)} onChange={() => setArtifactIds(toggle(artifactIds, item.artifactId))} /><span><strong>{item.title}</strong><small>{item.format === 'markdown' ? 'Markdown' : '文本'}{item.verificationGap ? ' · 原始资料不可用，请重新导入。' : ''}</small></span></label>)}
            {materialCursor && <button type="button" className="text-button" onClick={() => void operate(async () => { const page = need(await window.flowmate.listResearchMaterials({ beforeId: materialCursor, limit: 30 })); setMaterials(items => [...items, ...page.items]); setMaterialCursor(page.nextBeforeId); })}>更多资料</button>}
            {props.documents.map(item => <label className="research-material" key={item.documentRef.id}><input type="checkbox" checked={documentIds.includes(item.documentRef.id)} onChange={() => setDocumentIds(toggle(documentIds, item.documentRef.id))} /><span><strong>{item.displayName}</strong><small>已解析文档</small></span></label>)}
          </div>
          <p className="research-help">只使用所选资料，当前发票需手动勾选。</p>
        </section>
        <label className="research-material"><input type="checkbox" role="switch" aria-label="网页搜索" aria-describedby="research-web-status"
          checked={webEnabled} disabled={webConfigured !== true || !props.ready || saving} onChange={event => setWebEnabled(event.target.checked)} />
          <span><strong>网页搜索</strong><small id="research-web-status">{webConfigured === null ? '正在检查网页搜索设置…'
            : webConfigured ? '确认后的搜索词和公开网址会发给 Tavily。'
              : '网页搜索尚未配置。配置 Tavily 连接后即可使用。'}</small></span>
        </label>
      </div>
      <footer className="research-form-actions"><span>创建后，前往助手发送问题以生成计划。</span><div className="button-row"><button type="button" className="text-button" disabled={saving} onClick={() => { setCreating(false); requestAnimationFrame(() => newResearchButton.current?.focus()); }}>取消</button><button className="primary-button" type="submit" disabled={!props.ready || !question.trim() || saving || webEnabled && webConfigured !== true}>创建研究</button></div></footer>
    </form> : <div className="research-columns">
      <aside className="research-list" aria-label="研究列表">
        <details className="research-task-picker"><summary>{task?.title ?? '选择研究'}<span>{tasks.length} 项研究</span></summary><div>
          {tasks.map(item => <button key={item.researchId} type="button" className="research-task" aria-pressed={props.selectedId === item.researchId} disabled={saving} onClick={event => { event.currentTarget.closest('details')?.removeAttribute('open'); props.onSelect(item); }}><strong>{item.title}</strong><span>{statusLabel(item.status)}</span></button>)}
        </div></details>
        <div className="research-task-index"><h2>研究任务</h2>
          {!tasks.length && !loading && <p>还没有研究。写下一个问题即可开始。</p>}
          {tasks.map(item => <button key={item.researchId} type="button" className="research-task" aria-pressed={props.selectedId === item.researchId} disabled={saving} onClick={() => props.onSelect(item)}><strong>{item.title}</strong><span className="research-task-state">{statusLabel(item.status)}</span><time dateTime={item.updatedAt}>{new Date(item.updatedAt).toLocaleDateString('zh-CN')}</time></button>)}
        </div>
        {taskCursor && <button type="button" className="text-button" disabled={saving} onClick={() => void operate(async () => { const page = need(await window.flowmate.listResearchTasks({ beforeId: taskCursor, limit: 30 })); setTasks(items => [...items, ...page.items]); setTaskCursor(page.nextBeforeId); })}>更多研究</button>}
      </aside>
      <div className="research-detail" aria-busy={loading} inert={loading || task?.researchId !== props.selectedId}>
        {task ? <>
          <header className="research-detail-heading"><div><span className="research-badge">{statusLabel(task.status)}</span><h2>{task.title}</h2></div>
            <div className="button-row">{task.planConfirmed && plan && task.workflow?.steps.some(step => ['pending', 'failed', 'interrupted'].includes(step.status)) &&
              <button type="button" className="secondary-button" disabled={!props.canRun || props.running || loading || saving}
                onClick={() => props.onRun('继续已确认的研究计划，复用已取得的资料，并完成剩余步骤。',
                  { researchId: task.researchId, phase: 'researching', plan: { planId: plan.planId, revision: plan.revision }, continuation: true }, plan.body.execution)}>继续研究</button>}<button type="button" className="secondary-button" onClick={props.onFocusAssistant}>在助手中提问</button>{props.running && <button type="button" className="secondary-button" disabled={props.stopping} onClick={props.onStop}>{props.stopping ? '正在停止…' : '停止研究'}</button>}</div>
          </header>
          {view === 'Plan' && <label className="research-material"><input type="checkbox" role="switch" aria-label="网页搜索" aria-describedby="research-task-web-status"
            checked={task.sourcePolicy.web} disabled={webChangeBlocked || !task.sourcePolicy.web && webConfigured !== true}
            onChange={event => void updateWebAccess(event.target.checked)} />
            <span><strong>网页搜索</strong><small id="research-task-web-status">
              {webStatus}{' '}
              更改联网设置会保留所选资料和历史。 {regeneratePlan}
            </small></span>
          </label>}
          <div className="research-tabs" role="group" aria-label="研究视图">{(['Plan', 'Evidence', 'Report'] as const).map(name => <button type="button" key={name} aria-pressed={view === name} onClick={() => setView(name)}>{statusLabel(name)}</button>)}</div>
          {view === 'Plan' && task.workflow && <section className="research-source" aria-label="研究进度"><h3>研究进度</h3>
            <p>已取得 {task.workflow.steps.filter(step => step.status === 'succeeded').length} 项资料，共 {task.workflow.steps.length} 项</p>
            <ol>{task.workflow.steps.map((step, index) => <li key={step.id}><strong>第 {index + 1} 项 · {statusLabel(step.status)}</strong>
              <p>{step.questionIds.map(questionText).filter(Boolean).join(' · ')}</p>
              {step.error && <p>{step.error.message}</p>}
              {step.sourceSnapshotId !== null && <button type="button" className="text-button" disabled={saving || !props.ready}
                onClick={() => { setView('Evidence'); void readEvidence(step.sourceSnapshotId!); }}>查看该项来源</button>}
            </li>)}</ol>

          </section>}
          {view === 'Plan' && (plan ? <div className="research-plan">
            <div className="research-section-heading"><h3>研究计划</h3></div>
            <p className="research-prose">{plan.body.question}</p><p className="research-prose research-help">{plan.body.scope}</p>
            {plan.body.dimensions.map(dimension => <section className="research-dimension" key={dimension.id}><h4>{dimension.title}</h4>{dimension.questions.map(item => <div key={item.id}><p>{item.question}</p><ul>{item.evidenceNeeded.map((text, index) => <li key={index}>{text}</li>)}</ul></div>)}</section>)}
            <section className="research-source"><h4>授权范围</h4><p>本地资料 {plan.body.sourcePolicy.artifactIds.length} 份，已解析文档 {plan.body.sourcePolicy.documentIds.length} 份。{plan.body.sourcePolicy.web ? '允许联网。' : '仅使用选定资料。'}</p></section>
            {plan.body.steps?.some(step => step.tool !== 'read_research_local') && <section className="research-source">
              <h4>将发送给 Tavily 的网页请求</h4><ul>{plan.body.steps.filter(step => step.tool !== 'read_research_local').map(step =>
                <li key={step.id} className="research-prose">{step.tool === 'search_research_web'
                  ? <>搜索「{step.input.query}」 · {step.input.timeRange ? `最近${dateRange[step.input.timeRange]}` : '不限发布日期'} · 第 {step.input.rank ?? 1} 条结果</>
                  : <>读取 {step.input.url}</>}</li>)}</ul>
            </section>}
            <div className="research-plan-confirm"><p className="research-help">{plan.body.sourcePolicy.artifactIds.length + plan.body.sourcePolicy.documentIds.length} 份已授权资料</p><button type="button" className="primary-button" disabled={!props.canRun || task.status !== 'awaiting_confirmation' || loading || saving} onClick={() => props.onRun('我确认此研究计划。请在已授权的资料范围和执行限制内开展研究。',
              { researchId: task.researchId, phase: 'researching', plan: { planId: plan.planId, revision: plan.revision } }, plan.body.execution)}>确认研究计划</button><p className="research-help">确认后开始研究。</p></div>
            <label className="field"><span>计划修改</span><textarea maxLength={16000} placeholder="说明确认前需要调整什么…" value={planChanges} onChange={event => setPlanChanges(event.target.value)} /></label>
            <button type="button" className="secondary-button" disabled={!props.canRun || !planChanges.trim() || loading || saving} onClick={() => props.onRun(planChanges, { researchId: task.researchId, phase: 'planning', plan: null })}>修改计划</button>
            <p className="research-help">如需更改授权资料，请新建研究。</p>
          </div> : <div className="research-empty"><h3>先生成研究计划</h3><p>在助手中发送问题，回来核对并确认计划。</p><button type="button" className="secondary-button" onClick={props.onFocusAssistant}>在助手中提问</button></div>)}
          {view === 'Evidence' && <div className="research-evidence"><div className="research-section-heading"><h3>已保存的来源</h3></div>
            {!sources.length && <p className="research-help">还没有保存来源。</p>}
            {sources.map(source => <section key={source.sourceSnapshotId} className="research-source">
              <div className="research-section-heading"><strong>{source.title}</strong><button type="button" className="text-button" onClick={() => void readEvidence(source.sourceSnapshotId)}>查看来源</button></div>
              {source.kind === 'web' && <p className="research-help">{source.address} · {source.publishedAt ? `发布日期：${source.publishedAt}` : '发布日期未知'} · <button type="button" className="text-button" onClick={() => void openWebSource(source)}>打开网页</button></p>}
              {(source.verificationGap || source.truncated) && <p className="research-help">{source.verificationGap ? '旧版来源无法验证，历史引用仍可阅读。' : '只保存了来源的部分内容。'}</p>}
            </section>)}
            {sourceCursor && <button type="button" className="text-button" disabled={saving} onClick={() => void operate(async () => { const page = need(await window.flowmate.listResearchSources({ researchId: task.researchId, beforeId: sourceCursor, limit: 30 })); setSources(items => [...items, ...page.items]); setSourceCursor(page.nextBeforeId); })}>更多来源</button>}
            {evidence && <section className="research-source-passage" aria-label="保存的原文"><h4>{evidence.source.title}</h4><pre className="research-prose">{evidence.excerpt.quote}</pre>
              {evidence.nextOffset !== null && <button type="button" className="text-button" onClick={() => void readEvidence(evidence.source.sourceSnapshotId, evidence.nextOffset!)}>查看下一段</button>}
            </section>}
            {claims.length > 0 && <h3>结论依据</h3>}{claims.map(claim => <section className="research-source" key={claim.claimId}>
              <h4>{statusLabel(claim.verification.status)}</h4><p className="research-prose">{claim.text}</p>
              {claim.verification.reasons.length > 0 && <ul>{claim.verification.reasons.map((text, index) => <li key={index}>{text}</li>)}</ul>}
              {claim.evidence.map((item, index) => <div className="research-claim-evidence" key={index}><p>{statusLabel(item.relation)}：{item.ref.locator.quote}</p>
                <button type="button" className="text-button" onClick={() => void readEvidence(item.ref.sourceSnapshotId, item.ref.locator.start)}>查看原文</button></div>)}
            </section>)}
            {claimCursor && plan && <button type="button" className="text-button" disabled={saving} onClick={() => void operate(async () => { const page = need(await window.flowmate.listResearchClaims({ researchId: task.researchId, planId: plan.planId, beforeId: claimCursor, limit: 30 })); setClaims(items => [...items, ...page.items]); setClaimCursor(page.nextBeforeId); })}>更多结论依据</button>}
          </div>}
          {view === 'Report' && (report ? <div className="research-report">
            <div className="research-report-toolbar" aria-label="报告操作">
              <label className="field"><span>已保存的报告</span><select aria-label="已保存的报告" disabled={saving} value={report.reportId} onChange={event => { const next = reports.find(item => item.reportId === Number(event.target.value)); if (next) { setReport(next); setMessage(null); setError(null); } }}>{reports.map(item => <option key={item.reportId} value={item.reportId}>{new Date(item.createdAt).toLocaleString('zh-CN')} · 计划第 {item.revision} 版 · {statusLabel(item.completeness)}</option>)}</select></label>
              <div className="research-export-action"><label className="field"><span>导出格式</span><select value={format}
                onChange={event => setFormat(event.target.value === 'pdf' ? 'pdf' : 'markdown')}>
                <option value="markdown">Markdown</option><option value="pdf" disabled={!report.cited}>PDF</option>
              </select></label><span className="research-badge">{report.completeness === 'full' ? '完整报告' : '部分报告'}</span><button type="button" className="primary-button" disabled={saving || !props.ready} onClick={() => void operate(async () => {
                const result = need(await window.flowmate.saveResearchExport({ researchId: task.researchId, reportId: report.reportId, format }));
                setMessage(result.cancelled ? '已取消导出，报告仍保留在这里。' : '已导出报告' + (result.destinationPath ? '：' + result.destinationPath : '。'));
              })}>导出报告</button></div>
              {error && <p role="alert" className="notice bad research-error">{error}</p>}
              {message && <p role="status" className="notice research-feedback">{message}</p>}
            </div>
            {reportCursor && <button type="button" className="text-button" disabled={saving} onClick={() => void operate(async () => { const page = need(await window.flowmate.listResearchReports({ researchId: task.researchId, beforeId: reportCursor, limit: 100 })); setReports(items => [...items, ...page.items.filter(next => !items.some(item => item.reportId === next.reportId))]); setReportCursor(page.nextBeforeId); })}>更多报告</button>}
            {reference && renderReference(reference)}
            <article className="research-report-body">
              <p className="research-help">保存于 {new Date(report.createdAt).toLocaleString('zh-CN')}</p>
              {report.cited && !activeDocument ? <p role={documentError ? 'alert' : 'status'}>{documentError ?? '正在读取引用…'}</p> : <>
                {report.answer && <><h3>研究结论</h3><p className="research-prose research-answer">
                  {report.cited ? renderSentences(report.cited.answer) : report.answer}</p></>}
                {([['证据冲突', report.conflicts], ['重要限制', report.limitations], ['尚未解决的问题', report.unresolvedQuestions]] as const)
                  .filter(([, items]) => items.length > 0).map(([title, items]) => <section className="research-report-limit" key={title}><h3>{title}</h3><ul>{items.map((text, index) => <li key={index}>{text}</li>)}</ul></section>)}
                {report.sections.map((section, index) => <section key={index}><h3>{section.title}</h3><p className="research-prose">
                  {report.cited ? renderSentences(report.cited.sections[index]!.sentences) : section.text}</p><div className="research-citations">
                  {section.claimIds.map(id => <button type="button" className="secondary-button" key={id} onClick={() => void readClaim(id)}>查看依据</button>)}</div></section>)}
                {report.cited && !report.answer && !report.sections.length && <p className="research-help">暂无有来源支持的结论</p>}
              </>}
              {report.coverage.length > 0 && <section><h3>研究范围</h3><ul className="research-coverage">{report.coverage.map((row, index) => <li key={row.questionId}>
                <strong>{(plan?.revision === report.revision && questionText(row.questionId)) || `第 ${index + 1} 个问题`}</strong>
                <span className="research-badge">{statusLabel(row.status)}</span><p>{row.reason}</p></li>)}</ul></section>}
              {!report.cited && <p className="research-help">此旧报告使用章节引用。重新生成报告后可导出 PDF。</p>}
              <footer className="research-report-footer"><p>可在助手中继续讨论本次研究。</p><button type="button" className="secondary-button" onClick={props.onFocusAssistant}>继续提问</button></footer>
            </article>
          </div> : <div className="research-empty"><h3>暂无报告</h3><p>研究结果保存后会显示在这里。已有资料可在「证据」查看。</p></div>)}
        </> : <div className="research-empty"><h2>从一个问题开始</h2><p>选择已有研究，或创建新的研究。</p></div>}
      </div>
    </div>}
  </section>;
}
