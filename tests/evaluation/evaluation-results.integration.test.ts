import { chromium } from 'playwright';
import { buildSync } from 'esbuild';
import { createWebApi } from '../../apps/web-api/src/entry.ts';
import { test,expect } from 'bun:test';
import { cpSync,mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join,resolve } from 'node:path';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { judgeConfig,prepareJudge } from '../../agent-eval/src/scoring/judges/client.ts';
import { runJudge } from '../../agent-eval/src/scoring/judges/harness.ts';
import { ok } from '@flowmate/contracts';
import { RunQuality } from '../../apps/desktop/renderer/src/evaluation.tsx';
import { EvaluationMetrics } from '../../apps/web/src/evaluation/evaluation-metrics.tsx';
import { createEvaluationRoute } from '../../apps/web-api/src/evaluations/route.ts';
import { projectScores } from '../../apps/web-api/src/evaluation-runner/worker.ts';
import { createEvaluationReader } from '../../agent-eval/src/desktop/results.ts';
import { saveReport } from '../../agent-eval/src/reports/store.ts';
import { fixtureRepo,reportFixture } from '../../agent-eval/tests/support/fixtures.ts';
import { openTestDatabase } from '../support/database.ts';
import { mkdtempSync,waitFor } from '../support/resources.ts';

const selection={datasetId:'facility-test',datasetVersion:1,runner:'local',scorer:'rules'};
const binding={...selection,runnerVersion:2,scorerVersion:3,scoringVersion:1};
const principal={orgId:'a',userId:'owner',roles:['evaluator']};

test('the scoring transport reports a timeout without a score',async()=>{
  const config=judgeConfig({FLOWMATE_JUDGE_MODEL:'llama-3.3-70b-versatile',FLOWMATE_JUDGE_BASE_URL:'https://example.invalid/v1',
    FLOWMATE_JUDGE_API_KEY:'synthetic-only'},fixtureRepo)!;
  const prepared=await prepareJudge(config);
  prepared.timeoutMs=40;
  const judge=await runJudge(prepared,'rubric','synthetic',async(_,init)=>new Promise<Response>((_,reject)=>{
    const signal=init?.signal;
    if(signal?.aborted)reject(signal.reason);
    else signal?.addEventListener('abort',()=>reject(signal.reason),{once:true});
  }));
  expect(judge.judgment).toBeNull();
  expect(judge.error).toContain('timeout');
});

test('E-40 includes an unjudged T29 in the gate denominator and keeps the original failure reason',()=>{
  const report=reportFixture();
  report.executionId='E-40';
  report.contract='flowmate-agent-run/v2';
  const template=report.trials[0]!;
  report.trials=Array.from({length:40},(_,index)=>{
    const trialId='T'+(index+1),caseId='case-'+index;
    const failed=index===28;
    return {...template,trialId,caseId,traceId:String(index+1).padStart(32,'0'),
      caseConditions:{task:{id:caseId,version:1}},
      status:failed?'ERROR':'PASS',reason:failed?'评分超时':'完成',
      execution:{...template.execution!,identity:{...template.execution!.identity,executionId:report.executionId,caseId,trialId}},
      metricPlan:[{metricId:'task-success',version:1,unit:'Trial',denominator:1}],
      scores:failed?[]:template.scores};
  });
  const root=mkdtempSync(join(tmpdir(),'flowmate-score-'));
  const directory=join(root,'agent-eval/runs/business',report.executionId);
  mkdirSync(directory,{recursive:true});
  saveReport(join(directory,'report.json'),report);
  const reader=createEvaluationReader(root,'test-results');
  const loaded=reader.result({executionId:report.executionId,view:'summary'});
  if(!loaded.ok)throw Error(loaded.error.code);
  const data=loaded.data;
  expect(data.summary.outcomes).toEqual({passed:39,failed:0,unmeasured:1});
  const desktop=renderToStaticMarkup(createElement(RunQuality,{summary:data.summary}));
  expect(desktop).toContain('97.5%');
  expect(desktop).toContain('39 / 40');
  const scores=projectScores(data);
  const samples=[];
  for(let i=0;i<20;i++){
    const start=performance.now();
    const read=reader.result({executionId:report.executionId,view:'summary'});
    if(!read.ok)throw Error(read.error.code);
    const ready=performance.now();
    expect(projectScores(read.data).failures).toEqual(['T29']);
    samples.push([Math.round((ready-start)*1000),Math.round((performance.now()-ready)*1000)]);
  }
  console.log('E40 microseconds',JSON.stringify(samples));
  expect(scores.metrics).toHaveLength(40);
  expect(new Set(scores.metrics.slice(1).map(row=>'group' in row?row.group:null)).size).toBe(9);
  expect(scores.failures).toEqual(['T29']);
  expect(scores.gate).toBe('blocked');
  expect(scores.details[0].reason).toBe('评分超时');
  const evaluation={...binding,executionId:'E-40',rev:2,state:'completed'};
  const html=renderToStaticMarkup(createElement(EvaluationMetrics,{result:{...scores,evaluation},inspectScore:()=>{}}));
  expect(html).toContain('97.5%');
  expect(html).toContain('T29');
  expect(html).toContain('报告已保存');
  expect(html).toContain('门禁未通过');
  const metric=data.metrics![0];
  const variant=projectScores({...data,metrics:[{...metric,numerator:0,denominator:0,value:1,unknownDenominators:0,unknownMissing:0},
    {...metric,numerator:0,denominator:7,value:0,unknownDenominators:0,unknownMissing:0}]});
  expect(variant.metrics[1]).toMatchObject({state:'na',value:null});
  expect(variant.metrics[2]).toMatchObject({numerator:0,denominator:7,value:0});
  expect(()=>projectScores({...data,trials:data.trials.slice(1)})).toThrow();
});

test('team requests preserve the original execution and wait for the dedicated Worker to stop',async()=>{
  const root=mkdtempSync(join(tmpdir(),'flowmate-team-evaluation-'));
  const db=openTestDatabase({root,databaseFile:join(root,'db.sqlite'),logsDir:join(root,'logs'),runtimeDir:join(root,'runtime'),
    artifactsDir:join(root,'artifacts'),outputsDir:join(root,'outputs')});
  if(!db.ok)throw Error(db.error.code);
  let allowed=true,starts=0,calls=0;
  const server=Bun.serve({hostname:'127.0.0.1',port:0,async fetch(req){
    calls++;
    if(calls>1)await new Promise<void>(done=>{
      const timeout=setTimeout(done,8000);
      req.signal.addEventListener('abort',()=>{clearTimeout(timeout);done();},{once:true});
    });
    const chunks=['synthetic answer',''].map(content=>'data: '+JSON.stringify({id:'synthetic',model:'gpt-oss-120b',
      object:'chat.completion.chunk',created:1,choices:[{index:0,delta:{content},finish_reason:content?null:'stop'}]})+'\n\n');
    return new Response(chunks.join('')+'data: [DONE]\n\n',{headers:{'content-type':'text/event-stream'}});
  }});
  const settings={revision:1,agent:{api:'openai-completions' as const,model:'gpt-oss-120b',baseUrl:server.url.origin+'/v1'},
    judge:null,credentials:{agent:'configured' as const,judge:'missing' as const}};
  const route=createEvaluationRoute({database:db.data,allowed:(_,dataset)=>allowed&&dataset===selection.datasetId,
    pin:()=>binding,async workspace(org,_,executionId){
      starts++;
      const repo=join(root,org,executionId);
      cpSync(fixtureRepo,repo,{recursive:true});
      return {repository:resolve(import.meta.dir,'../..'),root:repo,settings,
        request:{datasetId:selection.datasetId,selection:'case',caseId:'test-lines',repeat:1,judge:'off',configuration:{}},
        prepare:async()=>ok({settings,credentials:{agent:'synthetic-only',judge:null}})};
    }});
  const get=(path:string,user=principal)=>route(new Request('https://test.invalid/api/v1/evaluations'+path),user);
  const start=(key:string,input=selection)=>route(new Request('https://test.invalid/api/v1/evaluations',{
    method:'POST',headers:{'Content-Type':'application/json','Idempotency-Key':key},body:JSON.stringify(input)}),principal);
  const cancel=(id:string,key:string)=>route(new Request('https://test.invalid/api/v1/evaluations/'+id+'/cancel',{
    method:'POST',headers:{'Idempotency-Key':key,'If-Match':'"1"'}}),principal);
  try{
    const [a,b]=await Promise.all([start('request-a'),start('request-a')]);
    expect(a.status).toBe(202);
    const first=await a.json();
    expect(await b.json()).toEqual(first);
    expect((await start('request-a',{...selection,runner:'other'})).status).toBe(409);
    const path='/'+first.executionId;
    expect((await get(path,{...principal,orgId:'other'})).status).toBe(404);
    expect((await get(path,{...principal,roles:[]})).status).toBe(404);
    await waitFor(async()=> (await (await get(path)).json()).evaluation.state!=='running',40000);
    const detail=await (await get(path)).json();
    expect(detail.evaluation).toMatchObject({...binding,state:'completed'});
    expect(detail.metrics[0].denominator).toBe(1);
    expect(starts).toBe(1);
    const next=await (await start('request-b')).json();
    await waitFor(async()=>calls===2,40000);
    const stop=await cancel(next.executionId,'stop');
    expect(stop.status).toBe(202);
    expect(await stop.json()).toEqual({state:'stopping'});
    expect(await (await cancel(next.executionId,'stop')).json()).toEqual({state:'stopping'});
    expect((await cancel(next.executionId,'stale')).status).toBe(412);
    await waitFor(async()=> (await (await get('/'+next.executionId)).json()).evaluation.state==='stopped',40000);
    expect((await (await get('?limit=1')).json()).next).toBe(next.executionId);
    expect(calls).toBe(2);
    const origin='https://team.invalid';
    const token=crypto.randomUUID();
    const api=createWebApi({origin,business:route,audit:()=>{},source:{
      lookup:async key=>key===token?{...principal,csrf:'fixture',expiresAt:new Date(Date.now()+60000).toISOString()}:null,
      membership:async()=>principal,memberships:async()=>({items:[],next:null}),redeem:async()=>null,rotate:async()=>null,revoke:async()=>{},
    },operations:{lookupOperation:async()=>null,waitForChange:async()=>{}}});
    const browser=await chromium.launch({channel:'chrome'});
    try{
      const page=await browser.newPage({viewport:{width:1440,height:930}});
      page.setDefaultTimeout(10000);
      await page.context().addCookies([{name:'__Host-flowmate',url:origin,value:token,secure:true,httpOnly:true}]);
      await page.route('**/*',async channel=>{
        const req=channel.request();
        if(req.url()===origin+'/')return channel.fulfill({contentType:'text/html',body:'<meta charset="utf-8"><main></main>'});
        if(!req.url().startsWith(origin+'/api/v1/evaluations'))return channel.abort();
        const response=await api(new Request(req.url(),{headers:await req.allHeaders(),method:req.method(),body:req.postData()}));
        await channel.fulfill({status:response.status,contentType:'application/json',body:await response.text()});
      });
      await page.goto(origin);
      const bundle=buildSync({bundle:true,platform:'browser',jsx:'automatic',write:false,outdir:root,
        define:{'process.env.NODE_ENV':'"production"'},stdin:{resolveDir:process.cwd(),loader:'tsx',contents:`
          import {createRoot} from 'react-dom/client';
          import {TeamEvaluation} from './apps/web/src/evaluation/evaluation-metrics.tsx';
          createRoot(document.querySelector('main')).render(<TeamEvaluation scope="a" csrf="fixture"
            selection={${JSON.stringify(selection)}} inspectScore={()=>{}}/>);`}}).outputFiles;
      for(const file of bundle){
        if(file.path.endsWith('.css'))await page.addStyleTag({content:file.text});
        else await page.addScriptTag({content:file.text});
      }
      await page.getByRole('button',{name:new RegExp(first.executionId)}).click();
      await page.getByText(/门禁通过率/).click();
      await page.getByText(/次试验 · 越高越好/).waitFor();
      allowed=false;
      await page.getByRole('button',{name:'刷新'}).click();
      await page.getByText('当前无权查看该评测。').waitFor();
      expect(await page.getByText(/门禁通过率/).count()).toBe(0);
      expect(starts).toBe(2);
    }finally{await browser.close();}
    expect((await get(path)).status).toBe(404);
    expect((await start('request-a')).status).toBe(404);
    expect(await (await get('')).json()).toEqual({items:[],next:null});
  }finally{await server.stop(true);}
},140000);
