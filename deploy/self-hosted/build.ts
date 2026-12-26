import { copyFileSync, mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { execFileSync } from 'node:child_process';

if (Bun.version !== '1.4.5') throw Error('expected_bun_1_4_5');
const context = mkdtempSync(join(tmpdir(), 'flowmate-pa-build-'));
try {
  for (const file of ['sshd_config', 'Dockerfile']) copyFileSync(join(import.meta.dir, file), join(context, file));
  const result = await Bun.build({ target: 'bun', outdir: context,
    naming: '[name].js', entrypoints: ['../../apps/cloud-desktop-bridge.ts', 'locked-worker.ts', 'locked-control.ts']
      .map(file => join(import.meta.dir, file)) });
  if (!result.success) throw new AggregateError(result.logs, 'bundle_failed');
  for (const target of ['core', 'bridge']) {
    execFileSync('docker.exe', ['--host', 'npipe:////./pipe/dockerDesktopLinuxEngine', 'build', '--target', target,
      '-t', `flowmate-pa-${target}:2.2.8`, context], { stdio: 'inherit' });
  }
} finally { rmSync(context, { recursive: true, force: true }); }
