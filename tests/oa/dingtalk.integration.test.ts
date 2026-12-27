import {test,expect} from 'bun:test';
import {dingTalkApprovals,mapDingTalkRequest} from '../../apps/oa-connector/dingtalk/approval.ts';
import {items,form} from '../fixtures/oa/dingtalk/approval.ts';

test('the original failure is not an instance and paging never issues another creation',async()=>{
  let reads=true,send=false,posts=0,queries=0;
  let schema=items,mode='missing';
  const actor={originatorUserId:'member',deptId:17};
  const processCode='template';
  const api=dingTalkApprovals({appKey:'test',tenant:'org',processCode,privateValue:()=>crypto.randomUUID(),
    applicant:()=>actor,allowed:action=>action==='read'?reads:send,request:async(url,init)=>{
      const path=new URL(url);
      if(path.pathname.endsWith('accessToken'))return Response.json({accessToken:'fixture',expireIn:7200});
      expect(new Headers(init.headers).get('x-acs-dingtalk-access-token')).toBe('fixture');
      if(path.pathname.endsWith('/processCodes'))return Response.json({result:{schemaContent:{items:schema}}});
      if(path.pathname.endsWith('/query')){
        const query=JSON.parse(String(init.body));
        expect(query.userIds).toEqual(['member']);
        expect(query.processCode).toBe(processCode);
        queries++;
        return Response.json({success:true,result:query.nextToken===0?{list:[],nextToken:'2'}:
          {list:mode==='missing'?[]:mode==='one'?['late']:['late','duplicate']}});
      }
      if(init.method==='POST'){
        posts++;
        const body=JSON.parse(String(init.body));
        expect(body.formComponentValues).toHaveLength(12);
        expect(body.formComponentValues[6].value).toBe('3680.00');
        return Response.json({code:'processInstanceStartFailed',requestid:'diagnostic-only'},{status:400});
      }
      return Response.json({success:true,result:{originatorUserId:'member',originatorDeptId:'17',status:'COMPLETED',
        result:'refuse',formComponentValues:[...form,{name:'发票附件',componentType:'DDAttachment'}],tasks:[],operationRecords:[{remark:'synthetic'}]}});
    }});
  const template=await api.definition();
  expect(template).toHaveLength(13);
  const body=mapDingTalkRequest(processCode,'member',17,form,template,368000);
  await expect(api.create(template,body,368000)).rejects.toThrow('denied');
  expect(()=>mapDingTalkRequest(processCode,'member',17,form,template,367999)).toThrow();
  send=true;
  schema=items.slice(1);
  await expect(api.create(template,body,368000)).rejects.toThrow();
  expect(posts).toBe(0);
  schema=items;
  await expect(api.create(template,{...body,deptId:8},368000)).rejects.toThrow();
  expect(await api.create(template,body,368000)).toEqual({state:'unknown',reason:'processInstanceStartFailed'});
  send=false;
  const original=posts;
  expect((await api.detail('late')).formComponentValues.at(-1)).toEqual({name:'发票附件',value:null});
  const lookup=()=>api.search(1000,2000,'member',value=>value.formComponentValues.some(field=>field.value==='R-v1'));
  expect(await lookup()).toBeNull();
  mode='many';expect(await lookup()).toBeNull();
  mode='one';expect(await lookup()).toMatchObject({instanceId:'late',status:'COMPLETED',result:'refuse'});
  expect(queries).toBe(6);
  expect(posts-original).toBe(0);
  const event={EventType:'bpms_instance_change',corpId:'org',processCode,processInstanceId:'late'};
  expect(api.notice('event',event)).toEqual({eventId:'event',instanceId:'late'});
  expect(api.notice('event',{...event,corpId:'other'})).toBeNull();
  const times=[];
  for(let n=0;n<20;n++){const start=performance.now();await api.detail('late');times.push(Math.round((performance.now()-start)*1000));}
  console.log('DingTalk read microseconds',JSON.stringify(times));
  reads=false;
  await expect(api.detail('late')).rejects.toThrow('denied');
  expect(posts).toBe(1);
});

test('a diagnostic request ID is never substituted for a workflow instance',async()=>{
  for(const response of [{requestid:'diagnostic'},{success:false,instanceId:'foreign'},{instanceId:'valid'}]){
    let sent=0;
    const api=dingTalkApprovals({appKey:'demo',tenant:'demo-org',processCode:'demo-template',privateValue:()=>crypto.randomUUID(),
      applicant:()=>({originatorUserId:'requester',deptId:17}),allowed:()=>true,
      request:async url=>{
        if(url.endsWith('accessToken'))return Response.json({accessToken:'fixture',expireIn:7200});
        if(url.includes('processCodes'))return Response.json({result:{schemaContent:{items}}});
        sent++;return Response.json(response);
      }});
    const template=await api.definition();
    const body=mapDingTalkRequest('demo-template','requester',17,form,template,368000);
    const result=await api.create(template,body,368000);
    expect(result).toEqual(response.instanceId==='valid'?{state:'pending',instanceId:'valid'}:{state:'unknown',reason:'unconfirmed'});
    expect(sent).toBe(1);
  }
});

test('dropdowns accept the published label and reject internal keys and malformed options',()=>{
  const published=items.map(item=>({...item,props:{...item.props,options:item.props.options.map(value=>
    JSON.stringify({value,key:'option_0'}))}}));
  const mapped=mapDingTalkRequest('template','member',17,form,published,368000);
  expect(mapped.formComponentValues[3].value).toBe(form[3].value);
  for(const value of ['option_0',published[3].props.options[0],'not-an-option']){
    const invalid=form.map((item,i)=>i===3?{...item,value}:item);
    expect(()=>mapDingTalkRequest('template','member',17,invalid,published,368000)).toThrow();
  }
  published[3].props.options=['{bad'];
  expect(()=>mapDingTalkRequest('template','member',17,form,published,368000)).toThrow();
});
