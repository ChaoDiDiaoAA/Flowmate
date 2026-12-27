import {ApprovalLedger,type LedgerProps} from '../../../../../packages/ui/src/oa-finance/approval-ledger.tsx';

// The desktop host supplies the authenticated, workspace-scoped transport.
export function DesktopFinance(props:LedgerProps){
  return <ApprovalLedger {...props}/>;
}
