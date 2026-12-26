import {expect,test} from 'bun:test';
import {legacyScope,assignments} from '../support/legacy-scope.ts';
import {migrateScope} from '../../packages/core/src/storage/scope-migration.ts';
import {createDatabaseCoordinator} from '../../packages/core/src/storage/write-coordinator.ts';
import {installFolderPreferences,preferencesForInput,nativePreferenceInput} from '../../packages/core/src/memory/folder-preferences.ts';
import {createPreferenceRoute} from '../../apps/web-api/src/folder-preferences/handler.ts';
import {createWebApi} from '../../apps/web-api/src/entry.ts';

const actor={orgId:'one',userId:'a',roles:['applicant']};
const other={orgId:'two',userId:'b',roles:['applicant']};
const root='/api/v1/me/folders/1';
const content={text:'核对销方税号',confirmed:true,source:{kind:'message',sourceSessionId:1,sourceMessageId:71}};
function fixture(){
  const copy=legacyScope().restore('preference');
  migrateScope(copy,[...assignments,{...assignments[0]!,sessionId:3}]);
  copy.exec(`UPDATE scoped_folders SET name='月末';
    INSERT INTO scoped_references VALUES('one','a','month',1,'message',71,1);`);
  installFolderPreferences(copy);
  const database=createDatabaseCoordinator(copy);
  let enabled=true;
  const allowsRecall=()=>enabled;
  const route=createPreferenceRoute({database,allowsRecall});
  function call(path:string,body?:unknown,key?:string,rev?:number,user=actor){
    const headers=new Headers({'Content-Type':'application/json'});
    if(key)headers.set('Idempotency-Key',key);
    if(rev)headers.set('If-Match','"'+rev+'"');
    return route(new Request('https://trial.test'+root+path,{method:body?'POST':key?'DELETE':'GET',headers,body:JSON.stringify(body)}),user);
  }
  return {copy,database,route,call,set(value:boolean){enabled=value;},
    input:()=>database.read(({synchronous:db})=>nativePreferenceInput(db,actor,1,3,'税号',allowsRecall)),
    inject:()=>database.read(({synchronous:db})=>preferencesForInput(db,actor,1,3,'税号',20,allowsRecall))};
}
test('consent, tenant and original revision are checked again at injection',async()=>{
  const f=fixture();
  try{
    expect((await f.call('/memories',{...content,confirmed:false},'no')).status).toBe(422);
    expect((await f.inject()).items).toEqual([]);
    const accepted=await f.call('/memories',content,'save');
    expect(accepted.status).toBe(201);
    expect(await (await f.call('/memories',content,'save')).json()).toEqual(await accepted.json());
    expect((await f.call('/memories',{...content,text:'changed'},'save')).status).toBe(409);
    expect((await f.call('/memories',undefined,undefined,undefined,other)).status).toBe(404);
    expect((await f.call('/sessions/2/recall',{query:''})).status).toBe(404);
    expect((await f.inject()).items).toEqual([{memoryId:1,text:content.text,sourceSessionId:1}]);
    expect((await f.input()).items.map(row=>row.content)).toEqual([content.text]);
    f.set(false);
    expect((await f.input()).items).toEqual([]);
    expect(await f.inject()).toEqual({items:[],reason:'召回已暂停'});
    f.set(true);
    expect((await (await f.call('/sessions/3/recall',{query:'税号'})).json()).items).toHaveLength(1);
    f.copy.exec('UPDATE scoped_references SET revision=2');
    expect((await f.inject()).items).toHaveLength(0);
    expect((await f.input()).items).toEqual([]);
    expect((await (await f.call('/memories?q=税')).json()).items).toEqual([]);
  }finally{await f.database.close();}
});
test('manual preferences have no chat identity and forgetting cannot be replayed as a new write',async()=>{
  const f=fixture();
  try{
    const manual={...content,source:{kind:'manual'}};
    expect((await f.call('/memories',{...manual,source:{kind:'manual',sourceSessionId:1}},'bad')).status).toBe(422);
    for(let i=0;i<7;i++)expect((await f.call('/memories',{...manual,text:manual.text+i},'save-'+i)).status).toBe(201);
    expect((await f.inject()).items.map(item=>item.sourceSessionId)).toEqual(Array(7).fill(null));
    const first=await (await f.call('/memories?limit=2')).json();
    expect(first.items).toHaveLength(2);
    expect((await (await f.call('/memories?cursor='+first.next)).json()).items).toHaveLength(5);
    const removed=await f.call('/memories/1',undefined,'forget',1);
    expect(removed.status).toBe(202);
    expect(await (await f.call('/memories/1',undefined,'forget',1)).json()).toEqual(await removed.json());
    expect((await f.call('/memories/2',undefined,'forget',1)).status).toBe(409);
    expect((await f.call('/memories/1',undefined,'second',1)).status).toBe(412);
    expect((await f.inject()).items).toHaveLength(6);
  }finally{await f.database.close();}
});

test('the folder screen keeps an unknown save bound to its key and pauses before the next recall',async()=>{
  const {chromium}=await import('playwright');
  const f=fixture();
  let roles=actor.roles,lost=true;
  const src=`import {createRoot} from 'react-dom/client';
    import {useState} from 'react';
    import {WebPreferences} from './apps/web/src/preferences/preferences.tsx';
    function Trial(){
      const [enabled,set]=useState(true);
      return <WebPreferences scope="one:a" folderId={1} engine="Native" enabled={enabled} csrf="unused"
        source={{kind:'message',sourceSessionId:1,sourceMessageId:71}}
        setRecall={async value=>{
          const result=await fetch('/trial-policy?allow='+value,{method:'POST'});
          if(!result.ok)throw result.status;
          set(value);
        }}/>;
    }
    createRoot(document.querySelector('main')).render(<Trial/>);`;
  const build=await Bun.build({entrypoints:['./preference.tsx'],files:{'./preference.tsx':src},target:'browser',minify:true,
    define:{'process.env.NODE_ENV':'"production"'}});
  if(!build.success)throw Error('preference build failed');
  const script=await build.outputs.find(output=>output.path.endsWith('.js'))!.text();
  const server:Bun.Server<undefined>=Bun.serve({hostname:'127.0.0.1',port:0,fetch(request){
    const path=new URL(request.url).pathname;

    if(path==='/client.js')return new Response(script,{headers:{'Content-Type':'text/javascript'}});
    if(path.startsWith('/api/'))return api(request);
    if(path==='/trial-policy'&&request.method==='POST'&&request.headers.get('origin')===server.url.origin){
      f.set(new URL(request.url).searchParams.get('allow')==='true');
      return new Response(null,{status:204});
    }
    return new Response('<meta charset="utf-8"><meta name="viewport" content="width=device-width"><main></main><script src="/client.js"></script>',{headers:{'Content-Type':'text/html'}});
  }});
  const api=createWebApi({origin:server.url.origin,audit:()=>{},
    operations:{async lookupOperation(){return null;},async waitForChange(){}},
    source:{
      async lookup(token){return token==='trial'?{orgId:actor.orgId,userId:actor.userId,csrf:'unused',
        expiresAt:new Date(Date.now()+60000).toISOString()}:null;},
      async membership(_,orgId){return {orgId,roles};},
      async memberships(){return {items:[],next:null};},
      async redeem(){return null;},async rotate(){return null;},async revoke(){},
    },business:async(request,user)=>{
      const response=await f.route(request,user);
      if(request.method==='POST'&&lost&&response.status===201){
        lost=false;
        return new Response(null,{status:503});
      }
      return response;
    },
  });
  const browser=await chromium.launch({channel:'chrome'});
  try{
    for(const width of [1440,1024,390]){
      roles=width===1440?['finance']:actor.roles;
      const page=await browser.newPage({viewport:{width,height:850},hasTouch:width===390});
      page.setDefaultTimeout(5000);
      await page.context().addCookies([{name:'__Host-flowmate',value:'trial',url:server.url.href.replace('http:','https:'),secure:true,httpOnly:true}]);
      await page.goto(server.url.href);
      await page.getByText('没有可见偏好。').waitFor();
      await page.getByLabel('偏好内容').fill(content.text);
      const submit=page.getByText('确认保存偏好');
      expect(await submit.isDisabled()).toBe(true);
      await page.getByRole('checkbox').check();
      const start=performance.now();
      await submit.press('Enter');
      if(width===1440)await page.getByRole('button',{name:'核对原操作'}).click();
      await page.getByText('已更新。').waitFor();
      await page.getByText(content.text,{exact:true}).waitFor();
      const facts=await f.input();
      expect(facts.items).toHaveLength(1);
      console.log('Consent to recall ms',width,Math.round(performance.now()-start));
      await page.getByText('暂停召回').click();
      await page.getByText('恢复召回').waitFor();
      expect((await f.inject()).items).toHaveLength(0);
      await page.getByText('恢复召回').click();
      await page.getByText('暂停召回').waitFor();
      expect((await f.inject()).items).toHaveLength(1);
      await page.getByLabel('搜索偏好').fill('税号');
      await page.getByText('查询偏好').click();
      page.once('dialog',dialog=>void dialog.accept());
      await page.getByText('遗忘',{exact:true}).click();
      await page.getByText(/已停止召回/).waitFor();
      await page.getByText('没有可见偏好。').waitFor();
      expect((await f.inject()).items).toHaveLength(0);
      expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
      await page.close();
    }
  }finally{await browser.close();server.stop(true);await f.database.close();}
},30000);
