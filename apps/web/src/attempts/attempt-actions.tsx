import { useEffect, useRef, useState } from 'react';
import { z } from 'zod';
import { BatchControls } from '../batch-controls/batch-controls.tsx';
import './attempt-actions.css';

const id = z.number().int().positive().safe();
const stop = z.object({ attemptId:id,stopConfirmed:z.boolean(),stoppedAt:z.string().datetime({offset:true}).nullable() })
  .refine(value => value.stopConfirmed === (value.stoppedAt !== null));
const messages = { queued:'已排队', accepted:'已受理', waiting:'等待所需条件', blocked:'本次继续受阻',
  existing:'原尝试仍在执行', 'pending-boundary':'等待原尝试的安全边界' };
const continued = z.object({ workId:id, revision:z.number().int().nonnegative().safe(),
  execution:z.object({kind:z.enum(['queued','accepted','waiting','blocked','existing','pending-boundary']),
    authorizationAccepted:z.boolean(),attempt:z.object({attemptId:id}).nullable()}) });
type Props = {
  scope:string; workId:number; revision:number; attemptId:number | null; stopRequested:boolean;
  stoppedAt:string | null; closed:boolean; csrf:string; reload():void;
  lookup(kind:'cancel'|'continue',key:string,signal:AbortSignal):Promise<unknown>;
};
export function AttemptActions(props:Props) {
  return <Actions key={JSON.stringify([props.scope,props.workId,props.attemptId])} {...props}/>;
}
function Actions({ workId,revision,attemptId,stopRequested,stoppedAt,closed,csrf,lookup,reload }:Props) {
  const [waiting,setWaiting] = useState(stopRequested && !stoppedAt);
  const [confirmed,setConfirmed] = useState(!!stoppedAt);
  const [cancelled,setCancelled] = useState(false);
  const [unavailable,setUnavailable] = useState(false);
  const [busy,setBusy] = useState(false);
  const [advanced,setAdvanced] = useState(false);
  const [visible,setVisible] = useState(!document.hidden);
  const [pending,setPending] = useState<{kind:'continue'|'cancel';key:string} | null>(null);
  const [message,setMessage] = useState('');
  const [retry,setRetry] = useState(0);
  const active = useRef<AbortController | null>(null);
  const base = '/api/v1/works/' + workId;
  const ended = closed || cancelled;
  useEffect(() => {
    if (stoppedAt) { setConfirmed(true); setWaiting(false); }
    else if (stopRequested && !confirmed) setWaiting(true);
  },[stopRequested,stoppedAt,confirmed]);
  useEffect(() => {
    const clear = () => { active.current?.abort(); setUnavailable(true); };
    const visibility = () => setVisible(!document.hidden);
    document.addEventListener('visibilitychange',visibility);
    window.addEventListener('flowmate:session-change',clear);
    return () => {
      active.current?.abort();
      document.removeEventListener('visibilitychange',visibility);
      window.removeEventListener('flowmate:session-change',clear);
    };
  },[]);
  useEffect(() => {
    if (!visible || !waiting || !attemptId || unavailable || ended) return;
    const controller = new AbortController();
    let timer:number | undefined;
    async function check() {
      try {
        const result = await fetch(base + '/attempts/' + attemptId,{ cache:'no-store',redirect:'error',
          signal:AbortSignal.any([controller.signal,AbortSignal.timeout(10000)]) });
        if (controller.signal.aborted) return;
        if ([401,403,404].includes(result.status)) { setUnavailable(true); return; }
        if (!result.ok) throw Error();
        const saved = stop.parse(await result.json());
        if (controller.signal.aborted) return;
        if (saved.attemptId !== attemptId) throw Error();
        if (saved.stopConfirmed) {
          setConfirmed(true); setWaiting(false); setMessage('原尝试已停稳。'); reload(); return;
        }
        setMessage('停止待确认，仍占用执行名额。');
        timer = window.setTimeout(check,1500);
      } catch { if (!controller.signal.aborted) setMessage('未能确认停止，请重新查询。'); }
    }
    void check();
    return () => { controller.abort(); window.clearTimeout(timer); };
  },[attemptId,base,ended,reload,retry,unavailable,visible,waiting]);
  async function send(kind:'stop'|'continue'|'cancel') {
    if (active.current || advanced || ended || unavailable || pending && kind !== pending.kind) return;
    if (kind==='stop' && (!attemptId || confirmed || waiting)) return;
    if (kind==='continue' && attemptId !== null && !confirmed) return;
    const controller = new AbortController();
    active.current = controller; setBusy(true);
    const key = pending?.key ?? crypto.randomUUID();
    try {
      const signal = AbortSignal.any([controller.signal,AbortSignal.timeout(15000)]);
      let payload:unknown;
      if (pending) payload = await lookup(pending.kind,key,signal);
      else {
        const path = kind==='stop' ? 'attempts/' + attemptId + '/stop' : kind;
        const response = await fetch(base+'/'+path,{method:'POST',redirect:'error',signal,
          headers:{'X-Flowmate-CSRF':csrf,'Idempotency-Key':key,'If-Match':'"'+revision+'"',
            ...(kind==='continue' ? {'Content-Type':'application/json'} : {})},
          body:kind==='continue' ? JSON.stringify({expectedAttemptId:attemptId}) : undefined});
        if (controller.signal.aborted) return;
        if ([401,403,404].includes(response.status)) { setUnavailable(true); return; }
        if (response.status>=400 && response.status<500) {
          setMessage('当前状态不允许此操作，请刷新原事项。'); reload(); return;
        }
        if (!response.ok) throw Error();
        payload = await response.json();
      }
      if (controller.signal.aborted) return;
      if (kind === 'stop') {
        const receipt = stop.parse(payload);
        if (receipt.attemptId !== attemptId) throw Error();
        setWaiting(!receipt.stopConfirmed); setConfirmed(receipt.stopConfirmed);
        setMessage(receipt.stopConfirmed ? '原尝试已停稳。' : '已申请停止，正在核对。');
      } else if (kind === 'cancel') {
        z.object({workId:z.literal(workId),cancelled:z.literal(true)}).parse(payload);
        setCancelled(true); setMessage('事项已取消，保留历史记录。');
      } else {
        const result = continued.parse(payload);
        if (result.workId !== workId) throw Error();
        if (result.execution.authorizationAccepted) setAdvanced(true);
        setMessage(messages[result.execution.kind]);
      }
      setPending(null); reload();
    } catch {
      if (!controller.signal.aborted) {
        if (kind === 'stop') setWaiting(true);
        else setPending({kind,key});
        setMessage('请求结果待查，请核对原回执。');
      }
    } finally { if (!controller.signal.aborted) { active.current=null; setBusy(false); } }
  }
  if (unavailable) return <p role="alert">当前事项不可访问。</p>;
  return <section className="attempt-actions" aria-label="执行控制">
    <h2>事项 W{workId}{attemptId !== null && ' · 尝试 '+attemptId}</h2>
    <p role="status">{message || (ended ? '事项已结束' : '')}</p>
    {!ended && !advanced && (pending ? <button type="button" disabled={busy} onClick={()=>void send(pending.kind)}>查询原回执</button> :
      <BatchControls busy={busy} waiting={waiting} canContinue={attemptId===null || confirmed}
        action={kind=>void send(kind)} check={()=>setRetry(v=>v+1)}/>)}
  </section>;
}
