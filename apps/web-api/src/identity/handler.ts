import { AuthorizationSchema, MembershipPageSchema, MembershipQuerySchema, OrganizationSchema } from '../../../../packages/contracts/src/identity.ts';
import { resolvePrincipal, type IdentitySource } from '../../../../packages/core/src/access-identity/principal.ts';

const sessionName = '__Host-flowmate';
const stateName = '__Host-flowmate-state';
const flags = 'Path=/; HttpOnly; Secure; SameSite=Strict';
const routes = new Set(['POST /api/v1/auth/sessions', 'GET /api/v1/me', 'GET /api/v1/me/memberships',
  'POST /api/v1/me/organization', 'DELETE /api/v1/auth/session']);

function cookie(request: Request, name: string) {
  const matches = (request.headers.get('cookie') ?? '').split(';').map(item => item.trim()).filter(item => item.startsWith(name + '='));
  return matches.length === 1 ? matches[0].slice(name.length + 1) : undefined;
}

type Options = {
  origin: string;
  source?: IdentitySource;
  audit: (event: { route: string; status: number; traceId: string }) => void;
};

export function createIdentityHandler({ origin, source, audit }: Options) {
  const base = new URL(origin);
  const loopback = base.protocol === 'http:' && ['127.0.0.1', '[::1]', 'localhost'].includes(base.hostname);
  if (base.origin !== origin || (base.protocol !== 'https:' && !loopback)) throw Error('Expected a secure identity origin');
  return async function handle(request: Request): Promise<Response> {
    const url = new URL(request.url);
    const route = request.method + ' ' + url.pathname;
    const headers = new Headers({ 'Cache-Control': 'no-store', Vary: 'Cookie, Origin' });
    const traceId = crypto.randomUUID();
    function reply(status: number, body?: object) {
      audit({ route: routes.has(route) ? route : 'unknown', status, traceId });
      return status === 204 ? new Response(null, { status, headers }) : Response.json(body, { status, headers });
    }
    function deny(status: number) {
      const code = status === 401 ? 'unauthenticated' : status === 403 ? 'forbidden' :
        status === 503 ? 'unavailable' : status === 404 ? 'not_found' : 'input_invalid';
      return reply(status, { code, traceId, message: status === 401 ? '请重新认证' : '无法完成身份请求',
        retryable: status === 503, requestId: null });
    }
    function expire(name: string) { headers.append('Set-Cookie', name + '=; ' + flags + '; Max-Age=0'); }
    function issue(token: string, expiresAt: string) {
      if (!/^[a-zA-Z0-9._~-]{1,4096}$/.test(token) || !(Date.parse(expiresAt) > Date.now())) throw Error('Invalid session');
      headers.append('Set-Cookie', sessionName + '=' + token + '; ' + flags + '; Expires=' + new Date(expiresAt).toUTCString());
    }
    try {
      if (!routes.has(route)) return deny(404);
      if (url.origin !== origin || (request.method !== 'GET' && request.headers.get('origin') !== origin)) return deny(403);
      if (url.search && route !== 'GET /api/v1/me/memberships') return deny(422);
      if (request.method === 'POST' && request.headers.get('content-type')?.split(';')[0] !== 'application/json') return deny(422);
      const token = cookie(request, sessionName);
      const logout = route === 'DELETE /api/v1/auth/session';
      if (logout && !token) { expire(sessionName); return reply(204); }
      if (!source) return deny(503);
      if (route === 'POST /api/v1/auth/sessions') {
        const input = AuthorizationSchema.safeParse(await request.json().catch(() => null));
        if (!input.success) return deny(422);
        if (cookie(request, stateName) !== input.data.state) return deny(401);
        const session = await source.redeem(input.data.grant, input.data.state);
        expire(stateName);
        if (!session || session.token === token) return deny(401);
        const bound = await resolvePrincipal(source, session.token);
        if (!bound || bound.identity.userId !== session.userId || bound.identity.orgId !== session.orgId) return deny(401);
        if (token) await source.revoke(token);
        issue(session.token, bound.identity.expiresAt);
        return reply(201, { expiresAt: bound.identity.expiresAt });
      }
      const current = token && await resolvePrincipal(source, token);
      if (!current || !token) {
        if (logout) { expire(sessionName); return reply(204); }
        return deny(401);
      }
      const { identity, csrf } = current;
      if (route === 'GET /api/v1/me') {
        headers.set('X-Flowmate-CSRF', csrf);
        return reply(200, identity);
      }
      if (route === 'GET /api/v1/me/memberships') {
        if (new Set(url.searchParams.keys()).size !== url.searchParams.size) return deny(422);
        const query = MembershipQuerySchema.safeParse(Object.fromEntries(url.searchParams));
        if (!query.success) return deny(422);
        const page = MembershipPageSchema.parse(await source.memberships(identity.userId, query.data));
        const confirmed = await resolvePrincipal(source, token);
        if (!confirmed || confirmed.identity.orgId !== identity.orgId || confirmed.identity.userId !== identity.userId)
          return deny(401);
        if (page.items.length > query.data.limit) return deny(503);
        return reply(200, page);
      }
      if (request.headers.get('X-Flowmate-CSRF') !== csrf) return deny(403);
      if (logout) {
        await source.revoke(token);
        expire(sessionName);
        return reply(204);
      }
      const input = OrganizationSchema.safeParse(await request.json().catch(() => null));
      if (!input.success) return deny(422);
      const member = await source.membership(identity.userId, input.data.organization);
      if (member?.orgId !== input.data.organization) return deny(403);
      const next = await source.rotate(token, member.orgId);
      if (!next || next.token === token) return deny(401);
      const rotated = await resolvePrincipal(source, next.token);
      if (!rotated || rotated.identity.userId !== identity.userId || rotated.identity.orgId !== member.orgId) return deny(401);
      issue(next.token, rotated.identity.expiresAt);
      return reply(200, { orgId: member.orgId, roles: rotated.identity.roles });
    } catch { return deny(503); }
  };
}
