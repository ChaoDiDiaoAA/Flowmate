import type {SQL,TransactionSQL} from 'bun';
import type {Principal} from '@flowmate/contracts';
import {fieldList,probeResult,type ConnectionProvider,type PermissionChange,type ConnectionProbe} from '../../../contracts/src/oa-connection.ts';
import type {ApprovalScope,openApprovalStore} from './grants.ts';

type Options={
  scope:ApprovalScope;provider:ConnectionProvider;orgId:string;configRef:string;
  sql:SQL;grants:Awaited<ReturnType<typeof openApprovalStore>>;
  member(actor:Principal,workspaceId:string):boolean;
  canGrant(action:'read'|'send'):boolean;
  fields(templateId:string,revision:number):unknown;
  probe():Promise<ConnectionProbe>;
};
export class ConnectionFailure extends Error {
  constructor(readonly status:number,readonly code:string){super(code);}
}
export type BindingProof=ApprovalScope & {
  orgId:string;userId:string;revision:number;identityRevision:number;department:string;
  platformUser:string;templateId:string;templateRevision:number;
};

// The connector owns one grant set per connection. Restarting it leaves both permissions off.
export function connectionAuthority(options:Options){
  const {scope,provider,orgId,grants,sql,member}=options;
  const {instanceId,workspaceId,tenantId,connectionId,epoch}=scope;
  const allowed=(actor:Principal)=>actor.orgId===orgId&&member(actor,workspaceId);
  let members=new Set<string>();
  let configuredRevision:number|undefined;
  function requireAdmin(actor:Principal){
    if(!allowed(actor)||!actor.roles.includes('admin'))throw new ConnectionFailure(403,'forbidden');
  }
  async function scoped<T>(fn:(tx:TransactionSQL)=>Promise<T>){
    return sql.begin(async tx=>{
      await tx`SELECT set_config('pa.instance',${instanceId},true),set_config('pa.workspace',${workspaceId},true),
        set_config('pa.tenant',${tenantId},true)`;
      return fn(tx);
    });
  }
  async function audit(tx:TransactionSQL,actor:Principal,revision:number,reason:string){
    await tx`INSERT INTO pa.oa_audit(instance_id,workspace_id,tenant_id,actor_id,role_name,source,trace_id,revision,reason)
      VALUES(${instanceId},${workspaceId},${tenantId},${actor.userId},${actor.roles.includes('admin')?'admin':'member'},
        ${connectionId},${crypto.randomUUID()},${revision},${reason})`;
  }
  async function checkConnection(id:string,actor:Principal,revision=configuredRevision):Promise<BindingProof|null>{
    if(id!==connectionId||!allowed(actor)||!members.has(actor.userId)||!revision||revision!==configuredRevision)return null;
    const status=await grants.status();
    if(!status.read)return null;
    const binding=await grants.transaction('read',async tx=>{
      const [row]=await tx`SELECT c.template_id,c.template_revision,i.platform_user,i.department,i.revision
        FROM pa.oa_connection c JOIN pa.oa_identity i USING(instance_id,workspace_id,tenant_id,connection_id)
        WHERE c.connection_id=${id} AND c.epoch=${epoch} AND c.revision=${revision} AND c.enabled
        AND c.provider=${provider} AND c.org_id=${orgId} AND i.user_id=${actor.userId} AND i.valid_until>clock_timestamp()`;
      if(!row?.platform_user||!row.department||!row.template_id||!Number.isSafeInteger(Number(row.template_revision))||
        Number(row.template_revision)<1||!Number.isSafeInteger(Number(row.revision))||Number(row.revision)<1)return null;
      return {...scope,orgId,userId:actor.userId,revision,identityRevision:Number(row.revision),platformUser:row.platform_user,
        department:row.department,templateId:row.template_id,templateRevision:Number(row.template_revision)};
    });
    return allowed(actor)&&members.has(actor.userId)&&configuredRevision===revision?binding:null;
  }
  // This proof covers identity only. The sending transaction must still check its own grant.
  async function revalidate(actor:Principal,proof:BindingProof){
    const current=await checkConnection(connectionId,actor,proof.revision);
    if(current&&(Object.keys(current) as (keyof BindingProof)[]).every(key=>proof[key]===current[key]))return 'active';
    if(actor.orgId===orgId&&actor.userId===proof.userId&&proof.tenantId===tenantId&&proof.connectionId===connectionId&&
      proof.workspaceId===workspaceId&&proof.instanceId===instanceId)
      await scoped(tx=>audit(tx,actor,proof.revision,'binding_changed'));
    return 'frozen';
  }
  let configuring=false;
  async function configure(actor:Principal,input:PermissionChange){
    requireAdmin(actor);
    if(configuring)throw new ConnectionFailure(409,'connection_busy');
    if(input.send&&!options.canGrant('send')||input.read&&!options.canGrant('read'))
      throw new ConnectionFailure(403,'forbidden');
    configuring=true;
    let changed=false;
    try{
      const revision=await scoped(async tx=>{
        const [row]=await tx`UPDATE pa.oa_connection SET revision=revision+1 WHERE connection_id=${connectionId}
          AND org_id=${orgId} AND provider=${provider} AND enabled AND epoch=${epoch} AND revision=${input.revision}
          RETURNING revision`;
        if(!row)throw new ConnectionFailure(412,'stale_revision');
        if(!Number.isSafeInteger(Number(row.revision)))throw new ConnectionFailure(409,'revision_exhausted');
        changed=true;
        // Stop the previous scope before committing. Grant checks use the pool after commit.
        grants.disable('send');
        grants.disable('read');
        members.clear();
        requireAdmin(actor);
        await audit(tx,actor,Number(row.revision),'permissions_changed');
        return Number(row.revision);
      });
      requireAdmin(actor);
      for(const action of ['read','send'] as const)if(input[action])await grants.enable(action);
      requireAdmin(actor);
      members=new Set(input.scope);
      configuredRevision=revision;
      return {revision,read:input.read,send:input.send};
    }catch(error){
      if(changed){grants.disable('send');grants.disable('read');members.clear();}
      if(error instanceof Error&&error.message==='approval_denied')throw new ConnectionFailure(403,'forbidden');
      throw error;
    }finally{configuring=false;}
  }
  async function inspect(actor:Principal,configRef:string){
    requireAdmin(actor);
    if(configRef!==options.configRef)throw new ConnectionFailure(404,'not_found');
    if(!(await grants.status()).read)throw new ConnectionFailure(403,'read_off');
    const result=probeResult.safeParse(await options.probe());
    if(!result.success)throw new ConnectionFailure(503,'unavailable');
    requireAdmin(actor);
    if(!(await grants.status()).read)throw new ConnectionFailure(403,'read_off');
    return result.data;
  }
  async function capabilities(actor:Principal,templates:boolean){
    const proof=await checkConnection(connectionId,actor);
    const status=await grants.status();
    if(!allowed(actor))throw new ConnectionFailure(403,'forbidden');
    const current=proof&&status.read&&proof.revision===configuredRevision&&members.has(actor.userId);
    const ids=current?[proof.templateId]:[];
    if(templates)return {templates:ids,binding:current?'active':'missing',
      fields:current?fieldList.parse(options.fields(proof.templateId,proof.templateRevision)):[]};
    const management=current && actor.roles.includes('finance') && actor.roles.includes('admin')
      ? {id:connectionId,revision:proof.revision,scope:[...members]} : undefined;
    return {provider,templates:ids,read:!!current,send:!!current&&status.send,checkedAt:new Date().toISOString(),
      ...(management?{management}:{})};
  }
  return {workspaceId,orgId,connectionId,provider,allowed,checkConnection,revalidate,inspect,configure,capabilities};
}
