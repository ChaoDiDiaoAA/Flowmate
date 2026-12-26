import type { EventEmitter } from 'node:events';
import { controlCommand, type ControlCommand, type ControlReceipt, type LocalController } from '../../../packages/contracts/src/pa-control.ts';
import { inspectEnvironment, readRegistration } from '../../../deploy/self-hosted/environment.ts';

type PrivateChannel = {
  control(command: ControlCommand, caller: LocalController): Promise<ControlReceipt>;
  revoke(): void;
};

/** Only the authenticated main process owns the channel and its caller. Neither is sent to the renderer. */
export function createWindowsController(owner: LocalController, channel: PrivateChannel, power: EventEmitter) {
  let connected = false, closed = false, generation = 0;
  const disconnect = () => {
    generation++;
    connected = false;
    channel.revoke();
  };
  for (const name of ['suspend', 'resume', 'shutdown']) power.on(name, disconnect);
  return {
    async control(raw: unknown): Promise<ControlReceipt> {
      const invalid = { code: 'owner_mismatch', message: 'Check the original installation.', retryable: false };
      const unknown = { code: 'effect_unknown', message: 'Check the original receipt.', retryable: true };
      const parsed = controlCommand.safeParse(raw);
      if (!parsed.success || closed || process.platform !== 'win32') return invalid;
      const cmd = parsed.data, start = generation;
      if (cmd.instanceId !== owner.instanceId || cmd.workspaceId !== owner.workspaceId) return invalid;
      if (!connected && cmd.type !== 'pa.describe') return unknown;
      try {
        const registration = readRegistration();
        if (registration.instanceId !== owner.instanceId || registration.workspaceId !== owner.workspaceId) {
          disconnect();
          return invalid;
        }
        const report = await inspectEnvironment('desktop-linux', 'execution');
        if (report.blockers.length || generation !== start) {
          disconnect();
          return { code: 'profile_disabled', message: 'Check the local services.', retryable: true };
        }
        const reply = await channel.control(cmd, owner);
        if (start !== generation) { disconnect(); return unknown; }
        if (cmd.type === 'pa.describe') {
          connected = 'protocol' in reply && reply.protocol === 'pa/1' && reply.storageFormat === 2
            && reply.instanceId === owner.instanceId && reply.workspaceId === owner.workspaceId;
          if (!connected) disconnect();
        }
        return reply;
      } catch { disconnect(); return unknown; }
    },
    close() {
      if (closed) return;
      closed = true;
      disconnect();
      for (const name of ['suspend', 'resume', 'shutdown']) power.off(name, disconnect);
    },
  };
}
