import { expect, test } from 'bun:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { PersonalConfiguration } from '../../apps/desktop/renderer/src/personal-configuration.tsx';

test('a browser approval shows the origin and one-read scope without internal identities', async () => {
  const module = await import('../../apps/desktop/renderer/src/personal-browser-actions.tsx').catch(() => null);
  expect(module).not.toBeNull(); if (!module) return;
  const at = '2026-11-06T00:00:00.000Z';
  const read = { proposalId: 3, workId: 1, itemId: 2, proposalToolCallId: 4, status: 'waiting' as const,
    target: { connectionId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', bindingId: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', origin: 'https://example.test' },
    canDecide: true, canReject: true, canRevoke: false, executionToolCallId: null, createdAt: at, updatedAt: at };
  const html = renderToStaticMarkup(createElement(module.PersonalBrowserReads, { reads: [read], cloud: true,
    disabled: false, selectedTarget: null, reboundProposalId: null, onDecision: () => {}, onRevoke: () => {}, onRebind: () => {} }));
  expect(html).toContain('https://example.test');
  expect(html).not.toContain('Work 1'); expect(html).not.toContain(read.target.bindingId);
  expect(html).toContain('云端事项历史'); expect(html).toContain('模型服务');
  expect(html).toContain('批准读取一次并继续'); expect(html).toContain('拒绝读取');
});

test('an approved original read offers reconfirmation only for a selected tab on the same origin', async () => {
  const { PersonalBrowserReads } = await import('../../apps/desktop/renderer/src/personal-browser-actions.tsx');
  const at = '2026-11-06T00:00:00.000Z';
  const target = { connectionId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', bindingId: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', origin: 'https://example.test' };
  const read = { proposalId: 3, workId: 1, itemId: 2, proposalToolCallId: 4, status: 'approved' as const, resumeOriginal: true as const,
    target, canDecide: false, canReject: false, canRevoke: true, executionToolCallId: null, createdAt: at, updatedAt: at };
  const props = { reads: [read], cloud: true, disabled: false, reboundProposalId: 3, onDecision: () => {}, onRevoke: () => {}, onRebind: () => {} };
  const html = renderToStaticMarkup(createElement(PersonalBrowserReads, { ...props, selectedTarget: { ...target, bindingId: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc' } }));
  expect(html).toContain('为原审批确认当前标签页');
  expect(html).toContain('恢复原已批准的读取');
  expect(html).not.toContain('disabled=""');
  const wrong = renderToStaticMarkup(createElement(PersonalBrowserReads, { ...props, selectedTarget: { ...target, origin: 'https://other.test' } }));
  expect(wrong).toContain('disabled=""');
  expect(renderToStaticMarkup(createElement(PersonalBrowserReads, { ...props, selectedTarget: null }))).toContain('设备或连接不可用');
});

test('browser page reading is one default-off setting instead of two separately selectable tools', () => {
  const configuration = { modelId: null, thinkingLevel: 'off' as const, tools: [], resources: { prompt: null, enabledSkills: [] },
    extensions: { enabledExtensions: [] }, workingDirectory: null, preferences: '' };
  const html = renderToStaticMarkup(createElement(PersonalConfiguration, { ready: true, hostEpoch: 1, disabled: false, models: [],
    configuration: { revision: 0, value: configuration }, onChange: () => {}, onSave: () => {}, onReload: () => {}, onModels: () => {} }));
  expect(html).toContain('启用网页读取');
  expect(html).not.toContain('browser_request_read');
  expect(html).not.toContain('browser_read_approved');
});
