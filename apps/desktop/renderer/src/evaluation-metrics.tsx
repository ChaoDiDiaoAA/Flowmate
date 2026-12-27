import { useEffect, useRef, useState, type Ref } from 'react';
import type { EvaluationExecutionList, EvaluationResult } from '@flowmate/contracts';
import { metricCatalog, type MetricDefinition } from '../../../../agent-eval/src/scoring/catalog.ts';
import { formalMetricRules } from '../../../../agent-eval/src/scoring/formal-metric-rules.ts';

const categories = {
  task: '任务完成', tool: '工具使用', skill: '技能', context: '上下文', memory: '历史与记忆',
  subagent: '子代理', runtime: '运行控制', safety: '安全', research: '深度研究',
} as const;
export type MetricCategory = keyof typeof categories;
type MetricResult = NonNullable<EvaluationResult['metrics']>[number];
type Run = EvaluationExecutionList['items'][number];
const methods = { deterministic: '规则检查', 'llm-judge': '语义评分' } as const;
const percent = new Intl.NumberFormat('zh-CN', { style: 'percent', maximumFractionDigits: 1 });
const researchRules: Record<string, string> = {
  DR01: '逐条核对报告中的实际事实声明，包括超出金标的声明。依据来源确认实体、时间和限定条件。',
  DR02: '逐条核对金标要求的事实。只有报告中正确匹配的事实才计入分子。',
  DR03: '以本次运行成对归档的 Claim Precision 与 Claim Recall 计算调和平均值。任一分项缺测时，F1 未测。',
  DR04: '逐条核对引用链接是否支持所指向的事实，包括原文位置、实体、时间和限定条件。',
  DR05: '核对每条需要引用支持的事实是否有可定位且确实支持该事实的证据。',
  DR06: '逐条核对要求的证据链。所有必要中间实体、连接关系及引用都齐全才计入分子。',
};
export const metricCategoryName = (group: string) => categories[group as MetricCategory];
export const metricRule = (metric: MetricDefinition) =>
  formalMetricRules.find(rule => rule.metricId === metric.id)?.rule ?? researchRules[metric.id];
function metricMethod(metric: MetricDefinition, recorded?: MetricResult) {
  if (metric.id === 'DR03') return '公式派生';
  if (recorded?.methods?.length) return recorded.methods.map(method => methods[method]).join('、');
  return methods[formalMetricRules.find(rule => rule.metricId === metric.id)?.method ?? 'llm-judge'] + '（默认）';
}
function metricAvailability(recorded?: MetricResult) {
  if (!recorded || recorded.unplannedTrials > 0 && !recorded.measuredSamples && !recorded.notApplicable && !recorded.missing) return '未测';
  if (recorded.denominator === 0 && !recorded.derivedFrom && !recorded.unknownDenominators) return '无适用机会';
  if (recorded.measuredSamples && recorded.value !== null) return percent.format(recorded.value);
  if (recorded.notApplicable > 0 && !recorded.unplannedTrials && !recorded.unknownDenominators && !recorded.zeroDenominators && !recorded.missing && !recorded.denominator) return '不适用';
  if (recorded.unknownDenominators > 0) return '样本数未知';
  if (recorded.zeroDenominators > 0 && !recorded.denominator) return '无适用机会';
  return '未测';
}
function originalCounts(recorded?: MetricResult) {
  if (!recorded) return '—';
  if (recorded.derivedFrom) return '由 P / R 派生';
  if (recorded.unknownDenominators || recorded.denominator === null || recorded.numerator === null) return '—';
  if (!recorded.denominator || !recorded.measuredSamples && !recorded.zeroDenominators && !recorded.missing) return '—';
  return `${recorded.numerator} / ${recorded.denominator} ${recorded.unit}`;
}
type Props = {
  run?: Run; result: EvaluationResult | null;
  category: MetricCategory; onCategoryChange(category: MetricCategory): void;
  selected: MetricDefinition | null; onSelect(metric: MetricDefinition | null): void;
  openTrial(trialId: string): void;
};
export function EvaluationMetrics({ run, result, category, onCategoryChange, selected, onSelect, openTrial }: Props) {
  const activeGroupMetrics = metricCatalog.filter(metric => metric.group === category);
  const recorded = new Map(result?.metrics?.map(metric => [metric.metricId, metric]));
  const detailHeading = useRef<HTMLHeadingElement>(null);
  const categoryButton = useRef<HTMLButtonElement>(null);
  const lastMetric = useRef<string | null>(null);
  const metricButtons = useRef(new Map<string, HTMLButtonElement>());
  useEffect(() => {
    if (selected) { lastMetric.current = selected.id; detailHeading.current?.focus(); }
    else if (lastMetric.current) {
      (metricButtons.current.get(lastMetric.current) ?? categoryButton.current)?.focus({ preventScroll: true });
      lastMetric.current = null;
    }
  }, [selected]);
  return <section className="eval-formal-metrics eval-view-stack" aria-label="评测分指标">
    <div className="eval-metric-categories" role="group" aria-label="指标类别">
      {Object.entries(categories).map(([key, label]) => <button key={key} ref={category === key ? categoryButton : undefined}
        type="button" aria-pressed={category === key} onClick={() => onCategoryChange(key as MetricCategory)}>{label}</button>)}
    </div>
    {selected ? <MetricDetail key={(run?.executionId ?? 'none') + '/' + selected.id} metric={selected} recorded={recorded.get(selected.id)}
      executionId={run?.summary ? run.executionId : undefined} headingRef={detailHeading} onBack={() => onSelect(null)}
      onSelect={onSelect} openTrial={openTrial} /> : <>
      <header className="eval-metric-heading"><h3>{categories[category]}分指标</h3>
        <p className="eval-secondary">{activeGroupMetrics.length} 项正式指标{run ? ' · 统计范围为所选运行' : ' · 选择运行后查看得分'}</p></header>
      <div className="evaluation-table-wrap"><table className="eval-formal-table">
        <thead><tr><th scope="col">评测分指标</th><th scope="col">评估器类型</th><th scope="col">正式指标值</th><th scope="col">有效样本数</th><th scope="col">原计数</th></tr></thead>
        <tbody>{activeGroupMetrics.map(metric => {
          const row = recorded.get(metric.id);
          return <tr key={metric.id}><td><button type="button" className="text-button" ref={button => {
            if (button) metricButtons.current.set(metric.id, button); else metricButtons.current.delete(metric.id);
          }} onClick={() => onSelect(metric)}>{metric.name}</button></td>
            <td>{metricMethod(metric, row)}</td><td>{metricAvailability(row)}</td>
            <td>{row?.measuredSamples ?? '—'}</td><td>{originalCounts(row)}</td></tr>;
        })}</tbody>
      </table></div>
      {result && result.metrics === null && <p className="eval-secondary">此运行没有可用的正式指标汇总。</p>}
    </>}
  </section>;
}

function MetricDetail({ metric, recorded, executionId, headingRef, onBack, onSelect, openTrial }: {
  metric: MetricDefinition; recorded?: MetricResult; executionId?: string; headingRef: Ref<HTMLHeadingElement>;
  onBack(): void; onSelect(metric: MetricDefinition): void; openTrial(trialId: string): void;
}) {
  const [evidence, setEvidence] = useState<EvaluationResult | null>(null);
  const [error, setError] = useState(false), [loading, setLoading] = useState(false);
  const sequence = useRef(0);
  async function read(offset = 0) {
    if (!executionId) return;
    const request = ++sequence.current;
    setLoading(true);
    setError(false);
    try {
      const response = await window.flowmate.queryEvaluationResult({ executionId, view: 'metric', metricId: metric.id, offset, limit: 20,
        ...(offset > 0 && evidence ? { viewId: evidence.viewId } : {}) });
      if (request !== sequence.current) return;
      if (!response.ok) { setEvidence(null); setError(true); }
      else setEvidence(response.data);
    } catch { if (request === sequence.current) { setEvidence(null); setError(true); } }
    finally { if (request === sequence.current) setLoading(false); }
  }
  useEffect(() => { void read(); return () => { sequence.current++; }; }, [executionId, metric.id]);
  const row = evidence?.metrics?.find(item => item.metricId === metric.id) ?? recorded;
  const rows = evidence?.metricEvidence ?? [];
  return <>
    <header className="eval-metric-heading">
      <button className="text-button" onClick={onBack}>返回类别</button>
      <h3 ref={headingRef} tabIndex={-1}>{metric.name}</h3>
      <p className="eval-secondary">{metricCategoryName(metric.group)} · 指标版本 v{row?.version ?? metric.version}</p>
    </header>
    <dl className="eval-metric-facts"><div><dt>正式指标值</dt><dd>{metricAvailability(row)}</dd></div>
      <div><dt>评估器类型</dt><dd>{metricMethod(metric, row)}</dd></div><div><dt>原计数</dt><dd>{originalCounts(row)}</dd></div>
      <div><dt>有效样本数</dt><dd>{row?.measuredSamples ?? '—'}</dd></div></dl>
    <section className="panel eval-metric-definition"><h4>计分口径</h4>
      <dl><dt>公式</dt><dd>{row?.formula ?? metric.formula}</dd>
        {metric.id !== 'DR03' && <><dt>分子</dt><dd>{metric.numerator}</dd><dt>分母</dt><dd>{metric.denominator}</dd></>}
        <dt>单位与方向</dt><dd>{row?.unit ?? metric.unit} · {metric.direction === 'up' ? '越高越好' : '越低越好'}</dd></dl>
      {metric.id === 'DR03' && <div className="button-row">{['DR01', 'DR02'].map(id => {
        const dependency = metricCatalog.find(item => item.id === id)!;
        return <button key={id} className="text-button" onClick={() => onSelect(dependency)}>{dependency.name}</button>;
      })}</div>}
    </section>
    <section className="eval-view-stack" aria-label="对应证据"><h4>对应证据</h4>
      {loading && <p role="status">正在读取原试验证据…</p>}
      {error && <p role="alert">无法读取原试验证据。 <button className="text-button" onClick={() => void read()}>重新读取</button></p>}
      {!loading && !error && rows.length === 0 && <p className="eval-secondary">{executionId ? '本次运行暂无该指标的归档证据。' : '暂无运行记录。'}</p>}
      {rows.length > 0 && <div className="evaluation-table-wrap"><table className="eval-formal-table">
        <thead><tr><th scope="col">所属试验</th><th scope="col">原计数</th><th scope="col">计分依据</th></tr></thead>
        <tbody>{rows.map(item => <tr key={item.trialId + '/' + item.metricId}>
          <td><button className="text-button" onClick={() => openTrial(item.trialId)}>{item.caseName} · 第 {item.repetition} 次</button></td>
          <td>{item.metricId !== metric.id && <small>{metricCatalog.find(entry => entry.id === item.metricId)?.name}</small>}
            {item.numerator === null || item.denominator === null ? '—' : `${item.numerator} / ${item.denominator} ${item.unit}`}</td>
          <td>{item.method && <small>{methods[item.method]}</small>}{item.reason}</td>
        </tr>)}</tbody>
      </table></div>}
      {evidence && evidence.page.total > evidence.page.limit && <div className="evaluation-paging">
        <span>{evidence.page.offset + 1}–{Math.min(evidence.page.total, evidence.page.offset + evidence.page.limit)} / {evidence.page.total}</span>
        <button className="text-button" disabled={loading || evidence.page.offset === 0} onClick={() => void read(Math.max(0, evidence.page.offset - evidence.page.limit))}>上一页</button>
        <button className="text-button" disabled={loading || evidence.page.nextOffset === null} onClick={() => void read(evidence.page.nextOffset ?? 0)}>下一页</button>
      </div>}
    </section>
  </>;
}
