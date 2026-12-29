import {useEffect, useRef, useState} from 'react';
import {z} from 'zod';
import {ApprovalLedger, type Claim, type LedgerProps} from '../../../../../../packages/ui/src/oa-finance/approval-ledger.tsx';
import {OperationKey} from '../../../../../../packages/contracts/src/operation-envelope';
import {permissionChange, providerSchema} from '../../../../../../packages/contracts/src/oa-connection';
import {ReconcileClaim, type SessionLink} from '../../../components/b/finance/reconcile-claim';
import {ApprovalSource, type Source} from '../../../evidence/approval-source';
import {ConnectionStatus} from '../../../components/b/finance/connection-status';
import './finance.css';

type Props = Omit<LedgerProps,'confirmReconcile'|'request'|'openSource'|'connection'> & {
  workspaceId:string; csrf:string;
  openSource?: LedgerProps['openSource'];
  openSession?(link: SessionLink):void;
  connection?: LedgerProps['connection'] & {send?:boolean;workspaceId?:string};
};

export function WebFinance(props: Props) {
  return <FinancePanel key={JSON.stringify([props.scope,props.workspaceId,props.roles,props.initialClaimId,props.connection])} {...props}/>;
}

function FinancePanel({workspaceId, csrf, scope, roles, initialClaimId, subscribe, openSource, openSession, connection:initialConnection}:Props) {
  const [verified,selectConnection]=useState<Props['connection']>();
  const connection=initialConnection??verified;
  const base = '/api/v2/workspaces/' + encodeURIComponent(workspaceId);
  const [denied, setDenied] = useState(false);
  const [source, setSource] = useState<Source>();
  const [check, setCheck] = useState<{claimId:string; operationId:string}>();
  const confirmation = useRef<HTMLDialogElement>(null);
  const [pending, setPending] = useState<{claim:Claim; resolve(approved:boolean):void}>();
  const [recentClaim, setRecentClaim] = useState(initialClaimId);
  const [stoppedRevision, setStoppedRevision] = useState<number>();
  const finance = roles.includes('finance');
  const admin = finance && roles.includes('admin');
  const grant = admin && connection && connection.send !== false &&
    (connection.workspaceId === undefined || connection.workspaceId === workspaceId) &&
    OperationKey.safeParse(connection.id).success && providerSchema.safeParse(connection.provider).success &&
    permissionChange.safeParse({read:connection.read, send:false, scope:connection.scope, revision:connection.revision}).success
    ? connection : undefined;
  useEffect(() => {
    const revoke = () => setDenied(true);
    window.addEventListener('flowmate:session-change', revoke);
    return () => window.removeEventListener('flowmate:session-change', revoke);
  }, []);
  useEffect(() => {
    if (!pending || denied) return;
    confirmation.current?.showModal();
    // Losing the workspace while the dialog is open must cancel the request.
    return () => pending.resolve(false);
  }, [pending,denied]);

  if (denied || !OperationKey.safeParse(workspaceId).success) return <p role="alert">无权查看当前审批台账。</p>;

  const request: LedgerProps['request'] = async (path, options) => {
    const headers = new Headers(options?.headers);
    headers.set('X-Flowmate-View','finance');
    if (options?.method && options.method !== 'GET') headers.set('X-Flowmate-CSRF',csrf);
    const response = await fetch(base + '/oa/' + path, {...options,headers,credentials:'same-origin',cache:'no-store',redirect:'error'});
    if (response.status === 401) setDenied(true);
    const reconcile = /^claims\/([^/]+)\/reconcile$/.exec(path);
    if (!response.ok) {
      if (reconcile && response.status === 409) {
        const queued = z.object({code:z.literal('already_queued'),operationId:OperationKey}).safeParse(await response.clone().json());
        if (queued.success) setCheck({claimId:decodeURIComponent(reconcile[1]),operationId:queued.data.operationId});
      }
      return response;
    }
    if (options?.method === 'PATCH') {
      const receipt = await response.clone().json();
      if (!grant || response.status !== 200 || receipt.revision !== grant.revision + 1 ||
        receipt.read !== grant.read || receipt.send !== false) throw Error('connection_receipt_mismatch');
      setStoppedRevision(receipt.revision);
    }
    if (reconcile && options?.method === 'POST') {
      if (response.status !== 202) throw Error('unexpected_reconciliation_status');
      const receipt = z.object({operationId:OperationKey,state:z.literal('QUEUED')}).parse(await response.clone().json());
      setCheck({claimId:decodeURIComponent(reconcile[1]),operationId:receipt.operationId});
    }
    return response;
  };

  const ledgerRequest: LedgerProps['request'] = async (path, options) => {
    const detail = /^claims\/([^/]+)$/.exec(path);
    if (detail) setRecentClaim(decodeURIComponent(detail[1]));
    const response = await request(path,options);
    if (response.status === 403 || response.status === 404) setDenied(true);
    return response;
  };

  return <div className="business-approval">
    {finance && <div className="finance-tools">
      {check && <small>{check.claimId} · 核验请求号 {check.operationId}</small>}
      {grant && <small>{grant.provider === 'feishu' ? '飞书' : '钉钉'}连接 · v{stoppedRevision ?? grant.revision}</small>}
      {admin && <ConnectionStatus request={request} connection={initialConnection?grant:undefined} select={value=>{setStoppedRevision(undefined);selectConnection(value)}}/>}
      <ReconcileClaim request={request} initialClaimId={recentClaim} openSession={openSession}/>
    </div>}
    <ApprovalLedger scope={JSON.stringify([scope,workspaceId])} {...{roles,initialClaimId,subscribe}} request={ledgerRequest}
      confirmReconcile={claim => new Promise(resolve => setPending({claim,resolve}))}
      connection={grant} openSource={openSource ?? ((kind,id) => setSource({kind,id}))}/>
    {pending && <dialog className="reconcile-confirm" ref={confirmation} closedby="any" aria-label="核验原单"
      onClose={event=>{
        pending.resolve(event.currentTarget.returnValue==='verify');
        setPending(undefined);
      }}>
      <form method="dialog">
        <header><h2>核验原单</h2><button aria-label="关闭窗口" value="cancel">×</button></header>
        <p>从原平台查回指定实例。只核对当前版本，不会撤回或重发。</p>
        <dl>
          <dt>申请</dt><dd>{pending.claim.claimId} · v{pending.claim.revision}</dd>
          <dt>平台</dt><dd>{pending.claim.provider==='feishu'?'飞书':'钉钉'}</dd>
          <dt>实例</dt><dd>{pending.claim.instanceId || '尚未查回'}</dd>
          <dt>金额</dt><dd>{(pending.claim.amountMinor/100).toLocaleString('zh-CN',{style:'currency',currency:'CNY'})}</dd>
        </dl>
        <footer><button value="cancel">取消</button><button className="oa-primary" value="verify">确认核验</button></footer>
      </form>
    </dialog>}
    {source && <ApprovalSource scope={scope} base={base} source={source} close={() => setSource(undefined)}/>}
  </div>;
}
