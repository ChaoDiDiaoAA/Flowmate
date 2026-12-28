import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { researchCitationKey, researchReportConfidence } from '@flowmate/contracts';
import type { ResearchReference, ResearchReportDocument, ResearchSentence, ResearchStep, RunSnapshot, SessionSnapshot } from '@flowmate/contracts';
import type { DocumentSnapshot, ResearchTask, ResearchPlan, ResearchReport, ResearchMaterial, SourceSnapshot,
  Claim, ResearchIntent, ResearchPlanBody, Result } from '@flowmate/contracts';
import { StepOrder } from '../../../../packages/ui/src/research-plan/step-order.tsx';
import './research-page.css';
import './work-memory/desktop-research-memory.css';

type Props = { ready: boolean; canRun: boolean; selectedId: number | null; refreshToken: string; restoreError: string | null; resumeBlocked: boolean;
  documents: DocumentSnapshot[]; onSelect(researchId: number | null): void; onCreated(task: ResearchTask, draft: string): void; onUpdated(task: ResearchTask): void;
  sidebar: HTMLElement | null; followupReset: number; onFollowup(): void;
  onFocusAssistant(task: ResearchTask): void; onGenerate(task: ResearchTask): void; running: boolean; stopping: boolean; onStop(): void;
  onRun(task: ResearchTask, text: string, intent: ResearchIntent, execution?: ResearchPlanBody['execution']): void };
function need<T>(result: Result<T>): T {
  if (result.ok) return result.data;
  if (result.error.code === 'research_export_too_large') throw new Error('报告超出导出大小限制。');
  if (result.error.code === 'state_conflict') throw new Error('研究状态已变化，请刷新后核对。');
  throw new Error('操作未完成，请重试。');
}

const stepGroups = [
  { name: '本地发票与资料', local: true },
  { name: '公开网页', local: false },
] as const;

const stepErrorLabels: Record<string, string> = {
  research_web_source_unavailable: '未取得可保存的网页正文。',
  research_web_auth_failed: 'Tavily 拒绝了当前的访问凭据。',
  research_web_quota: 'Tavily 额度不足。',
  research_web_rate_limited: 'Tavily 请求达到当前限额。',
  research_web_request_failed: 'Tavily 请求失败。',
  research_web_source_too_large: '网页正文超过保存上限。',
  research_source_denied: '资料不在当前授权范围内。',
  tool_timeout: '采集请求超时。',
};

const confidenceLabels = { high: '高', medium: '中', low: '低', unrated: '未评定' } as const;

function localCount(policy: ResearchTask['sourcePolicy']) {
  return policy.documentIds.length + policy.artifactIds.length;
}

function researchTime(value: string) {
  return new Date(value).toLocaleString('zh-CN', { hour12: false });
}

export function researchCatalogRow(task: ResearchTask, query: string, documents: DocumentSnapshot[]) {
  const term = query.trim().toLowerCase();
  if (/^#\d+$/.test(term) && term !== '#' + task.researchId) return null;
  if (term && !task.title.toLowerCase().includes(term) && String(task.researchId) !== term.replace(/^#/, '')
    && !documents.some(doc => !doc.isHidden && doc.status === 'available' && task.sourcePolicy.documentIds.includes(doc.documentRef.id)
      && doc.displayName.toLowerCase().includes(term))) return null;
  const steps = task.workflow?.planId === task.currentPlanId ? task.workflow.steps : [];
  const progress = steps.length
    ? `${steps.filter(step => step.status === 'succeeded').length} / ${steps.length} 项采集完成`
    : `${localCount(task.sourcePolicy)} 份已选本地资料`;
  const action = task.status === 'completed' && task.currentReportId ? '阅读报告'
    : task.status === 'awaiting_confirmation' ? '核对计划'
    : task.status === 'planning' && !task.currentRunId ? '制定计划'
    : task.status === 'interrupted' || task.status === 'cancelled' ? '查看停止点' : '查看进度';
  return { progress, action };
}

export function canResumeResearch(task: ResearchTask, latest: ResearchTask, plan: Pick<ResearchPlan, 'planId' | 'revision' | 'researchId'>) {
  return latest.researchId === task.researchId && plan.researchId === task.researchId && latest.sessionId === task.sessionId
    && latest.currentPlanId === plan.planId && task.currentPlanId === plan.planId && latest.planConfirmed && task.planConfirmed
    && latest.currentRunId === task.currentRunId && latest.status === task.status && latest.updatedAt === task.updatedAt
    && ['cancelled', 'interrupted', 'partial', 'failed'].includes(latest.status)
    && (latest.workflow ? latest.workflow.planId === plan.planId && latest.workflow.revision === plan.revision : !task.workflow);
}

export function ResearchPage(props: Props) {
  const [tasks, setTasks] = useState<ResearchTask[]>([]), [taskCursor, setTaskCursor] = useState<number | null>(null);
  const [statusFilter, setStatusFilter] = useState('');
  const [catalogQuery, setCatalogQuery] = useState('');
  const [catalogLoading, setCatalogLoading] = useState(false), [catalogError, setCatalogError] = useState<{ before?: number } | null>(null);
  const [task, setTask] = useState<ResearchTask | null>(null), [plan, setPlan] = useState<ResearchPlan | null>(null);
  const [currentRun, setCurrentRun] = useState<RunSnapshot | null>(null);
  const [currentSession, setCurrentSession] = useState<SessionSnapshot | null>(null);
  const [report, setReport] = useState<ResearchReport | null>(null), [reports, setReports] = useState<ResearchReport[]>([]), [reportCursor, setReportCursor] = useState<number | null>(null);
  const [planChanges, setPlanChanges] = useState('');
  useEffect(()=>setPlanChanges(''),[plan?.planId]);
  const [format, setFormat] = useState<'markdown' | 'pdf'>('markdown');
  const [document, setDocument] = useState<ResearchReportDocument | null>(null);
  const [referenceNumber, setReferenceNumber] = useState<number | null>(null);
  const referencePanel = useRef<HTMLElement>(null);
  const [documentError, setDocumentError] = useState<string | null>(null);
  const [documentRetry, setDocumentRetry] = useState(0);
  const [sources, setSources] = useState<SourceSnapshot[]>([]), [sourceCursor, setSourceCursor] = useState<number | null>(null);
  const [sourceFilter, setSourceFilter] = useState<'all' | 'local' | 'web'>('all');
  const [selectedSourceId, setSelectedSourceId] = useState<number | null>(null);
  const [claims, setClaims] = useState<Claim[]>([]), [claimCursor, setClaimCursor] = useState<number | null>(null);
  const [materials, setMaterials] = useState<ResearchMaterial[]>([]), [materialCursor, setMaterialCursor] = useState<number | null>(null);
  const [view, setView] = useState<'Plan' | 'Evidence' | 'Report'>('Plan'), [creating, setCreating] = useState(false);
  const [reportPlan, setReportPlan] = useState<ResearchPlan | null>(null);
  const [question, setQuestion] = useState(''), [scope, setScope] = useState('');
  const [webEnabled, setWebEnabled] = useState(false), [webConfigured, setWebConfigured] = useState<boolean | null>(null);
  const [artifactIds, setArtifactIds] = useState<number[]>([]), [documentIds, setDocumentIds] = useState<number[]>([]);
  const [materialKind, setMaterialKind] = useState('');
  const [formDocuments, setFormDocuments] = useState<DocumentSnapshot[]>([]);
  const [documentCursor, setDocumentCursor] = useState<number | null>(null);
  const [loading, setLoading] = useState(false), [saving, setSaving] = useState(false), [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [evidence, setEvidence] = useState<{ source: SourceSnapshot; excerpt: { start: number; end: number; quote: string }; nextOffset: number | null } | null>(null);
  const [inspectedClaim, setInspectedClaim] = useState<Claim | null>(null);
  const [evidenceLoading, setEvidenceLoading] = useState(false);
  const [evidenceError, setEvidenceError] = useState('');
  const generation = useRef(0), evidenceGeneration = useRef(0);
  const catalogGeneration = useRef(0);
  const reportManual = useRef(false);
  const viewManual = useRef(false), operation = useRef(false);
  const progressSection = useRef<HTMLElement>(null);
  const questionInput = useRef<HTMLTextAreaElement>(null), newResearchButton = useRef<HTMLButtonElement>(null);
  const listHeading = useRef<HTMLHeadingElement>(null), detailHeading = useRef<HTMLHeadingElement>(null);
  const listPosition = useRef<{ button: HTMLButtonElement; scroll: number } | null>(null);
  const evidenceOpener = useRef<HTMLElement | null>(null);
  const formDocumentGeneration = useRef(0);

  async function readCatalog(before?: number) {
    if (!props.ready) return;
    const token = ++catalogGeneration.current;
    setCatalogLoading(true); setCatalogError(null);
    try {
      const page = need(await window.flowmate.listResearchTasks({ limit: 30, ...(before === undefined ? {} : { beforeId: before }) }));
      if (token !== catalogGeneration.current) return;
      setTasks(previous => before === undefined ? page.items : [...previous, ...page.items.filter(item => !previous.some(saved => saved.researchId === item.researchId))]);
      setTaskCursor(page.nextBeforeId);
    } catch {
      if (token === catalogGeneration.current) setCatalogError({ before });
    } finally { if (token === catalogGeneration.current) setCatalogLoading(false); }
  }

  useEffect(() => { void readCatalog(); return () => { catalogGeneration.current++; }; }, [props.ready]);

  async function refresh() {
    const token = ++generation.current; setLoading(true); setError(null);
    try {
      if (props.selectedId === null) { setTask(null); setPlan(null); setReport(null); setCurrentRun(null); return; }
      const selected = need(await window.flowmate.queryResearchTask(props.selectedId));
      if (token !== generation.current || selected.researchId !== props.selectedId) return;
      const [savedPlan, savedSources, savedReports, savedRun, savedSession] = await Promise.all([
        selected.currentPlanId ? window.flowmate.queryResearchPlan({ researchId: selected.researchId, planId: selected.currentPlanId }) : null,
        window.flowmate.listResearchSources({ researchId: selected.researchId, limit: 30 }),
        window.flowmate.listResearchReports({ researchId: selected.researchId, limit: 100 }),
        selected.currentRunId === null ? null : window.flowmate.queryRun(selected.currentRunId).catch(() => null),
        selected.planConfirmed && ['failed', 'cancelled', 'interrupted', 'partial'].includes(selected.status)
          ? window.flowmate.querySession(selected.sessionId).catch(() => null) : null]);
      const currentPlan = savedPlan ? need(savedPlan) : null, sourcePage = need(savedSources), reportPage = need(savedReports);
      const currentReport = reportPage.items.find(item => item.reportId === selected.currentReportId) ?? null;
      const claimPage = currentPlan ? need(await window.flowmate.listResearchClaims({ researchId: selected.researchId, planId: currentPlan.planId, limit: 30 })) : null;
      if (token !== generation.current || currentPlan && (currentPlan.researchId !== selected.researchId || currentPlan.planId !== selected.currentPlanId)
        || sourcePage.items.some(item => item.researchId !== selected.researchId)
        || reportPage.items.some(item => item.researchId !== selected.researchId)
        || claimPage?.items.some(item => item.researchId !== selected.researchId || item.planId !== currentPlan?.planId)) return;
      const run = savedRun?.ok ? savedRun.data : null;
      setCurrentRun(run?.runId === selected.currentRunId && run.sessionId === selected.sessionId ? run : null);
      setCurrentSession(savedSession?.ok && savedSession.data.sessionId === selected.sessionId ? savedSession.data : null);
      setTask(selected); props.onUpdated(selected); setPlan(currentPlan); setSources(sourcePage.items); setSourceCursor(sourcePage.nextBeforeId);
      setTasks(previous => previous.map(item => item.researchId === selected.researchId ? selected : item));
      setReports(previous => [...reportPage.items, ...previous.filter(item => item.researchId === selected.researchId && !reportPage.items.some(next => next.reportId === item.reportId))]);
      setReportCursor(reportPage.nextBeforeId);
      const latest = currentReport ?? reportPage.items[0] ?? null;
      setReport(previous => reportManual.current && previous?.researchId === selected.researchId ? previous : latest);
      setClaims(claimPage?.items ?? []); setClaimCursor(claimPage?.nextBeforeId ?? null);
      if (!viewManual.current) setView(latest && ['completed', 'partial'].includes(selected.status)
        && !selected.workflow?.steps.some(step => step.status === 'pending' || step.status === 'interrupted') ? 'Report' : 'Plan');
    } catch { if (token === generation.current) setError('无法读取研究任务，请刷新后重试。'); }
    finally { if (token === generation.current) setLoading(false); }
  }
  useEffect(() => { if (props.ready) void refresh(); return () => { generation.current++; }; }, [props.ready, props.selectedId, props.refreshToken]);
  useEffect(() => {
    reportManual.current = false;
    viewManual.current = false;
    setEvidence(null); setInspectedClaim(null); setEvidenceError(''); setEvidenceLoading(false);
    setSelectedSourceId(null); setSourceFilter('all');
    setView('Plan'); setCreating(false); setPlanChanges(''); setMessage(null);
    const main = detailHeading.current?.closest('main');
    if (main && props.selectedId !== null) main.scrollTop = 0;
    return () => { evidenceGeneration.current++; };
  }, [props.selectedId]);
  useEffect(() => {
    if (task?.researchId === props.selectedId) detailHeading.current?.focus({ preventScroll: true });
  }, [task?.researchId, props.selectedId]);
  useEffect(() => { closeEvidence(); }, [props.followupReset]);

  async function readFormDocuments(before?: number) {
    const token = ++formDocumentGeneration.current;
    try {
      const page = need(await window.flowmate.listDocuments({ limit: 30, ...(before === undefined ? {} : { beforeId: before }) }));
      if (token !== formDocumentGeneration.current) return;
      setFormDocuments(items => before === undefined ? page.items : [...items, ...page.items.filter(item =>
        !items.some(saved => saved.documentRef.id === item.documentRef.id))]);
      setDocumentCursor(page.nextBeforeId);
    } catch { if (token === formDocumentGeneration.current) setError('无法读取已解析文档，请重试。'); }
  }

  useEffect(() => {
    if (!creating) return;
    questionInput.current?.focus();
    void readFormDocuments();
    let current = true;
    void window.flowmate.listResearchMaterials({ limit: 30 }).then(result => {
      if (!current) return;
      if (result.ok) {
        setMaterials(items => [...result.data.items, ...items.filter(item => !result.data.items.some(saved => saved.artifactId === item.artifactId))]);
        setMaterialCursor(result.data.nextBeforeId);
      } else setError('无法读取研究资料，可重新打开新建表单重试。');
    }).catch(() => { if (current) setError('无法读取研究资料，可重新打开新建表单重试。'); });
    return () => { current = false; formDocumentGeneration.current++; };
  }, [creating]);
  useEffect(() => {
    if ((!creating && props.selectedId === null) || !props.ready) return;
    let current = true;
    void window.flowmate.queryResearchWebStatus().then(result => {
      if (current) setWebConfigured(result.ok && result.data.configured);
    }).catch(() => { if (current) setWebConfigured(false); });
    return () => { current = false; };
  }, [creating, props.ready, props.selectedId]);
  useEffect(() => {
    if (props.selectedId === null || !props.ready) return;
    let current = true;
    void window.flowmate.listResearchMaterials({ limit: 100 }).then(result => {
      if (current && result.ok) setMaterials(previous => [...result.data.items,
        ...previous.filter(item => !result.data.items.some(saved => saved.artifactId === item.artifactId))]);
    }).catch(() => {});
    return () => { current = false; };
  }, [props.ready, props.selectedId]);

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
      setTasks(previous => [created, ...previous.filter(item => item.researchId !== created.researchId)]);
      setCreating(false); props.onCreated(created, `${question.trim()}${scope.trim() ? `\n\n研究范围： ${scope.trim()}` : ''}`);
      setQuestion(''); setScope(''); setArtifactIds([]); setDocumentIds([]);
    });
  }
  const currentRunStopped = currentRun !== null && currentRun.runId === task?.currentRunId
    && ['completed', 'failed', 'cancelled'].includes(currentRun.status) && currentRun.stoppedAt !== null
    && currentRun.cleanup.stopped !== false && currentRun.cleanup.lateObservationRequired !== true;
  const webRunBusy = props.running || props.stopping || (task !== null && task.currentRunId !== null && !currentRunStopped);
  const webChangeBlocked = !props.ready || loading || saving || webRunBusy;
  const regeneratePlan = props.canRun ? '请生成并确认新计划后继续。'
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
      viewManual.current = false;
      setView('Plan');
      await refresh();
      setMessage('已更新联网设置。' + regeneratePlan);
    });
  }
  const citedReportId = report?.cited ? report.reportId : undefined;
  const citedResearchId = report?.cited ? report.researchId : undefined;
  const selectedReportPlanId = report?.planId;
  const selectedReportResearchId = report?.researchId;
  const selectedReportRevision = report?.revision;
  useEffect(() => {
    if (view !== 'Report' || !props.ready || !selectedReportPlanId || selectedReportResearchId !== props.selectedId
      || plan?.planId === selectedReportPlanId) return;
    let current = true;
    void window.flowmate.queryResearchPlan({ researchId: selectedReportResearchId, planId: selectedReportPlanId }).then(result => {
      if (current && result.ok && result.data.researchId === selectedReportResearchId && result.data.planId === selectedReportPlanId
        && result.data.revision === selectedReportRevision) setReportPlan(result.data);
    }).catch(() => {});
    return () => { current = false; };
  }, [view, props.ready, props.selectedId, plan?.planId, selectedReportPlanId, selectedReportResearchId, selectedReportRevision]);
  useEffect(() => {
    setDocument(null); setReferenceNumber(null); setDocumentError(null); setFormat('markdown');
    if (view !== 'Report' || !props.ready || citedReportId === undefined || citedResearchId === undefined || citedResearchId !== props.selectedId) return;
    let current = true;
    void window.flowmate.queryResearchReportDocument({ researchId: citedResearchId, reportId: citedReportId })
      .then(result => {
        if (!current) return;
        if (result.ok && result.data.reportId === citedReportId && result.data.researchId === citedResearchId
          && result.data.report.planId === selectedReportPlanId && result.data.report.revision === selectedReportRevision) setDocument(result.data);
        else setDocumentError(!result.ok && result.error.code === 'research_source_denied'
          ? '来源授权已失效，无法显示引文。' : '无法读取报告中的引用。');
      }).catch(() => { if (current) setDocumentError('无法读取报告中的引用。'); });
    return () => { current = false; };
  }, [view, props.ready, props.selectedId, citedReportId, citedResearchId, selectedReportPlanId, selectedReportRevision, documentRetry]);

  const activeDocument = document?.reportId === citedReportId && document?.researchId === citedResearchId ? document : null;
  const reference = activeDocument?.references.find(item => item.number === referenceNumber);
  useEffect(() => { if (reference || evidence || inspectedClaim || evidenceError) referencePanel.current?.focus({ preventScroll: true }); }, [reference, evidence, inspectedClaim, evidenceError]);
  const referenceByCitation = new Map(activeDocument?.references.map(item => [researchCitationKey(item), item]));
  function renderCitation(citation: ResearchSentence['citations'][number]) {
    const key = researchCitationKey(citation);
    const item = referenceByCitation.get(key);
    if (!item) return null;
    return <button key={key} type="button" className="text-button"
      aria-label={`引用 ${item.number}`} aria-expanded={referenceNumber === item.number}
      onClick={event => {
        evidenceOpener.current = event.currentTarget;
        void readEvidence(item.source.sourceSnapshotId, item.locator.start, Math.min(4000, item.locator.end - item.locator.start), item);
      }}>[{item.number}]</button>;
  }
  function renderSentences(sentences: ResearchSentence[]) {
    return sentences.map((sentence, index) => <span key={index}>{sentence.text.trim()}{sentence.citations.map(citation => renderCitation(citation))}{' '}</span>);
  }
  function renderReference(item: ResearchReference, quote: string) {
    const { source, locator } = item;
    return <section ref={referencePanel} tabIndex={-1} aria-label="选中的引用">
      <h3>{source.title}</h3>
      <div className="research-title-line"><span className="research-badge" data-tone="success">{sourceKind(source)}</span>
        <span className="research-badge" data-tone="info">引用 [{item.number}]</span></div>
      {sourceDetails(source)}
      <h4>绑定原文</h4>
      <pre className="research-prose">{quote}</pre>
      <p className="research-help">这段引文用于{statusLabel(item.relation)}报告结论。</p>
      <div className="button-row">
        <button type="button" className="secondary-button" onClick={() => void readEvidence(source.sourceSnapshotId, locator.start, Math.min(4000, locator.end - locator.start))}>查看保存的原文</button>
        <button type="button" className="text-button" onClick={() => void readClaim(item.claimId, report?.planId)}>查看依据</button>
        {source.kind === 'web' && <button type="button" className="text-button" onClick={() => void openWebSource(source)}>打开网页</button>}
      </div>
    </section>;
  }

  async function openWebSource(source: SourceSnapshot) {
    await operate(async () => { need(await window.flowmate.openResearchSource({ researchId: source.researchId, sourceSnapshotId: source.sourceSnapshotId })); });
  }
  async function readEvidence(sourceSnapshotId: number, offset = 0, limit = 4000, citation?: ResearchReference) {
    if (!task || task.researchId !== props.selectedId) return;
    const token = ++evidenceGeneration.current;
    props.onFollowup();
    setReferenceNumber(null); setEvidence(null); setInspectedClaim(null); setEvidenceError(''); setEvidenceLoading(true); setSelectedSourceId(sourceSnapshotId);
    try {
      const receipt = await window.flowmate.queryResearchEvidence({ researchId: task.researchId, sourceSnapshotId, offset, limit });
      if (token !== evidenceGeneration.current) return;
      if (!receipt.ok) {
        setEvidenceError(receipt.error.code === 'research_source_denied' ? '这份来源的授权不可用。可继续阅读已保存的报告。'
          : receipt.error.code === 'research_evidence_incomplete' ? '这份来源缺少可核验的原文。已保存的报告仍可阅读。'
            : '无法读取保存的原文。');
        return;
      }
      const result = receipt.data;
      if (result.source.researchId !== task.researchId || result.source.sourceSnapshotId !== sourceSnapshotId || result.excerpt.start !== offset) throw new Error();
      if (citation) {
        if (citation.source.runId !== result.source.runId || citation.source.toolCallId !== result.source.toolCallId
          || !citation.locator.quote.startsWith(result.excerpt.quote)) throw new Error();
        setReferenceNumber(citation.number);
      }
      setEvidence(result);
    } catch { if (token === evidenceGeneration.current) setEvidenceError('无法读取保存的原文。'); }
    finally { if (token === evidenceGeneration.current) setEvidenceLoading(false); }
  }
  async function readClaim(claimId: number, planId?: number) {
    if (!task || task.researchId !== props.selectedId) return;
    const token = ++evidenceGeneration.current;
    props.onFollowup();
    setReferenceNumber(null); setEvidence(null); setInspectedClaim(null); setEvidenceError(''); setEvidenceLoading(true);
    try {
      const claim = need(await window.flowmate.queryResearchClaim({ researchId: task.researchId, claimId }));
      if (token !== evidenceGeneration.current) return;
      if (claim.researchId !== task.researchId || claim.claimId !== claimId || (planId !== undefined && claim.planId !== planId)) throw new Error();
      setInspectedClaim(claim);
    } catch { if (token === evidenceGeneration.current) setEvidenceError('无法读取这项结论的依据。'); }
    finally { if (token === evidenceGeneration.current) setEvidenceLoading(false); }
  }
  function closeEvidence(restoreFocus = false) {
    evidenceGeneration.current++;
    setEvidence(null); setInspectedClaim(null); setReferenceNumber(null); setEvidenceError(''); setEvidenceLoading(false);
    if (restoreFocus) requestAnimationFrame(() => {
      if (evidenceOpener.current?.isConnected) evidenceOpener.current.focus({ preventScroll: true });
      else detailHeading.current?.focus({ preventScroll: true });
    });
  }
  function returnToCatalog() {
    closeEvidence(); props.onSelect(null);
    requestAnimationFrame(() => {
      const previous = listPosition.current;
      const main = listHeading.current?.closest('main');
      if (main) main.scrollTop = previous?.scroll ?? 0;
      if (previous?.button.isConnected) previous.button.focus({ preventScroll: true });
      else listHeading.current?.focus({ preventScroll: true });
    });
  }
  const toggle = (ids: number[], id: number) => ids.includes(id) ? ids.filter(item => item !== id) : [...ids, id];
  const labels: Record<string, string> = { planning: '准备计划', awaiting_confirmation: '待确认计划', researching: '采集资料', completed: '已完成', partial: '部分完成', failed: '失败', cancelled: '已停止', interrupted: '已中断', pending: '待处理', running: '进行中', succeeded: '成功', unverified: '未评定', supported: '有证据支持', refuted: '有反证', conflicted: '证据冲突', insufficient: '证据不足', error: '核对失败', covered: '已覆盖', gap: '有缺口', conflict: '存在冲突', supports: '支持', refutes: '反驳', full: '完整报告', Plan: '计划', Evidence: '证据', Report: '报告' };
  const statusLabel = (value: string) => labels[value] ?? '尚未确认';
  const questionText = (id: string) => plan?.body.dimensions.flatMap(dimension => dimension.questions).find(item => item.id === id)?.question;
  const dateRange = { day: '一天', week: '一周', month: '一个月', year: '一年' } as const;
  const reportFeedback = !creating && view === 'Report' && report !== null && task?.researchId === props.selectedId;
  const currentTask = !creating && task?.researchId === props.selectedId ? task : null;
  const visibleTasks = tasks.flatMap(item => {
    if (statusFilter && item.status !== statusFilter) return [];
    const row = researchCatalogRow(item, catalogQuery, props.documents);
    return row ? [{ item, ...row }] : [];
  });
  const materialDocuments = [...new Map([...props.documents, ...formDocuments].map(item => [item.documentRef.id, item])).values()]
    .filter(item => !item.isHidden && item.status === 'available');
  const taskTabs = ['Plan', 'Evidence', 'Report'] as const;
  const showingEvidence = Boolean(reference || evidence || inspectedClaim || evidenceLoading || evidenceError);
  const visibleReport = report?.researchId === currentTask?.researchId ? report : null;
  const latestReport = reports.find(item => item.reportId === currentTask?.currentReportId) ?? reports[0];
  const activeReportPlan = visibleReport && [plan, reportPlan].find(item => item?.researchId === visibleReport.researchId
    && item.planId === visibleReport.planId && item.revision === visibleReport.revision);
  const confirmationPending = currentTask?.status === 'awaiting_confirmation';
  const observationPending = Boolean(currentTask?.currentRunId !== null && currentTask?.currentRunId !== undefined
    && !currentRunStopped && !props.running && !props.stopping);
  const stopped = currentTask?.status === 'cancelled' || currentTask?.status === 'interrupted';
  const stopUncertain = observationPending && (stopped || Boolean(currentRun?.cancelRequestedAt || currentRun?.cleanup.lateObservationRequired));
  const workflow = currentTask?.workflow && currentTask.workflow.planId === plan?.planId
    && currentTask.workflow.revision === plan.revision ? currentTask.workflow : undefined;
  const planSteps = plan?.body.steps;
  const localSteps = planSteps?.filter(step => step.tool === 'read_research_local');
  const webSteps = planSteps?.filter(step => step.tool !== 'read_research_local');
  const reportPending = workflow?.steps.length && workflow.steps.every(step => step.status === 'succeeded')
    && currentTask?.currentReportId === null;
  // Old stopped runs still require the runtime's full recovery proof on explicit Continue.
  const toolBudgetReached = currentRun?.error?.code === 'tool_budget_exceeded';
  const legacyStopMayRecover = currentRunStopped && currentRun
    && ((currentRun.status === 'cancelled' && currentRun.error?.code === 'agent_cancelled' && currentRun.cleanup.stopReason === 'user')
      || (currentRun.status === 'failed' && ((toolBudgetReached && currentRun.cleanup.stopReason === 'tool_budget_exceeded')
        || (currentRun.error?.code === 'runtime_shutdown' && currentRun.cleanup.stopReason === 'shutdown')
        || (currentRun.error?.code === 'agent_timeout' && currentRun.cleanup.stopReason === 'timeout'))))
    && Array.isArray(currentRun.cleanup.errors) && currentRun.cleanup.errors.length === 0;
  const sessionUnavailable = currentSession && currentSession.sessionId === currentTask?.sessionId
    && (currentSession.availability === 'unusable' || currentSession.availability === 'history-unavailable');
  const resumeBlocked = props.resumeBlocked || Boolean(sessionUnavailable && !legacyStopMayRecover);
  const canContinue = !!(currentTask?.planConfirmed && plan && (stopped
    || (currentTask.status === 'partial' || currentTask.status === 'failed') && (reportPending || workflow?.steps.some(step =>
      step.status === 'pending' || step.status === 'failed' || step.status === 'interrupted'))));
  const phase = props.stopping ? '正在停止' : stopUncertain ? '停止结果待确认' : observationPending ? '运行状态待确认'
    : resumeBlocked ? '续跑受阻'
    : props.running && currentTask?.status === 'researching' && workflow?.phase === 'synthesizing' ? '整理与审核报告'
      : props.running && currentTask?.status !== 'researching' && currentTask?.status !== 'planning' ? '研究运行中'
        : currentTask ? statusLabel(currentTask.status) : '';
  const phaseTone = phase === '已完成' ? 'success' : phase === '失败' || resumeBlocked ? 'error'
    : ['待确认计划', '正在停止', '已停止', '已中断', '停止结果待确认', '运行状态待确认', '部分完成'].includes(phase) ? 'warning' : 'info';
  const webLooksEnabled = currentTask?.sourcePolicy.web === true;
  const unavailableAction = loading || saving || !props.canRun;
  const actionReason = currentTask?.sourcePolicy.web && webConfigured !== true ? webStatus
    : !props.canRun ? '请检查当前模型和运行服务是否就绪。' : undefined;
  const actionBlocked = unavailableAction || webRunBusy || webLooksEnabled && webConfigured !== true;
  const searchLabel = webConfigured === null ? '检查中' : webConfigured === false ? '尚未配置' : webLooksEnabled ? '已开启' : '已关闭';
  const sourceCounts = { all: sources.length, web: sources.filter(source => source.kind === 'web').length,
    local: sources.filter(source => source.kind !== 'web').length };
  const visibleSources = sources.filter(source => sourceFilter === 'all'
    || (sourceFilter === 'web') === (source.kind === 'web'));
  const coverageCount = visibleReport?.coverage.filter(item => item.status === 'covered').length ?? 0;
  const confidence = visibleReport ? researchReportConfidence(visibleReport) : null;
  const citedLocalSources = new Set(activeDocument?.references.filter(item => item.source.kind !== 'web').map(item => item.source.sourceSnapshotId)).size;
  const citedWebSources = new Set(activeDocument?.references.filter(item => item.source.kind === 'web').map(item => item.source.sourceSnapshotId)).size;
  const failedWebReads = workflow?.steps.filter(step => step.tool === 'read_research_web' && step.status === 'failed') ?? [];
  const workflowModel = currentRun?.config.resolvedModel;
  const actualModel = workflowModel && typeof workflowModel === 'object' && 'model' in workflowModel && typeof workflowModel.model === 'string'
    ? workflowModel.model : '模型未记录';
  const hasWorkflowReceipt = workflow?.steps.some(step => step.runId !== null);

  function stepName(step: ResearchStep, source?: SourceSnapshot) {
    if (source) return source.title;
    if (step.tool === 'search_research_web') return step.input.query;
    if (step.tool === 'read_research_web') return step.input.url;
    const { documentId, artifactId } = step.input;
    return documentId !== null
      ? materialDocuments.find(item => item.documentRef.id === documentId)?.displayName
        ?? sources.find(item => item.documentId === documentId)?.title ?? '已授权的解析文档'
      : materials.find(item => item.artifactId === artifactId)?.title
        ?? sources.find(item => item.kind === 'local' && item.artifactId === artifactId)?.title ?? '已授权的导入资料';
  }

  function sourceKind(source: SourceSnapshot) {
    if (source.kind === 'document') return '本地解析文档';
    if (source.kind === 'local') return '本地导入资料';
    const step = workflow?.steps.find(item => item.sourceSnapshotId === source.sourceSnapshotId);
    if (step?.tool === 'search_research_web') return '网页正文 · 公开搜索';
    if (step?.tool === 'read_research_web') return '网页正文 · 指定网址';
    return '网页来源';
  }

  function sourceDetails(source: SourceSnapshot) {
    return <div className="research-source-meta">
      <p className="research-help">采集时间 <time dateTime={source.fetchedAt}>{researchTime(source.fetchedAt)}</time></p>
      {source.kind === 'web' && <p className="research-help">{source.address}<br />
        {source.publishedAt ? '发布日期 ' + researchTime(source.publishedAt) : '发布日期未知'}</p>}
      {source.truncated && <p className="research-help">这里只保存了来源的部分内容。</p>}
      {source.verificationGap && <p className="research-help">原文已不可用，可继续阅读已保存的报告。</p>}
    </div>;
  }

  function selectView(next: typeof view) {
    viewManual.current = true;
    closeEvidence();
    setView(next);
  }

  function prepareNextPlan(task: ResearchTask) {
    if (!plan) { props.onGenerate(task); return; }
    const instruction = '为同一研究准备下一轮计划。沿用已授权资料，核对拟补充的问题与网页请求，并保存新计划供确认。';
    viewManual.current = false;
    closeEvidence();
    setView('Plan');
    props.onRun(task, [instruction, plan.body.question, plan.body.scope].join('\n\n'),
      { researchId: task.researchId, phase: 'planning', plan: null });
  }

  function mainAction(task: ResearchTask) {
    if (props.running || props.stopping) {
      return <button type="button" className="primary-button" disabled={props.stopping} onClick={props.onStop}>
        {props.stopping ? '正在停止…' : '停止研究'}</button>;
    }
    if (observationPending) return <button type="button" className="primary-button" disabled={loading || saving} onClick={() => void refresh()}>检查运行状态</button>;
    if (confirmationPending && plan) return <button type="button" className="primary-button"
      disabled={actionBlocked||!!planChanges.trim()} title={planChanges.trim()?'先保存计划修改或清空修改意见':actionReason}
      onClick={async()=>{
        const token=generation.current;
        setSaving(true);
        try{
          const latest=need(await window.flowmate.queryResearchTask(task.researchId));
          if(token!==generation.current)return;
          if(latest.researchId!==task.researchId||latest.sessionId!==task.sessionId||latest.currentPlanId!==plan.planId||latest.planConfirmed||latest.status!=='awaiting_confirmation'){
            setError('这版计划已变化，请刷新后核对。');return;
          }
          props.onRun(task, '我确认此研究计划。请在已授权的资料范围和执行限制内开展研究。',
            { researchId: task.researchId, phase: 'researching', plan: { planId: plan.planId, revision: plan.revision } },
            plan.body.execution);
        }catch{if(token===generation.current)setError('无法核对这版计划，请刷新后重试。');}
        finally{setSaving(false);}
      }}>确认并开始</button>;
    if (canContinue && plan) return <button type="button" className="primary-button" disabled={actionBlocked || resumeBlocked} title={actionReason}
      onClick={() => void operate(async () => {
        const token = generation.current;
        const reply = await window.flowmate.queryResearchTask(task.researchId);
        if (token !== generation.current) return;
        const latest = need(reply);
        if (!canResumeResearch(task, latest, plan)) throw Error('研究进度或计划已变化，请刷新后核对。');
        props.onRun(latest, reportPending
          ? '继续已确认的研究计划。先使用已经保存的结论和来源组织正式报告。只补报告缺少的证据，为报告保存和逐句审核预留调用次数。'
          : '继续已确认的研究计划，复用已取得的资料，并完成剩余步骤。',
          { researchId: task.researchId, phase: 'researching', plan: { planId: plan.planId, revision: plan.revision }, continuation: true },
          plan.body.execution);
      })}>继续研究</button>;
    return <button type="button" className="primary-button" disabled={actionBlocked} title={actionReason}
      onClick={() => prepareNextPlan(task)}>{plan ? '重新执行研究' : '生成计划'}</button>;
  }

  function progressCounts(steps: NonNullable<typeof workflow>['steps']) {
    const succeeded = steps.filter(step => step.status === 'succeeded').length;
    const failed = steps.filter(step => step.status === 'failed').length;
    const interrupted = steps.filter(step => step.status === 'interrupted').length;
    return <span className="research-help">计划 {steps.length} · 成功 {succeeded} · 失败 {failed}
      {interrupted > 0 && ` · 中断 ${interrupted}`}</span>;
  }

  function showProgress() {
    selectView('Plan');
    requestAnimationFrame(() => {
      progressSection.current?.scrollIntoView({ block: 'start' });
      progressSection.current?.focus({ preventScroll: true });
    });
  }

  function renderProgress() {
    if (!workflow) return null;
    const succeeded = workflow.steps.filter(step => step.status === 'succeeded').length;
    const hasCurrentReceipt = currentRun && workflow.steps.some(step => step.runId === currentRun.runId);
    const usage = hasCurrentReceipt && (currentRun.tokens.totalTokens !== null ? `${currentRun.tokens.totalTokens.toLocaleString('zh-CN')} Token`
      : currentRun.tokens.outputTokens !== null ? `${currentRun.tokens.outputTokens.toLocaleString('zh-CN')} 输出 Token` : 'Token 未记录');
    return <section className="research-card research-executions" ref={progressSection} tabIndex={-1} aria-label="研究进度">
      <header className="research-section-heading">
        <h3>资料采集记录</h3>{progressCounts(workflow.steps)}
        {hasCurrentReceipt && <small className="research-run-meta">最近一轮 · {actualModel} · {currentRun.durationMs === null ? '耗时未记录'
          : `${(currentRun.durationMs / 1000).toLocaleString('zh-CN', { maximumFractionDigits: 1 })} 秒`} · {usage}</small>}
      </header>
      {workflow.steps.length > 0 && <progress aria-label="已取得的资料进度" value={succeeded} max={workflow.steps.length} />}
      {stepGroups.map(group => {
        const steps = workflow.steps.filter(step => (step.tool === 'read_research_local') === group.local);
        if (!steps.length) return null;
        return <details className="research-step-group" key={group.name} open>
          <summary><strong>{group.name}</strong>{progressCounts(steps)}</summary>
          <div className="research-table-scroll"><table className="research-table">
            <thead><tr><th>步骤或资料</th><th>核对摘要</th><th>来源与采集时间</th><th>状态</th></tr></thead>
            <tbody>{steps.map(step => {
              const source = sources.find(item => item.sourceSnapshotId === step.sourceSnapshotId);
              const explanation = step.status === 'failed' ? stepErrorLabels[step.error?.code ?? ''] ?? '采集失败，步骤未保存来源。'
                : step.status === 'interrupted' ? '在取得确认回执前中断。'
                  : step.status === 'succeeded' ? '来源已保存。' : step.status === 'running' ? '等待采集回执。' : '尚未开始采集。';
              return <tr key={step.id}>
                <th scope="row">{step.sourceSnapshotId === null ? stepName(step, source)
                  : <button type="button" className="text-button research-source-link" onClick={event => {
                    evidenceOpener.current = event.currentTarget;
                    if (step.sourceSnapshotId !== null) void readEvidence(step.sourceSnapshotId);
                  }}>{stepName(step, source)}</button>}</th>
                <td>{explanation}</td>
                <td>{source ? <>{sourceKind(source)} · <time dateTime={source.fetchedAt}>{researchTime(source.fetchedAt)}</time></>
                  : <>{group.local ? '本地资料' : 'Tavily'} · 时间未记录</>}</td>
                <td><span className="research-badge" data-tone={step.status === 'succeeded' ? 'success' : step.status === 'failed' ? 'error'
                  : step.status === 'interrupted' ? 'warning' : undefined}>{statusLabel(step.status)}</span></td>
              </tr>;
            })}</tbody>
          </table></div>
        </details>;
      })}
      <p className="research-help">已取得 {succeeded} 项资料，共 {workflow.steps.length} 项</p>
    </section>;
  }
  function claimContents(claim: Claim) {
    return <><h4>{statusLabel(claim.verification.status)}</h4><p className="research-prose">{claim.text}</p>
      {claim.verification.status === 'error' ? <p>这项依据暂时无法核对。</p>
        : claim.verification.reasons.length > 0 && <ul>{claim.verification.reasons.map((reason, index) => <li key={index}>{reason}</li>)}</ul>}
      {claim.evidence.map((item, index) => <div className="research-claim-evidence" key={index}><p>{statusLabel(item.relation)} · 来源 #{item.ref.sourceSnapshotId}</p>
        <button type="button" className="text-button" onClick={event => {
          if (!showingEvidence) evidenceOpener.current = event.currentTarget;
          void readEvidence(item.ref.sourceSnapshotId, item.ref.locator.start);
        }}>查看原文</button></div>)}</>;
  }
  const catalogOpen = !creating && props.selectedId === null;
  return <section className="page-content research-page" data-catalog={catalogOpen} aria-label="深度研究工作区">
    {catalogOpen && <div className="work-memory-context"><span>深度研究</span><small>桌面端</small></div>}
    <header className="research-heading">
      <div><h1 ref={listHeading} tabIndex={-1}>深度研究</h1>
        {catalogOpen && <p className="research-help">选择工作区资料，确认计划后再采集资料并生成报告。</p>}</div>
      {currentTask ? <div className="research-task-toolbar" aria-label="当前研究操作">
        <select aria-label="研究任务" value={String(currentTask.researchId)} disabled={saving || catalogLoading}
          onChange={event => {
            const selection = event.target.value;
            if (selection === 'catalog') returnToCatalog();
            else { closeEvidence(); props.onSelect(Number(selection)); }
          }}>
          {!tasks.some(item => item.researchId === currentTask.researchId) && <option value={currentTask.researchId}>{currentTask.title}</option>}
          {tasks.map(item => <option key={item.researchId} value={item.researchId}>{item.title}</option>)}
          <option value="catalog">查看研究列表</option>
        </select>
        <label className="research-web-control" title={webStatus || '更改后需生成并确认新计划。'}>
          <input type="checkbox" role="switch" aria-label="网页搜索" aria-describedby={webStatus ? 'research-task-web-status' : undefined}
            checked={webLooksEnabled} disabled={webChangeBlocked || !webLooksEnabled && webConfigured !== true}
            onChange={event => void updateWebAccess(event.target.checked)} />
          <span>网页搜索 · {searchLabel}</span>
        </label>
        {mainAction(currentTask)}
      </div> : <div className="button-row">
        <button ref={newResearchButton} type="button" className="primary-button" disabled={!props.ready || saving || creating} onClick={() => {
          props.onFollowup(); closeEvidence(); setWebEnabled(false); setWebConfigured(null); setMaterialKind('');
          setCreating(true); setError(null); setMessage(null);
        }}><span aria-hidden="true">＋</span> 新建研究</button>
        <button type="button" className="secondary-button" disabled={!props.ready || loading || catalogLoading || saving || creating} onClick={() => {
          if (props.selectedId === null) void readCatalog(); else void refresh();
        }}><span aria-hidden="true">⟳</span> 刷新研究</button>
      </div>}
    </header>
    {props.restoreError && <p role="alert" className="notice bad research-error">{props.restoreError}</p>}
    {resumeBlocked && <p role="alert" className="notice bad research-error">
      {toolBudgetReached && '本轮已达计划的工具调用上限。'}
      无法确认原研究会话可以安全继续。已保存的计划、证据和报告仍可查看。
    </p>}
    {error && !reportFeedback && <p role="alert" className="notice bad research-error">{error}</p>}
    {message && !reportFeedback && <p role="status" className="notice research-feedback">{message}</p>}
    {loading && <p role="status" className="research-loading">正在读取研究…</p>}
    <section className="research-list" aria-label="研究列表" hidden={creating || props.selectedId !== null} aria-busy={catalogLoading}>
      <div className="research-list-tools">
        <input type="search" className="work-memory-search" aria-label="搜索研究" placeholder="搜索研究标题、编号或工作区文档"
          value={catalogQuery} onChange={event => setCatalogQuery(event.target.value)} />
        <select aria-label="研究状态" value={statusFilter} onChange={event => setStatusFilter(event.target.value)}>
        <option value="">全部研究</option>
        {(['planning', 'awaiting_confirmation', 'researching', 'completed', 'partial', 'failed', 'cancelled', 'interrupted'] as const)
          .map(value => <option key={value} value={value}>{statusLabel(value)}</option>)}
      </select></div>
      {(statusFilter || catalogQuery) && taskCursor !== null && <p className="research-help">仅筛选已加载的研究。</p>}
      {catalogLoading && <p role="status">正在读取研究列表…</p>}
      {catalogError && <p role="alert">无法读取研究列表。 <button type="button" className="text-button" onClick={() => void readCatalog(catalogError.before)}>重试</button></p>}
      {!visibleTasks.length && !catalogLoading && !catalogError && <p className="work-memory-empty">{statusFilter || catalogQuery ? '已加载的研究中没有匹配项。' : '还没有研究。点击“新建研究”，写下一个问题即可开始。'}</p>}
      <ul className="research-task-index">{visibleTasks.map(({ item, progress, action }) => <li key={item.researchId}>
        <button type="button" className="research-task" disabled={!props.ready || saving} onClick={event => {
          evidenceOpener.current = null;
          listPosition.current = { button: event.currentTarget, scroll: event.currentTarget.closest('main')?.scrollTop ?? 0 };
          props.onSelect(item.researchId);
        }}><svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6">
          <path d="M12 6Q8 3 2 5v15q6-2 10 1 4-3 10-1V5q-6-2-10 1v15"/></svg>
          <span className="research-index-title"><strong>{item.title}</strong>
            <span className="research-task-state">#{item.researchId}　·　{item.status === 'planning' && !item.currentRunId ? '待规划' : statusLabel(item.status)}　·　{progress}</span>
          </span>
          <time dateTime={item.updatedAt}>{new Date(item.updatedAt).toLocaleDateString('zh-CN')}</time>
          <span className="research-index-action">{action} ›</span></button>
      </li>)}</ul>
      {taskCursor !== null && <button type="button" className="secondary-button" disabled={catalogLoading} onClick={() => void readCatalog(taskCursor)}>加载更早研究</button>}
    </section>
    {creating && <form className="research-create" onSubmit={event => { event.preventDefault(); void create(); }}>
      <div className="research-form-body">
        <label className="field"><span>研究问题</span><textarea ref={questionInput} required maxLength={16000} placeholder="例如：根据团队政策，比较三种部署方案。" value={question} onChange={event => setQuestion(event.target.value)} /></label>
        <details className="research-scope"><summary>范围与限制 <span>可选</span></summary><label className="field"><span>研究范围与限制</span><textarea maxLength={16000} placeholder="例如：部署环境、费用限制、必需能力…" value={scope} onChange={event => setScope(event.target.value)} /></label></details>
        <section className="research-materials" aria-label="研究资料">
          <div className="research-materials-head"><h3>研究资料</h3><span className="research-badge">{artifactIds.length + documentIds.length} 份已选</span></div>
          <label className="field"><span>资料类型</span><select value={materialKind} onChange={event => setMaterialKind(event.target.value)}>
            <option value="">全部资料</option><option value="imported">导入的文本</option><option value="document">已解析文档</option>
          </select></label>
          <label className="secondary-button research-import"><span aria-hidden="true">＋</span> 导入文本或 Markdown
            <input type="file" aria-label="导入文本或 Markdown" accept=".txt,.md,.markdown,text/plain,text/markdown" disabled={saving} onChange={event => {
              const file = event.target.files?.[0]; event.target.value = ''; if (!file) return;
              void operate(async () => { if (file.size > 2_000_000) throw new Error('请选择不超过 2 MB 的 UTF-8 文本文件。');
                const bytes = await file.arrayBuffer();
                let text: string;
                try { text = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes); }
                catch { throw new Error('无法读取这份文件，请使用 UTF-8 文本。'); }
                const material = need(await window.flowmate.importResearchMaterial({ title: file.name, format: /\.(md|markdown)$/i.test(file.name) ? 'markdown' : 'text', text }));
                setMaterials(items => [material, ...items.filter(item => item.artifactId !== material.artifactId)]); setArtifactIds(ids => [...new Set([...ids, material.artifactId])]);
              });
            }} />
          </label>
          <div className="research-material-list">
            {!materials.length && !materialDocuments.length && <p className="research-material-empty">导入文件以添加研究资料。</p>}
            {materialKind !== 'document' && materials.map(item => <label className="research-material" key={item.artifactId}><input type="checkbox" disabled={saving || !!item.verificationGap} checked={artifactIds.includes(item.artifactId)} onChange={() => setArtifactIds(toggle(artifactIds, item.artifactId))} /><span><strong>{item.title}</strong><small>{item.format === 'markdown' ? 'Markdown' : '文本'}{item.verificationGap ? ' · 原始资料不可用，请重新导入。' : ''}</small></span></label>)}
            {materialKind !== 'document' && materialCursor && <button type="button" className="text-button" disabled={saving} onClick={() => void operate(async () => { const page = need(await window.flowmate.listResearchMaterials({ beforeId: materialCursor, limit: 30 })); setMaterials(items => [...items, ...page.items.filter(item => !items.some(saved => saved.artifactId === item.artifactId))]); setMaterialCursor(page.nextBeforeId); })}>加载更多导入资料</button>}
            {materialKind !== 'imported' && materialDocuments.map(item => <label className="research-material" key={item.documentRef.id}><input type="checkbox" disabled={saving} checked={documentIds.includes(item.documentRef.id)} onChange={() => setDocumentIds(toggle(documentIds, item.documentRef.id))} /><span><strong>{item.displayName}</strong><small>已解析文档</small></span></label>)}
            {materialKind !== 'imported' && documentCursor !== null && <button type="button" className="text-button" disabled={saving}
              onClick={() => void readFormDocuments(documentCursor)}>加载更多文档</button>}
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
      <footer className="research-form-actions"><div className="button-row"><button type="button" className="secondary-button" disabled={saving} onClick={() => { setCreating(false); setError(null); requestAnimationFrame(() => newResearchButton.current?.focus()); }}>取消</button><button className="primary-button" type="submit" disabled={!props.ready || !question.trim() || saving || webEnabled && webConfigured !== true}>创建研究</button></div></footer>
    </form>}
    {!creating && props.selectedId !== null && <section className="research-detail" aria-label="研究详情" aria-busy={loading}>
        {!currentTask && <button type="button" className="text-button" disabled={saving} onClick={returnToCatalog}>返回研究列表</button>}
        {currentTask && <>
          <header className="research-detail-heading">
            <div>
              <div className="research-title-line"><h2 ref={detailHeading} tabIndex={-1}>{currentTask.title}</h2>
                <span className="research-badge" data-tone={phaseTone}>{phase}</span></div>
              <p className="research-help">研究 #{currentTask.researchId} · {plan && `计划第 ${plan.revision} 版 · `}{localCount(currentTask.sourcePolicy)} 份本地资料 · 网页搜索{webLooksEnabled ? '已开启' : '已关闭'}</p>
            </div>
            <div className="button-row research-detail-links">
              <button type="button" className="text-button" disabled={saving} onClick={returnToCatalog}>返回研究列表</button>
              <button type="button" className="text-button" disabled={loading || saving} onClick={() => {
                closeEvidence(); setDocumentRetry(value => value + 1); void refresh(); void readCatalog();
              }}>刷新研究</button>
              <button ref={newResearchButton} type="button" className="text-button" disabled={!props.ready || saving} onClick={() => {
                props.onFollowup(); closeEvidence(); setWebEnabled(false); setWebConfigured(null); setMaterialKind('');
                setCreating(true); setError(null); setMessage(null);
              }}>新建研究</button>
            </div>
          </header>
          {webStatus && <p id="research-task-web-status" className="research-help">{webStatus}</p>}
          {observationPending && <p className="notice info">{stopUncertain ? '还没有确认本轮已经停止。可查看已保存的资料和报告。'
            : '无法确认最近一轮已经结束。检查运行状态后再开始新的操作。'}</p>}
          {!observationPending && stopped && !resumeBlocked && <p className="notice info">{canContinue
            ? '最近一轮已结束。继续时会沿用已确认的计划，并重新校验会话和资料权限。'
            : '最近一轮已结束。生成新计划后可再次研究。'}</p>}
          <div className="research-tabs" role="tablist" aria-label="研究视图">{taskTabs.map((name, index) => <button type="button" key={name}
            id={`research-tab-${name}`} role="tab" aria-controls="research-tab-content" aria-selected={view === name} tabIndex={view === name ? 0 : -1}
            onClick={() => selectView(name)} onKeyDown={event => {
              const step = event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowRight' ? 1 : 0;
              if (!step) return;
              event.preventDefault();
              const next = taskTabs[(index + step + taskTabs.length) % taskTabs.length]!;
              selectView(next);
              event.currentTarget.parentElement?.querySelector<HTMLButtonElement>(`#research-tab-${next}`)?.focus();
            }}>{statusLabel(name)}</button>)}</div>
           <div id="research-tab-content" role="tabpanel" aria-labelledby={`research-tab-${view}`} tabIndex={0}>
          {view !== 'Evidence' && workflow && (currentTask.planConfirmed || hasWorkflowReceipt) && renderProgress()}
          {view === 'Plan' && (plan ? <div className="research-plan">
            <section className="research-card">
              <header className="research-section-heading">
                <h3>研究计划</h3><span className="research-badge" data-tone="info">第 {plan.revision} 版</span>
                {confirmationPending && <span className="research-badge" data-tone="warning">待确认</span>}
              </header>
              <p className="research-prose">{plan.body.question}</p>
              <div className="research-plan-facts">
                <strong>资料范围</strong><div>{localCount(plan.body.sourcePolicy)} 份本地资料 · {plan.body.sourcePolicy.web ? '允许网页搜索' : '仅使用本地资料'}
                  {plan.body.scope && <p className="research-prose">{plan.body.scope}</p>}</div>
                <strong>执行限制</strong><span>模型调用最多 {plan.body.execution.budget.maxModelCalls} 次 · 工具调用最多 {plan.body.execution.budget.maxToolCalls} 次
                  · 整轮最长 {plan.body.execution.timeoutMs / 1000} 秒 · 单次工具最长 {plan.body.execution.budget.toolTimeoutMs / 1000} 秒</span>
                <strong>停止条件</strong><ul>{plan.body.stopConditions.map((text, index) => <li key={index}>{text}</li>)}</ul>
              </div>
              {confirmationPending && planSteps && planSteps.length>1 && <details>
                <summary>调整步骤顺序 · 计划版本 {plan.revision}</summary>
                <StepOrder key={plan.planId} steps={planSteps.map(step=>step.id+' · '+stepName(step))} disabled={actionBlocked}
                  change={steps=>setPlanChanges('按以下顺序重新制定计划，保留已授权范围。\n'+steps.join('\n'))}/>
              </details>}
              {confirmationPending && <div className="research-plan-edit">
                <label className="field"><span>计划修改</span><textarea rows={2} maxLength={16000} placeholder="说明确认前需要调整什么…" value={planChanges} onChange={event => setPlanChanges(event.target.value)} /></label>
                <button type="button" className="secondary-button" disabled={actionBlocked || !planChanges.trim()} title={actionReason}
                  onClick={() => props.onRun(currentTask, planChanges, { researchId: currentTask.researchId, phase: 'planning', plan: null })}>修改计划</button>
              </div>}
            </section>
            <section className="research-card">
              <header className="research-section-heading"><h3>采集步骤</h3>
                {planSteps && <small>计划 {planSteps.length} · 本地 {localSteps?.length} · 网页 {webSteps?.length}</small>}</header>
              {planSteps === undefined ? <p className="research-help">没有可展示的步骤记录。</p> :
                stepGroups.map(group => {
                  const steps = group.local ? localSteps : webSteps;
                  if (!steps?.length) return null;
                  return <details className="research-step-group" key={group.name} open>
                    <summary><strong>{group.name}</strong><span>{steps.length} 项</span></summary>
                    <ol className="research-step-list">{steps.map(step => <li key={step.id}>
                      <div><strong>{stepName(step)}</strong><small>{step.tool === 'read_research_local' ? '读取本地资料'
                        : step.tool === 'search_research_web' ? '搜索公开网页' : '读取公开网页'}</small></div>
                      <span>{step.questionIds.map(questionText).filter(Boolean).join(' · ')}</span>
                    </li>)}</ol>
                  </details>;
                })}
              {planSteps?.length === 0 && <p className="research-help">这版计划没有采集步骤。</p>}
              {confirmationPending && <p className="research-help">确认本计划后开始采集。</p>}
            </section>
            <section className="research-card">
              <h3>将发送给 Tavily 的网页请求</h3>
              {webSteps?.length ? <ul className="research-web-requests">{webSteps.map(step =>
                <li key={step.id} className="research-prose">{step.tool === 'search_research_web'
                  ? <><strong>搜索词</strong><span>{step.input.query}<small>{step.input.timeRange ? '最近' + dateRange[step.input.timeRange] : '不限发布日期'} · 第 {step.input.rank ?? 1} 条结果</small></span></>
                  : <><strong>公开网址</strong><span>{step.input.url}</span></>}</li>)}</ul>
                : <p className="research-help">{plan.body.sourcePolicy.web ? '这版计划没有可展示的网页请求记录。'
                  : '这版计划只使用已选的本地资料。'}</p>}
            </section>
            <details className="research-card research-question-details">
              <summary>研究问题与证据要求</summary>
              {plan.body.dimensions.map(dimension => <section className="research-dimension" key={dimension.id}><h4>{dimension.title}</h4>
                {dimension.questions.map(item => <div key={item.id}><p>{item.question}</p>
                  <ul>{item.evidenceNeeded.map((text, index) => <li key={index}>{text}</li>)}</ul></div>)}</section>)}
            </details>
          </div> : <section className="research-card research-empty"><h3>还没有研究计划</h3>
            <p className="research-help">生成计划后，可核对采集步骤、资料范围和停止条件。</p></section>)}
          {view === 'Evidence' && <div className="research-evidence">
            <section className="research-card">
              <header className="research-section-heading"><h3>已保存的来源</h3>
                <small>{sourceCursor === null ? '共 ' : '已加载 '}{sourceCounts.all} 条 · 本地 {sourceCounts.local} · 网页 {sourceCounts.web}</small>
              </header>
              <div className="research-source-filters" aria-label="筛选来源">
                {([{ id: 'all', text: '全部' }, { id: 'local', text: '本地' }, { id: 'web', text: '网页' }] as const).map(filter =>
                  <button className="research-filter" type="button" key={filter.id} aria-pressed={sourceFilter === filter.id}
                    onClick={() => setSourceFilter(filter.id)}>{filter.text} {sourceCounts[filter.id]}</button>)}
              </div>
              {visibleSources.length > 0 ? <div className="research-table-scroll"><table className="research-table research-source-table">
                <thead><tr><th>来源名称</th><th>类型</th><th>采集时间</th><th>原文</th></tr></thead>
                <tbody>{visibleSources.map(source => {
                  const selected = selectedSourceId === source.sourceSnapshotId && showingEvidence;
                  return <tr key={source.sourceSnapshotId} data-selected={selected || undefined}>
                    <th scope="row">{source.title}
                      {source.verificationGap && <small>旧版原文不可用</small>}
                      {source.truncated && <small>仅保存部分内容</small>}</th>
                    <td>{sourceKind(source)}</td>
                    <td><time dateTime={source.fetchedAt}>{researchTime(source.fetchedAt)}</time></td>
                    <td><button type="button" className="text-button research-source-link" aria-expanded={selected} onClick={event => {
                      evidenceOpener.current = event.currentTarget; void readEvidence(source.sourceSnapshotId);
                    }}>{selected ? '正在查看' : '查看原文'}</button></td>
                  </tr>;
                })}</tbody>
              </table></div> : <p className="research-help">{sources.length ? '当前已加载的来源无匹配项。' : '还没有保存来源。'}</p>}
              {sourceCursor && <button type="button" className="secondary-button" disabled={saving} onClick={() => void operate(async () => {
                const researchId = currentTask.researchId, token = generation.current;
                const page = need(await window.flowmate.listResearchSources({ researchId, beforeId: sourceCursor, limit: 30 }));
                if (token !== generation.current || page.items.some(source => source.researchId !== researchId)) return;
                setSources(items => [...items, ...page.items.filter(next => !items.some(item => item.sourceSnapshotId === next.sourceSnapshotId))]);
                setSourceCursor(page.nextBeforeId);
              })}>加载更多来源</button>}
              {failedWebReads.length > 0 && <p className="research-gap-note">{failedWebReads.length} 项网页正文未取得。
                <button className="text-button" type="button" onClick={showProgress}>查看采集记录</button></p>}
            </section>
            <section className="research-card">
              <header className="research-section-heading"><h3>结论依据</h3><small>核对支持、反驳与待复核的证据</small></header>
              {claims.length === 0 && <p className="research-help">当前计划没有保存的结论依据。</p>}
              {claims.map(claim => <details className="research-claim" key={claim.claimId}>
                <summary><span>{claim.text}</span><span className="research-badge" data-tone={claim.verification.status === 'supported' ? 'success'
                  : claim.verification.status === 'conflicted' || claim.verification.status === 'refuted' ? 'error' : 'warning'}>
                  {statusLabel(claim.verification.status)}</span></summary>{claimContents(claim)}
              </details>)}
              {claimCursor && plan && <button type="button" className="text-button" disabled={saving} onClick={() => void operate(async () => {
                const researchId = currentTask.researchId, token = generation.current;
                const page = need(await window.flowmate.listResearchClaims({ researchId, planId: plan.planId, beforeId: claimCursor, limit: 30 }));
                if (token !== generation.current || page.items.some(item => item.researchId !== researchId || item.planId !== plan.planId)) return;
                setClaims(items => [...items, ...page.items.filter(next => !items.some(item => item.claimId === next.claimId))]);
                setClaimCursor(page.nextBeforeId);
              })}>更多结论依据</button>}
            </section>
          </div>}
          {view === 'Report' && (visibleReport ? <article className="research-report research-card">
            <div className="research-report-toolbar" aria-label="报告操作">
              <div className="research-report-facts">
                <span className="research-badge" data-tone={visibleReport.completeness === 'full' ? 'success' : 'warning'}>
                  {visibleReport.completeness === 'full' ? '完整报告' : '部分报告'}</span>
                <span className="research-badge" data-tone="info">{activeDocument
                  ? [citedLocalSources > 0 && '本地 ' + citedLocalSources, citedWebSources > 0 && '网页 ' + citedWebSources]
                    .filter(Boolean).join(' · ') || '无引用来源'
                  : '引用来源未核对'}</span>
                {confidence && <div className="research-confidence"><span>置信度 <strong data-level={confidence.level}>{confidenceLabels[confidence.level]}</strong></span>
                  <small>{confidence.reason}</small></div>}
                <strong className="research-coverage-total">覆盖 {coverageCount}/{visibleReport.coverage.length} 个问题</strong>
              </div>
              <div className="research-export-action">
                <select aria-label="已保存的报告" disabled={saving} value={visibleReport.reportId} onChange={event => {
                  const next = reports.find(item => item.reportId === Number(event.target.value));
                  if (next) { reportManual.current = next.reportId !== latestReport?.reportId; closeEvidence(); setReport(next); setMessage(null); setError(null); }
                }}>{reports.map(item => <option key={item.reportId} value={item.reportId}>{researchTime(item.createdAt)} · 计划第 {item.revision} 版 ·
                  {item.completeness === 'full' ? ' 完整报告' : ' 部分报告'}{item.reportId === latestReport?.reportId ? ' · 最新' : ''}</option>)}</select>
                <select aria-label="导出格式" value={format} onChange={event => setFormat(event.target.value === 'pdf' ? 'pdf' : 'markdown')}>
                  <option value="markdown">Markdown</option><option value="pdf" disabled={!visibleReport.cited}>PDF</option>
                </select>
                <button type="button" className="secondary-button" disabled={saving || !props.ready} onClick={() => void operate(async () => {
                  const result = need(await window.flowmate.saveResearchExport({ researchId: currentTask.researchId, reportId: visibleReport.reportId, format }));
                  setMessage(result.cancelled ? '已取消导出，报告仍保留在这里。' : '已导出报告' + (result.destinationPath ? '：' + result.destinationPath : '。'));
                })}>导出报告</button>
              </div>
              {error && <p role="alert" className="notice bad research-error">{error}</p>}
              {message && <p role="status" className="notice research-feedback">{message}</p>}
            </div>
            {reportCursor && <button type="button" className="text-button" disabled={saving} onClick={() => void operate(async () => {
              const researchId = currentTask.researchId, token = generation.current;
              const page = need(await window.flowmate.listResearchReports({ researchId, beforeId: reportCursor, limit: 100 }));
              if (token !== generation.current || page.items.some(item => item.researchId !== researchId)) return;
              setReports(items => [...items, ...page.items.filter(next => !items.some(item => item.reportId === next.reportId))]);
              setReportCursor(page.nextBeforeId);
            })}>更多报告</button>}
            {latestReport && latestReport.reportId !== visibleReport.reportId && <p className="research-help">正在查看历史报告。 <button type="button"
              className="text-button" disabled={saving} onClick={() => { reportManual.current = false; closeEvidence(); setReport(latestReport); setMessage(null); setError(null); }}>查看最新报告</button></p>}
            <div className="research-report-body">
              <header className="research-report-heading"><h3>研究摘要</h3><small>保存于 {researchTime(visibleReport.createdAt)}</small></header>
              {visibleReport.cited && !activeDocument && <p role={documentError ? 'alert' : 'status'}>{documentError ?? '正在读取引用…'}
                {documentError && <button type="button" className="text-button" onClick={() => setDocumentRetry(value => value + 1)}>重试读取引用</button>}</p>}
              {visibleReport.answer ? <p className="research-prose research-answer">{visibleReport.cited ? renderSentences(visibleReport.cited.answer) : visibleReport.answer}</p>
                : <p className="research-help">这版报告没有摘要结论。</p>}
              <div className="research-report-scope"><strong>研究范围</strong><span>{activeReportPlan?.body.scope ?? '该版计划的范围详情暂不可用。'}</span></div>
              <div className="research-report-highlights">
                <section data-tone="success"><h4>已核实的结论</h4>
                  <p>{visibleReport.semanticReview?.status === 'verified' ? '已通过逐句证据审核，详细结论和引用见下方正文。'
                    : visibleReport.semanticReview?.status === 'no_findings' ? '这版报告没有通过审核的结论。' : '这版报告没有可展示的逐句审核结果。'}</p>
                </section>
                {([{ title: '差异与冲突', items: visibleReport.conflicts, empty: '这版报告未记录证据冲突。', tone: 'error' },
                  { title: '待复核事项', items: visibleReport.unresolvedQuestions, empty: '这版报告未记录待复核事项。', tone: 'info' },
                  { title: '限制与资料缺口', items: visibleReport.limitations, empty: '这版报告未记录额外限制。', tone: 'warning' }]).map(section =>
                  <section key={section.title} data-tone={section.tone}><h4>{section.title}</h4>
                    {section.items.length > 0 ? <ul>{section.items.map((text, index) => <li key={index}>{text}</li>)}</ul> : <p>{section.empty}</p>}
                  </section>)}
              </div>
              {visibleReport.sections.map((section, index) => <section className="research-report-section" key={index}>
                <h4>{section.title}</h4><p className="research-prose">{visibleReport.cited ? renderSentences(visibleReport.cited.sections[index]!.sentences) : section.text}</p>
                {!visibleReport.cited && <div className="research-citations">
                  {section.claimIds.map(id => <button type="button" className="text-button" key={id} onClick={event => {
                    evidenceOpener.current = event.currentTarget; void readClaim(id, visibleReport.planId);
                  }}>查看依据</button>)}</div>}
              </section>)}
              {visibleReport.coverage.length > 0 && <details className="research-coverage-details"><summary>问题覆盖情况</summary>
                <ul className="research-coverage">{visibleReport.coverage.map((row, index) => <li key={row.questionId}>
                  <strong>{activeReportPlan?.body.dimensions.flatMap(dimension => dimension.questions).find(item => item.id === row.questionId)?.question
                    ?? '第 ' + (index + 1) + ' 个问题'}</strong>
                  <span className="research-badge" data-tone={row.status === 'covered' ? 'success' : 'warning'}>{statusLabel(row.status)}</span><p>{row.reason}</p></li>)}</ul>
              </details>}
              {activeDocument && activeDocument.references.length > 0 && <section className="research-report-section"><h4>引用来源</h4>
                <ul className="research-reference-list">{activeDocument.references.map(item => <li key={item.number}>
                  {renderCitation(item)} {item.source.title} <small>· {sourceKind(item.source)}
                    {item.source.kind === 'web' && (item.source.publishedAt ? ' · 发布于 ' + researchTime(item.source.publishedAt) : ' · 发布日期未知')}</small>
                </li>)}</ul>
              </section>}
              {!visibleReport.cited && <p className="research-help">此旧报告使用章节引用。导出格式为 Markdown。</p>}
              <footer className="research-report-footer"><button type="button" className="secondary-button" onClick={() => props.onFocusAssistant(currentTask)}>在研究会话中提问</button></footer>
            </div>
          </article> : <section className="research-card research-empty"><h3>暂无报告</h3><p>研究结果保存后会显示在这里。已有资料可在「证据」查看。</p></section>)}
        </div></>}
    </section>}
    {props.sidebar && createPortal(<section className="research-followup" aria-label="研究跟进">
      {showingEvidence && currentTask ? <div className="research-card research-inspector">
        <div className="research-section-heading"><h2>来源检查器</h2>
          <button type="button" className="text-button" onClick={() => closeEvidence(true)}>返回研究跟进</button></div>
        {reference && evidence && renderReference(reference, evidence.excerpt.quote)}
        {evidenceLoading && <p role="status">正在读取保存的资料…</p>}
        {evidenceError && <section ref={referencePanel} tabIndex={-1}><p role="alert">{evidenceError}</p></section>}
        {evidence && !reference && <section ref={referencePanel} tabIndex={-1} aria-label="保存的原文">
          <h3>{evidence.source.title}</h3>
          <span className="research-badge" data-tone="success">{sourceKind(evidence.source)}</span>
          {sourceDetails(evidence.source)}
          <h4>绑定原文</h4>
          <blockquote className="research-prose">{evidence.excerpt.quote}</blockquote>
          {view === 'Evidence' && claims.some(claim => claim.evidence.some(item => item.ref.sourceSnapshotId === evidence.source.sourceSnapshotId)) &&
            <section className="research-source-claims"><h4>相关结论</h4>
              {claims.flatMap(claim => {
                const matches = claim.evidence.filter(item => item.ref.sourceSnapshotId === evidence.source.sourceSnapshotId);
                return matches.length ? [<p key={claim.claimId}>{[...new Set(matches.map(item => statusLabel(item.relation)))].join('、')}：{claim.text}</p>] : [];
              })}
            </section>}
          <div className="button-row">
            {evidence.nextOffset !== null && <button type="button" className="secondary-button" onClick={() => {
              if (evidence.nextOffset !== null) void readEvidence(evidence.source.sourceSnapshotId, evidence.nextOffset);
            }}>查看下一段</button>}
            {evidence.source.kind === 'web' && <button type="button" className="text-button" onClick={() => void openWebSource(evidence.source)}>打开网页</button>}
          </div>
        </section>}
        {inspectedClaim && <section ref={referencePanel} tabIndex={-1}>{claimContents(inspectedClaim)}</section>}
      </div> : <div className="research-card research-next">
        <header className="research-section-heading"><h2>{currentTask ? '下一步' : '研究跟进'}</h2>
          {currentTask && <span className="research-badge" data-tone={phaseTone}>{phase}</span>}</header>
        {creating && <p>填写研究问题并选择所需资料。</p>}
        {creating && props.running && <button type="button" className="secondary-button" disabled={props.stopping} onClick={props.onStop}>
          {props.stopping ? '正在停止…' : '停止研究'}
        </button>}
        {!currentTask && !creating && <p>{loading ? '正在读取当前研究。' : '选择一项研究查看进度与证据。'}</p>}
        {currentTask && <>
          <p className="research-help">{currentTask.title}</p>
          <h3>{observationPending ? '检查本轮运行状态' : confirmationPending ? '核对采集范围'
            : props.running || props.stopping ? '查看当前进度' : resumeBlocked ? '查看已保存的资料'
              : canContinue ? reportPending ? '完成研究报告' : '核对尚未完成的步骤'
              : visibleReport ? '查看报告和来源' : '准备研究计划'}</h3>
          <p className="research-help">{observationPending ? '已保存的资料和报告可以继续查看。'
            : confirmationPending ? '请核对本地资料和发送给 Tavily 的公开请求。'
              : props.running || props.stopping ? '采集记录会跟随已保存的步骤回执更新。'
                : resumeBlocked ? '当前会话的续跑校验未通过。'
                : canContinue ? '继续时沿用已确认的计划和已有来源。'
                  : visibleReport ? '打开证据或报告中的引用可查看保存的原文。' : '生成计划后核对资料范围和执行限制。'}</p>
          <dl className="research-next-facts">
            <dt>已选本地资料</dt><dd>{localCount(currentTask.sourcePolicy)} 份</dd>
            <dt>公开搜索或提取</dt><dd>{webSteps ? webSteps.length + ' 项' : '未记录'}</dd>
            <dt>采集状态</dt><dd>{confirmationPending ? '尚未开始采集' : phase}</dd>
            {visibleReport && <><dt>当前报告覆盖</dt><dd>{coverageCount}/{visibleReport.coverage.length} 个问题</dd></>}
          </dl>
          {visibleReport && visibleReport.unresolvedQuestions.length > 0 && <p className="research-help">这版报告有 {visibleReport.unresolvedQuestions.length} 项待复核。</p>}
        </>}
      </div>}
    </section>, props.sidebar)}
  </section>;
}
