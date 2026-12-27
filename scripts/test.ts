import { resolve } from 'node:path';
import { ciShard } from './ci-tests.ts';
import { checkLayer, layers } from './verification/ci-checks.ts';

const selected = process.argv[2] === 'all' ? 'all' : layers.find(layer => layer === process.argv[2]);
if (!selected) {
  console.error('Usage: bun run scripts/test.ts all | (unit|integration|e2e) [--pr <shard>]');
  process.exit(2);
}

const shard = ciShard(selected, process.argv.slice(3));
const report = await checkLayer(selected, resolve(import.meta.dir, '..'), shard);
console.log('Flowmate check', JSON.stringify({ revision: process.env.GITHUB_SHA || 'local', layer: selected, shard, ...report }));
process.exitCode = report.exitCode;
