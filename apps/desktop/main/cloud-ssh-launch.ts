import { lstatSync, readFileSync, realpathSync } from 'node:fs';
import { deploymentRoot, inspectEnvironment, pinnedHost, readRegistration } from '../../../deploy/self-hosted/environment.ts';
import { isIP } from 'node:net';
import { isAbsolute, join, relative, resolve } from 'node:path';
import { appError, CloudDesktopTargetSchema, fail, ok, type CloudDesktopTarget, type Result } from '@flowmate/contracts';

export type CloudSshTarget = CloudDesktopTarget;

export function registeredBridge(raw: unknown, workspaceId: string,
  registration: Pick<CloudSshTarget, 'privateKeyPath' | 'knownHostsPath'> & { workspaceId: string; hostKey: string }, knownHosts: string) {
  const parsed = CloudDesktopTargetSchema.safeParse(raw);
  return parsed.success && parsed.data.host === '127.0.0.1' && parsed.data.port === 2222
    && parsed.data.username === 'flowmate-bridge' && workspaceId === registration.workspaceId
    && parsed.data.knownHostsPath === registration.knownHostsPath
    && parsed.data.privateKeyPath === registration.privateKeyPath && knownHosts.trim() === pinnedHost(registration.hostKey);
}

/** Only the local Personal Agent uses this registration. OpenViking has its own SSH target. */
export async function buildPersonalSshLaunch(raw: unknown, workspaceId: string): Promise<ReturnType<typeof buildCloudSshLaunch>> {
  const rejected = fail(appError('input_invalid', 'input', 'Check the local Personal Agent registration.'));
  const knownHostsPath = join(deploymentRoot, 'known_hosts');
  try {
    const registration = { ...readRegistration(),
      knownHostsPath, privateKeyPath: join(deploymentRoot, 'client') };
    if (!trustedFile(knownHostsPath) || !registeredBridge(raw, workspaceId, registration, readFileSync(knownHostsPath, 'utf8')))
      return rejected;
    const report = await inspectEnvironment('desktop-linux', 'execution');
    if (report.blockers.length || readRegistration().instanceId !== registration.instanceId
      || !registeredBridge(raw, workspaceId, registration, readFileSync(knownHostsPath, 'utf8'))) return rejected;
    return buildCloudSshLaunch(raw);
  } catch { return rejected; }
}

function validHost(host: string): boolean {
  if (isIP(host)) return true;
  if (/^[0-9.]+$/.test(host)) return false;
  return host.split('.').every(label => label.length > 0 && label.length <= 63
    && /^[a-zA-Z0-9](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?$/.test(label));
}
function trustedFile(path: string): boolean {
  if (!isAbsolute(path) || !/^[a-zA-Z]:[\\/]/.test(path) || /[%$\x00-\x1f\x7f]/.test(path) || path.slice(2).includes(':')) return false;
  try {
    const file = resolve(path), item = lstatSync(file);
    return item.isFile() && !item.isSymbolicLink() && relative(file, realpathSync(file)) === '';
  } catch { return false; }
}

/** Build an argv for the system OpenSSH client; no password or remote command is accepted. */
export function buildCloudSshLaunch(raw: unknown): Result<{ executable: string; args: readonly string[] }> {
  const target = CloudDesktopTargetSchema.safeParse(raw);
  if (process.platform !== 'win32' || !target.success || !validHost(target.data.host)
    || !trustedFile(target.data.privateKeyPath) || !trustedFile(target.data.knownHostsPath))
    return fail(appError('input_invalid', 'input', 'Cloud SSH configuration is invalid.'));
  try {
    const root = process.env.SystemRoot;
    if (!root || !isAbsolute(root)) throw Error('system_root_unavailable');
    const executable = join(realpathSync(root), 'System32', 'OpenSSH', 'ssh.exe'), file = lstatSync(executable);
    if (!file.isFile() || file.isSymbolicLink() || relative(executable, realpathSync(executable)) !== '') throw Error('ssh_unavailable');
    const { host, port, username, privateKeyPath, knownHostsPath } = target.data;
    return ok({ executable, args: ['-T', '-F', 'none', '-o', 'BatchMode=yes', '-o', 'PasswordAuthentication=no',
      '-o', 'KbdInteractiveAuthentication=no', '-o', 'PreferredAuthentications=publickey', '-o', 'IdentitiesOnly=yes',
      '-o', 'StrictHostKeyChecking=yes', '-o', `UserKnownHostsFile=${knownHostsPath}`, '-o', 'GlobalKnownHostsFile=none',
      '-o', 'UpdateHostKeys=no', '-o', 'ClearAllForwardings=yes', '-o', 'ForwardAgent=no', '-o', 'ForwardX11=no',
      '-o', 'PermitLocalCommand=no', '-o', 'ProxyCommand=none', '-o', 'ControlMaster=no', '-o', 'ConnectTimeout=10',
      '-i', privateKeyPath, '-l', username, '-p', String(port), '--', host] });
  } catch { return fail(appError('cloud_ssh_unavailable', 'runtime', 'The Windows OpenSSH client is unavailable.', true)); }
}
