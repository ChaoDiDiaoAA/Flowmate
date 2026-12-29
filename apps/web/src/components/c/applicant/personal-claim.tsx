import {useEffect, useRef, useState} from 'react';
import {z} from 'zod';
import {draftRequest} from '../../../../../../packages/contracts/src/oa-claim';
import {approvalState, revisionRequest} from '../../../../../../packages/contracts/src/oa-state';
import {OperationKey} from '../../../../../../packages/contracts/src/operation-envelope';
import type {EditorProps} from '../../../../../../packages/ui/src/oa-applicant/claim-editor';
import {ApplicantClaim} from '../../../routes/c/oa/claim';
import {MobileClaim} from '../../../routes/mobile/oa/claim';
import './personal-claim.css';

const businessId = z.string().regex(/^[1-9]\d{0,15}$/);
export const sourceSchema = draftRequest.omit({purpose:true}).extend({workId:businessId, itemId:businessId, invoiceId:OperationKey});
const addressSchema = z.object({claimId:OperationKey, sessionId:OperationKey});
const sequence = z.number().int().nonnegative().safe();
const bindingSchema = z.object({
  claimId:OperationKey, revision:sequence.positive(), stateSeq:sequence, state:approvalState,
});
const originalSchema = bindingSchema.extend({
  revision:z.literal(1),
  history:z.array(z.object({
    seq:sequence.positive(), revision:z.literal(1), action:approvalState,
    instanceId:z.string().nullish(), source:z.string(),
  })).min(1),
});
const labels = {
  DRAFT:'草稿', QUEUED:'等待发送', SENDING:'发送中', PENDING:'审批中', APPROVED:'已通过',
  REJECTED:'已驳回', CANCELED:'已撤回', HOLD:'待核验', UNKNOWN:'结果待查',
};
export type ClaimSource = z.infer<typeof sourceSchema>;
export type ClaimAddress = z.infer<typeof addressSchema>;
export type PersonalClaimProps = {
  scope:string;
  workspaceId:string;
  csrf:string;
  roles:readonly string[];
  mobile:boolean;
  claim?:ClaimAddress;
  source?:ClaimSource;
  openOriginal:EditorProps['openOriginal'];
  openSession(link:ClaimAddress):void;
  onCreated(claimId:string, sessionId:string):void;
  onRevoked():void;
  subscribe?:EditorProps['subscribe'];
};

export function PersonalClaimPage(props:PersonalClaimProps) {
  if (!props.roles.includes('applicant') || !props.scope || !props.csrf || !OperationKey.safeParse(props.workspaceId).success)
    return <p role="alert">当前身份无权办理个人申请。</p>;
  const address = addressSchema.safeParse(props.claim);
  if (props.claim !== undefined && !address.success) return <p role="alert">无法核对申请与会话，请返回申请列表。</p>;
  const claim = address.success ? address.data : undefined;
  const source = sourceSchema.safeParse(props.source);
  const selected = !claim && source.success ? source.data : undefined;
  if (!claim && !selected) return <p role="status">请先选择本人获准报销的票据。</p>;
  return <ClaimPage key={JSON.stringify([props.scope,props.workspaceId,claim,selected])}
    {...props} claim={claim} source={selected}/>;
}

function ClaimPage({scope,workspaceId,csrf,mobile,claim,source,openOriginal,openSession,onCreated,onRevoked,subscribe}:PersonalClaimProps) {
  const [created,setCreated] = useState<ClaimAddress>();
  const address = claim ?? created;
  const [denied,setDenied] = useState(false);
  const [busy,setBusy] = useState(false);
  const [notice,setNotice] = useState('');
  const [original,setOriginal] = useState<z.infer<typeof originalSchema>>();
  const [draft,setDraft] = useState<string>();
  const active = useRef<AbortController | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const base = '/api/v2/workspaces/' + encodeURIComponent(workspaceId) + '/oa/';

  function revoke() {
    active.current?.abort();
    dialog.current?.close();
    setDraft(undefined); setOriginal(undefined); setCreated(undefined); setNotice('');
    setDenied(true);
    onRevoked();
  }
  useEffect(() => {
    window.addEventListener('flowmate:session-change',revoke);
    return () => window.removeEventListener('flowmate:session-change',revoke);
  },[onRevoked]);
  useEffect(() => () => active.current?.abort(), []);

  async function inspect(target:'session'|'original') {
    if (!address || active.current || denied) return;
    const {claimId,sessionId} = address;
    const controller = new AbortController();
    active.current = controller;
    const signal = AbortSignal.any([controller.signal,AbortSignal.timeout(15000)]);
    setBusy(true); setNotice(''); setOriginal(undefined);
    async function read(path:string) {
      const response = await fetch(base + path, {
        cache:'no-store', credentials:'same-origin', redirect:'error', signal,
        headers:{'X-Flowmate-View':'personal'},
      });
      signal.throwIfAborted();
      if ([401,403,404].includes(response.status)) {revoke(); throw Error('denied');}
      if (!response.ok) throw Error('unavailable');
      return response.json();
    }
    try {
      const binding = bindingSchema.parse(await read('sessions/' + encodeURIComponent(sessionId) + '/claim'));
      signal.throwIfAborted();
      if (binding.claimId !== claimId) return revoke();
      const path = 'claims/' + encodeURIComponent(claimId);
      if (target === 'session') {
        const current = bindingSchema.extend({sessionId:OperationKey}).parse(await read(path));
        signal.throwIfAborted();
        if (current.claimId !== claimId || current.sessionId !== sessionId) return revoke();
        if (current.revision !== binding.revision || current.stateSeq !== binding.stateSeq || current.state !== binding.state)
          throw Error('changed');
        openSession({claimId,sessionId});
        return;
      }
      if (binding.revision === 1) {
        setNotice('当前申请仍为第 1 版，可在流转记录中查看原单。');
        return;
      }
      const result = originalSchema.parse(await read(path + '?revision=1'));
      signal.throwIfAborted();
      const last = result.history.at(-1)!;
      if (result.claimId !== claimId) return revoke();
      if (result.stateSeq >= binding.stateSeq ||
        last.seq !== result.stateSeq || last.action !== result.state ||
        result.history.some((event,index) => index > 0 && event.seq <= result.history[index-1]!.seq))
        throw Error('mismatch');
      setOriginal(result);
      dialog.current?.showModal();
    } catch {
      if (!controller.signal.aborted) setNotice('暂时无法核对版本与会话，请刷新申请后重试。');
    } finally {
      active.current = null;
      if (!controller.signal.aborted) setBusy(false);
    }
  }

  if (denied) return <p role="alert">申请权限已失效，请返回申请列表。</p>;
  const Editor = mobile ? MobileClaim : ApplicantClaim;
  const schema = address ? revisionRequest.shape.reason : draftRequest.shape.purpose;
  const invalid = draft !== undefined && !schema.safeParse(draft).success;
  const editorProps = {
    scope,workspaceId,csrf,subscribe,openOriginal,
    claimId:address?.claimId,sessionId:address?.sessionId, source:address ? undefined : source,
    onCreated:(claimId:string,sessionId:string) => {
      const next = addressSchema.safeParse({claimId,sessionId});
      if (!next.success) return revoke();
      setDraft(undefined); setCreated(next.data);
      onCreated(claimId,sessionId);
    },
  };
  return <section className="personal-claim" aria-label="个人报销申请">
    <header>
      <strong>{address ? '申请 ' + address.claimId : '新建报销申请'}</strong>
      {address && <>
        <button disabled={busy} onClick={() => void inspect('session')}>原会话 {address.sessionId}</button>
        <button disabled={busy} onClick={() => void inspect('original')}>查看原版记录</button>
      </>}
    </header>
    {!address && source && <p>票据与处置凭证 · 事项 {source.workId} · 票项 {source.itemId} · {source.provider === 'feishu' ? '飞书' : '钉钉'}</p>}
    {notice && <p role="status">{notice}</p>}
    <div onChange={event => {
      // A newer revision can hide the input when the applicant refreshes after a conflict.
      if (event.target instanceof HTMLTextAreaElement) setDraft(event.target.value);
    }}>
      <Editor {...editorProps}/>
    </div>
    {invalid && <p role="alert">{address ? '补充说明' : '报销事由'}{draft?.trim() ? '不能超过 1000 字。' : '不能为空。'}</p>}
    {address && <dialog ref={dialog} aria-label="原版记录" onClose={() => setOriginal(undefined)}>
      <header><h2>原版记录</h2><button onClick={() => dialog.current?.close()}>返回当前申请</button></header>
      {original && <>
        <p>{original.claimId} · v1 · 会话 {address.sessionId}</p>
        <ol>{original.history.map(event => <li key={event.seq}>
          {event.action === 'APPROVED' && (event.source !== 'verified' || !event.instanceId)
            ? '待核验' : labels[event.action]} · {event.instanceId || '暂无平台单号'} · 序号 {event.seq}
        </li>)}</ol>
        {draft && <label>本次输入的补充说明（不属于原版记录）<textarea readOnly value={draft}/></label>}
      </>}
    </dialog>}
  </section>;
}
