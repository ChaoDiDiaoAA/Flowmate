// Run with Bun from the Flowmate checkout. Only a new temporary database is written.
import {mkdtempSync,readFileSync,readdirSync,rmSync,cpSync,writeFileSync,realpathSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
const src=(rel:string)=>import(pathToFileURL(resolve('packages',rel)).href);
const {resolveProductPaths}=await src('shared/src/paths.ts');
const {bootstrapDatabase}=await src('core/src/storage/bootstrap.ts');
const {createFileStore}=await src('core/src/storage/file-store.ts');
const {createDocumentService}=await src('data/src/documents.ts');
const {CandidateDraftSchema}=await src('contracts/src/invoice.ts');
const {checkSource}=await src('employee-invoice/src/tools/check_invoice_sources.ts');
const {evaluateCandidate}=await src('employee-invoice/src/validation.ts');
const {checkReview,SourceError}=await src('core/src/oa/source.ts');
const need=(x:any)=>{if(!x.ok)throw new Error(JSON.stringify(x.error));return x.data};
const pack=realpathSync(resolve(import.meta.dir,'..')), inputs=realpathSync(join(pack,'agent-input'));
const load=(name:string)=>JSON.parse(readFileSync(name,'utf8'));
const ids=readdirSync(inputs).sort();
assert.deepEqual(ids,Array.from({length:150},(_,i)=>String(920001+i)));
const temp=realpathSync(mkdtempSync(join(tmpdir(),'flowmate-cn150-check-')));
const results:any[]=[];
const paths=need(resolveProductPaths(join(temp,'test-product')));
const versions=new Map();
let store;
function open(){
  const db=need(bootstrapDatabase(paths)).owner;
  store=db;
  const files=createFileStore(paths,db);
  const scopeOptions=(scope:any)=>({repository:scope.documents,files:{read:(artifact:any,name:string)=>files.read(artifact,name,scope.contents)}});
  const serviceFor=(root:string)=>createDocumentService({paths,files,allowedSourceRoot:root,now:()=>new Date().toISOString(),
    transaction:(op:any)=>db.transaction((scope:any)=>op(scopeOptions(scope)))});
  return {service:serviceFor(inputs),serviceFor,scopeOptions,db};
}
try{
  let f=open();
  // Reproduce an upgrade from the 20-sample pack before registering the rest.
  for(const sample of ids.slice(0,20)){
    const doc=need(await f.service.importVoxel51({sourceDirectory:join(inputs,sample)}));
    versions.set(sample,doc.documentRef);
  }
  await f.db.close();store=null;
  f=open();
  let preservedFrom20=0;
  for(const sample of ids){
    const sourceDirectory=join(inputs,sample);
    const doc=need(await f.service.importVoxel51({sourceDirectory}));
    assert.equal(doc.displayName,'Invoice '+sample);assert.equal(doc.status,'available');assert.equal(doc.pageCount,1);assert.ok(!doc.isHidden);
    if(versions.has(sample)){assert.deepEqual(doc.documentRef,versions.get(sample));preservedFrom20++;}
    versions.set(sample,doc.documentRef);
  }
  assert.equal(preservedFrom20,20);
  assert.equal(new Set([...versions.values()].map(d=>d.id)).size,150);
  await f.db.close();store=null;
  f=open();
  for(const sample of ids){
    const sourceDirectory=join(inputs,sample);
    const ref=versions.get(sample);
    const get=()=>f.db.read((scope:any)=>f.service.readParsedForWorkspace(ref.id,f.scopeOptions(scope)));
    const {document,parsed}=need(await get());
    assert.deepEqual(document.documentRef,ref);
    const orig=need(await f.service.readOriginalForWorkspace(ref.id,1));
    assert.equal(orig.mimeType,'image/png');assert.ok(Buffer.from(orig.bytes).equals(readFileSync(join(sourceDirectory,'original.png'))));
    const {blocks}=parsed.pages[0];const raw=load(join(sourceDirectory,'content.json'));
    assert.equal(blocks.length,13);assert.equal(blocks.filter((b:any)=>b.kind==='table').length,1);
    assert.deepEqual(blocks.map((b:any)=>b.text),raw.map((b:any)=>b.text??b.table_body));
    assert.equal(blocks.map((b:any)=>b.text).join('\n\n'),load(join(sourceDirectory,'pages.json'))[0].text);
    const again=need(await f.service.importVoxel51({sourceDirectory}));
    assert.deepEqual(again.documentRef,ref);
    const g=load(join(pack,'gold',sample+'.json'));assert.equal(g.sampleId,sample);
    const fields=(c:any):any[]=>[...Object.values(c.fields),...c.lines.flatMap((line:any)=>Object.values(line))];
    for(const field of fields(g)){
      for(const source of field.sources){
        if(field.raw!==null)assert.ok(source.quote.includes(field.raw),sample+' '+field.raw);
        for(const val of field.alternatives)assert.ok(source.quote.includes(val));
        Object.assign(source,{documentId:ref.id,version:ref.version,artifactId:document.parsedArtifactId});
      }
    }
    const candidate=CandidateDraftSchema.parse({fields:g.fields,lines:g.lines,notes:g.notes});
    const sources=fields(candidate).flatMap(v=>v.sources);
    const checked=sources.map((s:any,index:number)=>({index,...checkSource(s,document,parsed)}));
    assert.ok(checked.every(x=>x.status==='valid'));
    assert.equal(checkSource({...sources[0],version:'unrelated-version'},document,parsed).code,'reference_mismatch');
    assert.equal(checkSource({...sources[0],quote:'not-a-verbatim-source-quote'},document,parsed).code,'quote_mismatch');
    const evalResult=evaluateCandidate(candidate,checked);
    assert.deepEqual(evalResult.violations,[]);
    const issues=evalResult.issues.map((q:any)=>q.code);
    assert.deepEqual(issues,g.expected.issues,sample+' issue codes '+issues.join());
    assert.equal(evalResult.checks.length,4+3*candidate.lines.length);
    for(const q of evalResult.checks){
      const idx=q.fieldPaths[0]?.match(/^\/lines\/(\d+)\//)?.[1];
      const exp=idx===undefined?g.expected.checks[q.rule]:g.expected.perLine[Number(idx)][q.rule];
      assert.equal(q.status,exp,sample+' '+q.rule);
      if(q.rule==='header-total'){
        assert.equal(q.expected,g.expected.headerNetPlusTax);
        assert.equal(q.difference,g.expected.headerDifference);
      }
      if(idx!==undefined){
        const key={'line-net':'quantityTimesUnitPrice','line-tax':'taxOnPrintedNet','line-total':'printedNetPlusTax'}[q.rule];
        assert.equal(q.expected,g.expected.calculatedLines[Number(idx)][key]);
      }
    }
    assert.equal(evalResult.checks.find((c:any)=>c.rule==='lines-net-total').expected,
      (candidate.lines.reduce((s:number,l:any)=>s+Number(l.netAmount.normalized.replace('.','')),0)/100).toFixed(2));
    const n=(k:string)=>candidate.fields[k].normalized;
    let oa='skip_unreadable';
    if(n('invoiceNumber')!==null){
      const face={number:n('invoiceNumber'),seller:n('sellerName'),currency:n('currency'),net:n('netAmount'),tax:n('taxAmount'),total:n('totalAmount')};
      const review={number:face.number,seller:face.seller,decision:'ACCEPT',amountMinor:Number(face.total.replace('.','')),taxMinor:Number(face.tax.replace('.',''))};
      try{checkReview(face,review);oa='pass'}catch(err){if(!(err instanceof SourceError)||err.status!==422)throw err;oa='reject'}
    }
    assert.equal(oa,g.expected.oaFaceCheck);
    results.push({sample,available:true,reopened:true,originalMatches:true,blocks:blocks.length,repeatReused:true,matchedReferences:sources.length,expectedIssueCodes:issues,oaFaceCheck:oa,checks:evalResult.checks.map((c:any)=>({rule:c.rule,fields:c.fieldPaths,status:c.status,actual:c.actual,expected:c.expected,difference:c.difference,tolerance:c.tolerance}))});
  }
  // Test the installed folder layout inside the temporary product root.
  const installedRoot=join(paths.root,'imports','invoices');
  cpSync(inputs,installedRoot,{recursive:true});
  const installed=f.serviceFor(installedRoot);
  let installedLayout=0;
  for(const sample of ids){
    const loaded=need(await installed.importVoxel51({sourceDirectory:join(installedRoot,sample)}));
    assert.deepEqual(loaded.documentRef,versions.get(sample));installedLayout++;
  }
  // Negative controls are temporary copies. Never alter the user's input files.
  const invalid=join(temp,'invalid');const copy=join(invalid,ids[0]);
  cpSync(join(inputs,ids[0]),copy,{recursive:true});
  const guard=f.serviceFor(invalid);
  const reject=async()=>{const r=await guard.importVoxel51({sourceDirectory:copy});assert.ok(!r.ok&&r.error.code==='source_invalid')};
  writeFileSync(join(copy,'extra.md'),'extra');await reject();rmSync(join(copy,'extra.md'));
  const p=join(copy,'pages.json');writeFileSync(p,readFileSync(p,'utf8')+' ');await reject();
  rmSync(p);await reject();
  const summary={preservedFrom20,installedLayout,distinctDocuments:versions.size,reopened:results.length,repeatReused:results.length,matchedReferences:results.reduce((n,r)=>n+r.matchedReferences,0),candidateChecks:results.reduce((n,r)=>n+r.checks.length,0),expectedIssues:results.flatMap(x=>x.expectedIssueCodes).length,invalidFoldersRejected:3,invalidReferencesRejected:2*results.length,oaFacePass:results.filter(r=>r.oaFaceCheck==='pass').length,oaFaceReject:results.filter(r=>r.oaFaceCheck==='reject').length,oaFaceSkipped:results.filter(r=>r.oaFaceCheck==='skip_unreadable').length};
  console.log(JSON.stringify({status:'PASS',runtime:'Bun '+Bun.version,platform:process.platform,summary,results},null,2));
}finally{
  if(store)await store.close();rmSync(temp,{recursive:true,force:true});
}
