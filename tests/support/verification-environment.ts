import { mkdirSync, mkdtempSync, rmSync, lstatSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { verificationActors } from './verification-actors.ts';
import { entrances, startStaticSite } from './isolated-service.ts';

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
    ({ code, state, mode: 'static', pid: process.pid, port: service?.port, run, reason });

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
  return { root: directory, run, ...paths, actors: verificationActors(run), verifyEnvironment };
}
