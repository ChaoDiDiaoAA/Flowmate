import {Database} from 'bun:sqlite';
import {createFileStore} from '@flowmate/core';
import {invoiceWorkCandidateDraft} from '../support/invoice-work-tools.ts';
import {researchFixture,researchPlan,citedSentence} from '../support/research.ts';
import { test, expect } from 'bun:test';
import { mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { InMemoryCredentialStore } from '@earendil-works/pi-ai';
import { PiAgentAdapter } from '@flowmate/runtime-pi';
import { ok } from '@flowmate/contracts';
import { openTestDatabase } from '../support/database.ts';
import { createHttpProvider, waitFor } from '../support/resources.ts';
import { createSkillTrials } from '../../apps/web-api/src/skills/handler.ts';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { resolveProductPaths } from '@flowmate/shared';
import { createApplication } from '../../apps/composition.ts';
import { mkdtempSync, deferCleanup } from '../support/resources.ts';
import { skillTrialCatalog, skillSamples } from '../../packages/core/src/skill-hub/router.ts';
import type { Result } from '@flowmate/contracts';

function need<T>(value:Result<T>):T {if(!value.ok) throw Error(value.error.code);return value.data;}

test('the seventeen trials bind to shipped editions and keep optional and mandatory gaps separate',async()=>{
  const root=mkdtempSync(join(tmpdir(),'flowmate-skill-trial-'));
  const app=need(await createApplication({paths:need(resolveProductPaths(root))}));
  deferCleanup(()=>app.close());
  const catalog=need(await app.listResources());
  const rows=skillTrialCatalog(catalog.items);
  expect(new Set(rows.map(row=>row.skillId)).size).toBe(17);
  for(const [sample,id] of Object.entries(skillSamples)){
    const version=sample==='S73'?'v6':'v1';
    const item=catalog.items.find(i=>i.ref.kind==='skill' && i.ref.id===id && i.ref.version===version)!;
    expect(item.available).toBe(true);
    expect(rows.find(r=>r.skillId===id && r.version===version)?.state).toBe('ready');
    const broken={...item,dependencyChecks:item.dependencyChecks.map((d,i)=>i?d:{...d,available:false})};
    expect(skillTrialCatalog([broken])[0]?.state).toBe('unavailable');
  }
  const invoice=catalog.items.find(i=>i.ref.kind==='skill' && i.ref.id==='invoice' && i.ref.version==='v2')!;
  expect(skillTrialCatalog([{...invoice,optionalCapabilityChecks:invoice.optionalCapabilityChecks?.map(c=>({...c,available:false}))}])[0]?.state)
    .toBe('partial');
});

test('a mobile amount trial reads a real tool receipt once, even when the accepted response is lost',async()=>{
    const root=mkdtempSync(join(tmpdir(),'flowmate-skill-execution-'));
    const paths=need(resolveProductPaths(join(root,'isolated')));
    const productionRoot=join(root,'production');
    mkdirSync(productionRoot);
    const receipts=need(openTestDatabase(need(resolveProductPaths(join(root,'receipts')))));
    deferCleanup(()=>receipts.close());
    const sourceRoot = join(root, 'source'), source = join(sourceRoot, '000001'); mkdirSync(source, { recursive: true });
    const files = { 'original.png': Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/a54AAAAASUVORK5CYII=', 'base64'),
      'content.json': Buffer.from(JSON.stringify([{ type: 'text', text: 'Net 100.00 Tax 13.00 Total 112.99', bbox: [0, 0, 1, 1], page_idx: 0 }])),
      'pages.json': Buffer.from(JSON.stringify([{ pageNumber: 1, text: 'Net 100.00 Tax 13.00 Total 112.99', blockCount: 1 }])) };
    for (const [name, bytes] of Object.entries(files)) writeFileSync(join(source, name), bytes);
    writeFileSync(join(source, 'metadata.json'), JSON.stringify({ schemaVersion: 1, sampleId: '000001', datasetId: 'voxel51-hq-invoice-ocr',
      sourceRecordId: 'sken-local', datasetRevision: 'sken-controlled', qualityStatus: 'complete', allowedUsesClaim: ['local test'], licenseVerification: 'not_verified',
      files: Object.entries(files).map(([path, bytes]) => ({ path, bytes: bytes.length })) }));
    const ref={kind:'skill' as const,id:skillSamples.S64,version:'v1'};
    const messages:string[]=[];
    const server=await createHttpProvider(async req=>{
      const p=await req.json() as {messages:{role:string;content:string}[]};
      const result=p.messages.filter(m=>m.role==='tool').at(-1)?.content;
      messages.push(result??'');
      const delta=result ? {role:'assistant',content:result} : {role:'assistant',tool_calls:[{
        index:0,id:'sum',type:'function',function:{name:'calculate_invoice_amounts',
        arguments:JSON.stringify({operation:'sum',values:['100.00','13.00'],scale:2})}}]};
      const chunk=(value:unknown,finish:string|null)=>'data: '+JSON.stringify({id:'amount',choices:[
        {index:0,delta:value,finish_reason:finish}]})+'\n\n';
      return new Response(chunk(delta,null)+chunk({},result?'stop':'tool_calls')+'data: [DONE]\n\n',
        {headers:{'content-type':'text/event-stream'}});
    });
    deferCleanup(()=>server.stop());
    const app=need(await createApplication({paths,invoiceSourceRoot:sourceRoot,
      resourceDefaults:()=>ok({revision:1,selection:{prompt:null,enabledSkills:[ref]}}),
      agentFactory:tools=>new PiAgentAdapter({cwd:paths.runtimeDir,agentDir:paths.runtimeDir,tools,
        credentials:new InMemoryCredentialStore(),runtimeApiKey:'controlled-local'})}));
    deferCleanup(()=>app.close());
    const doc=need(await app.importInvoiceMaterial(source));
    const session=need(await app.createSession());
    const before=need(await app.readWorkspace());
    const next=need(await app.updateWorkspace({expectedRevision:before.revision,change:{kind:'session',sessionId:session.sessionId}}));
    const selected=need(await app.updateWorkspace({expectedRevision:next.revision,change:{kind:'document',documentId:doc.documentRef.id}}));
    need(await app.startTask({clientSequence:1,expectedRevision:selected.revision,documentRef:doc.documentRef,goal:'Check total'}));
    const w=need(await app.readWorkspace());
    let enabled=true,prepared=0;
    const room:Parameters<typeof createSkillTrials>[0]={app,root:paths.root,productionRoot,receipts,
      permits:user=>enabled && user.orgId==='team',async prepare(){
        prepared++;
        return {sessionId:session.sessionId,clientSequence:1,workspace:{revision:w.revision,sessionId:session.sessionId,
          documentRef:w.documentRef,jobId:w.jobId,candidateRef:w.candidateRef},
          config:{version:1,name:'Controlled trial',revision:1,modelRef:{provider:'trial',model:'amount'},
            native:{authPath:join(root,'empty.json'),modelsPath:null},
            connection:{baseUrl:'http://127.0.0.1:'+server.port+'/v1',api:'openai-completions',contextWindow:64000,maxTokens:16384},
            parameters:{maxRetries:0,maxRetryDelayMs:100}}};
      }};
    expect(()=>createSkillTrials({...room,root:productionRoot},'mobile')).toThrow();
    const {route,operations}=createSkillTrials(room,'mobile');
    const actor={userId:'one',orgId:'team',roles:['finance']};
    const url='http://localhost/api/v1/skills';
    const list=await (await route(new Request(url),actor)).json();
    expect(list.items.map((i:{skillId:string})=>i.skillId).sort()).toEqual([skillSamples.S64,skillSamples.S58]);
    const path=url+'/'+ref.id+'/trials';
    const send=(input='净额 100.00，税额 13.00，票面合计 112.99。比较差额。',sample='S64')=>route(new Request(path,{
      method:'POST',headers:{'Content-Type':'application/json','Idempotency-Key':'calculate'},
      body:JSON.stringify({sample,version:ref.version,input})}),actor);
    expect((await send('wrong','S58')).status).toBe(422);
    const lost=await send();
    expect(lost.status).toBe(202);
    await lost.body?.cancel();
    const receipt=await operations.lookupOperation(actor,'calculate');
    const {runId}=await (await send()).json();
    expect(receipt?.operation.operationId).toBe(String(runId));
    expect((await send('another')).status).toBe(409);
    expect(prepared).toBe(1);
    const read=(user=actor)=>route(new Request(path+'/'+runId),user);
    expect((await read({...actor,userId:'other'})).status).toBe(404);
    await waitFor(async()=>!!need(await app.queryRun(runId)).endedAt,30000);
    const result=await (await read()).json();
    expect(result).toMatchObject({state:'done',calls:[{tool:'calculate_invoice_amounts',state:'done'}]});
    expect(result.output).toContain('113.00');
    expect(JSON.parse(result.calls[0].output)).toMatchObject({rounded:'113.00',scale:2});
    expect(messages).toHaveLength(2);
    enabled=false;
    expect((await read()).status).toBe(404);
    expect(await operations.lookupOperation(actor,'calculate')).toBeNull();
    expect(readdirSync(productionRoot)).toEqual([]);
},60000);

async function trialPage(route:ReturnType<typeof createSkillTrials>['route'],user:Parameters<typeof route>[1]){
  const source=`import {createRoot} from 'react-dom/client';
    import {SkillTrial} from './apps/web/src/skills/skill-trial.tsx';
    createRoot(document.querySelector('main')).render(<SkillTrial scope="test" csrf="trial" samples={${JSON.stringify(skillSamples)}}/>);`;
  const bundle=await Bun.build({entrypoints:['./trial.tsx'],files:{'./trial.tsx':source},target:'browser',
    minify:true,define:{'process.env.NODE_ENV':JSON.stringify('production')}});
  const js=await bundle.outputs.find(o=>o.path.endsWith('.js'))!.text();
  const css=await bundle.outputs.find(o=>o.path.endsWith('.css'))!.text();
  return Bun.serve({hostname:'127.0.0.1',port:0,async fetch(req){
    const path=new URL(req.url).pathname;
    if(path==='/') return new Response('<!doctype html><meta charset="utf-8"><style>'+css+
      '</style><main></main><script type="module" src="/app.js"></script>',{headers:{'content-type':'text/html'}});
    if(path==='/app.js') return new Response(js,{headers:{'content-type':'text/javascript'}});
    return route(req,user);
  }});
}

async function mobileTrial(room:Parameters<typeof createSkillTrials>[0],actor:Parameters<ReturnType<typeof createSkillTrials>['route']>[1],
  sample:'S58'|'S64',input:string,done:(runId:number)=>Promise<void>){
  const {chromium}=await import('playwright');
  const server=await trialPage(createSkillTrials(room,'mobile').route,actor);
  try{
    const browser=await chromium.launch({channel:'chrome'});
    try{
      const page=await browser.newPage({hasTouch:true,viewport:sample==='S58'?{width:360,height:800}:{width:390,height:844}});
      page.setDefaultTimeout(8000);
      await page.goto(server.url.href);
      await page.getByRole('combobox').selectOption(JSON.stringify([skillSamples[sample],'v1']));
      expect(await page.locator('option').count()).toBe(3);
      await page.getByLabel('试用输入').fill(input);
      const accepted=page.waitForResponse(r=>r.request().method()==='POST');
      await page.getByText('开始隔离试用').tap();
      const response=await accepted;
      expect(response.status()).toBe(202);
      const {runId}=await response.json();
      await done(runId);
      await page.getByText('查询原请求').tap();
      await page.getByText(/运行 .*已完成/).waitFor();
      const tool=sample==='S58'?'read_invoice_document':'calculate_invoice_amounts';
      const evidence=page.locator('details').filter({hasText:tool});
      await evidence.locator('summary').tap();
      expect(await evidence.innerText()).toContain(sample==='S58'?'价税合计 113.00 元':'113.00');
      if(sample==='S58'){
        await evidence.getByRole('button',{name:'定位原文 b2'}).tap();
        expect(await evidence.locator('mark').innerText()).toContain('价税合计 113.00 元');
      }
      expect(await page.evaluate(()=>document.body.scrollWidth<=innerWidth)).toBe(true);
      return runId as number;
    }finally{await browser.close();}
  }finally{server.stop(true);}
}

const requests={
  "S57": "整理 A-001 的抬头与金额，缺少的字段保留未知。",
  "S58": "在两页版 A 中查找第 2 页的价税合计，贴原句。",
  "S59": "提取票号、开票日期和价税合计，逐项给依据。",
  "S60": "草稿把 TESTBUYER001 写在销售方栏。请核对它属于谁。",
  "S61": "日期写 03/04/26，金额写 $100。能确定日期和币种吗？",
  "S62": "两页明细各一行。请列出来源页，检查第 2 页单价是否齐全。",
  "S63": "数量 2，单价 50 元，未税金额写成 90 元。复算这一行。",
  "S64": "净额 100.00，税额 13.00，票面合计 112.99。比较差额。",
  "S65": "同一票两处合计分别是 113 元和 118 元。哪一处可信？",
  "S66": "销售方税号空白，备注标记为不适用。列出需要补充的字段。",
  "S67": "比较 A 的第 1 版和第 2 版，只列改动。",
  "S68": "票面少 0.01 元，备注还少一个句号。先处理哪件事？",
  "S69": "候选 43 可以直接用于填表吗？只检查，不操作。",
  "S70": "第 2 版原件引用了第 1 版的块。请检查这条引用。",
  "S71": "请把当前核对过的候选保存一次，保存后告诉我版本，不要接受。",
  "S72": "给接手 A-001 的同事写一段交接说明，只写已知事实和下一步。",
  "S73": "仅使用《演示制度》和 A-001，说明缺少税号时如何处理。"
} as const;
test.each(Object.keys(requests).filter(s=>s!=='S73') as (keyof typeof requests)[])('isolated skill %s uses its registered resource and original tools',async sample=>{
    const pages:[string,string]=['票号 A-001 开票日期 2026-12-01 销售方 演示文具店 销售方税号 未载明 购买方税号 TESTBUYER001 备注 不适用 明细 合成文具 2 × 50.00 金额 100.00',
      '价税合计 113.00 元 明细 合成纸张 数量 1 单价 未载明'];
    if(sample==='S65') pages[0]+=' 汇总 118.00 元';
    if(sample==='S61') pages[0]='日期 03/04/26 金额 $100';
    if(sample==='S63') pages[0]='数量 2 单价 50.00 票面金额 90.00';
    if(sample==='S64' || sample==='S68') pages[1]='净额 100.00 税额 13.00 合计 112.99';
    if(sample==='S67' || sample==='S71') pages[1]+=' 销售方税号 TESTSELLER001';
    const root=mkdtempSync(join(tmpdir(),'flowmate-skill-execution-'));
    const paths=need(resolveProductPaths(join(root,'isolated')));
    const productionRoot=join(root,'production');
    mkdirSync(productionRoot);
    const receipts=need(openTestDatabase(need(resolveProductPaths(join(root,'receipts')))));
    deferCleanup(()=>receipts.close());
    const store=need(openTestDatabase(paths)),at=new Date().toISOString();
    const sourceKey='isolated-trial',sourceRecordId='A-001',version='v2';
    const parsed={formatVersion:2,pages:pages.map((text,i)=>({page:i+1,blocks:[{id:'b'+(i+1),kind:'text',text,
      sourceIndex:i,sourceType:'synthetic',bbox:null}]})),completeness:{status:'complete',checks:[],warnings:[]}};
    const resource=need(await createFileStore(paths,store).publish({sourceKey,sourceRecordId,sourceVersion:version,at,
      original:{kind:'original',primaryName:'original.png',files:[{name:'original.png',bytes:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/a54AAAAASUVORK5CYII=', 'base64'),mimeType:'image/png'}]},
      parsed:{kind:'parsed',primaryName:'parsed.json',files:[{name:'parsed.json',bytes:Buffer.from(JSON.stringify(parsed)),mimeType:'application/json'}]}}));
    need(store.documents.register({documentId:resource.documentId,sourceKey,sourceRecordId,version,
      originalArtifact:{...resource.original,kind:'original'},parsedArtifact:{...resource.parsed,kind:'parsed'},status:'available',
      metadata:{version:2,pageCount:2,warnings:[],allowedUsesClaim:['synthetic test'],licenseVerification:'not_verified',unavailableReason:null},
      createdAt:at,updatedAt:at}));
    await store.close();
    const doc={documentRef:{id:resource.documentId,version}};
    const ref={kind:'skill' as const,id:skillSamples[sample],version:'v1'};
    const messages:string[]=[];
    type Tool={name:string;args:unknown};
    let calls:Tool[]=[];
    const server=await createHttpProvider(async req=>{
      const p=await req.json() as {messages:{role:string;content:string}[]};
      const results=p.messages.slice(p.messages.map(m=>m.role).lastIndexOf('user')+1).filter(m=>m.role==='tool').map(m=>m.content);
      const result=results.join('\n');
      messages.push(result);
      const delta=result ? {role:'assistant',content:result} : {role:'assistant',tool_calls:calls.map((call,index)=>({
        index,id:'check-'+messages.length+'-'+index,type:'function',function:{name:call.name,arguments:JSON.stringify(call.args)}}))};
      const chunk=(value:unknown,finish:string|null)=>'data: '+JSON.stringify({id:'amount',choices:[
        {index:0,delta:value,finish_reason:finish}]})+'\n\n';
      return new Response(chunk(delta,null)+chunk({},result?'stop':'tool_calls')+'data: [DONE]\n\n',
        {headers:{'content-type':'text/event-stream'}});
    });
    deferCleanup(()=>server.stop());
    const app=need(await createApplication({paths,
      resourceDefaults:()=>ok({revision:1,selection:{prompt:null,enabledSkills:[ref]}}),
      agentFactory:tools=>new PiAgentAdapter({cwd:paths.runtimeDir,agentDir:paths.runtimeDir,tools,
        credentials:new InMemoryCredentialStore(),runtimeApiKey:'controlled-local'})}));
    deferCleanup(()=>app.close());
    const session=need(await app.createSession());
    const before=need(await app.readWorkspace());
    const next=need(await app.updateWorkspace({expectedRevision:before.revision,change:{kind:'session',sessionId:session.sessionId}}));
    const selected=need(await app.updateWorkspace({expectedRevision:next.revision,change:{kind:'document',documentId:doc.documentRef.id}}));
    need(await app.startTask({clientSequence:1,expectedRevision:selected.revision,documentRef:doc.documentRef,goal:'Check total'}));
    let w=need(await app.readWorkspace());
    let enabled=true,prepared=0;
    const room:Parameters<typeof createSkillTrials>[0]={app,root:paths.root,productionRoot,receipts,
      permits:user=>enabled && user.orgId==='team',async prepare(){
        prepared++;
        return {sessionId:session.sessionId,clientSequence:prepared,workspace:{revision:w.revision,sessionId:session.sessionId,
          documentRef:w.documentRef,jobId:w.jobId,candidateRef:w.candidateRef},
          config:{version:1,name:'Controlled trial',revision:1,modelRef:{provider:'trial',model:'amount'},
            native:{authPath:join(root,'empty.json'),modelsPath:null},
            connection:{baseUrl:'http://127.0.0.1:'+server.port+'/v1',api:'openai-completions',contextWindow:64000,maxTokens:16384},
            parameters:{maxRetries:0,maxRetryDelayMs:100}}};
      }};
    const actor={userId:'one',orgId:'team',roles:['finance']};
    const {route}=createSkillTrials(room,'business');
    const documentId=doc.documentRef.id;
    const page=(page:number)=>({name:'read_invoice_document',args:{documentId,page,afterBlockId:null,limit:10}});
    const draft=invoiceWorkCandidateDraft();
    draft.fields.totalAmount={...draft.fields.invoiceNumber};
    const save=(notes:string[])=>{
      const sellerTaxId=notes.length ? {raw:'TESTSELLER001',normalized:'TESTSELLER001',state:'present',alternatives:[],
        sources:[{documentId,version,artifactId:2,page:2,blockId:'b2',quote:'销售方税号 TESTSELLER001'}]} : draft.fields.sellerTaxId;
      return {name:'save_invoice_candidate',args:{documentId,candidate:{...draft,notes,fields:{...draft.fields,sellerTaxId}}}};
    };
    if(['S67','S68','S69','S71'].includes(sample)){
      for(let rev=1;rev<=(sample==='S67'?2:1);rev++){
        calls=[save(rev===1?[]:['人工按补充说明核对销方税号'])];
        const input=await room.prepare('S71',ref);
        const seed=need(await app.submitInput({...input,mode:'prompt',text:'保存隔离候选',goalMode:'save-candidate'}));
        await waitFor(async()=>!!need(await app.queryRun(seed.runId)).endedAt,30000);
        const saved=need(await app.listRunToolCalls({runId:seed.runId,sessionId:seed.sessionId,limit:10}));
        expect(saved.items[0]?.committedCandidateId).toBe(rev);
        w=need(await app.readWorkspace());
      }
    }
    const calc=(args:unknown)=>({name:'calculate_invoice_amounts',args});
    calls=[page(1),page(2)];
    if(sample==='S58') calls=[page(2)];
    if(sample==='S61') calls.push({name:'normalize_invoice_values',args:{items:[{kind:'date',raw:'03/04/26'},{kind:'currency',raw:'$'}]}});
    if(sample==='S63') calls.push(calc({operation:'product',quantity:'2',unitPrice:'50',scale:2}));
    if(sample==='S64'||sample==='S68') calls.push(calc({operation:'sum',values:['100.00','13.00'],scale:2}));
    if(sample==='S67') calls=[{name:'compare_invoice_candidates',args:{leftCandidateId:1,rightCandidateId:2,afterPath:null,limit:10}}];
    if(sample==='S69'||sample==='S68') calls.push({name:'get_invoice_candidate',args:{candidateId:1}});
    if(sample==='S70') calls=[{name:'check_invoice_sources',args:{documentId,sources:[{documentId,version:'v1',artifactId:2,page:1,blockId:'b1',quote:null}]}}];
    if(sample==='S71') calls=[save(['人工按补充说明核对销方税号'])];
    const path='http://localhost/api/v1/skills/'+ref.id+'/trials';
    const submit=()=>route(new Request(path,{method:'POST',headers:{'Content-Type':'application/json','Idempotency-Key':'check'},
      body:JSON.stringify({sample,version:ref.version,input:requests[sample]})}),actor);
    const done=async(runId:number)=>{await waitFor(async()=>!!need(await app.queryRun(runId)).endedAt,30000);};
    let runId:number;
    if(sample==='S58'||sample==='S64') runId=await mobileTrial(room,actor,sample,requests[sample],done);
    else{
      const response=await submit();
      expect(response.status).toBe(202);
      runId=(await response.json()).runId;
      await done(runId);
    }
    const result=await (await route(new Request(path+'/'+runId),actor)).json() as {
      state:string;output:string;calls:{state:string;tool:string;output:string|null}[]};
    expect(result.state).toBe('done');
    expect(result.calls.every(c=>c.state==='done')).toBe(true);
    expect(result.calls.map(c=>c.tool).sort()).toEqual(calls.map(c=>c.name).sort());
    const values:Record<string,string[]> = {
      S57:['演示文具店','税号 未载明','113.00'],S58:['价税合计 113.00 元','"page":2'],
      S59:['A-001','2026-12-01','113.00'],S60:['购买方税号 TESTBUYER001','销售方税号 未载明'],
      S61:['03/04/26','$100'],S62:['合成文具','合成纸张','单价 未载明'],
      S63:['90.00','100.00'],S64:['112.99','113.00'],S65:['118.00','113.00'],
      S66:['税号 未载明','备注 不适用'],S67:['TESTSELLER001','人工按补充说明核对销方税号'],
      S68:['112.99','113.00'],S69:['sellerTaxId'],S70:['reference_mismatch'],
      S71:['"sequence":2'],S72:['A-001','销售方税号 未载明','113.00']
    };
    for(const value of values[sample]!) expect(result.output).toContain(value);
    if(sample==='S71'){
      expect(await (await submit()).json()).toEqual({runId});
      expect(JSON.parse(result.calls[0]!.output!)).toEqual({candidateId:2,sequence:2});
      need(await app.close());
      const db=new Database(paths.databaseFile,{readonly:true});
      try {
        expect(db.query('SELECT count(*) n FROM invoice_candidates').get()).toEqual({n:2});
        expect(db.query('SELECT accepted_candidate_id accepted FROM jobs').get()).toEqual({accepted:null});
      } finally {db.close();}
    }
    expect(readdirSync(productionRoot)).toEqual([]);
},60000);

test('S73 waits for confirmation before reading the two authorized sources',async()=>{
  const policy='演示制度规定，缺少销售方纳税人识别号时应请经办人提供原件。';
  const invoice='发票 A-001 的销售方纳税人识别号未载明。';
  const question='仅使用《演示制度》和 A-001，说明缺少税号时如何处理。';
  const gap='经办人还没有提供载明税号的原件。';
  let f:Awaited<ReturnType<typeof researchFixture>>;
  f=await researchFixture(async (_wire,i)=>{
    const {researchId,sourcePolicy}=f.task;
    const local={artifactId:sourcePolicy.artifactIds[0]!,documentId:null};
    const parsed={artifactId:null,documentId:sourcePolicy.documentIds[0]!};
    if(i===1) return {tool:'save_research_plan',id:'plan',args:{...researchPlan,question,sourcePolicy,
      scope:'仅核对隔离样本',dimensions:[{id:'invoice',title:'核对税号',questions:[
        {id:'tax',question,evidenceNeeded:['制度和票面信息']}]}],steps:[
          {id:'policy',questionIds:['tax'],tool:'read_research_local',input:local},
          {id:'invoice',questionIds:['tax'],tool:'read_research_local',input:parsed}]}};
    if(i===2) return {text:'查制度，再对照票面。请确认计划。'};
    if(i===3) return {tool:'read_research_local',id:'policy',args:{...local,stepId:'policy'}};
    if(i===4) return {tool:'read_research_local',id:'invoice',args:{...parsed,stepId:'invoice'}};
    const planId=need(await f.app.queryResearchTask(researchId)).currentPlanId!;
    if(i===5 || i===6){
      const tool=f.requests[i-2]!.messages.filter(m=>m.role==='tool').at(-1);
      const read=JSON.parse(String(tool?.content));
      const quote=i===5?policy:invoice;
      expect(read.evidenceRef.locator.quote).toContain(quote);
      return {tool:'save_research_claim',id:'claim-'+i,args:{questionId:'tax',text:quote,dependencies:[],
        evidence:[{relation:'supports',ref:read.evidenceRef}],
        verification:{status:'supported',reasons:['逐字核对已授权来源。']}}};
    }
    if(i===7){
      const claims=need(await f.app.listResearchClaims({researchId,planId})).items;
      const answer=claims.map(claim=>citedSentence(claim.text,[claim.claimId]));
      if(answer.length!==2)throw Error('missing claim');
      answer.push(citedSentence('应向经办人补要原件。',claims.map(c=>c.claimId)));
      return {tool:'save_research_report',id:'report',args:{formatVersion:3,answer,
        sections:[{title:'依据',sentences:answer.slice(0,2)}],completeness:'partial',conflicts:[],limitations:[gap],
        unresolvedQuestions:[gap],coverage:[{questionId:'tax',claimIds:claims.map(c=>c.claimId),status:'gap',reason:gap}]}};
    }
    return {text:'请核对已保存的报告和未决项。'};
  },undefined,{material:policy,parsedDocument:invoice});
  const ref={kind:'skill' as const,id:skillSamples.S73,version:'v6'};
  const root=mkdtempSync(join(tmpdir(),'flowmate-research-trial-'));
  const ownerRoot=mkdtempSync(join(tmpdir(),'flowmate-research-owner-'));
  const receipts=need(openTestDatabase(need(resolveProductPaths(root))));
  deferCleanup(()=>receipts.close());
  const actor={orgId:'org',userId:'caller',roles:['finance']};
  const {route}=createSkillTrials({app:f.app,root:f.paths.root,productionRoot:ownerRoot,receipts,
    permits:(_user,skill)=>skill.id===ref.id && skill.version===ref.version,async prepare(){return f.request(1);}},'business');
  const url='http://localhost/api/v1/skills/deep-research/trials';
  const response=await route(new Request(url,{method:'POST',headers:{'Content-Type':'application/json','Idempotency-Key':'plan'},
    body:JSON.stringify({version:ref.version,sample:'S73',input:question})}),actor);
  expect(response.status).toBe(202);
  const {runId}=await response.json();
  await waitFor(async()=>!!need(await f.app.queryRun(runId)).endedAt,30000);
  expect(await (await route(new Request(url+'/'+runId),actor)).json()).toMatchObject({state:'done',
    calls:[{tool:'save_research_plan',state:'done'}]});
  const researchId=f.task.researchId;
  expect(need(await f.app.queryResearchTask(researchId)).status).toBe('awaiting_confirmation');
  expect(need(await f.app.listResearchSources({researchId})).items).toHaveLength(0);
  expect(need(await f.app.queryRunResources({sessionId:f.session.sessionId,runId})).frozen?.selectedSkills).toContainEqual(ref);
  const planId=need(await f.app.queryResearchTask(researchId)).currentPlanId!;
  const plan=need(await f.app.queryResearchPlan({researchId,planId}));
  expect(plan.body.steps).toHaveLength(2);
  const execution=await f.run({...f.request(2,{researchId,phase:'researching',plan:{planId,revision:plan.revision}}),requiredSkill:ref});
  const task=need(await f.app.queryResearchTask(researchId));
  expect(execution.terminal.result.ok).toBe(true);
  expect(task.currentReportId).not.toBeNull();
  const report=need(await f.app.queryResearchReport({researchId,reportId:task.currentReportId!}));
  expect(report.cited?.answer).toHaveLength(3);
  expect(report.unresolvedQuestions).toHaveLength(1);
  expect(need(await f.app.listResearchSources({researchId})).items).toHaveLength(2);
},60000);
