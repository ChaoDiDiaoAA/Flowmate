import { expect, test } from 'bun:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { EvaluationModels } from '../../apps/desktop/renderer/src/evaluation-models.tsx';

test('评测分别显示执行模型的 HTTP 配置和评分模型的本机配置', () => {
  const html = renderToStaticMarkup(createElement(EvaluationModels, { revision: 1, ready: true, onSaved: async () => {},
    settings: {
      agent: { api: 'openai-completions', baseUrl: 'https://runner.invalid/v1', model: 'evaluation-runner', credentialRef: '0123456789abcdef0123456789abcdef' },
      judge: { provider: 'codex-cli', executable: 'codex-evaluation', model: 'gpt-6.1-terra', reasoningEffort: 'medium', timeoutMs: 180000 },
    },
    credentials: { agent: 'configured', judge: 'configured' } }));
  const agentForm = html.match(/<form[^>]*aria-label="评测执行模型设置"[^>]*>(.*?)<\/form>/u)?.[1] ?? '';
  const judgeForm = html.match(/<form[^>]*aria-label="评测评分模型设置"[^>]*>(.*?)<\/form>/u)?.[1] ?? '';
  expect(agentForm).toContain('服务地址');
  expect(agentForm).toContain('https://runner.invalid/v1');
  expect(agentForm).toContain('evaluation-runner');
  expect(agentForm).toContain('API 密钥');
  expect(agentForm).toContain('密钥已安全保存。');
  expect(agentForm).not.toContain('aria-label="Codex 模型"');
  expect(judgeForm).toContain('<option value="codex-cli" selected="">本机 Codex</option>');
  expect(judgeForm).toContain('aria-label="Codex 模型"');
  expect(judgeForm).toContain('手动填写模型');
  expect(judgeForm).not.toContain('程序路径');
  expect(judgeForm).not.toContain('codex-evaluation');
  expect(judgeForm).toContain('思考强度');
  expect(judgeForm).toContain('<option value="medium" selected="">中</option>');
  expect(judgeForm).toContain('value="180000"');
  expect(judgeForm).toContain('本机登录');
  expect(judgeForm).not.toContain('API 密钥');
  expect(judgeForm).not.toContain('服务地址');
  expect(html).not.toContain('0123456789abcdef0123456789abcdef');
});
