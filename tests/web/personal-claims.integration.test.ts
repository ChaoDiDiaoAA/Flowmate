import {expect,test} from 'bun:test';
import {chromium} from 'playwright';
import {draftRequest} from '../../packages/contracts/src/oa-claim';
import {revisionRequest} from '../../packages/contracts/src/oa-state';

test('personal claims keep the source, session, revision history and submission receipt separate',async () => {
  const entry = `
    import {useState} from 'react';
    import {createRoot} from 'react-dom/client';
    import {PersonalClaimPage} from './apps/web/src/components/c/applicant/personal-claim.tsx';
    import '@flowmate/ui/theme.css';

    const mobile = location.pathname.startsWith('/mobile/');
    const scenario = location.search.slice(1);
    const roles = scenario === 'finance' ? ['finance'] : ['applicant'];
    const source = {workId:'41', itemId:'7', invoiceId:'10', dispositionRequestId:'accepted-7', provider:'feishu'};
    function Fixture() {
      const [selection,select] = useState(scenario === 'existing'
        ? {claim:{claimId:'FM-240', sessionId:'S102'}} : scenario === 'missing' ? {} : {source});
      return <PersonalClaimPage {...selection} scope={JSON.stringify(['team',mobile?'phone':'pc'])}
        workspaceId="ws" csrf="local-fixture" roles={roles} mobile={mobile}
        openOriginal={invoiceId => document.title = 'invoice ' + invoiceId}
        openSession={link => document.title = link.claimId + '/' + link.sessionId}
        onCreated={(claimId,sessionId) => {
          select({claim:{claimId,sessionId}});
          document.title = 'created ' + claimId + '/' + sessionId;
        }}
        onRevoked={() => {document.title = 'revoked';}}/>;
    }
    createRoot(document.querySelector('main')).render(<Fixture/>);
  `;
  const bundle = await Bun.build({entrypoints:['./personal-claims.tsx'],files:{'./personal-claims.tsx':entry},
    target:'browser',minify:true,define:{'process.env.NODE_ENV':JSON.stringify('production')}});
  expect(bundle.success).toBe(true);
  const js = await bundle.outputs.find(file=>file.path.endsWith('.js'))!.text();
  const css = await bundle.outputs.find(file=>file.path.endsWith('.css'))!.text();
  const browser = await chromium.launch({channel:'chrome'});
  try {
    for (const mobile of [false,true]) {
      const page = await browser.newPage({viewport:mobile ? {width:390,height:844} : {width:1440,height:930},
        isMobile:mobile,hasTouch:mobile,serviceWorkers:'block'});
      page.setDefaultTimeout(6000);
      const errors:string[] = [];
      page.on('pageerror',error=>errors.push(error.message));
      const button = (name:string) => page.getByRole('button',{name,exact:true});
      const path = mobile ? '/mobile/oa' : '/c/oa';
      const visit = (mode:string) => page.goto('https://personal.invalid'+path+'?'+mode);
      const base = '/api/v2/workspaces/ws/oa/';
      const source = {workId:'41',itemId:'7',provider:'feishu',dispositionRequestId:'accepted-7'};
      const description = '住'.repeat(201);
      const revisions:unknown[] = [];
      const drafts:unknown[] = [];
      const confirms:string[] = [], lookups:string[] = [];
      let originalReads=0, denied=false, mismatched=false;
      let revision=1, stateSeq=1;
      const original = {seq:1,revision:1,instanceId:'FS-840',action:'REJECTED',source:'verified'};
      const current = () => ({claimId:'FM-240',revision,stateSeq,state:revision===1?'REJECTED':'DRAFT'});
      const history = () => stateSeq===1 ? [original] : [original,{...original,seq:2}];

      await page.route('**/*',async route=>{
        const request = route.request(), url = new URL(request.url()), endpoint = url.pathname;
        const json = (data:unknown,status=200) => route.fulfill({status,json:data});
        if (url.origin!=='https://personal.invalid') return route.abort();
        if (endpoint===path) return route.fulfill({contentType:'text/html',body:
          '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><style>'+css+
          '</style><main class="fm-frame" data-single="true"></main><script type="module" src="/app.js"></script>'});
        if (endpoint==='/app.js') return route.fulfill({contentType:'text/javascript',body:js});
        if (!endpoint.startsWith(base)) return route.abort();
        const api=endpoint.slice(base.length), headers=request.headers();
        if (headers['x-flowmate-view']==='finance') errors.push('finance view requested');
        if (denied) return json({},403);
        if (request.method()==='GET') {
          if (api==='sessions/S103/claim') return json({claimId:'FM-241',revision:1,stateSeq:0,state:'DRAFT'});
          if (api==='claims/FM-241') return json({...source,claimId:'FM-241',invoiceId:'10',sessionId:'S103',
            purpose:'新增住宿申请',amountMinor:21800,state:'DRAFT',revision:1,stateSeq:0,history:[]});
          if (api==='sessions/S102/claim') return json(mismatched ? {...current(),claimId:'FM-231'} : current());
          if (api==='claims/FM-240' && url.search==='?revision=1') {
            originalReads++;
            if (headers['x-flowmate-view']!=='personal') errors.push('missing personal history view');
            return json({claimId:'FM-240',revision:1,stateSeq:2,state:'REJECTED',
              history:history().map(event=>({...event,opinion:'受限原文'}))});
          }
          if (api==='claims/FM-240' && !url.search) return json({...current(),sessionId:'S102',
            workId:'41',itemId:'7',invoiceId:'10',provider:'feishu',amountMinor:128600,
            purpose:revision===1?'南京项目住宿报销':description,history:revision===1?history():
              [...history(),{seq:3,revision:2,action:'DRAFT',source:'revision'}]});
          if (api==='operations/by-key') {
            lookups.push(url.searchParams.get('key') ?? '');
            return json({operationId:'queue-receipt',state:'QUEUED'});
          }
        }
        if (request.method()==='POST' && headers['x-flowmate-csrf']==='local-fixture' && headers['idempotency-key']) {
          const body=request.postDataJSON();
          if (api==='drafts') {
            drafts.push(body);
            if (!draftRequest.safeParse(body).success) return json({},422);
            return json({claimId:'FM-241',sessionId:'S103',revision:1,amountMinor:21800},201);
          }
          if (headers['if-match']!=='"'+revision+'"') return json({},412);
          if (api==='claims/FM-240/revise') {
            if (!revisionRequest.safeParse(body).success) return json({code:'input_invalid'},422);
            revisions.push(body);
            if (stateSeq===1) {
              stateSeq=2;
              return json({code:'stale_revision'},412);
            }
            revision=2; stateSeq=3;
            return json({...current(),sessionId:'S102',itemId:'7'},201);
          }
          if (api==='drafts/FM-240/preview' && body.expectedRevision===2)
            return json({confirmation:'11111111-1111-4111-8111-111111111111',
              expiresAt:new Date(Date.now()+60000).toISOString(),amountMinor:128600});
          if (api==='drafts/FM-240/confirm' && body.expectedRevision===2 &&
              body.confirmation==='11111111-1111-4111-8111-111111111111') {
            confirms.push(headers['idempotency-key']);
            return route.abort('connectionreset');
          }
        }
        errors.push(request.method()+' '+api);
        return json({},404);
      });

      await visit('finance');
      await page.getByText(/当前身份无权办理/).waitFor();
      expect(await button('保存草稿').count()).toBe(0);
      await visit('missing');
      await page.getByText(/先选择本人获准/).waitFor();
      expect(await button('保存草稿').count()).toBe(0);
      await visit('new');
      await button('查看原件').click();
      expect(await page.title()).toBe('invoice 10');
      if (mobile) await button('核对申请').click();
      await page.getByLabel('报销事由').fill('新增住宿申请');
      await button('保存草稿').click();
      await page.locator('article').getByText('新增住宿申请',{exact:true}).waitFor();
      expect(await page.title()).toBe('created FM-241/S103');
      expect(await page.getByText(/票据与处置凭证/).count()).toBe(0);
      expect(await button('保存草稿').count()).toBe(0);
      expect(drafts).toEqual([{...source,purpose:'新增住宿申请'}]);

      await visit('existing');
      await page.getByText('南京项目住宿报销',{exact:true}).waitFor();
      await button('原会话 S102').click();
      await page.waitForFunction(()=>document.title==='FM-240/S102');
      if (mobile) await button('核对申请').click();
      const reason=page.getByRole('textbox',{name:'补充说明',exact:true});
      await reason.fill('   ');
      await page.getByText('补充说明不能为空。').waitFor();
      expect(await button('保存补件').isDisabled()).toBe(true);
      await reason.fill('住'.repeat(1001));
      await page.getByText('补充说明不能超过 1000 字。').waitFor();
      await button('保存补件').click();
      await page.getByText(/操作未完成/).waitFor();
      expect(revisions).toEqual([]);
      expect(await reason.inputValue()).toBe('住'.repeat(1001));
      await reason.fill(description);
      await button('保存补件').click();
      await page.getByText(/版本变化/).waitFor();
      expect(await reason.inputValue()).toBe(description);
      await button('刷新').click();
      await page.getByText(/流转记录 · 2/).waitFor();
      if (mobile) await button('核对申请').click();
      expect(await reason.inputValue()).toBe(description);
      expect(revisions).toHaveLength(1);
      await button('保存补件').click();
      await page.getByText('修订 2',{exact:true}).waitFor();
      expect(revisions).toEqual([1,2].map(expectedSeq=>({expectedRevision:1,expectedSeq,reason:description})));
      expect(confirms).toEqual([]);
      const priorSends=confirms.length;
      const reading=performance.now();
      await button('查看原版记录').click();
      const originalPanel=page.getByRole('dialog',{name:'原版记录'});
      await originalPanel.getByText('FM-240 · v1 · 会话 S102').waitFor();
      await originalPanel.getByText(/FS-840/).first().waitFor();
      expect(await originalPanel.getByText(/受限原文/).count()).toBe(0);
      await button('返回当前申请').click();
      await page.getByText('修订 2',{exact:true}).waitFor();
      expect(originalReads).toBe(1);
      expect(confirms).toHaveLength(0);
      const readMs=Math.round(performance.now()-reading);
      const sendsDuringHistory=confirms.length-priorSends;
      await page.evaluate(()=>{document.title='checking'});
      await button('原会话 S102').click();
      await page.waitForFunction(()=>document.title==='FM-240/S102');
      await button('核实预览').click();
      await button('确认送审').click();
      await page.getByText(/原操作号 queue-receipt/).waitFor();
      expect(confirms).toHaveLength(1);
      expect(lookups).toEqual(confirms);
      expect(await page.getByText('已在本地排队',{exact:true}).count()).toBe(1);
      expect(await page.getByRole('button',{name:/审批通过|驳回申请|代批/}).count()).toBe(0);

      mismatched=true;
      await page.evaluate(()=>{document.title='unchanged'});
      await button('原会话 S102').click();
      await page.getByText(/申请权限已失效/).waitFor();
      expect(await page.title()).toBe('revoked');
      expect(await page.getByText(/南京项目住宿报销|FS-840/).count()).toBe(0);
      mismatched=false;
      await visit('existing');
      await page.getByText('修订 2',{exact:true}).waitFor();
      await button('查看原版记录').click();
      await originalPanel.getByText(/FS-840/).first().waitFor();
      await page.evaluate(()=>window.dispatchEvent(new Event('flowmate:session-change')));
      await page.getByText(/申请权限已失效/).waitFor();
      expect(await originalPanel.count()).toBe(0);
      await visit('existing');
      await page.getByText('修订 2',{exact:true}).waitFor();
      denied=true;
      const denial=performance.now();
      await button('查看原版记录').click();
      await page.getByText(/申请权限已失效/).waitFor();
      expect(await page.getByRole('region',{name:'我的审批'}).count()).toBe(0);
      expect(confirms).toHaveLength(1);
      console.log('Claim reads',JSON.stringify({mobile,readMs,deniedMs:Math.round(performance.now()-denial),sendsDuringHistory}));
      expect(errors).toEqual([]);
      await page.close();
    }
  } finally {await browser.close();}
},60000);
