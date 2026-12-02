import { expect, test } from 'bun:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { CopilotMarkdown, copilotRunMetadata, copilotToolLabel } from '../../apps/desktop/renderer/src/copilot-message.tsx';

test('renders readable Copilot Markdown and keeps active HTML and links inert', () => {
  const body = ['## Findings', '', '**Supported**', '', '- First', '  - Nested', '', '| Item | Result |', '| --- | --- |',
    '| Net | 120 |', '', '```ts', 'const x = 1 < 2;', '```', '', '[Public](https://example.test)', '',
    '[Unsafe](javascript:alert%281%29)', '', '<script>alert(1)</script>'].join('\n');
  const html = renderToStaticMarkup(createElement(CopilotMarkdown, { text: body }));
  expect(html).toContain('<h3>Findings</h3>');
  expect(html).toContain('<strong>Supported</strong>');
  expect(html).toContain('<table>');
  expect(html).toContain('<td>120</td>');
  expect(html).toContain('const x = 1 &lt; 2;');
  expect(html).toContain('href="https://example.test/"');
  expect(html).not.toContain('href="javascript');
  expect(html).not.toContain('<script>');
});

test('uses recorded model identity and distinguishes zero and absent saved token counts', () => {
  const run = { config: { resolvedModel: { model: 'configured-model' } }, output: { responseModel: 'actual-model' },
    tokens: { inputTokens: null, outputTokens: 0, totalTokens: null, cost: null, usageComplete: false } };
  expect(copilotRunMetadata(run)).toEqual({ model: 'actual-model', tokens: '0 输出 Token · 本轮已记录' });
  expect(copilotRunMetadata({ ...run, output: null, tokens: { ...run.tokens, outputTokens: null } }))
    .toEqual({ model: 'configured-model', tokens: 'Token 未记录' });
  expect(copilotToolLabel('read_research_local')).toBe('读取本地资料');
});
