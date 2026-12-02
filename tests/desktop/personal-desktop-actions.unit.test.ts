import { expect, test } from 'bun:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { PersonalDesktopActions } from '../../apps/desktop/renderer/src/personal-desktop-actions.tsx';
import * as desktopUi from '../../apps/desktop/renderer/src/personal-desktop-actions.tsx';

test('window selection requires a separate user action and explains the external app boundary', () => {
  const component = Reflect.get(desktopUi, 'PersonalDesktopWindow');
  expect(typeof component).toBe('function');
  if (typeof component !== 'function') return;
  const html = renderToStaticMarkup(createElement(component, { workId: 7, itemId: 71, disabled: false, hostEpoch: 1, onSelected: () => {} }));
  expect(html).toContain('查找桌面窗口');
  expect(html).toMatch(/<button[^>]*disabled=""[^>]*>选用此窗口<\/button>/u);
  expect(html).toContain('选用窗口会允许助手读取其中的文字');
  expect(html).toContain('内容可能发送给所选模型');
  expect(html).toContain('点击、填写等操作需另行批准');
  const cloud = renderToStaticMarkup(createElement(component, { workId: 7, itemId: 71, disabled: false, hostEpoch: 1,
    workspaceId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', onSelected: () => {} }));
  expect(cloud).toContain('点击、填写等操作需另行批准');
});

test('a desktop approval shows the exact target and action and does not offer a decision for uncertain input', () => {
  const base = { proposalId: 9, workId: 7, itemId: 71, proposalToolCallId: 14,
    target: { connectionId: '84c2bb96-6c56-48e0-aab0-f49f059cb1ba', window: { id: 42, app: 'Invoice', title: 'Draft <A>' }, element: '[3] Submit' },
    action: { kind: 'type_text' as const, observationId: '84c2bb96-6c56-48e0-aab0-f49f059cb1ba', elementIndex: 3, text: '113.00' },
    status: 'waiting' as const, canDecide: true, canReject: true, executionToolCallId: null,
    createdAt: '2026-11-06T00:00:00.000Z', updatedAt: '2026-11-06T00:00:00.000Z' };
  const props = { disabled: false, selectedWindow: null, reboundProposalId: null, onDecision: () => {}, onDiscard: () => {}, onRebind: () => {} };
  const html = renderToStaticMarkup(createElement(PersonalDesktopActions, { ...props, actions: [base] }));
  expect(html).toContain('Invoice'); expect(html).toContain('Draft &lt;A&gt;'); expect(html).toContain('[3] Submit');
  expect(html).not.toContain('Window ID: 42');
  expect(html).toContain('113.00'); expect(html).toContain('剪贴板'); expect(html).toContain('批准并继续');
  const unknown = renderToStaticMarkup(createElement(PersonalDesktopActions, { actions: [{ ...base, status: 'unknown',
    canDecide: false, canReject: false, executionToolCallId: 15 }], ...props }));
  expect(unknown).toContain('操作可能已经执行'); expect(unknown).not.toContain('批准并继续');
  const stale = renderToStaticMarkup(createElement(PersonalDesktopActions, { actions: [{ ...base, canDecide: false, canReject: true }],
    ...props }));
  expect(stale).toContain('放弃过期请求'); expect(stale).not.toContain('批准并继续');
  const approved = renderToStaticMarkup(createElement(PersonalDesktopActions, { actions: [{ ...base, status: 'approved',
    canDecide: false, canReject: false }], ...props }));
  expect(approved).toContain('撤销批准');
  const resumed = renderToStaticMarkup(createElement(PersonalDesktopActions, { actions: [{ ...base, status: 'approved',
    canDecide: false, canReject: false, resumeOriginal: true }], disabled: false, selectedWindow: base.target.window,
    reboundProposalId: base.proposalId, onDecision: () => {}, onDiscard: () => {}, onRebind: () => {} }));
  expect(resumed).toContain('为原审批确认所选窗口');
  expect(resumed).toContain('恢复原已批准的操作');
  expect(resumed).not.toContain('disabled=""');
  const changed = renderToStaticMarkup(createElement(PersonalDesktopActions, { actions: [{ ...base, status: 'approved',
    canDecide: false, canReject: false, resumeOriginal: true }], disabled: false, selectedWindow: { ...base.target.window, id: 43 },
    reboundProposalId: base.proposalId, onDecision: () => {}, onDiscard: () => {}, onRebind: () => {} }));
  expect(changed).toContain('disabled=""');
});
