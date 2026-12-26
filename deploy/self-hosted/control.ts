import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deploymentRoot, inspectEnvironment, localContext, localDocker, sameCompose } from './environment.ts';

// Only the Windows operator can start the locked services. Execution requires a separate grant.
const action = process.argv[2];
if (!['start-control', 'stop'].includes(action ?? '') || process.argv.length !== 3
  || !await localContext('desktop-linux')) throw Error('local_operator_required');
const source = readFileSync(fileURLToPath(new URL('./compose.yaml', import.meta.url)), 'utf8');
if (!sameCompose(source, readFileSync(join(deploymentRoot, 'compose.yaml'), 'utf8'))) throw Error('compose_mismatch');
const compose = ['compose', '-p', 'flowmate-pa', '-f', join(deploymentRoot, 'compose.yaml')];
const existing = await localDocker('ps', '-a', '--filter', 'label=com.docker.compose.project=flowmate-pa',
  '--format', '{{.Names}}|{{.Label "com.docker.compose.project.config_files"}}');
for (const line of existing.split(/\r?\n/).filter(Boolean)) {
  const [name, path] = line.split('|');
  if (!/^flowmate-pa-(authority|agent-worker|bridge)-1$/.test(name ?? '') || path !== join(deploymentRoot, 'compose.yaml'))
    throw Error('unregistered_project');
}
if (action === 'start-control') {
  const { blockers } = await inspectEnvironment('desktop-linux', 'control');
  if (blockers.length) throw Error(blockers.join(','));
  await localDocker(...compose, '--profile', 'control', 'up', '--pull', 'never', '--no-recreate', '-d');
} else {
  await localDocker(...compose, '--profile', '*', 'stop', 'agent-worker', 'bridge', 'authority');
}
