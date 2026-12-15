import { cpSync, symlinkSync } from 'node:fs';
import { join } from 'node:path';
import { REPO_ROOT } from '../../agent-eval/src/dataset-loader/local.ts';
import { writeAuthoredDatasetFixture } from '../../agent-eval/tests/support/authored-dataset.ts';

/** Package current source with synthetic materials. Never copy local data or credentials. */
export function createPackagingSourceFixture(repo: string): void {
    writeAuthoredDatasetFixture(repo);
    for (const path of ['apps', 'packages', 'scripts', 'resources', 'licenses', 'agent-eval/src',
        'package.json', 'bun.lock', 'tsconfig.json'])
        cpSync(join(REPO_ROOT, path), join(repo, path), { recursive: true, filter: source => !source.split(/[\\/]/).includes('node_modules') });
    symlinkSync(join(REPO_ROOT, 'node_modules'), join(repo, 'node_modules'), 'junction');
}
