import { afterAll } from 'bun:test';
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { isAbsolute, join, relative, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { PhotonImage } from '@silvia-odwyer/photon-node';
import { REPO_ROOT } from '../../src/dataset-loader/local.ts';

/** Check declaration and material protocols, not the accuracy of the original invoice Gold. */
export function createAuthoredDatasetFixture() {
    const repo = mkdtempSync(join(tmpdir(), 'flowmate-authored-protocol-'));
    afterAll(() => {
        const path = relative(resolve(tmpdir()), resolve(repo));
        if (!path || path.startsWith('..') || isAbsolute(path)) throw Error('fixture_root_invalid');
        rmSync(repo, { recursive: true, force: true });
    });
    writeAuthoredDatasetFixture(repo);
    return repo;
}

/** Populate a caller-owned directory without registering a test-runner cleanup hook. */
export function writeAuthoredDatasetFixture(repo: string): void {
    mkdirSync(repo, { recursive: true });
    for (const path of ['agent-eval/src/datasets', 'agent-eval/src/testing', 'resources/extensions'])
        cpSync(join(REPO_ROOT, path), join(repo, path), { recursive: true });
    for (const [index, sample] of ['000001', '000002', '000003', '000005', '001205'].entries()) {
        const image = new PhotonImage(new Uint8Array([index * 50, 128, 255, 255]), 1, 1);
        const original = Buffer.from(image.get_bytes_jpeg(90));
        image.free();
        const directory = join(repo, 'data/invoices/voxel51', sample);
        mkdirSync(directory, { recursive: true });
        const text = `Synthetic protocol invoice ${sample}. Not an original benchmark invoice.`;
        const files: Record<string, Buffer> = {
            'original.jpg': original,
            'content.json': Buffer.from(JSON.stringify([{ type: 'text', text, bbox: [0, 0, 1, 1], page_idx: 0 }])),
            'pages.json': Buffer.from(JSON.stringify([{ pageNumber: 1, text, blockCount: 1 }])),
            'content.md': Buffer.from(text),
        };
        for (const [name, bytes] of Object.entries(files)) writeFileSync(join(directory, name), bytes);
        writeFileSync(join(directory, 'metadata.json'), JSON.stringify({
            schemaVersion: 1, sampleId: sample, datasetId: 'voxel51-hq-invoice-ocr',
            sourceRecordId: 'synthetic-protocol-' + sample, datasetRevision: 'engineering-fixture-v1',
            qualityStatus: 'not_checked', allowedUsesClaim: ['development'], licenseVerification: 'not_verified',
            files: Object.entries(files).map(([path, bytes]) => ({ path, bytes: bytes.length })),
        }));
    }
}
