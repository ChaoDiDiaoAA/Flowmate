import { spawn } from 'node:child_process';
import { readFile, stat } from 'node:fs/promises';
import { homedir, tmpdir } from 'node:os';
import { delimiter, isAbsolute, join } from 'node:path';
import { createInterface } from 'node:readline';
import { z } from 'zod';
import { appError, EvaluationCodexModelsSchema, fail, ok,
  type EvaluationCodexModels, type ModelCatalogProvider } from '@flowmate/contracts';
import { codexCliEnvironment } from '../../../agent-eval/src/text-model/codex.ts';
import { codexPiExecutionModels, readCodexExecutionModelLimits } from '../../../packages/runtime-pi/src/codex-models.ts';

async function findCodexExecutable(): Promise<string | null> {
  const configured = process.env.FLOWMATE_CODEX_EXECUTABLE?.trim();
  const windows = process.platform === 'win32';
  const executable = windows ? 'codex.exe' : 'codex';
  const directories = (process.env.Path ?? process.env.PATH ?? '').split(delimiter).map(dir => dir.replace(/^"|"$/g, '')).filter(isAbsolute);
  const target = process.arch === 'arm64' ? 'aarch64' : 'x86_64';
  const candidates = directories.flatMap(directory => windows ? [join(directory, executable),
    // The Windows npm entry points are shell shims. Launch the installed native program directly.
    join(directory, 'node_modules', '@openai', 'codex', 'node_modules', '@openai',
      `codex-win32-${process.arch}`, 'vendor', `${target}-pc-windows-msvc`, 'bin', executable)]
    : [join(directory, executable)]);
  if (configured && isAbsolute(configured) && (!windows || /\.exe$/i.test(configured))) candidates.unshift(configured);
  for (const candidate of candidates) {
    if ((await stat(candidate).catch(() => null))?.isFile()) return candidate;
  }
  return null;
}

const codexModelPage = z.object({
  data: z.array(z.object({
    model: z.string(), displayName: z.string(), isDefault: z.boolean(), hidden: z.boolean().optional(),
    inputModalities: z.array(z.string()).optional(),
    defaultReasoningEffort: z.string(),
    supportedReasoningEfforts: z.array(z.object({ reasoningEffort: z.string() })),
  })),
  nextCursor: z.string().nullish(),
});
const codexConfig = z.object({ config: z.object({
  model_catalog_json: z.string().nullish(), model_provider: z.string().nullish(),
}) });
const rpcReply = z.object({ id: z.number(), result: z.unknown() });
const effortSchema = EvaluationCodexModelsSchema.shape.models.element.shape.defaultEffort;

function readCodexModelCatalog(executable: string): Promise<EvaluationCodexModels> {
  return new Promise((resolve, reject) => {
    const child = spawn(executable, ['app-server'], {
      cwd: tmpdir(), env: codexCliEnvironment(), windowsHide: true, shell: false, stdio: ['pipe', 'pipe', 'ignore'],
    });
    const lines = createInterface({ input: child.stdout });
    const models = new Map<string, EvaluationCodexModels['models'][number]>();
    let catalogPath: string | undefined, configRead = false, listingComplete = false;
    let listingRequest = 3, settled = false;
    const timeout = setTimeout(() => finish(), 12_000);

    function finish(catalog?: EvaluationCodexModels) {
      if (settled) return;
      settled = true;
      clearTimeout(timeout);
      lines.close();
      child.stdin.end();
      child.kill();
      if (catalog) resolve(catalog);
      else reject(Error('Local Codex catalog unavailable'));
    }
    function send(message: object) {
      child.stdin.write(JSON.stringify(message) + '\n');
    }
    function list(cursor?: string) {
      send({ id: listingRequest, method: 'model/list', params: { includeHidden: false, limit: 100, ...(cursor ? { cursor } : {}) } });
    }

    child.once('error', () => finish());
    child.once('close', () => finish());
    child.stdin.on('error', () => finish());
    lines.on('line', (line) => {
      try {
        const reply = rpcReply.safeParse(JSON.parse(line));
        if (!reply.success) return;
        const { id, result } = reply.data;
        if (id === 1) {
          if (!result) return finish();
          send({ method: 'initialized' });
          send({ id: 2, method: 'config/read', params: { includeLayers: false } });
          list();
        } else if (id === 2) {
          const { config } = codexConfig.parse(result);
          // Native scoring uses the signed-in Codex provider with its tools disabled.
          if (config.model_provider && config.model_provider !== 'openai') return finish();
          catalogPath = config.model_catalog_json ?? undefined;
          if (catalogPath && !isAbsolute(catalogPath)) return finish();
          configRead = true;
        } else if (id === listingRequest) {
          const page = codexModelPage.parse(result);
          for (const entry of page.data) {
            if (entry.hidden || entry.inputModalities && !entry.inputModalities.includes('text')) continue;
            const efforts = effortSchema.options.filter(effort => entry.supportedReasoningEfforts.some(item => item.reasoningEffort === effort));
            const defaultEffort = efforts.find(effort => effort === entry.defaultReasoningEffort) ?? efforts[0];
            if (!defaultEffort) continue;
            models.set(entry.model, { id: entry.model, name: entry.displayName, isDefault: entry.isDefault, efforts, defaultEffort });
          }
          if (page.nextCursor) {
            if (++listingRequest > 7) return finish();
            list(page.nextCursor);
          } else listingComplete = true;
        }
        if (configRead && listingComplete)
          finish(EvaluationCodexModelsSchema.parse({ executable, catalogPath, models: [...models.values()] }));
      } catch { finish(); }
    });
    send({ id: 1, method: 'initialize', params: { clientInfo: { name: 'flowmate', title: 'Flowmate', version: '0.1.0' } } });
  });
}

async function loadEvaluationCodexModels() {
  const executable = await findCodexExecutable();
  if (!executable) return fail(appError('evaluation_codex_missing', 'input', '未找到本机 Codex。请检查 Codex 安装后刷新。', true));
  try { return ok(await readCodexModelCatalog(executable)); }
  catch { return fail(appError('evaluation_codex_catalog_unavailable', 'runtime', '无法读取本机 Codex 模型，请检查登录后刷新。', true)); }
}

let loading: ReturnType<typeof loadEvaluationCodexModels> | null = null;
export function listEvaluationCodexModels() {
  loading ??= loadEvaluationCodexModels().finally(() => { loading = null; });
  return loading;
}

export function markCodexExecutionModels(catalog: EvaluationCodexModels, providers: readonly ModelCatalogProvider[]): EvaluationCodexModels {
  const supported = new Set(codexPiExecutionModels(providers).flatMap(provider => provider.models.map(model => model.id)));
  const local = readCodexExecutionModelLimits(catalog.catalogPath);
  return { ...catalog, models: catalog.models.map(model => ({ ...model, executionSupported: supported.has(model.id) || local.has(model.id) })) };
}

const codexLoginFile = z.object({ auth_mode: z.literal('chatgpt'),
  tokens: z.object({ access_token: z.string().trim().min(1).max(4096) }) });

/** Reuse only the short-lived token in memory. Codex remains responsible for its login and refresh. */
export async function readEvaluationCodexAccessToken(): Promise<string | null> {
  try {
    const file = join(process.env.CODEX_HOME || join(homedir(), '.codex'), 'auth.json');
    const login = codexLoginFile.parse(JSON.parse(await readFile(file, 'utf8')));
    const token = login.tokens.access_token, payload = token.split('.')[1];
    if (!payload) return null;
    const { exp } = z.object({ exp: z.number() }).parse(JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')));
    return exp * 1000 > Date.now() ? token : null;
  } catch { return null; }
}
