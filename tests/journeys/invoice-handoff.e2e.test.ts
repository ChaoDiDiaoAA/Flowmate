import {test,expect} from '@playwright/test';
import {createBatch} from './batch-handoff/clients';

test.skip(!process.env.FM_TEST_DB,'Requires an isolated PostgreSQL fixture');
test('A-001 remains accepted while B-002 gets one supplement across clients',async({},info)=>{
  test.setTimeout(90000);
  const {b,c,phone,desktop,stranger,base,root,access,todo,fixture,call,close}=await createBatch(info,'accept-a');
  try{
    const initial=await fixture('audit');
    expect(initial.totals).toMatchObject({invoice:'339.00',tax:'39.00',candidate:'113.00',deliverable:'0.00'});
    expect((await call(b,base.job+'/accept',{dirty:false},base.revision,'accept-a')).data)
      .toMatchObject({decisionRef:'accept-a'});
    expect((await fixture('audit')).totals.deliverable).toBe('0.00');
    expect(await fixture('link')).toMatchObject({revision:4});
    const before=await fixture('audit');
    expect(before.totals).toMatchObject({invoice:'339.00',deliverable:'113.00'});
    expect(before.audit).toEqual({inputs:0,wrong:0});
    const accepted=(await call(desktop,root)).data;
    expect(accepted.items[0]).toMatchObject({state:'disposed',document:{id:1,version:'v1'}});
    expect((await call(c,todo)).data).toMatchObject({document:{id:2,version:'v1'},todo:{revision:4,itemId:2}});
    await c.goto(base.c+'/supplement');
    let posts=0;
    const lost=Promise.withResolvers<{key:string;time:number}>();
    await c.route('**/supplements',async route=>{
      posts++;
      const request=route.request(),response=await route.fetch();
      const key=request.headers()['idempotency-key'];
      if(!key||!response.ok())throw Error('The original supplement was not saved: '+response.status());
      lost.resolve({key,time:performance.now()});
      await route.abort('connectionreset');
    });
    await c.getByLabel('补充说明').fill('B-002 的明细见第二行');
    const submitted=performance.now();
    await c.locator('button[type=submit]').click();
    const saved=await Promise.race([lost.promise,new Promise<never>((_,reject)=>
      setTimeout(()=>reject(Error('Missing supplement receipt')),10000).unref())]);
    const lookup=root+'/operations/'+encodeURIComponent(saved.key)+'?operation=supplement';
    const receipt=(await call(phone,lookup)).data.receipt;
    const submitToVisible=performance.now()-submitted;
    expect(receipt).toMatchObject({revision:5,workId:1,itemId:2,todoId:71,inputId:1,saved:true});
    for(const page of [b,c,desktop])expect((await call(page,lookup)).data.receipt).toEqual(receipt);
    const elapsed=Math.round(performance.now()-saved.time);
    expect((await call(phone,todo)).data.todo).toMatchObject({state:'submitted',revision:5});
    const final=await fixture('audit');
    expect(final.audit).toEqual({inputs:1,wrong:0});
    expect(final.totals).toEqual(before.totals);
    expect(final.expected).toEqual(before.expected);
    const updated=(await call(desktop,root)).data;
    expect(updated.items[0]).toEqual(accepted.items[0]);
    expect(updated.work.attemptId).toBe(accepted.work.attemptId);
    expect(posts).toBe(1);
    expect((await call(stranger,lookup)).status).toBe(404);
    await b.goto(base.b+'/publish');
    await b.getByText('生成 JSON').click();
    await expect(b.getByText(/已生成，尚未确认领取/)).toBeVisible();
    const results='/api/v1/me/results';
    const list=(await call(c,results)).data.items;
    expect(list).toHaveLength(1);
    const file=results+'/'+list[0].artifactId+'/content?candidateId='+list[0].candidateId;
    const download=await c.evaluate(async url=>{
      const response=await fetch(url);
      return {status:response.status,body:await response.text()};
    },file);
    expect(download).toEqual({status:200,body:before.expected});
    expect((await call(stranger,file)).status).toBe(404);
    expect((await call(b,access,{member:'staff',personal:false,mobile:false},5,'revoke','PUT')).status).toBe(200);
    for(const page of [phone,c]){
      for(const path of [todo,lookup,file])expect((await call(page,path)).status).toBe(404);
      const restricted=await call(page,results);
      expect(restricted).toMatchObject({status:404,data:{code:'not_found'}});
      expect(restricted.data).not.toHaveProperty('items');
    }
    console.log('A-001 and B-002',JSON.stringify({submitToVisible,elapsed,totals:final.totals,posts}));
  }finally{await close()}
});
