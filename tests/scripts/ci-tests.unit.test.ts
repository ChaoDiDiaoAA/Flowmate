import { expect, test } from 'bun:test';
import { existsSync } from 'node:fs';
import { bunTestFiles, ciShard, desktopSmoke, verifySmoke } from '../../scripts/ci-tests.ts';

test('PR shards partition every discovered test file without a separate regression suite', () => {
  const input = Array.from({ length: 18 }, (_, i) => `tests/core/test-${i}.integration.test.ts`);
  expect(bunTestFiles(input, 'integration')).toEqual(input);
  const parts = Array.from({ length: 7 }, (_, i) => bunTestFiles(input, 'integration', i + 1));
  expect(parts.flat().sort()).toEqual(input.sort());
  expect(bunTestFiles(input, 'unit', 1).concat(bunTestFiles(input, 'unit', 2)).sort()).toEqual(input.sort());
});

test('bad CI arguments cannot silently run the full suite or an empty shard', () => {
  expect(ciShard('integration', [])).toBeUndefined();
  expect(ciShard('integration', ['--pr', '7'])).toBe(7);
  for (const args of [['--pr'], ['--pr', '0'], ['--pr', '3'], ['--pr', '1x'], ['--pr', '1', '2'], ['--prr', '1']]) {
    expect(() => ciShard('unit', args)).toThrow();
  }
  expect(() => ciShard('all', ['--pr', '1'])).toThrow();
});

test('desktop smoke requires four distinct passing cases per shard, without skips or retries', () => {
  const all = desktopSmoke.flat();
  expect(all).toHaveLength(8);
  for (const title of all) {
    expect(all.filter(item => item === title)).toHaveLength(1);
    expect(existsSync(title.split(' › ')[0])).toBe(true);
  }
  const expected = desktopSmoke[0];
  const results = expected.map(title => ({ title, statuses: ['passed'] }));
  expect(() => verifySmoke(expected, [...results].reverse())).not.toThrow();
  expect(() => verifySmoke(expected, results.slice(1))).toThrow();
  expect(() => verifySmoke(expected, [...results, results[0]])).toThrow();
  expect(() => verifySmoke(expected, [results[1], ...results.slice(1)])).toThrow();
  for (const statuses of [['skipped'], ['failed'], ['failed', 'passed'], []]) {
    expect(() => verifySmoke(expected, [{ title: expected[0], statuses }, ...results.slice(1)])).toThrow();
  }
});
