import {expect} from 'bun:test';
import {createWebApi} from '../../../apps/web-api/src/entry.ts';
import {historyRoute} from '../../../apps/web-api/src/oa/history.ts';
import type {ApprovalDatabase} from '../../../packages/core/src/oa/reconcile.ts';

// The browser can lose the response after the revision has committed.
export async function checkReconnect(db:ApprovalDatabase,claimId:string,sessionId:string,reason:string){
  const {chromium}=await import('playwright');
  const origin='https://approval.invalid';
  const sessions=new Set<string>();
  const csrf=crypto.randomUUID();
  const api=createWebApi({
    origin,audit(){},
    source:{
      lookup:async token=>sessions.has(token)?{userId:'applicant',orgId:'org',csrf,
        expiresAt:new Date(Date.now()+120000).toISOString()}:null,
      membership:async()=>({orgId:'org',roles:['applicant']}),
      memberships:async()=>({items:[],next:null}),redeem:async()=>null,rotate:async()=>null,
      revoke:async token=>{sessions.delete(token);},
    },
    operations:{lookupOperation:async()=>null,waitForChange:async()=>{}},
    approvals:{workspaceId:db.scope.workspaceId,allowed:user=>user.userId==='applicant',
      history:historyRoute(db,{allowed:()=>true,opinion:()=>null})},
  });
  const browser=await chromium.launch({channel:'chrome'});
  const keys:string[]=[];
  const statuses:number[]=[];
  try{
    async function open(mobile:boolean){
      const token=crypto.randomUUID();
      sessions.add(token);
      const page=await browser.newPage({isMobile:mobile,hasTouch:mobile,serviceWorkers:'block',
        viewport:mobile?{width:390,height:844}:{width:1440,height:900}});
      page.setDefaultTimeout(7000);
      await page.context().addCookies([{url:origin+'/',name:'__Host-flowmate',value:token,
        httpOnly:true,secure:true,sameSite:'Strict'}]);
      await page.route('**/*',async route=>{
        const req=route.request(),url=new URL(req.url());
        if(url.origin!==origin)return route.abort();
        if(url.pathname.startsWith('/api/')){
          const headers=await req.allHeaders();
          const response=await api(new Request(req.url(),{method:req.method(),headers,body:req.postDataBuffer()}));
          if(req.method()!=='GET'){
            keys.push(headers['idempotency-key']);
            statuses.push(response.status);
            if(keys.length===1&&response.status===201)return route.abort('connectionreset');
          }
          return route.fulfill({status:response.status,headers:Object.fromEntries(response.headers),body:await response.text()});
        }
        const file=/^\/assets\/[\w.-]+$/.test(url.pathname)?url.pathname:'/index.html';
        return route.fulfill({path:'apps/web/dist'+file});
      });
      await page.goto(origin+(mobile?'/mobile/oa':'/c/oa'));
      return {page,token};
    }
    const {page:phone,token}=await open(true);
    await phone.getByRole('button',{name:/住宿原单/}).tap();
    await phone.getByRole('button',{name:'核对申请'}).tap();
    await phone.getByLabel('补充说明').fill(reason);
    await phone.getByRole('button',{name:'保存补件'}).tap();
    await phone.getByRole('button',{name:'核对原操作'}).waitFor();
    const {page:pc}=await open(false);
    await pc.getByRole('button',{name:new RegExp(reason)}).click();
    await pc.getByText('修订 2',{exact:true}).waitFor();
    const text=await pc.locator('body').innerText();
    expect(text).toContain(claimId);
    expect(text).toContain(sessionId);
    await phone.getByRole('button',{name:'核对原操作'}).tap();
    await phone.getByText('补件已保存，请重新预览。').waitFor();
    expect(statuses).toEqual([201,201]);
    expect(keys[0]).toBeTruthy();
    expect(keys[0]).toBe(keys[1]);
    const rows=await db.transaction(async tx=>tx`SELECT revision FROM pa.oa_version WHERE claim_id=${claimId}`);
    expect(rows).toHaveLength(2);
    const operations=await db.transaction(async tx=>tx`SELECT operation_id FROM pa.oa_operation
      WHERE claim_id=${claimId} AND request_id=${keys[0]}`);
    expect(operations).toHaveLength(1);
    sessions.delete(token);
    await phone.getByRole('button',{name:'刷新',exact:true}).tap();
    await phone.getByText(/无权查看/).waitFor();
    expect(await phone.locator('body').innerText()).not.toContain(reason);
    const detail=pc.waitForResponse(response=>new URL(response.url()).pathname.endsWith('/claims/'+claimId));
    await pc.getByRole('button',{name:'刷新',exact:true}).click();
    expect((await detail).status()).toBe(200);
    await pc.getByText('修订 2',{exact:true}).waitFor();
  }finally{await browser.close();}
}
