import {expect,test} from 'bun:test';
import {mkdtempSync,mkdirSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {randomUUID} from 'node:crypto';
import {checkExportEvidence,exportReport} from '../../agent-eval/src/langfuse/export.ts';
import {readReport,saveReport,type LocalReport} from '../../agent-eval/src/reports/store.ts';

function sample(root:string){
  const executionId='E-40',trialId='T29',caseId='sample';
  const file=join(root,'agent-eval/runs/business',executionId,'report.json');
  mkdirSync(join(file,'..'),{recursive:true});
  const startedAt=new Date(Date.now()-4000).toISOString(),endedAt=new Date(Date.now()-1000).toISOString();
  const traceId=randomUUID().replaceAll('-','');
  const report:LocalReport={contract:'flowmate-agent-run/v1',executionId,dataset:{id:'synthetic',version:1,subject:'agent'},
    selection:'full',environment:'test',startedAt,endedAt,repeat:1,executionComplete:true,scoring:'complete',
    manualReview:'none',formalAcceptance:'not-assessed',scoringConfiguration:{version:1,judgeMode:'off'},
    export:{backend:'local',status:'disabled'},trials:[{
      trialId,caseId,caseVersion:1,caseConditions:{task:{id:caseId,version:1}},caseName:'Synthetic',category:'task',partition:'smoke',
      repetition:1,traceId,status:'PASS',reason:'verified',counts:{PASS:1},judgeCalls:[],feedback:'none',
      execution:{identity:{executionId,trialId,caseId,caseVersion:1},started:true,status:'completed',endpointReached:true,
        input:{prompt:'PRIVATE_INPUT_OMIT',materials:[]},answer:'PRIVATE_ANSWER_OMIT',artifacts:[],observations:[],
        configuration:{model:'synthetic'},usage:{inputTokens:5,outputTokens:2},startedAt,endedAt,evidence:{}},
      scores:[{metricId:'task-result',name:'Task',version:1,method:'deterministic',required:true,value:1,status:'PASS',reason:'verified',evidence:[]}],
    }]};
  return {report,file};
}

test('a protected score field blocks all network access and leaves the source intact',async()=>{
  const root=mkdtempSync(join(tmpdir(),'fm047-scan-'));
  let calls=0;
  const service=Bun.serve({hostname:'127.0.0.1',port:0,fetch(){calls++;return Response.json({});}});
  try{
    const {report,file}=sample(root);
    report.trials[0]!.scores[0]!.name='fixture-synthetic-key';
    saveReport(file,report);
    const before=readFileSync(file);
    await expect(exportReport(readReport(file),file,undefined,root,{connection:{baseUrl:service.url.origin,
      publicKey:'fixture-public',secretKey:'fixture-secret'}})).rejects.toThrow();
    expect(calls).toBe(0);
    expect(readFileSync(file).equals(before)).toBe(true);
  }finally{await service.stop(true);rmSync(root,{recursive:true,force:true});}
});

if(process.env.FM_TEST_LANGFUSE==='isolated')test('the isolated Langfuse project has exactly one original trace and score after a read outage',async()=>{
  const root=mkdtempSync(join(tmpdir(),'fm047-live-'));
  let posts=0,bytes=0,unavailable=true,leaked=false,scorePosts=0;
  const proxy=Bun.serve({hostname:'127.0.0.1',port:0,async fetch(req){
    const url=new URL(req.url);
    if(unavailable&&url.pathname.includes('observations'))return new Response(null,{status:503});
    const payload=req.method==='POST'?await req.arrayBuffer():undefined;
    if(payload){
      bytes+=payload.byteLength;
      if(/PRIVATE_INPUT_OMIT|PRIVATE_ANSWER_OMIT/.test(new TextDecoder().decode(payload)))leaked=true;
      if(url.pathname.includes('otel'))posts++;else scorePosts++;
    }
    const headers=new Headers(req.headers);
    for(const key of ['host','connection','content-length','accept-encoding'])headers.delete(key);
    const response=await fetch('http://web:3000'+url.pathname+url.search,{method:req.method,headers,body:payload,redirect:'error'});
    return new Response(await response.arrayBuffer(),{status:response.status,headers:{'Content-Type':'application/json'}});
  }});
  try{
    const {report,file}=sample(root);
    saveReport(file,report);
    const source=readFileSync(file);
    const connection={baseUrl:proxy.url.origin,publicKey:process.env.FM_TEST_PUBLIC!,secretKey:process.env.FM_TEST_PRIVATE!};
    const transfer=()=>exportReport(readReport(file),file,undefined,root,{connection,projectId:'synthetic'});
    const start=performance.now();
    let state=await transfer();
    expect(state.status).not.toBe('complete');
    unavailable=false;
    for(let i=0;i<15&&state.status!=='complete';i++){await Bun.sleep(2000);state=await transfer();}
    console.log('Sandbox receipt',state.status,posts,scorePosts,bytes,Math.round(performance.now()-start),
      state.progress?.acceptedEventIds.length, state.error?.replace(/[^a-zA-Z ]/g,'').slice(-95));
    expect(state.status).toBe('complete');
    expect((await transfer()).status).toBe('complete');
    expect(posts).toBe(1);
    expect(scorePosts).toBe(1);
    expect(leaked).toBe(false);
    expect(readFileSync(file).equals(source)).toBe(true);
  }finally{await proxy.stop(true);rmSync(root,{recursive:true,force:true});}
},90000);

if(!process.env.FM_TEST_LANGFUSE)test('export alias, original receipt, revocation and remote readback stay scoped',async()=>{
  const {openTestDatabase}=await import('../support/database.ts');
  const {mkdtempSync:makeRoot,waitFor}=await import('../support/resources.ts');
  const {observationRowsFromOtlp}=await import('../../agent-eval/tests/langfuse/otlp-fixture.ts');
  const {createExportRoute}=await import('../../apps/web-api/src/evaluation-export/route.ts');
  const root=makeRoot(join(tmpdir(),'fm047-route-'));
  const database=openTestDatabase({root,databaseFile:join(root,'db.sqlite'),runtimeDir:join(root,'runtime'),
    artifactsDir:join(root,'artifacts'),logsDir:join(root,'logs'),outputsDir:join(root,'outputs')});
  if(!database.ok)throw Error(database.error.code);
  const {report,file}=sample(root);
  saveReport(file,report);
  const before=readFileSync(file);
  let enabled=true,visible=false,requests=0;
  const observations:unknown[]=[],scores:unknown[]=[];
  const service=Bun.serve({hostname:'127.0.0.1',port:0,async fetch(req){
    requests++;
    const path=new URL(req.url).pathname;
    if(path.endsWith('/projects'))return Response.json({data:[{id:'sandbox'}]});
    if(path.endsWith('/otel/v1/traces')){
      const body=await req.json();
      expect(JSON.stringify(body)).not.toContain('PRIVATE_');
      observations.push(...observationRowsFromOtlp(body));
      return Response.json({});
    }
    if(path.endsWith('/scores')&&req.method==='POST'){
      const score=await req.json();
      scores.push({...score,subject:{id:score.traceId,kind:'trace'}});
      return Response.json({id:score.id});
    }
    return Response.json({data:visible?(path.endsWith('/observations')?observations:scores):[],meta:{}});
  }});
  const connection={baseUrl:service.url.origin,publicKey:'local-public',secretKey:'local-private'};
  const options={database:database.data,resolve:(user:{orgId:string},id:string,alias:string)=>
    enabled&&user.orgId==='org'&&id===report.executionId&&alias==='test'?{repo:root,reportVersion:1,projectId:'sandbox',connection}:null};
  const route=createExportRoute(options);
  const actor={orgId:'org',userId:'owner',roles:['exporter']};
  const url='https://team.invalid/api/v1/evaluations/E-40/exports';
  const send=(reportVersion=1,target='test',user=actor)=>route(new Request(url,{method:'POST',headers:{
    'Idempotency-Key':'request','Content-Type':'application/json'},body:JSON.stringify({reportVersion,target})}),user);
  try{
    const times=[];
    for(let i=0;i<=20;i++){
      const start=performance.now();
      checkExportEvidence(report,connection);
      if(i)times.push(Math.round((performance.now()-start)*1000));
    }
    console.log('Scan microseconds',JSON.stringify(times));
    expect((await send(1,'test',{...actor,roles:[]})).status).toBe(404);
    expect((await send(1,'foreign')).status).toBe(404);
    expect((await send(2)).status).toBe(412);
    expect(requests).toBe(0);
    const [first,second]=await Promise.all([send(),send()]);
    expect(first.status).toBe(202);
    const receipt=await first.json();
    expect(await second.json()).toEqual(receipt);
    expect((await send(2)).status).toBe(409);
    const poll=()=>route(new Request(url+'/'+receipt.operationId),actor);
    await waitFor(async()=> (await (await poll()).json()).state==='unknown',12000);
    expect(observations.length).toBe(1);
    expect(scores.length).toBe(1);
    visible=true;
    const restarted=createExportRoute(options);
    const status=await restarted(new Request(url+'/'+receipt.operationId),actor);
    expect(await status.json()).toEqual({state:'sent',remoteRef:report.executionId});
    expect(observations.length).toBe(1);
    expect(scores.length).toBe(1);
    const prior=requests;
    enabled=false;
    expect((await poll()).status).toBe(404);
    expect((await send()).status).toBe(404);
    expect(requests).toBe(prior);
    expect(readFileSync(file).equals(before)).toBe(true);
  }finally{await service.stop(true);}
},45000);
