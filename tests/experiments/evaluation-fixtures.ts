import { cpSync, realpathSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { EvaluationClient } from '../../apps/desktop/main/evaluation-client.ts';
import { fixtureRepo } from '../../agent-eval/tests/support/fixtures.ts';
import { mkdtempSync } from '../support/resources.ts';

export function trialRoot() {
  const root = realpathSync(mkdtempSync(join(tmpdir(), 'flowmate-delegation-')));
  cpSync(fixtureRepo, root, { recursive: true });
  return root;
}

function launchTrial(root: string) {
  const repository = resolve(import.meta.dir, '../..');
  return new EvaluationClient(repository, root, { executable: process.execPath,
    entry: join(import.meta.dir, 'evaluation-delegation/measured-worker.ts'),
    cwd: repository, runtime: { mode: 'development', repository } });
}

export function delegate(orgId: string, root: string) {
  const client = launchTrial(root);
  let current: string | undefined;
  function peakBytes(): number {
    return JSON.parse(readFileSync(join(root,'worker-peak.json'),'utf8')).peakBytes;
  }
  function owns(org: string, directory: string) {
    return org === orgId && directory === root && realpathSync(directory) === root;
  }
  return {
    peakBytes,
    claim(org: string, directory: string, dataset: string, requestId: string) {
      if (!owns(org, directory) || dataset !== 'facility-test' || !requestId || current) return null;
      current = requestId;
      return client;
    },
    async release(requestId: string) {
      if (current !== requestId) return false;
      const reply = await client.control({requestId});
      if (current !== requestId || !reply.ok || reply.data.requestId !== requestId || reply.data.state !== 'finished' || reply.data.stop !== 'confirmed') return false;
      current = undefined;
      return true;
    },
    async read(org: string, directory: string, executionId: string) {
      if (!owns(org, directory)) return null;
      const report = await client.result({executionId, view:'summary'});
      return report.ok ? report.data : null;
    },
    async close() {
      const receipt = await client.close();
      if (!receipt.ok || !receipt.data.closed || !receipt.data.stopped) throw Error('Worker did not stop');
      return peakBytes();
    },
  };
}
