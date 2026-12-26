import { test, expect } from 'bun:test';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { createFileStore } from '@flowmate/core';
import { openTestDatabase } from '../support/database.ts';
import { createTestDocumentService } from '../support/documents.ts';
import { mkdtempSync } from '../support/resources.ts';
import { preparePhoto, readSyntheticPhoto } from './material-intake/synthetic-photo.ts';

function storage() {
  const root = mkdtempSync(join(tmpdir(), 'fm-material-'));
  const paths = { root, databaseFile: join(root, 'data', 'app.sqlite'), logsDir: join(root, 'logs'),
    artifactsDir: join(root, 'artifacts'), outputsDir: join(root, 'outputs'), runtimeDir: join(root, 'runtime') };
  const opened = openTestDatabase(paths);
  if (!opened.ok) throw Error(opened.error.code);
  const files = createFileStore(paths, opened.data);
  const source = join(root, 'imports/invoices');
  const service = createTestDocumentService({ paths, files, allowedSourceRoot: source, now: () => new Date().toISOString() }, opened.data);
  return { service, source, count: () => opened.data.db.query('SELECT count(*) AS n FROM documents').get() };
}

const fixture = readFileSync(new URL('../fixtures/eval-prepared-invoice/three-pages.pdf', import.meta.url));
const texts = ['Page one synthetic item A', 'Page two synthetic item B', 'Page three synthetic total 3.00'];
type Original = { source: string; version: string; bytes: Buffer };
type Parsed = { source: string; version: string; original: Buffer; pages: { page: number; text: string }[] };
type Store = ReturnType<typeof storage>;
const parser = join(import.meta.dirname, 'material-intake/pdf-pages.py');

function parse(original: Original, endpoint = parser, timeout = 5000): Parsed | null {
  const input = Buffer.from(original.bytes);
  const run = spawnSync('python', ['-I', endpoint, original.source, original.version], {
    input, windowsHide: true, encoding: 'utf8', timeout,
    env: { SystemRoot: process.env.SystemRoot, PATH: process.env.PATH, TEMP: process.env.TEMP },
  });
  return run.status === 0 ? { ...JSON.parse(run.stdout), original: input } : null;
}

async function register(store: Store, original: Original, parsed: Parsed) {
  return store.service.importPrepared({
    contract: 'flowmate-prepared-invoice/v1', sample: original.source,
    original: { name: 'original.pdf', base64: original.bytes.toString('base64') },
    sourceText: parsed.pages.map(p => p.text).join('\n'),
    pages: parsed.pages.map(({ page, text }) => ({ page, blocks: [
      { id: 'b1', kind: 'text', text, sourceIndex: 0, sourceType: 'prepared-text', bbox: null },
    ] })),
  });
}

async function probeMaterial(store: Store, original: Original, parsed: Parsed | null) {
  if (original.bytes.subarray(0, 5).toString() !== '%PDF-')
    return { state: 'failed', reason: 'unreadable-original', pages: 0 };
  if (!parsed) return { state: 'pending', pages: 0 };
  if (original.source !== parsed.source || original.version !== parsed.version)
    return { state: 'failed', reason: 'wrong-version', pages: 0 };
  if (!original.bytes.equals(parsed.original)) return { state: 'failed', reason: 'wrong-original', pages: 0 };
  // Only the three-page synthetic fixture has this known page count and total field.
  if (parsed.pages.length !== 3 || parsed.pages.some((p, i) => p.page !== i + 1 || !p.text.trim()) ||
    !/total \d+\.\d{2}$/.test(parsed.pages[2].text)) return { state: 'failed', reason: 'invalid-pages', pages: 0 };
  const result = await register(store, original, parsed);
  if (!result.ok) return { state: 'failed', reason: result.error.code, pages: 0 };
  const document = result.data.documentRef;
  const saved = store.service.readParsedForWorkspace(document.id);
  if (!saved.ok) throw Error(saved.error.code);
  expect(saved.data.parsed.pages.map(p => ({ page: p.page, text: p.blocks[0].text }))).toEqual(parsed.pages);
  expect(store.service.inspectForWorkspace(document)).toMatchObject({ ok: true, data: { kind: 'valid' } });
  return { state: 'ready', pages: parsed.pages.length, document };
}

function inputs(root: string) {
  return ['a', 'b'].map((source, i) => {
    const directory = join(root, source);
    mkdirSync(directory, { recursive: true });
    const path = join(directory, 'original.pdf');
    const copy = Buffer.from(fixture);
    if (i) copy.write('4.00', copy.indexOf('3.00'));
    writeFileSync(path, copy);
    return { source, version: 'v1', bytes: readFileSync(path) };
  });
}

test('the prepared importer trusts paired text, while the adapter rejects a swapped or missing page', async () => {
  const legacy = storage(), candidate = storage();
  const [a, b] = inputs(candidate.source);
  const wrong = { source: b.source, version: b.version, original: b.bytes,
    pages: texts.map((text, i) => ({ page: i + 1, text: text.replace('3.00', '4.00') })) };
  expect((await register(legacy, a, wrong)).ok).toBe(true);
  expect(await probeMaterial(candidate, a, wrong)).toMatchObject({ reason: 'wrong-version' });
  expect(await probeMaterial(candidate, a, { ...wrong, source: a.source })).toMatchObject({ reason: 'wrong-original' });
  expect(await probeMaterial(candidate, b, { ...wrong, version: 'v2' })).toMatchObject({ reason: 'wrong-version' });
  for (const pages of [wrong.pages.slice(1), wrong.pages.slice().reverse(), wrong.pages.map(p => ({ ...p, text: '' }))]) {
    expect(await probeMaterial(candidate, b, { ...wrong, pages })).toMatchObject({ reason: 'invalid-pages' });
  }
  expect(candidate.count()).toEqual({ n: 0 });
});

test.skipIf(process.platform !== 'win32')('local PDF parser reconnects without changing another version', async () => {
  const store = storage();
  const [a, b] = inputs(store.source);
  const pa = parse(a), pb = parse(b);
  if (!pa || !pb) throw Error('The live PDF experiment requires local Python with PyMuPDF');
  expect(pa.pages.map(p => p.text)).toEqual(texts);
  expect(pb.pages[2].text).toContain('4.00');
  expect(await probeMaterial(store, a, pb)).toMatchObject({ reason: 'wrong-version' });
  const first = await probeMaterial(store, a, pa);
  expect(first.state).toBe('ready');
  const damaged = { ...b, bytes: Buffer.from('damaged') };
  expect(await probeMaterial(store, damaged, parse(damaged))).toMatchObject({ reason: 'unreadable-original' });
  expect(await probeMaterial(store, b, parse(b, parser, 1))).toMatchObject({ state: 'pending' });
  expect(await probeMaterial(store, b, parse(b, parser + '.offline'))).toMatchObject({ state: 'pending' });
  expect(store.count()).toEqual({ n: 1 });
  const second = await probeMaterial(store, b, parse(b));
  expect(second.state).toBe('ready');
  expect(first.document?.id).not.toBe(second.document?.id);
  expect(await probeMaterial(store, a, pa)).toEqual(first);
  expect(store.count()).toEqual({ n: 2 });
  for (const mode of ['paired', 'local']) {
    const times: number[] = [];
    for (let i = 0; i < 24; i++) {
      const target = storage();
      const start = performance.now();
      const result = await probeMaterial(target, a, mode === 'paired' ? pa : parse(a));
      times.push(Math.round((performance.now() - start) * 10) / 10);
      expect(result.pages).toBe(3);
    }
    console.log(JSON.stringify({ mode, times }));
  }
}, 30000);

test.skipIf(process.platform !== 'win32')('Windows OCR imports a synthetic portrait JPEG only with a readable amount', async () => {
  const store = storage(), directory = join(store.source, '000001');
  mkdirSync(directory, { recursive: true });
  const decimal = readSyntheticPhoto(directory, '113.00');
  console.log({ decimalRecognized: decimal === 'TOTAL 113.00' });
  if (decimal !== 'TOTAL 113.00') expect(preparePhoto(directory, decimal, '113.00')).toBe(false);
  expect(preparePhoto(directory, 'TOTAL 113 · 00', '113.00')).toBe(false);
  expect(preparePhoto(directory, 'TOTAL 11300', '113.00')).toBe(false);
  expect(store.count()).toEqual({ n: 0 });
  const text = readSyntheticPhoto(directory, '113');
  expect(text).toBe('TOTAL 113');
  expect(preparePhoto(directory, text, '113')).toBe(true);
  const imported = await store.service.importVoxel51({ sourceDirectory: directory });
  if (!imported.ok) throw Error(imported.error.code);
  const ref = imported.data.documentRef;
  expect(store.service.inspectForWorkspace(ref)).toMatchObject({ ok: true, data: { kind: 'valid' } });
  expect(store.service.readParsedForWorkspace(ref.id)).toMatchObject({ ok: true,
    data: { parsed: { pages: [{ page: 1, blocks: [{ text }] }] } } });
  expect(store.count()).toEqual({ n: 1 });
}, 30000);
