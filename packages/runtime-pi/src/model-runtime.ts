import {
  InMemoryModelsStore,
  type Api,
  type CredentialStore,
  type FetchFunction,
  type Model,
  ModelsError,
} from '@earendil-works/pi-ai';
import { ModelRuntime, VERSION } from '@earendil-works/pi-coding-agent';
import { appError, fail, ok } from '@flowmate/contracts';
import type { ProviderConfig, Result } from '@flowmate/contracts';
import type { SafeConfigSnapshot, SdkUsageValues, TokenColumns, UsageRecord } from '@flowmate/contracts';
import type { AssistantMessage } from '@earendil-works/pi-ai';
import { codexExecutionThinkingLevelMap } from './codex-models.ts';

export type FetchLike = (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;

export function observedFetch(api: Api, fetch: FetchLike): FetchFunction | undefined {
  // Pi 0.85.1 Google rejects custom fetch; Bedrock uses its own HTTP handler.
  return ['openai-completions', 'openai-responses', 'azure-openai-responses', 'openai-codex-responses',
    'anthropic-messages', 'mistral-conversations', 'pi-messages'].includes(api) ? fetch as FetchFunction : undefined;
}

export type PiProviderDependencies = {
  credentials?: CredentialStore;
  credentialsFor?: (config: ProviderConfig) => CredentialStore | undefined;
  fetch?: FetchLike;
  witness?: (value: Readonly<Record<string, unknown>>) => void;
  runtimeApiKey?: string;
  runtimeApiKeyFor?: (config: ProviderConfig) => string | undefined;
};

export type PreparedModelRuntime = {
  runtime: ModelRuntime;
  model: Model<Api>;
  snapshot: SafeConfigSnapshot;
};

export function modelRuntimeSnapshot(
  config: ProviderConfig,
  limits: { timeoutMs: number; stopGraceMs: number },
  model: Model<Api>,
  authSource: 'pi-native' | 'pi-runtime-api-key',
): SafeConfigSnapshot {
  return {
    version: 1,
    name: config.name,
    revision: config.revision,
    requestedModel: config.modelRef,
    resolvedModel: { provider: model.provider, model: model.id },
    api: model.api,
    endpoint: safeUrl(model.baseUrl),
    sdk: { codingAgent: codingAgentVersion, ai: aiVersion },
    parameters: config.parameters,
    limits,
    native: { authSource, modelsSelection: config.native.modelsPath },
  };
}

export function normalizeUsage(
  message: Pick<AssistantMessage, 'usage'>,
  facts: { attempts: number; complete: boolean },
  canVerifyCost: boolean,
): { usage: UsageRecord; tokens: TokenColumns } {
  const raw = message.usage;
  const values: SdkUsageValues = {
    input: Number.isFinite(raw.input) ? raw.input : null,
    output: Number.isFinite(raw.output) ? raw.output : null,
    cacheRead: Number.isFinite(raw.cacheRead) ? raw.cacheRead : null,
    cacheWrite: Number.isFinite(raw.cacheWrite) ? raw.cacheWrite : null,
    totalTokens: Number.isFinite(raw.totalTokens) ? raw.totalTokens : null,
    costInput: Number.isFinite(raw.cost.input) ? raw.cost.input : null,
    costOutput: Number.isFinite(raw.cost.output) ? raw.cost.output : null,
    costCacheRead: Number.isFinite(raw.cost.cacheRead) ? raw.cost.cacheRead : null,
    costCacheWrite: Number.isFinite(raw.cost.cacheWrite) ? raw.cost.cacheWrite : null,
    costTotal: Number.isFinite(raw.cost.total) ? raw.cost.total : null,
  };
  const reported = [values.input, values.output, values.cacheRead, values.cacheWrite, values.totalTokens]
    .some((value) => value !== null && value > 0);
  const costKnown = reported && canVerifyCost && values.costTotal !== null && values.costTotal > 0;
  const usage: UsageRecord = {
    version: 1,
    source: reported ? 'sdk' : 'unknown',
    reason: facts.attempts > 1 ? 'retry-usage-incomplete' : reported ? 'sdk-usage-presence-unconfirmed'
      : facts.attempts > 0 ? 'sdk-zero-or-missing-presence-proof' : 'request-attempts-unobserved',
    sdkValues: reported || facts.attempts > 0 ? values : null,
    attempts: facts.attempts > 0 ? facts.attempts : null,
    attemptsComplete: facts.complete && facts.attempts > 0,
    costSource: costKnown ? 'pi-sdk-model-catalog-estimate' : null,
    updatedAt: new Date().toISOString(),
  };
  return {
    usage,
    tokens: {
      inputTokens: values.input !== null && values.input > 0 ? values.input : null,
      outputTokens: values.output !== null && values.output > 0 ? values.output : null,
      totalTokens: values.totalTokens !== null && values.totalTokens > 0 ? values.totalTokens : null,
      cost: costKnown ? String(values.costTotal) : null,
      // ponytail: Pi does not expose usage-presence proof; keep totals partial until a public witness exists.
      usageComplete: false,
    },
  };
}

const codingAgentVersion = VERSION;
const aiVersion = '1.4.0';
const guardedRuntimes = new WeakSet<ModelRuntime>();

export function safeUrl(value: string): string | null {
  try {
    const url = new URL(value);
    url.username = '';
    url.password = '';
    url.search = '';
    url.hash = '';
    return url.toString();
  } catch {
    return null;
  }
}

function classifyAuthError(error: unknown): boolean {
  return error instanceof ModelsError && (error.code === 'auth' || error.code === 'oauth');
}

function runtimeApiKey(config: ProviderConfig, dependencies: PiProviderDependencies): string | undefined {
  return dependencies.runtimeApiKeyFor?.(config)
    ?? dependencies.runtimeApiKey;
}

export async function refreshModelRuntimeAuth(
  runtime: ModelRuntime,
  model: Model<Api>,
  config: ProviderConfig,
  signal: AbortSignal,
  dependencies: PiProviderDependencies,
): Promise<Result<{ authSource: 'pi-native' | 'pi-runtime-api-key' }>> {
  try {
    const apiKey = runtimeApiKey(config, dependencies);
    if (apiKey) await runtime.setRuntimeApiKey(config.modelRef.provider, apiKey, { signal });
    else if (runtime.getProviderAuthStatus(config.modelRef.provider).source === 'runtime') {
      await runtime.removeRuntimeApiKey(config.modelRef.provider, { signal });
    }
    const status = runtime.getProviderAuthStatus(config.modelRef.provider);
    // Pi merges env overrides with ambient values; they cannot disable its fallback.
    if (!apiKey && (!status.configured || status.source === 'environment' || status.source === 'fallback')) {
      return fail(appError('provider_auth_failed', 'provider', 'Provider 认证未配置。'));
    }
    const auth = await runtime.getAuth(model, { signal });
    if (!auth) return fail(appError('provider_auth_failed', 'provider', 'Provider 认证未配置。'));
    return ok({ authSource: apiKey ? 'pi-runtime-api-key' : 'pi-native' });
  } catch (error) {
    if (classifyAuthError(error)) return fail(appError('provider_auth_failed', 'provider', 'Provider 认证失败。'));
    return fail(appError('provider_auth_failed', 'provider', 'Provider 认证不可用。', true));
  }
}

export function findCustomCatalogModel(runtime: ModelRuntime, modelRef: ProviderConfig['modelRef'], connection: NonNullable<ProviderConfig['connection']>) {
  const candidates = runtime.getModels().filter((item) => item.id === modelRef.model && item.api === connection.api
    && safeUrl(item.baseUrl)?.replace(/\/$/, '') === safeUrl(connection.baseUrl)?.replace(/\/$/, ''));
  if (candidates.length <= 1 || !runtime.getRegisteredProviderConfig(modelRef.provider)) {
    return candidates.length === 1 ? candidates[0] : undefined;
  }
  // A reused runtime can also contain the synthetic provider registered for this custom connection.
  const catalog = candidates.filter(item => item.provider !== modelRef.provider);
  return catalog.length === 1 ? catalog[0] : undefined;
}

export async function prepareModelRuntime(
  config: ProviderConfig,
  limits: { timeoutMs: number; stopGraceMs: number },
  signal: AbortSignal,
  dependencies: PiProviderDependencies,
  existingRuntime?: ModelRuntime,
): Promise<Result<PreparedModelRuntime>> {
  let runtime: ModelRuntime;
  try {
    runtime = existingRuntime ?? await ModelRuntime.create({
      credentials: dependencies.credentialsFor?.(config) ?? dependencies.credentials,
      authPath: config.native.authPath,
      modelsPath: config.native.modelsPath,
      modelsStore: new InMemoryModelsStore(),
      allowModelNetwork: false,
      refreshOnCreate: false,
      signal,
    });
    if (!guardedRuntimes.has(runtime)) {
      const guarded = runtime, readAuth = runtime.getAuth.bind(runtime);
      runtime.getAuth = async (providerOrModel, overrides) => {
        const provider = typeof providerOrModel === 'string' ? providerOrModel : providerOrModel.provider;
        const refreshed = await guarded.refresh({ providers: [provider], allowNetwork: false, signal: overrides?.signal });
        const status = guarded.getProviderAuthStatus(provider);
        if (refreshed.aborted || !status.configured || status.source === 'environment' || status.source === 'fallback') return undefined;
        return typeof providerOrModel === 'string' ? readAuth(providerOrModel, overrides) : readAuth(providerOrModel, overrides);
      };
      const streamSimple = runtime.streamSimple.bind(runtime);
      runtime.streamSimple = (model, context, options) => {
        const compat = model.compat;
        // Native catalog fallbacks cannot authorize a different product model.
        return streamSimple(compat && 'allowedFallbackModels' in compat
          ? { ...model, compat: { ...compat, allowedFallbackModels: [] } } : model, context, options);
      };
      guardedRuntimes.add(runtime);
    }
  } catch {
    return fail(appError('provider_runtime_init_failed', 'provider', 'Provider Runtime 初始化失败.', true));
  }
  if (signal.aborted) return fail(appError('agent_cancelled', 'runtime', 'Agent 准备已取消。'));
  if (runtime.getError()) return fail(appError('provider_runtime_init_failed', 'provider', 'Provider Runtime 配置失败。', true));

  const catalogModel = config.connection
    ? findCustomCatalogModel(runtime, config.modelRef, config.connection)
    : runtime.getModel(config.modelRef.provider, config.modelRef.model);
  const modelMaxTokens = catalogModel && Number.isSafeInteger(catalogModel.maxTokens) && catalogModel.maxTokens > 0
    ? catalogModel.maxTokens : null;
  if (config.connection && (!Number.isSafeInteger(config.connection.maxTokens ?? modelMaxTokens)
    || (config.connection.maxTokens ?? modelMaxTokens ?? 0) <= 0
    || !Number.isSafeInteger(config.connection.contextWindow ?? catalogModel?.contextWindow)
    || (config.connection.contextWindow ?? catalogModel?.contextWindow ?? 0) <= 0)) {
    return fail(appError('provider_model_limits_missing', 'input', 'The custom model needs its actual context and output limits.'));
  }
  try {
    if (config.connection) {
      const thinkingLevelMap = catalogModel?.thinkingLevelMap ?? codexExecutionThinkingLevelMap(config.modelRef.model, config.connection);
      runtime.registerProvider(config.modelRef.provider, {
        baseUrl: config.connection.baseUrl,
        api: config.connection.api,
        models: [{
          id: config.modelRef.model,
          name: config.modelRef.model,
          input: ['text'],
          reasoning: config.connection.reasoning ?? catalogModel?.reasoning ?? false,
          ...(thinkingLevelMap ? { thinkingLevelMap: { ...thinkingLevelMap } } : {}),
          contextWindow: config.connection.contextWindow ?? catalogModel!.contextWindow,
          maxTokens: config.connection.maxTokens ?? modelMaxTokens!,
          cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
        }],
      });
    }
  } catch {
    return fail(appError('provider_runtime_init_failed', 'provider', 'Provider Runtime 配置失败。', true));
  }

  try {
    const refreshed = await runtime.refresh({ allowNetwork: false, signal });
    if (refreshed.aborted) return fail(appError('provider_runtime_init_failed', 'provider', 'Provider Runtime 刷新已取消。', true));
  } catch {
    return fail(appError('provider_runtime_init_failed', 'provider', 'Provider Runtime 刷新失败。', true));
  }
  if (signal.aborted) return fail(appError('agent_cancelled', 'runtime', 'Agent 准备已取消。'));

  const model = runtime.getModel(config.modelRef.provider, config.modelRef.model);
  if (!model) return fail(appError('provider_model_not_found', 'provider', '请求的模型不存在。'));
  const auth = await refreshModelRuntimeAuth(runtime, model, config, signal, dependencies);
  if (!auth.ok) return auth;

  return ok({ runtime, model, snapshot: modelRuntimeSnapshot(config, limits, model, auth.data.authSource) });
}
