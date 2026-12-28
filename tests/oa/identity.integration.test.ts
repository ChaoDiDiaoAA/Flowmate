import {SQL} from 'bun';
import {expect,test} from 'bun:test';
import {migrateAuthority} from '../../packages/core/src/storage/self-hosted/migration.ts';
import {migrateApprovalLedger} from '../../packages/data/src/oa/migrations/approval-ledger.ts';
import {openApprovalStore} from '../../packages/core/src/oa/grants.ts';
import {connectionAuthority} from '../../packages/core/src/oa/identity.ts';
import {createConnectionRoute} from '../../apps/web-api/src/oa/connections.ts';

const database=process.env.FM_TEST_DB;
test.skipIf(!database)('connection scope follows the member, department, template and independent connector grants',async()=>{
  if(!database||!/^flowmate_pa_test_[a-f0-9]{12}$/.test(database))throw Error('test database required');
  const config={adapter:'postgres' as const,hostname:'127.0.0.1',port:54321,database,max:1};
  const migrator=new SQL({...config,username:database+'_migrator',password:process.env.FM_TEST_MIGRATOR!});
  const sql=new SQL({...config,username:database+'_app',password:process.env.FM_TEST_PASS!});
  const instanceId=crypto.randomUUID(),workspaceId=crypto.randomUUID();
  try{
    await migrateAuthority(migrator,database);
    await migrateApprovalLedger(migrator,database);
    let member=true,maySend=false,probes=0,offline=false;
    const orgs=['first','second'];
    const authorities=[];
    for(const orgId of orgs){
      const provider=orgId==='first'?'feishu':'dingtalk';
      const scope={instanceId,workspaceId,tenantId:orgId,connectionId:'same',epoch:4};
      await migrator.begin(async tx=>{
        await tx.unsafe('SET LOCAL ROLE '+database+'_owner');
        const keys=tx`${instanceId},${workspaceId},${orgId},'same'`;
        await tx`INSERT INTO pa.oa_connection(instance_id,workspace_id,tenant_id,connection_id,provider,org_id,app_id,epoch,enabled,template_id,template_revision)
          VALUES(${keys},${provider},${orgId},'synthetic-app',4,true,${orgId},1)`;
        await tx`INSERT INTO pa.oa_identity VALUES(${keys},'member',${orgId+'-private'},'finance',now()+interval '1 hour',1)`;
      });
      const grants=await openApprovalStore({scope,sql,originalVolume:async()=>true,authorized:a=>a!=='send'||maySend,agentEnabled:()=>true});
      authorities.push(connectionAuthority({scope,sql,grants,provider,orgId,configRef:'demo',member:()=>member,canGrant:action=>action==='read'||maySend,
        fields:()=>[{id:'cost',type:'amount',required:true,options:[]}],
        probe:async()=>{probes++;if(offline)throw Error("offline");return {identity:true,schema:true,events:true,quota:5};}}));
    }
    const route=createConnectionRoute(authorities);
    const actor={orgId:'first',userId:'member',roles:['admin']};
    const path='https://test.invalid/api/v2/workspaces/'+workspaceId+'/oa/';
    function send(endpoint:string,body?:object,key='op',rev=1,user=actor){
      return route(new Request(path+endpoint,{method:!body?'GET':endpoint.endsWith('check')?'POST':'PATCH',
        headers:{'Idempotency-Key':key,'Content-Type':'application/json','If-Match':'"'+rev+'"'},
        body:body?JSON.stringify(body):undefined}),user);
    }
    const admin='connections/same', check=admin+'/check';
    const patch={read:true,send:false,scope:['member'],revision:1};
    expect((await send(admin,patch,'denied',1,{...actor,roles:[]})).status).toBe(403);
    expect((await send(admin,{...patch,send:true},'no-send')).status).toBe(403);
    const first=await send(admin,patch);
    expect(await first.json()).toEqual({revision:2,read:true,send:false});
    expect((await send(admin,patch)).status).toBe(200);
    expect((await send(admin,{...patch,read:false})).status).toBe(409);
    expect((await send(admin,patch,'stale')).status).toBe(412);
    const probe={configRef:'demo'};
    expect(await (await send(check,probe,'probe')).json()).toEqual({identity:true,schema:true,events:true,quota:5});
    expect((await send(check,probe,'probe')).status).toBe(200);
    expect(probes).toBe(1);
    const second={...actor,orgId:'second'};
    expect((await send(admin,patch,'op',1,second)).status).toBe(200);
    for(const user of [actor,second]){
      const cap=await (await send('capabilities',undefined,'',1,{...user,roles:[]})).json();
      expect(cap.templates).toEqual([user.orgId]);
      expect(cap.send).toBe(false);
      expect(JSON.stringify(cap)).not.toContain('private');
    }
    const template=admin+'/templates?provider=feishu';
    expect((await send(template,undefined,'',1,second)).status).toBe(404);
    expect((await (await send(template)).json()).binding).toBe('active');
    const authority=authorities[0]!;
    const times=[];
    for(let n=0;n<20;n++){
      const start=performance.now();
      const response=await send(template);
      expect(response.status).toBe(200);
      times.push(Math.round((performance.now()-start)*1000));
    }
    console.log('Template access microseconds',JSON.stringify(times));
    const ticket=await authority.checkConnection('same',actor,2);
    expect(ticket).not.toBeNull();
    expect(await authority.checkConnection('same',second,2)).toBeNull();
    expect(await authority.checkConnection('same',actor,1)).toBeNull();
    expect(await authorities[1]!.revalidate(second,ticket!)).toBe('frozen');
    expect(await authority.revalidate(actor,ticket!)).toBe('active');
    async function change(field:'department'|'template'|'expired'){
      await migrator.begin(async tx=>{
        await tx.unsafe('SET LOCAL ROLE '+database+'_owner');
        if(field==='template')await tx`UPDATE pa.oa_connection SET template_revision=template_revision+1 WHERE tenant_id='first'`;
        else if(field==='department')await tx`UPDATE pa.oa_identity SET department='other',revision=revision+1 WHERE tenant_id='first'`;
        else await tx`UPDATE pa.oa_identity SET valid_until=now()-interval '1 second' WHERE tenant_id='first'`;
      });
    }
    await change('department');
    expect(await authority.revalidate(actor,ticket!)).toBe('frozen');
    const changed=await authority.checkConnection('same',actor,2);
    await change('template');
    expect(await authority.revalidate(actor,changed!)).toBe('frozen');
    const revised=await authority.checkConnection('same',actor,2);
    await change('expired');
    expect(await authority.revalidate(actor,revised!)).toBe('frozen');
    expect(await (await send(template)).json()).toEqual({binding:'missing',templates:[],fields:[]});
    member=false;
    expect(await authority.checkConnection('same',actor,2)).toBeNull();
    expect((await send(template)).status).toBe(403);
    expect((await send(admin,patch)).status).toBe(403);
    expect((await send(check,probe,'probe')).status).toBe(403);
    expect(probes).toBe(1);
    member=true;maySend=true;offline=true;
    expect((await send(check,probe,'offline',1,second)).status).toBe(503);
    offline=false;
    expect((await send(check,probe,'offline',1,second)).status).toBe(200);
    expect(await (await send(admin,{...patch,revision:2,send:true},'enable',2,second)).json()).toMatchObject({revision:3,send:true});
    const financeAdmin={...second,roles:['finance','admin']};
    expect((await (await send('capabilities',undefined,'',1,financeAdmin)).json()).management)
      .toEqual({id:'same',scope:['member'],revision:3});
    for(const roles of [['finance'],['admin'],['applicant']]) {
      const reply=await send('capabilities',undefined,'',1,{...second,roles});
      expect(await reply.json()).not.toHaveProperty('management');
    }
    expect(await (await send(admin,{...patch,revision:3},'disable',3,second)).json()).toMatchObject({revision:4,send:false});
    expect((await (await send('capabilities',undefined,'',1,second)).json()).send).toBe(false);
    expect((await send(admin,{...patch,revision:2,send:true},'enable',2,second)).status).toBe(200);
    expect((await (await send('capabilities',undefined,'',1,second)).json()).send).toBe(false);
    await migrator.begin(async tx=>{
      await tx.unsafe('SET LOCAL ROLE '+database+'_owner');
      const rows=await tx`SELECT actor_id,source,trace_id,revision,reason,previous_state,next_state FROM pa.oa_audit`;
      expect(rows.filter((row:{reason:string})=>row.reason==='binding_changed').length).toBeGreaterThanOrEqual(3);
      expect(JSON.stringify(rows)).not.toMatch(/private|finance|synthetic-app|demo/);
      expect(await tx`SELECT * FROM pa.oa_outbox`).toHaveLength(0);
      expect(await tx`SELECT * FROM pa.oa_instance`).toHaveLength(0);
    });
  }finally{await sql.close();await migrator.close();}
});
