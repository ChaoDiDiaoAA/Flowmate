import {test,expect} from 'bun:test';

test('personal and mobile reads narrow a dual membership before loading claims, events and originals', async () => {
  const {createWebApi}=await import('../../apps/web-api/src/entry.ts');
  const origin='https://workspace.test';
  let roles=['finance','applicant','admin','reviewer'];
  const visible=async(request:Request,actor:{roles:string[]})=>Response.json({
    scope:actor.roles,items:actor.roles.includes('finance')?['S98','S10235']:['S98'],
    forwarded:request.headers.has('X-Flowmate-View'),
  });
  const api=createWebApi({origin,audit:()=>{},business:visible,workspace:visible,
    source:{
      async lookup(token){return token==='trusted'?{userId:'alice',orgId:'test',csrf:'fixture',
        expiresAt:new Date(Date.now()+60000).toISOString()}:null},
      async membership(){return {orgId:'test',roles}},
      async memberships(){return {items:[],next:null}},
      async redeem(){return null},async rotate(){return null},async revoke(){}
    },approvals:{workspaceId:'selected',allowed:()=>true,history:visible}
  });
  const base='/api/v2/workspaces/selected/';
  const read=async(path:string,view?:string)=>api(new Request(origin+path,{
    headers:{cookie:'__Host-flowmate=trusted',...(view?{'X-Flowmate-View':view}:{})}
  }));
  for(const path of ['oa/claims','oa/sessions/S98/claim','oa/claims/FM-231','oa/claims/FM-231/events?afterSeq=0',
    'invoices/71/trace']){
    expect((await (await read(base+path)).json()).items).toEqual(['S98']);
    expect(await (await read(base+path,'personal')).json()).toEqual({scope:['applicant'],items:['S98'],forwarded:false});
    expect((await (await read(base+path,'finance')).json()).items).toEqual(['S98','S10235']);
  }
  expect((await (await read('/api/v1/me/results','finance')).json()).items).toEqual(['S98']);
  roles=['applicant'];
  expect((await read(base+'oa/claims','finance')).status).toBe(403);
  expect((await (await read(base+'oa/claims?role=finance')).json()).items).toEqual(['S98']);
});
