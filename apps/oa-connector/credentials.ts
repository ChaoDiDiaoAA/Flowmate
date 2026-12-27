import {readFileSync} from 'node:fs';
import {parseEnv} from 'node:util';
import {createFeishuApproval,requestFeishuToken} from './feishu/approval.ts';
import {dingTalkApprovals,requestDingTalkToken} from './dingtalk/approval.ts';

type Feishu=Parameters<typeof createFeishuApproval>[0];
type DingTalk=Parameters<typeof dingTalkApprovals>[0];

// Only the server reads this file. Do not put the other root .env settings into process.env.
export function loadApprovalCredentials(source:string,request:Feishu['request']=fetch){
  const values=parseEnv(source.replace(/^([ \t]*)(Client ID|Client Secret)[ \t]*=/gm,
    (_,space,label)=>space+(label==='Client ID'?'LOCAL_DING_ID':'LOCAL_DING_SECRET')+'='));
  function pair(name:string,legacy:string){
    const current=values[name]?.trim(),previous=values[legacy]?.trim();
    if(current&&previous&&current!==previous)throw Error('conflicting_configuration');
    return current||previous||'';
  }
  const appId=values.FEISHU_APP_ID?.trim()??'',secret=values.FEISHU_APP_SECRET?.trim()??'';
  const appKey=pair('DINGTALK_CLIENT_ID','LOCAL_DING_ID');
  const appSecret=pair('DINGTALK_CLIENT_SECRET','LOCAL_DING_SECRET');
  const {FEISHU_ENABLED:fsEnabled,DINGTALK_ENABLED:dtEnabled,DINGTALK_APP_ID:dtAppId}=values;
  const approvalCode=values.FEISHU_APPROVAL_CODE?.trim();
  const processCode=values.DINGTALK_PROCESS_CODE?.trim();
  const state=(flag:string|undefined,id:string,key:string,template?:string)=>{
    if(flag!==undefined&&flag!=='true')return 'disabled';
    if(!id||!key)return 'missing_credentials';
    return template?'ready':'missing_template';
  };
  const status=()=>({
    feishu:state(fsEnabled,appId,secret,approvalCode),
    dingtalk:state(dtEnabled,appKey,appSecret,processCode),
  });
  async function probe(provider:keyof ReturnType<typeof status>){
    const current=status()[provider];
    if(current==='missing_credentials'||current==='disabled')return current;
    try{
      if(provider==='feishu')await requestFeishuToken(appId,secret,request);
      else await requestDingTalkToken(appKey,appSecret,request);
      return 'accepted';
    }catch{return 'unavailable';}
  }
  return {
    status,
    async readTemplate(binding:{provider:string;appId:string;template:string;tenant:string},check:()=>Promise<void>){
      const {tenant,template}=binding;
      const guarded:NonNullable<Feishu['request']>=async(url,init)=>{
        await check();
        return request(url,init);
      };
      const readOnly={tenant,applicant:()=>null,allowed:(action:string)=>action==='read',request:guarded};
      if(binding.provider==='feishu'&&binding.appId===appId&&template===approvalCode&&status().feishu==='ready'){
        return createFeishuApproval({...readOnly,appId,secret:()=>secret,approvalCode}).definition();
      }
      if(binding.provider==='dingtalk'&&binding.appId===(dtAppId?.trim()||appKey)&&
        (!processCode||template===processCode)&&state(dtEnabled,appKey,appSecret,template)==='ready'){
        return dingTalkApprovals({...readOnly,appKey,privateValue:()=>appSecret,processCode:template}).definition();
      }
      throw Error('approval_binding_mismatch');
    },
    async authenticate(){return {feishu:await probe('feishu'),dingtalk:await probe('dingtalk')};},
    feishu(binding:Pick<Feishu,'tenant'|'allowed'|'applicant'>){
      if(status().feishu!=='ready'||!approvalCode)throw Error(status().feishu);
      return createFeishuApproval({...binding,appId,secret:()=>secret,approvalCode,request});
    },
    dingtalk(binding:Pick<DingTalk,'tenant'|'allowed'|'applicant'>&{processCode?:string}){
      const configured=binding.processCode?.trim();
      if(configured&&processCode&&configured!==processCode)throw Error('conflicting_configuration');
      const template=processCode||configured;
      const current=state(dtEnabled,appKey,appSecret,template);
      if(current!=='ready'||!template)throw Error(current);
      return dingTalkApprovals({...binding,appKey,privateValue:()=>appSecret,processCode:template,request});
    },
  };
}

export function localApprovalCredentials(){
  return loadApprovalCredentials(readFileSync(new URL('../../.env',import.meta.url),'utf8'));
}
