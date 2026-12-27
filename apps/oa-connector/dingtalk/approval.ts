import {isDeepStrictEqual} from 'node:util';
import {z} from 'zod';
import {OperationKey} from '@flowmate/contracts';

const control=z.object({componentName:OperationKey,props:z.object({id:OperationKey,label:OperationKey,
  required:z.boolean(),options:z.array(z.string()).default([])})});
type Template=z.infer<typeof control>[];
const field=z.object({id:OperationKey,name:OperationKey,value:z.string().min(1)}).strict();
const schema=z.object({result:z.object({schemaContent:z.object({items:z.array(control).length(13)})})});
const actor=z.object({originatorUserId:OperationKey,deptId:z.number().int().positive().safe()}).strict();
const detailField=z.object({id:z.string().optional(),name:OperationKey,value:z.string().nullable()});
// DingTalk omits the value of an empty attachment. Other controls must still supply it.
const emptyAttachment=detailField.extend({componentType:z.literal('DDAttachment'),value:z.undefined()})
  .transform(({componentType,...field})=>({...field,value:null}));
const detailSchema=z.object({success:z.literal(true),result:z.object({
  originatorUserId:OperationKey,originatorDeptId:OperationKey,status:OperationKey,result:z.string().optional(),
  formComponentValues:z.array(detailField.or(emptyAttachment)),
  tasks:z.array(z.record(z.unknown())).default([]),operationRecords:z.array(z.record(z.unknown())).default([]),
  createTime:z.string().optional(),finishTime:z.string().optional(),businessId:z.string().optional(),
})});
type Options={
  appKey:string;tenant:string;processCode:string;privateValue():string;
  applicant():z.infer<typeof actor>|null;
  allowed(action:'read'|'send'):boolean;
  request?(url:string,init:RequestInit):Promise<Response>;
};

// The schema can encode each dropdown choice as JSON. Keep the original for template comparison.
function optionLabel(option:string):string{
  if(!option.trimStart().startsWith('{'))return option;
  const parsed:unknown=JSON.parse(option);
  return z.object({value:z.string().min(1)}).parse(parsed).value;
}

export function mapDingTalkRequest(processCode:string,originatorUserId:string,deptId:number,fields:unknown,template:Template,minor:number){
  const person=actor.parse({originatorUserId,deptId});
  const values=z.array(field).parse(fields);
  const provided=new Map(values.map(value=>[value.id,value]));
  if(template.length!==13||new Set(template.map(row=>row.props.id)).size!==13||provided.size!==values.length)
    throw Error('invalid_controls');
  const money=template.filter(control=>control.props.label==='报销金额');
  if(money.length!==1||!Number.isSafeInteger(minor)||minor<=0||
    provided.get(money[0].props.id)?.value!==Math.floor(minor/100)+'.'+String(minor%100).padStart(2,'0'))
    throw Error('amount_mismatch');
  for(const {props} of template){
    const value=provided.get(props.id);
    if(!value&&!props.required)continue;
    if(!value||value.name!==props.label||!value.value.trim()||props.options.length&&!props.options.map(optionLabel).includes(value.value))
      throw Error('invalid_field');
    provided.delete(props.id);
  }
  if(provided.size)throw Error('foreign_control');
  return {processCode:OperationKey.parse(processCode),...person,formComponentValues:values};
}

const endpoint='https://api.dingtalk.com/v1.0/';

export async function requestDingTalkToken(appKey:string,appSecret:string,request:NonNullable<Options['request']>=fetch){
  if(!appSecret)throw Error('missing_credentials');
  const reply=await request(endpoint+'oauth2/accessToken',{method:'POST',headers:{'Content-Type':'application/json'},
    signal:AbortSignal.timeout(10000),redirect:'error',body:JSON.stringify({appKey,appSecret})});
  if(!reply.ok)throw Error('token_unavailable');
  const data=z.object({accessToken:z.string().min(1),expireIn:z.number().positive()}).safeParse(await reply.json());
  if(!data.success)throw Error('token_unavailable');
  return {value:data.data.accessToken,until:Date.now()+data.data.expireIn*900};
}

export function dingTalkApprovals(options:Options){
  const {tenant,appKey,processCode,allowed,privateValue}=options;
  const request=options.request??fetch;
  let token:{value:string;until:number}|undefined;
  let pending:Promise<string>|undefined;
  function requireGrant(action:'read'|'send'){
    if(!tenant||!appKey||!processCode||!allowed(action))throw Error('dingtalk_denied');
  }
  async function issueToken(){
    token=await requestDingTalkToken(appKey,privateValue(),request);
    return token.value;
  }
  async function call(action:'read'|'send',path:string,body?:object,person?:z.infer<typeof actor>){
    requireGrant(action);
    const access=token&&token.until>Date.now()?token.value:await (pending??=issueToken().finally(()=>{pending=undefined;}));
    requireGrant(action);
    if(action==='send'&&(!person||!isDeepStrictEqual(options.applicant(),person)))throw Error('dingtalk_denied');
    const response=await request(endpoint+'workflow/'+path,{method:body?'POST':'GET',redirect:'error',
      signal:AbortSignal.timeout(15000),headers:{'Content-Type':'application/json','x-acs-dingtalk-access-token':access},
      body:body?JSON.stringify(body):undefined});
    if(response.status===401)token=undefined;
    const raw=await response.json().catch(()=>null);
    requireGrant(action);
    if(!response.ok||raw?.success===false||raw?.code!=null&&raw.code!==0&&raw.code!=='0')
      throw Error(raw?.code==='processInstanceStartFailed'?'processInstanceStartFailed':'dingtalk_http_'+response.status);
    return raw;
  }
  async function definition(){
    const data=await call('read','forms/schemas/processCodes?'+new URLSearchParams({processCode}));
    return schema.parse(data).result.schemaContent.items;
  }
  async function create(template:Template,body:ReturnType<typeof mapDingTalkRequest>,minor:number){
    requireGrant('send');
    const person=actor.parse({originatorUserId:body.originatorUserId,deptId:body.deptId});
    if(!isDeepStrictEqual(person,options.applicant())||processCode!==body.processCode)throw Error('dingtalk_denied');
    const current=await definition();
    if(!isDeepStrictEqual(template,current))throw Error('template_changed');
    const input=mapDingTalkRequest(processCode,person.originatorUserId,person.deptId,body.formComponentValues,current,minor);
    try{
      const received=z.object({instanceId:OperationKey}).parse(await call('send','processInstances',input,person));
      return {state:'pending' as const,instanceId:received.instanceId};
    }catch(error){
      return {state:'unknown' as const,reason:error instanceof Error&&error.message==='processInstanceStartFailed'?
        'processInstanceStartFailed':'unconfirmed'};
    }
  }
  async function detail(instanceId:string){
    const id=OperationKey.parse(instanceId);
    const data=await call('read','processInstances?'+new URLSearchParams({processInstanceId:id}));
    return {instanceId:id,...detailSchema.parse(data).result};
  }
  async function list(startTime:number,endTime:number,user:string,nextToken=0){
    if(![startTime,endTime,nextToken].every(v=>Number.isSafeInteger(v)&&v>=0)||endTime<=startTime)
      throw Error('invalid_window');
    const data=await call('read','processes/instanceIds/query',{processCode,startTime,endTime,userIds:[OperationKey.parse(user)],
      nextToken,maxResults:20});
    const page=z.object({success:z.literal(true),result:z.object({list:z.array(OperationKey),
      nextToken:z.string().regex(/^\d+$/).nullish()})}).parse(data).result;
    const next=page.nextToken==null?null:Number(page.nextToken);
    if(next!==null&&(!Number.isSafeInteger(next)||next===nextToken))throw Error('invalid_cursor');
    return {ids:page.list,next};
  }
  async function search(start:number,end:number,user:string,matches:(result:Awaited<ReturnType<typeof detail>>)=>boolean){
    const seen=new Set<number>(),ids=new Set<string>();
    let cursor:number|null=0,unique:Awaited<ReturnType<typeof detail>>|null=null;
    while(cursor!==null){
      if(seen.has(cursor))throw Error('repeated_cursor');
      seen.add(cursor);
      const page=await list(start,end,user,cursor);
      for(const id of page.ids){
        if(ids.has(id))continue;
        ids.add(id);
        const item=await detail(id);
        if(item.originatorUserId!==user||!matches(item))continue;
        if(unique)return null;
        unique=item;
      }
      cursor=page.next;
    }
    return unique;
  }
  function notice(eventId:string,input:unknown){
    const event=z.object({EventType:z.literal('bpms_instance_change'),corpId:z.literal(tenant),
      processCode:z.literal(processCode),processInstanceId:OperationKey}).safeParse(input);
    return event.success&&OperationKey.safeParse(eventId).success?{eventId,instanceId:event.data.processInstanceId}:null;
  }
  return {definition,create,detail,list,search,notice};
}
