import {test,expect} from 'bun:test';
import {legacyScope,assignments} from '../support/legacy-scope.ts';
import {migrateScope} from '../../packages/core/src/storage/scope-migration.ts';
import {createDatabaseCoordinator} from '../../packages/core/src/storage/write-coordinator.ts';
import {createMessages} from '../../apps/web-api/src/messages/handler.ts';

const actor={orgId:'one',userId:'a',roles:['applicant']};
function fixture(){
  const copy=legacyScope().restore('messages');
  migrateScope(copy,assignments);
  copy.exec("UPDATE scoped_folders SET name='audit' WHERE org_id='one';INSERT INTO scoped_sessions VALUES('one','a','month',3)");
  const database=createDatabaseCoordinator(copy);
  let allowed=true,current=1,submissions=0;
  const accepted=new Map<number,{inputId:number;sessionId:number;runId:number;text:string}>();
  const route=createMessages({database,authorized:(_db,user,address,write)=>allowed&&user.orgId==='one'&&user.userId==='a'&&(!write||address.sessionId===current),
    async admit(input){
      submissions++;
      const receipt={inputId:300+submissions,runId:500+submissions,sessionId:input.sessionId};
      accepted.set(input.clientSequence,{...receipt,text:input.text});
      throw Error('lost reply');
    },
    async query(input){
      const match=accepted.get(input.clientSequence);
      if(!match||match.sessionId!==input.sessionId||match.text!==input.text)return null;
      return {inputId:match.inputId,runId:match.runId,sessionId:match.sessionId};
    },
    async *events(input,after,signal){
      for(let sequence=after+1;sequence<=100&&!signal.aborted;sequence++)
        yield {...input,sequence,kind:sequence===100?'done' as const:'delta' as const,text:sequence===100?'226 元':'字'};
    }});
  return {route,database,select:(id:number)=>{current=id;},revoke:()=>{allowed=false;},count:()=>submissions};
}
test('receipt lookup never retargets a pending input, and revocation terminates its stream',async()=>{
  const f=fixture();
  const base='http://localhost/api/v1/me/folders/1/sessions/';
  const post=(id:number,text='B-002',key='original')=>f.route(new Request(base+id+'/messages',{
    method:'POST',headers:{'Content-Type':'application/json','Idempotency-Key':key},body:JSON.stringify({text,clientMessageId:key})}),actor);
  const lookup=(id:number)=>f.route(new Request(base+id+'/inputs/original'),actor);
  try{
    expect((await post(3)).status).toBe(404);
    expect(f.count()).toBe(0);
    expect((await post(1)).status).toBe(503);
    f.select(3);
    const received={inputId:301,runId:501,sessionId:1};
    expect(await (await lookup(1)).json()).toEqual({accepted:received});
    expect((await lookup(3)).status).toBe(404);
    expect((await post(3)).status).toBe(409);
    f.select(1);
    expect(await (await post(1)).json()).toEqual(received);
    expect((await post(1,'different')).status).toBe(409);
    expect(f.count()).toBe(1);
    const stream=(id:number)=>f.route(new Request(base+id+'/runs/501/events?after=3'),actor);
    expect((await stream(3)).status).toBe(404);
    const reply=await stream(1);
    expect(reply.status).toBe(200);
    const reader=reply.body!.getReader();
    expect(new TextDecoder().decode((await reader.read()).value)).toContain('"sequence":4');
    f.revoke();
    expect((await reader.read()).done).toBe(true);
    expect((await lookup(1)).status).toBe(404);
    expect((await stream(1)).status).toBe(404);
  }finally{await f.database.close();}
});

test('100 events and a late tool response stay in S2 across page changes',async()=>{
  const {chromium}=await import('playwright');
  const copy=legacyScope().restore('stream');
  migrateScope(copy,[1,2,3].map(sessionId=>({sessionId,orgId:'one',userId:'a',folderId:'audit'})));
  copy.exec("UPDATE scoped_folders SET name='audit'");
  const database=createDatabaseCoordinator(copy);
  await database.transaction(async sql=>{
    for(let id=4;id<=97;id++){
      await sql.run('INSERT INTO sessions(id,native_session_id,title,created_at,updated_at) VALUES(?,?,?,?,?)',
        id,'synthetic-'+id,'S'+id,'2026-12-27','2026-12-27');
      await sql.run("INSERT INTO scoped_sessions VALUES('one','a','audit',?)",id);
    }
  });
  let submissions=0,subscriptions=0,held=false;
  const replies=new Map<string,{inputId:number;runId:number;sessionId:number}>();
  const route=createMessages({
    database,authorized:()=>true,
    async admit(input){
      const receipt={inputId:++submissions,runId:500+submissions,sessionId:input.sessionId};
      replies.set(input.sessionId+'-'+input.clientSequence,receipt);
      return receipt;
    },
    async query(input){return replies.get(input.sessionId+'-'+input.clientSequence)??null;},
    async *events(input,after,signal){
      subscriptions++;
      for(let sequence=after+1;sequence<=100&&!signal.aborted;sequence++){
        if(input.sessionId===1)await Bun.sleep(10);
        while(held&&sequence===2&&!signal.aborted)await Bun.sleep(10);
        if(sequence===50)yield {...input,sequence,kind:'tool',text:'已核对原件 '+input.sessionId};
        else if(sequence===100)yield {...input,sequence,kind:'done',text:'回复 S'+input.sessionId+' · 226 元'};
        else yield {...input,sequence,kind:'delta',text:'·'};
      }
    }
  });
  const src=`import {createRoot} from 'react-dom/client';import {useState} from 'react';
    import {SessionAssistant} from './apps/web/src/assistant/session-assistant.tsx';
    function Page(){
      const [id,select]=useState(1),[view,navigate]=useState('待办');
      return <><nav>{[1,2].map(n=><button key={n} onClick={()=>select(n)}>S{n}</button>)}
        {['研究','技能','待办'].map(name=><button key={name} onClick={()=>navigate(name)}>{name}</button>)}</nav>
        <h1>{view}</h1><SessionAssistant scope="one-a" csrf="trial" address={{folderId:1,sessionId:id}}/></>;
    }
    createRoot(document.querySelector('main')).render(<Page/>);`;
  const build=await Bun.build({entrypoints:['./assistant.tsx'],files:{'./assistant.tsx':src},target:'browser',
    define:{'process.env.NODE_ENV':'"production"'},minify:true});
  if(!build.success)throw Error('assistant client build failed');
  const script=await build.outputs.find(f=>f.path.endsWith('.js'))!.text();
  const css=await build.outputs.find(f=>f.path.endsWith('.css'))!.text();
  const server=Bun.serve({hostname:'127.0.0.1',port:0,fetch(req){
    const path=new URL(req.url).pathname;
    if(path==='/client.js')return new Response(script,{headers:{'Content-Type':'text/javascript'}});
    if(!path.startsWith('/api/'))return new Response('<meta charset="utf-8"><meta name="viewport" content="width=device-width"><style>'+css+
      '</style><main></main><script src="/client.js"></script>',{headers:{'Content-Type':'text/html'}});
    if(req.method!=='GET'){
      if(req.headers.get('origin')!==server.url.origin||req.headers.get('X-Flowmate-CSRF')!=='trial')return new Response(null,{status:403});

    }
    return route(req,actor);
  }});
  const browser=await chromium.launch({channel:'chrome'});
  try{

    for(const width of [1440,1280,390,360]){
      const page=await browser.newPage({viewport:{width,height:800},hasTouch:width<500,isMobile:width<500});
      page.setDefaultTimeout(6000);
      const button=(name:string)=>page.getByRole('button',{name,exact:true});
      const draft=page.getByLabel('消息',{exact:true});
      const send=async(text:string)=>{
        await draft.fill(text);
        if(width<500)await button('发送').tap();else await button('发送').press('Enter');
      };
      try{
        await page.goto(server.url.href);
        await send('S1 原问题');
        await page.locator('article > p').filter({hasText:/·/}).waitFor();
        const timings=await draft.evaluate(async(element)=>{
          const input=element as HTMLTextAreaElement;
          const update=Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value')!.set!;
          const samples=[];
          for(let i=0;i<=20;i++){
            const start=performance.now();
            update.call(input,'草稿 '+i);
            input.dispatchEvent(new Event('input',{bubbles:true}));
            await new Promise<void>(resolve=>requestAnimationFrame(()=>resolve()));
            samples.push(Math.round((performance.now()-start)*1000));
          }
          return samples;
        });
        console.log('Draft edit, microseconds',width,JSON.stringify(timings));
        await page.getByText(/回复 S1/).waitFor();
        await draft.fill('S1 草稿');
        await button('S2').click();
        await send('S2 原问题');
        await page.getByText(/回复 S2/).waitFor();
        await page.getByText('工具核验').click();
        await draft.fill('B-002 追问');
        await button('研究').click();
        expect(await draft.inputValue()).toBe('B-002 追问');
        held=true;
        const before=subscriptions;
        await button('发送').click();
        await page.locator('article').last().getByText('·',{exact:true}).waitFor();
        await button('技能').click();
        await button('待办').click();
        expect(subscriptions-before).toBe(1);
        await button('S1').click();
        held=false;
        expect(await draft.inputValue()).toBe('S1 草稿');
        expect(await page.locator('article > p').count()).toBe(2);
        expect(await page.getByText(/回复 S2/).count()).toBe(0);
        const next=page.waitForResponse(r=>r.url().includes('/events?after=1'));
        await button('S2').click();
        await next;
        await page.locator('article').last().getByText(/回复 S2/).waitFor();
        expect(await page.locator('article > p').count()).toBe(4);
        expect(await page.locator('article').last().getByText('已核对原件 2').isVisible()).toBe(true);
        expect(await page.evaluate(()=>document.body.scrollWidth<=innerWidth)).toBe(true);
      }finally{held=false;await page.close();}
    }
    expect(submissions).toBe(12);
    expect(subscriptions).toBe(16);
    expect(await database.read(sql=>sql.get('SELECT count(*) n FROM scoped_sessions'))).toEqual({n:97});
  }finally{await browser.close();server.stop(true);await database.close();}
},60000);
