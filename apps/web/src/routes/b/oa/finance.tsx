import {ApprovalLedger,type LedgerProps} from '../../../../../../packages/ui/src/oa-finance/approval-ledger.tsx';

type Props=Omit<LedgerProps,'request'> & {workspaceId:string;csrf:string};
export function WebFinance({workspaceId,csrf,...props}:Props){
  const base='/api/v2/workspaces/'+encodeURIComponent(workspaceId)+'/oa/';
  return <ApprovalLedger {...props} scope={JSON.stringify([props.scope,workspaceId])} request={(path,options)=>{
    const headers=new Headers(options?.headers);
    if(options?.method)headers.set('X-Flowmate-CSRF',csrf);
    return fetch(base+path,{...options,headers,credentials:'same-origin',cache:'no-store'});
  }}/>;
}
