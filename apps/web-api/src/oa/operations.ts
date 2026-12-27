import type {Principal} from '@flowmate/contracts';
import type {ApprovalDatabase} from '../../../../packages/core/src/oa/reconcile.ts';
import {failure} from '../dispatch.ts';

export function operationRoute(db:ApprovalDatabase,allowed:(user:Principal)=>boolean){
  const hidden=()=>failure(404,'not_found');
  return async (request:Request,user:Principal)=>{
    const url=new URL(request.url);
    const path=/^\/api\/v2\/workspaces\/([^/]+)\/oa\/operations\/([^/]+)$/.exec(url.pathname);
    if(request.method!=='GET'||!path||path[1]!==db.scope.workspaceId||!allowed(user))return hidden();
    const byKey=path[2]==='by-key',key=url.searchParams.get('key');
    if(byKey?(!key||url.searchParams.size!==1):!!url.search)return failure(422,'input_invalid');
    return db.transaction(async tx=>{
      const [row]=await tx`SELECT o.operation_id,b.state,i.external_id,o.actor_id FROM pa.oa_operation o
        JOIN pa.oa_outbox b USING(instance_id,workspace_id,tenant_id,operation_id)
        JOIN pa.oa_version v USING(instance_id,workspace_id,tenant_id,claim_id,revision)
        LEFT JOIN pa.oa_instance i USING(instance_id,workspace_id,tenant_id,claim_id,revision,connection_id)
        WHERE v.connection_id=${db.scope.connectionId} AND v.snapshot->>'orgId'=${user.orgId} AND o.effect='submit'
        AND ${byKey?tx`o.actor_id=${user.userId} AND o.request_id=${key}`:tx`o.operation_id=${path[2]}`}`;
      if(!row||!allowed(user)||row.actor_id!==user.userId&&!user.roles.includes('finance'))return hidden();
      return Response.json({operationId:row.operation_id,state:row.state,...(row.external_id?{instanceId:row.external_id}:{})},
        {headers:{'Cache-Control':'no-store'}});
    });
  };
}
