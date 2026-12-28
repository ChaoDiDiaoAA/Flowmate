import { _electron as electron, type Page } from 'playwright';
import { expect, test } from '@playwright/test';
import { join, resolve } from 'node:path';
import { readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { cleanupResources, closeDesktopFixture, createHttpProvider, installReadGate, mkdtemp } from '../support/resources.ts';
import { supportedResearchReviewResponse } from '../support/research.ts';

test.afterEach(cleanupResources);
const root = resolve(import.meta.dirname, '../..');
function environment(userData: string) {
  const env: Record<string, string> = { FLOWMATE_TEST_MODE: '1', FLOWMATE_TEST_USER_DATA_ROOT: userData };
  for (const key of ['PATH', 'Path', 'SystemRoot', 'SYSTEMROOT', 'SystemDrive', 'COMSPEC', 'PATHEXT', 'TEMP', 'TMP', 'WINDIR', 'USERPROFILE', 'HOME', 'LOCALAPPDATA', 'APPDATA'])
    if (process.env[key]) env[key] = process.env[key]!;
  return env;
}

async function selectSavedResearch(page: Page, title: string) {
  const research = page.getByRole('region', { name: '研究列表', exact: true });
  const detail = page.getByRole('region', { name: '研究详情', exact: true });
  if (await detail.getByRole('heading', { name: title, exact: true }).isVisible()) return;
  await expect(research).toBeVisible();
  await research.getByRole('button', { name: title }).first().click();
}

test('research browsing keeps two research drafts and the ordinary conversation independent', async () => {
  test.setTimeout(60_000);
  const userData = await mkdtemp(join(tmpdir(), 'flowmate-research-browse-'));
  const app = await electron.launch({ executablePath: join(root, 'node_modules/electron/dist/electron.exe'),
    args: [join(root, 'out/main/index.js')], env: environment(userData), timeout: 30_000 });
  let failure: Error | undefined;
  try {
    const page = await app.firstWindow();
    const composer = page.getByRole('textbox', { name: '消息输入框', exact: true });
    await page.getByRole('button', { name: '新建对话', exact: true }).click();
    await page.getByRole('dialog', { name: '新建对话' }).getByRole('button', { name: '创建并打开' }).click();
    await composer.fill('普通会话草稿');
    await expect.poll(() => page.evaluate(() => window.flowmate.readWorkspace())).toMatchObject({
      ok: true, data: { sessionId: expect.any(Number) },
    });
    const expected = await page.evaluate(() => window.flowmate.readWorkspace());
    const nav = page.getByRole('navigation', { name: '工作区导航', exact: true });
    await nav.getByRole('button', { name: '深度研究', exact: true }).click();
    async function create(title: string) {
      await page.getByRole('button', { name: '新建研究', exact: true }).click();
      await page.getByRole('textbox', { name: '研究问题', exact: true }).fill(title);
      await page.getByRole('button', { name: '创建研究', exact: true }).click();
      await expect(page.getByRole('region', { name: '研究跟进', exact: true })).toContainText(title);
      await expect(composer).toBeHidden();
    }
    await create('研究 A 的问题');
    await page.getByRole('button', { name: '研究会话', exact: true }).click();
    await expect(composer).toHaveValue('研究 A 的问题');
    await composer.fill('研究 A 的待发草稿');
    await create('研究 B 的问题');
    await page.getByRole('button', { name: '研究会话', exact: true }).click();
    await expect(composer).toHaveValue('研究 B 的问题');
    await composer.fill('研究 B 的待发草稿');
    await page.getByRole('button', { name: '返回研究列表', exact: true }).click();
    await installReadGate(app, userData);
    await app.evaluate(() => Reflect.get(globalThis, 'contextReadGate').hold(1, 'query_research_task'));
    await selectSavedResearch(page, '研究 B 的问题');
    await expect.poll(() => app.evaluate(() => Reflect.get(globalThis, 'contextReadGate').held.length)).toBe(1);
    await page.getByRole('button', { name: '返回研究列表', exact: true }).click();
    await selectSavedResearch(page, '研究 A 的问题');
    await expect(page.getByRole('region', { name: '研究跟进', exact: true })).toContainText('研究 A 的问题');
    await app.evaluate(() => Reflect.get(globalThis, 'contextReadGate').release(0));
    await expect(page.getByRole('region', { name: '研究跟进', exact: true })).not.toContainText('研究 B 的问题');
    expect(await page.evaluate(() => window.flowmate.readWorkspace())).toEqual(expected);
    await page.getByRole('button', { name: '研究会话', exact: true }).click();
    await expect(composer).toHaveValue('研究 A 的待发草稿');
    await page.getByRole('combobox', { name: '研究任务', exact: true }).selectOption({ label: '研究 B 的问题' });
    await expect(page.getByRole('region', { name: '研究跟进', exact: true })).toContainText('研究 B 的问题');
    await expect(composer).toBeHidden();
    await page.getByRole('button', { name: '研究会话', exact: true }).click();
    await expect(composer).toHaveValue('研究 B 的待发草稿');
    await nav.getByRole('button', { name: '原件工作台', exact: true }).click();
    await expect(composer).toHaveValue('普通会话草稿');
    expect(await page.evaluate(() => window.flowmate.readWorkspace())).toEqual(expected);
    const tasks = await page.evaluate(() => window.flowmate.listResearchTasks());
    expect(tasks).toMatchObject({ ok: true, data: { items: [{ currentRunId: null }, { currentRunId: null }] } });
    const linked = page.locator('.sidebar-chat').filter({ hasText: '研究 B 的问题' });
    const linkedSessionId = await linked.getAttribute('data-session-id');
    await nav.getByRole('button', { name: '工作区', exact: true }).click();
    await page.locator(`.chat-directory-row[data-session-id="${linkedSessionId}"] .chat-directory-open`).click();
    await page.getByRole('button', { name: '打开关联研究', exact: true }).click();
    await expect(page.getByRole('region', { name: '研究跟进', exact: true })).toContainText('研究 B 的问题');
    await expect(composer).toBeHidden();
    expect(await page.evaluate(() => window.flowmate.readWorkspace())).toEqual(expected);
  } catch (error) { failure = error as Error; throw error; }
  finally {
    await app.evaluate(() => Reflect.get(globalThis, 'contextReadGate')?.restore()).catch(() => {});
    await closeDesktopFixture(app, userData, failure);
  }
});

test('desktop web search defaults off and an enabled task can turn it off after the Host key is removed', async () => {
  test.setTimeout(60000);
  const userData = await mkdtemp(join(tmpdir(), 'flowmate-research-web-ui-'));
  const launch = (env: Record<string, string>) => electron.launch({ executablePath: join(root, 'node_modules/electron/dist/electron.exe'),
    args: [join(root, 'out/main/index.js')], env, timeout: 30000 });
  let app: Awaited<ReturnType<typeof electron.launch>> | null = null;
  try {
    app = await launch({ ...environment(userData), FLOWMATE_TAVILY_API_KEY: 'synthetic-tavily-desktop-key' });
    let page = await app.firstWindow();
    await page.getByTestId('workspace-sidebar').getByRole('button', { name: '深度研究', exact: true }).click();
    await page.getByRole('button', { name: '新建研究', exact: true }).click();
    const web = page.getByRole('switch', { name: '网页搜索' });
    await expect(web).toBeEnabled();
    await expect(web).not.toBeChecked();
    await web.check();
    await web.uncheck();
    await expect(web).not.toBeChecked();
    await web.check();
    await page.getByLabel('研究问题', { exact: true }).fill('Find current deployment costs');
    await page.getByLabel('导入文本或 Markdown', { exact: true }).setInputFiles({
      name: 'local-policy.md', mimeType: 'text/markdown', buffer: Buffer.from('The selected local policy defines the deployment scope.'),
    });
    await expect(page.getByLabel('local-policy.md', { exact: false })).toBeChecked();
    await page.getByRole('button', { name: '创建研究', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Find current deployment costs', exact: true })).toBeVisible();
    await expect(page.getByRole('region', { name: '研究跟进', exact: true })).toContainText('Find current deployment costs');
    await expect(page.getByRole('textbox', { name: '消息输入框', exact: true })).toBeHidden();
    const before = await page.evaluate(() => window.flowmate.listResearchTasks());
    expect(before).toMatchObject({ ok: true, data: { items: [{ sourcePolicy: { web: true, artifactIds: [expect.any(Number)] } }] } });
    if (!before.ok) throw Error(before.error.code);
    const original = before.data.items[0]!;
    const toggle = page.getByRole('switch', { name: '网页搜索', exact: true });
    await expect(toggle).toBeChecked();
    await toggle.click();
    await expect(toggle).not.toBeChecked();
    expect(await page.evaluate(() => window.flowmate.listResearchTasks())).toMatchObject({ ok: true,
      data: { items: [{ researchId: original.researchId, sessionId: original.sessionId,
        sourcePolicy: { ...original.sourcePolicy, web: false }, currentRunId: null, currentPlanId: null }] } });
    await toggle.click();
    await expect(toggle).toBeChecked();
    expect(await page.evaluate(() => window.flowmate.listResearchTasks())).toMatchObject({ ok: true,
      data: { items: [{ researchId: original.researchId, sourcePolicy: original.sourcePolicy }] } });
    await page.getByRole('button', { name: '新建研究', exact: true }).click();
    await expect(web).not.toBeChecked();
    await page.getByRole('button', { name: '取消', exact: true }).click();
    await closeDesktopFixture(app, userData); app = null;
    app = await launch(environment(userData)); page = await app.firstWindow();
    await page.getByTestId('workspace-sidebar').getByRole('button', { name: '深度研究', exact: true }).click();
    const restoredToggle = page.getByRole('switch', { name: '网页搜索', exact: true });
    await expect(page.getByText('网页搜索尚未配置', { exact: false })).toBeVisible();
    await expect(restoredToggle).toBeChecked();
    await expect(restoredToggle).toBeEnabled();
    await restoredToggle.click();
    await expect(restoredToggle).not.toBeChecked();
    await expect(restoredToggle).toBeDisabled();
    expect(await page.evaluate(id => window.flowmate.queryResearchTask(id), original.researchId)).toMatchObject({ ok: true, data: {
      researchId: original.researchId, sessionId: original.sessionId, sourcePolicy: { ...original.sourcePolicy, web: false },
      currentRunId: null, currentPlanId: null,
    } });
  } finally { if (app) await closeDesktopFixture(app, userData); }
});

async function prepareLocalResearch(page:Page,port:number,count:number){
    await page.getByTestId('workspace-sidebar').getByRole('button', { name: '深度研究', exact: true }).waitFor({ timeout: 20000 });
    const created = await page.evaluate(async ({baseUrl,count}) => {
      const state = await window.flowmate.getState(); if (!state.ok) throw Error(state.error.code);
      const saved = await window.flowmate.saveSettings({ ...state.data.settings, models: [{ id: 'checkpoint-ui', credentialRef: '00000000000000000000000000000031',
        name: 'Checkpoint fixture', kind: 'custom', providerId: null, baseUrl: `${baseUrl}/v1`, model: 'checkpoint-ui', api: 'openai-completions',
        contextWindow: 64000, maxTokens: 4096, reasoning: false }], defaultModelId: 'checkpoint-ui' }, { modelId: 'checkpoint-ui', apiKey: 'synthetic-checkpoint-key' });
      if (!saved.ok) throw Error(saved.error.code);
      const artifactIds:number[]=[];
      for(let i=0;i<count;i++){
        const material=await window.flowmate.importResearchMaterial({title:'Checkpoint policy '+i+'.md',format:'markdown',text:'Policy '+i+' requires local execution.'});
        if(!material.ok)throw Error(material.error.code);
        artifactIds.push(material.data.artifactId);
      }
      const session = await window.flowmate.createSession({ title: 'Checkpoint research' }); if (!session.ok) throw Error(session.error.code);
      const task = await window.flowmate.createResearchTask({ sessionId: session.data.sessionId, title: 'Checkpoint research',
        sourcePolicy: { web: false, domains: [], artifactIds, documentIds: [] } });
      if (!task.ok) throw Error(task.error.code);
      return { task: task.data, artifactIds };
    }, {baseUrl:'http://127.0.0.1:'+port,count});
    await page.getByTestId('workspace-sidebar').getByRole('button', { name: '深度研究', exact: true }).click();
    await selectSavedResearch(page, 'Checkpoint research');
    await page.getByRole('button', { name: '研究会话', exact: true }).click();
    await page.getByRole('textbox', { name: '消息输入框', exact: true }).fill('Plan the selected local policy research.');
    return created;
}

test('a revised plan resumes only the third source after an explicit stop', async ({},testInfo) => {
  test.setTimeout(65000);
  const userData=await mkdtemp(join(tmpdir(),'flowmate-resume-third-'));
  let requests=0;
  let ids:number[]=[];
  const held=Promise.withResolvers<void>();
  const provider=await createHttpProvider(async request=>{
    expect(request.headers.get('authorization')).toBe('Bearer synthetic-checkpoint-key');
    const step=++requests;
    // Hold the third model turn after the first two source receipts have been saved.
    if(step===7)await held.promise;
    const sourceIndex=step===5?0:step===6?1:step===8?2:-1;
    const tool=step===1||step===3?{name:'save_research_plan',args:{
      question:'Which policies apply?',scope:step===1?'Local documents.':'Review three local documents in sequence.',
      dimensions:[{id:'policy',title:'Policy',questions:[{id:'local',question:'What do these policies require?',evidenceNeeded:['Selected policies']}]}],
      sourcePolicy:{web:false,domains:[],artifactIds:ids,documentIds:[]},stopConditions:['All three policies are available.'],
      execution:{budget:{maxModelCalls:12,maxToolCalls:16,toolTimeoutMs:10000},timeoutMs:60000,stopGraceMs:5000},
      steps:ids.map((artifactId,index)=>({id:'read-'+index,questionIds:['local'],tool:'read_research_local',input:{artifactId,documentId:null}}))
    }}:sourceIndex>=0?{name:'read_research_local',args:{artifactId:ids[sourceIndex],documentId:null,stepId:'read-'+sourceIndex}}:null;
    const delta=tool?{role:'assistant',tool_calls:[{index:0,id:'local-'+step,type:'function',function:{name:tool.name,arguments:JSON.stringify(tool.args)}}]}:
      {role:'assistant',content:'Review the saved sources.'};
    const event=(delta:object,finish_reason:string|null)=>'data: '+JSON.stringify({choices:[{index:0,delta,finish_reason}]})+'\n\n';
    return new Response(event(delta,null)+event({},tool?'tool_calls':'stop')+'data: [DONE]\n\n',{headers:{'content-type':'text/event-stream'}});
  });
  let app:Awaited<ReturnType<typeof electron.launch>>|undefined;
  try{
    app=await electron.launch({executablePath:join(root,'node_modules/electron/dist/electron.exe'),
      args:[join(root,'out/main/index.js')],env:environment(userData)});
    const page=await app.firstWindow();
    page.setDefaultTimeout(10000);
    const created=await prepareLocalResearch(page,provider.port,3);
    ids=created.artifactIds;
    const button=(name:string)=>page.getByRole('button',{name,exact:true});
    const sources=async()=>page.evaluate(async researchId=>{
      const reply=await window.flowmate.listResearchSources({researchId});
      if(!reply.ok)throw Error(reply.error.code);
      return reply.data.items.map(row=>({id:row.sourceSnapshotId,artifactId:row.artifactId}));
    },created.task.researchId);
    await button('发送').click();
    await expect(button('确认并开始')).toBeEnabled();
    await page.getByLabel('计划修改',{exact:true}).fill('Review the three documents in sequence.');
    await button('修改计划').click();
    await expect(page.getByText(/调整步骤顺序 · 计划版本 2/)).toBeVisible({timeout:10000});
    await button('确认并开始').click();
    await expect.poll(()=>requests,{timeout:15000}).toBe(7);
    const first=await sources();
    expect(first.map(row=>row.artifactId).sort()).toEqual(ids.slice(0,2).sort());
    await button('停止研究').first().click();
    await expect(button('继续研究')).toBeEnabled({timeout:12000});
    await expect(page.getByText('已提交停止请求，正在等待确认。',{exact:true})).toHaveCount(0);
    held.resolve();
    expect(requests).toBe(7);
    await page.screenshot({path:testInfo.outputPath('stopped-two-sources.png')});
    await button('继续研究').click();
    await expect.poll(()=>requests,{timeout:12000}).toBe(9);
    const completed=await sources();
    expect(completed).toHaveLength(3);
    expect(completed).toEqual(expect.arrayContaining(first));
    expect(completed.map(row=>row.artifactId).sort()).toEqual([...ids].sort());
  }finally{
    held.resolve();
    try{if(app)await closeDesktopFixture(app,userData)}finally{await provider.stop()}
  }
});

test('research restores unfinished steps after relaunch and acquires them only after Continue', async () => {
  test.setTimeout(90000);
  const userData = await mkdtemp(join(tmpdir(), 'flowmate-research-checkpoint-ui-'));
  let requests = 0, artifactId = 0;
  const policy = () => ({ web: false, domains: [], artifactIds: [artifactId], documentIds: [] });
  const provider = await createHttpProvider(async request => {
    expect(request.headers.get('authorization')).toBe('Bearer synthetic-checkpoint-key');
    const index = ++requests;
    const execution = { budget: { maxModelCalls: 8, maxToolCalls: 16, toolTimeoutMs: 10000 }, timeoutMs: 60000, stopGraceMs: 5000 };
    const tool = index === 1 ? { name: 'save_research_plan', args: { question: 'Restore the local policy research.', scope: 'Selected local policy only.',
      dimensions: [{ id: 'policy', title: 'Policy', questions: [{ id: 'local', question: 'What does the policy require?', evidenceNeeded: ['Selected policy'] }] }],
      sourcePolicy: policy(), stopConditions: ['Policy is cited or an explicit gap is saved.'], execution,
      steps: [{ id: 'policy-source', questionIds: ['local'], tool: 'read_research_local', input: { artifactId, documentId: null } }] } }
      : index === 3 || index === 6 ? { name: 'read_research_local', args: { artifactId, documentId: null, stepId: index === 3 ? 'wrong-step' : 'policy-source' } }
      : index === 4 ? { name: 'save_research_report', args: { formatVersion: 3, answer: [], completeness: 'partial',
        sections: [], conflicts: [],
        limitations: ['Acquisition was rejected because it used the wrong step.'], unresolvedQuestions: ['What does the policy require?'],
        coverage: [{ questionId: 'local', claimIds: [], status: 'gap', reason: 'Acquire the confirmed source step.' }] } } : null;
    const chunk = (delta: object, finish_reason: string | null) => `data: ${JSON.stringify({ choices: [{ index: 0, delta, finish_reason }] })}\n\n`;
    const delta = tool ? { role: 'assistant', tool_calls: [{ index: 0, id: `checkpoint-${index}`, type: 'function', function: { name: tool.name, arguments: JSON.stringify(tool.args) } }] }
      : { role: 'assistant', content: 'Saved checkpoint. Continue explicitly when ready.' };
    return new Response(chunk(delta, null) + chunk({}, tool ? 'tool_calls' : 'stop') + 'data: [DONE]\n\n', { headers: { 'content-type': 'text/event-stream' } });
  });
  let app: Awaited<ReturnType<typeof electron.launch>> | null = null;
  try {
    const launch = () => electron.launch({ executablePath: join(root, 'node_modules/electron/dist/electron.exe'),
      args: [join(root, 'out/main/index.js')], env: environment(userData), timeout: 30000 });
    app = await launch(); let page = await app.firstWindow();
    const created=await prepareLocalResearch(page,provider.port,1);
    artifactId=created.artifactIds[0]!;
    await page.getByRole('button', { name: '发送', exact: true }).click();
    await page.getByRole('button', { name: '确认并开始', exact: true }).click();
    await expect(page.getByRole('button', { name: '继续研究', exact: true })).toBeEnabled();
    await expect.poll(() => requests).toBe(5);
    const reports = await page.evaluate(researchId => window.flowmate.listResearchReports({ researchId }), created.task.researchId);
    expect(reports).toMatchObject({ ok: true, data: { items: [{ completeness: 'partial',
      semanticReview: { status: 'no_findings', sentences: [] } }] } });
    const count = requests;
    await closeDesktopFixture(app, userData); app = null;
    app = await launch(); page = await app.firstWindow();
    await installReadGate(app, userData);
    await app.evaluate(() => Reflect.get(globalThis, 'contextReadGate').hold(1, 'query_research_task'));
    await page.reload();
    await expect.poll(() => app!.evaluate(() => Reflect.get(globalThis, 'contextReadGate').held.length)).toBe(1);
    await page.getByRole('button', { name: '工作区', exact: true }).click();
    await page.getByRole('button', { name: '新建对话', exact: true }).click();
    await page.getByRole('dialog', { name: '新建对话' }).getByRole('button', { name: '创建并打开' }).click();
    const independentDraft = 'Keep this new conversation independent of restored research.';
    await page.getByRole('textbox', { name: '消息输入框', exact: true }).fill(independentDraft);
    await app.evaluate(() => Reflect.get(globalThis, 'contextReadGate').release(0));
    await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('flowmate.workspace-focus.v1') ?? '{}').page)).toBe('conversation');
    await expect(page.getByRole('textbox', { name: '消息输入框', exact: true })).toHaveValue(independentDraft);
    await app.evaluate(() => Reflect.get(globalThis, 'contextReadGate').restore());
    await page.getByTestId('workspace-sidebar').getByRole('button', { name: '深度研究', exact: true }).click();
    await selectSavedResearch(page, 'Checkpoint research');
    await expect(page.getByRole('heading', { name: '深度研究', exact: true })).toBeVisible({ timeout: 20000 });
    const resume = page.getByRole('button', { name: '继续研究', exact: true });
    await expect(resume).toBeEnabled({ timeout: 20000 });
    expect(requests).toBe(count);
    await resume.click();
    await page.getByRole('tab', { name: '计划', exact: true }).click();
    await expect(page.getByRole('region', { name: '研究进度', exact: true })).toContainText('已取得 1 项资料，共 1 项');
    await expect.poll(() => requests).toBe(7);
    const sources = await page.evaluate(id => window.flowmate.listResearchSources({ researchId: id }), created.task.researchId);
    expect(sources).toMatchObject({ ok: true, data: { items: [expect.objectContaining({ artifactId })] } });
    await installReadGate(app, userData);
    await app.evaluate(() => Reflect.get(globalThis, 'contextReadGate').fail(1, 'restore_workspace'));
    await page.reload();
    await expect(page.getByRole('tab', { name: '报告', exact: true })).toHaveAttribute('aria-selected', 'true');
    await page.getByRole('tab', { name: '计划', exact: true }).click();
    await expect(page.getByRole('region', { name: '研究进度', exact: true })).toContainText('已取得 1 项资料，共 1 项', { timeout: 20000 });
    expect(requests).toBe(7);
    await app.evaluate(() => Reflect.get(globalThis, 'contextReadGate').restore());
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.evaluate(missingId => localStorage.setItem('flowmate.workspace-focus.v1', JSON.stringify({ page: 'research', researchId: missingId })), created.task.researchId + 1);
    await page.reload();
    const researchPage = page.getByRole('region', { name: '深度研究工作区', exact: true });
    await expect(researchPage.getByRole('alert')).toHaveText('上次的研究已不可用，请选择其他研究。');
    await expect(page.getByRole('region', { name: '研究跟进', exact: true })).toBeVisible();
    await selectSavedResearch(page, 'Checkpoint research');
    await expect(researchPage.getByRole('heading', { name: 'Checkpoint research', exact: true })).toBeVisible();
    await expect(researchPage.getByText('上次的研究已不可用，请选择其他研究。')).toHaveCount(0);
    expect(requests).toBe(7);
  } finally { try { if (app) await closeDesktopFixture(app, userData); } finally { await provider.stop(); } }
});

test('research desktop creates and confirms a plan, reads local evidence, exports and reopens without replay', async ({}, testInfo) => {
  test.setTimeout(90000);
  const userData = await mkdtemp(join(tmpdir(), 'flowmate-p15-ui-'));
  const finding = '部署必须在本地运行。';
  const qualification = '适用于测试环境的部署规范和执行条件。';
  const text = 'Team policy: deployments must run locally.\n' + finding + '\n'
    + (qualification + '\n').repeat(185) + '引用末尾保留。';
  let page!: Page, requests = 0, reviewRequests = 0, holdNext = false, releaseHeld: () => void = () => {};
  const desktopEnvironment = { ...environment(userData), FLOWMATE_TAVILY_API_KEY: 'synthetic-tavily-desktop-key' };
  const provider = await createHttpProvider(async request => {
    expect(request.headers.get('authorization')).toBe('Bearer synthetic-research-model-key');
    const body = await request.json() as { tools?: Array<{ function: { name: string } }>; messages?: Array<{ role: string; content: string }> };
    if (body.messages?.some(message => message.role === 'system' && message.content.includes('independent research evidence reviewer'))) {
      reviewRequests++;
      expect(body.messages.map(message => message.role)).toEqual(['system', 'user']);
      expect(body.tools ?? []).toEqual([]);
      const reviewed = supportedResearchReviewResponse(body.messages[1]!.content);
      const start = text.indexOf(qualification);
      const result = reviewed.sentences ? { ...reviewed, contextFindings: [{ sourceSnapshotId: 1, sentenceIndex: 0,
        kind: 'qualification', locator: { start, end: start + qualification.length, quote: qualification } }] } : reviewed;
      return new Response('data: ' + JSON.stringify({ id: 'p15-ui-review', model: 'research-ui',
        choices: [{ index: 0, delta: { content: JSON.stringify(result) }, finish_reason: null }] })
        + '\n\ndata: ' + JSON.stringify({ choices: [{ index: 0, delta: {}, finish_reason: 'stop' }] }) + '\n\ndata: [DONE]\n\n',
        { headers: { 'content-type': 'text/event-stream' } });
    }
    const index = ++requests;
    if (holdNext) { holdNext = false; await new Promise<void>(resolve => { releaseHeld = resolve; }); }
    let tool: { name: string; arguments: unknown } | null = null;
    if (index === 1 || index === 3) {
      expect(body.tools?.some(item => item.function.name.includes('search_research'))).toBe(false);
      const task = await page.evaluate(async () => { const r = await window.flowmate.listResearchTasks(); if (!r.ok) throw new Error(r.error.code); return r.data.items[0]!; });
      tool = { name: 'save_research_plan', arguments: { question: task.title, scope: 'Use only selected team policy.',
        dimensions: [{ id: 'deployment', title: 'Deployment constraints', questions: [{ id: 'local', question: 'Where must deployment run?', evidenceNeeded: ['Team policy'] }] }],
        sourcePolicy: task.sourcePolicy, stopConditions: ['The deployment constraint has evidence or an explicit gap.'],
        steps: [{ id: 'team-policy', questionIds: ['local'], tool: 'read_research_local', input: { artifactId: task.sourcePolicy.artifactIds[0], documentId: null } }],
        execution: { budget: { maxModelCalls: 8, maxToolCalls: 16, toolTimeoutMs: 10000 }, timeoutMs: 60000, stopGraceMs: 5000 } } };
    } else if (index === 5) {
      const material = await page.evaluate(async () => { const r = await window.flowmate.listResearchMaterials(); if (!r.ok) throw new Error(r.error.code); return r.data.items[0]!; });
      tool = { name: 'read_research_local', arguments: { artifactId: material.artifactId, documentId: null, stepId: 'team-policy' } };
    } else if (index === 6) {
      const facts = await page.evaluate(async () => { const tasks = await window.flowmate.listResearchTasks(); if (!tasks.ok) throw new Error(tasks.error.code); const task = tasks.data.items[0]!;
        const plan = await window.flowmate.queryResearchPlan({ researchId: task.researchId, planId: task.currentPlanId! });
        const sources = await window.flowmate.listResearchSources({ researchId: task.researchId }); if (!plan.ok || !sources.ok) throw new Error('Saved evidence missing');
        return { task, plan: plan.data, source: sources.data.items[0]! }; });
      tool = { name: 'save_research_claim', arguments: { questionId: 'local', text: 'Deployment must run locally.', dependencies: [],
        evidence: [{ relation: 'supports', ref: { researchId: facts.task.researchId, planId: facts.plan.planId, revision: facts.plan.revision,
          runId: facts.source.runId, toolCallId: facts.source.toolCallId, sourceSnapshotId: facts.source.sourceSnapshotId,
          locator: { start: 0, end: text.length, quote: text } } }], verification: { status: 'supported', reasons: ['The selected team policy explicitly requires local deployment.'] } } };
    } else if (index === 7 || index === 9) {
      const claimIds = await page.evaluate(async () => { const tasks = await window.flowmate.listResearchTasks(); if (!tasks.ok) throw new Error(tasks.error.code); const task = tasks.data.items[0]!;
        const claims = await window.flowmate.listResearchClaims({ researchId: task.researchId, planId: task.currentPlanId! }); if (!claims.ok) throw new Error(claims.error.code); return claims.data.items.map(item => item.claimId); });
      const citations = claimIds.map(claimId => ({ claimId, evidenceIndex: 0 }));
      tool = { name: 'save_research_report', arguments: { formatVersion: 3,
        answer: [{ text: index === 9 ? 'Updated report: deployment must run locally.' : 'Deployment must run locally.', citations }],
        sections: [{ title: 'Deployment constraint', sentences: [{ text: finding, citations }] }],
        completeness: index === 9 ? 'partial' : 'full', conflicts: [], limitations: ['Engineering fixture; no product recommendation is validated.'], unresolvedQuestions: [],
        coverage: [{ questionId: 'local', claimIds, status: 'covered', reason: 'The selected policy supports the deployment constraint.' }] } };
    }
    const chunk = (delta: unknown, finish: string | null) => `data: ${JSON.stringify({ id: 'p15-ui', object: 'chat.completion.chunk', choices: [{ index: 0, delta, finish_reason: finish }] })}\n\n`;
    const delta = tool ? { role: 'assistant', tool_calls: [{ index: 0, id: `research-${index}`, type: 'function', function: { name: tool.name, arguments: JSON.stringify(tool.arguments) } }] }
      : { role: 'assistant', content: index === 2 || index === 4 ? 'The plan is saved. Confirm it to investigate.' : index >= 9 ? 'Explicit follow-up completed.' : 'The research report is saved.' };
    return new Response(chunk(delta, null) + chunk({}, tool ? 'tool_calls' : 'stop') + 'data: [DONE]\n\n', { headers: { 'content-type': 'text/event-stream' } });
  });
  let app: Awaited<ReturnType<typeof electron.launch>> | null = null;
  try {
    app = await electron.launch({ executablePath: join(root, 'node_modules/electron/dist/electron.exe'), args: [join(root, 'out/main/index.js')], env: desktopEnvironment, timeout: 30000 });
    page = await app.firstWindow(); await page.getByTestId('workspace-sidebar').getByRole('button', { name: '发票', exact: true }).click(); await page.getByRole('heading', { name: '发票', exact: true }).waitFor({ timeout: 20000 });
    expect(await page.evaluate(async baseUrl => { const state = await window.flowmate.getState(); if (!state.ok) return state;
      return window.flowmate.saveSettings({ ...state.data.settings, models: [{ id: 'research-ui', credentialRef: '00000000000000000000000000000030', name: 'Research fixture', kind: 'custom', providerId: null,
        baseUrl: `${baseUrl}/v1`, model: 'research-ui', api: 'openai-completions', contextWindow: 64000, maxTokens: 4096, reasoning: false }], defaultModelId: 'research-ui' },
      { modelId: 'research-ui', apiKey: 'synthetic-research-model-key' }); }, `http://127.0.0.1:${provider.port}`)).toMatchObject({ ok: true });
    const before = await page.evaluate(() => window.flowmate.readWorkspace());
    await page.getByRole('button', { name: '设置', exact: true }).click();
    await page.getByRole('textbox', { name: '研究偏好', exact: true }).fill('Compare evidence dates and retain conflicting statements.');
    await page.getByRole('button', { name: '保存研究偏好', exact: true }).click();
    await expect(page.getByRole('status')).toContainText('已保存研究偏好');
    await page.getByTestId('workspace-sidebar').getByRole('button', { name: '深度研究', exact: true }).click();
    await expect(page.getByRole('heading', { name: '深度研究', exact: true })).toBeVisible();
    await expect(page.getByText('Search service settings', { exact: true })).toHaveCount(0);
    await expect(page.getByText('还没有研究。点击“新建研究”，写下一个问题即可开始。', { exact: true })).toBeVisible();
    expect(await page.getByRole('button', { name: '刷新研究', exact: true }).evaluate(async button => {
      (button as HTMLButtonElement).click();
      await Promise.resolve(); return document.querySelector('.research-list')?.getAttribute('aria-busy');
    })).toBe('true');
    await expect(page.locator('.research-list')).toHaveAttribute('aria-busy', 'false');
    await expect(page.getByRole('region', { name: '研究跟进', exact: true })).toBeVisible();
    const newResearch = page.getByRole('button', { name: '新建研究', exact: true }); await newResearch.focus(); await newResearch.press('Enter');
    await expect(page.getByRole('region', { name: '研究跟进', exact: true })).toBeVisible();
    await expect(page.getByLabel('研究问题', { exact: true })).toBeFocused();
    await expect(page.getByRole('switch', { name: '网页搜索' })).toBeEnabled();
    await expect(page.getByRole('switch', { name: '网页搜索' })).not.toBeChecked();
    await expect(page.getByRole('region', { name: '研究列表', exact: true })).toBeHidden();
    await expect(page.getByRole('button', { name: '创建研究', exact: true })).toBeDisabled();
    await page.getByLabel('研究问题', { exact: true }).fill('Compare Agent deployments using team constraints');
    await page.locator('.research-scope > summary').click();
    await page.getByLabel('研究范围与限制', { exact: true }).fill('Use the selected local team policy.');
    await page.getByLabel('导入文本或 Markdown', { exact: true }).setInputFiles({ name: 'too-large.txt', mimeType: 'text/plain', buffer: Buffer.alloc(2_000_001, 'x') });
    await expect(page.getByRole('alert')).toContainText('请选择不超过 2 MB 的 UTF-8 文本文件。'); expect(requests).toBe(0);
    await page.getByLabel('导入文本或 Markdown', { exact: true }).setInputFiles({ name: 'team-policy.md', mimeType: 'text/markdown', buffer: Buffer.from(text) });
    await expect(page.getByLabel('team-policy.md', { exact: false })).toBeChecked().catch(async failure => {
      const diagnostic = await page.evaluate(async text => window.flowmate.importResearchMaterial({ title: 'team-policy.md', format: 'markdown', text }), text);
      throw new Error(`${String(failure)}\nImport receipt: ${JSON.stringify(diagnostic)}`);
    });
    await expect(page.getByRole('alert')).toHaveCount(0);
    await page.locator('.research-scope > summary').click();
    await page.screenshot({ path: testInfo.outputPath('new-research.png') });
    await page.getByRole('button', { name: '创建研究', exact: true }).click();
    await page.getByRole('button', { name: '研究会话', exact: true }).click();
    await expect(page.getByRole('complementary', { name: '助手', exact: true })).toBeVisible();
    const send = page.getByRole('button', { name: '发送', exact: true }); await expect(send).toBeEnabled(); await send.click();
    const initialConfirm = page.getByRole('button', { name: '确认并开始', exact: true }); await expect(initialConfirm).toBeEnabled({ timeout: 20000 });
    expect(requests).toBe(2);
    const firstPlan = await page.evaluate(async () => { const tasks = await window.flowmate.listResearchTasks(); if (!tasks.ok) throw new Error(tasks.error.code); const task = tasks.data.items[0]!;
      const plan = await window.flowmate.queryResearchPlan({ researchId: task.researchId, planId: task.currentPlanId! }); if (!plan.ok) throw new Error(plan.error.code); return plan.data; });
    await page.getByLabel('计划修改', { exact: true }).fill('Make the local deployment constraint explicit before investigating.');
    await page.getByRole('button', { name: '修改计划', exact: true }).click();
    const confirm = page.getByRole('button', { name: '确认并开始', exact: true }); await expect(confirm).toBeEnabled({ timeout: 20000 }); expect(requests).toBe(4);
    expect(await page.evaluate(async plan => { const task = await window.flowmate.queryResearchTask(plan.researchId); if (!task.ok) throw new Error(task.error.code);
      return window.flowmate.submitInput({ sessionId: task.data.sessionId, clientSequence: 3, mode: 'prompt', text: 'Old confirmation must fail.', modelId: 'research-ui',
        research: { researchId: plan.researchId, phase: 'researching', plan: { planId: plan.planId, revision: plan.revision } } }); }, firstPlan)).toMatchObject({ ok: false, error: { code: 'research_plan_stale' } });
    await confirm.click();
    await expect(page.locator('.chat-transcript')).toContainText('The research report is saved.', { timeout: 20000 });
    await page.getByRole('tab', { name: '报告', exact: true }).click(); await expect(page.locator('.research-detail')).toContainText('Deployment must run locally.');
    await expect(page.locator('.research-confidence')).toContainText('置信度 高');
    await expect(page.getByRole('region', { name: '研究进度', exact: true })).toContainText('计划 1 · 成功 1 · 失败 0');
    expect(reviewRequests).toBe(1);
    await expect(page.getByRole('region', { name: 'Semantic review', exact: true })).toHaveCount(0);
    await expect(page.getByRole('complementary', { name: '助手', exact: true })).toBeVisible();
    const markers = page.getByRole('button', { name: '引用 1', exact: true });
    await expect(page.locator('.research-answer').getByRole('button', { name: '引用 1', exact: true })).toBeVisible();
    await markers.first().click();
    const reference = page.getByRole('region', { name: '选中的引用', exact: true });
    await expect(reference).toBeVisible();
    await expect(reference).not.toContainText(/Source snapshot|ToolCall|UTF-16/);
    await expect(reference).toContainText(finding);
    await reference.getByRole('button', { name: '查看保存的原文', exact: true }).click();
    await expect(page.getByRole('region', { name: '保存的原文', exact: true })).toContainText(finding);
    await expect(page.getByRole('tabpanel', { name: '报告', exact: true })).toBeVisible();
    await page.getByRole('button', { name: '返回研究跟进', exact: true }).click();
    await markers.first().click();
    await reference.getByRole('button', { name: '查看依据', exact: true }).click();
    const followup = page.getByRole('region', { name: '研究跟进', exact: true });
    await expect(followup).toContainText('有证据支持');
    await followup.getByRole('button', { name: '查看原文', exact: true }).first().click();
    await expect(page.getByRole('region', { name: '保存的原文', exact: true })).toContainText(text);
    await page.getByRole('tab', { name: '报告', exact: true }).click();
    const output = join(userData, 'research-report.md');
    await app.evaluate(({ dialog }, destination) => { dialog.showSaveDialog = (async () => ({ canceled: false, filePath: destination })) as typeof dialog.showSaveDialog; }, output);
    await page.locator('.research-report-footer').scrollIntoViewIfNeeded();
    await page.getByRole('button', { name: '导出报告', exact: true }).click(); await expect(page.getByRole('status')).toContainText(output);
    await expect(page.getByRole('status')).toBeInViewport();
    const markdown = readFileSync(output, 'utf8');
    expect(markdown).toContain(finding); expect(markdown).toContain('引用末尾保留。');
    expect(markdown).toContain('ToolCall');
    expect(markdown).toContain('## Semantic review');
    expect(markdown).toContain('All 2 sentences passed independent factual review with research-ui.');
    expect(markdown).toContain('The fixture citation directly supports the fact.');
    expect(markdown).toContain('Source context · full');
    expect(markdown).toContain('[Sentence 1](#sentence-1) · qualification');
    expect(markdown.match(/\[\[1\]\]\(#reference-1\)/g)).toHaveLength(2);
    expect(markdown.match(/\[Reference 1\]\(#reference-1\)/g)).toHaveLength(4);
    await page.screenshot({ path: testInfo.outputPath('research-report.png') });
    await page.getByLabel('导出格式').selectOption('pdf');
    const pdfOutput = testInfo.outputPath('research-report.pdf');
    await app.evaluate(({ dialog }, destination) => { dialog.showSaveDialog = (async () => ({ canceled: false, filePath: destination })) as typeof dialog.showSaveDialog; }, pdfOutput);
    await page.getByRole('button', { name: '导出报告', exact: true }).click();
    await expect(page.getByRole('status')).toContainText(pdfOutput);
    const pdf = readFileSync(pdfOutput).toString('latin1');
    expect(pdf.startsWith('%PDF-')).toBe(true);
    expect(pdf.trimEnd().endsWith('%%EOF')).toBe(true);
    expect(pdf.match(/\/Type \/Page\b/g)?.length ?? 0).toBeGreaterThanOrEqual(2);
    // The answer, section, reviewed facts, and citation reviews link to the same saved passage.
    expect(pdf.match(/\/Dest \/reference-1\b/g) ?? []).toHaveLength(6);
    expect(pdf).toContain('/Dest /review-sentence-1');
    // The existing no-overwrite publication failure must preserve both reports and external content.
    const conflictPath = join(userData, 'different-content.pdf'); writeFileSync(conflictPath, 'Keep my existing file.');
    await app.evaluate(({ dialog }, destination) => { dialog.showSaveDialog = (async () => ({ canceled: false, filePath: destination })) as typeof dialog.showSaveDialog; }, conflictPath);
    await page.getByRole('button', { name: '导出报告', exact: true }).click();
    await expect(page.getByRole('alert')).toBeVisible();
    expect(readFileSync(conflictPath, 'utf8')).toBe('Keep my existing file.');
    await expect(page.locator('.research-report-body')).toContainText(finding);
    await app.evaluate(({ dialog }) => { dialog.showSaveDialog = (async () => ({ canceled: true, filePath: '' })) as typeof dialog.showSaveDialog; });
    await page.getByRole('button', { name: '导出报告', exact: true }).click();
    await expect(page.getByRole('status')).toContainText('已取消导出');
    await expect(page.getByRole('alert')).toHaveCount(0);
    await page.getByLabel('导出格式').selectOption('markdown');
    await page.getByRole('tab', { name: '证据', exact: true }).click();
    const evidenceTab = page.getByRole('tabpanel', { name: '证据', exact: true });
    await evidenceTab.getByRole('button', { name: '本地 1', exact: true }).click();
    const selectedSource = evidenceTab.getByRole('row', { name: /team-policy\.md/ });
    await selectedSource.getByRole('button', { name: '查看原文', exact: true }).click();
    await expect(page.getByRole('region', { name: '保存的原文', exact: true })).toContainText(finding);
    await evidenceTab.getByRole('button', { name: '网页 0', exact: true }).click();
    await expect(selectedSource).toHaveCount(0);
    await expect(page.getByRole('region', { name: '保存的原文', exact: true })).toContainText(finding);
    await evidenceTab.getByRole('button', { name: '全部 1', exact: true }).click();
    await expect(selectedSource.getByRole('button', { name: '正在查看', exact: true })).toHaveAttribute('aria-expanded', 'true');
    await page.getByRole('tab', { name: '报告', exact: true }).click();
    await page.getByRole('button', { name: '在研究会话中提问', exact: true }).click();
    await expect(page.getByRole('textbox', { name: '消息输入框', exact: true })).toBeFocused();
    await page.getByRole('textbox', { name: '消息输入框', exact: true }).fill('Save an updated partial report using the existing evidence.');
    await page.getByRole('button', { name: '发送', exact: true }).click();
    await expect(page.locator('.chat-transcript')).toContainText('Explicit follow-up completed.', { timeout: 20000 });
    expect(reviewRequests).toBe(2);
    await expect(page.getByLabel('已保存的报告', { exact: true }).locator('option')).toHaveCount(2).catch(async error => {
      throw new Error(String(error) + '\nResearch UI: ' + (await page.locator('.research-page').innerText()).slice(0, 3500));
    });
    await expect(page.locator('.research-confidence')).toContainText('置信度 中');
    await page.getByLabel('已保存的报告', { exact: true }).selectOption({ index: 1 });
    await expect(page.locator('.research-confidence')).toContainText('置信度 高');
    const chosenVersion = await page.getByLabel('已保存的报告', { exact: true }).inputValue();
    await page.getByRole('button', { name: '刷新研究', exact: true }).click();
    await expect(page.locator('.research-detail')).toHaveAttribute('aria-busy', 'false');
    await expect(page.getByLabel('已保存的报告', { exact: true })).toHaveValue(chosenVersion);
    await expect(page.getByRole('complementary', { name: '助手', exact: true })).toBeVisible();
    // Two synchronous clicks must open only one native save dialog.
    await app.evaluate(({ dialog }, destination) => {
      const probe = dialog as typeof dialog & { researchSaveCalls: number }; probe.researchSaveCalls = 0;
      dialog.showSaveDialog = (async () => { probe.researchSaveCalls++; await new Promise(resolve => setTimeout(resolve, 150)); return { canceled: false, filePath: destination }; }) as typeof dialog.showSaveDialog;
    }, join(userData, 'chosen-version.md'));
    await page.getByRole('button', { name: '导出报告', exact: true }).evaluate((button: HTMLButtonElement) => { button.click(); button.click(); });
    await expect(page.getByRole('status')).toContainText('chosen-version.md');
    expect(await app.evaluate(({ dialog }) => (dialog as typeof dialog & { researchSaveCalls: number }).researchSaveCalls)).toBe(1);
    expect(readFileSync(join(userData, 'chosen-version.md'), 'utf8')).toContain('report ' + chosenVersion + ';');
    for (const theme of ['light', 'dark', 'system']) {
      await page.setViewportSize({ width: 1280, height: 900 });
      await page.getByRole('button', { name: '设置', exact: true }).click();
      await page.getByRole('tab', { name: '常规', exact: true }).click();
      await page.getByLabel('主题').selectOption(theme);
      await page.getByRole('button', { name: '保存外观', exact: true }).click();
      await page.getByTestId('workspace-sidebar').getByRole('button', { name: '深度研究', exact: true }).click();
      await expect(page.getByRole('tab', { name: '报告', exact: true })).toHaveAttribute('aria-selected', 'true');
      for (const [width, height] of [[800, 700], [980, 720], [1280, 800], [1440, 900]] as const) {
        await page.setViewportSize({ width, height });
        if (theme === 'system') await page.emulateMedia({ colorScheme: width === 800 ? 'dark' : 'light' });
        await expect(page.locator('.research-report-toolbar')).toBeVisible();
        await expect(page.getByRole('region', { name: '研究跟进', exact: true })).toBeVisible();
        await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
        await page.screenshot({ path: testInfo.outputPath(`report-${theme}-${width}.png`) });
        if (width === 800) {
          await page.getByRole('button', { name: '新建研究', exact: true }).click();
          await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
          await expect(page.getByRole('button', { name: '创建研究', exact: true })).toBeVisible();
          await page.screenshot({ path: testInfo.outputPath(`new-narrow-${theme}.png`) });
          await page.getByRole('button', { name: '取消', exact: true }).click();
          await expect(page.getByRole('button', { name: '新建研究', exact: true })).toBeFocused();
        }
      }
      await page.setViewportSize({ width: 1280, height: 900 });
      await page.getByRole('button', { name: '新建研究', exact: true }).click();
      await expect(page.locator('.research-scope')).not.toHaveAttribute('open');
      await expect(page.getByLabel('研究问题', { exact: true })).toBeFocused();
      await page.screenshot({ path: testInfo.outputPath(`new-${theme}.png`) });
      await page.getByRole('button', { name: '取消', exact: true }).click();
    }
    expect(await page.evaluate(() => window.flowmate.readWorkspace())).toEqual(before); const count = requests;
    await page.getByTestId('workspace-sidebar').getByRole('button', { name: '发票', exact: true }).click();
    await page.getByRole('button', { name: '普通对话', exact: true }).click();
    await expect(page.getByRole('complementary', { name: '助手', exact: true })).toBeVisible();
    await page.getByTestId('workspace-sidebar').getByRole('button', { name: '深度研究', exact: true }).click();
    await page.getByRole('button', { name: '刷新研究', exact: true }).click(); expect(requests).toBe(count);
    await page.setViewportSize({ width: 800, height: 700 }); await expect(page.getByRole('heading', { name: '深度研究', exact: true })).toBeVisible();
    await page.screenshot({ path: testInfo.outputPath('research-narrow.png') });
    const task = await page.evaluate(async () => { const result = await window.flowmate.listResearchTasks(); if (!result.ok) throw new Error(result.error.code); return result.data.items[0]!; });
    await closeDesktopFixture(app, userData); app = null;
    app = await electron.launch({ executablePath: join(root, 'node_modules/electron/dist/electron.exe'), args: [join(root, 'out/main/index.js')], env: desktopEnvironment, timeout: 30000 });
    page = await app.firstWindow();
    await page.getByTestId('workspace-sidebar').getByRole('button', { name: '深度研究', exact: true }).waitFor({ timeout: 20000 }).catch(async failure => {
      throw new Error(`${String(failure)}\nReopen URL: ${page.url()}\nVisible text: ${await page.locator('body').innerText()}`);
    });
    await page.getByTestId('workspace-sidebar').getByRole('button', { name: '深度研究', exact: true }).click();
    await installReadGate(app, userData);
    await app.evaluate(() => Reflect.get(globalThis, 'contextReadGate').hold(1, 'list_research_reports'));
    await page.getByRole('button', { name: '刷新研究', exact: true }).click();
    await expect.poll(() => app!.evaluate(() => Reflect.get(globalThis, 'contextReadGate').held.length)).toBe(1);
    await app.evaluate(() => Reflect.get(globalThis, 'contextReadGate').release(0));
    await expect(page.getByRole('tab', { name: '报告', exact: true })).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByRole('region', { name: '研究跟进', exact: true })).toBeVisible();
    await app.evaluate(() => Reflect.get(globalThis, 'contextReadGate').restore());
    await expect(page.locator('.research-detail')).toContainText(finding);
    expect(requests).toBe(count);
    expect(reviewRequests).toBe(2);
    await page.getByRole('tab', { name: '计划', exact: true }).click();
    const taskWeb = page.getByRole('switch', { name: '网页搜索', exact: true });
    await expect(taskWeb).toBeEnabled();
    await expect(taskWeb).not.toBeChecked();
    await page.getByRole('button', { name: '工作区', exact: true }).click();
    await page.locator(`.chat-directory-row[data-session-id="${task.sessionId}"] .chat-directory-open`).click();
    await page.getByRole('region', { name: '会话回看', exact: true }).getByRole('button', { name: '继续对话', exact: true }).click();
    await page.getByRole('textbox', { name: '消息输入框', exact: true }).fill('Summarize saved constraints without changing the plan.');
    await expect(page.getByRole('button', { name: '发送', exact: true })).toBeEnabled(); await page.getByRole('button', { name: '发送', exact: true }).click();
    await expect.poll(() => requests, { timeout: 10000 }).toBe(count + 1);
    await expect(page.getByRole('button', { name: '停止', exact: true })).toHaveCount(0);
    await expect(page.locator('.chat-transcript')).toContainText('Explicit follow-up completed.', { timeout: 20000 });
    await page.getByRole('button', { name: '新建对话', exact: true }).click();
    await page.getByRole('dialog', { name: '新建对话' }).getByRole('button', { name: '创建并打开' }).click();
    await page.getByRole('button', { name: '工作区', exact: true }).click();
    const disposable = page.locator('.chat-directory-row.selected');
    await expect(disposable).not.toHaveAttribute('data-session-id', String(task.sessionId));
    await disposable.locator('.chat-directory-open').click();
    const preview = page.getByRole('region', { name: '会话回看', exact: true });
    await preview.getByRole('button', { name: '永久删除会话', exact: true }).click();
    await page.getByRole('dialog', { name: '永久删除会话', exact: true }).getByRole('button', { name: '确认删除请求', exact: true }).click();
    await expect(page.locator('.chat-directory-row.selected')).toHaveAttribute('data-session-id', String(task.sessionId));
    await expect.poll(async () => {
      const result = await page.evaluate(() => window.flowmate.readWorkspace()); return result.ok ? result.data.sessionId : 'unavailable';
    }).not.toBe(task.sessionId);
    await page.locator(`.chat-directory-row[data-session-id="${task.sessionId}"] .chat-directory-open`).click();
    await preview.getByRole('button', { name: '继续对话', exact: true }).click();
    await page.getByRole('textbox', { name: '消息输入框', exact: true }).fill('Continue the saved research after deleting a separate chat.');
    await expect(page.getByRole('button', { name: '发送', exact: true })).toBeEnabled(); await page.getByRole('button', { name: '发送', exact: true }).click();
    await expect.poll(() => requests, { timeout: 5000 }).toBe(count + 2);
    await expect(page.getByRole('button', { name: '停止', exact: true })).toHaveCount(0);
    await page.getByTestId('workspace-sidebar').getByRole('button', { name: '深度研究', exact: true }).click();
    await page.getByRole('tab', { name: '报告', exact: true }).click();
    await page.getByRole('button', { name: '在研究会话中提问', exact: true }).click();
    holdNext = true;
    await page.getByRole('textbox', { name: '消息输入框', exact: true }).fill('Investigate one more detail.');
    await page.getByRole('button', { name: '发送', exact: true }).click();
    await expect.poll(() => requests).toBe(count + 3);
    await expect(page.getByRole('complementary', { name: '助手', exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: '停止研究', exact: true })).toBeEnabled();
    await page.getByRole('tab', { name: '计划', exact: true }).click();
    await expect(taskWeb).toBeDisabled();
    await expect(page.getByText('请等当前研究停止后再更改联网设置。', { exact: false })).toBeVisible();
    await page.getByRole('button', { name: '新建研究', exact: true }).click();
    await expect(page.getByRole('button', { name: '停止研究', exact: true })).toBeEnabled();
    await page.getByRole('button', { name: '取消', exact: true }).click();
    await page.getByRole('button', { name: '停止研究', exact: true }).click();
    await expect.poll(async () => {
      const result = await page.evaluate(async researchId => {
        const current = await window.flowmate.queryResearchTask(researchId);
        return current.ok && current.data.currentRunId ? window.flowmate.queryRun(current.data.currentRunId) : current;
      }, task.researchId);
      return result.ok ? result.data.status : 'unknown';
    }, { timeout: 15000 }).toBe('cancelled');
  } finally { try { releaseHeld(); if (app) await closeDesktopFixture(app, userData); } finally { await provider.stop(); } }
});
