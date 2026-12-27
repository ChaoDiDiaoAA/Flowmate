import {localApprovalCredentials} from './credentials.ts';
import {openApprovalStore,type ApprovalOptions} from '../../packages/core/src/oa/grants.ts';

/** Called by the internal worker only. This entry opens no socket and does not provision storage. */
export async function bootConnector(options:ApprovalOptions&{internal:boolean},credentials=localApprovalCredentials){
  if(options.internal!==true)throw Error('internal_network_required');
  const store=await openApprovalStore(options);
  const {tenantId,connectionId}=options.scope;
  const binding=()=>store.transaction('read',async tx=>{
    const [row]=await tx`SELECT provider,app_id,template_id,template_revision,revision
      FROM pa.oa_connection WHERE connection_id=${connectionId}`;
    if(!row?.template_id||!row.template_revision)throw Error('missing_template');
    return row;
  });
  return {...store,async readTemplate(){
    const original=await binding();
    async function check(){
      const current=await binding();
      if(current.revision!==original.revision||current.template_revision!==original.template_revision||
        current.app_id!==original.app_id||current.provider!==original.provider||current.template_id!==original.template_id)
        throw Error('approval_binding_changed');
    }
    const fields=await credentials().readTemplate({tenant:tenantId,provider:original.provider,
      appId:original.app_id,template:original.template_id},check);
    await check();
    return fields;
  }};
}
