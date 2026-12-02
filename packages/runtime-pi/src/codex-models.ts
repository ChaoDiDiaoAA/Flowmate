import { readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { isAbsolute, join } from 'node:path';
import { z } from 'zod';
import { EvaluationCodexEndpoint, type ModelCatalogProvider } from '@flowmate/contracts';

// Keep this fallback limited to models with published output limits and reasoning levels.
// https://developers.openai.com/api/docs/models
const documentedCodexModels = new Set(['gpt-6.2-sol', 'gpt-6.2-astra', 'gpt-6.1-terra']);
const codexMaxOutputTokens = 128_000;
const localCatalog = z.object({ models: z.array(z.object({ slug: z.string() }).passthrough()) });
const localModel = z.object({
  context_window: z.number().int().min(codexMaxOutputTokens).max(Number.MAX_SAFE_INTEGER),
  supported_in_api: z.boolean().optional(),
  input_modalities: z.array(z.string()).optional(),
  supported_reasoning_levels: z.array(z.object({ effort: z.string() })).min(1),
});

export function codexPiExecutionModels(providers: readonly ModelCatalogProvider[]) {
  return providers.filter(provider => provider.id === 'openai-codex').map(provider => ({
    ...provider,
    models: provider.models.filter(model => model.api === 'openai-codex-responses'
      && model.endpoint?.replace(/\/$/, '') === EvaluationCodexEndpoint
      && Number.isSafeInteger(model.contextWindow) && model.contextWindow > 0
      && Number.isSafeInteger(model.maxTokens) && model.maxTokens > 0),
  }));
}

export function readCodexExecutionModelLimits(
  catalogPath = join(homedir(), '.codex', 'models_cache.json'),
) {
  const verified = new Map<string, { contextWindow: number; maxTokens: number; reasoning: boolean }>();
  if (!isAbsolute(catalogPath)) return verified;
  try {
    const { models } = localCatalog.parse(JSON.parse(readFileSync(catalogPath, 'utf8')));
    for (const id of documentedCodexModels) {
      const matches = models.filter(model => model.slug === id);
      const entry = localModel.safeParse(matches.length === 1 ? matches[0] : null);
      if (!entry.success || entry.data.supported_in_api === false ||
          entry.data.input_modalities && !entry.data.input_modalities.includes('text')) continue;
      verified.set(id, { contextWindow: entry.data.context_window, maxTokens: codexMaxOutputTokens,
        reasoning: entry.data.supported_reasoning_levels.some(level => level.effort !== 'none' && level.effort !== 'off') });
    }
  } catch { /* An unavailable local catalog cannot supply model capabilities. */ }
  return verified;
}

export function codexExecutionThinkingLevelMap(model: string, connection: { api: string; baseUrl: string }) {
  if (!documentedCodexModels.has(model) || connection.api !== 'openai-codex-responses' ||
      connection.baseUrl.replace(/\/$/, '') !== EvaluationCodexEndpoint) return undefined;
  return { off: model === 'gpt-6.1-terra' ? 'none' : null, minimal: null, xhigh: 'xhigh', max: 'max' };
}
