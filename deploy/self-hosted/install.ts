import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { copyFileSync, constants, readdirSync, realpathSync, writeFileSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { deploymentRoot, localContext, localDocker, pinnedHost, stores } from './environment.ts';

if (Bun.argv[2] !== 'first-install' || !await localContext('desktop-linux')
  || relative(deploymentRoot, realpathSync(deploymentRoot)) || readdirSync(deploymentRoot).length
  || await localDocker('volume', 'ls', '--filter', 'name=flowmate_pa_', '--quiet')
  || await localDocker('ps', '-a', '--filter', 'label=com.docker.compose.project=flowmate-pa', '--quiet'))
  throw Error('fresh_local_installation_required');
const instanceId = randomUUID(), workspaceId = randomUUID();
const file = (name: string) => join(deploymentRoot, name);
const image = 'flowmate-pa-bridge:2.2.8';
await localDocker('image', 'inspect', image, 'flowmate-pa-core:2.2.8', '--format', '{{.Os}}');
const system = join(process.env.SystemRoot!, 'System32');
const sid = execFileSync(join(system, 'whoami.exe'), ['/user', '/fo', 'csv', '/nh'], { encoding: 'utf8' }).match(/S-1-[0-9-]+/)?.[0];
if (!sid) throw Error('owner_required');
execFileSync(join(system, 'icacls.exe'), [deploymentRoot, '/inheritance:r', '/grant:r',
  '*' + sid + ':(OI)(CI)F', '*S-1-5-18:(OI)(CI)F', '*S-1-5-32-544:(OI)(CI)F']);
execFileSync(join(system, 'OpenSSH', 'ssh-keygen.exe'), ['-q', '-t', 'ed25519', '-N', '', '-C', 'flowmate', '-f', file('client')]);
const client = readFileSync(file('client.pub'), 'utf8').trim();
let hostKey = '';
for (const [name, uid] of Object.entries(stores)) {
  const volume = 'flowmate_pa_' + name;
  await localDocker('volume', 'create', '--label', 'instance=' + instanceId, '--label', 'workspace=' + workspaceId,
    '--label', 'format=1', volume);
  const prepare = ['run', '--rm', '--network', 'none', '--read-only', '--user', '0',
    '--mount', 'type=volume,source=' + volume + ',target=/data', image, 'sh', '-ec'];
  const result = await localDocker(...prepare, `
    test -z "$(ls -A /data)"
    if [ "$1" = hostkeys ]; then
      ssh-keygen -q -N '' -t ed25519 -C flowmate -f /data/host
      printf 'restrict %s\\n' "$2" > /data/authorized_keys
      cat /data/host.pub
    elif [ "$1" = business ] || [ "$1" = native ]; then
      printf '%s\\n' "$3" > /data/workspace
    fi
    chmod 0750 /data
    chown -R "$4:$4" /data`, 'init', name, client, workspaceId, String(uid));
  if (name === 'hostkeys') hostKey = result.split(' ').slice(0, 2).join(' ');
}
if (!hostKey) throw Error('host_key_required');
writeFileSync(file('known_hosts'), pinnedHost(hostKey) + '\n', { flag: 'wx' });
copyFileSync(join(import.meta.dir, 'compose.yaml'), file('compose.yaml'), constants.COPYFILE_EXCL);
writeFileSync(file('installation.json'), JSON.stringify({ instanceId, workspaceId, format: 1, hostKey }), { flag: 'wx' });
