import {expect,test} from 'bun:test';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {randomUUID} from 'node:crypto';
import {createHttpProvider,mkdtempSync} from '../support/resources.ts';
import {openTestDatabase} from '../support/database.ts';
import {syntheticNativeModel} from '../../agent-eval/tests/support/native-model.ts';
import {createCurationService} from '../../agent-eval/src/curation/index.ts';
import {createRegressionRoute} from '../../apps/web-api/src/regression/samples.ts';
const answer = 'Do not submit twice.';
const prompt = '  请按原文回答这个值：Do not submit twice.\n';
function sourceCandidate(repo: string, materials: Array<{ sample: string; file: string; text: string }> = [], userPrompt = prompt) {
    const curation = createCurationService(repo), id = randomUUID(), at = '2026-10-28T00:00:00.000Z';
    curation.saveTrace({ id, revision: 1, source: { kind: 'product', runId: 'E-40' }, entry: 'chats', startedAt: at, endedAt: at,
        input: { prompt: userPrompt }, output: { answer: 'Duplicate submission.' }, status: 'FAIL', complete: true, gaps: [], events: [{id:"call",caseId:"T29"}], facts: {}, configuration: {},
        materials: [{ id: 'contract', path: 'references/answer.md', text: 'PRIVATE_GOLD_REFERENCE\nThe independent business contract requires: ' + answer },
            ...materials.map(material => ({ id: material.sample + ':' + material.file, path: 'materials/' + material.sample + '/' + material.file, text: material.text }))] });
    const candidate = curation.saveCandidate({ id: randomUUID(), revision: 1, kind: 'regression', traceRef: { id, revision: 1 },
        reason: 'Original answer violated the independently supplied exact-answer contract.', sourceLabels: ['independent-business-contract'],
        case: { name: 'task_duplicate_submission', category: 'task', difficulty: 'regression', purpose: 'regression', source: 'regression-bug', input: { prompt: userPrompt },
            expected: { success: ['Answer the supplied value exactly.'], failure: ['Answer another value.'], maxToolCalls: 0, mustHaveEvidence: materials.length > 0,
                expectedAnswerHint: answer, forbiddenCapabilities: ['bash', 'powershell', 'write', 'edit'] },
            scoring: { deterministic: ['fact-check'], judge: [], manual: 'Controlled independent-reference check; no human approval claimed.' },
            risks: ['Controlled Q&A; no tools or external writes.'], tags: ['business', 'controlled-replay'] },
        gold: { values: {}, checks: [{ metric: 'fact-check', required: true, evidence: 'answer', path: [], equals: answer }],
            opportunities: { 'task-success': 1 }, sources: ['references/answer.md'], basis: 'Independent exact-answer source, not the model output.' },
        scenario: { requires: ['agent'], materials: materials.map(material => ({ source: 'local-text', sample: material.sample, file: material.file })),
            steps: [{ id: 'request', action: 'user-message', instruction: '$input' }], selection: { enabledSkills: [], enabledExtensions: [] } },
        bindings: [{ materialId: 'contract', quote: answer, label: 'Business requirement', target: { kind: 'success', text: 'Answer the supplied value exactly.' } },
            { materialId: 'contract', quote: answer, label: 'Independent expected answer', target: { kind: 'answer', text: answer } }],
        controls: { negative: { label: 'Original failure', evidence: { answer: { present: true, actual: 'Duplicate submission.', source: 'Original Trace' } } },
            positive: { label: 'Independent correct value', evidence: { answer: { present: true, actual: answer, source: 'Independent business contract' } } } },
        controlBindings: [{ control: 'negative', evidence: 'answer', path: [], source: { kind: 'trace', path: ['output', 'answer'] } },
            { control: 'positive', evidence: 'answer', path: [], source: { kind: 'material', materialId: 'contract', quote: answer } }] });
    return { curation, candidate };
}


test('T29 feedback retains the failure and only the approved version can publish its own passing replay',async()=>{
  const root=mkdtempSync(join(tmpdir(),'team-replay-'));
  const database=openTestDatabase({root,databaseFile:join(root,'db.sqlite'),logsDir:join(root,'logs'),
    artifactsDir:join(root,'artifacts'),outputsDir:join(root,'outputs'),runtimeDir:join(root,'runtime')});
  if(!database.ok)throw Error(database.error.code);
  const {candidate,curation}=sourceCandidate(root);
  let requests=0,version=1,allowed=true;
  const server=await createHttpProvider(async()=>{
    requests++;
    const chunk=(delta:unknown,finish:string|null)=>'data: '+JSON.stringify({id:'synthetic',model:'controlled',
      choices:[{index:0,delta,finish_reason:finish}]})+'\n\n';
    return new Response(chunk({role:'assistant',content:answer},null)+chunk({},'stop')+'data: [DONE]\n\n',
      {headers:{'content-type':'text/event-stream'}});
  });
  const preparedAgent={apiKey:'replay-'+randomUUID(),configuration:{model:'controlled-replay-fixture',api:'openai-completions' as const,
    baseUrl:'http://127.0.0.1:'+server.port+'/v1',modelCapabilities:syntheticNativeModel}};
  const route=createRegressionRoute({database:database.data,workspace:user=>allowed&&user.orgId==='org'?{
    repo:root,benchmarkId:'team-regressions',source:(execution,caseId,call)=>execution==='E-40'&&caseId==='T29'&&call==='call'?candidate:null,
    authorized:sample=>curation.listCandidates().some(item=>item.id===sample),
    scorer:name=>name==='rules'?{version,dependencies:{preparedAgent,preparedJudge:null,fetcher:fetch}}:null,
  }:null});
  function send(path:string,input:object,rev=1,key:string=randomUUID(),role='evaluator'){
    return route(new Request('https://team.invalid/api/v1/'+path,{method:/^samples\/[^/]+$/.test(path)?'PATCH':'POST',
      headers:{'Idempotency-Key':key,'If-Match':'"'+rev+'"','Content-Type':'application/json'},body:JSON.stringify(input)}),
      {orgId:'org',userId:role,roles:[role]});
  }
  try{
    const feedback='evaluations/E-40/feedback', fields={caseId:'T29',callId:'call',reason:'重复提交风险'};
    expect((await send(feedback,{...fields,callId:'other'})).status).toBe(404);
    const added=await send(feedback,fields,1,'feedback');
    expect(added.status).toBe(201);
    const sample=await added.json(),path='samples/'+sample.sampleId;
    expect(await (await send(feedback,fields,1,'feedback')).json()).toEqual(sample);
    expect((await send(feedback,{...fields,reason:'changed'},1,'feedback')).status).toBe(409);
    const review=(rev:number)=>send(path+'/review',{verdict:'approve',reason:'核对独立依据'},rev,'approve-'+rev,'reviewer');
    const replay=(rev:number)=>send(path+'/replay',{scorer:'rules',repetitions:2},rev,'replay-'+rev);
    const release=(rev:number,executionId:string,key='publish')=>send(path+'/publish',{executionId},rev,key,'reviewer');
    const edit=(rev:number)=>send(path,{criteria:'Reject duplicate submission '+rev},rev,'edit-'+rev);
    expect((await edit(1)).status).toBe(200);
    const revised=curation.readCandidate(sample.sampleId);
    expect(revised.bindings).toEqual(candidate.bindings);
    expect(revised.case?.expected.success).toContain('Reject duplicate submission 1');
    expect((await send(path,{criteria:'different'},1)).status).toBe(412);
    expect((await send(path+'/review',{verdict:'approve',reason:'test'},2)).status).toBe(404);
    expect((await send(path+'/review',{verdict:'reject',reason:'欠缺依据'},2,'reject','reviewer')).status).toBe(200);
    expect((await send(path+'/replay',{scorer:'rules',repetitions:2},2)).status).toBe(409);
    expect((await review(2)).status).toBe(200);
    const started=performance.now();
    const original=await replay(2);
    expect(original.status).toBe(202);
    const previous=await original.json();
    const firstMs=performance.now()-started;
    expect(previous.status).toBe('PASS');
    expect(await (await replay(2)).json()).toEqual(previous);
    expect(requests).toBe(2);
    expect((await edit(2)).status).toBe(200);
    expect((await release(2,previous.executionId,'stale')).status).toBe(412);
    expect((await release(3,previous.executionId,'unapproved')).status).toBe(409);
    expect((await review(3)).status).toBe(200);
    const rerun=performance.now();
    const current=await (await replay(3)).json();
    console.log('Replay times ms',Math.round(firstMs),Math.round(performance.now()-rerun));
    expect(current.status).toBe('PASS');
    expect((await release(3,previous.executionId,'old')).status).toBe(409);
    version++;
    expect((await release(3,current.executionId,'scorer')).status).toBe(409);
    version--;
    expect((await release(3,current.executionId,'scorer')).status).toBe(409);
    const publication=await release(3,current.executionId);
    expect(publication.status).toBe(201);
    expect(await (await release(3,current.executionId)).json()).toEqual({datasetId:'team-regressions',datasetVersion:1});
    expect(curation.listPublishedBenchmarks()).toHaveLength(1);
    const reads=[];
    for(let i=0;i<=20;i++){
      const at=performance.now();
      const release=curation.loadPublishedBenchmark('team-regressions',1);
      expect(release).toHaveLength(1);
      if(i)reads.push(Math.round((performance.now()-at)*1000));
    }
    console.log('Original dataset read microseconds',JSON.stringify(reads));
    expect(curation.readTrace(candidate.traceRef.id).status).toBe('FAIL');
    expect(requests).toBe(4);
    allowed=false;
    expect((await release(3,current.executionId)).status).toBe(404);
  }finally{await server.stop(true);}
},120000);
