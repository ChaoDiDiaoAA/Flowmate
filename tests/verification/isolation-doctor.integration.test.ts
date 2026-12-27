import { expect, test } from 'bun:test';
import { existsSync, mkdtempSync, readFileSync, writeFileSync, rmdirSync, unlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { verificationEnvironment } from '../support/verification-environment.ts';
import { startStaticSite } from '../support/isolated-service.ts';

test('a static page, foreign member and stopped listener cannot pass as the product API', async () => {
  const run = verificationEnvironment();
  let html = true;
  const other = Bun.serve({ hostname: '127.0.0.1', port: 0, fetch() {
    return html ? new Response('<html>Demo</html>', { headers: { 'Content-Type': 'text/html' } }) :
      Response.json({ userId: 'other', orgId: run.run, roles: ['finance'], expiresAt: new Date(Date.now()+60000) },
        { headers: { 'X-Flowmate-Workspace': run.actors.finance.workspace } });
  } });
  try {
    const port = other.port;
    if (!port) throw Error('Expected a loopback listener');
    const demo = await run.verifyEnvironment('launch');
    expect(demo.formalService).toBeFalse();
    expect(await run.checkWebService(demo.port!, 'b')).toMatchObject({ formalService: false, reason: 'invalid-port' });
    expect(await run.checkWebService(port, 'b')).toMatchObject({ formalService: false, reason: 'content-type' });
    html = false;
    expect(await run.checkWebService(port, 'b')).toMatchObject({ formalService: false, reason: 'identity' });
    await other.stop(true);
    expect(await run.checkWebService(port, 'b')).toMatchObject({ formalService: false, reason: 'unreachable' });
    expect(await run.verifyEnvironment('doctor')).toMatchObject({ state: 'ready', formalService: false });
  } finally { await other.stop(true); await run.verifyEnvironment('cleanup'); }
});

test('two runs own different data roots and cannot start or release each other', async () => {
  const left = verificationEnvironment();
  const right = verificationEnvironment();
  try {
    expect((await left.verifyEnvironment('launch')).state).toBe('ready');
    expect((await right.verifyEnvironment('launch')).state).toBe('ready');
    expect(left.actors.finance.workspace).not.toBe(right.actors.finance.workspace);
    expect(new Set([left.product, left.evaluation, left.materials, right.product, right.evaluation, right.materials]).size).toBe(6);
    writeFileSync(join(left.materials, 'invoice.txt'), 'left');
    expect(existsSync(join(right.materials, 'invoice.txt'))).toBeFalse();
    const duplicate = verificationEnvironment(left.root);
    expect((await duplicate.verifyEnvironment('launch')).code).toBe(2);
    await duplicate.verifyEnvironment('cleanup');
    await right.verifyEnvironment('cleanup');
    expect(readFileSync(join(left.materials, 'invoice.txt'), 'utf8')).toBe('left');
    const report = await left.verifyEnvironment('doctor');
    expect(report.code).toBe(0);
    expect(report.mode).toBe('static');
    expect((await fetch('http://127.0.0.1:' + report.port + '/_headers')).status).toBe(404);
  } finally {
    await left.verifyEnvironment('cleanup');
    await right.verifyEnvironment('cleanup');
  }
  expect(existsSync(left.root)).toBeFalse();
  expect(existsSync(right.root)).toBeFalse();
});

test('occupied port blocks launch without taking over the listener or deleting evidence', async () => {
  const external = await startStaticSite(0);
  const run = verificationEnvironment();
  const evidence = mkdtempSync(join(tmpdir(), 'flowmate-proof-'));
  const proof = join(evidence, 'retained.txt');
  try {
    writeFileSync(proof, 'retain');
    expect((await run.verifyEnvironment('launch', external.port)).code).toBe(2);
    for (let i = 0; i < 2; i++) expect((await run.verifyEnvironment('cleanup')).state).toBe('clean');
    expect(readFileSync(proof, 'utf8')).toBe('retain');
    expect((await fetch('http://127.0.0.1:' + external.port + '/')).ok).toBeTrue();
    expect(existsSync(run.root)).toBeFalse();
  } finally {
    await external.stop();
    if (existsSync(proof)) unlinkSync(proof);
    rmdirSync(evidence);
  }
});

test('a competing launch cannot tear down the first launch', async () => {
  const run = verificationEnvironment();
  try {
    const first = run.verifyEnvironment('launch');
    expect((await run.verifyEnvironment('launch')).code).toBe(2);
    expect((await first).code).toBe(0);
    expect(existsSync(run.product)).toBeTrue();
    expect((await run.verifyEnvironment('doctor')).state).toBe('ready');
  } finally { await run.verifyEnvironment('cleanup'); }
});

test('missing launch is blocked and a failed assertion does not report a pass', async () => {
  const run = verificationEnvironment();
  try {
    expect((await run.verifyEnvironment('doctor')).code).toBe(2);
    const launched = await run.verifyEnvironment('launch');
    expect(launched.code).toBe(0);
    expect((await run.verifyEnvironment('doctor', 0, () => { throw Error('controlled failure'); })).code).toBe(1);
    await run.verifyEnvironment('cleanup');
    await run.verifyEnvironment('cleanup');
    const probe = await startStaticSite(launched.port!);
    await probe.stop();
  } finally { await run.verifyEnvironment('cleanup'); }
});

test('doctor blocks the drive step if the product data root is lost', async () => {
  const run = verificationEnvironment();
  try {
    expect((await run.verifyEnvironment('launch')).code).toBe(0);
    rmdirSync(run.product);
    let called = false;
    const report = await run.verifyEnvironment('doctor', 0, async () => { called = true; });
    expect(report.code).toBe(2);
    expect(called).toBeFalse();
  } finally { await run.verifyEnvironment('cleanup'); }
});
