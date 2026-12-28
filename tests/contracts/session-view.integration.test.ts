import { expect, test } from 'bun:test';
import { chromium } from 'playwright';
import { buildSync } from 'esbuild';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { mkdtempSync } from '../support/resources.ts';
import { InMemoryCredentialStore } from '@earendil-works/pi-ai';
import { PiAgentAdapter } from '../../packages/runtime-pi/src/session.ts';
import { createFolderSessions } from '../../apps/web-api/src/folder-sessions/handler.ts';
import { createDatabaseCoordinator } from '../../packages/core/src/storage/write-coordinator.ts';
import { migrateScope } from '../../packages/core/src/storage/scope-migration.ts';
import { legacyScope, assignments } from '../support/legacy-scope.ts';

test('a revoked source blocks the branch before copying or persisting another session', async () => {
  const copy = legacyScope().restore('no-copy');
  migrateScope(copy, assignments);
  copy.exec("UPDATE scoped_folders SET name='月末复核' WHERE org_id='one'");
  copy.exec("INSERT INTO scoped_references VALUES('one','a','month',1,'source',9,1)");
  const database = createDatabaseCoordinator(copy);
  const root = mkdtempSync(join(tmpdir(), 'flowmate-session-view-'));
  const agent = new PiAgentAdapter({ cwd: root, agentDir: root, credentials: new InMemoryCredentialStore() });
  let allowed = true;
  let checks = 0;
  const route = createFolderSessions({ database, agent, invalidate() {},
    reference() { checks++; return allowed ? { revision: 1, ticket: '原票' } : null; },
  });
  const actor = { orgId: 'one', userId: 'a', roles: ['applicant'] };
  const url = 'https://workspace.test/api/v1/me/folders/1/sessions/1';
  try {
    expect((await route(new Request(url), actor)).status).toBe(200);
    allowed = false;
    const before = copy.query('SELECT count(*) FROM sessions').get();
    const result = await route(new Request(url + '/branches', {
      method: 'POST', body: JSON.stringify({ messageId: 21, title: '分支' }),
      headers: { 'Content-Type': 'application/json', 'If-Match': '"1"', 'Idempotency-Key': 'branch' },
    }), actor);
    expect(result.status).toBe(404);
    expect(checks).toBe(2);
    expect(await result.text()).not.toContain('原票');
    expect(copy.query('SELECT count(*) FROM sessions').get()).toEqual(before);
  } finally { await agent.close(); await database.close(); }
});

test('same-name folders keep separate drafts and continue only the missing events', async () => {
  const files = buildSync({
    write: false, outdir: 'out', bundle: true, platform: 'browser', jsx: 'automatic',
    define: { 'process.env.NODE_ENV': '"production"' },
    stdin: { resolveDir: process.cwd(), loader: 'tsx', contents: `
      import {createRoot} from 'react-dom/client';
      import {useState} from 'react';
      import {FolderSelector} from './packages/ui/src/folders/folder-selector.tsx';
      import {SessionDirectory} from './packages/ui/src/session-directory/session-directory.tsx';
      import {BoundComposer} from './packages/ui/src/assistant/bound-composer.tsx';
      import {RemoveFolder} from './packages/ui/src/folder-removal/remove-folder.tsx';
      import {FolderPreferences} from './packages/ui/src/preferences/folder-preferences.tsx';
      const preferences=async()=>{
        if(window.restricted)throw 403;
        return {items:[],next:null};
      };
      let rows=[1,2].map(id=>({id,rev:1,name:'月末复核',sessionCount:id}));
      const folders={list:async()=>rows};
      window.events=[];
      const accepted={sessionId:98,inputId:7,runId:9};
      const assistant={
        async send(){window.events.push('send');return accepted},
        async query(){window.events.push('read');return accepted},
        async *subscribe(address,runId,after){
          window.events.push(after);
          const frame={...address,runId,kind:'delta'};
          yield {...frame,sequence:1,text:'第一段'};
          if(!after){yield {...frame,sequence:3,text:'不连续'};return}
          yield {...frame,sequence:2,kind:'done',text:'第二段'};
        }
      };
      function Directory({folder,invalidate,open}){
        const sessionId=folder.id===1?98:102;
        const session={sessionId,title:'S'+sessionId,archived:false,rev:1};
        const port={
          list:async()=>({items:[session],next:null}),
          detail:async()=>{
            if(window.delay)await new Promise(resolve=>{window.release=resolve});
            return {session,provider:'native',referenceIds:[]};
          }
        };
        return <>
          <SessionDirectory port={port} open={id=>open({folderId:folder.id,sessionId:id})}/>
          <RemoveFolder scope="example" folder={folder} invalidate={invalidate}
            confirmRemoval={async()=>{rows=rows.filter(item=>item.id!==folder.id);return 'removed'}}/>
        </>;
      }
      function Fixture(){
        const [address,open]=useState(null);
        const [scope,setScope]=useState('example');
        window.selectScope=setScope;
        return <>
          <FolderSelector port={folders}>{(folder,invalidate)=>
            <Directory folder={folder} open={open} invalidate={id=>{
              invalidate(id);open(previous=>previous?.folderId===id?null:previous);
            }}/>
          }</FolderSelector>
          <BoundComposer scope={scope} address={address} port={assistant}/>
          <FolderPreferences scope={scope} folderId={2} source={{kind:'message',sourceSessionId:102,sourceMessageId:77}} enabled
            engine="Native" list={preferences} change={()=>{throw Error('unexpected write')}}/>
        </>;
      }
      createRoot(document.querySelector('main')).render(<Fixture/>);
    ` },
  }).outputFiles;
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true });
    page.setDefaultTimeout(4000);
    await page.route('https://workspace.test/', route => route.fulfill({ contentType: 'text/html', body: '<main></main>' }));
    await page.goto('https://workspace.test/');
    await page.addStyleTag({ content: files.find(file=>file.path.endsWith('.css'))!.text });
    await page.addScriptTag({ content: files.find(file=>file.path.endsWith('.js'))!.text });
    const click = (name: string) => page.getByRole('button',{name,exact:true}).click();
    const folders = page.locator('.fm-folders button[aria-pressed]');
    const draft = page.getByLabel('消息',{exact:true});
    await click('S98');
    await draft.fill('A 问题');
    await click('发送');
    await click('继续接收回答');
    const resume = page.getByRole('dialog',{name:'继续接收回答'});
    expect(await resume.innerText()).toContain('1 次');
    await page.keyboard.press('Escape');
    expect(await page.evaluate(()=>Reflect.get(window,'events'))).toEqual(['send',0,'read']);
    expect(await page.locator('article').innerText()).not.toContain('不连续');
    await draft.fill('A 草稿');
    await folders.nth(1).tap();
    await click('S102');
    await page.getByRole('heading',{name:'会话 S102',exact:true}).waitFor();
    expect(await draft.inputValue()).toBe('');
    await draft.fill('B 草稿');
    await folders.first().tap();
    await click('S98');
    await page.getByText('第一段第二段',{exact:true}).waitFor();
    expect(await draft.inputValue()).toBe('A 草稿');
    await folders.nth(1).tap();
    await click('S102');
    await page.getByRole('heading',{name:'会话 S102',exact:true}).waitFor();
    expect(await draft.inputValue()).toBe('B 草稿');
    await folders.first().tap();
    await page.evaluate(()=>Reflect.set(window,'delay',true));
    await click('S98');
    await page.waitForFunction(()=>typeof Reflect.get(window,'release')==='function');
    await click('删除文件夹');
    await click('确认删除');
    await page.waitForFunction(()=>document.querySelectorAll('.fm-folders button[aria-pressed]').length===1);
    await page.evaluate(()=>Reflect.get(window,'release')());
    await page.getByText('S102',{exact:true}).waitFor();
    expect(await page.locator('body').innerText()).not.toMatch(/S98|第一段|A 问题|1 个会话/);
    expect(await draft.inputValue()).toBe('B 草稿');
    expect(await page.evaluate(()=>Reflect.get(window,'events'))).toEqual(['send',0,'read',1]);
    const preference = page.getByLabel('偏好内容');
    await page.getByText('会话 102 · 消息 77').waitFor();
    await preference.fill('失权后不得显示');
    await page.getByLabel('搜索偏好').fill('旧内容');
    await page.evaluate(()=>Reflect.set(window,'restricted',true));
    await click('查询偏好');
    await page.getByText(/当前目录的偏好已不可用/).waitFor();
    expect(await preference.inputValue()).toBe('');
    expect(await preference.isDisabled()).toBe(true);
    expect(await page.getByText('会话 102 · 消息 77').count()).toBe(0);
    expect(await page.getByLabel('搜索偏好').inputValue()).toBe('');
    await page.evaluate(()=>Reflect.set(window,'restricted',false));
    await click('查询偏好');
    await preference.fill('已恢复');
    await page.getByText('会话 102 · 消息 77').waitFor();
    for (const scope of ['other','example']) {
      await page.evaluate(value=>Reflect.get(window,'selectScope')(value),scope);
      await page.waitForFunction(()=>document.querySelector('textarea')?.value==='');
      await draft.fill('仅本主体');
    }
  } finally { await browser.close(); }
},30000);
