import {z} from 'zod';
import {isDeepStrictEqual} from 'node:util';
import {OperationKey} from '@flowmate/contracts';

const control=z.object({id:OperationKey,type:OperationKey,required:z.boolean(),
  option:z.union([z.array(z.object({value:OperationKey,text:z.string().optional()})),
    z.record(z.unknown()),z.null()]).default([])})
  .refine(row=>Array.isArray(row.option)||row.type==='attachmentV2'||
    (row.option!==null&&['date','amount'].includes(row.type)));
type Template=z.infer<typeof control>[];
const field=z.object({id:OperationKey,type:OperationKey,value:z.union([z.string().trim().min(1),z.array(OperationKey).min(1)]),
  currency:z.literal('CNY').optional()}).strict();
type Applicant={open_id:string}|{user_id:string};
type Options={
  tenant:string;appId:string;secret():string;approvalCode:string;
  allowed(action:'read'|'send'|'subscribe'):boolean;
  applicant():Applicant|null;
  request?(url:string,init:RequestInit):Promise<Response>;
};
const actor=z.union([z.object({open_id:OperationKey}).strict(),z.object({user_id:OperationKey}).strict()]);
const detailSchema=z.object({approval_code:OperationKey,instance_code:OperationKey,status:OperationKey,
  // Feishu can return the submission UUID in uppercase. Flowmate generates lowercase UUIDs.
  uuid:z.string().toLowerCase().optional(),user_id:z.string().optional(),open_id:z.string().optional(),form:z.string(),
  start_time:z.string().optional(),end_time:z.string().optional(),
  task_list:z.array(z.record(z.unknown())).default([]),timeline:z.array(z.record(z.unknown())).default([]),
  comment_list:z.array(z.record(z.unknown())).default([])});

const endpoint='https://open.feishu.cn/open-apis/';

export async function requestFeishuToken(appId:string,secret:string,request:NonNullable<Options['request']>=fetch){
  if(!secret)throw Error('feishu_missing_secret');
  const response=await request(endpoint+'auth/v3/tenant_access_token/internal',{
    method:'POST',redirect:'error',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({app_id:appId,app_secret:secret}),signal:AbortSignal.timeout(10000)});
  if(!response.ok)throw Error('feishu_token_unavailable');
  const data=z.object({code:z.literal(0),tenant_access_token:z.string().min(1),expire:z.number().positive()}).safeParse(await response.json());
  if(!data.success)throw Error('feishu_token_unavailable');
  return {value:data.data.tenant_access_token,until:Date.now()+data.data.expire*900};
}

export function createFeishuApproval(options:Options){
  const {tenant,appId,approvalCode,allowed}=options;
  const path='approval/v4/approvals/'+encodeURIComponent(OperationKey.parse(approvalCode));
  const instances='approval/v4/instances';
  const request=options.request??fetch;
  let token:{value:string;until:number}|undefined;
  let pending:Promise<string>|undefined;
  function requireGrant(action:Parameters<Options['allowed']>[0]){
    if(!tenant||!appId||!allowed(action))throw Error('feishu_denied');
  }
  async function postToken(){
    token=await requestFeishuToken(appId,options.secret(),request);
    return token.value;
  }
  async function call(action:Parameters<Options['allowed']>[0],resource:string,body?:object,expected?:Applicant){
    requireGrant(action);
    const access=token&&token.until>Date.now()?token.value:await (pending??=postToken().finally(()=>{pending=undefined;}));
    requireGrant(action);
    if(action==='send'&&(!expected||!isDeepStrictEqual(expected,options.applicant())))throw Error('feishu_denied');
    const response=await request(endpoint+resource,{method:body?'POST':'GET',redirect:'error',signal:AbortSignal.timeout(15000),
      headers:{Authorization:'Bearer '+access,'Content-Type':'application/json'},body:body?JSON.stringify(body):undefined});
    if(response.status===401)token=undefined;
    if(!response.ok)throw Error('feishu_http_'+response.status);
    const result=z.object({code:z.number(),data:z.unknown().optional()}).parse(await response.json());
    requireGrant(action);
    if(result.code!==0){
      if([99991663,99991668].includes(result.code))token=undefined;
      throw Error('feishu_code_'+result.code);
    }
    return result.data;
  }
  async function definition(){
    const info=z.object({form:z.string(),status:z.string().optional()}).parse(await call('read',path));
    if(info.status&&info.status!=='ACTIVE')throw Error('feishu_template_unavailable');
    const rows=z.array(control).min(1).parse(JSON.parse(info.form));
    if(new Set(rows.map(row=>row.id)).size!==rows.length)throw Error('duplicate_control');
    return rows;
  }
  async function feishuApproval(template:Template,applicant:Applicant,fields:unknown,uuid:string){
    requireGrant('send');
    const user=actor.parse(applicant);
    if(!isDeepStrictEqual(user,options.applicant()))throw Error('feishu_denied');
    const values=z.array(field).min(1).parse(fields);
    const current=await definition();
    if(!isDeepStrictEqual(current,template))throw Error('feishu_template_changed');
    const ids=new Set(values.map(row=>row.id));
    if(ids.size!==values.length||current.some(row=>row.required&&!ids.has(row.id)))throw Error('missing_or_duplicate_field');
    for(const value of values){
      const original=current.find(row=>row.id===value.id);
      if(original?.type!==value.type)throw Error('feishu_control_changed');
      if(value.type==='radioV2'&&(!Array.isArray(original.option)||!original.option.some(option=>option.value===value.value)))throw Error('unknown_option');
      if(value.type==='amount'&&(typeof value.value!=='string'||!/^\d+\.\d{2}$/.test(value.value)||!/[1-9]/.test(value.value)||value.currency!=='CNY'))throw Error('invalid_amount');
    }
    const body={approval_code:approvalCode,...user,form:JSON.stringify(values),uuid:z.string().uuid().parse(uuid)};
    try{
      const result=z.object({instance_code:OperationKey}).parse(await call('send',instances,body,user));
      return {state:'pending' as const,instanceId:result.instance_code};
    }catch{return {state:'unknown' as const};}
  }
  async function detail(id:string){
    const data=detailSchema.parse(await call('read',instances+'/'+encodeURIComponent(OperationKey.parse(id))));
    if(data.instance_code!==id||data.approval_code!==approvalCode)throw Error('foreign_instance');
    const {form,...info}=data;
    return {...info,fields:z.array(z.object({id:OperationKey,type:OperationKey,value:z.unknown(),currency:z.string().optional()})).parse(JSON.parse(form))};
  }
  async function list(start:number,end:number,cursor?:string){
    if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start<0||end<=start)throw Error('invalid_window');
    const query=new URLSearchParams({approval_code:approvalCode,start_time:String(start),end_time:String(end),page_size:'50'});
    if(cursor)query.set('page_token',cursor);
    const page=z.object({instance_code_list:z.array(OperationKey),has_more:z.boolean(),page_token:z.string().optional()})
      .parse(await call('read',instances+'?'+query));
    if(page.has_more&&(!page.page_token||page.page_token===cursor))throw Error('invalid_cursor');
    return {ids:page.instance_code_list,next:page.has_more?page.page_token!:null};
  }
  // The verified event stream supplies identity. A notification only schedules a detail read.
  function notice(eventId:string,value:unknown){
    const event=z.object({type:z.literal('approval_instance'),tenant_key:z.literal(tenant),app_id:z.literal(appId),
      approval_code:z.literal(approvalCode),instance_code:OperationKey}).safeParse(value);
    return event.success&&OperationKey.safeParse(eventId).success?{eventId,instanceId:event.data.instance_code}:null;
  }
  return {definition,feishuApproval,detail,list,notice,subscribe:()=>call('subscribe',path+'/subscribe',{})};
}
