import { useEffect, useRef, useState } from 'react';
import { EvaluationPreviewRequestSchema, type EvaluationCatalog, type EvaluationComparison, type EvaluationControlState,
  type EvaluationExecutionList, type EvaluationFeedbackList, type EvaluationFeedbackTarget, type EvaluationPreview,
  type EvaluationResult, type EvaluationScoreView, type EvaluationReadPageSchema } from '../../../../packages/contracts/src/evaluation.ts';
import type { DesktopState } from '@flowmate/contracts';
import type { z } from 'zod';
import { evaluationBusy } from './evaluation-state.ts';
import { EvaluationLoop, type EvaluationTraceTarget } from './evaluation-loop.tsx';

type Catalog = Extract<EvaluationCatalog, { view: 'list' }>;
type CaseView = Extract<EvaluationCatalog, { view: 'case' }>;
type Props = { desktop: DesktopState | null; control: EvaluationControlState | null;
  traceTarget?: EvaluationTraceTarget | null; onOpenActivity?(runId: number, sessionId: number | null): void;
  revision(): number; onControl(value: EvaluationControlState, revision: number): void; onModels(): void };
const id = () => crypto.randomUUID();
const evaluationStatuses: Record<string, string> = {
  idle: '未开始', preparing: '正在准备', running: '正在评测', cancelling: '正在停止', finished: '已结束',
  'stop-unconfirmed': '停止结果待确认', interrupted: '评测中断', completed: '已完成', cancelled: '已取消', failed: '失败',
  timeout: '超时', error: '出错', 'not-started': '未开始', pending: '待确认', confirmed: '已确认', unconfirmed: '待确认',
  PASS: '通过', FAIL: '未通过', complete: '已完成', partial: '部分完成', disabled: '已禁用', UNJUDGEABLE: '无法评分', ERROR: '评分失败', NOT_RUN: '未运行', NOT_APPLICABLE: '不适用',
};
const evaluationPhase: Record<string, string> = {
  preparing: '准备评测', executing: '执行用例', capturing: '采集证据', cleanup: '结束处理',
  restoring: '恢复记录', scoring: '评分', saving: '保存结果',
};
const statusName = (status: string | null | undefined) => status ? evaluationStatuses[status] ?? '状态待确认' : '暂不可用';
const percent = new Intl.NumberFormat('zh-CN', { style: 'percent', maximumFractionDigits: 1 });
const resultModes = { summary: '结果概览', scores: '评分' } as const;
const evidenceKinds = { trial: '试验', observation: '观察', events: '事件', artifact: '材料', export: '导出' } as const;
function executionLabel(summary: EvaluationResult['summary'] | null) {
  return summary ? `${new Date(summary.startedAt).toLocaleString('zh-CN')} · ${summary.conditions?.agent.model ?? '评测结果'}` : '评测记录暂不可用';
}
const evaluationMessage = (value?: string) => value && /[\u4e00-\u9fff]/u.test(value) ? value : '暂无法确认结果，请刷新原记录后重试。';
const errorText = (error: unknown) => evaluationMessage(error instanceof Error ? error.message : undefined);

function Paging({ page, onPage, disabled }: { page: z.infer<typeof EvaluationReadPageSchema>; onPage(offset: number): void; disabled?: boolean }) {
  return <div className="evaluation-paging"><span>{page.total === 0 ? '暂无记录' : `${page.offset + 1}–${Math.min(page.offset + page.limit, page.total)} / ${page.total}`}</span>
    <button className="text-button" disabled={disabled || page.offset === 0} onClick={() => onPage(Math.max(0, page.offset - page.limit))}>上一页</button>
    <button className="text-button" disabled={disabled || page.nextOffset === null} onClick={() => page.nextOffset !== null && onPage(page.nextOffset)}>下一页</button></div>;
}

function FeedbackPanel({ target, caseViewId, writable, blocked }: { target: EvaluationFeedbackTarget; caseViewId?: string; writable: boolean; blocked: boolean }) {
  const [reviewer, setReviewer] = useState(''), [note, setNote] = useState(''), [verdict, setVerdict] = useState<'good' | 'bad'>('bad');
  const [feedback, setFeedback] = useState<EvaluationFeedbackList | null>(null), [message, setMessage] = useState<string | null>(null);
  const [working, setWorking] = useState(false), gate = useRef(false), operation = useRef<string | null>(null), generation = useRef(0);
  async function read(offset = 0, operationId?: string) {
    const ticket = ++generation.current;
    try {
      const queryTarget = target.kind === 'run-feedback' ? { kind: 'run-feedback' as const, executionId: target.executionId } : target;
      const result = await window.flowmate.queryEvaluationFeedback({ target: queryTarget, offset, ...(operationId ? { operationId } : {}),
        ...(offset && feedback ? { viewId: feedback.viewId } : {}) });
      if (ticket !== generation.current) return;
      if (result.ok) { setFeedback(result.data); if (operationId) setMessage(result.data.operation ? '反馈已保存。' : '尚未查到本次保存结果。'); }
      else setMessage(evaluationMessage(result.error.message));
    } catch (error) { if (ticket === generation.current) setMessage(errorText(error)); }
  }
  useEffect(() => { void read(); return () => { generation.current++; }; }, []);
  async function save() {
    if (gate.current || !writable || blocked) return;
    gate.current = true; setWorking(true); setMessage(null); operation.current ??= id();
    try {
      const result = await window.flowmate.addEvaluationFeedback({ operationId: operation.current, reviewer, verdict, note,
        target: target.kind === 'case-quality' ? { ...target, caseViewId: caseViewId! } : target });
      if (result.ok) { setMessage('反馈已保存。'); operation.current = null; await read(); }
      else setMessage(evaluationMessage(result.error.message));
    } catch (error) { setMessage(errorText(error)); }
    finally { gate.current = false; setWorking(false); }
  }
  const change = (edit: () => void) => { operation.current = null; edit(); };
  return <section className="evaluation-feedback" aria-label="本地反馈"><h3>本地反馈</h3>
    <p>本地反馈供复核，自动评分保持原值。</p>
    {feedback && <><ul>{feedback.records.map(record => <li key={record.id}><strong>{record.verdict === 'good' ? '认可' : '有问题'} · {record.reviewer}</strong> · {record.validity === 'current' ? '有效' : record.validity === 'stale' ? '已过期' : '待核对'}
      <p>{record.note}{record.noteTruncated ? '（已截断）' : ''}</p><small>{new Date(record.at).toLocaleString('zh-CN')}</small></li>)}</ul>
      {feedback.issues.map((issue, index) => <p role="alert" key={index}>{issue}</p>)}
      <Paging page={feedback.page} onPage={offset => void read(offset)} disabled={working} /></>}
    {!writable && <p>请先读取完整任务说明或已评分的评测结果，再添加反馈。</p>}
    <form onSubmit={event => { event.preventDefault(); void save(); }}><fieldset disabled={working || blocked || !writable} className="form-grid">
      <label className="field"><span>复核人</span><input value={reviewer} maxLength={128} required onChange={event => change(() => setReviewer(event.target.value))} /></label>
      <label className="field"><span>判断</span><select aria-label="判断" value={verdict} onChange={event => change(() => setVerdict(event.target.value === 'good' ? 'good' : 'bad'))}><option value="bad">有问题</option><option value="good">认可</option></select></label>
      <label className="field full"><span>反馈说明</span><textarea value={note} maxLength={16_000} required onChange={event => change(() => setNote(event.target.value))} /></label>
      <button className="secondary-button" type="submit">{target.kind === 'case-quality' ? '保存用例反馈' : '保存试验反馈'}</button>
    </fieldset></form>
    <button className="text-button" disabled={working} onClick={() => void read(0, operation.current ?? undefined)}>{operation.current ? '检查原反馈' : '刷新反馈'}</button>
    {message && <p role="status">{message}</p>}
  </section>;
}

export function EvaluationScores({ scores }: { scores: EvaluationScoreView[] }) {
  return <>{([['formal', '评测指标'], ['guardrail', '必需约束'], [null, '历史检查']] as const).map(([category, label]) => {
    const rows = scores.filter(score => score.category === category);
    return rows.length === 0 ? null : <section key={label} aria-label={label}><h3>{label}</h3><div className="evaluation-table-wrap"><table>
      <thead><tr><th>指标</th><th>评测结果</th><th>说明</th></tr></thead>
      <tbody>{rows.map((score, index) => <tr key={index}><td>{score.name}</td>
        <td>{statusName(score.status)}{score.value === null ? '' : ` · ${percent.format(score.value)}`}{score.required ? ' · 必需' : ''}</td>
        <td>{score.reason}<p>{score.applicabilityReason}</p></td></tr>)}</tbody>
    </table></div></section>;
  })}</>;
}

function SavedResult({ executionId, blocked }: { executionId: string; blocked: boolean }) {
  const [result, setResult] = useState<EvaluationResult | null>(null), [view, setView] = useState<EvaluationResult['view']>('summary');
  const [trialId, setTrialId] = useState(''), [trialOptions, setTrialOptions] = useState<EvaluationResult['trials']>([]);
  const [message, setMessage] = useState<string | null>(null), [working, setWorking] = useState(false), generation = useRef(0), gate = useRef(false);
  const [needsReceiptRead, setNeedsReceiptRead] = useState(false);
  async function read(nextView = view, nextTrial = trialId, offset = 0) {
    const ticket = ++generation.current; setMessage(null);
    try {
      const response = await window.flowmate.queryEvaluationResult({ executionId, view: nextView, ...(nextTrial ? { trialId: nextTrial } : {}), offset,
        ...(offset && result ? { viewId: result.viewId } : {}) });
      if (ticket !== generation.current) return false;
      if (!response.ok) { setMessage(evaluationMessage(response.error.message)); return false; }
      setResult(response.data); setView(nextView); setTrialId(nextTrial); setNeedsReceiptRead(false);
      if (nextView === 'summary' && !nextTrial) setTrialOptions(response.data.trials);
      return true;
    } catch (error) { if (ticket === generation.current) setMessage(errorText(error)); }
    return false;
  }
  useEffect(() => { void read('summary', ''); return () => { generation.current++; }; }, []);
  async function upload() {
    if (blocked || gate.current || needsReceiptRead) return; gate.current = true; setWorking(true); setMessage(null);
    try {
      const reply = await window.flowmate.exportEvaluation({ executionId, operationId: id() });
      if (!reply.ok) {
        setMessage(evaluationMessage(reply.error.message));
        if (['evaluation_response_unknown', 'evaluation_worker_exited', 'evaluation_write_failed', 'evaluation_protocol_invalid', 'evaluation_export_failed'].includes(reply.error.code))
          setNeedsReceiptRead(true);
      }
      else if (await read()) setMessage('已刷新导出状态。');
      else setNeedsReceiptRead(true);
    } catch (error) { setMessage(errorText(error)); setNeedsReceiptRead(true); }
    finally { gate.current = false; setWorking(false); }
  }
  const summary = result?.summary, selectedTrial = trialOptions.find(trial => trial.trialId === trialId);
  return <section className="panel evaluation-result" aria-label="已保存的评测"><div className="panel-head"><h2>{summary ? executionLabel(summary) : '已保存的评测'}</h2>
    <button className="text-button" onClick={() => void read()} disabled={working}>刷新结果</button></div>
    {message && <p role="status">{message}</p>}
    {result && summary && <><div className="evaluation-facts"><span>执行：{summary.executionComplete ? '已完成' : '未完成'}</span>
      <span>评分：{summary.scoring === 'complete' ? '已完成' : '待完成'}</span><span>计划 {summary.plannedTrials} 次</span>
      {summary.evidenceComplete === false && <span>证据不完整</span>}</div>
      {result.sourceInvalidation && <p role="alert">原评测材料已变化，此结果不能用于验证当前材料。</p>}
      {result.gaps.length > 0 && <ul aria-label="证据缺口">{result.gaps.map((gap, index) => <li key={index}>{evidenceKinds[gap.kind]}{gap.reason === 'missing' ? '缺失' : '不可用'}</li>)}</ul>}
      <div className="form-grid"><label className="field"><span>结果视图</span><select aria-label="结果视图" value={view} onChange={event => void read(event.target.value as EvaluationResult['view'], trialId)}>
        {Object.entries(resultModes).map(([name, label]) => <option key={name} value={name}>{label}</option>)}</select></label>
        <label className="field"><span>试验</span><select aria-label="试验" value={trialId} onChange={event => void read(view, event.target.value)}><option value="">全部试验</option>
          {trialOptions.map(trial => <option value={trial.trialId} key={trial.trialId}>{trial.caseName} · 第 {trial.repetition} 次</option>)}</select></label></div>
      {view === 'summary' && !trialId && <div className="evaluation-table-wrap"><table><thead><tr><th>用例</th><th>执行</th><th>评分</th></tr></thead>
        <tbody>{result.trials.map(trial => <tr key={trial.trialId}><td><button className="text-button" onClick={() => void read('scores', trial.trialId)}>{trial.caseName} · 第 {trial.repetition} 次</button></td>
          <td>{statusName(trial.executionStatus)}</td><td>{statusName(trial.status)}<p>{trial.reason}</p></td></tr>)}</tbody></table></div>}
      {view === 'scores' && <EvaluationScores scores={result.scores} />}
      <Paging page={result.page} onPage={offset => void read(view, trialId, offset)} disabled={working} />
      <details><summary>报告导出</summary>
        {summary.export && <p>导出状态：{statusName(summary.export.status)}</p>}
        <p>上传或重发使用已保存报告。刷新不会上传。</p>
        {needsReceiptRead && <p>请先刷新结果，核对上次导出状态。</p>}
        <button className="secondary-button" onClick={() => void upload()} disabled={working || blocked || needsReceiptRead || !summary.endedAt || summary.scoring !== 'complete' || summary.evidenceComplete !== true}>上传或重发报告</button></details>
      {selectedTrial && <FeedbackPanel key={selectedTrial.trialId} target={{ kind: 'run-feedback', executionId, caseId: selectedTrial.caseId, trialId: selectedTrial.trialId }}
        blocked={blocked || working} writable={!!summary.endedAt && summary.scoring === 'complete' && summary.evidenceComplete === true} />}
    </>}
  </section>;
}

function CompareResults({ items, catalog }: { items: EvaluationExecutionList['items']; catalog: Catalog | null }) {
  const [left, setLeft] = useState(''), [right, setRight] = useState(''), [comparison, setComparison] = useState<EvaluationComparison | null>(null);
  const [message, setMessage] = useState<string | null>(null), [originals, setOriginals] = useState<EvaluationResult['summary'][]>([]), sequence = useRef(0);
  useEffect(() => () => { sequence.current++; }, []);
  async function compare() {
    const ticket = ++sequence.current; setComparison(null); setOriginals([]); setMessage(null);
    try {
      const result = await window.flowmate.compareEvaluation({ left, right }); if (ticket !== sequence.current) return;
      if (result.ok) setComparison(result.data);
      else {
        setMessage(evaluationMessage(result.error.message));
        const values = await Promise.all([left, right].map(executionId => window.flowmate.queryEvaluationResult({ executionId, view: 'summary' })));
        if (ticket === sequence.current) setOriginals(values.flatMap(value => value.ok ? [value.data.summary] : []));
      }
    } catch (error) { if (ticket === sequence.current) setMessage(errorText(error)); }
  }
  return <details className="panel evaluation-comparison"><summary>对比已保存的评测</summary><div className="form-grid">
    {(['left', 'right'] as const).map(side => <label className="field" key={side}><span>{side === 'left' ? '对比前' : '对比后'}</span>
      <select aria-label={side === 'left' ? '对比前' : '对比后'} value={side === 'left' ? left : right} onChange={event => { sequence.current++; setComparison(null); setOriginals([]); setMessage(null); (side === 'left' ? setLeft : setRight)(event.target.value); }}><option value="">选择评测结果</option>
        {items.map(item => <option key={item.executionId} value={item.executionId}>{executionLabel(item.summary)}</option>)}</select></label>)}
    <button className="secondary-button" disabled={!left || !right || left === right} onClick={() => void compare()}>对比结果</button></div>
    {message && <p role="status">{message} 评测条件不同，这些结果只能分别参考。</p>}
    {comparison && <div className="evaluation-table-wrap"><table><thead><tr><th>用例</th><th>对比前</th><th>对比后</th></tr></thead><tbody>
      {comparison.rows.map((row, index) => <tr key={`${row.caseId}:${row.repetition}`}><td>{catalog?.items.find(item => item.caseId === row.caseId)?.name ?? `用例 ${index + 1}`} · 第 {row.repetition} 次</td>
        <td>{statusName(row.before)}</td><td>{statusName(row.after)}</td></tr>)}</tbody></table></div>}
    {originals.length > 0 && <ul>{originals.map(summary => <li key={summary.executionId}>{executionLabel(summary)} · {summary.executionComplete ? '已完成' : '未完成'}</li>)}</ul>}
  </details>;
}

export function EvaluationPage({ desktop, control, revision, onControl, onModels, traceTarget, onOpenActivity }: Props) {
  const [catalog, setCatalog] = useState<Catalog | null>(null), [executions, setExecutions] = useState<EvaluationExecutionList | null>(null);
  const [datasetId, setDatasetId] = useState('all'), [selection, setSelection] = useState('smoke'), [caseId, setCaseId] = useState('');
  const [repeat, setRepeat] = useState('1'), [judge, setJudge] = useState('auto'), [limits, setLimits] = useState<Record<string, string>>({});
  const [environment, setEnvironment] = useState('');
  const [preview, setPreview] = useState<EvaluationPreview | null>(null), [inspected, setInspected] = useState<CaseView | null>(null);
  const [selectedExecution, setSelectedExecution] = useState(''), [setupOpen, setSetupOpen] = useState(false), [message, setMessage] = useState<string | null>(null);
  const [working, setWorking] = useState(false), gate = useRef(false), generation = useRef(0), readSequence = useRef(0), historySequence = useRef(0);
  const blocked = evaluationBusy(control);
  const datasets = [...new Map(catalog?.items.map(item => [item.datasetId, { id: item.datasetId, version: item.datasetVersion }]) ?? []).values()];
  const cases = catalog?.items.filter(item => item.datasetId === datasetId) ?? [];
  const change = (edit: () => void) => { generation.current++; setPreview(null); setInspected(null); setMessage(null); edit(); };
  async function catalogRead(offset = 0) {
    const ticket = ++readSequence.current;
    try {
      const result = await window.flowmate.queryEvaluationCatalog({ view: 'list', offset, limit: 200, ...(offset && catalog ? { viewId: catalog.viewId } : {}) });
      if (ticket !== readSequence.current) return;
      if (result.ok && result.data.view === 'list') setCatalog(result.data); else if (!result.ok) setMessage(evaluationMessage(result.error.message));
    } catch (error) { if (ticket === readSequence.current) setMessage(errorText(error)); }
  }
  async function historyRead(offset = 0) {
    const ticket = ++historySequence.current;
    try {
      const result = await window.flowmate.listEvaluationExecutions({ offset, ...(offset && executions ? { viewId: executions.viewId } : {}) });
      if (ticket !== historySequence.current) return;
      if (result.ok) setExecutions(result.data); else setMessage(evaluationMessage(result.error.message));
    } catch (error) { if (ticket === historySequence.current) setMessage(errorText(error)); }
  }
  async function controlRead(ticket = generation.current) {
    const current = revision();
    try {
      const result = await window.flowmate.queryEvaluationControl();
      if (ticket !== generation.current) return false;
      if (result.ok) { onControl(result.data, current); return true; }
      setMessage(evaluationMessage(result.error.message));
    } catch (error) { if (ticket === generation.current) setMessage(errorText(error)); }
    return false;
  }
  useEffect(() => { void catalogRead(); void historyRead(); void controlRead(); return () => { generation.current++; readSequence.current++; historySequence.current++; }; }, []);
  useEffect(() => {
    if (preview && desktop && desktop.settings.revision > preview.settings.revision) {
      generation.current++; setPreview(null); setMessage('评测模型设置已变化，请重新预览。');
    }
  }, [desktop?.settings.revision, preview?.settings.revision]);
  async function action(work: () => Promise<void>) {
    if (gate.current) return; gate.current = true; setWorking(true); setMessage(null);
    try { await work(); } catch (error) { setMessage(errorText(error)); }
    finally { gate.current = false; setWorking(false); }
  }
  async function inspect(offset = 0) {
    const ticket = generation.current;
    const result = await window.flowmate.queryEvaluationCatalog({ view: 'case', datasetId, caseId, offset,
      ...(offset && inspected ? { caseViewId: inspected.caseViewId } : {}) });
    if (ticket !== generation.current) return;
    if (result.ok && result.data.view === 'case') setInspected(result.data); else if (!result.ok) setMessage(evaluationMessage(result.error.message));
  }
  async function makePreview() {
    const ticket = generation.current, numbers = Object.fromEntries(Object.entries(limits).filter(([, value]) => value.trim()).map(([key, value]) => [key, Number(value)]));
    const { timeoutMs, trialTimeoutMs, stopGraceMs, ...budget } = numbers;
    const request = EvaluationPreviewRequestSchema.safeParse({ datasetId, selection, ...(selection === 'case' ? { caseId } : {}), repeat: Number(repeat), judge,
      configuration: { ...(timeoutMs === undefined ? {} : { timeoutMs }), ...(stopGraceMs === undefined ? {} : { stopGraceMs }),
        ...(trialTimeoutMs === undefined ? {} : { trialTimeoutMs }),
        ...(environment.trim() ? { environment: environment.trim() } : {}), ...(Object.keys(budget).length ? { budget } : {}) } });
    if (!request.success) { setMessage('请检查数据集、用例、次数和运行限制。'); return; }
    const result = await window.flowmate.previewEvaluation(request.data); if (ticket !== generation.current) return;
    if (!result.ok) { setMessage(evaluationMessage(result.error.message)); return; }
    if (await controlRead(ticket) && ticket === generation.current) setPreview(result.data);
  }
  async function start() {
    if (!preview?.ready || blocked) return;
    const request = { previewId: preview.previewId, requestId: id() }, current = revision(), ticket = generation.current; setPreview(null);
    try {
      const result = await window.flowmate.startEvaluation(request);
      if (ticket !== generation.current) return;
      if (result.ok) onControl(result.data, current); else setMessage(evaluationMessage(result.error.message));
    } catch (error) { if (ticket !== generation.current) return; setMessage(errorText(error)); }
    const queryRevision = revision(), refreshed = await window.flowmate.queryEvaluationControl({ requestId: request.requestId });
    if (ticket !== generation.current) return;
    if (refreshed.ok) onControl(refreshed.data, queryRevision);
  }
  return <section className="page-content evaluation-page"><div className="page-heading"><h1>评测</h1><div className="button-row">
    <button className="secondary-button" onClick={onModels}>配置评测模型</button>
    <button className="primary-button" onClick={() => setSetupOpen(open => !open)} aria-expanded={setupOpen}>新建评测</button></div></div>
    {message && <div className="notice bad" role="status">{message}</div>}
    <div className="evaluation-layout"><aside className="panel evaluation-history"><div className="panel-head"><h2>已保存的评测</h2>
      <button className="text-button" onClick={() => void historyRead()}>刷新历史</button></div>
      {!executions && <p>正在加载已保存的评测…</p>}{executions?.items.length === 0 && <p>暂无评测记录。</p>}
      {executions?.items.map(item => <div key={item.executionId}><button className="text-button" onClick={() => setSelectedExecution(item.executionId)} aria-pressed={selectedExecution === item.executionId}>{executionLabel(item.summary)}</button>
        <small>{item.summary?.scoring === 'complete' ? '评分已完成' : '评分待完成'}</small></div>)}
      {executions && <Paging page={executions.page} onPage={offset => void historyRead(offset)} />}</aside>
      <div className="evaluation-main">
      {selectedExecution && <SavedResult key={selectedExecution} executionId={selectedExecution} blocked={blocked || working} />}
      {executions && executions.items.length > 1 && <CompareResults items={executions.items} catalog={catalog} />}
      {setupOpen && <section className="panel"><div className="panel-head"><h2>评测设置</h2><button className="text-button" onClick={() => void catalogRead()}>刷新用例</button></div>
        {catalog?.items.length === 0 && <p>暂无可用用例。</p>}
        <fieldset className="form-grid" disabled={blocked || working}><label className="field"><span>数据集</span><select aria-label="数据集" value={datasetId} onChange={event => change(() => { setDatasetId(event.target.value); setCaseId(''); })}>
          <option value="all">所有基准数据集</option>{datasets.map(dataset => <option key={dataset.id} value={dataset.id}>{dataset.id} · v{dataset.version}</option>)}</select></label>
          <label className="field"><span>范围</span><select aria-label="范围" value={selection} onChange={event => change(() => setSelection(event.target.value))}><option value="smoke">快速检查</option><option value="full">全部用例</option><option value="case">单个用例</option></select></label>
          {selection === 'case' && <label className="field full"><span>用例</span><select aria-label="用例" value={caseId} onChange={event => change(() => setCaseId(event.target.value))}><option value="">选择单个数据集中的用例</option>{cases.map(task => <option value={task.caseId} key={task.caseId}>{task.name}</option>)}</select></label>}
          <label className="field"><span>每个用例的次数</span><input type="number" min={1} max={20} value={repeat} onChange={event => change(() => setRepeat(event.target.value))} /></label>
          <label className="field"><span>评分模型使用方式</span><select aria-label="评分模型使用方式" value={judge} onChange={event => change(() => setJudge(event.target.value))}><option value="auto">自动</option><option value="required">适用时必需</option><option value="off">关闭（未测项目保持未测）</option></select></label>
          <label className="field full"><span>环境</span><input value={environment} maxLength={80} placeholder="使用默认设置" spellCheck={false}
            onChange={event => change(() => setEnvironment(event.target.value))} /></label>
          <details className="field full"><summary>运行限制</summary><div className="form-grid">{[['maxModelCalls', '模型请求次数'], ['maxToolCalls', '工具调用次数'], ['toolTimeoutMs', '工具超时（毫秒）'], ['trialTimeoutMs', '试验超时（毫秒）'], ['timeoutMs', '执行超时（毫秒）'], ['stopGraceMs', '停止等待（毫秒）']].map(([key, label]) =>
            <label className="field" key={key}><span>{label}</span><input type="number" min={1} step={1} value={limits[key!] ?? ''} placeholder="使用默认设置" onChange={event => change(() => setLimits({ ...limits, [key!]: event.target.value }))} /></label>)}</div></details>
          <button className="secondary-button" disabled={!catalog?.items.length} onClick={() => void action(makePreview)}>预览评测</button>
          <button className="text-button" disabled={selection !== 'case' || !caseId || datasetId === 'all'} onClick={() => void action(() => inspect())}>查看用例</button>
        </fieldset>{catalog && <Paging page={catalog.page} onPage={offset => void catalogRead(offset)} disabled={working} />}
        {preview && <section aria-label="评测预览"><h3>评测预览</h3><p>{preview.plan.caseCount} 个用例，计划 {preview.plan.total} 次试验。</p>
          <p>{preview.plan.judgeRequired ? '本次评测需要评分模型。' : '本次评测无需评分模型。'} 预览不会发送请求。</p>
          {preview.issues.length > 0 && <p role="alert">当前评测设置有待处理的问题。请核对所选用例、模型和运行设置。</p>}</section>}
        <button className="primary-button" disabled={!preview?.ready || blocked || working} onClick={() => void action(start)}>开始评测</button>
      </section>}
      {control && control.state !== 'idle' && <section className="panel" aria-label="评测进度"><div className="panel-head"><h2>本次评测</h2><button className="text-button" onClick={() => void controlRead()}>刷新进度</button></div>
        <p role="status">{statusName(control.outcome ?? control.state)}{control.stop === 'unconfirmed' && control.state !== 'stop-unconfirmed' ? ' · 停止结果待确认' : ''}</p>
        {control.progress?.phase && <p>{evaluationPhase[control.progress.phase]}</p>}
        {control.progress?.trialIndex !== undefined && control.progress.trialsPerCase !== undefined && <p>当前用例：{control.progress.trialIndex} / {control.progress.trialsPerCase} 次</p>}
        {control.errors.length > 0 && <p role="alert">本次评测遇到问题，请查看已保存结果或刷新进度。</p>}
        {control.executionIds.map((executionId, index) => <button className="text-button" key={executionId} data-testid={`evaluated-${executionId}`} onClick={() => setSelectedExecution(executionId)}>查看结果 {index + 1}</button>)}</section>}
      {inspected && <section className="panel" aria-label="用例内容"><div className="panel-head"><h2>{inspected.name}</h2><button className="text-button" onClick={() => void action(() => inspect())}>刷新用例</button></div>
        <p>{inspected.fileCount} 份可用材料</p><pre className="evaluation-text">{inspected.summary}</pre>
        {inspected.summaryTruncated && <p role="alert">任务摘要已截断，请读取完整任务要求后再反馈。</p>}
        {inspected.gaps.length > 0 && <p role="alert">有 {inspected.gaps.length} 份用例材料缺失或不可用。</p>}<details><summary>用例要求、参考答案与材料</summary><pre className="evaluation-text">{inspected.text}</pre></details>
        <Paging page={inspected.page} onPage={offset => void action(() => inspect(offset))} disabled={working} /><p>可切换分页查看剩余材料。</p>
        <FeedbackPanel key={inspected.caseViewId} target={{ kind: 'case-quality', datasetId: inspected.datasetId, caseId: inspected.caseId }} caseViewId={inspected.caseViewId}
          writable={!inspected.summaryTruncated} blocked={blocked || working} /></section>}
    </div></div>
    <details data-testid="evaluation-maintenance" open={traceTarget ? true : undefined}><summary>维护评测样本与实验</summary>
      <EvaluationLoop blocked={blocked || working} traceTarget={traceTarget} productRoot={desktop?.userDataPath} onOpenActivity={onOpenActivity} onOpenExecution={setSelectedExecution} />
    </details>
  </section>;
}
