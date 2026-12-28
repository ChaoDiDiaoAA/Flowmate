import { expect, test } from 'bun:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { ResearchTask } from '@flowmate/contracts';
import { canResumeResearch, researchCatalogRow } from '../../apps/desktop/renderer/src/research.tsx';
import { MemoryWorkspace, recallPolicy, visibleMemoryEntry } from '../../apps/desktop/renderer/src/memory.tsx';

const plan = { researchId: 52, planId: 7, revision: 2 };
const updatedAt = '2026-12-28T10:00:00Z';
const stopped: ResearchTask = {
  researchId: 52, sessionId: 9, title: '销售方信息核对', status: 'interrupted', planConfirmed: true,
  currentPlanId: 7, currentRunId: 13, currentReportId: null, createdAt: updatedAt, updatedAt,
  sourcePolicy: { web: false, domains: [], artifactIds: [1, 2, 3], documentIds: [] },
  workflow: { planId: 7, revision: 2, phase: 'acquiring',
    steps: [1, 2, 3].map(id => ({
      id: 'read' + id, questionIds: ['seller'], tool: 'read_research_local', input: { artifactId: id, documentId: null },
      runId: 13, toolCallId: id, error: null, status: id === 3 ? 'interrupted' : 'succeeded',
      sourceSnapshotId: id === 3 ? null : id,
    })) },
};

test('按编号定位同名研究，区分已停止的采集和已完成的报告', () => {
  expect(researchCatalogRow(stopped, '#52', [])).toEqual({ action: '查看停止点', progress: '2 / 3 项采集完成' });
  expect(researchCatalogRow({ ...stopped, researchId: 53, title: '复核 #52' }, '#52', [])).toBeNull();
  expect(researchCatalogRow({ ...stopped, status: 'completed', currentReportId: 5, workflow: undefined }, '销售方', [])?.action).toBe('阅读报告');
});

test('继续研究前拒绝其他会话、已替换的计划和更新的运行', () => {
  expect(canResumeResearch(stopped, stopped, plan)).toBe(true);
  for (const change of [{ sessionId: 8 }, { researchId: 11 }, { currentPlanId: 8 }, { currentRunId: 14 },
    { planConfirmed: false }, { workflow: undefined }, { workflow: { ...stopped.workflow!, revision: 3 } }]) {
    expect(canResumeResearch(stopped, { ...stopped, ...change }, plan)).toBe(false);
  }
});

test('长期记忆首页不要求管理身份，暂停召回沿用当前服务和保存方式', () => {
  const html = renderToStaticMarkup(createElement(MemoryWorkspace,{context:{ready:false,sessionId:null}}));
  expect(html).toContain('<h1>长期记忆</h1>');
  expect(html).not.toContain('选择管理身份');
  const settings = { revision: 6, provider: 'openviking', captureMode: 'explicit',
    endpoint: 'http://127.0.0.1:8000', recallEnabled: true, updatedAt } as const;
  expect(recallPolicy(settings)).toEqual({ expectedRevision: 6, provider: 'openviking', captureMode: 'explicit', recallEnabled: false });
  expect(recallPolicy({ ...settings, recallEnabled: false }).recallEnabled).toBe(true);
});

test('撤权、遗忘和旧版本的响应不能恢复记忆正文', () => {
  const item = { entryId: 4, revision: 3, endpoint: 'http://127.0.0.1:8000', uri: 'viking://user/test/preferences',
    identityActive: true, state: 'active' as const, grants: [{ kind: 'session' as const, scopeId: '9' }] };
  const detail = { ...item, content: '先列出缺少的材料', origin: { bindingId: 2, inputId: 3, phaseId: null } };
  expect(visibleMemoryEntry(item, detail)?.content).toBe('先列出缺少的材料');
  expect(visibleMemoryEntry({ ...item, state: 'forgotten' }, detail)).toBeNull();
  expect(visibleMemoryEntry(item, { ...detail, identityActive: false })).toBeNull();
  expect(visibleMemoryEntry(item, { ...detail, grants: [] })).toBeNull();
  expect(visibleMemoryEntry(item, { ...detail, grants: [{ kind: 'session', scopeId: '10' }] })).toBeNull();
  expect(visibleMemoryEntry(item, { ...detail, revision: 2 })).toBeNull();
  expect(visibleMemoryEntry(item, { ...detail, entryId: 5 })).toBeNull();
});
