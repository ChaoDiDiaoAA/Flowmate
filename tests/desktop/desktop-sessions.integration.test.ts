import { expect, test } from 'bun:test';
import { buildSync } from 'esbuild';
import { chromium } from 'playwright';

test('history binds confirmation to one message, clears revoked text and keeps replacement folders distinct', async () => {
  const files = buildSync({
    bundle: true, write: false, outdir: 'out', platform: 'browser', jsx: 'automatic',
    define: { 'process.env.NODE_ENV': '"production"' },
    stdin: { resolveDir: process.cwd(), loader: 'tsx', contents: `
      import {createRoot} from 'react-dom/client';
      import {SessionHistory} from './apps/desktop/renderer/src/session-history.tsx';
      import {SessionCompaction} from './apps/desktop/renderer/src/session-compaction.tsx';
      import {PrivateFolders} from './apps/desktop/renderer/src/folders/private-folders.tsx';
      const commit={commitRevision:2,leafId:'second',entryCount:2};
      const items=['first','second'].map((entryId,sequence)=>({entryId,sequence,canSelect:true,
        type:'message',parentId:sequence?'first':null,timestamp:0,originSessionId:98}));
      const ok=data=>({ok:true,data});
      window.forks=[];window.selected=[];window.folder=1;window.opens=0;window.compactions=0;
      window.flowmate={
        querySessionHistory:async()=>ok({session:{sessionId:98},commit,items,nextAfterSequence:null}),
        querySessionHistoryEntry:async({entryId})=>window.revoked && entryId==='second'
          ? {ok:false,error:{code:'session_scope_revoked'}}
          : ok({commit,summary:items.find(row=>row.entryId===entryId),partIndex:0,offset:0,
            part:{kind:'text',text:entryId+' body'},fields:{type:'message',role:'assistant'}}),
        forkSession:async input=>{
          window.forks.push(input);
          return ok({sourceSessionId:98,selectedEntryId:window.forks.length===1?'first':'second',session:{sessionId:99}});
        },
        querySessionCompaction:async()=>ok({sessionId:98,manualAllowed:true}),
        compactSession:async()=>{window.compactions++}
      };
      const port={list:async()=>[{id:window.folder,name:'月末复核',sessionCount:window.folder,revision:1}]};
      createRoot(document.querySelector('main')).render(<>
        <SessionHistory compact hostReady sessionId={98} hostEpoch={1} navigationToken={1} selectionToken={1}
          initialForkRequest={null} captureSelection={()=>()=>true} onForkRequest={()=>{}}
          onFork={async()=>{window.opens++;return true}} messageLabels={new Map([['first','原问题'],['second','原回答']])}/>
        <SessionCompaction identity={{sessionId:98,hostEpoch:1,runId:null,selectionToken:1}} hostReady
          refreshToken={1} modelId="removed" models={[{id:'other',name:'另一模型'}]} onModelChange={()=>{}}/>
        <PrivateFolders scope="personal" port={port} changeFolder={id=>window.selected.push(id)}/>
      </>);
    ` },
  }).outputFiles;
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    const page = await browser.newPage();
    page.setDefaultTimeout(4000);
    await page.route('https://sessions.invalid/', route => route.fulfill({contentType:'text/html', body:'<main></main>'}));
    await page.goto('https://sessions.invalid/');
    for (const file of files) {
      if (file.path.endsWith('.css')) await page.addStyleTag({content:file.text});
      else await page.addScriptTag({content:file.text});
    }
    const button = (name: string) => page.getByRole('button', {name,exact:true});
    const entry = (id: string) => page.getByTestId('history-entry-' + id);
    const body = page.getByTestId('history-text');
    const read = (name: string) => page.evaluate(key => Reflect.get(window,key), name);
    await entry('first').click();
    await button('创建会话分支').click();
    await entry('second').click();
    expect(await button('确认创建分支').count()).toBe(0);
    await page.getByText('second body').waitFor();
    await button('创建会话分支').click();
    await page.getByText('来源 S98 · 当前列表消息 2').waitFor();
    expect(await page.getByLabel('分支名称').evaluate(el => el === document.activeElement)).toBe(true);
    await button('取消').click();
    expect(await button('创建会话分支').evaluate(el => el === document.activeElement)).toBe(true);
    expect(await read('forks')).toEqual([]);
    await button('创建会话分支').click();
    await button('确认创建分支').click();
    await page.getByText(/分支回执与原消息不符/).waitFor();
    expect(await read('opens')).toBe(0);
    await button('检查原分支请求').click();
    await page.getByText('已打开新会话分支。').waitFor();
    const requests = await read('forks');
    expect(requests).toHaveLength(2);
    expect(requests[1]).toEqual(requests[0]);
    expect(requests[0]).toMatchObject({sourceSessionId:98,targetEntryId:'second'});
    expect(await read('opens')).toBe(1);
    expect(await button('检查原分支请求').count()).toBe(0);
    await page.evaluate(() => Reflect.set(window,'revoked',true));
    await button('刷新历史').click();
    await page.getByText('暂无法读取所选记录。').waitFor();
    expect(await body.count()).toBe(0);
    expect(await button('创建会话分支').isDisabled()).toBe(true);
    await entry('first').click();
    await page.getByText('first body').waitFor();
    expect(await button('整理上下文').isDisabled()).toBe(true);
    expect(await page.getByLabel('整理模型').inputValue()).toBe('removed');
    expect(await read('compactions')).toBe(0);
    await button('改名 月末复核').click();
    await page.getByLabel('目录名称').fill('不应带到新目录');
    await page.evaluate(() => {Reflect.set(window,'folder',2);window.dispatchEvent(new Event('pageshow'));});
    await page.getByText('2 个会话').waitFor();
    expect(await page.getByLabel('目录名称').inputValue()).toBe('');
    await page.getByRole('button',{name:/月末复核.*2 个会话/}).click();
    expect(await read('selected')).toEqual([1,2]);
  } finally { await browser.close(); }
}, 30000);
