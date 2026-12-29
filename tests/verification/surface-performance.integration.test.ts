import {test,expect} from 'bun:test';
import {createLedgerRoute} from '../../apps/web-api/src/ledger/handler.ts';
import {invoices} from '../visual/performance-scenarios/performance-server.ts';
import {percentile,validateVersions,visibleRange,strategies} from '../visual/performance-scenarios/list-strategies.ts';

test('each candidate preserves every version and rejects incomplete or duplicated pages',()=>{
  for(const count of [100,1000]){
    const entries=invoices(count).map(row=>({claimId:'FM-'+row.jobId,revision:row.item!.revision}));
    for(const strategy of strategies){
      const pages:typeof entries=[];
      for(let offset=0;offset<count;offset+=strategy==='window'?12:40){
        const [start,end]=visibleRange(strategy,offset,count);
        if(strategy==='more')pages.length=0;
        pages.push(...entries.slice(start,end));
      }
      validateVersions(pages,entries);
      expect(()=>validateVersions(pages.slice(1),entries)).toThrow('Incomplete');
      expect(()=>validateVersions([...pages.slice(0,-1),pages[0]!],entries)).toThrow('Unexpected');
      expect(()=>validateVersions([{...pages[0]!,revision:99},...pages.slice(1)],entries)).toThrow('Unexpected');
    }
  }
  expect(percentile(Array.from({length:20},(_,i)=>20-i),0.95)).toBe(19);
  expect(()=>percentile([],0.5)).toThrow();
});

test('the forty-row ledger stops at the final cursor and rechecks access',async()=>{
  const actor={userId:'u1',orgId:'org',roles:['finance']};
  for(const count of [100,1000]){
    let granted=true;
    const route=createLedgerRoute(async()=>granted?invoices(count):null);
    const get=(cursor='',user=actor)=>route(new Request('http://localhost/api/v1/ledger?currency=CNY&limit=40'+
      (cursor?'&cursor='+encodeURIComponent(cursor):'')),user);
    let cursor='',total=0;
    do{
      const response=await get(cursor);
      const page=await response.json();
      expect(page.items).toHaveLength(Math.min(40,count-total));
      for(const row of page.items){
        expect(row.jobId).toBe(count-total++);
        expect(row.item.revision).toBe((row.jobId-1)%4+1);
      }
      cursor=page.next;
      if(cursor&&total===40)expect((await get(cursor,{...actor,userId:'u2'})).status).toBe(422);
    }while(cursor&&total<=count);
    expect(cursor).toBeNull();
    expect(total).toBe(count);
    granted=false;
    expect((await get()).status).toBe(404);
  }
});
