import { expect, test } from 'bun:test';
import { writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buildCloudSshLaunch, registeredBridge } from '../../apps/desktop/main/cloud-ssh-launch.ts';
import { inspectEnvironment, pinnedHost, sameCompose } from '../../deploy/self-hosted/environment.ts';
import { mkdtempSync } from '../support/resources.ts';

const windows = test.skipIf(process.platform !== 'win32');
test('Windows checkout line endings do not hide a changed port binding', () => {
  const original = 'ports:\n  - 127.0.0.1:2222:22\n';
  const checkout = original.replaceAll('\n', '\r\n');
  expect(sameCompose(checkout, original)).toBe(true);
  expect(sameCompose(checkout, original.replace('127.0.0.1', '0.0.0.0'))).toBe(false);
  expect(sameCompose(checkout, original.replace('  -', ' -'))).toBe(false);
});
test('the deployment has two control services and one isolated worker with external stores', async () => {
  const config = Bun.YAML.parse(await Bun.file(join(import.meta.dir, '../../deploy/self-hosted/compose.yaml')).text()) as {
    services: Record<string, { profiles: string[]; volumes: string[]; restart: string; network_mode?: string; ports?: string[] }>;
    volumes: Record<string, { external: boolean }>;
  };
  const services = config.services;
  expect(Object.keys(services).sort()).toEqual(['agent-worker', 'authority', 'bridge']);
  expect(services.bridge!.ports).toEqual(['127.0.0.1:2222:22']);
  expect(services.authority!.ports).toBeUndefined();
  expect(services['agent-worker']!.network_mode).toBe('none');
  expect(services['agent-worker']!.volumes).toEqual(['native:/var/lib/flowmate-runtime',
    'runtime_rpc:/run/flowmate-runtime', 'callback_rpc:/run/flowmate-authority-runtime:ro']);
  for (const [name, service] of Object.entries(services)) {
    expect(service.profiles).toEqual([name === 'agent-worker' ? 'execution' : 'control']);
    expect(service.restart).toBe('no');
    expect(service.volumes.join()).not.toContain('docker.sock');
  }
  expect(Object.values(config.volumes).every(volume => volume.external)).toBe(true);
});
windows('personal transport rejects changed registration, address, account, keys and mixed host lists before launch', async () => {
  const target = { ...fixture(), host: '127.0.0.1', port: 2222 };
  const hostKey = 'ssh-ed25519 ' + 'A'.repeat(68);
  const pin = pinnedHost(hostKey);
  const registration = { ...target, workspaceId: 'case-one', hostKey };
  expect(registeredBridge(target, 'case-one', registration, pin)).toBe(true);
  for (const change of [{ host: 'localhost' }, { host: 'example.invalid' }, { username: 'worker' },
    { port: 22 }, { knownHostsPath: 'elsewhere' }, { privateKeyPath: 'other' }, { instanceId: 'legacy' }])
    expect(registeredBridge({ ...target, ...change }, 'case-one', registration, pin)).toBe(false);
  expect(registeredBridge(target, 'case-two', registration, pin)).toBe(false);
  expect(registeredBridge(target, 'case-one', registration, pin + 'B')).toBe(false);
  expect(registeredBridge(target, 'case-one', registration, pin + '\n' + pin)).toBe(false);
  expect(await inspectEnvironment('remote', 'control')).toEqual({ local: false, stores: [], blockers: ['local_context_required'] });
});
function fixture() {
  const root = mkdtempSync(join(tmpdir(), 'Flowmate SSH 测试 '));
  const privateKeyPath = join(root, 'client key'), knownHostsPath = join(root, 'known hosts');
  writeFileSync(privateKeyPath, 'synthetic key'); writeFileSync(knownHostsPath, 'synthetic known hosts');
  return { host: 'example.invalid', port: 22, username: 'flowmate-bridge', privateKeyPath, knownHostsPath };
}

windows('the Windows OpenSSH launch uses strict pinned-host, noninteractive public-key options without a remote command', () => {
  const target = fixture(), result = buildCloudSshLaunch(target);
  expect(result.ok).toBe(true); if (!result.ok) throw Error(result.error.code);
  expect(result.data.executable.toLowerCase()).toBe(join(process.env.SystemRoot!, 'System32', 'OpenSSH', 'ssh.exe').toLowerCase());
  expect(result.data.args.slice(-2)).toEqual(['--', target.host]);
  const child = spawnSync(result.data.executable, ['-G', ...result.data.args], { encoding: 'utf8', windowsHide: true,
    env: { SystemRoot: process.env.SystemRoot!, USERPROFILE: process.env.USERPROFILE!, PATH: process.env.PATH!, ProgramData: process.env.ProgramData! } });
  expect(child.status).toBe(0);
  for (const setting of ['batchmode yes', 'passwordauthentication no', 'kbdinteractiveauthentication no',
    'identitiesonly yes', 'clearallforwardings yes', 'stricthostkeychecking true', 'updatehostkeys false'])
    expect(child.stdout.toLowerCase().split(/\r?\n/)).toContain(setting);
  expect(child.stdout).toContain(`userknownhostsfile ${target.knownHostsPath}`);
  expect(child.stdout).toContain(`identityfile ${target.privateKeyPath}`);
});

windows('cloud SSH rejects root, command-like hosts, invalid ports and untrusted or incomplete key paths', () => {
  const target = fixture();
  for (const change of [{ username: 'root' }, { host: '-oProxyCommand=bad' }, { host: 'example.invalid\nOther' },
    { port: 0 }, { port: 65536 }, { privateKeyPath: 'relative-key' }, { knownHostsPath: join(tmpdir(), 'missing-known-hosts') },
    { password: 'must-not-be-accepted' }])
    expect(buildCloudSshLaunch({ ...target, ...change }).ok).toBe(false);
});
