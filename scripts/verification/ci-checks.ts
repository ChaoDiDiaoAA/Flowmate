import { existsSync, mkdtempSync, readFileSync, readdirSync, unlinkSync, writeFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { JSONReport } from '@playwright/test/reporter';
import { bunTestFiles, desktopSmoke, verifySmoke } from '../ci-tests.ts';

export const layers = ['unit','integration','e2e'] as const;
type Layer = typeof layers[number] | 'all';
type State = 'passed' | 'failed' | 'blocked';
type Check = { cases: number; skipped: number; exitCode: number; state: State; reason?: string };

export function restrictedCheck(allowed: boolean, device: boolean, credentials: boolean) {
  if (!allowed) return 'not_authorized';
  if (!device) return 'missing_device';
  if (!credentials) return 'missing_credentials';
  return 'ready';
}

// A skipped workflow or an approval request has no successful job receipt.
export function checkJobs(revision: string, expected: string[], jobs: {
  revision: string; name: string; state: State; exitCode: number | null; evidence: string;
}[]): State {
  if (!revision || !expected.length || new Set(expected).size !== expected.length) return 'blocked';
  if (jobs.some(job => job.revision === revision && (job.state === 'failed' || job.state === 'passed' && job.exitCode !== 0))) return 'failed';
  return jobs.length === expected.length && expected.every(name => jobs.some(job =>
    job.name === name && job.revision === revision && job.state === 'passed' && job.exitCode === 0 && job.evidence.trim()))
    ? 'passed' : 'blocked';
}

function files(root: string, dir: string): string[] {
  return readdirSync(join(root,dir), { withFileTypes: true }).flatMap(entry => {
    if (entry.isSymbolicLink()) throw Error('Test discovery refuses symlinks');
    const path = dir + '/' + entry.name;
    return entry.isDirectory() ? files(root,path) : [path];
  });
}

export async function checkLayer(selected: Layer, root: string, shard?: number): Promise<Check> {
  let cases = 0, skipped = 0;
  const failed = (exitCode: number, reason: string): Check => ({state:'failed', cases, skipped, exitCode, reason});
  const blocked = (reason: string): Check => ({state:'blocked', cases, skipped, exitCode:2, reason});
  if (!existsSync(join(root,'tests')) || !existsSync(join(root,'agent-eval/tests'))) return blocked('missing_test_root');
  const discovered = ['tests','agent-eval/tests'].flatMap(dir => files(root,dir)).sort();
  if (discovered.some(p => /(?:\.test|\.node-test)\.ts$/.test(p) && !/\.(unit|integration|e2e)\.test\.ts$/.test(p)))
    return failed(1,'unclassified_tests');
  // Allow OS/tool paths, not developer model credentials, platform keys or .env.
  const env: Record<string, string> = {};
  for (const key of ['PATH', 'Path', 'SystemRoot', 'SYSTEMROOT', 'COMSPEC', 'PATHEXT', 'TEMP', 'TMP', 'WINDIR', 'USERPROFILE', 'HOME', 'LOCALAPPDATA', 'APPDATA', 'ProgramData']) {
    if (process.env[key]) env[key] = process.env[key]!;
  }
  async function run(args: string[], executable = process.execPath) {
    const command = executable === process.execPath ? [executable,'--no-env-file',...args] : [executable,...args];
    return Bun.spawn(command,{cwd:root,env,stdout:'inherit',stderr:'inherit',stdin:'inherit'}).exited;
  }
  if (selected === 'all') {
    const types = await run(['run','typecheck']);
    if (types) return failed(types,'typecheck');
    const web = await run(['run','--cwd','apps/web','build']);
    if (web) return failed(web,'web_build');
  }
  for (const layer of selected === 'all' ? layers : [selected]) {
    const paths = discovered.filter(p => p.endsWith('.'+layer+'.test.ts'));
    if (!paths.length) return blocked('no_'+layer+'_files');
    const before = cases;
    const start = performance.now();
    if (layer === 'e2e') {
      const node = Bun.which('node');
      if (!node) return blocked('missing_node');
      const build = await run(['run','build:desktop']);
      if (build) return failed(build,'desktop_build');
      const output = mkdtempSync(join(tmpdir(),'flowmate-e2e-'));
      console.log('E2E artifacts:',output);
      const report = join(output,'report.json');
      env.PLAYWRIGHT_JSON_OUTPUT_FILE = report;
      const args = [require.resolve('@playwright/test/cli'),'test','--workers=1','--output',join(output,'results'),'--reporter=line,json'];
      const expected = shard === undefined ? undefined : desktopSmoke[shard-1];
      console.log('e2e:',paths.length,'test files');
      if (expected) {
        const list = join(output,'smoke.txt');
        writeFileSync(list, expected.join('\n'));
        args.push('--forbid-only','--test-list',list);
      } else args.push(...paths);
      const code = await run(args,node);
      if (!existsSync(report)) return failed(code || 1,'missing_playwright_report');
      const { suites, stats }: JSONReport = JSON.parse(readFileSync(report,'utf8'));
      if (![stats.expected, stats.unexpected, stats.flaky, stats.skipped].every(n => Number.isSafeInteger(n) && n >= 0))
        return failed(code || 1,'invalid_playwright_report');
      cases += stats.expected + stats.unexpected + stats.flaky;
      skipped += stats.skipped;
      if (code || stats.unexpected || stats.flaky) return failed(code || 1,'playwright');
      if (expected) verifySmoke(expected,suites.flatMap(suite=>suite.specs.map(spec=>({
        title:spec.file+' › '+spec.title,statuses:spec.tests.flatMap(test=>test.results.map(result=>result.status)),
      }))));
    } else {
      const tests = bunTestFiles(paths,layer,shard);
      console.log(layer+': '+tests.length+' test files');
      const report = join(tmpdir(),'flowmate-check-'+randomUUID()+'.xml');
      const options = shard === undefined ? [] : ['--parallel=2'];
      try {
        const code = await run(['test','--isolate','--timeout','15000','--reporter=junit','--reporter-outfile='+report,
          ...options,...tests.map(p=>'./'+p)]);
        if (!existsSync(report)) return failed(code || 1,'missing_bun_report');
        const header = readFileSync(report,'utf8').match(/<testsuites\s[^>]*>/)?.[0] ?? '';
        const total = Number(header.match(/\btests="(\d+)"/)?.[1]);
        const ignored = Number(header.match(/\bskipped="(\d+)"/)?.[1]);
        if (!Number.isSafeInteger(total-ignored) || ignored > total) return failed(code || 1,'invalid_bun_report');
        cases += total-ignored;
        skipped += ignored;
        if (code || !/\bfailures="0"/.test(header)) return failed(code || 1,'bun_test');
      } finally {
        if (existsSync(report)) unlinkSync(report);
      }
    }
    if (cases === before) return blocked('no_'+layer+'_cases');
    console.log('Measured',layer,cases-before,'cases in',Math.round(performance.now()-start),'ms');
  }
  return {state:'passed', cases, skipped, exitCode:0};
}
