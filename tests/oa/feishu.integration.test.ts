import {expect,test} from 'bun:test';
import {createFeishuApproval} from '../../apps/oa-connector/feishu/approval.ts';
import {controls,fields} from '../fixtures/oa/feishu/approval.ts';

test('Feishu requires a matching instance, not just HTTP success or a task notice',async()=>{
  let read=true,send=false,subscribe=false,issued=0,creates=0,subscribed=0;
  let definition=controls,receipt:unknown={code:0,data:{}};
  const applicant={open_id:'member'};
  let uuid=crypto.randomUUID();
  const client=createFeishuApproval({tenant:'one',appId:'app',secret:()=>crypto.randomUUID(),approvalCode:'template',
    allowed:action=>action==='read'?read:action==='send'?send:subscribe,applicant:()=>applicant,
    async request(url,init){
      const path=new URL(url);
      if(path.pathname.includes('tenant_access_token')){
        issued++;
        return Response.json({code:0,tenant_access_token:'token-'+issued,expire:7200});
      }
      expect(new Headers(init.headers).get('authorization')).toBe('Bearer token-1');
      if(path.pathname.endsWith('/subscribe')){subscribed++;return Response.json({code:0});}
      if(path.pathname.endsWith('/approvals/template'))return Response.json({code:0,data:{form:JSON.stringify(definition)}});
      if(path.pathname.endsWith('/instances')&&init.method==='POST'){
        creates++;
        const body=JSON.parse(String(init.body));
        expect(body).toMatchObject({uuid,open_id:'member',approval_code:'template'});
        expect(JSON.parse(body.form)).toEqual(fields);
        return Response.json(receipt);
      }
      if(path.pathname.endsWith('/instances'))return Response.json({code:0,data:{instance_code_list:['instance'],has_more:false}});
      return Response.json({code:0,data:{approval_code:'template',instance_code:'instance',uuid:uuid.toUpperCase(),open_id:'member',form:JSON.stringify(fields),
        status:'APPROVED',task_list:[{status:'APPROVED',open_id:'reviewer'}],timeline:[{type:'PASS',create_time:'100'}]}});
    }});
  const [template]=await Promise.all([client.definition(),client.definition()]);
  expect(issued).toBe(1);
  expect(template).toHaveLength(13);
  const create=()=>client.feishuApproval(template,applicant,fields,uuid);
  await expect(create()).rejects.toThrow('denied');
  expect(creates).toBe(0);
  send=true;
  definition=controls.map((control,i)=>i===11?{...control,required:true}:control);
  await expect(create()).rejects.toThrow('changed');
  expect(creates).toBe(0);
  definition=controls;
  await expect(client.feishuApproval(template,{open_id:'other'},fields,uuid)).rejects.toThrow('denied');
  await expect(client.feishuApproval(template,applicant,fields.slice(1),uuid)).rejects.toThrow();
  expect(creates).toBe(0);
  expect(await create()).toEqual({state:'unknown'});
  uuid=crypto.randomUUID();
  receipt={code:123,data:{instance_code:'incorrect'}};
  expect(await create()).toEqual({state:'unknown'});
  uuid=crypto.randomUUID();
  receipt={code:0,data:{instance_code:'instance'}};
  expect(await create()).toEqual({state:'pending',instanceId:'instance'});
  const page=await client.list(1,2000);
  expect(page.ids).toEqual(['instance']);
  const detail=await client.detail('instance');
  expect(detail.uuid).toBe(uuid);
  expect(detail.status).toBe('APPROVED');
  expect(detail.task_list[0].open_id).toBe('reviewer');
  expect(detail.timeline[0].type).toBe('PASS');
  expect(detail.fields[6]).toMatchObject({value:'1280.00',currency:'CNY'});
  const note={type:'approval_instance',tenant_key:'one',app_id:'app',approval_code:'template',instance_code:'instance',status:'PENDING'};
  expect(client.notice('event',note)).toEqual({eventId:'event',instanceId:'instance'});
  expect(client.notice('event',{...note,tenant_key:'two'})).toBeNull();
  expect(detail.status).toBe('APPROVED');
  await expect(client.subscribe()).rejects.toThrow();
  subscribe=true;
  await client.subscribe();
  expect(subscribed).toBe(1);
  const times=[];
  for(let i=0;i<20;i++){const start=performance.now();await client.detail('instance');times.push(Math.round((performance.now()-start)*1000));}
  console.log('Feishu read microseconds',JSON.stringify(times));
  read=false;
  await expect(client.detail('instance')).rejects.toThrow('denied');
  expect(creates).toBe(3);
});

test('two tenants keep separate application tokens and an ambiguous send is never retried',async()=>{
  for(const tenant of ['first','second']){
    let issued=0,creates=0;
    const adapter=createFeishuApproval({tenant,appId:tenant,approvalCode:'template',secret:()=>crypto.randomUUID(),
      allowed:action=>action!=='subscribe',applicant:()=>({user_id:tenant}),
      async request(url,init){
        if(url.endsWith('/internal')){
          issued++;
          expect(JSON.parse(String(init.body)).app_id).toBe(tenant);
          return Response.json({code:0,tenant_access_token:tenant,expire:7200});
        }
        expect(new Headers(init.headers).get('authorization')).toBe('Bearer '+tenant);
        if(url.endsWith('/instances')){creates++;throw Error('connection closed');}
        if(url.includes('/instances?'))return Response.json({code:0,data:{instance_code_list:[],has_more:true,page_token:'same'}});
        return Response.json({code:0,data:{form:JSON.stringify(controls)}});
      }});
    const template=await adapter.definition();
    expect(await adapter.feishuApproval(template,{user_id:tenant},fields,crypto.randomUUID())).toEqual({state:'unknown'});
    expect([issued,creates]).toEqual([1,1]);
    await expect(adapter.list(1,2000,'same')).rejects.toThrow('invalid_cursor');
  }
});

test('date, currency and attachment settings stay bound to the preview',async()=>{
  const template=controls.map(row=>{
    if(row.type==='amount')return {...row,option:{currencyRange:['CNY'],isCapital:true}};
    if(row.type==='date')return {...row,option:{dateCheckType:0}};
    if(row.type==='attachmentV2')return {...row,option:null};
    return row;
  });
  let form:unknown=template,posts=0;
  const user={open_id:'member'};
  const client=createFeishuApproval({tenant:'one',appId:'app',approvalCode:'template',
    secret:()=>crypto.randomUUID(),allowed:()=>true,applicant:()=>user,async request(url){
      if(url.endsWith('/internal'))return Response.json({code:0,tenant_access_token:'fixture',expire:300});
      if(url.endsWith('/instances'))posts++;
      return Response.json({code:0,data:{form:JSON.stringify(form)}});
    }});
  const saved=await client.definition();
  expect(saved[11].option).toBeNull();
  expect(saved[6].option).toEqual(template[6].option);
  form=template.map(row=>row.type==='amount'?{...row,option:{currencyRange:['USD']}}:row);
  await expect(client.feishuApproval(saved,user,fields,crypto.randomUUID())).rejects.toThrow('template_changed');
  form=template.map(row=>row.type==='radioV2'?{...row,option:{}}:row);
  await expect(client.definition()).rejects.toThrow();
  expect(posts).toBe(0);
});
