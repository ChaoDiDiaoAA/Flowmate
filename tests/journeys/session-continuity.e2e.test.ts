import {test,expect} from '@playwright/test';
import {_electron, chromium,type Page} from 'playwright';
import {join,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {cleanupResources,closeDesktopFixture,createHttpProvider,mkdtemp} from '../support/resources.ts';

test.afterEach(cleanupResources);

test('a saved desktop answer resumes in the original authorized Web session without another input',async()=>{
  test.setTimeout(120000);
  const userData=await mkdtemp(join(tmpdir(),'flowmate-session-journey-'));
  const env:Record<string,string>={FLOWMATE_TEST_MODE:'1',FLOWMATE_TEST_USER_DATA_ROOT:userData};
  for(const k of ['PATH','Path','SystemRoot','SYSTEMROOT','COMSPEC','PATHEXT','TEMP','TMP','WINDIR','USERPROFILE','HOME','LOCALAPPDATA','APPDATA']){
    if(process.env[k])env[k]=process.env[k]!;
  }
  let modelCalls=0;
  const provider=await createHttpProvider(async()=>{
    modelCalls++;
    const frame=(delta:object,finish:string|null)=>'data: '+JSON.stringify({id:'trial',choices:[{index:0,delta,finish_reason:finish}]})+'\n\n';
    return new Response(frame({role:'assistant',content:'原件 101 · v1，核对完成。'},null)+frame({},'stop')+'data: [DONE]\n\n',
      {headers:{'content-type':'text/event-stream'}});
  });
  try{
    const app=await _electron.launch({executablePath:resolve('node_modules/electron/dist/electron.exe'),args:[resolve('out/main/index.js')],env});
    try{
      const desktop=await app.firstWindow();
      await desktop.locator('.rail').getByRole('button',{name:'发票',exact:true}).click();
      await desktop.getByRole('heading',{name:'发票',exact:true}).waitFor();
      const original=await desktop.evaluate(async baseUrl=>{
        const state=await window.flowmate.getState();
        if(!state.ok)throw Error(state.error.code);
        const config=await window.flowmate.saveSettings({...state.data.settings,models:[{id:'history-ui',
          credentialRef:'00000000000000000000000000000013',name:'History UI',kind:'custom',providerId:null,
          baseUrl,model:'history-ui',api:'openai-completions',contextWindow:64000,maxTokens:16384,reasoning:false}],
          defaultModelId:'history-ui'},{modelId:'history-ui',apiKey:'synthetic-history-key'});
        if(!config.ok)throw Error(config.error.code);
        const session=await window.flowmate.createSession({title:'S98'});
        if(!session.ok)throw Error(session.error.code);
        return session.data.sessionId;
      },'http://127.0.0.1:'+provider.port+'/v1');
      const history=async()=>desktop.evaluate(async sessionId=>{
        const result=await window.flowmate.querySessionHistory({sessionId});
        if(!result.ok)throw Error(result.error.code);
        return result.data;
      },original);
      const browser=await chromium.launch({channel:'chrome'});
      try{
        const input='核对原件 101 的 v1';
        let posts=0,key='',savedAnswer='',runId=0,inputId=0,historyReads=0;
        const cursors:number[]=[];
        const session=(id:number)=>({sessionId:id,title:'S'+id,rev:1,archived:false,updatedAt:'2026-12-29T00:00:00Z'});
        // The controlled transport maps business S98 to the actual isolated desktop session.
        async function open(surface:'b'|'c'|'mobile'){
          const phone=surface==='mobile';
          const page=await browser.newPage({viewport:phone?{width:390,height:844}:{width:1440,height:930},isMobile:phone,hasTouch:phone});
          let authorized=true;
          await page.route('**/*',async route=>{
            const req=route.request(),url=new URL(req.url()),path=url.pathname;
            if(url.origin!=='https://session.invalid')return route.abort();
            if(!path.startsWith('/api/'))return route.fulfill({path:resolve('apps/web/dist',/^\/assets\/[\w.-]+$/.test(path)?path.slice(1):'index.html')});
            const json=(value:object,status=200)=>route.fulfill({json:value,status});
            if(!authorized)return json({},403);
            if(path==='/api/v1/me')return route.fulfill({headers:{'X-Flowmate-CSRF':'fixture'},json:{
              userId:'user',orgId:'org',roles:['applicant','finance'],expiresAt:new Date(Date.now()+90000).toISOString()}});
            if(path==='/api/v1/me/folders')return json({items:[{id:1,rev:1,sessionCount:2,name:'月末复核'}],next:null});
            const base='/api/v1/me/folders/1/sessions';
            if(path===base)return json({items:[session(98),session(102)],next:null});
            if(path===base+'/98'||path===base+'/102')return json({session:session(Number(path.split('/').at(-1))),provider:'native',referenceIds:[]});
            if(path===base+'/98/messages'&&req.method()==='GET'){
              const persisted=await history();
              const answer=persisted.items.find(item=>item.preview===savedAnswer);
              if(!answer||!savedAnswer)return json({},404);
              historyReads++;
              return json({items:[{messageId:inputId,sessionId:98,role:'assistant',rev:1,
                model:'history-ui',createdAt:session(98).updatedAt,blocks:[{kind:'text',text:answer.preview}]}],next:null});
            }
            if(path===base+'/98/messages'&&req.method()==='POST'){
              posts++;
              if(posts!==1||req.postDataJSON().text!==input||req.headers()['x-flowmate-csrf']!=='fixture')return json({},409);
              key=req.headers()['idempotency-key']??'';
              if(!key||key!==req.postDataJSON().clientMessageId)return json({},422);
              const accepted=await desktop.evaluate(async ({sessionId,text})=>{
                const result=await window.flowmate.submitInput({sessionId,clientSequence:1,mode:'prompt',text,modelId:'history-ui'});
                if(!result.ok)throw Error(result.error.code);
                return result.data;
              },{sessionId:original,text:input});
              if(!accepted.inputId||accepted.sessionId!==original)throw Error('Missing or unrelated desktop input');
              runId=accepted.runId;inputId=accepted.inputId;
              return json({sessionId:98,inputId,runId},202);
            }
            if(path===base+'/98/inputs/'+key)return json({accepted:{sessionId:98,inputId,runId}});
            if(path===base+'/98/runs/'+runId+'/events'){
              const after=Number(url.searchParams.get('after'));
              cursors.push(after);
              if(!savedAnswer){
                await expect.poll(async()=> (await history()).items.some(item=>item.preview.includes('核对完成')),{timeout:20000}).toBe(true);
                const persisted=(await history()).items.find(item=>item.preview.includes('核对完成'));
                if(!persisted)throw Error('No saved reply');
                savedAnswer=persisted.preview;
              }
              const parts=[savedAnswer.slice(0,6),savedAnswer.slice(6)];
              const sequence=after+1;
              const data={folderId:1,sessionId:98,runId,sequence,kind:after?'done':'delta',text:parts[after]};
              return route.fulfill({contentType:'text/event-stream',body:'data: '+JSON.stringify(data)+'\n\n'});
            }
            return json({},404);
          });
          await page.goto('https://session.invalid/'+surface+'/workspace');
          return {page,revoke:()=>{authorized=false}};
        }
        async function choose(page:Page,name:string){
          await page.getByRole('button',{name,exact:true}).click();
          await expect(page.getByRole('region',{name:'会话 '+name,exact:true})).toBeVisible();
        }
        const phone=await open('mobile');
        await choose(phone.page,'S98');
        const draft=phone.page.getByLabel('消息',{exact:true});
        await draft.fill(input);
        await phone.page.getByRole('button',{name:'发送',exact:true}).tap();
        await expect(phone.page.getByRole('button',{name:'继续接收回答'})).toBeVisible({timeout:25000});
        const switchTo=async(name:string)=>{
          await phone.page.locator('.assistant-location').tap();
          await choose(phone.page,name);
        };
        await switchTo('S102');
        await draft.fill('未发送的本机草稿');
        const start=performance.now();
        await switchTo('S98');
        await expect(phone.page.getByText('原件 101 · v1，核对完成。',{exact:true})).toHaveCount(1);
        console.log('resume ms',Math.round(performance.now()-start),'cursors',cursors);
        expect(cursors).toEqual([0,1]);
        expect(await draft.inputValue()).toBe('');
        await switchTo('S102');
        await expect(draft).toHaveValue('未发送的本机草稿');
        const committed=await history();
        expect(committed.items.filter(item=>item.preview===input)).toHaveLength(1);
        expect(committed.items.filter(item=>item.preview===savedAnswer)).toHaveLength(1);
        for(const surface of ['b','c'] as const){
          const client=await open(surface);
          await choose(client.page,'S98');
          await expect(client.page.getByLabel('消息',{exact:true})).toHaveValue('');
          await client.page.getByRole('button',{name:'回答历史',exact:true}).click();
          const reader=client.page.getByRole('dialog',{name:'已保存的回答'});
          await expect(reader.getByText(savedAnswer,{exact:true})).toHaveCount(1);
          await expect(reader.getByText(/history-ui/)).toBeVisible();
          await reader.getByRole('button',{name:'重新读取'}).click();
          await expect.poll(()=>historyReads).toBe(surface==='b'?2:4);
          await expect(reader.getByText(savedAnswer,{exact:true})).toHaveCount(1);
          client.revoke();
          await reader.getByRole('button',{name:'重新读取'}).click();
          await expect(reader.getByText('记录或来源已不可见。')).toBeVisible();
          await expect(reader.getByText(savedAnswer,{exact:true})).toHaveCount(0);
          await client.page.evaluate(()=>window.dispatchEvent(new Event('flowmate:session-change')));
          await expect(client.page.getByRole('heading',{name:'工作区访问受限'})).toBeVisible();
          await expect(client.page.locator('.bound-composer')).toHaveCount(0);
        }
        expect(await history()).toEqual(committed);
        expect([posts,modelCalls,historyReads]).toEqual([1,1,4]);
      }finally{await browser.close()}
    }finally{await closeDesktopFixture(app,userData)}
  }finally{await provider.stop()}
});
