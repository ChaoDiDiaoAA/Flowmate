import {test,expect,_electron} from '@playwright/test';
import {execFileSync} from 'node:child_process';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {appendFileSync} from 'node:fs';
import {cleanupResources,mkdtemp,closeDesktopFixture} from '../../support/resources.ts';

test.afterEach(cleanupResources);

test('the desktop opens a bounded invoice page from both local collections',async({},info)=>{
  const rounds=process.env.FM_PERF_SAMPLES==='20'?20:1;
  test.setTimeout((rounds+1)*45000+90000);
  const env:Record<string,string>={FLOWMATE_TEST_MODE:'1'};
  for(const key of ['PATH','Path','SystemRoot','SYSTEMROOT','COMSPEC','PATHEXT','TEMP','TMP','WINDIR','USERPROFILE','HOME','LOCALAPPDATA','APPDATA']){
    if(process.env[key])env[key]=process.env[key]!;
  }
  for(const size of [100,1000]){
    const root=await mkdtemp(join(tmpdir(),'flowmate-perf-'));
    execFileSync('bun',['--no-env-file','tests/visual/performance-scenarios/invoice-sample.ts',root,String(size)],
      {windowsHide:true,timeout:60000});
    for(let cycle=rounds>1?0:1;cycle<=rounds;cycle++){
      const start=performance.now();
      const app=await _electron.launch({executablePath:resolve('node_modules/electron/dist/electron.exe'),
        args:[resolve('out/main/index.js')],env:{...env,FLOWMATE_TEST_USER_DATA_ROOT:root}});
      try{
        const page=await app.firstWindow();
        const open=page.locator('.rail').getByRole('button',{name:'发票',exact:true});
        await open.waitFor();
        const firstWindow=Math.round(performance.now()-start);
        const memory=()=>app.evaluate(({app})=>app.getAppMetrics().reduce((n,p)=>n+p.memory.workingSetSize,0));
        for(const temperature of ['cold','warm']){
          const initial=await memory();
          const entered=performance.now();
          await open.click();
          const rows=page.locator('[data-invoice-document]');
          await expect(rows).toHaveCount(20,{timeout:12000});
          const first=await rows.first().getAttribute('data-invoice-document');
          const ready=Math.round(performance.now()-entered);
          const visible=await memory();
          const next=page.getByRole('navigation',{name:'发票分页'}).getByRole('button',{name:'下一页'});
          const change=performance.now();
          await next.click();
          await expect(rows.first()).not.toHaveAttribute('data-invoice-document',first!);
          const turn=Math.round(performance.now()-change);
          const ids=await rows.evaluateAll(items=>items.map(row=>row.getAttribute('data-invoice-document')));
          expect(ids).not.toContain(first);
          expect(new Set(ids).size).toBe(ids.length);
          const changeStarted=performance.now();
          const selected=ids[0]!;
          await page.locator('[data-invoice-document="'+selected+'"]').click();
          await expect(page.locator('.invoice-product-title h1')).toHaveText('Invoice '+selected.padStart(6,'0'));
          await expect(page.getByText('原件版本 v1',{exact:true})).toBeVisible();
          const switchMs=Math.round(performance.now()-changeStarted);
          await page.getByRole('button',{name:/返回发票列表/}).click();
          await expect(rows.first()).toHaveAttribute('data-invoice-document',selected);
          const peakKiB=Math.max(initial,visible,await memory());
          appendFileSync(info.outputPath('desktop.jsonl'),JSON.stringify({size,cycle,temperature,firstWindow,
            ready,turn,switchMs,peakKiB,first,second:ids[0],nodes:await page.locator('*').count()})+'\n');
          await page.locator('.rail').getByRole('button',{name:'处理历史',exact:true}).click();
          await expect(rows).toHaveCount(0);
        }
      }finally{await closeDesktopFixture(app,root)}
      if(cycle%5===0)console.log('desktop',size,cycle);
    }
  }
});
