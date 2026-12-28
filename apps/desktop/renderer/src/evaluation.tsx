import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { EvaluationPreviewRequestSchema, type EvaluationCatalog, type EvaluationComparison, type EvaluationControlState,
  type EvaluationExecutionList, type EvaluationFeedbackList, type EvaluationFeedbackTarget, type EvaluationPreview,
  type EvaluationResult, type EvaluationScoreView, type EvaluationReadPageSchema, type EvaluationFailureMode } from '../../../../packages/contracts/src/evaluation.ts';
import type { DesktopState } from '@flowmate/contracts';
import type { z } from 'zod';
import { evaluationBusy } from './evaluation-state.ts';
import { EvaluationModels } from './evaluation-models.tsx';
import { EvaluationMetrics, metricCategoryName, metricRule, type MetricCategory } from './evaluation-metrics.tsx';
import type { MetricDefinition } from '../../../../agent-eval/src/scoring/catalog.ts';
import './evaluation-workbench.css';

type Catalog = Extract<EvaluationCatalog, { view: 'list' }>;
type CaseView = Extract<EvaluationCatalog, { view: 'case' }>;
type Props = { desktop: DesktopState | null; control: EvaluationControlState | null;
  sidebar?: HTMLElement | null; onStop(): void;
  revision(): number; onControl(value: EvaluationControlState, revision: number): void; onModelSettingsSaved(): Promise<void> };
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
const qualityNumber = new Intl.NumberFormat('zh-CN', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const failureModeLabels: Record<EvaluationFailureMode, string> = {
  task: '任务未达标', tool: '工具或参数问题', evidence: '证据不足', execution: '执行异常', scoring: '评分异常',
};
type FailureFilter = NonNullable<EvaluationResult['failureMode']>;
const resultModes = { summary: '结果概览', scores: '评分', answer: '原回答', evidence: '操作证据' } as const;
const evidenceKinds = { trial: '试验', observation: '观察', events: '事件', artifact: '材料', export: '导出' } as const;
function EvaluationStatus({ label, tone = 'neutral' }: { label: string; tone?: 'neutral' | 'positive' | 'negative' | 'warning' }) {
  return <span className="eval-status" data-tone={tone}>{label}</span>;
}
function OutcomeStatus({ status }: { status: string | null | undefined }) {
  let tone: 'neutral' | 'positive' | 'negative' | 'warning' = 'neutral';
  if (status === 'PASS' || status === 'completed' || status === 'complete') tone = 'positive';
  else if (status === 'FAIL' || status === 'ERROR' || status === 'failed' || status === 'error') tone = 'negative';
  else if (status === 'UNJUDGEABLE' || status === 'timeout') tone = 'warning';
  return <EvaluationStatus label={statusName(status)} tone={tone} />;
}
function executionLabel(summary: EvaluationResult['summary'] | null) {
  return summary ? `${summary.executionModel?.name ?? summary.conditions?.agent.model ?? '执行模型未知'} · ${new Date(summary.startedAt).toLocaleString('zh-CN')}` : '评测记录暂不可用';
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
  return <>{([['formal', '评测指标'], ['guardrail', '必需约束'], ['diagnostic', '诊断指标'], [null, '历史检查']] as const).map(([category, label]) => {
    const rows = scores.filter(score => score.category === category);
    return rows.length === 0 ? null : <section className="eval-score-section" key={label} aria-label={label}><h3>{label}</h3><div className="evaluation-table-wrap"><table>
      <thead><tr><th>指标</th><th>评测结果</th><th>说明</th></tr></thead>
      <tbody>{rows.map((score, index) => <tr key={index}><td>{score.name}</td>
        <td><OutcomeStatus status={score.status} />{score.value === null ? '' : ` · ${percent.format(score.value)}`}{score.required ? ' · 必需' : ''}</td>
        <td>{score.reason}<p>{score.applicabilityReason}</p></td></tr>)}</tbody>
    </table></div></section>;
  })}</>;
}

export function EvaluationGateDetails({ status, report, scores }: {
  status: NonNullable<EvaluationResult['trial']>['status'];
  report?: NonNullable<EvaluationResult['trial']>['researchReport'];
  scores: EvaluationScoreView[];
}) {
  const gate = { PASS: '门禁通过', FAIL: '门禁未通过', ERROR: '门禁判定异常',
    UNJUDGEABLE: '门禁无法判定', NOT_RUN: '试验未运行' }[status];
  const blockers = scores.filter(score => score.required && score.metricId !== 'task-success'
    && ['FAIL', 'ERROR', 'UNJUDGEABLE', 'NOT_RUN'].includes(score.status));
  return <section className="eval-reading" aria-label="门禁判定">
    <h3>{gate}</h3>
    {report && <p>{report.saved ? '报告已保存' : '尚未保存报告'}
      {report.semanticReview && ' · ' + { verified: '语义复核通过', rejected: '语义复核未通过', no_findings: '语义复核无待核发现' }[report.semanticReview]}</p>}
    {blockers.length > 0 && <ul aria-label="必需判据">{blockers.map(score => <li key={score.metricId}>
      <strong>{score.name}</strong> · {score.statistics?.numerator != null && score.statistics?.denominator != null
        ? `${score.statistics.numerator} / ${score.statistics.denominator} ${score.statistics.unit}` : score.reason}
    </li>)}</ul>}
  </section>;
}

export function RunQuality({ summary, onFailure, breakdown = false }: {
  summary: EvaluationResult['summary']; onFailure?(mode: EvaluationFailureMode): void; breakdown?: boolean;
}) {
  const { outcomes, quality } = summary;
  if (!quality || !outcomes) return <p className="eval-secondary">本次指标暂不可用。</p>;
  const total = summary.plannedTrials;
  const gaps = [
    quality.executionErrors && quality.executionErrors + ' 次执行异常',
    quality.scoringErrors && quality.scoringErrors + ' 次评分异常',
    quality.unjudgeable && quality.unjudgeable + ' 次无法判定',
    quality.notRun && quality.notRun + ' 次未运行',
  ].filter(Boolean).join(' · ');
  const incomplete = quality.applicableScores === null || quality.countedScores < quality.applicableScores ||
    summary.evidenceComplete === false || summary.scoring !== 'complete';
  const coverage = quality.applicableScores === null
    ? `计入 ${quality.countedScores} 条分数 · 适用总数未知`
    : `计入 ${quality.countedScores} / ${quality.applicableScores} 条分数`;
  let scoreNotes = coverage;
  if (quality.score === null) scoreNotes = summary.scoring === 'pending' ? '评分尚未完成' : '暂无可计入的实测分数';
  return <section className="eval-run-quality" aria-label="本次评测指标">
    <dl className="eval-quality-grid">
      <div><dt>门禁通过率</dt><dd className="eval-quality-value">{total ? percent.format(outcomes.passed / total) : '—'}</dd>
        <dd className="eval-secondary">{total ? `${outcomes.passed} / ${total} 次试验通过` : '暂无试验'} · 未判定 {outcomes.unmeasured} 次</dd>
        </div>
      <div><dt>综合质量得分</dt><dd className="eval-quality-value">{quality.score === null ? '—' : qualityNumber.format(quality.score) + ' 分'}</dd>
        <dd className="eval-secondary">{scoreNotes}</dd>
        {quality.score !== null && incomplete && <dd className="eval-secondary">仅基于已计分项{summary.scoring === 'pending' ? ' · 评分尚未完成' : ''}</dd>}</div>
      <div><dt>主要失败模式</dt><dd>
        {quality.failureModes.length > 0 ? <ul className="eval-quality-failures">
          {quality.failureModes.slice(0, 3).map(({ mode, count }) => <li key={mode}>
            {onFailure ? <button type="button" className="text-button" onClick={() => onFailure(mode)}>{failureModeLabels[mode]} <span>{count} 次</span></button>
              : <span>{failureModeLabels[mode]} · {count} 次</span>}
          </li>)}
        </ul> : <span className="eval-secondary">{summary.evidenceComplete === false || summary.scoring !== 'complete' ? '暂无可确认的失败模式' : '未发现失败模式'}</span>}
      </dd></div>
    </dl>
    <div className="eval-quality-coverage" aria-label="本次数据覆盖">
      <span>{outcomes.passed} 次通过 · {outcomes.failed} 次未通过</span>
      {gaps && <span>{gaps}</span>}
      {incomplete && <EvaluationStatus label="结果或评分部分完成" tone="warning" />}
    </div>
    {breakdown && quality.metrics.length > 0 && <details className="eval-quality-breakdown"><summary>计分明细</summary>
      <div className="evaluation-table-wrap"><table aria-label="各指标计分覆盖"><thead><tr><th>指标</th><th>已计分</th><th>未计分</th></tr></thead>
        <tbody>{quality.metrics.map(metric => <tr key={JSON.stringify([metric.metricId, metric.version])}>
          <td>{metric.name}</td><td>{metric.counted}</td><td>{metric.unmeasured}</td></tr>)}</tbody>
      </table></div>
    </details>}
  </section>;
}

function SavedResult({ executionId, initialTrial = '', blocked, failures = false, initialFailureMode = 'all', onFailure, onTrialRead }: {
  executionId: string; initialTrial?: string; blocked: boolean; failures?: boolean; initialFailureMode?: EvaluationFailureMode | 'all';
  onFailure?(mode: EvaluationFailureMode): void;
  onTrialRead?(trial: EvaluationResult['trial']): void;
}) {
  const [result, setResult] = useState<EvaluationResult | null>(null), [view, setView] = useState<EvaluationResult['view']>('summary');
  const [trialId, setTrialId] = useState(''), [trialOptions, setTrialOptions] = useState<EvaluationResult['trials']>([]);
  const [message, setMessage] = useState<string | null>(null), [working, setWorking] = useState(false), generation = useRef(0), gate = useRef(false);
  const [needsReceiptRead, setNeedsReceiptRead] = useState(false);
  const [failureFilter, setFailureFilter] = useState<FailureFilter>(initialFailureMode);
  async function read(nextView = view, nextTrial = trialId, offset = 0, nextFilter = failureFilter) {
    const ticket = ++generation.current; setMessage(null);
    try {
      const response = await window.flowmate.queryEvaluationResult({ executionId, view: nextView, ...(nextTrial ? { trialId: nextTrial } : {}), offset,
        ...(failures && nextView === 'summary' && !nextTrial ? { failureMode: nextFilter } : {}),
        ...(offset && result ? { viewId: result.viewId } : {}) });
      if (ticket !== generation.current) return false;
      if (!response.ok) { setMessage(evaluationMessage(response.error.message)); return false; }
      setResult(response.data); setView(nextView); setTrialId(nextTrial); setNeedsReceiptRead(false);
      onTrialRead?.(nextTrial ? response.data.trial : undefined);
      setFailureFilter(nextFilter);
      if (nextView === 'summary' && !nextTrial) setTrialOptions(response.data.trials);
      return true;
    } catch (error) { if (ticket === generation.current) setMessage(errorText(error)); }
    return false;
  }
  useEffect(() => { void read(initialTrial ? 'scores' : 'summary', initialTrial); return () => { generation.current++; }; }, []);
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
  const summary = result?.summary, selectedTrial = result?.trial ?? trialOptions.find(trial => trial.trialId === trialId);
  const visibleTrials = result?.trials;
  return <section className={failures ? 'evaluation-result eval-failure-result' : 'panel evaluation-result eval-detail'}
    aria-label={failures ? '待复盘用例' : '已保存的评测'}>
    <header className="eval-view-heading"><h2>{failures ? '待复盘用例' : summary?.conditions?.agent.model ?? summary?.executionModel?.name ?? '已保存的评测'}</h2>
      <button className="text-button" onClick={() => void read()} disabled={working}>刷新结果</button>
      {summary && <p className="eval-secondary">
        {datasetName(summary.dataset.id)} · {selectionName(summary.selection)} · {new Date(summary.startedAt).toLocaleString('zh-CN')}
      </p>}</header>
    {message && <p role="status">{message}</p>}
    {result && summary && <><div className="eval-result-state">
      <EvaluationStatus label={summary.executionComplete ? '执行：已完成' : '执行：未完成'} tone={summary.executionComplete ? 'positive' : 'neutral'} />
      <EvaluationStatus label={summary.scoring === 'complete' ? '评分：已完成' : '评分：待完成'} tone={summary.scoring === 'complete' ? 'positive' : 'neutral'} />
      <span>计划 {summary.plannedTrials} 次</span>
      {summary.evidenceComplete === false && <EvaluationStatus label="证据不完整" tone="warning" />}</div>
      {!failures && <RunQuality summary={summary} onFailure={onFailure} breakdown />}
      {result.sourceInvalidation && <p role="alert">原评测材料已变化，此结果不能用于验证当前材料。</p>}
      {result.gaps.length > 0 && <ul aria-label="证据缺口">{result.gaps.map((gap, index) => <li key={index}>{evidenceKinds[gap.kind]}{gap.reason === 'missing' ? '缺失' : '不可用'}</li>)}</ul>}
      <div className="eval-detail-controls">
      {failures && view === 'summary' && !trialId && <label className="field"><span>失败类别</span>
        <select aria-label="失败类别" value={failureFilter} onChange={event => void read('summary', '', 0, event.target.value as FailureFilter)}>
          <option value="all">全部待复盘</option>
          <optgroup label="按类别">{Object.entries(failureModeLabels).map(([mode, label]) => <option value={mode} key={mode}>{label}</option>)}</optgroup>
          <optgroup label="按状态"><option value="failed">未通过</option><option value="unmeasured">未测</option></optgroup>
        </select></label>}
      <label className="field"><span>结果视图</span><select aria-label="结果视图" value={view} onChange={event => void read(event.target.value as EvaluationResult['view'], trialId)}>
        {Object.entries(resultModes).filter(([name]) => trialId || name === 'summary' || name === 'scores').map(([name, label]) => <option key={name} value={name}>{label}</option>)}</select></label>
        <label className="field"><span>试验</span><select aria-label="试验" value={trialId} onChange={event => void read(event.target.value ? view : 'summary', event.target.value)}><option value="">全部试验</option>
          {trialId && !trialOptions.some(item => item.trialId === trialId) &&
            <option value={trialId}>{selectedTrial ? selectedTrial.caseName + ' · 第 ' + selectedTrial.repetition + ' 次' : '当前试验'}</option>}
          {trialOptions.map(trial => <option value={trial.trialId} key={trial.trialId}>{trial.caseName} · 第 {trial.repetition} 次</option>)}</select></label></div>
      {view === 'summary' && !trialId && <div className="evaluation-table-wrap"><table><thead><tr><th>用例</th><th>执行</th><th>评分</th></tr></thead>
        <tbody>{visibleTrials?.map(trial => <tr key={trial.trialId}><td><button className="text-button" onClick={() => void read('scores', trial.trialId)}>{trial.caseName} · 第 {trial.repetition} 次</button></td>
          <td>{trial.executionIssue === 'model-connection' ? <EvaluationStatus label="执行模型连接失败" tone="negative" /> : <OutcomeStatus status={trial.executionStatus} />}</td>
          <td>{trial.executionIssue === 'model-connection' && trial.judgeGenerations === 0 ? <EvaluationStatus label="评分模型未调用" />
            : <><OutcomeStatus status={trial.status} /><p>{trial.reason}</p></>}</td></tr>)}</tbody></table></div>}
      {view === 'scores' && <>{selectedTrial?.executionIssue === 'model-connection' && selectedTrial.judgeGenerations === 0 &&
        <p role="status">执行模型连接失败。未取得可用于评分的结果，评分模型未调用。</p>}
        {selectedTrial && <EvaluationGateDetails status={selectedTrial.status} report={selectedTrial.researchReport} scores={result.scores} />}
        <EvaluationScores scores={result.scores} /></>}
      {view === 'answer' && <section className="eval-reading" aria-label="原回答"><h3>原回答</h3>
        {result.text ? <pre className="evaluation-text">{result.text}</pre> : <p>这次试验没有可读的已保存回答。</p>}</section>}
      {view === 'evidence' && <section className="eval-reading" aria-label="操作证据"><h3>操作证据</h3>
        {result.text ? <pre className="evaluation-text">{result.text}</pre> : <p>这次试验没有可读的操作证据。</p>}</section>}
      {view === 'summary' && !trialId && !visibleTrials?.length && <p>{failures ? '本页没有待复盘用例。' : '暂无试验记录。'}</p>}
      <Paging page={result.page} onPage={offset => void read(view, trialId, offset)} disabled={working} />
      <details className="eval-report-export"><summary>报告导出</summary>
        {summary.export && <p>导出状态：{statusName(summary.export.status)}</p>}
        <p>上传或重发使用已保存报告。刷新不会上传。</p>
        {needsReceiptRead && <p>请先刷新结果，核对上次导出状态。</p>}
        <button className="secondary-button" onClick={() => void upload()} disabled={working || blocked || needsReceiptRead || !summary.endedAt || summary.scoring !== 'complete' || summary.evidenceComplete !== true}>上传或重发报告</button></details>
      {selectedTrial && <FeedbackPanel key={selectedTrial.trialId} target={{ kind: 'run-feedback', executionId, caseId: selectedTrial.caseId, trialId: selectedTrial.trialId }}
        blocked={blocked || working} writable={!!summary.endedAt && summary.scoring === 'complete' && summary.evidenceComplete === true} />}
    </>}
  </section>;
}


type RunItem = EvaluationExecutionList['items'][number];
function useRunQuality(run?: RunItem) {
  const [loaded, setLoaded] = useState<{ run: RunItem; result: EvaluationResult | null } | null>(null);
  useEffect(() => {
    if (!run) return;
    let active = true;
    const requestedRun = run;
    async function readQuality() {
      try {
        const response = await window.flowmate.queryEvaluationResult({ executionId: requestedRun.executionId, view: 'quality' });
        if (active) setLoaded({ run: requestedRun, result: response.ok ? response.data : null });
      } catch {
        if (active) setLoaded({ run: requestedRun, result: null });
      }
    }
    void readQuality();
    return () => { active = false; };
  }, [run]);
  return loaded?.run === run ? loaded?.result : undefined;
}

type CaseItem = Catalog['items'][number];
type Pair = { name: string; repetition: number; left: string; right: string; leftTrial?: string; rightTrial?: string };
type Tab = 'overview' | 'cases' | 'runs' | 'models' | 'failures';
type Detail = { kind: 'setup'; quick?: true } | { kind: 'case'; item: CaseItem; fromSetup: boolean } | { kind: 'run'; executionId: string; trialId?: string };
const tabs: Array<{ key: Tab; label: string }> = [
  { key: 'overview', label: '概览' }, { key: 'cases', label: '用例' }, { key: 'runs', label: '运行记录' },
  { key: 'models', label: '模型对比' }, { key: 'failures', label: '失败复盘' },
];
const selectionName = (selection: string) => ({ smoke: '快速检查', full: '全部用例', holdout: '保留用例', case: '单个用例' })[selection] ?? '评测范围未知';
const datasetName = (name: string) => ({ 'flowmate-agent-v1': 'Flowmate Agent', 'flowmate-research-v1': '深度研究' })[name] ?? name;
const datasetKey = (id: string, version: number) => id + '/v' + version;
const smokeScope = '@smoke';
const smokeSourceDatasets = ['flowmate-agent-v1', 'flowmate-research-v1'];
function EvaluationCaseReading({ item }: { item: CaseView }) {
  if (item.page.offset !== 0 || item.summaryTruncated || !item.text.startsWith(item.summary))
    return <div className="eval-reading"><pre className="evaluation-text">{item.text}</pre></div>;
  const body = item.summary.replace(/^任务要求\n/, '');
  const requirementIndex = body.indexOf('\n预期结果\n• ');
  const task = requirementIndex < 0 ? body : body.slice(0, requirementIndex);
  const requirements = requirementIndex < 0 ? '' : body.slice(requirementIndex + '\n预期结果\n'.length);
  const materials = item.text.slice(item.summary.length).trim().replace(/^材料\n+/, '');
  return <div className="eval-case-reading">
    <section className="eval-reading"><h3>任务要求</h3><pre className="evaluation-text">{task}</pre></section>
    {materials && <section className="eval-reading"><h3>评测材料</h3><pre className="evaluation-text">{materials}</pre></section>}
    {requirements && <section className="eval-reading"><h3>预期结果</h3><pre className="evaluation-text">{requirements}</pre></section>}
  </div>;
}
const thinkingName = (value?: string | null) => value ? ({
  none: '关闭', off: '关闭', minimal: '最低', low: '低', medium: '中', high: '高', xhigh: '很高', max: '最高',
})[value] ?? '未知档位' : '档位未记录';
const runDescription = (summary: EvaluationResult['summary'] | null) => summary
  ? [executionLabel(summary), thinkingName(summary.executionModel?.thinking), selectionName(summary.selection),
    summary.executionComplete ? '执行完成' : '执行未完成', summary.scoring === 'complete' ? '评分完成' : '评分未完成'].join(' · ')
  : '评测记录暂不可用';

function scoringDescription(preview: EvaluationPreview) {
  if (preview.request.judge === 'off' || preview.plan.judgeMaxGenerations === 0) return '本次不使用评分模型';
  const model = preview.settings.judge;
  if (model && preview.settings.credentials.judge === 'configured')
    return '评分模型 ' + model.model + (preview.plan.judgeRequired ? ' · 必需' : ' · 自动');
  return preview.plan.judgeRequired ? '缺少必需的评分模型' : '评分模型未就绪，相关项目保持未测';
}

async function readDirectory<T>(read: (offset: number, viewId?: string) => Promise<{
  viewId: string; page: { nextOffset: number | null }; items: T[];
}>, current: () => boolean) {
  const items: T[] = [];
  let offset: number | null = 0, viewId: string | undefined;
  while (offset !== null && current()) {
    const page = await read(offset, viewId);
    items.push(...page.items);
    viewId = page.viewId;
    offset = page.page.nextOffset;
  }
  return current() ? items : null;
}

function CompareResults({ items, onPair, onOpen, smoke }: {
  items: RunItem[]; onPair(pair: Pair | null): void; onOpen(executionId: string, trialId?: string): void; smoke: boolean;
}) {
  const [left, setLeft] = useState(''), [right, setRight] = useState('');
  const [leftQuery, setLeftQuery] = useState(''), [rightQuery, setRightQuery] = useState('');
  const [comparison, setComparison] = useState<EvaluationComparison | null>(null), [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null), [filter, setFilter] = useState('all');
  const [sort, setSort] = useState(false), sequence = useRef(0);
  const leftItem = items.find(item => item.executionId === left), rightItem = items.find(item => item.executionId === right);
  function pickerLabel(item: RunItem) {
    const source = item.summary?.dataset;
    return smoke && source ? datasetName(source.id) + ' · v' + source.version + ' · ' + runDescription(item.summary) : runDescription(item.summary);
  }
  useEffect(() => () => { sequence.current++; }, []);
  useEffect(() => {
    sequence.current++; setComparison(null); setMessage(null); setLoading(false); onPair(null);
  }, [leftItem, rightItem, onPair]);
  function choose(side: 'left' | 'right', value: string) {
    sequence.current++;
    (side === 'left' ? setLeft : setRight)(value);
    setComparison(null); setMessage(null); setLoading(false); onPair(null);
  }
  async function compare() {
    const ticket = ++sequence.current;
    setComparison(null); setMessage(null); setLoading(true); onPair(null);
    try {
      const result = await window.flowmate.compareEvaluation({ left, right, mode: 'models' });
      if (ticket !== sequence.current) return;
      if (result.ok) setComparison(result.data);
      else setMessage(evaluationMessage(result.error.message));
    } catch (error) {
      if (ticket === sequence.current) setMessage(errorText(error));
    } finally {
      if (ticket === sequence.current) setLoading(false);
    }
  }
  const rows = comparison?.rows.filter(row => filter === 'all' || filter === 'changed' && row.before !== row.after
    || filter === 'failed' && [row.before, row.after].includes('FAIL')
    || filter === 'unmeasured' && [row.before, row.after].some(value => value !== 'PASS' && value !== 'FAIL')) ?? [];
  const metrics = comparison?.metrics ?? [];
  const orderedMetrics = sort ? [...metrics].sort((a, b) => Math.abs((b.after ?? 0) - (b.before ?? 0)) - Math.abs((a.after ?? 0) - (a.before ?? 0))) : metrics;
  const leftModel = leftItem?.summary?.executionModel?.name, rightModel = rightItem?.summary?.executionModel?.name;
  return <section className="evaluation-comparison eval-view-stack" aria-label="模型对比">
    <div className="panel eval-view-surface">
    <header className="eval-view-heading"><h2>模型对比</h2></header>
    {items.length < 2 && <p className="eval-secondary">{items.length ? '这个评测集还缺一条已保存结果。' : '这个评测集还没有可对比的运行。'}</p>}
    <div className="form-grid eval-comparison-pickers">
      {(['left', 'right'] as const).map(side => {
        const leading = side === 'left';
        const label = leading ? '基准结果' : '对照结果', value = leading ? left : right, query = leading ? leftQuery : rightQuery;
        const other = leading ? rightItem : leftItem, otherDataset = other?.summary?.dataset;
        return <div className="eval-picker" key={side}>
          <label className="field"><span>{label}</span><input type="search" aria-label={'查找' + label} value={query}
            placeholder="按模型或时间查找" onChange={event => (leading ? setLeftQuery : setRightQuery)(event.target.value)} /></label>
          <select aria-label={label} value={value} onChange={event => choose(side, event.target.value)}>
            <option value="">选择评测结果</option>
            {items.filter(item => item.executionId === value || pickerLabel(item).toLocaleLowerCase().includes(query.trim().toLocaleLowerCase())).map(item => {
              const source = item.summary?.dataset;
              const differentSource = smoke && otherDataset && (source?.id !== otherDataset.id || source.version !== otherDataset.version);
              return <option key={item.executionId} value={item.executionId}
                disabled={item.executionId === other?.executionId || Boolean(differentSource)}>{pickerLabel(item)}</option>;
            })}
          </select>
        </div>;
      })}
    </div>
    <div className="eval-view-actions">
      <button className="secondary-button" disabled={!leftItem || !rightItem || left === right || loading} onClick={() => void compare()}>{loading ? '正在核对…' : '查看对比'}</button>
      {leftItem && <button className="text-button" onClick={() => onOpen(left)}>查看基准原结果</button>}
      {rightItem && <button className="text-button" onClick={() => onOpen(right)}>查看对照原结果</button>}
    </div>
    </div>
    {message && <p role="status">{message} · 仅并列查看</p>}
    {comparison?.comparable === false && <section className="eval-comparison-note" aria-label="比较条件">
      <strong>评测条件不同或证据不足 · 仅并列查看</strong>
      <ul>{comparison.reasons?.map(reason => <li key={reason}>{reason}</li>)}</ul>
      <div className="eval-side-by-side"><p>{runDescription(leftItem?.summary ?? null)}</p><p>{runDescription(rightItem?.summary ?? null)}</p></div>
    </section>}
    {comparison?.comparable && <>
      <section className="panel eval-view-surface" aria-label="对比结果">
      <header className="eval-view-heading"><h3>指标差异</h3>
        <span className="eval-secondary">{comparison.evidenceKind === 'controlled' ? '受控测试结果' : comparison.evidenceKind === 'unknown' ? '运行来源未记录' : '已保存的模型评测'} · {comparison.rows.length} 对用例试验</span></header>
      {orderedMetrics.length > 0 && <div className="evaluation-table-wrap eval-metrics-table" aria-label="指标差异">
        <table><thead><tr><th>指标</th><th>成对样本</th><th>{leftModel ?? '基准结果'}{leftModel && <small>基准结果</small>}</th>
          <th>{rightModel ?? '对照结果'}{rightModel && <small>对照结果</small>}</th>
          <th><button type="button" className="text-button" aria-pressed={sort} onClick={() => setSort(!sort)}>差值</button></th></tr></thead>
          <tbody>{orderedMetrics.map((metric, index) => {
            const delta = metric.before == null || metric.after == null ? null : metric.after - metric.before;
            return <tr key={metric.name + index}><td>{metric.name}</td><td>{metric.samples}</td>
              <td>{metric.before === null ? metric.applicable ? '未测' : '不适用' : percent.format(metric.before)}</td>
              <td>{metric.after === null ? metric.applicable ? '未测' : '不适用' : percent.format(metric.after)}</td>
              <td>{delta === null ? '—' : (delta > 0 ? '+' : '') + (delta * 100).toFixed(1) + ' 个百分点'}
                {delta !== null && delta !== 0 && <small className={(metric.direction === 'up' ? delta > 0 : delta < 0) ? 'eval-improved' : 'eval-declined'}>
                  {(metric.direction === 'up' ? delta > 0 : delta < 0) ? '对照较好' : '基准较好'}</small>}</td></tr>;
          })}</tbody></table>
      </div>}
      </section>
      <section className="panel eval-view-surface" aria-label="对比用例">
      <label className="field eval-filter"><span>用例结果</span><select aria-label="用例结果" value={filter} onChange={event => setFilter(event.target.value)}>
        <option value="all">全部</option><option value="changed">结果变化</option><option value="failed">未通过</option><option value="unmeasured">未测</option>
      </select></label>
      {rows.length === 0 ? <p>当前筛选下没有对应的用例。</p> : <div className="evaluation-table-wrap"><table>
        <thead><tr><th>用例</th><th>基准结果</th><th>对照结果</th></tr></thead>
        <tbody>{rows.map(row => <tr key={row.caseId + '/' + row.repetition}><td>
          <button className="text-button" onClick={() => onPair({ name: row.name ?? '评测用例', repetition: row.repetition,
            left, right, leftTrial: row.leftTrialId, rightTrial: row.rightTrialId })}>{row.name ?? '评测用例'} · 第 {row.repetition} 次</button></td>
          <td><OutcomeStatus status={row.before} /></td><td><OutcomeStatus status={row.after} /></td></tr>)}</tbody>
      </table></div>}
      </section>
    </>}
  </section>;
}

export function EvaluationPage({ desktop, control, revision, onControl, onModelSettingsSaved, onStop, sidebar }: Props) {
  const [catalog, setCatalog] = useState<CaseItem[] | null>(null), [executions, setExecutions] = useState<RunItem[] | null>(null);
  const [dataset, setDataset] = useState(''), [tab, setTab] = useState<Tab>('overview'), [detail, setDetail] = useState<Detail | null>(null);
  const [metricRunId, setMetricRunId] = useState('');
  const [metricCategory, setMetricCategory] = useState<MetricCategory>('task');
  const [selectedMetric, setSelectedMetric] = useState<MetricDefinition | null>(null);
  const [datasetId, setDatasetId] = useState('all'), [selection, setSelection] = useState('smoke'), [caseId, setCaseId] = useState('');
  const [repeat, setRepeat] = useState('1'), [judge, setJudge] = useState('auto');
  const [preview, setPreview] = useState<EvaluationPreview | null>(null);
  const [modelsOpen, setModelsOpen] = useState(false);
  const modelReturn = useRef<{ element: HTMLElement; scroll: number } | null>(null);
  const [inspected, setInspected] = useState<CaseView | null>(null), [message, setMessage] = useState<string | null>(null);
  const [catalogError, setCatalogError] = useState(false), [historyError, setHistoryError] = useState(false);
  const [caseQuery, setCaseQuery] = useState(''), [caseCategory, setCaseCategory] = useState(''), [smokeOnly, setSmokeOnly] = useState(false);
  const [caseOffset, setCaseOffset] = useState(0), [runOffset, setRunOffset] = useState(0), [failedRun, setFailedRun] = useState('');
  const [failedMode, setFailedMode] = useState<EvaluationFailureMode | 'all'>('all');
  const [pairedCase, setPairedCase] = useState<Pair | null>(null);
  const [viewedTrial, setViewedTrial] = useState<{ executionId: string; trial: NonNullable<EvaluationResult['trial']> } | null>(null);
  const [working, setWorking] = useState(false), gate = useRef(false), generation = useRef(0), caseReadSequence = useRef(0);
  const readSequence = useRef(0), historySequence = useRef(0);
  const title = useRef<HTMLHeadingElement>(null), detailStart = useRef<HTMLButtonElement>(null);
  const failureHeading = useRef<HTMLHeadingElement>(null);
  const backTarget = useRef<{ element: HTMLElement | null; scroll: number } | null>(null);
  const blocked = evaluationBusy(control);

  const datasets = new Map<string, { id: string; version: number; runnable: boolean }>();
  for (const item of executions ?? []) {
    const value = item.summary?.dataset;
    if (value) datasets.set(datasetKey(value.id, value.version), { id: value.id, version: value.version, runnable: false });
  }
  for (const item of catalog ?? []) datasets.set(datasetKey(item.datasetId, item.datasetVersion), { id: item.datasetId, version: item.datasetVersion, runnable: true });
  const runnable = [...datasets.values()].filter(item => item.runnable);
  const readyForAll = smokeSourceDatasets.every(id => runnable.some(item => item.id === id));
  const smokeRuns = (executions ?? []).filter(item => item.summary?.selection === 'smoke' && smokeSourceDatasets.includes(item.summary.dataset.id));
  const smokeAvailable = readyForAll || smokeRuns.length > 0;
  const smokeSelected = dataset === smokeScope && smokeAvailable;
  const unclassified = executions?.some(item => item.summary === null) ?? false;
  const activeDataset = smokeSelected || dataset === 'unclassified' && unclassified ? undefined
    : datasets.get(dataset) ?? [...datasets.values()].find(item => item.runnable) ?? [...datasets.values()][0];
  const activeTitle = smokeSelected ? 'Smoke' : activeDataset && datasetName(activeDataset.id);
  let activeKey = '';
  if (smokeSelected) activeKey = smokeScope;
  else if (activeDataset) activeKey = datasetKey(activeDataset.id, activeDataset.version);
  else if (unclassified) activeKey = 'unclassified';
  const allCases = (catalog ?? []).filter(item => smokeSelected
    ? item.smoke && smokeSourceDatasets.includes(item.datasetId) : datasetKey(item.datasetId, item.datasetVersion) === activeKey);
  const caseMatches = allCases.filter(item => item.name.toLocaleLowerCase().includes(caseQuery.trim().toLocaleLowerCase())
    && (!caseCategory || item.category === caseCategory) && (!smokeOnly || item.smoke));
  const runs = smokeSelected ? smokeRuns : (executions ?? []).filter(item => item.summary
    ? datasetKey(item.summary.dataset.id, item.summary.dataset.version) === activeKey : activeKey === 'unclassified');
  const topRun = runs.find(item => item.summary !== null) ?? runs[0];
  const metricRun = runs.find(run => run.executionId === metricRunId && run.summary) ?? topRun;
  const runQuality = useRunQuality(tab === 'overview' && !detail && !modelsOpen && metricRun?.summary ? metricRun : undefined);
  const sourceCases = (catalog ?? []).filter(item => item.datasetId === datasetId);
  const smokeCount = allCases.filter(item => item.smoke).length;
  const setup = detail?.kind === 'setup';
  const smokeSetup = datasetId === smokeScope;
  const canStartSetup = smokeSelected ? readyForAll : activeDataset?.runnable;

  const change = (edit: () => void) => { generation.current++; setPreview(null); setMessage(null); edit(); };
  async function catalogRead() {
    const ticket = ++readSequence.current; setCatalogError(false);
    try {
      const all = await readDirectory(async (offset, viewId) => {
        const result = await window.flowmate.queryEvaluationCatalog({ view: 'list', offset, limit: 200, ...(viewId ? { viewId } : {}) });
        if (!result.ok || result.data.view !== 'list') throw Error('目录读取失败');
        return result.data;
      }, () => ticket === readSequence.current);
      if (all) setCatalog(all);
    } catch { if (ticket === readSequence.current) setCatalogError(true); }
  }
  async function historyRead() {
    const ticket = ++historySequence.current; setHistoryError(false);
    try {
      const all = await readDirectory(async (offset, viewId) => {
        const result = await window.flowmate.listEvaluationExecutions({ offset, limit: 200, ...(viewId ? { viewId } : {}) });
        if (!result.ok) throw Error('历史读取失败');
        return result.data;
      }, () => ticket === historySequence.current);
      if (all) setExecutions(all.sort((a, b) => (b.summary?.startedAt ?? '').localeCompare(a.summary?.startedAt ?? '')));
    } catch { if (ticket === historySequence.current) setHistoryError(true); }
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
  useEffect(() => {
    void catalogRead(); void controlRead();
    return () => { generation.current++; readSequence.current++; historySequence.current++; caseReadSequence.current++; };
  }, []);
  useEffect(() => { void historyRead(); }, [control?.endedAt]);
  useEffect(() => {
    if (preview && desktop && desktop.settings.revision > preview.settings.revision) {
      generation.current++; setPreview(null); setMessage('评测模型设置已变化，请重新预览。');
    }
  }, [desktop?.settings.revision, preview?.settings.revision]);
  useLayoutEffect(() => {
    if (!detail && !modelsOpen) return;
    const start = detailStart.current;
    const main = start?.closest('main');
    if (main) main.scrollTop = 0;
    start?.focus({ preventScroll: true });
  }, [detail?.kind, modelsOpen]);
  async function action(work: () => Promise<void>) {
    if (gate.current) return; gate.current = true; setWorking(true); setMessage(null);
    try { await work(); } catch (error) { setMessage(errorText(error)); }
    finally { gate.current = false; setWorking(false); }
  }
  function focusOrigin() {
    requestAnimationFrame(() => {
      const target = backTarget.current, main = title.current?.closest('main');
      if (main) main.scrollTop = target?.scroll ?? 0;
      if (target?.element?.isConnected) target.element.focus({ preventScroll: true });
      else title.current?.focus({ preventScroll: true });
    });
  }
  function open(next: Detail, trigger?: HTMLElement) {
    const main = title.current?.closest('main');
    if (!detail) backTarget.current = { element: trigger ?? (document.activeElement instanceof HTMLElement ? document.activeElement : null), scroll: main?.scrollTop ?? 0 };
    setMessage(null); setDetail(next);
  }
  function goBack() {
    if (modelsOpen) {
      setModelsOpen(false);
      requestAnimationFrame(() => {
        const target = modelReturn.current, main = title.current?.closest('main');
        if (target && main) main.scrollTop = target.scroll;
        target?.element.focus({ preventScroll: true });
        modelReturn.current = null;
      });
      return;
    }
    setMessage(null); setInspected(null); caseReadSequence.current++;
    if (detail?.kind === 'case' && detail.fromSetup) { setDetail({ kind: 'setup' }); return; }
    setDetail(null); focusOrigin();
    setViewedTrial(null);
  }
  function openRun(executionId: string, trialId?: string) { open({ kind: 'run', executionId, trialId }); }
  function selectTab(next: Tab) {
    setModelsOpen(false); setTab(next); setDetail(null); setPairedCase(null); setViewedTrial(null); setInspected(null); caseReadSequence.current++; setMessage(null);
  }
  function openFailure(executionId: string, mode: EvaluationFailureMode) {
    setFailedRun(executionId); setFailedMode(mode); selectTab('failures');
    requestAnimationFrame(() => failureHeading.current?.focus());
  }
  function chooseDataset(value: string) {
    setDataset(value); setCaseQuery(''); setCaseCategory(''); setSmokeOnly(false); setCaseOffset(0); setRunOffset(0); setFailedRun('');
    setMetricRunId(''); setMetricCategory('task'); setSelectedMetric(null);
    setFailedMode('all'); setModelsOpen(false);
    setDetail(null); setInspected(null); caseReadSequence.current++; setPairedCase(null); setViewedTrial(null);
    change(() => {});
  }
  function startSetup(trigger: HTMLElement, smokeAll = false) {
    const ready = activeDataset?.runnable ? activeDataset : runnable[0];
    const useSmoke = smokeAll || smokeSelected;
    if (smokeAll && !smokeSelected) chooseDataset(smokeScope);
    change(() => {
      setDatasetId(useSmoke ? smokeScope : ready?.id ?? 'all');
      setSelection('smoke'); setRepeat(useSmoke ? '2' : '1'); setCaseId(''); setJudge('auto');
    });
    setModelsOpen(false);
    open(smokeAll ? { kind: 'setup', quick: true } : { kind: 'setup' }, trigger);
    if (smokeAll) void action(() => makePreview({ datasetId: 'all', selection: 'smoke', repeat: 2, judge: 'auto', configuration: {} }));
  }
  function configureModels(trigger: HTMLElement) {
    modelReturn.current = { element: trigger, scroll: title.current?.closest('main')?.scrollTop ?? 0 };
    generation.current++;
    setPreview(null);
    setMessage(null);
    setModelsOpen(true);
  }
  function prepareCase(item: CaseItem) {
    if (blocked || working || !runnable.some(entry => entry.id === item.datasetId && entry.version === item.datasetVersion)) return;
    change(() => { setDatasetId(item.datasetId); setSelection('case'); setCaseId(item.caseId); setRepeat('1'); setJudge('auto'); });
    setDetail({ kind: 'setup' });
  }
  async function inspect(item: CaseItem, offset = 0) {
    const ticket = ++caseReadSequence.current;
    try {
      const result = await window.flowmate.queryEvaluationCatalog({ view: 'case', display: 'business', datasetId: item.datasetId, caseId: item.caseId, offset, limit: 32_000,
        ...(offset && inspected ? { caseViewId: inspected.caseViewId } : {}) });
      if (ticket !== caseReadSequence.current) return;
      if (result.ok && result.data.view === 'case') setInspected(result.data);
      else if (!result.ok) setMessage(evaluationMessage(result.error.message));
    } catch (error) { if (ticket === caseReadSequence.current) setMessage(errorText(error)); }
  }
  function openCase(item: CaseItem, trigger: HTMLElement, fromSetup = false) {
    setInspected(null);
    open({ kind: 'case', item, fromSetup }, trigger);
    void inspect(item);
  }
  async function makePreview(input?: z.input<typeof EvaluationPreviewRequestSchema>) {
    const ticket = generation.current;
    const request = EvaluationPreviewRequestSchema.safeParse(input ?? { datasetId: smokeSetup ? 'all' : datasetId, selection,
      ...(selection === 'case' ? { caseId } : {}), repeat: Number(repeat), judge, configuration: {} });
    if (!request.success) { setMessage('请检查评测集、用例和试验次数。'); return; }
    const result = await window.flowmate.previewEvaluation(request.data);
    if (ticket !== generation.current) return;
    if (!result.ok) { setMessage(evaluationMessage(result.error.message)); return; }
    if (await controlRead(ticket) && ticket === generation.current) setPreview(result.data);
  }
  async function start() {
    if (!preview?.ready || blocked) return;
    const request = { previewId: preview.previewId, requestId: id() }, current = revision(), ticket = generation.current;
    setPreview(null);
    try {
      const result = await window.flowmate.startEvaluation(request);
      if (ticket !== generation.current) return;
      if (result.ok) {
        onControl(result.data, current);
        selectTab('overview');
        requestAnimationFrame(() => {
          const main = title.current?.closest('main');
          if (main) main.scrollTop = 0;
          title.current?.focus({ preventScroll: true });
        });
      } else setMessage(evaluationMessage(result.error.message));
    } catch (error) { if (ticket !== generation.current) return; setMessage(errorText(error)); }
    const queryRevision = revision(), refreshed = await window.flowmate.queryEvaluationControl({ requestId: request.requestId });
    if (ticket === generation.current && refreshed.ok) onControl(refreshed.data, queryRevision);
  }
  const showProgress = control && (blocked || !detail && !modelsOpen && tab === 'overview' && control.state !== 'idle');
  const phase = control?.progress?.phase, recentProgress = control?.progress;
  const failureTarget = failedRun ? executions?.find(item => item.executionId === failedRun) ??
    { executionId: failedRun, summary: null } : topRun;
  const scopedCase = detail?.kind === 'case' ? detail.item : null;
  const scopedRun = detail?.kind === 'run' ? executions?.find(item => item.executionId === detail.executionId) : null;
  const browsing = !detail && !modelsOpen;
  const quickSetup = detail?.kind === 'setup' && detail.quick;
  const followedExecutionId = detail?.kind === 'run' ? detail.executionId : tab === 'failures' ? failureTarget?.executionId : undefined;
  const followedTrial = viewedTrial && viewedTrial.executionId === followedExecutionId ? viewedTrial.trial : null;
  function followTrial(executionId: string, trial: EvaluationResult['trial']) {
    setViewedTrial(trial ? { executionId, trial } : null);
  }
  function listPage(total: number, offset: number) {
    return { total, offset, limit: 20, nextOffset: offset + 20 < total ? offset + 20 : null, complete: offset + 20 >= total, unit: 'rows' as const };
  }

  return <section className="page-content evaluation-page eval-workbench">
    <div className="work-memory-context"><span>评测</span><small>桌面端</small></div>
    <header className="page-heading eval-workbench-heading"><div><h1 ref={title} tabIndex={-1}>评测中心</h1>
      <p>按评测集和运行记录核对结果、用例与评分依据。</p></div>
      <div className="button-row">
        <button className="secondary-button" disabled={modelsOpen || working} onClick={event => configureModels(event.currentTarget)}>配置评测模型</button>
        <button className="secondary-button" disabled={!readyForAll || blocked || working || modelsOpen}
          title={!readyForAll ? 'Agent 与深度研究评测集均可用时才能开始快速检查' : undefined}
          onClick={event => startSetup(event.currentTarget, true)}>快速检查</button>
        <button className="primary-button" disabled={!canStartSetup || blocked || working || modelsOpen} onClick={event => startSetup(event.currentTarget)}>新建评测</button>
      </div>
    </header>
    <div className="eval-workbench-toolbar">
    <div className="eval-dataset-bar">
      <label className="field"><span>评测集</span><select aria-label="评测集" value={activeKey} disabled={!browsing || !datasets.size && !unclassified && !smokeAvailable} onChange={event => chooseDataset(event.target.value)}>
        {!datasets.size && !unclassified && !smokeAvailable && <option value="">暂无可用评测集</option>}
        {smokeAvailable && <option value={smokeScope}>Smoke</option>}
        {[...datasets].map(([key, item]) => <option key={key} value={key}>{datasetName(item.id)} · v{item.version}{item.runnable ? '' : ' · 仅可回看'}</option>)}
        {unclassified && <option value="unclassified">无法归类的历史记录</option>}
      </select></label>
      {browsing && tab === 'overview' && <label className="field"><span>指标运行</span><select aria-label="指标运行"
        value={metricRun?.summary ? metricRun.executionId : ''} disabled={!runs.some(run => run.summary)}
        onChange={event => setMetricRunId(event.target.value)}>
        {!metricRun?.summary && <option value="">暂无运行</option>}
        {runs.filter(run => run.summary).map(run => <option key={run.executionId} value={run.executionId}>
          {smokeSelected && run.summary ? datasetName(run.summary.dataset.id) + ' · ' : ''}{executionLabel(run.summary)}</option>)}
      </select></label>}
      <button className="secondary-button" onClick={() => { void catalogRead(); void historyRead(); }}>刷新</button>
    </div>
    <div className="eval-tabs" role="tablist" aria-label="评测视图" hidden={!browsing}>
      {tabs.map((item, index) => <button key={item.key} type="button" id={'eval-tab-' + item.key} role="tab"
        aria-selected={tab === item.key} aria-controls="eval-workbench-content" tabIndex={tab === item.key ? 0 : -1} onClick={() => selectTab(item.key)}
        onKeyDown={event => {
          const keyboardIndex = ({ ArrowLeft: (index + tabs.length - 1) % tabs.length, ArrowRight: (index + 1) % tabs.length, Home: 0, End: tabs.length - 1 })[event.key];
          const next = keyboardIndex === undefined ? undefined : tabs[keyboardIndex];
          if (next) { event.preventDefault(); selectTab(next.key); document.getElementById('eval-tab-' + next.key)?.focus(); }
        }}>{item.label}</button>)}
    </div>
    </div>
    {message && <div className="notice bad" role="status">{message}</div>}
    {(catalogError || historyError) && <p role="alert">{catalogError ? '无法更新评测集。' : ''}{historyError ? '无法更新运行记录。' : ''} 可再次刷新。</p>}

    {!browsing && <button ref={detailStart} className="text-button eval-back" disabled={working} onClick={goBack}>
      {detail?.kind === 'case' && detail.fromSetup || modelsOpen && setup ? '返回评测设置' : modelsOpen ? '返回评测' : '返回列表'}</button>}
    {modelsOpen && <EvaluationModels inEvaluationCenter revision={desktop?.settings.revision ?? 0} settings={desktop?.settings.evaluation}
      credentials={desktop?.evaluationCredentials} ready={Boolean(desktop?.ready)} onSaved={onModelSettingsSaved} />}
    <div id="eval-workbench-content" role="tabpanel" aria-labelledby={browsing ? 'eval-tab-' + tab : undefined} hidden={!browsing}>
      {tab === 'overview' && <section className="eval-overview eval-view-stack" aria-label="评测概览">
        {!selectedMetric && <header className="eval-view-heading"><h2>{activeTitle ? activeTitle + ' 概览' : '评测概览'}</h2>
          {(smokeSelected || activeDataset) && <span>{activeDataset && 'v' + activeDataset.version + ' · '}
            <EvaluationStatus label={canStartSetup ? '可运行' : '仅可回看'} tone={canStartSetup ? 'positive' : 'neutral'} /></span>}</header>}
        {blocked && control && <section className="panel eval-active-run" aria-label="运行阶段">
          <header className="eval-view-heading"><h3>当前运行</h3><OutcomeStatus status={control.state} /></header>
          {recentProgress?.datasetId && <p className="eval-secondary">{datasetName(recentProgress.datasetId)}</p>}
          {phase && <ol className="eval-phase-row">
            {Object.entries(evaluationPhase).map(([key, label]) => <li key={key} aria-current={key === phase ? 'step' : undefined}>{label}</li>)}
          </ol>}
          {control.stop === 'unconfirmed' && <p className="eval-secondary">请刷新原运行状态，已保存的评测结果仍可查看。</p>}
        </section>}
        {!catalog && !executions && !catalogError && !historyError ? <p role="status">正在读取评测集和运行记录…</p> : <>
          {!smokeSelected && !activeDataset && <p>{unclassified ? '部分历史结果无法读取完整的评测集信息。' : '暂无已注册的评测集。已有历史结果会按所属评测集显示。'}</p>}
          {!selectedMetric && (smokeSelected || activeDataset) && <section className="eval-dataset-overview" aria-label="评测集概况">
            <dl className="eval-overview-facts"><div><dt>可用用例</dt><dd>{catalog === null ? '—' : allCases.length}</dd></div>
              {!smokeSelected && <div><dt>快速检查用例</dt><dd>{catalog === null ? '—' : smokeCount}</dd></div>}
              <div><dt>已保存运行</dt><dd>{executions === null ? '—' : runs.length}</dd></div></dl>
            <div className="eval-view-actions">
              {allCases.length > 0 && <button className="text-button" onClick={() => selectTab('cases')}>浏览用例</button>}
              {runs.length > 0 && <button className="text-button" onClick={() => selectTab('runs')}>查看运行记录</button>}
            </div>
          </section>}
          {!selectedMetric && <section className="eval-view-surface eval-latest" aria-label="最近运行">
            <header className="eval-view-heading"><h3>本次评测指标</h3>
              {metricRun && <button className="text-button" onClick={() => openRun(metricRun.executionId)}>查看结果</button>}</header>
            {metricRun ? <><p className="eval-run-meta">{metricRun.summary ? datasetName(metricRun.summary.dataset.id) + ' · ' : ''}{runDescription(metricRun.summary)}</p>
              {runQuality ? <RunQuality summary={runQuality.summary} onFailure={mode => openFailure(metricRun.executionId, mode)} />
                : <p className="eval-secondary" role="status">{metricRun.summary && runQuality === undefined ? '正在读取本次评测指标…' : '本次评测指标读取失败，可刷新重试。'}</p>}
            </> : <div className="panel eval-empty"><p className="eval-secondary">暂无评测记录。</p></div>}
          </section>}
          {browsing && <EvaluationMetrics run={metricRun} result={runQuality ?? null} category={metricCategory} selected={selectedMetric} onSelect={setSelectedMetric}
            onCategoryChange={category => { setMetricCategory(category); setSelectedMetric(null); }}
            openTrial={trialId => { if (metricRun) openRun(metricRun.executionId, trialId); }} />}
          {!selectedMetric && runs.length > 0 && <section aria-label="最近保存的运行" className="eval-overview-recent">
            <header className="eval-view-heading"><h3>最近运行</h3><button className="text-button" onClick={() => selectTab('runs')}>查看全部</button></header>
            <div className="evaluation-table-wrap"><table><thead><tr><th>执行模型</th><th>来源评测集</th><th>评分</th><th>运行时间</th></tr></thead>
              <tbody>{runs.slice(0, 3).map(run => <tr key={run.executionId}>
                <td><button className="text-button" onClick={() => openRun(run.executionId)}>{run.summary?.executionModel?.name ?? '执行模型未知'}</button></td>
                <td>{run.summary ? datasetName(run.summary.dataset.id) : '—'}</td>
                <td><OutcomeStatus status={run.summary?.scoring} /></td>
                <td>{run.summary ? <time dateTime={run.summary.startedAt}>{new Date(run.summary.startedAt).toLocaleString('zh-CN')}</time> : '—'}</td>
              </tr>)}</tbody>
            </table></div>
          </section>}
        </>}
      </section>}
      {tab === 'cases' && <section className="panel eval-view-surface eval-case-index" aria-label="评测用例">
        <header className="eval-view-heading"><h2>用例</h2><span>{caseMatches.length} 项</span></header>
        <div className="eval-filters">
          <input type="search" aria-label="查找用例" placeholder="查找用例" value={caseQuery} onChange={event => { setCaseQuery(event.target.value); setCaseOffset(0); }} />
          <select aria-label="用例分类" value={caseCategory} onChange={event => { setCaseCategory(event.target.value); setCaseOffset(0); }}>
            <option value="">全部分类</option>{[...new Set(allCases.map(item => item.category))].map(category => <option key={category}>{category}</option>)}
          </select>
          {!smokeSelected && <label><input type="checkbox" checked={smokeOnly} onChange={event => { setSmokeOnly(event.target.checked); setCaseOffset(0); }} /> 仅快速检查</label>}
        </div>
        {caseMatches.length === 0 && <p>{allCases.length ? '没有符合条件的用例。' : '这个评测集没有可读取的用例。'}</p>}
        {caseMatches.length > 0 && <div className="eval-case-list">
        <div className="eval-case-columns" aria-hidden="true"><span>用例</span><span>{smokeSelected ? '分类与来源' : '分类'}</span><span>范围</span></div>
          <ul className="eval-rows">{caseMatches.slice(caseOffset, caseOffset + 20).map(item => <li key={item.caseId}>
            <button type="button" onClick={event => openCase(item, event.currentTarget)}>
              <strong>{item.name}</strong>
              <span className="eval-secondary">{item.category}{smokeSelected && <small>{datasetName(item.datasetId)}</small>}</span>
              <span>{item.smoke ? <EvaluationStatus label="Smoke" /> : <span className="eval-secondary">全部用例</span>}</span>
            </button></li>)}</ul>
        </div>}
        {caseMatches.length > 20 && <Paging page={listPage(caseMatches.length, caseOffset)} onPage={setCaseOffset} />}
      </section>}
      {tab === 'runs' && <section className="panel eval-view-surface" aria-label="运行记录">
        <header className="eval-view-heading"><h2>运行记录</h2><span>{runs.length} 条</span></header>
        {runs.length > 0 && <div className="evaluation-table-wrap eval-run-table"><table aria-label="评测运行记录">
          <thead><tr><th scope="col">执行模型</th>{smokeSelected && <th scope="col">来源评测集</th>}<th scope="col">范围</th><th scope="col">执行</th><th scope="col">评分</th><th scope="col">运行时间</th></tr></thead>
          <tbody>{runs.slice(runOffset, runOffset + 20).map(({ executionId, summary }) =>
            <tr key={executionId}>
              <td><button type="button" className="text-button" onClick={() => openRun(executionId)}>
                {summary ? summary.executionModel?.name ?? '执行模型未知' : '评测记录暂不可用'}</button>
                {summary && <small>{thinkingName(summary.executionModel?.thinking)}</small>}</td>
              {smokeSelected && <td>{summary ? datasetName(summary.dataset.id) + ' · v' + summary.dataset.version : '—'}</td>}
              <td>{summary ? selectionName(summary.selection) : '—'}{summary && <small>{summary.plannedTrials} 次试验</small>}</td>
              <td>{summary ? <EvaluationStatus label={summary.executionComplete ? '已完成' : '未完成'}
                tone={summary.executionComplete ? 'positive' : 'warning'} /> : '—'}</td>
              <td><OutcomeStatus status={summary?.scoring} /></td>
              <td>{summary ? <time dateTime={summary.startedAt}>{new Date(summary.startedAt).toLocaleString('zh-CN')}</time> : '—'}</td>
            </tr>)}</tbody>
        </table></div>}
        {!runs.length && <p>暂无评测记录。</p>}
        {runs.length > 20 && <Paging page={listPage(runs.length, runOffset)} onPage={setRunOffset} />}
      </section>}
      {tab === 'models' && <CompareResults key={activeKey} items={runs.filter(item => item.summary !== null)} smoke={smokeSelected} onPair={setPairedCase} onOpen={openRun} />}
      {tab === 'failures' && <section className="panel eval-view-surface eval-review" aria-label="失败复盘"><header className="eval-view-heading"><h2 ref={failureHeading} tabIndex={-1}>失败复盘</h2></header>
        {failureTarget ? <>
          <label className="field eval-review-picker"><span>查看运行</span><select aria-label="复盘运行" value={failureTarget.executionId} onChange={event => { setFailedRun(event.target.value); setFailedMode('all'); setViewedTrial(null); }}>
            {!runs.some(item => item.executionId === failureTarget.executionId) &&
              <option value={failureTarget.executionId}>{failureTarget.summary ? executionLabel(failureTarget.summary) : '当前运行'}</option>}
            {runs.map(item => <option key={item.executionId} value={item.executionId}>{executionLabel(item.summary)}</option>)}
          </select></label>
          {!detail && <SavedResult key={failureTarget.executionId + '/' + failedMode} executionId={failureTarget.executionId}
            failures initialFailureMode={failedMode} blocked={blocked || working} onTrialRead={trial => followTrial(failureTarget.executionId, trial)} />}
        </> : <p>这个评测集还没有可复盘的运行。</p>}
      </section>}
    </div>
    {setup && <section className="eval-detail eval-setup" aria-label="评测设置" hidden={modelsOpen}>
      <header className="eval-view-heading"><h2>{quickSetup ? '快速检查' : '新建评测'}</h2>
        <p>{quickSetup ? 'Smoke · 核对两套评测集的快速检查计划。' : '选择评测范围，预览后确认开始。'}</p>
      </header>
      {!quickSetup && <fieldset className="panel form-grid eval-setup-fields" disabled={blocked || working}>
        <legend>任务范围</legend>
        <label className="field"><span>评测集</span><select aria-label="数据集" value={datasetId} onChange={event => change(() => {
          const value = event.target.value;
          setDatasetId(value); setCaseId('');
          if (value === smokeScope) { setSelection('smoke'); setRepeat('2'); }
          else if (smokeSetup) setRepeat('1');
        })}>
          {!runnable.length && <option value="all">暂无可用评测集</option>}
          {(readyForAll || smokeSetup) && <option value={smokeScope}>Smoke</option>}
          {readyForAll && <option value="all">所有基准评测集</option>}
          {runnable.map(item => <option key={datasetKey(item.id, item.version)} value={item.id}>{datasetName(item.id)} · v{item.version}</option>)}
        </select></label>
        <label className="field"><span>范围</span><select aria-label="范围" value={selection} disabled={smokeSetup} onChange={event => change(() => setSelection(event.target.value))}>
          <option value="smoke">快速检查</option><option value="full">全部用例</option><option value="case" disabled={datasetId === 'all'}>单个用例</option>
        </select></label>
        {selection === 'case' && <label className="field full"><span>用例</span><select aria-label="用例" value={caseId} onChange={event => change(() => setCaseId(event.target.value))}>
          <option value="">选择用例</option>{sourceCases.map(item => <option key={item.caseId} value={item.caseId}>{item.name}</option>)}
        </select></label>}
      </fieldset>}
      {!quickSetup && <section className="panel eval-setup-models" aria-label="本次使用的评测模型">
        <h3>模型配置</h3>
        <p>执行模型 · {desktop?.settings.evaluation?.agent?.model ?? '未配置'}</p>
        <p className="eval-secondary">评分方式以本次预览为准。</p>
      </section>}
      {!quickSetup && <details className="panel eval-setup-details">
        <summary>本次细节</summary>
        <fieldset className="form-grid" disabled={blocked || working}>
          <label className="field"><span>每个用例的次数</span><input type="number" min={1} max={20} value={repeat}
            onChange={event => change(() => setRepeat(event.target.value))} /></label>
          <label className="field"><span>评分模型使用方式</span><select aria-label="评分模型使用方式" value={judge}
            onChange={event => change(() => setJudge(event.target.value))}>
            <option value="auto">自动</option><option value="required">适用时必需</option><option value="off">关闭（未测项目保持未测）</option>
          </select></label>
        </fieldset>
      </details>}
      {quickSetup && working && !preview && <p role="status">正在核对快速检查计划…</p>}
      {preview && <section className="eval-preview" aria-label="评测预览"><h3>评测预览</h3>
        <p className="eval-preview-total">{preview.plan.caseCount} 个用例，计划 {preview.plan.total} 次试验。</p>
        <p>执行模型 {preview.settings.agent?.model ?? '未配置'} · {scoringDescription(preview)}</p>
        {smokeSetup && <div className="evaluation-table-wrap"><table aria-label="快速检查来源">
          <thead><tr><th scope="col">来源评测集</th><th scope="col">用例</th><th scope="col">计划试验</th></tr></thead>
          <tbody>{preview.plan.datasets.map(source => <tr key={datasetKey(source.id, source.version)}>
            <td>{datasetName(source.id)} · v{source.version}</td><td>{source.caseCount} 个</td><td>{source.total} 次</td>
          </tr>)}</tbody>
        </table></div>}
        {preview.issues.length > 0 && <div role="alert">
          <p>当前评测设置有待处理的问题。请核对所选用例和评测模型。</p>
          <ul>{[...new Set(preview.issues.map(evaluationMessage))].map(issue => <li key={issue}>{issue}</li>)}</ul>
        </div>}
      </section>}
      <footer className="eval-setup-actions">
        <span className="eval-secondary">{preview?.ready ? '开始后会调用已配置模型。' : '预览只核对范围和配置。'}</span>
        {!quickSetup && selection === 'case' && <button className="text-button" disabled={!caseId || blocked || working} onClick={event => {
          const item = sourceCases.find(value => value.caseId === caseId);
          if (item) openCase(item, event.currentTarget, true);
        }}>查看用例</button>}
        <div className="button-row">
          <button className="secondary-button" disabled={blocked || working || !runnable.length || smokeSetup && !readyForAll || selection === 'case' && !caseId}
            onClick={() => void action(() => makePreview())}>预览评测</button>
          <button className="primary-button" disabled={!preview?.ready || blocked || working} onClick={() => void action(start)}>开始评测</button>
        </div>
      </footer>
    </section>}
    {scopedCase && <section className="panel eval-detail" aria-label="用例内容" hidden={modelsOpen}><header className="eval-view-heading"><h2>{inspected?.name ?? scopedCase.name}</h2>
      <button className="text-button" onClick={() => void inspect(scopedCase)}>刷新用例</button>
      <p className="eval-secondary">{datasetName(scopedCase.datasetId)} · {scopedCase.category}{scopedCase.smoke ? ' · Smoke' : ''}</p></header>
      {inspected ? <>
        <p className="eval-case-materials"><EvaluationStatus label={inspected.fileCount + ' 份可用材料'} />
          <button type="button" className="secondary-button" disabled={blocked || working || !runnable.some(item => item.id === scopedCase.datasetId && item.version === scopedCase.datasetVersion)}
            onClick={() => prepareCase(scopedCase)}>使用此用例新建</button></p>
        {inspected.gaps.length > 0 && <p role="alert">有 {inspected.gaps.length} 份用例材料缺失或不可用。</p>}
        <EvaluationCaseReading item={inspected} />
        <Paging page={inspected.page} onPage={offset => void inspect(scopedCase, offset)} />
        <FeedbackPanel key={inspected.caseViewId} target={{ kind: 'case-quality', datasetId: inspected.datasetId, caseId: inspected.caseId }} caseViewId={inspected.caseViewId}
          writable={!inspected.summaryTruncated && inspected.page.offset === 0 && inspected.text.length >= inspected.summary.length} blocked={blocked || working} />
      </> : !message && <p role="status">正在读取用例…</p>}
    </section>}
    {detail?.kind === 'run' && <div hidden={modelsOpen}><SavedResult key={detail.executionId + '/' + (detail.trialId ?? '')} executionId={detail.executionId}
      initialTrial={detail.trialId} blocked={blocked || working} onTrialRead={trial => followTrial(detail.executionId, trial)}
      onFailure={mode => openFailure(detail.executionId, mode)} /></div>}
    {sidebar && createPortal(<section className="eval-followup" aria-label="评测跟进">
      <h2>评测跟进</h2>
      {showProgress && <section className="eval-followup-card" aria-label="评测进度">
        <h3>本次评测</h3>
        <p role="status">{statusName(control.outcome ?? control.state)}{control.stop === 'unconfirmed' && control.state !== 'stop-unconfirmed' ? ' · 停止结果待确认' : ''}</p>
        {phase && <p>{evaluationPhase[phase]}</p>}
        {recentProgress?.index !== undefined && recentProgress.total !== undefined && recentProgress.total > 0 && <div className="eval-progress">
          <progress aria-label="评测进度" max={recentProgress.total} value={Math.min(recentProgress.index, recentProgress.total)} />
          <span>{recentProgress.index} / {recentProgress.total}</span>
        </div>}
        {control.errors.length > 0 && <p role="alert">{control.errors.find(error => error.startsWith('执行模型连接失败')) ?? '请核对运行状态和已保存结果。'}</p>}
        <div className="button-row"><button className="text-button" onClick={() => void controlRead()}>刷新进度</button>
          {['preparing', 'running', 'cancelling'].includes(control.state) && <button className="secondary-button eval-stop" disabled={control.state === 'cancelling'} onClick={onStop}>
            {control.state === 'cancelling' ? '正在停止' : '停止评测'}</button>}</div>
        {control.executionIds.map((executionId, index) => {
          const saved = executions?.find(item => item.executionId === executionId)?.summary;
          return <button className="text-button" key={executionId} data-testid={'evaluated-' + executionId}
            onClick={() => { setModelsOpen(false); openRun(executionId); }}>
            {saved ? datasetName(saved.dataset.id) + ' · 查看结果' : '查看结果 ' + (index + 1)}</button>;
        })}
      </section>}
      {modelsOpen && <section className="eval-followup-card"><h3>配置范围</h3><p>执行模型与评分模型分别保存。现有运行保留原配置。</p></section>}
      {!modelsOpen && setup && <section className="eval-followup-card" aria-label="启动检查">
        <h3>启动检查</h3>
        <p>{preview ? `计划 ${preview.plan.total} 次试验` : '等待评测预览'}</p>
        {preview && <><p>{preview.plan.caseCount} 个用例 · {preview.ready ? '可以开始' : '需要核对配置'}</p>
          <p>执行模型 · {preview.settings.agent?.model ?? '未配置'}</p></>}
      </section>}
      {!modelsOpen && scopedCase && <section className="eval-followup-card"><h3>{scopedCase.name}</h3><p>{inspected ? inspected.fileCount + ' 份可用材料' : '正在读取用例'}</p>
        {topRun && <button className="text-button" onClick={() => openRun(topRun.executionId)}>查看本评测集最近运行</button>}</section>}
      {!modelsOpen && detail?.kind === 'run' && <section className="eval-followup-card"><h3>当前结果</h3><p>{scopedRun ? runDescription(scopedRun.summary) : '查看中栏的已保存结果'}</p>
        <button className="text-button" onClick={() => { setFailedRun(detail.executionId); setFailedMode('all'); selectTab('failures'); }}>查看本次失败复盘</button>
      </section>}
      {!modelsOpen && followedTrial && <section className="eval-followup-card" aria-label="当前试验">
        <h3>{followedTrial.caseName} · 第 {followedTrial.repetition} 次</h3>
        <p>{followedTrial.executionIssue === 'model-connection' ? <EvaluationStatus label="执行模型连接失败" tone="negative" />
          : <OutcomeStatus status={followedTrial.status} />}</p>
        {followedTrial.executionIssue === 'model-connection' ? followedTrial.judgeGenerations === 0 && <p>评分模型未调用。</p>
          : followedTrial.reason && <p>{followedTrial.reason}</p>}
      </section>}
      {!modelsOpen && tab === 'models' && pairedCase && <section className="eval-followup-card" aria-label="两边用例证据"><h3>{pairedCase.name} · 第 {pairedCase.repetition} 次</h3>
        <button className="text-button" onClick={() => openRun(pairedCase.left, pairedCase.leftTrial)}>查看基准用例结果</button>
        <button className="text-button" onClick={() => openRun(pairedCase.right, pairedCase.rightTrial)}>查看对照用例结果</button></section>}
      {browsing && tab === 'overview' && <>
        <section className="eval-followup-card"><h3>当前查看</h3><p><strong>{selectedMetric?.name ?? metricCategoryName(metricCategory) + '分指标'}</strong></p>
          <p>{activeTitle ?? '当前评测范围'}{metricRun?.summary ? ' · ' + executionLabel(metricRun.summary) : ' · 暂无运行'}</p></section>
        {selectedMetric && <section className="eval-followup-card"><h3>如何核对</h3><p>{metricRule(selectedMetric)}</p></section>}
        <section className="eval-followup-card"><h3>{selectedMetric ? '覆盖说明' : '读取范围'}</h3>
          <p>{selectedMetric ? '样本为归档中有可计数观测的试验。缺证和零机会以各自状态显示。' : '分指标的得分和原计数来自当前选中的一次运行。'}</p></section>
      </>}
      {browsing && !pairedCase && tab !== 'overview' && <section className="eval-followup-card">
        <h3>{tab === 'failures' ? '当前复盘运行' : activeTitle ?? '当前评测范围'}</h3>
        {tab === 'failures' && failureTarget ? <p>{executionLabel(failureTarget.summary)}</p> : topRun
          ? <><p>{executionLabel(topRun.summary)}</p><button className="text-button" onClick={() => openRun(topRun.executionId)}>查看本次结果</button></>
          : <p>这个评测范围暂无可读运行。</p>}
      </section>}
    </section>, sidebar)}
  </section>;
}
