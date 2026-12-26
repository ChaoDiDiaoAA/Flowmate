import type {SQL,TransactionSQL} from 'bun';
import {z} from 'zod';

const key=z.string().trim().min(1).max(128);
const scopeSchema=z.object({
  instanceId:z.string().uuid(),workspaceId:z.string().uuid(),tenantId:key,connectionId:key,epoch:z.number().int().nonnegative().safe(),
}).strict();
type Permission='read'|'send';
export type ApprovalScope=z.infer<typeof scopeSchema>;
export type ApprovalOptions={
  sql:SQL;scope:ApprovalScope;
  originalVolume():Promise<boolean>;
  authorized(action:Permission|'inspect'):boolean;
  agentEnabled():boolean;
};

/** Agent state is observed only. Read and send permissions belong to this connector process. */
export async function openApprovalStore(options:ApprovalOptions){
  const {sql,originalVolume,authorized,agentEnabled}=options;
  const {instanceId,workspaceId,tenantId,connectionId,epoch}=scopeSchema.parse(options.scope);
  const permissions=new Set<Permission>();
  let closed=false;
  function revoke(){permissions.clear();}
  function verify(action:Permission|'inspect'){
    if(closed||!authorized(action))throw Error('approval_denied');
  }
  async function scoped<T>(action:Permission|'inspect',write:boolean,operation:(tx:TransactionSQL)=>Promise<T>){
    try{
      verify(action);
      if(!await originalVolume())throw Error('original_volume_unavailable');
      return await sql.begin(async tx=>{
        if(!write)await tx`SET TRANSACTION READ ONLY`;
        await tx`SELECT set_config('pa.instance',${instanceId},true),set_config('pa.workspace',${workspaceId},true),
          set_config('pa.tenant',${tenantId},true)`;
        const [connection]=await tx`SELECT enabled FROM pa.oa_connection WHERE connection_id=${connectionId}
          AND epoch=${epoch} ${write?tx`FOR SHARE`:tx``}`;
        if(!connection||!connection.enabled)throw Error('connection_unavailable');
        verify(action);
        const value=await operation(tx);
        verify(action);
        if(write&&(!permissions.has('send')||!await originalVolume()))throw Error('approval_denied');
        return value;
      });
    }catch(error){revoke();throw error;}
  }
  const [role]=await sql`SELECT current_database() AS db,current_user AS login,rolsuper,rolbypassrls,
    pg_has_role(c.relowner,'MEMBER') AS owns FROM pg_roles,pg_class c
    WHERE rolname=current_user AND c.oid='pa.oa_connection'::regclass AND c.relrowsecurity`;
  if(!role||!/^flowmate_pa(?:_test_[a-f0-9]{12})?$/.test(role.db)||role.login!==role.db+'_app'||
    role.rolsuper||role.rolbypassrls||role.owns)throw Error('invalid_approval_role');
  const status=()=>scoped('inspect',false,async()=>{
    for(const action of permissions)if(!authorized(action))permissions.delete(action);
    return {agent:agentEnabled(),read:permissions.has('read'),send:permissions.has('send')};
  });
  await status();
  return {
    status,
    async enable(action:Permission){
      if(action!=='read'&&action!=='send')throw Error('unknown_permission');
      await scoped(action,false,async()=>undefined);
      verify(action);permissions.add(action);
    },
    disable(action:Permission){permissions.delete(action);},
    close(){closed=true;revoke();},
    transaction<T>(action:Permission,operation:(tx:TransactionSQL)=>Promise<T>){
      if(!permissions.has(action))return Promise.reject(Error('approval_off'));
      return scoped(action,action==='send',async tx=>{
        if(!permissions.has(action))throw Error('approval_off');
        return operation(tx);
      });
    },
  };
}
