import {test,expect} from 'bun:test';
import {items} from '../fixtures/oa/dingtalk/approval.ts';
import {loadApprovalCredentials} from '../../apps/oa-connector/credentials.ts';

test('local OA configuration keeps each credential pair private and separate from permission',async()=>{
  const fsSecret=crypto.randomUUID(),dtSecret=crypto.randomUUID();
  const source=['FEISHU_ENABLED=true','FEISHU_APP_ID=fs-test','FEISHU_APP_SECRET='+fsSecret,
    'FEISHU_APPROVAL_CODE=approval','Client ID=dt-test','Client Secret='+dtSecret].join('\n');
  const calls:string[]=[];
  const config=loadApprovalCredentials(source,async(url,init)=>{
    const body=JSON.parse(String(init.body));
    const host=new URL(url).host;
    calls.push(host);
    expect(init.redirect).toBe('error');
    if(host==='open.feishu.cn'){
      expect(body.app_id).toBe('fs-test');
      expect(body.app_secret===fsSecret).toBe(true);
      return Response.json({code:0,tenant_access_token:'example',expire:7200});
    }
    expect(host).toBe('api.dingtalk.com');
    expect(body.appKey).toBe('dt-test');
    expect(body.appSecret===dtSecret).toBe(true);
    return Response.json({accessToken:'example',expireIn:7200});
  });
  expect(config.status()).toEqual({feishu:'ready',dingtalk:'missing_template'});
  expect(calls).toHaveLength(0);
  const fs=config.feishu({tenant:'org',allowed:()=>false,applicant:()=>null});
  await expect(fs.definition()).rejects.toThrow('feishu_denied');
  expect(()=>config.dingtalk({tenant:'org',allowed:()=>true,applicant:()=>null})).toThrow('missing_template');
  expect(calls).toHaveLength(0);
  expect(await config.authenticate()).toEqual({feishu:'accepted',dingtalk:'accepted'});
  expect(calls.sort()).toEqual(['api.dingtalk.com','open.feishu.cn']);
  expect(JSON.stringify(config)).toBe('{}');
  const dt=config.dingtalk({tenant:'org',processCode:'tenant-process',allowed:()=>false,applicant:()=>null});
  await expect(dt.definition()).rejects.toThrow('dingtalk_denied');
  expect(calls).toHaveLength(2);
});

test('disabled, missing or conflicting values never authorize an outbound call',async()=>{
  const text='DINGTALK_CLIENT_ID=one\nDINGTALK_CLIENT_SECRET=two\nDINGTALK_PROCESS_CODE=three';
  const disabled=loadApprovalCredentials(text+'\nDINGTALK_ENABLED=false');
  expect(await disabled.authenticate()).toEqual({feishu:'missing_credentials',dingtalk:'disabled'});
  expect(()=>loadApprovalCredentials(text+'\nClient ID=other')).toThrow('conflicting_configuration');
  const failed=loadApprovalCredentials(text,async()=>{throw Error('private response');});
  expect(failed.status().dingtalk).toBe('ready');
  expect(await failed.authenticate()).toEqual({feishu:'missing_credentials',dingtalk:'unavailable'});
});

test('DingTalk requires the bound application and read access after token exchange',async()=>{
  const text='Client ID=sample\nClient Secret='+crypto.randomUUID()+'\nDINGTALK_APP_ID=registered';
  const binding={tenant:'org',appId:'registered',provider:'dingtalk',template:'template'};
  let permitted=true,interrupt=true,tokens=0,definitions=0;
  const check=async()=>{if(!permitted)throw Error('revoked');};
  const config=loadApprovalCredentials(text,async(url,init)=>{
    if(url.endsWith('/accessToken')){
      expect(JSON.parse(String(init.body)).appKey).toBe('sample');
      tokens++;
      if(interrupt)permitted=false;
      return Response.json({accessToken:'example',expireIn:7200});
    }
    expect(init.method).toBe('GET');
    expect(new URL(url).searchParams.get('processCode')).toBe('template');
    definitions++;
    return Response.json({result:{schemaContent:{items}}});
  });
  await expect(config.readTemplate({...binding,appId:'other'},check)).rejects.toThrow('approval_binding_mismatch');
  expect(tokens).toBe(0);
  await expect(config.readTemplate(binding,check)).rejects.toThrow('revoked');
  expect([tokens,definitions]).toEqual([1,0]);
  permitted=true;interrupt=false;
  expect(await config.readTemplate(binding,check)).toHaveLength(13);
  expect([tokens,definitions]).toEqual([2,1]);
});
