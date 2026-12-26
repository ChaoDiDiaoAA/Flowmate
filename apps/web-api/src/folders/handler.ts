import { OperationKey, type Principal } from '@flowmate/contracts';
import { folderInput } from '../../../../packages/contracts/src/private-folder.ts';
import { privateFolders, FolderError } from '../../../../packages/core/src/private-folders/repository.ts';
import type { DatabaseCoordinator } from '../../../../packages/core/src/storage/write-coordinator.ts';

export function createFolderRoute(database: Pick<DatabaseCoordinator, 'transaction' | 'read'>) {
  const folders = privateFolders(database);
  return async (request: Request, actor: Principal) => {
    const url = new URL(request.url), target = /^\/api\/v1\/me\/folders(?:\/([1-9]\d*))?$/.exec(url.pathname);
    const reply = (body: unknown, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
    const missing = () => reply({ code: 'not_found', message: '无法读取目标', retryable: false, requestId: null }, 404);
    const invalid = () => reply({ code: 'input_invalid', message: '请检查目录名称和请求参数', retryable: false, requestId: null }, 422);
    if (!target) return missing();
    let requestId: string | null = null;
    try {
      if (request.method === 'GET' && !target[1]) {
        const limit = url.searchParams.get('limit') ?? '20';
        if (!/^[1-9]\d*$/.test(limit) || Number(limit) > 100 || [...url.searchParams.keys()].some(k => !['limit', 'cursor'].includes(k) || url.searchParams.getAll(k).length !== 1)) return invalid();
        return reply(await folders.list(actor, Number(limit), url.searchParams.get('cursor') ?? undefined));
      }
      if (request.method !== (target[1] ? 'PATCH' : 'POST')) return missing();
      const key = OperationKey.safeParse(request.headers.get('Idempotency-Key'));
      if (!key.success || url.search || request.headers.get('content-type')?.split(';')[0] !== 'application/json') return invalid();
      requestId = key.data;
      const parsed = folderInput.safeParse(await request.json().catch(() => null));
      if (!parsed.success) return invalid();
      if (!target[1]) return reply(await folders.createFolder(actor, parsed.data.name, key.data), 201);
      const version = /^"([1-9]\d*)"$/.exec(request.headers.get('If-Match') ?? '');
      if (!version || !Number.isSafeInteger(Number(version[1])) || !Number.isSafeInteger(Number(target[1]))) return invalid();
      return reply(await folders.renameFolder(actor, { id: Number(target[1]), rev: Number(version[1]) }, parsed.data.name, key.data));
    } catch (error) {
      if (!(error instanceof FolderError)) throw error;
      if (error.status === 404) return missing();
      const messages: Record<string, string> = { stale_revision: '修订已经变化', duplicate_name: '该目录名称已存在', intent_conflict: '同一操作号不能改变请求内容' };
      return reply({ code: error.code, message: messages[error.code] ?? '请重新查询目录', requestId, retryable: false }, error.status);
    }
  };
}
