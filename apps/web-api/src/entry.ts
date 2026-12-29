import type { Principal } from '@flowmate/contracts';
import { resolvePrincipal } from '../../../packages/core/src/access-identity/principal.ts';
import { createIdentityHandler } from './identity/handler.ts';
import { failure, queryOperation, type OperationReader } from './dispatch.ts';

type DomainRoute = (request: Request, principal: Principal) => Promise<Response>;
export type WebApiOptions = Parameters<typeof createIdentityHandler>[0] & {
  operations?: OperationReader;
  business?: DomainRoute;
  workspace?: DomainRoute;
  approvals?: {
    workspaceId: string;
    allowed(actor: Principal): boolean;
    history: DomainRoute;
    drafts?: DomainRoute;
    operations?: DomainRoute;
    reconcile?: DomainRoute;
    connections?: DomainRoute;
  };
};

/** Mount on the same origin as the UI. Domain routers own their method and object allowlists. */
export function createWebApi(options: WebApiOptions) {
  const identity = createIdentityHandler(options);
  return async (request: Request): Promise<Response> => {
    try {
      const url = new URL(request.url);
      if (url.origin !== options.origin) return failure(403, 'forbidden');
      const approvals = options.approvals;
      if (approvals && request.method === 'GET' && url.pathname === '/api/v1/me') {
        const response = await identity(request);
        if (response.ok && approvals.allowed(await response.clone().json())) {
          response.headers.set('X-Flowmate-Workspace', approvals.workspaceId);
        }
        return response;
      }
      const personalResource = /^\/api\/v1\/me\/(folders|todos|works|results|cleanup)(?:\/|$)/.test(url.pathname);
      if (!personalResource && /^\/api\/v1\/(auth|me)(\/|$)/.test(url.pathname)) return identity(request);
      const operations = url.pathname.startsWith('/api/v1/operations/');
      const oa = /^\/api\/v2\/workspaces\/([^/]+)\/oa(?:\/(.*))?$/.exec(url.pathname);
      let route: DomainRoute | undefined;
      if (url.pathname.startsWith('/api/v2/workspaces/')) route = options.workspace;
      else if (url.pathname.startsWith('/api/v1/')) route = options.business;
      // Transfers are owned by the invoice source router, even without an OA adapter.
      if (oa && !/^transfers(?:\/|$)/.test(oa[2] ?? '')) {
        if (!approvals || !oa[2]) return failure(404, 'not_found');
        switch (oa[2].split('/')[0]) {
          case 'drafts': route = approvals.drafts; break;
          case 'operations': route = approvals.operations; break;
          case 'connections':
          case 'capabilities': route = approvals.connections; break;
          case 'exceptions': route = approvals.reconcile; break;
          case 'claims': route = oa[2].endsWith('/reconcile') ? approvals.reconcile : approvals.history; break;
          case 'sessions':
          case 'stream': route = approvals.history; break;
          default: return failure(404, 'not_found');
        }
      }
      if (!operations && !route) return failure(404, 'not_found');
      if (operations && !options.operations) return failure(503, 'unavailable');
      const source = options.source;
      if (!source) return failure(503, 'unavailable');
      const cookies = (request.headers.get('cookie') ?? '').split(';').map(item => item.trim())
        .filter(item => item.startsWith('__Host-flowmate='));
      if (cookies.length !== 1) return failure(401, 'unauthenticated');
      const token = cookies[0].slice('__Host-flowmate='.length);
      const current = await resolvePrincipal(source, token);
      if (!current) return failure(401, 'unauthenticated');
      const { identity: { orgId, userId, roles }, csrf } = current;
      if (request.method !== 'GET' && (request.headers.get('origin') !== options.origin ||
          request.headers.get('X-Flowmate-CSRF') !== csrf)) return failure(403, 'forbidden');
      // A view can narrow the authenticated membership. It cannot add a role.
      // Ambiguous approval reads default to the applicant's own records.
      const view = request.headers.get('X-Flowmate-View');
      if (view !== null && view !== 'personal' && view !== 'finance') return failure(400,'invalid_view');
      if (view === 'finance' && !roles.includes('finance')) return failure(403,'forbidden');
      const ownRead = request.method === 'GET' && (personalResource ||
        !!oa && /^(claims|sessions|stream)(?:\/|$)/.test(oa[2] ?? '') ||
        /^\/api\/v2\/workspaces\/[^/]+\/invoices\/[^/]+\/trace$/.test(url.pathname));
      const applicant = roles.includes('applicant');
      const personal = view === 'personal' || (applicant && ownRead && (personalResource || view !== 'finance'));
      if (personal && !applicant) return failure(403,'forbidden');
      const principal = { orgId, userId, roles: personal ? ['applicant'] : roles };
      if (approvals && oa && (oa[1] !== encodeURIComponent(approvals.workspaceId) || !approvals.allowed(principal))) return failure(404, 'not_found');
      if (operations && options.operations) return await queryOperation(request, principal, options.operations, async () => {
        const fresh = await resolvePrincipal(source, token);
        return fresh?.identity.orgId === orgId && fresh.identity.userId === userId &&
          roles.every(role => fresh.identity.roles.includes(role));
      });
      const headers = new Headers();
      for (const name of ['Content-Type', 'Idempotency-Key', 'If-Match', 'Last-Event-ID']) {
        const value = request.headers.get(name);
        if (value !== null) headers.set(name, value);
      }
      // Bun can copy the original Cookie header when cloning with an empty header list.
      const clean = new Request(request.url, { method: request.method, headers, body: request.body, signal: request.signal });
      return await route!(clean, principal);
    } catch { return failure(503, 'unavailable'); }
  };
}
