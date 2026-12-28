import { useEffect, useRef, useState } from 'react';
import { z } from 'zod';
import { OperationKey } from '../../../../../../packages/contracts/src/operation-envelope';
import { approvalState } from '../../../../../../packages/contracts/src/oa-state';
import type { LedgerProps } from '../../../../../../packages/ui/src/oa-finance/approval-ledger';
import { displayedState } from '../../../../../../packages/ui/src/oa-finance/claim-state';

const binding = z.object({
  claimId: OperationKey, revision: z.number().int().positive().safe(),
  stateSeq: z.number().int().nonnegative().safe(), state: approvalState,
});
const snapshot = binding.extend({
  purpose: z.string(), provider: z.enum(['feishu', 'dingtalk']), sessionId: OperationKey.optional(),
  instanceId: z.string().nullish().transform(value => value ?? undefined),
  checkedAt: z.string().nullish().transform(value => value ?? undefined),
  amountMinor: z.number().int().safe(), invoiceId: OperationKey, workId: OperationKey,
});
const status = {DRAFT:'草稿', QUEUED:'等待发送', SENDING:'发送中', UNKNOWN:'待查原单', HOLD:'待核验',
  PENDING:'审批中', APPROVED:'已通过', REJECTED:'已驳回', CANCELED:'已撤回'};
type Snapshot = z.infer<typeof snapshot>;
export type SessionLink = z.infer<typeof binding> & { sessionId: string };
type Props = {
  request: LedgerProps['request'];
  initialClaimId?: string;
  openSession?(link: SessionLink): void;
};
type Vote = { key: string; evidenceId: string; revision: number; claimId: string };

export function ReconcileClaim({request, initialClaimId, openSession}: Props) {
  const [id, setId] = useState(initialClaimId ?? '');
  const [claim, setClaim] = useState<Snapshot>();
  const [evidence, setEvidence] = useState('');
  const [pending, setPending] = useState<Vote>();
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const active = useRef<AbortController | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => () => active.current?.abort(), []);

  async function run(action: 'read' | 'session' | 'vote') {
    if (active.current || !OperationKey.safeParse(id).success) return;
    const controller = new AbortController();
    active.current = controller;
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(15000)]);
    setNotice(''); setBusy(true); setConfirming(false);
    try {
      if (action === 'read') {
        setClaim(undefined); setEvidence('');
        const response = await request('claims/' + encodeURIComponent(id), {signal});
        if (!response.ok) throw Error();
        const row = snapshot.parse(await response.json());
        if (row.claimId !== id) throw Error();
        signal.throwIfAborted();
        setClaim(row);
        return;
      }
      if (!claim || claim.claimId !== id) return;
      if (action === 'session') {
        if (!claim.sessionId) return;
        const response = await request('sessions/' + encodeURIComponent(claim.sessionId) + '/claim', {signal});
        if (!response.ok) throw Error();
        const link = binding.parse(await response.json());
        signal.throwIfAborted();
        if (link.claimId !== id || link.revision !== claim.revision || link.stateSeq !== claim.stateSeq || link.state !== claim.state)
          throw Error();
        setNotice('已核对会话 ' + claim.sessionId + ' 与申请 ' + id + ' 的关联。');
        openSession?.({...link, sessionId:claim.sessionId});
        return;
      }
      if (!['HOLD','UNKNOWN'].includes(claim.state) || !OperationKey.safeParse(evidence).success) return;
      const vote = pending ?? {key:crypto.randomUUID(), claimId:id, revision:claim.revision, evidenceId:evidence};
      setPending(vote);
      const response = await request('exceptions/' + encodeURIComponent(vote.claimId) + '/resolve', {
        method:'POST', signal, headers:{
          'Content-Type':'application/json', 'If-Match':'"' + vote.revision + '"', 'Idempotency-Key':vote.key,
        },
        body:JSON.stringify({revision:vote.revision, evidenceId:vote.evidenceId}),
      });
      if (controller.signal.aborted) return;
      if ([401,403,404,409,412,422].includes(response.status)) {
        setPending(undefined); setClaim(undefined); setEvidence('');
        setNotice(response.status === 403 ? '未获授权或已由本人确认。请由另一名财务人员复核。'
          : response.status === 409 || response.status === 412 ? '证据版本或申请状态已变化，请重新核对原单。'
          : '无法确认这份证据，请检查申请和权限。');
        return;
      }
      if (response.status !== 200) throw Error();
      const result = z.object({state:z.enum(['HOLD','PENDING'])}).parse(await response.json());
      if (controller.signal.aborted) return;
      setPending(undefined); setClaim(undefined); setEvidence('');
      setNotice(result.state === 'HOLD'
        ? '原单仍待核验。请核对证据是否匹配，已确认的原单需由另一名财务人员复核。'
        : '两人核验一致，原单已回到审批中。请重新核对申请，审批结果以平台回写为准。');
    } catch {
      if (controller.signal.aborted) return;
      if (action === 'vote') setNotice('复核回执待查，请按原请求重试。');
      else {
        setClaim(undefined); setEvidence('');
        setNotice('来源不可用或版本已变化，请重新核对申请。');
      }
    } finally {
      active.current = null;
      if (!controller.signal.aborted) setBusy(false);
    }
  }

  return <>
    <button onClick={() => {
      if (!pending && !busy) {
        setId(initialClaimId ?? ''); setClaim(undefined); setEvidence(''); setNotice(''); setConfirming(false);
      }
      dialog.current?.showModal();
    }}>对账中心</button>
    <dialog className="finance-check" aria-label="财务对账" ref={dialog} onCancel={event => {
      if (busy) event.preventDefault();
    }}>
    <header><h2>对账中心</h2><button disabled={busy} onClick={() => dialog.current?.close()}>返回台账</button></header>
    <form onSubmit={event => {event.preventDefault(); if (!pending) void run('read');}}>
      <label>申请编号<input required maxLength={128} placeholder="例如 FM-235" value={id} disabled={busy || !!pending}
        onChange={event => {setId(event.target.value); setClaim(undefined); setNotice(''); setConfirming(false);}}/></label>
      <button disabled={busy || !!pending || !OperationKey.safeParse(id).success}>核对申请</button>
    </form>
    {claim && <div>
      <h3>{claim.purpose} · {claim.claimId} · v{claim.revision}</h3>
      <p>当前状态 · {status[displayedState(claim)]}　{claim.instanceId || '暂无平台单号'}</p>
      <p>{claim.provider === 'feishu' ? '飞书' : '钉钉'}　¥{(claim.amountMinor / 100).toFixed(2)}　原票 {claim.invoiceId} · 事项 {claim.workId}</p>
      {claim.sessionId && <button disabled={busy || !!pending} onClick={() => void run('session')}>
        {openSession ? '打开会话 ' : '核对会话 '}{claim.sessionId}</button>}
      {['UNKNOWN','HOLD'].includes(claim.state) ? <>
        <p>仅确认与原单匹配的最新证据。核验排队后，请先核对平台回执。</p>
        <label>匹配证据编号<input maxLength={128} disabled={busy || confirming || !!pending} value={evidence}
          onChange={event => setEvidence(event.target.value)}/></label>
        {pending ? <button disabled={busy} onClick={() => void run('vote')}>按原请求重试</button>
          : confirming ? <div role="group" aria-label="确认匹配证据">
            <p>确认 {claim.claimId} 第 {claim.revision} 版与证据 {evidence} 匹配？该操作不会代替平台审批。</p>
            <button onClick={() => setConfirming(false)}>取消</button>
            <button className="oa-primary" onClick={() => void run('vote')}>确认匹配</button>
          </div> : <button disabled={busy || !OperationKey.safeParse(evidence).success}
            onClick={() => setConfirming(true)}>复核原单匹配</button>}
      </> : <p>当前申请无需异常复核。</p>}
    </div>}
    {(busy || notice) && <p role="status">{busy ? '正在核对…' : notice}</p>}
    </dialog>
  </>;
}
