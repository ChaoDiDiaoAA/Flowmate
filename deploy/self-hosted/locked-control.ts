import { readFileSync } from 'node:fs';
import { CloudDesktopEnvelopeSchema, appError, fail } from '@flowmate/contracts';
import { listenCloudUnixRpc } from '../../apps/cloud-unix-rpc.ts';

const workspace = readFileSync('/var/lib/flowmate-authority/workspace', 'utf8').trim();
if (!workspace || process.env.PA_START_MODE !== 'locked') throw Error('invalid_control_boot');
const listener = await listenCloudUnixRpc({
  socketPath: '/run/flowmate-authority/desktop.sock', allowStaleSocket: true,
  async handle(raw) {
    const request = CloudDesktopEnvelopeSchema.safeParse(raw);
    if (!request.success || request.data.workspaceId !== workspace)
      return fail(appError('workspace_mismatch', 'input', 'Check the registered workspace.'));
    return fail(appError('execution_locked', 'runtime', 'Execution is off.'));
  },
});
if (!listener.ok) throw Error(listener.error.code);
console.log('control_locked');
process.once('SIGTERM', async () => { await listener.data.close(); });
