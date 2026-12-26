import {openApprovalStore,type ApprovalOptions} from '../../packages/core/src/oa/grants.ts';

/** Called by the internal worker only. This entry opens no socket and does not provision storage. */
export async function bootConnector(options:ApprovalOptions&{internal:boolean}){
  if(options.internal!==true)throw Error('internal_network_required');
  return openApprovalStore(options);
}
