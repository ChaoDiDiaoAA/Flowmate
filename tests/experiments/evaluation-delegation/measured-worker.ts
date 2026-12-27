import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { startEvaluationWorker } from '../../../agent-eval/src/desktop/worker.ts';

const repo = process.argv[process.argv.indexOf('--repo') + 1]!;
if (process.env.FM_PROBE_TOKEN) throw Error('Unexpected inherited credential');
function recordPeak() {
  writeFileSync(join(repo, 'worker-peak.json'), JSON.stringify({ peakBytes: process.resourceUsage().maxRSS * 1024 }));
}
// Measure at protocol boundaries without adding messages to the Worker channel.
process.stdin.on('data', recordPeak);
try { await startEvaluationWorker(); }
finally { process.stdin.off('data', recordPeak); recordPeak(); }
