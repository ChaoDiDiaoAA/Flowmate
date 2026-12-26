import { execFile } from 'node:child_process';
import { readFileSync, realpathSync } from 'node:fs';
import { join, relative } from 'node:path';
import { promisify } from 'node:util';
import { z } from 'zod';

export const deploymentRoot = 'D:\\docker\\flowmate-pa';
export const stores = { business: 2101, native: 2103, hostkeys: 2102, desktop_rpc: 2101, runtime_rpc: 2103, callback_rpc: 2101 };
export const endpoint = 'npipe:////./pipe/dockerDesktopLinuxEngine';
const run = promisify(execFile);
const dockerPath = 'C:\\Program Files\\Docker\\Docker\\resources\\bin\\docker.exe';
async function cli(...args: string[]) {
  const result = await run(dockerPath, args, { windowsHide: true, timeout: 15000 });
  return result.stdout.trim();
}
export function localDocker(...args: string[]) { return cli('--host', endpoint, ...args); }

export async function localContext(context: string) {
  return process.platform === 'win32' && context === 'desktop-linux' && !process.env.DOCKER_HOST
    && !process.env.DOCKER_CONTEXT && await cli('context', 'show') === context
    && await cli('context', 'inspect', context, '--format', '{{.Endpoints.docker.Host}}') === endpoint
    && await localDocker('version', '--format', '{{.Server.Os}}') === 'linux';
}

const registration = z.object({
  instanceId: z.string().uuid(), workspaceId: z.string().uuid(), format: z.literal(1),
  hostKey: z.string().regex(/^ssh-ed25519 [A-Za-z0-9+/]{68}$/),
}).strict();
export function readRegistration() {
  const path = join(deploymentRoot, 'installation.json');
  if (relative(path, realpathSync(path))) throw Error('invalid_installation');
  return registration.parse(JSON.parse(readFileSync(path, 'utf8')));
}

export function pinnedHost(key: string) { return '[127.0.0.1]:2222 ' + key; }

export function sameCompose(source: string, deployed: string) {
  return source.replaceAll('\r\n', '\n') === deployed.replaceAll('\r\n', '\n');
}

export async function inspectEnvironment(context: string, profile: 'control' | 'execution') {
  const report = { local: false, stores: [] as string[], blockers: [] as string[] };
  try {
    if (!['control', 'execution'].includes(profile) || !await localContext(context)) throw Error();
    report.local = true;
    const config = readRegistration();
    const names = Object.keys(stores).map(name => 'flowmate_pa_' + name);
    const rows = JSON.parse(await localDocker('volume', 'inspect', ...names));
    for (const name of names) {
      const volume = rows.find((row: { Name: string }) => row.Name === name);
      if (volume?.Driver !== 'local' || volume.Options && Object.keys(volume.Options).length
        || volume.Labels?.instance !== config.instanceId || volume.Labels?.workspace !== config.workspaceId
        || volume.Labels?.format !== String(config.format)) throw Error();
      report.stores.push(name);
    }
    const pg = await localDocker('inspect', '--type', 'container', 'local-postgresql17',
      '--format', '{{if and .State.Running (index .NetworkSettings.Networks "local-postgresql17_default")}}ready{{end}}');
    if (pg !== 'ready') report.blockers.push('pg_network');
    if (readFileSync(join(deploymentRoot, 'known_hosts'), 'utf8').trim() !== pinnedHost(config.hostKey))
      report.blockers.push('host_key');
    const bridge = await localDocker('ps', '--filter', 'label=com.docker.compose.project=flowmate-pa',
      '--filter', 'label=com.docker.compose.service=bridge', '--format', '{{.Names}}');
    let host: string;
    if (bridge) {
      if (bridge !== 'flowmate-pa-bridge-1' || await localDocker('port', bridge, '22/tcp') !== '127.0.0.1:2222')
        throw Error();
      host = await localDocker('exec', bridge, 'ssh-keygen', '-y', '-f', '/var/lib/flowmate-ssh/host');
    } else {
      if (profile === 'execution') {
        report.blockers.push('control_off');
        return report;
      }
      host = await localDocker('run', '--rm', '--pull', 'never', '--network', 'none', '--read-only',
        '--cap-drop', 'ALL', '--mount', 'type=volume,source=flowmate_pa_hostkeys,target=/keys,readonly',
        'flowmate-pa-bridge:2.2.8', 'ssh-keygen', '-y', '-f', '/keys/host');
      const { createServer } = await import('node:net');
      const available = await new Promise<boolean>(resolve => {
        const server = createServer();
        server.once('error', () => resolve(false));
        server.listen(2222, '127.0.0.1', () => server.close(() => resolve(true)));
      });
      if (!available) report.blockers.push('port_in_use');
    }
    if (host.split(' ').slice(0, 2).join(' ') !== config.hostKey) report.blockers.push('bridge_identity');
  } catch { report.blockers.push(report.local ? 'installation_invalid' : 'local_context_required'); }
  return report;
}
