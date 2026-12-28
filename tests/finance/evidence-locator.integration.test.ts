import { test, expect } from 'bun:test';
import { createEvidenceRoute, type EvidenceSource } from '../../apps/web-api/src/evidence/handler.ts';
import { readInvoiceEvidence } from '../../apps/desktop/renderer/src/invoice-evidence.ts';

test('an old source keeps its page and document even while the UI selects another invoice', async () => {
  const initial = { documentId: 101, version: 'v1', page: 1, artifactId: 2, blockId: 'b1', quote: 'seller A' };
  const page = { documentRef: { id: 101, version: 'v1' }, parsedArtifactId: 2, page: 1, blocks: [{ id: 'b1', text: 'seller A' }], nextAfterBlockId: null };
  const api = {
    async listDocumentPages() { initial.documentId = 102; return { ok: true, data: { ...page, pages: [{ page: 1 }] } } },
    async readDocumentPage(input: { documentId: number }) { expect(input.documentId).toBe(101); return { ok: true, data: page } },
  };
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'window');
  Object.defineProperty(globalThis, 'window', { configurable: true, value: { flowmate: api } });
  try {
    expect(await readInvoiceEvidence(initial, () => true)).toEqual({ text: 'seller A', error: null });
    expect(await readInvoiceEvidence({ ...initial, documentId: 101 }, () => false)).toBeNull();
  } finally { if (previous) Object.defineProperty(globalThis, 'window', previous); else Reflect.deleteProperty(globalThis, 'window') }
});

test('history and original reads never use the active invoice or model permission', async () => {
  let visible = true, revoking = false, reads = 0;
  const actor = { userId: 'reviewer', orgId: 'finance', roles: ['finance'] };
  const source: EvidenceSource = {
    async allowed(user, kind, id, version) {
      return visible && user.userId === actor.userId && user.orgId === actor.orgId &&
        (kind === 'job' ? id === 9 : id === 101 && version === 'v1')
    },
    async readEvidence(_, doc, page) {
      reads++; if (revoking) visible = false;
      return { document: doc, page, pageCount:2, text: 'seller A', boxes: [{ x: 0.2, y: 0.4, width: 0.2, height: 0.1 }] }
    },
    async original(_, doc) { return { document: doc, bytes: new Uint8Array([1, 2, 3]), mime: 'image/png' } },
    async history() { return { items: [{ candidateId: 11, jobId: 9, sequence: 1, total: '113.00', currency: 'CNY', state: 'pending' }], next: null } },
  };
  const route = createEvidenceRoute(source);
  const get = (path: string, user = actor) => route(new Request('https://test.invalid/api/v1/' + path), user);
  const path = 'documents/101/pages/1?version=v1&field=seller';
  expect(await (await get(path)).json()).toMatchObject({ page: 1, pageCount:2, version: 'v1', text: 'seller A' });
  expect((await get(path.replace('v1', 'v2'))).status).toBe(404);
  expect((await get(path, { ...actor, userId: 'other' })).status).toBe(404);
  expect(reads).toBe(1);
  const raw = await get('documents/101/original?version=v1');
  expect(raw.headers.get('cache-control')).toBe('no-store');
  expect([...new Uint8Array(await raw.arrayBuffer())]).toEqual([1, 2, 3]);
  expect((await (await get('jobs/9/history?limit=20')).json()).items).toHaveLength(1);
  revoking = true;
  const denied = await get(path);
  expect(denied.status).toBe(404);
  expect(await denied.text()).not.toContain('seller A');
  expect((await get('documents/101/original?version=v1')).status).toBe(404);
  expect((await get('jobs/9/history')).status).toBe(404);
});
