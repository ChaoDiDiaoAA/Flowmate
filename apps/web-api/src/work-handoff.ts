import type { Principal } from '@flowmate/contracts';
import type { AssignmentScope } from '../../../packages/core/src/personal-agent/assignment-scope.ts';
import type { WorkTerminal } from '../../../packages/core/src/personal-agent/work-access.ts';
import type { OriginalBoundary } from '../../../packages/core/src/personal-agent/supplement-receipt.ts';
import { createAssignmentRoute } from './assignments/handler.ts';
import { createSupplementRoute } from './supplement/handler.ts';
import { failure } from './dispatch.ts';

/** The host binds the terminal to the authenticated session before calling this business route. */
export function createWorkHandoff(scope: AssignmentScope, terminal: WorkTerminal | 'finance', boundary: OriginalBoundary,
  other?: (request: Request, actor: Principal) => Promise<Response>) {
  const assignments = createAssignmentRoute(scope,terminal);
  const supplements = createSupplementRoute(scope,terminal,boundary);
  return async (request: Request, actor: Principal) => {
    const path = new URL(request.url).pathname;
    if (/^\/api\/v1\/me\/(works|todos)(\/|$)/.test(path)
      || /^\/api\/v1\/works\/\d+\/(access(?:\/operations\/[^/]+)?|items\/\d+\/todos\/\d+)$/.test(path)) return assignments(request,actor);
    if (/^\/api\/v1\/works\/\d+\/(operations\/[^/]+|items\/\d+\/todos\/\d+\/supplements)$/.test(path))
      return supplements(request,actor);
    return other ? other(request,actor) : failure(404,'not_found');
  };
}
