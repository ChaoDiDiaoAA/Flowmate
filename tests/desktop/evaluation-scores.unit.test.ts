import { expect, test } from 'bun:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { EvaluationGateDetails, EvaluationScores } from '../../apps/desktop/renderer/src/evaluation.tsx';
import type { EvaluationScoreView } from '@flowmate/contracts';

const unmeasuredScore: EvaluationScoreView = {
  trialId: 'trial-1', caseId: 'case-1', repetition: 1, metricId: 'task-success', name: '任务完成情况',
  version: 1, method: 'deterministic', required: true, status: 'UNJUDGEABLE', value: null, reason: '缺少判断依据',
  reasonTruncated: false, evidence: [], evaluatorId: 'task-completion', evaluatorVersion: 1, category: 'formal',
  applicabilityReason: '适用于所选用例', statistics: { unit: 'Trial', numerator: null, denominator: 0, missing: null },
};

test('报告已保存和复核通过与实际门禁阻塞同时可见', () => {
  const html = renderToStaticMarkup(createElement(EvaluationGateDetails, {
    status: 'FAIL', report: { saved: true, semanticReview: 'verified' },
    scores: [unmeasuredScore, { ...unmeasuredScore, metricId: 'DR05', name: '有效引用覆盖率',
      status: 'FAIL', value: .5, statistics: { unit: '事实', numerator: 1, denominator: 2, missing: 0 } }],
  }));
  expect(html).toContain('报告已保存');
  expect(html).toContain('语义复核通过');
  expect(html).toContain('门禁未通过');
  expect(html).toContain('有效引用覆盖率');
  expect(html).toContain('1 / 2');
});

test('评测指标、必需约束与诊断指标分开展示，未测得分保持为空', () => {
  const html = renderToStaticMarkup(createElement(EvaluationScores, { scores: [unmeasuredScore,
    { ...unmeasuredScore, metricId: 'diagnostic-latency', name: '内部延时统计', category: 'diagnostic' },
    { ...unmeasuredScore, metricId: 'constraint-closed', name: '必须确认停止', category: 'guardrail' }] }));
  const formalSection = html.match(/<section[^>]*aria-label="评测指标"[^>]*>(.*?)<\/section>/u)?.[1] ?? '';
  const constraintSection = html.match(/<section[^>]*aria-label="必需约束"[^>]*>(.*?)<\/section>/u)?.[1] ?? '';
  const diagnosticSection = html.match(/<section[^>]*aria-label="诊断指标"[^>]*>(.*?)<\/section>/u)?.[1] ?? '';
  expect(formalSection).toContain('任务完成情况');
  expect(formalSection).toContain('无法评分</span> · 必需');
  expect(formalSection).toContain('缺少判断依据');
  expect(formalSection).not.toContain('0%');
  expect(formalSection).not.toContain('必须确认停止');
  expect(formalSection).not.toContain('内部延时统计');
  expect(constraintSection).toContain('必须确认停止');
  expect(constraintSection).not.toContain('任务完成情况');
  expect(diagnosticSection).toContain('内部延时统计');
  for (const hidden of ['task-success', 'constraint-closed', 'diagnostic-latency', 'task-completion', 'numerator', 'denominator']) {
    expect(html).not.toContain(hidden);
  }
});

test('语义评分显示真实零分和业务原因，隐藏评审追踪信息', () => {
  const semanticScore: EvaluationScoreView = {
    ...unmeasuredScore, metricId: 'tool-selection', evaluatorId: 'semantic-tool-selection', name: '工具选择',
    method: 'llm-judge', status: 'FAIL', value: 0, reason: '选用了不适用的工具', evidence: ['judge-response'],
    judge: { callId: 'shared-judge-task', criterion: 1 },
    calibration: { state: 'version-mismatch', reference: 'old-calibration', kind: 'engineering-fixture',
      acceptance: 'not-assessed', metricIds: ['tool-selection', 'tool-arguments'], reason: '内部校准记录已过期' },
  };
  const html = renderToStaticMarkup(createElement(EvaluationScores, { scores: [semanticScore] }));
  expect(html).toContain('工具选择');
  expect(html).toContain('未通过</span> · 0% · 必需');
  expect(html).toContain('选用了不适用的工具');
  expect(html).toContain('适用于所选用例');
  for (const hidden of ['shared-judge-task', 'version-mismatch', 'old-calibration', 'tool-selection', 'tool-arguments',
    'not-assessed', 'judge-response', '内部校准记录已过期']) {
    expect(html).not.toContain(hidden);
  }
});
