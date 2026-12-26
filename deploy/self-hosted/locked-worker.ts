import { listenCloudUnixRpc } from '../../apps/cloud-unix-rpc.ts';
import { appError, fail } from '@flowmate/contracts';

// Starting the container alone does not grant an execution epoch.
const listener = await listenCloudUnixRpc({
  socketPath: '/run/flowmate-runtime/runtime.sock', allowStaleSocket: true,
  async handle() { return fail(appError('execution_locked', 'runtime', 'No active execution epoch.')); },
});
if (!listener.ok) throw Error(listener.error.code);
console.log('worker_locked');
process.once('SIGTERM', async () => { await listener.data.close(); });
