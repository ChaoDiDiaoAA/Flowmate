import { mkdirSync, mkdtempSync, rmSync, lstatSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { verificationActors } from './verification-actors.ts';
import { entrances, startStaticSite } from './isolated-service.ts';
import { IdentitySchema } from '../../packages/contracts/src/identity.ts';

type Check = (url: string) => Promise<void>;
async function checkEntries(url: string) {
  for (const path of entrances) {
    const response = await fetch(url + path, { signal: AbortSignal.timeout(5000) });
    if (!response.ok || !(await response.text()).includes('/assets/main.js')) throw Error('Invalid entry ' + path);
  }
}

/** Only the session that creates the temporary root can dispose of its contents. */
export function verificationEnvironment(root?: string) {
  const temp = resolve(tmpdir());
  if (root !== undefined && (dirname(resolve(root)) !== temp || !/^flowmate-verify-[a-zA-Z0-9-]+$/.test(basename(root)))) {
    throw Error('Expected a direct flowmate-verify-* child of the temporary directory');
  }
  const directory = root ? resolve(root) : mkdtempSync(join(temp, 'flowmate-verify-'));
  let owned = root ? undefined : lstatSync(directory, { bigint: true });
  let starting = false;
  let service: Awaited<ReturnType<typeof startStaticSite>> | undefined;
  const paths = { product: join(directory, 'product'), evaluation: join(directory, 'evaluation'), materials: join(directory, 'materials') };
  const run = basename(directory);
  const report = (code: 0 | 1 | 2, state: 'ready' | 'blocked' | 'failed' | 'clean', reason?: string) =>
    ({ code, state, mode: 'static', formalService: false, pid: process.pid, port: service?.port, run, reason });

  function ownedDirectory() {
    const current = lstatSync(directory, { bigint: true, throwIfNoEntry: false });
    if (current && (!current.isDirectory() || current.dev !== owned?.dev || current.ino !== owned?.ino)) {
      throw Error('Verification root was replaced');
    }
    return current;
  }

  async function cleanup() {
    await service?.stop();
    service = undefined;
    if (owned) {
      if (ownedDirectory()) rmSync(directory, { recursive: true, maxRetries: 3 });
      owned = undefined;
    }
    return report(0, 'clean');
  }

  async function verifyEnvironment(action: 'launch' | 'doctor' | 'cleanup', port = 0, check: Check = checkEntries) {
    if (starting) return report(2, 'blocked', 'launch in progress');
    if (action === 'cleanup') return cleanup();
    if (action === 'launch') {
      if (service) return report(2, 'blocked', 'already running');
      starting = true;
      try {
        if (!owned) {
          mkdirSync(directory);
          owned = lstatSync(directory, { bigint: true });
        }
        if (!ownedDirectory()) return report(2, 'blocked', 'missing root');
        for (const path of Object.values(paths)) mkdirSync(path);
        service = await startStaticSite(port);
      } catch (error) {
        await cleanup();
        return report(2, 'blocked', (error as NodeJS.ErrnoException).code ?? 'launch failed');
      } finally { starting = false; }
    }
    if (!service) return report(2, 'blocked', 'not running');
    try {
      if (!ownedDirectory() || !Object.values(paths).every(path => lstatSync(path).isDirectory())) {
        return report(2, 'blocked', 'invalid data root');
      }
    } catch { return report(2, 'blocked', 'inaccessible data root'); }
    try {
      await check('http://127.0.0.1:' + service.port);
      return report(0, 'ready');
    } catch (error) {
      // Driver errors may contain environment paths, page contents and launch arguments.
      return report(1, 'failed', error instanceof Error ? error.name : 'check failed');
    }
  }
  async function checkWebService(port: number, surface: Surface) {
    const actor = testIdentity(run, surface);
    const failed = (reason: string) => ({ run, port, surface, formalService: false, reason });
    try {
      if (!owned || !service || !ownedDirectory() || !Object.values(paths).every(path => lstatSync(path).isDirectory())) {
        return failed('missing-root');
      }
    } catch { return failed('missing-root'); }
    if (!Number.isInteger(port) || port < 1 || port > 65535 || port === service.port) return failed('invalid-port');
    try {
      const response = await fetch('http://127.0.0.1:' + port + '/api/v1/me', {
        headers: { cookie: '__Host-flowmate=' + actor.token }, redirect: 'error', signal: AbortSignal.timeout(5000),
      });
      if (!response.ok) return failed('http-' + response.status);
      const type = response.headers.get('content-type')?.split(';')[0].trim().toLowerCase();
      if (type !== 'application/json') return failed('content-type');
      const identity = IdentitySchema.safeParse(await response.json().catch(() => null));
      if (!identity.success || identity.data.userId !== actor.userId || identity.data.orgId !== run ||
          identity.data.roles.length !== 1 || identity.data.roles[0] !== actor.role ||
          Date.parse(identity.data.expiresAt) <= Date.now() ||
          response.headers.get('X-Flowmate-Workspace') !== actor.workspace) return failed('identity');
      return { run, port, surface, formalService: true, type, role: actor.role };
    } catch { return failed('unreachable'); }
  }
  return { root: directory, run, ...paths, actors: verificationActors(run), verifyEnvironment, checkWebService };
}

export const surfaces = ['desktop', 'b', 'c', 'mobile'] as const;
type Surface = typeof surfaces[number];

export function testIdentity(run: string, surface: Surface) {
  const role = surface === 'desktop' || surface === 'b' ? 'finance' : 'applicant';
  const { member, workspace } = verificationActors(run)[role];
  return { userId: member, workspace, role, token: run + '-' + surface };
}

// Playwright runs in Node. Its child runs the product's Bun listener with isolated adapters.
if (import.meta.main && process.versions.bun) {
  const run = process.argv[2];
  if (!/^flowmate-verify-[a-zA-Z0-9-]+$/.test(run)) throw Error('Invalid test run');
  const { startWebServer } = await import('../../apps/web-api/src/server.ts');
  const sessions = surfaces.map(surface => testIdentity(run, surface));
  const expiresAt = new Date(Date.now() + 120000).toISOString();
  const items = async (request: Request) => request.method === 'GET'
    ? Response.json({ items: [], next: null }) : new Response(null, { status: 403 });
  const web = startWebServer({
    audit() {},
    source: {
      async lookup(token) {
        const actor = sessions.find(value => value.token === token);
        return actor ? { orgId: run, userId: actor.userId, csrf: run, expiresAt } : null;
      },
      async membership(userId, orgId) {
        const actor = sessions.find(value => value.userId === userId);
        return actor && orgId === run ? { orgId, roles: [actor.role] } : null;
      },
      async revoke(token) {
        const index = sessions.findIndex(value => value.token === token);
        if (index >= 0) sessions.splice(index, 1);
      },
      async redeem() { return null; }, async rotate() { return null; }, async memberships() { return { items: [], next: null }; },
    },
    business: items, workspace: items,
    approvals: { workspaceId: sessions[0].workspace, allowed: actor => actor.orgId === run, history: items },
  });
  process.stdin.once('end', () => web.stop(true));
  process.stdin.resume();
  console.log(web.port);
}
