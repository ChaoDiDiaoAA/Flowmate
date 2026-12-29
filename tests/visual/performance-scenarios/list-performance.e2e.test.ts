import {test,expect,chromium} from '@playwright/test';
import {appendFileSync} from 'node:fs';
import {performanceServer} from './performance-server.ts';

const routes=[
  ['b','work','.work-content .task-row strong','下一页','事项 W21'],
  ['b','invoices','.ledger-summary li button','下一页','发票 '],
  ['c','history','.work-content .task-row strong','更早的记录','发票 31'],
  ['mobile','result','.delivery-list article h3','下一页','候选 21 '],
] as const;

test('Chrome measures the first page and the next versioned page with cold and warm data',async({},info)=>{
  const rounds=process.env.FM_PERF_SAMPLES==='20'?20:1;
  test.setTimeout((rounds+1)*60000+30000);
  const browser=await chromium.launch({channel:'chrome'});
  try{
    for(const size of [100,1000]){
      const server=await performanceServer(size);
      try{
        console.log('Isolation',size,server.origin);
        for(const [surface,key,selector,action,label] of routes){
          server.select(surface);
          const mobile=surface==='mobile';
          const path='/'+surface+'/'+key;
          for(let cycle=rounds>1?0:1;cycle<=rounds;cycle++){
            const page=await browser.newPage({isMobile:mobile,hasTouch:mobile,deviceScaleFactor:mobile?2:1,
              viewport:mobile?{width:390,height:844}:{width:1440,height:930}});
            try{
              page.setDefaultTimeout(8000);
              await page.addInitScript(()=>{
                const reading={lcp:0,cls:0,interaction:0,first:false};
                Reflect.set(window,'metrics',reading);
                for(const type of ['largest-contentful-paint','layout-shift','event','first-input']){
                  new PerformanceObserver(entries=>{
                    for(const entry of entries.getEntries()){
                      if(type==='largest-contentful-paint')reading.lcp=entry.startTime;
                      else if(type==='layout-shift'){
                        if(!Reflect.get(entry,'hadRecentInput'))reading.cls+=Number(Reflect.get(entry,'value'));
                      }else if(type==='first-input'||Reflect.get(entry,'interactionId')){
                        reading.first=true;
                        reading.interaction=Math.max(reading.interaction,entry.duration);
                      }
                    }
                  }).observe({type,buffered:true,durationThreshold:16} as PerformanceObserverInit);
                }
              });
              const profile=await page.context().newCDPSession(page);
              const heap=async()=>Math.round((await profile.send('Runtime.getHeapUsage')).usedSize/1024);
              for(const temperature of ['cold','warm']){
                const start=server.requests.length;
                await page.goto(server.origin+path);
                if(mobile){
                  const receipts=page.getByRole('button',{name:'结果与回执',exact:true});
                  await receipts.waitFor();
                  await page.waitForFunction(()=>Reflect.get(window,'metrics').lcp>0);
                  await receipts.tap();
                }
                const row=page.locator(selector).first();
                await row.waitFor();
                const first=await row.innerText();
                const before=await heap();
                await page.waitForFunction(()=>Reflect.get(window,'metrics').lcp>0);
                const next=page.getByRole('button',{name:action,exact:true});
                const t=performance.now();
                if(mobile)await next.tap();else await next.click();
                const expected=key==='invoices'?label+(size-20):label;
                await expect(row).toContainText(expected);
                expect(await row.innerText()).not.toBe(first);
                const turn=Math.round(performance.now()-t);
                const after=await heap();
                // Record the longest delivered Event Timing entry for this short journey.
                await page.waitForFunction(()=>Reflect.get(window,'metrics').first===true);
                await page.evaluate(()=>new Promise<void>(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
                const metrics=await page.evaluate(()=>({
                  ...Reflect.get(window,'metrics'),nodes:document.getElementsByTagName('*').length,
                  resources:performance.getEntriesByType('resource').length,
                }));
                const {jsEventListeners}=await profile.send('Memory.getDOMCounters');
                const sample={size,path,cycle,temperature,turn,...metrics,jsEventListeners,requests:server.requests.length-start,
                  peakKiB:Math.max(before,after)};
                appendFileSync(info.outputPath('web.jsonl'),JSON.stringify(sample)+'\n');
                expect(sample.lcp).toBeGreaterThan(0);
                if(rounds>1&&cycle>0){
                  expect(sample.lcp).toBeLessThanOrEqual(2500);
                  expect(sample.interaction).toBeLessThanOrEqual(200);
                  expect(sample.cls).toBeLessThanOrEqual(0.1);
                }
                expect(sample.requests).toBeGreaterThanOrEqual(3);
              }
            }finally{await page.close()}
          }
          console.log('Measured',path,size,rounds);
        }
      }finally{await server.close()}
    }
  }finally{await browser.close()}
});
