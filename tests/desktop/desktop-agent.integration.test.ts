import { expect, test } from 'bun:test';
import { buildSync } from 'esbuild';
import { chromium } from 'playwright';
import { INVOICE_REVIEW_TOOL_NAMES, PersonalAgentConfigurationSchema } from '@flowmate/contracts';
import { DurableInvoiceGovernor } from '../../packages/core/src/personal-agent/admission.ts';
import { invoiceWorkToolsFixture } from '../support/invoice-work-tools.ts';
import { openTestDatabase } from '../support/database.ts';

test('the original invoice budget survives reopening after six reservations', async () => {
  const configuration = PersonalAgentConfigurationSchema.parse({
    modelId:'controlled', thinkingLevel:'off', tools:INVOICE_REVIEW_TOOL_NAMES,
    resources:{prompt:null,enabledSkills:[]}, extensions:{enabledExtensions:[]}, workingDirectory:null,preferences:'',
  });
  const sample = await invoiceWorkToolsFixture({configuration});
  const { workId, sessionId } = sample.created;
  const now = () => '2026-10-29T00:00:00.000Z';
  const original = new DurableInvoiceGovernor(sample.database, now, () => false);
  try {
    expect(await original.remainingBudget(workId)).toMatchObject({ok:true,data:{modelCalls:16}});
    for (let i = 0; i < 6; i++) {
      expect(await original.reserveModelRequest({workId,sessionId,attemptId:sample.attemptId})).toMatchObject({ok:true});
    }
  } finally { await sample.database.close(); }
  const started = performance.now();
  const reopened = openTestDatabase(sample.paths);
  if (!reopened.ok) throw Error(reopened.error.code);
  try {
    const recovered = new DurableInvoiceGovernor(reopened.data, now, () => false);
    expect(await recovered.remainingBudget(workId)).toMatchObject({ok:true,data:{modelCalls:10}});
    console.log('Recovered remaining model budget in ms', Math.round(performance.now() - started));
  } finally { await reopened.data.close(); }
});

test('recovery drops stale selections and resumes only the original resource and delivery', async () => {
  const files = buildSync({
    bundle:true, write:false, outdir:'out', platform:'browser', jsx:'automatic',
    define:{'process.env.NODE_ENV':'"production"'}, stdin:{resolveDir:process.cwd(),loader:'tsx',contents:`
      import {createRoot} from 'react-dom/client';
      import {RecoverySelector} from './apps/desktop/renderer/src/pa-recovery/recovery-selector.tsx';
      import {ResourceTransfer} from './apps/desktop/renderer/src/pa-resource-transfer/resource-transfer.tsx';
      import {DeliveryReceipt} from './apps/desktop/renderer/src/pa-delivery/delivery-receipt.tsx';
      import {CloudQueuePanel} from './apps/desktop/renderer/src/cloud-queue.tsx';
      import {saveCloudQueueControl} from './apps/desktop/renderer/src/cloud-queue-state.ts';
      import {CLOUD_RESOURCE_CHUNK_BYTES as chunk} from '@flowmate/contracts';
      const workspaceId=crypto.randomUUID(),uploadId=crypto.randomUUID(),instanceId='original';
      const original={workspaceId,uploadId,ref:{kind:'prompt',id:'invoice',version:'v3'}};
      const root=createRoot(document.querySelector('main'));
      const data=window.sample={attemptId:3,native:'ready',state:'resumable',phase:2,writes:0,retries:0,reads:0};
      async function control(c){
        if(c.type==='pa.describe')return {protocol:'pa/1',storageFormat:2,instanceId,workspaceId};
        if(c.type==='pa.status')return {previousShutdown:'clean',epoch:1,controlRevision:7,execution:'ON',
          stores:{native:data.native,business:'ready',materials:'ready'},pendingEffects:0};
        if(c.type==='pa.reconcile')return {items:[{workId:41,attemptId:data.attemptId,revision:1,state:data.state,pendingEffects:0}]};
        data.writes++;throw Error('unexpected dispatch');
      }
      const address={workId:41,sessionId:12,attemptId:3};
      saveCloudQueueControl(localStorage,workspaceId,{...address,controlRequestId:'batch-07',expectedVersion:2,
        action:{kind:'cancel',submissionId:7}});
      window.flowmate={cloudDesktop:{request:async({command})=>{
        if(command.type==='cloud_queue_read')return {ok:true,data:{...command.input,version:2,items:[]}};
        if(command.type==='cloud_queue_query_control')return {ok:true,data:null};
        data.writes++;throw Error('unexpected queue write');
      }}};
      const connection={workspaceId,target:{host:'example.invalid',port:22,username:'tester'}};
      const item={requestId:'phase',nativeSubmissionId:17,itemId:7,attempts:8,nextAt:null,nativeStatus:'done',
        state:'blocked',blockedReason:'retry_limit'};
      const generation=crypto.randomUUID();
      const port={current:()=>connection,canDeliver:()=>true,async retry(){data.retries++;throw Error('lost')},
        async read(){data.reads++;return {...address,runtimeGeneration:generation,observationRevision:4,
          native:{conversationId:11,tasks:[],moreTasks:false,submissions:[],moreSubmissions:false},wake:null,
          results:{nextAfterSubmissionId:null,items:[data.retries?{...item,state:'delivered',blockedReason:undefined}:item]}}}};
      const files=[{path:'prompt.md',bytes:80},{path:'references/notes.txt',bytes:chunk*2},{path:'references/end.txt',bytes:120}];
      const status=async()=>({workspaceId,uploadId,status:data.phase===4?'completed':'receiving',
        receipt:data.phase===4?original:null,files:files.map(({path,bytes},i)=>({
          path:data.wrong && i===2?'references/other.txt':path,offset:data.phase===4?bytes:[80,chunk,0][i]}))});
      window.mount=(version='v3')=>root.render(<>
        <RecoverySelector mode="self-hosted" connection="one" workspaceId={workspaceId} instanceId={instanceId}
          workIds={[41]} device="ready" control={control} details={{41:{stage:'批次 07'}}}/>
        <ResourceTransfer workspaceId={workspaceId} uploadId={uploadId} refValue={{...original.ref,version}}
          files={files} status={status} resumeUpload={async()=>{data.phase=4;return {ok:true,data:original}}}/>
        <DeliveryReceipt port={port} target={{item,connection,address,generation,revision:4}}/>
        <CloudQueuePanel workspaceId={workspaceId} owner={{...address,attemptId:data.attemptId}} refreshSignal={1}/>
      </>);
      window.mount();
    `},
  }).outputFiles;
  const browser = await chromium.launch({channel:'chrome'});
  try {
    const page = await browser.newPage({viewport:{width:1024,height:820}});
    page.setDefaultTimeout(5000);
    await page.route('https://recovery.invalid/', route => route.fulfill({contentType:'text/html',body:'<main></main>'}));
    await page.goto('https://recovery.invalid/');
    for (const file of files) {
      if (file.path.endsWith('.css')) await page.addStyleTag({content:file.text});
      else await page.addScriptTag({content:file.text});
    }
    const button = (name:string) => page.getByRole('button',{name,exact:true});
    const select = page.getByLabel('选择 W41');
    const refresh = async (change:Record<string,unknown>) => {
      await page.evaluate(value=>Object.assign(Reflect.get(window,'sample'),value),change);
      await button('刷新状态').click();
      await page.getByText('刷新不会恢复执行。').waitFor();
    };
    await select.check();
    await button('检查队列操作回执').click();
    await button('重试原队列操作').waitFor();
    await refresh({attemptId:4});
    await page.evaluate(()=>Reflect.get(window,'mount')());
    await button('重试原队列操作').waitFor({state:'hidden'});
    await button('检查队列操作回执').click();
    await page.getByText(/请回到原事项和尝试/).waitFor();
    expect(await button('重试原队列操作').count()).toBe(0);
    expect(await select.isChecked()).toBe(false);
    await select.check();
    await refresh({native:'blocked'});
    expect(await select.isDisabled()).toBe(true);
    expect(await button('继续所选事项').isDisabled()).toBe(true);
    await refresh({native:'ready',state:'expired'});
    expect(await select.isDisabled()).toBe(true);
    await refresh({state:'resumable'});
    expect(await select.isChecked()).toBe(false);
    await page.getByText('已确认 2 / 4 分块').waitFor();
    await page.evaluate(()=>Reflect.get(window,'sample').wrong=true);
    await button('核对进度').click();
    await page.getByText(/结果待查，请先核对原传输/).waitFor();
    expect(await button('续传原版本').isDisabled()).toBe(true);
    await page.evaluate(()=>Reflect.get(window,'sample').wrong=false);
    await button('核对进度').click();
    await button('续传原版本').click();
    await page.getByText('已确认 4 / 4 分块').waitFor();
    expect(await button('续传原版本').count()).toBe(0);
    await page.evaluate(()=>Reflect.get(window,'mount')('v4'));
    await page.getByText(/结果待查，请先核对原传输/).waitFor();
    expect(await button('续传原版本').isDisabled()).toBe(true);
    await button('重试送达原结果').click();
    await page.getByText(/原投递已查回/).waitFor();
    expect(await button('重试送达原结果').count()).toBe(0);
    expect(await page.evaluate(()=>Reflect.get(window,'sample'))).toMatchObject({writes:0,retries:1,reads:2});
    await page.evaluate(()=>window.dispatchEvent(new Event('flowmate:session-change')));
    await page.getByText('当前资源不可访问。').waitFor();
  } finally { await browser.close(); }
}, 30000);
