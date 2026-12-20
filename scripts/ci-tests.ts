export const desktopSmoke = [
  [
    'tests/desktop/close.e2e.test.ts › window close exits with an idle Worker',
    'tests/desktop/desktop.e2e.test.ts › desktop sends directly, keeps drafts editable and restores native history after restart',
    'tests/desktop/service-mode.e2e.test.ts › offline service selection never falls back to a local Host or database',
    'tests/packaging/desktop.e2e.test.ts › takes the desktop instance lock before starting a second product controller',
  ],
  [
    'tests/desktop/invoice-form.e2e.test.ts › real Fill and manual form public chain: accept-export',
    'tests/desktop/research.e2e.test.ts › research restores unfinished steps after relaunch and acquires them only after Continue',
    'tests/desktop/desktop.e2e.test.ts › desktop last-window aborts an in-flight Provider and releases its storage',
    'tests/desktop/desktop.e2e.test.ts › P6 Activity reads persistent processing through Electron without another model request',
  ],
];

const shardCounts = { unit: 2, integration: 7, e2e: desktopSmoke.length };

export function ciShard(layer: keyof typeof shardCounts | 'all', args: string[]): number | undefined {
  if (!args.length) return undefined;
  if (layer === 'all' || args.length !== 2 || args[0] !== '--pr' || !/^[1-9]\d*$/.test(args[1]) || Number(args[1]) > shardCounts[layer]) {
    throw new Error(`Invalid PR shard for ${layer}: ${args.join(' ')}`);
  }
  return Number(args[1]);
}

export function bunTestFiles(files: string[], layer: 'unit' | 'integration', shard?: number): string[] {
  if (shard === undefined) return files;
  const selected = files.filter((_, index) => index % shardCounts[layer] === shard - 1);
  if (!selected.length) throw new Error(`Empty ${layer} shard ${shard}`);
  return selected;
}

export function verifySmoke(expected: string[], results: { title: string; statuses: (string | undefined)[] }[]) {
  if (expected.length !== 4 || results.length !== expected.length) throw new Error('Expected four desktop smoke cases');
  for (const title of expected) {
    const result = results.find(item => item.title === title);
    if (result?.statuses.length !== 1 || result.statuses[0] !== 'passed') {
      throw new Error(`Desktop smoke did not pass on the first attempt: ${title}`);
    }
  }
}
