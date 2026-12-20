import { mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import type { JSONReport } from '@playwright/test/reporter';
import { bunTestFiles, ciShard, desktopSmoke, verifySmoke } from './ci-tests.ts';

const root = resolve(import.meta.dir, '..');
const layers = ['unit', 'integration', 'e2e'] as const;
const selected = process.argv[2] === 'all' ? 'all' : layers.find(layer => layer === process.argv[2]);
if (!selected) {
  console.error('Usage: bun run scripts/test.ts all | (unit|integration|e2e) [--pr <shard>]');
  process.exit(2);
}
function files(dir: string): string[] {
  return readdirSync(join(root, dir), { withFileTypes: true }).flatMap(entry => {
    if (entry.isSymbolicLink()) throw new Error(`Test discovery refuses symlink: ${dir}/${entry.name}`);
    const path = `${dir}/${entry.name}`;
    return entry.isDirectory() ? files(path) : [path];
  });
}
const discovered = ['tests', 'agent-eval/tests'].flatMap(files).sort();
const unclassified = discovered.filter(p => /(?:\.test|\.node-test)\.ts$/.test(p) && !/\.(unit|integration|e2e)\.test\.ts$/.test(p));
if (unclassified.length) throw new Error(`Unclassified tests: ${unclassified.join(', ')}`);
// Allow OS/tool paths, not developer model credentials, platform keys or .env.
const env: Record<string, string> = {};
for (const key of ['PATH', 'Path', 'SystemRoot', 'SYSTEMROOT', 'COMSPEC', 'PATHEXT', 'TEMP', 'TMP', 'WINDIR', 'USERPROFILE', 'HOME', 'LOCALAPPDATA', 'APPDATA', 'ProgramData']) {
  if (process.env[key]) env[key] = process.env[key]!;
}
async function run(args: string[], executable = process.execPath) {
  const child = Bun.spawn([executable, ...(executable === process.execPath ? ['--no-env-file'] : []), ...args], { cwd: root, env, stdout: 'inherit', stderr: 'inherit', stdin: 'inherit' });
  const code = await child.exited;
  if (code !== 0) process.exit(code || 1);
}
const shard = ciShard(selected, process.argv.slice(3));
if (selected === 'all') await run(['run', 'typecheck']);
for (const layer of selected === 'all' ? layers : [selected]) {
  if (layer === 'e2e') await run(['run', 'build:desktop']);
  const filesForLayer = discovered.filter(p => p.endsWith(`.${layer}.test.ts`));
  if (!filesForLayer.length) throw new Error(`No ${layer} tests found`);
  if (layer === 'e2e') {
    const node = Bun.which('node');
    if (!node) throw new Error('Electron E2E requires the installed Node.js runtime.');
    const output = mkdtempSync(join(tmpdir(), 'flowmate-e2e-'));
    console.log(`E2E artifacts: ${output}`);
    const args = [require.resolve('@playwright/test/cli'), 'test', '--workers=1', '--output', shard ? join(output, 'results') : output];
    if (shard === undefined) {
      console.log(`e2e: ${filesForLayer.length} test files`);
      await run([...args, '--reporter=line', ...filesForLayer], node);
    } else {
      const list = join(output, 'smoke.txt');
      const report = join(output, 'smoke.json');
      const expected = desktopSmoke[shard - 1];
      writeFileSync(list, expected.join('\n'));
      env.PLAYWRIGHT_JSON_OUTPUT_FILE = report;
      await run([...args, '--forbid-only', '--reporter=line,json', '--test-list', list], node);
      const { suites }: JSONReport = JSON.parse(readFileSync(report, 'utf8'));
      verifySmoke(expected, suites.flatMap(suite => suite.specs.map(spec => ({
        title: `${spec.file} › ${spec.title}`,
        statuses: spec.tests.flatMap(test => test.results.map(result => result.status)),
      }))));
    }
  } else {
    const tests = bunTestFiles(filesForLayer, layer, shard);
    console.log(`${layer}: ${tests.length} test files`);
    const options = shard === undefined ? [] : ['--parallel=2'];
    await run(['test', '--isolate', '--timeout', '15000', ...options, ...tests.map(p => './' + p)]);
  }
}
