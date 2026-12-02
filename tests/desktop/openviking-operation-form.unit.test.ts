import { expect, test } from 'bun:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { openVikingManagement, type OpenVikingManagementMethod } from '../../packages/contracts/src/openviking-management.ts';
import { OpenVikingOperationForm, validateOpenVikingOperationInput } from '../../apps/desktop/renderer/src/openviking-operation-form.tsx';

function render(method: OpenVikingManagementMethod, initialInput?: Record<string, unknown>) {
  return renderToStaticMarkup(createElement(OpenVikingOperationForm, { method, initialInput, onSubmit() {} }));
}

test('renders a matching field set for all 96 operations', () => {
  const methods = Object.keys(openVikingManagement) as OpenVikingManagementMethod[];
  expect(methods).toHaveLength(96);
  for (const method of methods) {
    const html = render(method);
    const renderedFields = [...html.matchAll(/data-operation-field="([^"]+)"/g)].map(match => match[1]);
    const expectedFields = Object.keys(openVikingManagement[method].input.shape).filter(field => field !== 'telemetry');
    expect(renderedFields.sort()).toEqual(expectedFields.sort());
    expect(html).toContain('type="submit"');
    expect(html).not.toContain('操作参数（JSON）');
  }
});

test('renders nested permission controls and distinguishes an explicit null from an empty list', () => {
  expect(render('SetACL', { entries: null })).toContain('已选择清空');
  const entries = render('SetACL', { entries: [{ principal: 'user:alice', level: 'read' }] });
  expect(entries).toContain('权限主体');
  expect(entries).toContain('value="user:alice"');
  expect(entries).toContain('读取');
  const empty = render('SetACL', { entries: [] });
  expect(empty).toContain('添加一项');
  expect(empty).not.toContain('已选择清空');
});

test('renders typed business metadata and keeps management telemetry outside the form', () => {
  const html = render('BatchAddMessages', { messages: [{ role: 'assistant', parts: [{ text: '处理结果', nested: { available: false, score: 0 } }], telemetry: 'internal example' }] });
  expect(html).toContain('value="text"');
  expect(html).toContain('>处理结果</textarea>');
  expect(html).toContain('value="available"');
  expect(html).toContain('value="0"');
  expect(html).not.toContain('internal example');
});

test('validates schema refinements and preserves the untransformed input for Main', () => {
  const input = { query: '', filter: null, dedup_turns: false, other_peer_penalty: { alice: 0 }, context_type: [] };
  expect(validateOpenVikingOperationInput('SearchContext', input)).toBeUndefined();
  expect(input).toEqual({ query: '', filter: null, dedup_turns: false, other_peer_penalty: { alice: 0 }, context_type: [] });
  expect(validateOpenVikingOperationInput('SearchContext', { query: '', dedup_turns: 101 })).toBeString();
  expect(validateOpenVikingOperationInput('CreateSession', { sessionId: 'ordinary-session' })).toBeString();
  expect(validateOpenVikingOperationInput('GetSession', { sessionId: 'ordinary-session', auto_create: false })).toBeUndefined();
  expect(validateOpenVikingOperationInput('GetSession', { sessionId: 'ordinary-session', auto_create: true })).toBeString();
  expect(validateOpenVikingOperationInput('Read', { uri: 'viking://resources/a', offset: 0, limit: -1 })).toBeUndefined();
});

test('keeps native file options and rejects competing sources in the same request', () => {
  expect(render('Find', { imageFromFile: true })).toContain('选择本地图片');
  expect(render('AddResource')).toContain('本地文件');
  expect(render('RestoreOVPack')).toContain('选择资源包文件');
  expect(validateOpenVikingOperationInput('Find', { query: '', imageFromFile: true })).toBeUndefined();
  expect(validateOpenVikingOperationInput('Find', { query: '', imageFromFile: true, image_url: 'https://example.com/a.png' })).toBeString();
});
