import { z } from 'zod';
import { InvoiceWorkSupplementRequestSchema, OperationKey, type Principal, type InvoiceWorkOperationReceipt } from '@flowmate/contracts';
import type { AssignmentScope } from '../../../../packages/core/src/personal-agent/assignment-scope.ts';
import type { WorkTerminal } from '../../../../packages/core/src/personal-agent/work-access.ts';
import { supplement, queryWorkReceipt, type OriginalBoundary } from '../../../../packages/core/src/personal-agent/supplement-receipt.ts';
import { failure } from '../dispatch.ts';

const operation = z.enum(['supplement','continueWork','disposeItem','cancelWork']);
const body = z.object({ text:z.string(), materials:z.array(z.unknown()) }).strict();
const missing = () => failure(404,'not_found');
const invalid = () => failure(422,'input_invalid');
const reply = (data: unknown, status = 200) => Response.json(data,{status,headers:{'Cache-Control':'no-store'}});

function publicReceipt(value: InvoiceWorkOperationReceipt | null) {
  if (!value || !('execution' in value)) return value;
  const { kind, authorizationAccepted, attempt } = value.execution;
  return { ...value, execution: { kind, authorizationAccepted, attempt } };
}

export function createSupplementRoute(scope: AssignmentScope, terminal: WorkTerminal | 'finance', boundary: OriginalBoundary) {
  return async (request: Request, actor: Principal): Promise<Response> => {
    const url = new URL(request.url);
    try {
      if (request.method === 'GET') {
        const match = /^\/api\/v1\/works\/([1-9]\d*)\/operations\/([^/]+)$/.exec(url.pathname);
        if (!match) return missing();
        const kind = operation.safeParse(url.searchParams.get('operation'));
        let raw: string;
        try { raw = decodeURIComponent(match[2]!); } catch { return invalid(); }
        const key = OperationKey.safeParse(raw), workId = Number(match[1]);
        if (!kind.success || !key.success || !Number.isSafeInteger(workId) || url.searchParams.size !== 1) return invalid();
        const result = await queryWorkReceipt(scope,actor,terminal,workId,kind.data,key.data);
        return result ? reply({ receipt: publicReceipt(result.receipt) }) : missing();
      }
      const path = /^\/api\/v1\/works\/([1-9]\d*)\/items\/([1-9]\d*)\/todos\/([1-9]\d*)\/supplements$/.exec(url.pathname);
      if (terminal === 'finance' || request.method !== 'POST' || !path) return missing();
      const key = OperationKey.safeParse(request.headers.get('Idempotency-Key'));
      const revision = /^"(0|[1-9]\d*)"$/.exec(request.headers.get('If-Match') ?? '');
      if (!key.success || !revision || url.search || request.headers.get('content-type')?.split(';')[0] !== 'application/json') return invalid();
      const data = body.safeParse(await request.json().catch(() => null));
      if (!data.success) return invalid();
      const parsed = InvoiceWorkSupplementRequestSchema.safeParse({ ...data.data, workId:Number(path[1]), itemId:Number(path[2]),
        todoId:Number(path[3]), expectedRevision:Number(revision[1]), requestId:key.data });
      if (!parsed.success) return invalid();
      const result = await supplement(scope,actor,terminal,parsed.data,boundary);
      if (!result) return missing();
      if (typeof result === 'string') return reply({code:result,requestId:key.data,retryable:false,
        message:result === 'stale_revision' ? '修订已经变化' : '同一操作号不能改变请求内容'},result === 'stale_revision' ? 412 : 409);
      return reply(publicReceipt(result));
    } catch { return failure(503,'effect_unknown'); }
  };
}
