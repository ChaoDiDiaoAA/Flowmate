import { expect, test } from 'bun:test';
import { chromium } from 'playwright';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { LocationPicker, openDesktop } from '../../apps/desktop/renderer/src/desktop-navigation/location-picker.tsx';

test('a new host or revision cannot revive an old selection or silently fall back', () => {
  const current = { mode: 'service', connected: true, revision: 3 } as const;
  expect(openDesktop('workspace-detail', 'service', 3, current)).toEqual({ connected: true, active: 'workspace-detail' });
  expect(openDesktop('workspace-detail', 'service', 2, current).active).toBeNull();
  expect(openDesktop('workspace-detail', 'local', 3, current).active).toBeNull();
  expect(openDesktop('workspace-detail', 'service', 3, { ...current, connected: false }).active).toBeNull();
  expect(openDesktop('Performance', 'service', 3, { ...current, connected: false }).active).toBe('Performance');
});

test('a disconnected service exposes recovery without enabling a different writer', () => {
  const html = renderToStaticMarkup(createElement(LocationPicker, {
    mode: 'service', connected: false, revision: 3, onOpen: () => { throw Error('unexpected command'); },
  }));
  expect(html).toContain('后台服务未连接');
  expect(html).toContain('aria-haspopup="dialog"');
  expect(html).not.toContain('class="nav-item"');
  expect(html).toContain('运行与后台');
  for (const label of ['财务工作台', '个人工作台', 'OA 审批', 'Docker 自托管']) {
    expect(html).toMatch(new RegExp('<button[^>]*disabled[^>]*>' + label));
  }
});

test('read-only location changes isolate equal IDs and never schedule work on disconnect or reconnect', async () => {
  const build = await Bun.build({
    entrypoints: ['fixture:locations'], target: 'browser',
    plugins: [{ name: 'location-fixture', setup(builder) {
      builder.onResolve({ filter: /^fixture:locations$/ }, () => ({ path: 'locations', namespace: 'fixture' }));
      builder.onLoad({ filter: /.*/, namespace: 'fixture' }, () => ({
        loader: 'tsx', resolveDir: process.cwd(), contents: `import { createRoot } from 'react-dom/client';
import { LocationPicker } from './apps/desktop/renderer/src/desktop-navigation/location-picker.tsx';
const root = createRoot(document.getElementById('root'));
window.changes = [];
window.showLocations = (state, workspace = '月末复核', revision = 1) => {
  const common = { state:'ready', workspace, workId:41, sessionId:87, stage:17, remainingSeconds:77 };
  root.render(<LocationPicker mode="local" connected revision={revision}
    locations={{ local:common, docker:state === 'ready' ? { ...common, stage:18 } : { state } }}
    onOpen={view=>window.changes.push(view)} />);
};
window.showLocations('ready');`,
      }));
    } }],
  });
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    const page = await browser.newPage();
    page.setDefaultTimeout(3000);
    await page.setContent('<main id="root"></main>');
    await page.addScriptTag({ content: await build.outputs[0].text() });
    const summary = page.getByTestId('location-summary');
    const show = (state: string, workspace = '月末复核', revision = 1) =>
      page.evaluate(args => (window as unknown as {
        showLocations: (state: string, workspace: string, revision: number) => void;
      }).showLocations(args.state, args.workspace, args.revision), { state, workspace, revision });
    await page.getByRole('button', { name: '快捷指令' }).click();
    const docker = page.getByRole('button', { name: 'Docker 自托管' });
    const local = page.getByRole('button', { name: '本地模式' });
    for (const workspace of ['差旅报销', '月末复核', '差旅报销', '月末复核']) {
      await show('ready', workspace);
      await summary.filter({ hasText: workspace }).waitFor();
      expect(await summary.innerText()).toContain('W41 · S87 · 第 17 阶段 · 剩余 77 秒');
    }
    for (let i = 0; i < 10; i++) {
      await docker.click();
      expect(await summary.innerText()).toContain('W41 · S87 · 第 18 阶段');
      if (i < 2) {
        for (const [state, text] of [['offline', '连接已断开'], ['forbidden', '无权查看'],
          ['loading', '正在读取'], ['empty', '没有可查看'], ['ready', '第 18 阶段']]) {
          await show(state);
          await summary.filter({ hasText: text }).waitFor();
          expect(await docker.getAttribute('aria-pressed')).toBe('true');
        }
      }
      await local.click();
      expect(await summary.innerText()).toContain('第 17 阶段 · 剩余 77 秒');
    }
    await show('ready', '月末复核', 2);
    await summary.waitFor({ state: 'hidden' });
    expect(await page.evaluate(() => (window as unknown as { changes: string[] }).changes)).toEqual([]);
  } finally { await browser.close(); }
}, 30000);

test('finance shortcut only shows receipts for the current desktop connection',async()=>{
  const {buildSync}=await import('esbuild');
  const files=buildSync({bundle:true,write:false,outdir:'out',jsx:'automatic',platform:'browser',
    define:{'process.env.NODE_ENV':'"production"'},stdin:{resolveDir:process.cwd(),loader:'tsx',contents:`
      import {createRoot} from 'react-dom/client';
      import {ApprovalEntry} from './apps/desktop/renderer/src/desktop-navigation/approval-entry';
      const root=createRoot(document.querySelector('main'));
      const claim={claimId:'original',provider:'feishu',purpose:'住宿报销',state:'PENDING',
        amountMinor:9000,revision:1,stateSeq:1,invoiceId:'71',workId:'41'};
      window.writes=[];
      window.approvalQuery=async request=>{
        if(!request)return {status:200,scope:'current'};
        if(request.path==='claims/original/reconcile'){
          window.writes.push(request);
          return {status:200,body:{state:'QUEUED'}};
        }
        if(request.path==='claims/original')return {status:200,body:claim};
        return {status:200,body:{items:[claim],next:null}};
      };
      window.show=revision=>root.render(<ApprovalEntry connected mode="local" revision={revision} onOpen={()=>{}}/>);
      window.show(1);`}}).outputFiles;
  const browser=await chromium.launch({channel:'chrome'});
  try{
    const page=await browser.newPage();
    page.setDefaultTimeout(3500);
    await page.route('https://desktop.test/', route=>route.fulfill({contentType:'text/html',body:'<main></main>'}));
    await page.goto('https://desktop.test/');
    await page.addScriptTag({content:files.find(file=>file.path.endsWith('.js'))!.text});
    await page.getByRole('button',{name:'快捷指令'}).click();
    await page.getByRole('dialog',{name:'快捷指令'}).getByRole('button',{name:'OA 审批',exact:true}).click();
    await page.getByText('住宿报销').waitFor();
    const click=(name:string)=>page.getByRole('button',{name,exact:true}).click();
    const writes=()=>page.evaluate(()=>Reflect.get(window,'writes'));
    await click('查看申请 original');
    await click('核验原单');
    await page.keyboard.press('Escape');
    await page.getByText('已取消核验，未提交请求。').waitFor();
    expect(await writes()).toEqual([]);
    await click('查看申请 original');
    await click('核验原单');
    await click('确认核验');
    await page.getByText(/原单核验已排队/).waitFor();
    expect(await writes()).toEqual([{scope:'current',path:'claims/original/reconcile',revision:1,key:expect.any(String)}]);
    await click('核验原单');
    await page.evaluate(()=>Reflect.get(window,'show')(2));
    await page.getByText('住宿报销').waitFor({state:'detached'});
    expect(await writes()).toHaveLength(1);
    expect(await page.locator('dialog[open]').count()).toBe(0);
  }finally{await browser.close();}
},30000);
