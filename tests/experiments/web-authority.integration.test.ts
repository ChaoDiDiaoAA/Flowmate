import { test, expect } from 'bun:test';
import { Database } from 'bun:sqlite';
import { mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { chromium, type Page } from 'playwright';

const host = join(import.meta.dirname, 'web-authority/host.ts');
const save = '/api/v1/works/7/items/1/todos/71/supplements';
const lookup = (key: string) => '/api/v1/works/7/operations/' + key + '?operation=supplement';

async function launch(config: Record<string, string>) {
  const child = Bun.spawn([process.execPath, '--no-env-file', host], {
    env: { SystemRoot: process.env.SystemRoot, ...config }, stdout: 'pipe', stderr: 'inherit',
  });
  const stop = async () => {
    if (child.exitCode === null) child.kill();
    await child.exited;
  };
  try {
    const first = await child.stdout.getReader().read();
    const url = new TextDecoder().decode(first.value).trim();
    if (!/^http:\/\/127\.0\.0\.1:\d+$/.test(url)) throw Error('Ingress did not start');
    return { url, stop, exited: child.exited };
  } catch (error) { await stop(); throw error; }
}

async function request(page: Page, key: string, revision = 1, path = save, extra = {}) {
  return page.evaluate(async ({ key, revision, path, extra }) => {
    const start = performance.now();
    const response = await fetch(path, revision ? {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Idempotency-Key': key, 'If-Match': '"' + revision + '"' },
      body: JSON.stringify({ text: 'Synthetic 07', materials: [], ...extra }),
    } : {});
    const body = await response.json();
    return { status: response.status, body, ms: performance.now() - start };
  }, { key, revision, path, extra });
}

type Mode = 'embedded' | 'delegated';
type Trial = { mode: Mode; cold: number[]; hot: number[]; recovery: number[]; peakKiB: number[] };

function comparable(trials: Trial[]) {
  return trials.length === 2 && trials[0].mode !== trials[1].mode && trials.every(t =>
    t.cold.length === 3 && t.hot.length === 20 && t.recovery.length === 3 &&
    t.peakKiB.length === (t.mode === 'embedded' ? 1 : 2) && t.peakKiB.every(value => value > 0));
}

async function compareIngress(mode: Mode): Promise<Trial> {
  const root = mkdtempSync(join(tmpdir(), 'fm-ingress-'));
  const file = join(root, 'receipts.sqlite');
  const db = new Database(file);
  const sessions = { alpha: crypto.randomUUID(), beta: crypto.randomUUID(), relay: crypto.randomUUID() };
  let authority: Awaited<ReturnType<typeof launch>> | undefined;
  let ingress: Awaited<ReturnType<typeof launch>> | undefined;
  const browsers: Awaited<ReturnType<typeof chromium.launch>>[] = [];
  const cold: number[] = [], hot: number[] = [], recovery: number[] = [];
  const denied: number[] = [];
  try {
    db.run('CREATE TABLE membership (org TEXT PRIMARY KEY, active INTEGER)');
    db.run("INSERT INTO membership VALUES ('alpha',1),('beta',1)");
    db.run('CREATE TABLE receipts (id INTEGER PRIMARY KEY, org TEXT, member TEXT, request TEXT UNIQUE, note TEXT, received TEXT)');
    if (mode === 'delegated') authority = await launch({ file, relay: sessions.relay, mode: 'authority' });
    const start = (iteration = 0) => launch({ ...sessions, mode, file: authority ? '' : file,
      drop: 'disconnect-' + iteration, target: authority?.url ?? '' });
    const pages: Page[] = [];
    for (const token of [sessions.alpha, sessions.beta]) {
      const browser = await chromium.launch({ channel: 'chrome' });
      browsers.push(browser);
      const page = await browser.newPage();
      await page.context().addCookies([{ name: 'session', value: token, domain: '127.0.0.1', path: '/', httpOnly: true, sameSite: 'Strict' }]);
      pages.push(page);
    }
    const [a, b] = pages;
    const peakKiB: number[] = [];
    async function sampleMemory(url: string) {
      const response = await fetch(url + '/metrics', { headers: { authorization: sessions.relay } });
      expect(response.status).toBe(200);
      const sample = await response.json() as { rssKiB: number; downstream: { rssKiB: number } | null };
      peakKiB[0] = Math.max(peakKiB[0] ?? 0, sample.rssKiB);
      if (sample.downstream) peakKiB[1] = Math.max(peakKiB[1] ?? 0, sample.downstream.rssKiB);
    }
    for (let i = 0; i < 3; i++) {
      ingress = await start();
      for (const page of pages) await page.goto(ingress.url);
      expect(await a.locator('body').innerText()).toContain('workspace alpha');
      expect(await b.locator('body').innerText()).toContain('workspace beta');
      const result = await request(a, 'cold-' + i, i + 1);
      expect(result.status).toBe(200);
      cold.push(result.ms);
      await sampleMemory(ingress.url);
      if (i < 2) await ingress.stop();
    }
    for (let i = 0; i <= 20; i++) {
      const result = await request(a, 'hot-' + i, i + 4);
      expect(result.status).toBe(200);
      if (i) hot.push(result.ms);
    }
    denied.push((await request(b, 'foreign', 25)).status, (await request(b, '', 0, lookup('cold-0'))).status,
      (await request(b, 'forged', 25, save, { orgId: 'alpha' })).status, (await request(a, 'revoked', 25)).status);
    expect(denied).toEqual([404, 404, 422, 403]);
    expect((await request(a, '', 0, lookup('hot-20'))).status).toBe(403);
    db.run("UPDATE membership SET active=1 WHERE org='alpha'");
    expect((await request(a, 'stale', 1)).status).toBe(412);
    for (let i = 0; i < 3; i++) {
      const key = 'disconnect-' + i;
      await sampleMemory(ingress!.url);
      await expect(request(a, key, 25 + i)).rejects.toThrow();
      expect(await ingress!.exited).toBe(0);
      const began = performance.now();
      ingress = await start(i + 1);
      for (const page of pages) await page.goto(ingress.url);
      const result = await request(a, '', 0, lookup(key));
      recovery.push(Math.round(performance.now() - began));
      expect(result.body.receipt).toMatchObject({ requestId: key, todoId: 71, saved: true, revision: 26 + i });
      expect((await request(a, key, 25 + i)).body).toEqual(result.body.receipt);
      expect((await request(a, key, 25 + i, save, { text: 'changed' })).status).toBe(409);
      expect((await request(b, '', 0, lookup(key))).status).toBe(404);
    }
    const [first, repeated] = await Promise.all([request(a, 'race', 28), request(a, 'race', 28)]);
    expect(first.status).toBe(200);
    expect(repeated.body).toEqual(first.body);
    expect(first.body).toMatchObject({ requestId: 'race', revision: 29 });
    await sampleMemory(ingress!.url);
    if (authority) {
      await authority.stop();
      expect((await request(a, 'down', 29)).status).toBe(503);
      authority = await launch({ file, relay: sessions.relay, mode: 'authority' });
      await ingress!.stop();
      ingress = await start();
      await a.goto(ingress.url);
      expect((await request(a, '', 0, lookup('down'))).body).toEqual({ receipt: null });
    }
    expect(db.query('SELECT org, member, count(*) AS total FROM receipts GROUP BY org, member').all())
      .toEqual([{ org: 'alpha', member: 'finance', total: 28 }]);
    const trial = { mode, cold, hot, recovery, peakKiB };
    console.log(JSON.stringify({ ...trial, denied, writes: 28 }));
    return trial;
  } finally {
    const cleanup = await Promise.allSettled([
      ...browsers.map(browser => browser.close()), ingress?.stop(), authority?.stop(),
    ]);
    try { db.close(); }
    finally { rmSync(root, { recursive: true, maxRetries: 3 }); }
    for (const result of cleanup) if (result.status === 'rejected') throw result.reason;
  }
}

const trials: Trial[] = [];
for (const mode of ['embedded', 'delegated'] as const) {
  test(mode + ' rechecks authority and recovers the original receipt', async () => {
    trials.push(await compareIngress(mode));
    if (trials.length === 2) {
      expect(comparable(trials)).toBe(true);
      expect(comparable(trials.slice(0, 1))).toBe(false);
      expect(comparable([trials[0], { ...trials[1], recovery: [] }])).toBe(false);
    }
  }, 30000);
}
