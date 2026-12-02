import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { zstdCompressSync, zstdDecompressSync } from 'node:zlib';
import { z } from 'zod';
import { PACKAGED_EVALUATION_BENCHMARKS } from '../../../packages/shared/src/runtime-layout.ts';
import { authorCaseSchema } from './authoring.ts';
import { readDeclarationDatasets } from './declarations.ts';
import { fileSchema } from './flat.ts';
import { inside, loadDataset, manifestSchema } from './local.ts';
import type { EvaluationRuntime } from '../execution/source.ts';

const benchmarksSchema = z.object({
  version: z.literal(1),
  datasets: z.array(z.object({
    manifest: manifestSchema,
    tasks: z.record(z.unknown()),
    files: z.record(fileSchema),
    inputs: z.record(z.array(fileSchema)),
    reviews: z.record(z.unknown()),
    authored: z.object({
      version: z.literal('v1'),
      cases: z.array(authorCaseSchema).min(1),
      gold: z.record(z.unknown()),
      reviews: z.record(z.unknown()),
      fixtures: z.record(z.unknown()),
    }).strict(),
  }).strict()).min(1),
}).strict().refine(bundle => new Set(bundle.datasets.map(dataset => dataset.manifest.id)).size === bundle.datasets.length,
  'Duplicate built-in evaluation dataset');

/** Publish the same checked data the source runner uses, without executing repository files in the installed app. */
export function packageEvaluationBenchmarks(repository: string): Buffer {
  const generated = readDeclarationDatasets(join(repository, 'agent-eval/src/datasets'), repository);
  const bundle = benchmarksSchema.parse({ version: 1, datasets: generated });
  return zstdCompressSync(Buffer.from(JSON.stringify(bundle), 'utf8'));
}

export function readPackagedBenchmarks(evaluationRoot: string, runtime?: EvaluationRuntime) {
  // Installations predating the bundled benchmarks can still read locally registered datasets.
  if (runtime?.mode !== 'installed' || !runtime.release.files.includes(PACKAGED_EVALUATION_BENCHMARKS)) return [];
  const { runtimeRoot } = runtime.layout;
  const file = inside(runtimeRoot, PACKAGED_EVALUATION_BENCHMARKS);
  const bundle = benchmarksSchema.parse(JSON.parse(zstdDecompressSync(readFileSync(file)).toString('utf8')));
  return bundle.datasets.map(dataset => loadDataset(dirname(file), evaluationRoot, dataset, runtimeRoot));
}
