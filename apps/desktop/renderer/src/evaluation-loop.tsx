import { useEffect, useRef, useState } from 'react';
import { EvaluationCandidateRecordSchema, EvaluationWorkflowRequestSchema, isWorkflowReadOnly, type WorkflowRecordReference,
  type EvaluationWorkflowRequest as Request, type EvaluationWorkflowResult as Response } from '../../../../packages/contracts/src/evaluation-workflow.ts';
import { experimentMetricDeltaSchema } from '../../../../packages/contracts/src/evaluation-baseline.ts';
import { z } from 'zod';

type Settings = Extract<Response, { action: 'settings.get' | 'settings.save' }>['data'];
type Trace = Extract<Response, { action: 'trace.show' }>['data']['trace'];
type Candidate = Extract<Response, { action: 'candidate.show' | 'candidate.edit' }>['data']['candidate'];
type FullCandidate = z.infer<typeof EvaluationCandidateRecordSchema>;
type ListPage = NonNullable<Extract<Response, { action: 'trace.list' }>['data']['page']>;
type RecordIdentity = Pick<WorkflowRecordReference, 'kind' | 'id' | 'part' | 'experimentId'>;
type Experiment = Extract<Response, { action: 'experiment.show' | 'experiment.run' }>['data']['experiment'];
export type EvaluationTraceTarget = { runId: number; sessionId: number | null };
const json = (value: unknown) => JSON.stringify(value, null, 2);
const sections = { traces: '会话样本', candidates: '候选用例', experiments: '对比实验' };
const sourceNames: Record<string, string> = { chats: '会话', invoices: '发票', research: '深度研究', evaluation: '评测' };
const states: Record<string, string> = { complete: '已完成', completed: '已完成', running: '运行中', pending: '待处理',
  blocked: '受阻', stopped: '已停止', failed: '失败', draft: '草稿', validated: '已验证', pass: '通过', fail: '未通过',
  cancelled: '已取消', timeout: '超时', unknown: '结果待确认', error: '出错', 'not-started': '未运行', PASS: '通过', FAIL: '未通过',
  ERROR: '评分失败', UNJUDGEABLE: '无法评分', NOT_RUN: '未运行' };
const kindNames = { gold: '参考用例', bad: '问题用例', regression: '回归用例' };
const stateText = (state: string) => states[state] ?? '状态待确认';
const scoringRecord = z.object({ runId: z.string(), revisionId: z.string(), status: z.string(),
  selectedTrials: z.number(), completedTrials: z.number(), blockedTrials: z.number() });
const reviewedTrials = z.object({ revisionId: z.string(), executionId: z.string(), trials: z.array(z.object({ status: z.string() })) });
const comparisonRecord = z.object({ status: z.enum(['comparable', 'blocked']), metrics: z.array(experimentMetricDeltaSchema),
  reasons: z.array(z.unknown()) });

function comparisonSummary(value: unknown): string {
  const comparison = comparisonRecord.safeParse(value);
  if (!comparison.success) return '暂无法读取对比结果。';
  if (comparison.data.status === 'blocked') return `暂不可比较，有 ${comparison.data.reasons.length} 项条件待核对。`;
  const totals = { improved: 0, declined: 0, unchanged: 0, missing: 0 };
  for (const metric of comparison.data.metrics) {
    if (!metric.applicable) continue;
    if (metric.delta === null) totals.missing++;
    else if (metric.delta === 0) totals.unchanged++;
    else if (metric.direction === 'up' ? metric.delta > 0 : metric.delta < 0) totals.improved++;
    else totals.declined++;
  }
  return `改善 ${totals.improved} 项，下降 ${totals.declined} 项，持平 ${totals.unchanged} 项，证据不足 ${totals.missing} 项。`;
}

const operationError = (error: unknown) => error instanceof Error && /[\u4e00-\u9fff]/u.test(error.message)
  ? error.message : '操作结果暂无法确认，请检查设置或原记录。';
const uuid = () => crypto.randomUUID();
const editable = (candidate: FullCandidate) => Object.fromEntries(['case', 'gold', 'review', 'scenario', 'bindings', 'controls',
  'controlBindings', 'reason', 'sourceLabels', 'reuseCaseId', 'reviseCase'].filter(key => Object.hasOwn(candidate, key)).map(key => [key, Reflect.get(candidate, key)]));
function parseObject(text: string): Record<string, unknown> {
  const value: unknown = JSON.parse(text);
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw Error('请输入有效的 JSON 对象。');
  return value as Record<string, unknown>;
}
function originalRead(request: Request): Request {
  switch (request.action) {
    case 'settings.save': return { action: 'settings.get' };
    case 'candidate.edit': case 'candidate.validate': return { action: 'candidate.show', candidateId: request.candidateId };
    case 'experiment.run': return { action: 'experiment.show', experimentId: String(request.plan.id) };
    case 'baseline.create': return { action: 'baseline.list' };
    case 'gate.check': case 'experiment.compare': return { action: 'experiment.show', experimentId: request.experimentId };
    case 'score.retry': case 'score.upload': return { action: 'score.list', runId: request.runId };
    default: return request;
  }
}

export function EvaluationLoop({ blocked, traceTarget, productRoot, onOpenActivity, onOpenExecution }: { blocked: boolean; traceTarget?: EvaluationTraceTarget | null; productRoot?: string;
  onOpenActivity?(runId: number, sessionId: number | null): void; onOpenExecution?(executionId: string): void }) {
  const [view, setView] = useState<'traces' | 'candidates' | 'experiments'>('traces');
  const [settings, setSettings] = useState<Settings | null>(null), [switches, setSwitches] = useState({ capture: false, upload: false, mining: false });
  const [message, setMessage] = useState(''), [result, setResult] = useState<Response | null>(null), [busy, setBusy] = useState('');
  const [unknown, setUnknown] = useState<Request | null>(null), writeGate = useRef(false), mounted = useRef(true);
  const [traces, setTraces] = useState<Trace[]>([]), [trace, setTrace] = useState<Trace | null>(null);
  const [tracePage, setTracePage] = useState<{ page: ListPage; viewId: string } | null>(null), [candidatePage, setCandidatePage] = useState<typeof tracePage>(null);
  const [traceFilter, setTraceFilter] = useState<Extract<Request, { action: 'trace.list' }>['source']>();
  const [platformSnapshot, setPlatformSnapshot] = useState<Extract<Response, { action: 'trace.show' }>['data']['platformSnapshot']>(null);
  const [entry, setEntry] = useState(''), [status, setStatus] = useState(''), [remoteId, setRemoteId] = useState('');
  const [from, setFrom] = useState(() => new Date(Date.now() - 3_600_000).toISOString()), [to, setTo] = useState(() => new Date().toISOString());
  const [kind, setKind] = useState<'gold' | 'bad' | 'regression'>('bad');
  const [candidates, setCandidates] = useState<Candidate[]>([]), [candidate, setCandidate] = useState<Candidate | null>(null);
  const [patch, setPatch] = useState('{}'), [replay, setReplay] = useState(false);
  const [fullCandidate, setFullCandidate] = useState<FullCandidate | null>(null), [editorLoading, setEditorLoading] = useState(false);
  const [editSection, setEditSection] = useState('case');
  const recordGeneration = useRef(0);
  const [recordError, setRecordError] = useState('');
  const [reviewer, setReviewer] = useState(''), [note, setNote] = useState(''), [verdict, setVerdict] = useState<'approve' | 'reject' | 'needs-work'>('needs-work');
  const [traceVerdict, setTraceVerdict] = useState<'good' | 'bad'>('bad');
  const [benchmark, setBenchmark] = useState(''), [approval, setApproval] = useState(''), [smokeIds, setSmokeIds] = useState('');
  const [plan, setPlan] = useState(() => json({ id: 'model-comparison-' + uuid(), benchmark: { id: 'baseline', revision: 1, selection: 'smoke' },
    repeats: 1, environment: 'development', axes: ['model'], control: { id: 'sol', model: { model: 'gpt-6.1-sol',
      api: 'openai-completions', baseUrl: 'http://127.0.0.1:8767/v1', reasoning: 'max' } }, candidates: [{ id: 'luna', model: {
      model: 'gpt-6-luna', api: 'openai-completions', baseUrl: 'http://127.0.0.1:8767/v1', reasoning: 'max' } }] }));
  const [previewedPlan, setPreviewedPlan] = useState<string | null>(null), [experiments, setExperiments] = useState<Experiment[]>([]);
  const [experiment, setExperiment] = useState<Experiment | null>(null), [experimentId, setExperimentId] = useState('');
  const [armId, setArmId] = useState('luna'), [baselineId, setBaselineId] = useState(''), [fullRelease, setFullRelease] = useState(false);
  const [scoringRunId, setScoringRunId] = useState(''), [scoringExecutionId, setScoringExecutionId] = useState(''), [scoringTrialId, setScoringTrialId] = useState('');
  const [scoringSource, setScoringSource] = useState<'original' | 'revision'>('original'), [scoringRevision, setScoringRevision] = useState('');
  const [scoringRecords, setScoringRecords] = useState<z.infer<typeof scoringRecord>[]>([]);
  const availableScoringRecords = scoringRecords.filter(record => record.runId === scoringRunId.trim());
  const selectedScoringRevision = scoringSource === 'revision' && availableScoringRecords.some(record => record.revisionId === scoringRevision) ? scoringRevision : '';
  const scoringSourceReady = scoringSource === 'original' || !!selectedScoringRevision;
  const disabled = blocked || !!busy || !!unknown;
  const workspaceUnavailable = settings?.workspace?.available === false;
  const validation = candidate?.validation;
  const replayPassed = validation?.status === 'PASS' && validation.revision === candidate?.revision &&
    (validation.replay as { status?: string } | undefined)?.status === 'PASS';
  const writeDisabled = disabled || !settings || workspaceUnavailable;

  function accept(value: Response) {
    setResult(value);
    switch (value.action) {
      case 'settings.get': case 'settings.save': setSettings(value.data); setSwitches(value.data.settings); break;
      case 'trace.list': case 'trace.pull': setTraces(value.data.items); setTracePage(value.data.page && value.data.viewId ? { page: value.data.page, viewId: value.data.viewId } : null); break;
      case 'trace.show': recordGeneration.current++; setRecordError(''); setTrace(value.data.trace); setPlatformSnapshot(value.data.platformSnapshot); break;
      case 'candidate.list': setCandidates(value.data.items); setCandidatePage(value.data.page && value.data.viewId ? { page: value.data.page, viewId: value.data.viewId } : null); break;
      case 'candidate.show': {
        recordGeneration.current++; setRecordError(''); setEditorLoading(false); setCandidate(value.data.candidate); setFullCandidate(null); setPatch('{}');
        const latest = value.data.feedback?.filter(item => item.source === 'human' && item.target.revision === value.data.candidate.revision).at(-1);
        setApproval(latest?.verdict === 'approve' ? latest.id : ''); break;
      }
      case 'candidate.edit': setCandidate(value.data.candidate); setFullCandidate(null); setPatch('{}'); setApproval(''); break;
      case 'candidate.review': setApproval(value.data.feedback.verdict === 'approve' ? value.data.feedback.id : ''); break;
      case 'trace.upload': setTrace(current => current && 'projection' in current && current.id === value.data.operation.traceId
        ? { ...current, uploadEligible: false, uploadReason: 'Original upload operation ' + value.data.operation.operationId + ' is saved. Recheck that receipt; do not create a new upload.' } : current); break;
      case 'experiment.list': setExperiments(value.data.items); break;
      case 'experiment.run': case 'experiment.show': setExperiment(value.data.experiment); setExperimentId(value.data.experiment.id); break;
      case 'experiment.preview': setPreviewedPlan(plan); break;
      case 'score.list': {
        const records = z.array(scoringRecord).safeParse(value.data.items);
        setScoringRecords(records.success ? records.data : []);
        break;
      }
      case 'score.retry': {
        const record = scoringRecord.safeParse(value.data.scoring);
        if (record.success) setScoringRecords(current => [...current.filter(item => item.revisionId !== record.data.revisionId), record.data]);
        break;
      }
    }
  }
  async function invoke(input: Request, readBack = false): Promise<Response | null> {
    const readOnly = isWorkflowReadOnly(input.action);
    if (!readOnly && workspaceUnavailable) { setMessage('当前安装未连接项目工作区，无法执行写入。'); return null; }
    if (!readOnly && !readBack && (writeGate.current || blocked || unknown)) return null;
    if (!readOnly) { writeGate.current = true; setBusy(input.action); }
    if (mounted.current) setMessage('');
    let dispatched = false;
    try {
      const checked = EvaluationWorkflowRequestSchema.safeParse(input);
      if (!checked.success) throw Error(checked.error.issues.map(issue => issue.message).join('; '));
      dispatched = true;
      const reply = await window.flowmate.runEvaluationWorkflow(checked.data);
      if (!mounted.current) return null;
      if (!reply.ok) {
        setMessage(operationError(new Error(reply.error.message)));
        if (!readOnly && /unknown|exited|write_failed|protocol_invalid/.test(reply.error.code)) setUnknown(input);
        return null;
      }
      accept(reply.data);
      setMessage(reply.data.exitCode === 0 ? '操作已完成。' : '操作未完成，请核对页面上的状态和条件。');
      if (reply.data.action === 'mine' && reply.data.data.operation.status === 'unknown'
        || reply.data.action === 'trace.upload' && reply.data.data.operation.status !== 'verified'
        || reply.data.action === 'trace.process' && (reply.data.data.mining.stopConfirmed === false || reply.data.data.mining.status === 'unknown')) setUnknown(input);
      else if (readBack && reply.data.exitCode === 0) setUnknown(null);
      return reply.data;
    } catch (error) {
      if (mounted.current) {
        setMessage(operationError(error));
        if (dispatched && (input.action === 'score.retry' || input.action === 'score.upload')) setUnknown(input);
      }
      return null;
    } finally { if (!readOnly) { writeGate.current = false; if (mounted.current) setBusy(''); } }
  }
  async function withJSON(work: () => Request) {
    try { await invoke(work()); } catch (error) { setMessage(operationError(error)); }
  }
  async function chunk(reference: RecordIdentity, offset = 0, viewId?: string) {
    const reply = await window.flowmate.runEvaluationWorkflow({ action: 'record.read', kind: reference.kind, id: reference.id, part: reference.part,
      ...(reference.experimentId ? { experimentId: reference.experimentId } : {}), offset, limit: 32000, ...(viewId ? { viewId } : {}) });
    if (!reply.ok) throw Error(reply.error.message);
    if (reply.data.action !== 'record.read') throw Error('The original record reply has a different identity.');
    return reply.data.data.record;
  }
  async function loadCandidate() {
    if (!candidate || !('record' in candidate)) return;
    const selected = candidate, ticket = ++recordGeneration.current; setEditorLoading(true); setFullCandidate(null); setRecordError('');
    try {
      const parts: string[] = []; let offset = 0, viewId: string | undefined;
      while (true) {
        const value = await chunk(selected.record, offset, viewId);
        if (ticket !== recordGeneration.current) return;
        if (value.redacted || value.revision !== selected.revision || value.page.offset !== offset || viewId && value.viewId !== viewId)
          throw Error('原候选内容有删节、不完整或已变化，暂不可编辑。');
        parts.push(value.text); viewId = value.viewId;
        if (value.page.nextOffset === null) {
          const text = parts.join(''); if (text.length !== value.page.total) throw Error('原候选内容未读取完整。');
          const original = EvaluationCandidateRecordSchema.parse(JSON.parse(text));
          if (original.id !== selected.id || original.revision !== selected.revision) throw Error('候选内容已变化，请重新加载。');
          setFullCandidate(original); const section = original.case ? 'case' : 'reason'; setEditSection(section);
          setPatch(json({ [section]: Reflect.get(original, section) })); break;
        }
        offset = value.page.nextOffset;
      }
    } catch (error) { if (ticket === recordGeneration.current) setRecordError(operationError(error)); }
    finally { if (ticket === recordGeneration.current) setEditorLoading(false); }
  }
  function savePatch(): Request {
    if (!candidate || !fullCandidate || fullCandidate.id !== candidate.id || fullCandidate.revision !== candidate.revision)
      throw Error('请先加载当前候选的完整内容。');
    const edited = parseObject(patch), original = editable(fullCandidate);
    const changed = Object.fromEntries(Object.entries(edited).filter(([key, value]) => JSON.stringify(value) !== JSON.stringify(original[key])));
    if (!Object.keys(changed).length) throw Error('没有需要保存的变更。');
    const request: Request = { action: 'candidate.edit', candidateId: candidate.id, expectedRevision: candidate.revision, patch: changed };
    if (new TextEncoder().encode(JSON.stringify(request)).length > 512 * 1024)
      throw Error('变更内容过长，未发送。请精简后重试。');
    return request;
  }
  function collectionPaging(action: 'trace.list' | 'candidate.list', value: typeof tracePage) {
    if (!value) return null;
    const request = (offset: number): Request => action === 'trace.list' ? { action, offset, viewId: value.viewId, ...(traceFilter ? { source: traceFilter } : {}) }
      : { action, offset, viewId: value.viewId };
    return <div><span>{value.page.total ? value.page.offset + 1 : 0}–{Math.min(value.page.offset + value.page.limit, value.page.total)} / {value.page.total}</span>
      <button className="text-button" disabled={!value.page.offset} onClick={() => void invoke(request(Math.max(0, value.page.offset - value.page.limit)))}>上一页</button>
      <button className="text-button" disabled={value.page.nextOffset === null} onClick={() => value.page.nextOffset !== null && void invoke(request(value.page.nextOffset))}>下一页</button></div>;
  }
  useEffect(() => {
    mounted.current = true; void invoke({ action: 'settings.get' }); void invoke({ action: 'trace.list' });
    return () => { mounted.current = false; };
  }, []);
  useEffect(() => {
    if (!traceTarget) return;
    let current = true; setView('traces'); setTrace(null);
    const source = { kind: 'product' as const, ...(productRoot ? { productRoot } : {}), runId: String(traceTarget.runId),
      ...(traceTarget.sessionId === null ? {} : { sessionId: String(traceTarget.sessionId) }) };
    setTraceFilter(source);
    void window.flowmate.runEvaluationWorkflow({ action: 'trace.list', source }).then(reply => {
      if (!current || !mounted.current) return;
      if (!reply.ok) { setMessage(operationError(new Error(reply.error.message))); return; }
      if (reply.data.action !== 'trace.list') return;
      const matches = reply.data.data.items.filter(item => item.source.kind === 'product' && !!productRoot && item.source.productRoot === productRoot
        && item.source.runId === String(traceTarget.runId)
        && (traceTarget.sessionId === null || item.source.sessionId === undefined || item.source.sessionId === String(traceTarget.sessionId)));
      setTraces(matches);
      setTracePage(reply.data.data.page && reply.data.data.viewId ? { page: reply.data.data.page, viewId: reply.data.data.viewId } : null);
      if (matches.length === 1) void invoke({ action: 'trace.show', traceId: matches[0]!.id });
      else setMessage(matches.length ? '找到多条相关样本，请选择对应记录。'
        : '未找到此活动的评测样本。');
    }).catch(() => { if (current) setMessage('暂无法读取已收集的样本。'); });
    return () => { current = false; };
  }, [traceTarget, productRoot]);
  useEffect(() => {
    if (busy !== 'experiment.run' || !experimentId) return;
    const timer = setInterval(() => { void invoke({ action: 'experiment.show', experimentId }); }, 2000);
    return () => clearInterval(timer);
  }, [busy, experimentId]);
  async function validate() {
    if (!candidate) return;
    await invoke({ action: 'candidate.validate', candidateId: candidate.id, expectedRevision: candidate.revision, replay });
    await invoke({ action: 'candidate.show', candidateId: candidate.id });
  }
  async function startExperiment() {
    const value = parseObject(plan); setExperimentId(String(value.id ?? ''));
    await invoke({ action: 'experiment.run', plan: value });
  }
  const visibleTraces = traces.filter(item => (!entry || item.entry === entry) && (!status || item.status === status));
  const sourceRun = trace?.source.kind === 'product' && !!productRoot && trace.source.productRoot === productRoot
    && trace.source.runId && /^[1-9]\d*$/.test(trace.source.runId) ? Number(trace.source.runId) : null;
  const sourceSession = trace?.source.sessionId && /^[1-9]\d*$/.test(trace.source.sessionId) ? Number(trace.source.sessionId) : null;
  const uploadEligible = trace && ('projection' in trace ? trace.uploadEligible : trace.source.kind === 'product' && !Array.isArray(trace.facts.langfuseObservations)
    && trace.complete && !trace.gaps.length && !!trace.endedAt);
  const resultPaging = result && (result.action === 'baseline.list' || result.action === 'benchmark.list' || result.action === 'experiment.list')
    && result.data.page && result.data.viewId ? { action: result.action, page: result.data.page, viewId: result.data.viewId } : null;
  const savedProgress = result?.action === 'benchmark.run' ? result.data.run.progress
    : result?.action === 'experiment.show' || result?.action === 'experiment.run' ? result.data.progress : undefined;
  const scoringDetails = result?.action === 'score.show' ? reviewedTrials.safeParse(result.data.revision).data : undefined;
  return <section className="panel evaluation-loop" aria-label="评测维护">
    <div className="panel-head"><h2>评测维护</h2><button className="text-button" onClick={() => void invoke({ action: 'settings.get' })}>刷新设置</button></div>
    <p>请核对会话样本、候选用例和实验。开始评测、提取候选和重试评分可能向模型发送请求，上传会向平台提交已保存的材料。</p>
    {workspaceUnavailable && <p role="alert">当前安装未连接项目工作区，样本收集和实验写入不可用。可查看已保存结果。</p>}
    <fieldset className="form-grid" disabled={writeDisabled}>
      {([['capture', '收集会话样本'], ['upload', '允许上传已收集样本'], ['mining', '自动提取候选用例']] as const).map(([key, label]) =>
        <label key={key}><input type="checkbox" checked={switches[key]} onChange={event => setSwitches({ ...switches, [key]: event.target.checked })} /> {label}</label>)}
      <button className="secondary-button" onClick={() => void invoke({ action: 'settings.save', settings: switches })}>保存样本设置</button>
    </fieldset>
    {busy && <p role="status">正在处理，请等待原操作确认。</p>}
    {message && <p role="status">{message}</p>}
    {unknown && <div role="alert"><p>操作结果待确认，请先检查原记录。</p>
      <button className="secondary-button" disabled={!!busy} onClick={() => void invoke(originalRead(unknown), true)}>检查原操作</button></div>}
    <nav aria-label="评测维护分类">{(['traces', 'candidates', 'experiments'] as const).map(name =>
      <button key={name} className="text-button" aria-pressed={view === name} onClick={() => setView(name)}>{sections[name]}</button>)}</nav>

    {view === 'traces' && <section aria-label="会话样本"><div className="panel-head"><h3>已收集的样本</h3>
      <button className="text-button" onClick={() => { setTraceFilter(undefined); void invoke({ action: 'trace.list' }); }}>刷新样本</button></div>
      {collectionPaging('trace.list', tracePage)}
      <div className="form-grid"><label className="field"><span>样本来源</span><select value={entry} onChange={event => setEntry(event.target.value)}><option value="">全部来源</option>
        {Object.entries(sourceNames).map(([item, name]) => <option key={item} value={item}>{name}</option>)}</select></label>
        <label className="field"><span>样本状态</span><select value={status} onChange={event => setStatus(event.target.value)}><option value="">全部状态</option>{Object.entries(states).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label></div>
      {visibleTraces.length === 0 && <p>未找到符合条件的样本。</p>}
      {visibleTraces.map(item => <p key={item.id}><button className="text-button" data-testid={`evaluation-sample-${item.id}`} onClick={() => void invoke({ action: 'trace.show', traceId: item.id })}>{sourceNames[item.entry]} · {new Date(item.startedAt).toLocaleString('zh-CN')}</button>
        {' '}{stateText(item.status)} · {item.complete ? '记录完整' : '记录不完整'}</p>)}
      <details><summary>读取平台样本</summary><div className="form-grid">
        <label className="field"><span>开始时间（UTC）</span><input value={from} onChange={event => setFrom(event.target.value)} /></label>
        <label className="field"><span>结束时间（UTC）</span><input value={to} onChange={event => setTo(event.target.value)} /></label>
        <label className="field full"><span>平台样本编号（选填）</span><input value={remoteId} onChange={event => setRemoteId(event.target.value)} /></label>
        <button className="secondary-button" disabled={writeDisabled} onClick={() => void invoke({ action: 'trace.pull', from, to, ...(remoteId ? { traceId: remoteId } : {}) })}>从 Langfuse 读取样本</button>
      </div></details>
      {trace && <section aria-label="已选会话样本"><h4>{sourceNames[trace.entry]}样本 · {new Date(trace.startedAt).toLocaleString('zh-CN')}</h4>
        <p>{stateText(trace.status)} · {trace.complete ? '记录完整' : '记录不完整'}</p>
        {sourceRun !== null && Number.isSafeInteger(sourceRun) && onOpenActivity && <button className="text-button" onClick={() => onOpenActivity(sourceRun,
          sourceSession !== null && Number.isSafeInteger(sourceSession) ? sourceSession : null)}>查看原活动记录</button>}
        <p style={{ whiteSpace: 'pre-wrap' }}>{'projection' in trace ? trace.inputPreview : trace.input.prompt}</p>
        {!('projection' in trace) && typeof trace.output === 'string' && <p style={{ whiteSpace: 'pre-wrap' }}>{trace.output}</p>}
        {platformSnapshot && <p>平台记录读取时间：<time dateTime={platformSnapshot.readAt}>{new Date(platformSnapshot.readAt).toLocaleString('zh-CN')}</time>。{platformSnapshot.trace.complete ? '记录完整。' : '记录不完整。'}</p>}
        {!uploadEligible && <p>只有完整的本机原始样本可上传。</p>}
        {trace.source.kind === 'evaluation' && trace.source.executionId && onOpenExecution && <button className="secondary-button" onClick={() => onOpenExecution(trace.source.executionId!)}>查看已保存的评测</button>}
        <button className="secondary-button" disabled={writeDisabled || !uploadEligible} onClick={() => void invoke({ action: 'trace.upload', traceId: trace.id, expectedRevision: trace.revision, operationId: uuid() })}>上传样本</button>
        <button className="text-button" disabled={writeDisabled || !reviewer.trim() || !note.trim()} onClick={() => void invoke({ action: 'trace.feedback', operationId: uuid(),
          target: { kind: 'trace-feedback', id: trace.id, revision: trace.revision }, reviewer, source: 'human', verdict: traceVerdict, note })}>保存样本反馈</button>
      </section>}
      <div className="form-grid"><label className="field"><span>候选用例类别</span><select value={kind} onChange={event => setKind(event.target.value as typeof kind)}>
        <option value="gold">参考用例</option><option value="bad">问题用例</option><option value="regression">回归用例</option></select></label>
        <button className="secondary-button" disabled={writeDisabled || !trace || !trace.complete} onClick={() => trace && void invoke({ action: 'mine', traceId: trace.id,
          expectedRevision: trace.revision, operationId: uuid(), kind })}>提取候选用例</button></div>
      <p>提取后生成草稿。发布前需准备参考答案并通过验证和人工复核。</p>
    </section>}

    {view === 'candidates' && <section aria-label="候选用例"><div className="panel-head"><h3>候选草稿</h3>
      <button className="text-button" onClick={() => void invoke({ action: 'candidate.list' })}>刷新候选</button></div>
      {collectionPaging('candidate.list', candidatePage)}
      {candidates.length === 0 && <p>暂无候选草稿。</p>}
      {candidates.map((item, index) => <p key={item.id}><button className="text-button" data-testid={`evaluation-candidate-${item.id}`} onClick={() => void invoke({ action: 'candidate.show', candidateId: item.id })}>{kindNames[item.kind]} {index + 1}</button>
        {' '}{stateText(item.status)}</p>)}
      {candidate && <section aria-label="已选候选用例"><h4>{kindNames[candidate.kind]} · {stateText(candidate.status)}</h4>
        <p>{candidate.reason}</p>
        {'record' in candidate && <button className="secondary-button" disabled={writeDisabled || editorLoading} onClick={() => void loadCandidate()}>加载完整内容以编辑</button>}
        {recordError && <p role="alert">{recordError}</p>}
        {editorLoading && <p role="status">正在读取完整内容，请稍候。</p>}
        <fieldset disabled={writeDisabled || editorLoading || !fullCandidate || fullCandidate.id !== candidate.id || fullCandidate.revision !== candidate.revision}>
          <label className="field"><span>编辑内容</span><select aria-label="编辑内容" value={editSection} onChange={event => {
            const key = event.target.value; setEditSection(key); if (fullCandidate) setPatch(json({ [key]: Reflect.get(fullCandidate, key) }));
          }}>{fullCandidate && Object.keys(editable(fullCandidate)).map(key => <option key={key} value={key}>{({ case: '用例', gold: '参考答案', review: '复核', scenario: '场景', bindings: '绑定', controls: '运行条件', controlBindings: '运行条件绑定', reason: '说明', sourceLabels: '来源标签', reuseCaseId: '复用用例', reviseCase: '修订用例' } as Record<string, string>)[key] ?? '设置'}</option>)}</select></label>
          <label className="field"><span>编辑内容（JSON）</span><textarea aria-label="编辑内容（JSON）" rows={14} value={patch} onChange={event => setPatch(event.target.value)} spellCheck={false} /></label>
          <button className="secondary-button" onClick={() => void withJSON(savePatch)}>保存候选变更</button>
        </fieldset><fieldset disabled={writeDisabled}>
          <label><input type="checkbox" checked={replay} onChange={event => setReplay(event.target.checked)} /> 同时执行受控验证</label>
          <button className="secondary-button" onClick={() => void validate()}>验证候选用例</button>
        </fieldset><p>编辑后需要重新验证和复核。</p>
      </section>}
    </section>}

    {(view === 'traces' || view === 'candidates') && <fieldset className="form-grid" disabled={writeDisabled}>
      <legend>人工反馈</legend><label className="field"><span>复核人</span><input value={reviewer} onChange={event => setReviewer(event.target.value)} /></label>
      <label className="field full"><span>反馈说明</span><textarea value={note} onChange={event => setNote(event.target.value)} /></label>
      {view === 'traces' && <label className="field"><span>样本反馈</span><select aria-label="样本反馈" value={traceVerdict} onChange={event => setTraceVerdict(event.target.value as typeof traceVerdict)}>
        <option value="good">认可</option><option value="bad">有问题</option></select></label>}
      {view === 'candidates' && <><label className="field"><span>复核决定</span><select value={verdict} onChange={event => setVerdict(event.target.value as typeof verdict)}>
        <option value="needs-work">需要修改</option><option value="approve">通过</option><option value="reject">拒绝</option></select></label>
        <button className="secondary-button" disabled={!candidate || !reviewer.trim() || !note.trim()} onClick={() => candidate && void invoke({ action: 'candidate.review',
          operationId: uuid(), target: { kind: 'candidate-review', id: candidate.id, revision: candidate.revision }, reviewer, source: 'human', verdict, note })}>保存复核意见</button>
        <label className="field"><span>发布用例集名称</span><input value={benchmark} onChange={event => setBenchmark(event.target.value)} /></label>
        <label className="field"><span>批准记录编号</span><input value={approval} readOnly /></label>
        <label className="field full"><span>快速用例编号（逗号分隔，选填）</span><input value={smokeIds} onChange={event => setSmokeIds(event.target.value)} /></label>
        {candidate && !replayPassed && <p role="status">请对当前修订执行受控回放。复现原失败不能用于发布。</p>}
        <button className="secondary-button" disabled={!candidate || !benchmark || !approval || !replayPassed} onClick={() => candidate && void invoke({ action: 'candidate.publish', operationId: uuid(),
          benchmarkId: benchmark, candidateIds: [candidate.id], approvals: [approval], smokeCaseIds: smokeIds.split(',').map(value => value.trim()).filter(Boolean) })}>发布已批准的用例</button></>}
    </fieldset>}

    {view === 'experiments' && <section aria-label="对比实验"><h3>对比实验与回归检查</h3>
      <button className="text-button" onClick={() => void invoke({ action: 'benchmark.list' })}>查看已发布用例集</button>
      <label className="field"><span>实验计划（JSON）</span><textarea rows={16} value={plan} onChange={event => { setPlan(event.target.value); setPreviewedPlan(null); }} spellCheck={false} /></label>
      <p>默认计划比较两个模型。开始前请预览确认用例、试验次数和模型配置。</p>
      <button className="secondary-button" disabled={disabled} onClick={() => void withJSON(() => ({ action: 'experiment.preview', plan: parseObject(plan) }))}>预览实验</button>
      <button className="primary-button" disabled={writeDisabled || previewedPlan !== plan} onClick={() => void startExperiment().catch(error => setMessage(error instanceof Error ? error.message : '请检查实验计划。'))}>开始实验</button>
      <button className="text-button" onClick={() => void invoke({ action: 'experiment.list' })}>刷新实验</button>
      {experiments.map(item => <p key={item.id}><button className="text-button" onClick={() => void invoke({ action: 'experiment.show', experimentId: item.id })}>{new Date(item.createdAt).toLocaleString('zh-CN')}</button> · {stateText(item.status)}</p>)}
      <section aria-label="评分记录"><h4>评分记录</h4><p>可根据已保存的证据重试失败评分。重试可能向评分模型发送请求。</p>
        <div className="form-grid"><label className="field"><span>评分运行编号</span><input value={scoringRunId} onChange={event => { setScoringRunId(event.target.value); setScoringSource('original'); setScoringRevision(''); }} /></label>
          <label className="field"><span>评测记录编号</span><input value={scoringExecutionId} onChange={event => setScoringExecutionId(event.target.value)} /></label>
          <label className="field"><span>试验编号（选填）</span><input value={scoringTrialId} onChange={event => setScoringTrialId(event.target.value)} /></label>
          <button className="secondary-button" disabled={writeDisabled || !scoringRunId.trim()} onClick={() => void invoke({ action: 'score.retry', runId: scoringRunId.trim(), operationId: uuid(),
            failedOnly: true, ...(scoringTrialId.trim() ? { trialId: scoringTrialId.trim() } : {}) })}>重试失败评分</button>
          <button className="text-button" disabled={!scoringRunId.trim()} onClick={() => void invoke({ action: 'score.list', runId: scoringRunId.trim() })}>查看评分记录</button>
          <label className="field"><span>评分来源</span><select aria-label="评分来源" value={scoringSource} onChange={event => setScoringSource(event.target.value as typeof scoringSource)}>
            <option value="original">原评分</option><option value="revision">指定评分记录</option></select></label>
          <label className="field"><span>已保存的评分记录</span><select aria-label="已保存的评分记录" value={scoringRevision} disabled={scoringSource !== 'revision'} onChange={event => setScoringRevision(event.target.value)}>
            <option value="">{availableScoringRecords.length ? '选择记录' : '请先查看评分记录'}</option>
            {availableScoringRecords.map((record, index) => <option key={record.revisionId} value={record.revisionId}>记录 {index + 1} · {stateText(record.status)} · {record.completedTrials}/{record.selectedTrials} 项已评分{record.blockedTrials ? ` · ${record.blockedTrials} 项受阻` : ''}</option>)}
          </select></label>
          <button className="text-button" disabled={!scoringExecutionId.trim() || !scoringSourceReady || scoringSource === 'revision' && !scoringRunId.trim() || scoringSource === 'original' && !onOpenExecution}
            onClick={() => scoringSource === 'original' ? onOpenExecution?.(scoringExecutionId.trim()) : void invoke({ action: 'score.show', runId: scoringRunId.trim(),
              revisionId: selectedScoringRevision, executionId: scoringExecutionId.trim(), ...(scoringTrialId.trim() ? { trialId: scoringTrialId.trim() } : {}) })}>查看所选评分</button>
          <button className="secondary-button" disabled={writeDisabled || !scoringRunId.trim() || !selectedScoringRevision} onClick={() => void invoke({ action: 'score.upload',
            runId: scoringRunId.trim(), revisionId: selectedScoringRevision })}>上传所选评分</button>
        </div><p>比较、基准和回归检查使用上面选择的评分。</p>
        {scoringDetails?.revisionId === selectedScoringRevision && scoringDetails.executionId === scoringExecutionId.trim()
          && <ul aria-label="所选评分结果">{scoringDetails.trials.map((trial, index) => <li key={index}>试验 {index + 1} · {stateText(trial.status)}</li>)}</ul>}
      </section>
      <div className="form-grid"><label className="field"><span>实验编号</span><input value={experimentId} onChange={event => setExperimentId(event.target.value)} /></label>
        <button className="text-button" disabled={!experimentId} onClick={() => void invoke({ action: 'experiment.show', experimentId })}>查看原实验</button>
        <button className="secondary-button" disabled={writeDisabled || !experimentId || !scoringSourceReady} onClick={() => void invoke({ action: 'experiment.compare', experimentId,
          ...(selectedScoringRevision ? { scoringRevision: selectedScoringRevision } : {}) })}>对比实验方案</button>
        <label className="field"><span>方案名称</span><input value={armId} onChange={event => setArmId(event.target.value)} /></label>
        <label className="field"><span>基准名称</span><input value={baselineId} onChange={event => setBaselineId(event.target.value)} /></label>
        <button className="secondary-button" disabled={writeDisabled || !experimentId || !armId || !baselineId || !scoringSourceReady} onClick={() => void invoke({ action: 'baseline.create', experimentId, armId, baselineId,
          ...(selectedScoringRevision ? { scoringRevision: selectedScoringRevision } : {}) })}>创建基准</button>
        <button className="text-button" onClick={() => void invoke({ action: 'baseline.list' })}>查看基准</button>
        <label><input type="checkbox" checked={fullRelease} onChange={event => setFullRelease(event.target.checked)} /> 要求完整评测通过</label>
        <button className="secondary-button" disabled={writeDisabled || !experimentId || !armId || !baselineId || !scoringSourceReady} onClick={() => void invoke({ action: 'gate.check', baselineId, experimentId, armId, fullRelease,
          ...(selectedScoringRevision ? { scoringRevision: selectedScoringRevision } : {}) })}>检查回归</button>
      </div>{experiment && <section aria-label="实验结果"><h4>{new Date(experiment.createdAt).toLocaleString('zh-CN')} · {stateText(experiment.status)}</h4>
        <ul>{experiment.arms.map((arm, index) => <li key={arm.id}>方案 {index + 1} · {stateText(arm.status)}{arm.executionIds.length ? ` · ${arm.executionIds.length} 份结果` : ''}</li>)}</ul>
      </section>}
    </section>}
    {result?.action === 'experiment.preview' && <p>计划 {result.data.preview.caseCount} 个用例、{result.data.preview.totalTrials} 次试验。</p>}
    {result?.action === 'experiment.compare' && <ul aria-label="实验对比结果">{result.data.comparisons.map((comparison, index) => <li key={index}>对比 {index + 1}：{comparisonSummary(comparison)}</li>)}</ul>}
    {result?.action === 'gate.check' && <p>回归检查：{stateText(result.data.gate.status)}。发现 {'reasonCount' in result.data.gate ? result.data.gate.reasonCount : result.data.gate.reasons.length} 项需要核对的问题。</p>}
    {result?.action === 'candidate.validate' && <p>校验结果：{result.exitCode === 0 ? '通过' : '未通过，请核对候选内容。'}</p>}
    {result?.action === 'baseline.list' && <ul>{result.data.items.map((item, index) => <li key={item.id}>基准 {index + 1} · {new Date(item.createdAt).toLocaleString('zh-CN')}</li>)}</ul>}
    {result?.action === 'benchmark.list' && <ul>{result.data.items.map((item, index) => <li key={item.id}>用例集 {index + 1} · {new Date(item.at).toLocaleString('zh-CN')}</li>)}</ul>}
    {resultPaging && <div><p>{resultPaging.page.total ? resultPaging.page.offset + 1 : 0}–{Math.min(resultPaging.page.offset + resultPaging.page.limit, resultPaging.page.total)} / {resultPaging.page.total}</p>
      <button className="text-button" disabled={!resultPaging.page.offset} onClick={() => void invoke({ action: resultPaging.action,
        offset: Math.max(0, resultPaging.page.offset - resultPaging.page.limit), viewId: resultPaging.viewId })}>上一页</button>
      <button className="text-button" disabled={resultPaging.page.nextOffset === null} onClick={() => resultPaging.page.nextOffset !== null && void invoke({ action: resultPaging.action,
        offset: resultPaging.page.nextOffset, viewId: resultPaging.viewId })}>下一页</button></div>}
    {savedProgress && <section aria-label="评测进度"><h3>已保存的评测进度</h3>
      <div className="evaluation-facts">{([
        ['processedTrials', '已处理'], ['scoredTrials', '已评分'], ['scoringErrorTrials', '评分失败'], ['unjudgeableTrials', '无法评分'],
        ['judgeTasksPrepared', '准备评分'], ['judgeTasksSubmitted', '已提交评分'], ['judgeTasksCompleted', '评分完成'],
        ['judgeTasksEnded', '评分结束'], ['judgeTasksUnknown', '评分提交待确认'], ['verifiedTrials', '已核对'],
      ] as const).map(([key, label]) => <span key={key}>{label}: {Reflect.get(savedProgress, key) ?? '待确认'}</span>)}</div></section>}
  </section>;
}
