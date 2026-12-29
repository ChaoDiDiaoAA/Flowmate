import {mkdirSync,writeFileSync,readdirSync,realpathSync} from 'node:fs';
import {basename,dirname,join} from 'node:path';
import {tmpdir} from 'node:os';
import type {Result} from '@flowmate/contracts';
import {bootstrapDatabase} from '../../../packages/core/src/storage/bootstrap.ts';

const root=realpathSync(process.argv[2]!);
const count=Number(process.argv[3]);
if(dirname(root)!==realpathSync(tmpdir()) || !/^flowmate-perf-[\w-]+$/.test(basename(root)) ||
  readdirSync(root).length || ![100,1000].includes(count))throw Error('An empty performance trial directory is required');
function need<T>(result:Result<T>):T {
  if(!result.ok)throw Error(result.error.code);
  return result.data;
}
const paths={root,databaseFile:join(root,'data/app.sqlite'),artifactsDir:join(root,'artifacts'),
  runtimeDir:join(root,'runtime'),logsDir:join(root,'logs'),outputsDir:join(root,'outputs')};
const database=need(bootstrapDatabase(paths)).owner;
const at='2026-12-03T08:00:00.000Z';
try{
  await database.transaction(scope=>{
    for(let documentId=1;documentId<=count;documentId++){
      const originalId = documentId * 2 - 1, parsedId = documentId * 2;
      const original = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/a54AAAAASUVORK5CYII=', 'base64');
      const parsed = Buffer.from(JSON.stringify({ formatVersion: 2, pages: [{ page: 1,
        blocks: [{ id: 'b1', kind: 'text', text: 'Total 113.00', sourceIndex: 0, sourceType: 'synthetic', bbox: null }] }],
        completeness: { status: 'complete', checks: [], warnings: [] } }));
      for (const [id, name, content] of [[originalId, 'original.png', original], [parsedId, 'parsed.json', parsed]] as const) {
        mkdirSync(join(paths.artifactsDir, String(id)), { recursive: true });
        writeFileSync(join(paths.artifactsDir, String(id), name), content);
        scope.contents.remember({ ownerKind: 'artifact', ownerId: String(id), relativePath: name }, content);
      }
      const metadata = { version: 1 as const, sourceKey: 'work-tools', sourceRecordId: String(documentId), sourceVersion: 'v1' };
      need(scope.documents.register({ documentId, sourceKey: metadata.sourceKey, sourceRecordId: metadata.sourceRecordId, version: 'v1',
        originalArtifact: { artifactId: originalId, kind: 'original', relativePath: `artifacts/${originalId}/original.png`, bytes: original.length,
          mimeType: 'image/png', metadata: { ...metadata, files: [{ relativePath: 'original.png', bytes: original.length, mimeType: 'image/png' }] }, createdAt: at },
        parsedArtifact: { artifactId: parsedId, kind: 'parsed', relativePath: `artifacts/${parsedId}/parsed.json`, bytes: parsed.length,
          mimeType: 'application/json', metadata: { ...metadata, files: [{ relativePath: 'parsed.json', bytes: parsed.length, mimeType: 'application/json' }] }, createdAt: at },
        status: 'available', metadata: { version: 2, sampleId:String(documentId).padStart(6,'0'), pageCount: 1, warnings: [], allowedUsesClaim: ['Local list performance test'],
          licenseVerification: 'not_verified', unavailableReason: null }, createdAt: at, updatedAt: at }));
    }
  });
}finally{await database.close()}
