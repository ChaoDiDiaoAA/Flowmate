import {test,expect,chromium,type Page} from '@playwright/test';
import {appendFileSync} from 'node:fs';
import {performanceServer} from './performance-server.ts';
import {strategies,visibleRange,validateVersions,type Strategy} from './list-strategies.ts';

const endpoint='/api/v2/workspaces/51000000-1000-4111-8111-000000000007/oa/claims';
async function openExperiment(page:Page,origin:string){
  const path=origin+'/experiment';
  await page.route(path,route=>route.fulfill({contentType:'text/html',body:
    '<meta charset="utf-8"><style>button{display:block;width:100%;height:52px;text-align:left}</style><main></main>'}));
  await page.goto(path);
}
async function runPrototype(page:Page,strategy:Strategy,size:number,offsets:number[]){
  const steps=offsets.map(offset=>({offset,range:visibleRange(strategy,offset,size)}));
  return page.evaluate(async({steps,endpoint,strategy})=>{
    const list=document.querySelector('main')!;
    list.replaceChildren();
    const controller=new AbortController();
    let calls=0,peakRows=0,events=0;
    const start=performance.now(),times:number[]=[];
    const seen=new Map<string,number>();
    const loaded:{claimId:string;revision:number;purpose:string}[]=[];
    const onSelection=()=>events++;
    list.addEventListener('click',onSelection,{signal:controller.signal});
    try{
      for(const {offset,range:[from,to]} of steps){
        const started=performance.now();
        if(strategy==='page'||loaded.length<to){
          const cursor=strategy==='page'?offset:loaded.length;
          const response=await fetch(endpoint+(cursor?'?cursor='+cursor:''),{cache:'no-store',signal:controller.signal});
          calls++;
          if(!response.ok){list.replaceChildren();throw Error('Access rejected')}
          const batch=await response.json();
          if(strategy==='page')loaded.length=0;
          loaded.push(...batch.items);
        }
        const rows=strategy==='page'?loaded:loaded.slice(from,to);
        if(rows.length!==to-from)throw Error('Incomplete visible range');
        const fragment=document.createDocumentFragment();
        const first=strategy==='more'?Math.min(list.childElementCount,rows.length):0;
        if(!first)list.replaceChildren();
        for(const row of rows.slice(first)){
          const button=document.createElement('button');
          button.textContent=row.claimId+' · v'+row.revision+' '+row.purpose;
          button.dataset.claim=row.claimId;
          fragment.append(button);
        }
        list.append(fragment);
        if(strategy==='more'&&list.childElementCount>rows.length)list.replaceChildren(...Array.from(list.children).slice(0,rows.length));
        const ids=Array.from(list.children,el=>el.getAttribute('data-claim'));
        if(new Set(ids).size!==rows.length||rows.some((row,i)=>ids[i]!==row.claimId))throw Error('Duplicate or misplaced claim');
        for(const row of rows){
          if(seen.has(row.claimId)&&seen.get(row.claimId)!==row.revision)throw Error('Stale revision');
          seen.set(row.claimId,row.revision);
        }
        peakRows=Math.max(peakRows,list.childElementCount);
        void list.offsetHeight;
        times.push(performance.now()-started);
      }
    }catch(error){list.replaceChildren();throw error;}
    finally{controller.abort()}
    list.dispatchEvent(new Event('click'));
    return {calls,peakRows,events,first:times[0],turn:times[1],elapsed:performance.now()-start,
      visible:Array.from(seen,([claimId,revision])=>({claimId,revision}))};
  },{steps,endpoint,strategy});
}

test('three isolated list prototypes keep the same claims and remove their listeners',async({},info)=>{
  test.setTimeout(480000);
  const rounds=process.env.FM_PERF_SAMPLES==='20'?20:1;
  const browser=await chromium.launch({channel:'chrome'});
  try{
    for(const size of [100,1000]){
      const server=await performanceServer(size);
      try{
        const expected=Array.from({length:size},(_,i)=>({claimId:'FM-'+(i+1),revision:i%4+1}));
        for(const strategy of strategies){
          for(let cycle=rounds>1?0:1;cycle<=rounds;cycle++){
            const page=await browser.newPage({viewport:{width:1440,height:930}});
            try{
              await openExperiment(page,server.origin);
              for(const temperature of ['cold','warm']){
                const {visible,...sample}=await runPrototype(page,strategy,size,[0,40,0,40,0]);
                expect(sample.events).toBe(0);
                const subset=strategy==='window'?[...expected.slice(0,12),...expected.slice(40,52)]:expected.slice(0,80);
                validateVersions(visible,subset);
                appendFileSync(info.outputPath('strategies.jsonl'),JSON.stringify({size,strategy,cycle,temperature,...sample})+'\n');
              }
              if(cycle===1){
                const stride=strategy==='window'?12:40;
                const all=await runPrototype(page,strategy,size,Array.from({length:Math.ceil(size/stride)},(_,i)=>i*stride));
                validateVersions(all.visible,expected);
                expect(all.events).toBe(0);
                const last=await page.request.get(server.origin+endpoint+'?cursor='+size);
                expect(await last.json()).toEqual({items:[],next:null});
              }
            }finally{await page.close()}
          }
          console.log('Measured',size,strategy,rounds);
        }
      }finally{await server.close()}
    }
  }finally{await browser.close()}
});
test('a lost page and revocation leave no rows from a previous grant',async()=>{
  const server=await performanceServer(100);
  const browser=await chromium.launch({channel:'chrome'});
  try{
    const page=await browser.newPage();
    await openExperiment(page,server.origin);
    for(const strategy of strategies){
      await page.route('**/oa/claims?cursor=40',route=>route.abort('internetdisconnected'),{times:1});
      await expect(runPrototype(page,strategy,100,[0,40])).rejects.toThrow();
      await expect(page.locator('[data-claim]')).toHaveCount(0);
      const restored=await runPrototype(page,strategy,100,[0,40]);
      expect(restored.visible.at(-1)?.revision).toBe(4);
      await page.route('**/oa/claims?cursor=40',route=>route.fulfill({status:403}),{times:1});
      await expect(runPrototype(page,strategy,100,[0,40])).rejects.toThrow('Access rejected');
      await expect(page.locator('[data-claim]')).toHaveCount(0);
    }
    server.revoke();
    for(const strategy of strategies){
      await expect(runPrototype(page,strategy,100,[0])).rejects.toThrow('Access rejected');
      await expect(page.locator('[data-claim]')).toHaveCount(0);
    }
  }finally{await browser.close();await server.close()}
});
