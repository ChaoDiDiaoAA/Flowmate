import { expect, test } from 'bun:test';
import { buildSync } from 'esbuild';
import { chromium } from 'playwright';
import { createWebApi } from '../../apps/web-api/src/entry.ts';
import { createInvoiceSourceRoute } from '../../apps/web-api/src/oa/invoices.ts';
import { expenseTransfers } from '../../packages/core/src/oa/source.ts';
import { invoiceMinor } from '../../packages/ui/src/invoice-review/invoice-review.tsx';

test('amounts stay in safe integer cents', () => {
  expect(invoiceMinor('0.29')).toBe(29);
  expect(invoiceMinor('218.0')).toBe(21800);
  for (const invalid of ['', '1e2', '-1', '1.009', '1,000', '90071992547409.92']) {
    expect(invoiceMinor(invalid)).toBeNull();
  }
});

test('a decision is bound to its original version and revoked previews are released', async () => {
  const files = buildSync({
    bundle: true, platform: 'browser', write: false, outdir: 'out', jsx: 'automatic',
    define: { 'process.env.NODE_ENV': '"production"' },
    stdin: { loader: 'tsx', resolveDir: process.cwd(), contents: `
      import {createRoot} from 'react-dom/client';
      import {InvoiceReview,postInvoiceReview} from './packages/ui/src/invoice-review/invoice-review.tsx';
      const root=createRoot(document.querySelector('main'));
      const urls=new Set(),create=URL.createObjectURL.bind(URL),drop=URL.revokeObjectURL.bind(URL);
      URL.createObjectURL=blob=>{const url=create(blob);urls.add(url);return url};
      URL.revokeObjectURL=url=>{urls.delete(url);drop(url)};
      window.previews=()=>urls.size;
      window.selectInvoice=(id,roles=['reviewer'],writable=true)=>{
        if(!id){root.render(null);return}
        const read=async signal=>{
          const response=await fetch('/fixture/'+id,{signal});
          if(!response.ok)throw Error(String(response.status));
          const {face,documentVersion}=await response.json();
          const canvas=document.createElement('canvas');
          canvas.width=300;canvas.height=100;
          const ctx=canvas.getContext('2d');
          ctx.fillStyle='white';ctx.fillRect(0,0,300,100);
          ctx.fillStyle='#0f172a';ctx.font='18px sans-serif';
          ctx.fillText(face.number+' · CNY '+face.total,16,40);
          const original=id==='4'?new Blob(['bad'],{type:'image/png'}):await new Promise(resolve=>canvas.toBlob(resolve));
          return {invoiceId:id,documentVersion,face,writable,original,
            target:{document:{id:Number(id),version:'v'+documentVersion},page:1},
            evidence:{text:face.number,boxes:[],history:[]}};
        };
        root.render(<InvoiceReview scope="one" workspaceId="ws" invoiceId={id} roles={roles} readable
          read={read} submit={postInvoiceReview('ws',id,'fixture')} onClose={()=>root.render(null)}/>);
      };
    ` },
  }).outputFiles;
  const face = (id:string) => ({ currency:'CNY', seller:'演示文具店', ...(id === '1'
    ? { number:'A-001', net:'100.00', tax:'13.00', total:'113.00' }
    : { number:'B-002', net:'200.00', tax:'18.00', total:'218.00' }) });
  let version = 1;
  const writes: unknown[] = [];
  const keys: string[] = [];
  const route = createInvoiceSourceRoute({
    allowed: async (actor,action,id) => action==='review' && actor.workspaceId==='ws' && ['1','2'].includes(id!),
    async original(_,id) { return {documentVersion:version,face:face(id)}; },
    async review(_,id,key,revision,input) {
      if (!keys.includes(key)) writes.push({id,revision,...input});
      keys.push(key);
      return {reviewId: 'review-' + id};
    },
    async register(){throw Error('unexpected registration');},
    async trace(){throw Error('unexpected trace');},
    transfers: expenseTransfers({async transaction(){throw Error('unexpected transfer');}}),
  });
  let handle: ReturnType<typeof createWebApi>;
  const server = Bun.serve({hostname:'127.0.0.1',port:0,fetch(req){
    const path = new URL(req.url).pathname;
    if (path.startsWith('/api/')) return handle(req);
    if (path==='/fixture/3') return new Response(null,{status:404});
    if (path.startsWith('/fixture/')) return Response.json({documentVersion:version,face:face(path.slice(9))});
    return new Response('<meta name="viewport" content="width=device-width"><main></main>',{headers:{'Content-Type':'text/html'}});
  }});
  handle=createWebApi({origin:server.url.origin,workspace:route,audit(){},source:{
    async lookup(key){return key==='test'?{userId:'user',orgId:'one',expiresAt:new Date(Date.now()+60000).toISOString(),csrf:'fixture'}:null;},
    async membership(){return {orgId:'one',roles:['reviewer']};},
    async memberships(){return {items:[],next:null};},async redeem(){return null;},async rotate(){return null;},async revoke(){},
  }});
  try {
    const browser=await chromium.launch({channel:'chrome'});
    try {
      const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true});
      page.setDefaultTimeout(4000);
      await page.context().addCookies([{name:'__Host-flowmate',value:'test',secure:true,httpOnly:true,url:server.url.href.replace('http:','https:')}]);
      await page.goto(server.url.href);
      await page.addStyleTag({content:files.find(f=>f.path.endsWith('.css'))!.text});
      await page.addScriptTag({content:files.find(f=>f.path.endsWith('.js'))!.text});
      const select = (id:string,roles=['reviewer'],writable=true) => page.evaluate(args=>
        Reflect.get(window,'selectInvoice')(args.id,args.roles,args.writable),{id,roles,writable});
      const button = (name:string)=>page.getByRole('button',{name,exact:true});
      const confirmation=page.getByRole('checkbox');
      const live=()=>page.evaluate(()=>Reflect.get(window,'previews')());
      for (let round=0;round<3;round++) {
        const elapsed=[];
        for (const id of ['1','2','3']) {
          const start=performance.now();
          await select(id);
          if(id==='3'){
            await page.getByRole('alert').waitFor();
            expect(await live()).toBe(0);
          }else{
            await page.getByText(face(id).number,{exact:true}).waitFor();
            await page.locator('img').evaluate(image=>(image as HTMLImageElement).decode());
            expect(await live()).toBe(1);
            expect(await confirmation.isChecked()).toBe(false);
            await confirmation.check();
          }
          elapsed.push(Math.round(performance.now()-start));
        }
        console.log('Preview and missing original ms',elapsed);
      }
      await select('4');
      await page.getByText(/原件缺失/).waitFor();
      expect(await live()).toBe(0);
      expect(await confirmation.count()).toBe(0);
      await select('1',['finance']);
      await page.getByText(/无复核权限/).waitFor();
      expect(await button('确认接受').count()).toBe(0);
      await select('2',['reviewer'],false);
      await page.getByText('B-002',{exact:true}).waitFor();
      expect(await confirmation.count()).toBe(0);
      await select('1');
      await confirmation.check();
      await page.getByLabel('价税合计',{exact:true}).fill('200.00');
      expect(await confirmation.isChecked()).toBe(false);
      expect(await confirmation.isDisabled()).toBe(true);
      expect(await button('确认接受').isDisabled()).toBe(true);
      await page.getByText('合计差额 ¥87.00').waitFor();
      expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(390);
      await button('合计差额 ¥87.00').tap();
      const dialog = page.getByRole('dialog',{name:'价税合计不一致'});
      expect(await dialog.locator('dd').allTextContents()).toEqual(['¥200.00','¥113.00','¥87.00']);
      await dialog.getByRole('button',{name:'恢复原值'}).tap();
      expect(await confirmation.isChecked()).toBe(false);
      await page.getByLabel('原因（选填）').fill('人工核对');
      await confirmation.check();
      version++;
      await button('确认接受').tap();
      await page.getByText(/已重新读取原件/).waitFor();
      expect(await confirmation.isChecked()).toBe(false);
      expect(await page.getByLabel('原因（选填）').inputValue()).toBe('人工核对');
      expect(writes).toHaveLength(0);
      await confirmation.check();
      await button('确认接受').evaluate((b:HTMLButtonElement)=>{b.click();b.click();});
      await page.getByText('复核已保存 · review-1').waitFor();
      await select('2');
      await page.getByLabel('票面决定').selectOption('RETURN');
      await confirmation.check();
      let lostKey: string | undefined;
      await page.route('**/invoices/2/reviews', async route => {
        lostKey = route.request().headers()['idempotency-key'];
        const response = await route.fetch();
        expect(response.status()).toBe(201);
        expect(await response.json()).toEqual({reviewId:'review-2'});
        await route.abort('failed');
      }, {times:1});
      await button('确认退回').click();
      await page.getByText(/结果待确认/).waitFor();
      expect(await page.getByLabel('价税合计',{exact:true}).isDisabled()).toBe(true);
      await button('按原请求重试').click();
      await page.getByText('复核已保存 · review-2').waitFor();
      if (!lostKey) throw Error('Missing original review key');
      expect(keys.slice(1)).toEqual([lostKey,lostKey]);
      expect(writes).toEqual([
        {id:'1',revision:2,decision:'ACCEPT',amountMinor:11300,taxMinor:1300,seller:'演示文具店',number:'A-001',reason:'人工核对'},
        {id:'2',revision:2,decision:'RETURN',amountMinor:21800,taxMinor:1800,seller:'演示文具店',number:'B-002'},
      ]);
      expect(keys[0]).not.toBe(keys[1]);
      await page.evaluate(()=>window.dispatchEvent(new Event('flowmate:session-change')));
      await page.getByText('当前无权查看该原件。').waitFor();
      expect(await live()).toBe(0);
      expect(await page.locator('body').innerText()).not.toMatch(/B-002|review-2|文具店/);
    } finally { await browser.close(); }
  } finally { await server.stop(true); }
},30000);

test('supplements contain only the text and currently available material revisions', async () => {
  const script = buildSync({
    bundle:true, write:false, outdir:'out', platform:'browser', jsx:'automatic',
    define:{'process.env.NODE_ENV':'"production"'},
    stdin:{loader:'tsx',resolveDir:process.cwd(),contents:`
      import {createRoot} from 'react-dom/client';
      import {useState} from 'react';
      import {SupplementEditor} from './packages/ui/src/supplement/supplement-editor.tsx';
      function Form(){
        const [draft,change]=useState({text:'',materials:[]});
        const [version,update]=useState('v1');
        return <><button onClick={()=>update('v2')}>更新原件</button>
          <SupplementEditor value={draft} change={change} busy={false} documents={[{id:7,version}]}
            submit={value=>window.sent=value}/></>
      }
      createRoot(document.querySelector('main')).render(<Form/>);
    `},
  }).outputFiles.find(f=>f.path.endsWith('.js'))!.text;
  const browser=await chromium.launch({channel:'chrome'});
  try {
    const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true});
    page.setDefaultTimeout(3000);
    await page.setContent('<main></main>');
    await page.addScriptTag({content:script});
    await page.getByLabel('补充说明').fill('附清晰原件');
    await page.getByRole('checkbox').check();
    await page.getByText('更新原件').click();
    const save = page.getByRole('button',{name:'确认保存补件'});
    expect(await save.isDisabled()).toBe(true);
    expect(await page.evaluate(()=>Reflect.get(window,'sent'))).toBeUndefined();
    await page.getByText('清除已选材料').click();
    await page.getByRole('checkbox').check();
    await save.tap();
    expect(await page.evaluate(()=>Reflect.get(window,'sent'))).toEqual({text:'附清晰原件',materials:[{id:7,version:'v2'}]});
  } finally { await browser.close(); }
},30000);
