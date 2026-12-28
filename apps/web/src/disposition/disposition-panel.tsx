import { useEffect, useRef, useState } from 'react';
import { z } from 'zod';
import './disposition.css';

const count = z.number().int().nonnegative().safe();
const closure = z.object({ unresolved:count, pendingWrites:count, closed:z.boolean() })
  .refine(v => !v.closed || v.unresolved === 0 && v.pendingWrites === 0);
const outcome = z.object({ workId:count, itemId:count, disposition:z.enum(['accepted','excluded','rejected']), revision:count });
type Props = {
  scope:string; csrf:string; workId:number; itemId:number; revision:number;
  decisionRef?:string; canReadClosure:boolean; refresh(notice:string):void;
  lookup(requestId:string, signal:AbortSignal):Promise<unknown>;
};
export function DispositionPanel(props:Props) {
  return <Panel key={JSON.stringify([props.scope,props.workId,props.itemId,props.decisionRef])} {...props}/>;
}
function Panel({csrf,workId,itemId,decisionRef,revision,canReadClosure,refresh,lookup}:Props) {
  const [reason,setReason] = useState('');
  const [kind,setKind] = useState<'accepted'|'excluded'|'rejected'>(decisionRef ? 'accepted' : 'excluded');
  const [totals,setTotals] = useState<z.output<typeof closure> | null>(null);
  const [pending,setPending] = useState('');
  const [notice,setNotice] = useState('');
  const [busy,setBusy] = useState(false);
  const [denied,setDenied] = useState(false);
  const [saved,setSaved] = useState(false);
  const [check,setCheck] = useState(0);
  const active = useRef<AbortController | null>(null);
  useEffect(() => {
    const clear = () => { active.current?.abort(); setDenied(true); setReason(''); setTotals(null); };
    window.addEventListener('flowmate:session-change',clear);
    return () => { active.current?.abort(); window.removeEventListener('flowmate:session-change',clear); };
  }, []);
  useEffect(() => {
    if (denied || !canReadClosure) return;
    const controller = new AbortController();
    setTotals(null);
    void (async () => {
      try {
        const r = await fetch('/api/v1/works/' + workId + '/closure',{cache:'no-store',redirect:'error',
          signal:AbortSignal.any([controller.signal,AbortSignal.timeout(10000)])});
        if (!r.ok) throw Error();
        const data = closure.parse(await r.json());
        if (!controller.signal.aborted) setTotals(data);
      } catch { if (!controller.signal.aborted) setTotals(null); }
    })();
    return () => controller.abort();
  }, [workId,revision,canReadClosure,denied,check]);
  async function submit() {
    if (active.current || saved || denied || (kind === 'accepted' ? !decisionRef : !reason.trim())) return;
    const key = pending || crypto.randomUUID();
    const controller = new AbortController();
    active.current = controller;
    setBusy(true);
    try {
      let raw:unknown;
      const signal = AbortSignal.any([controller.signal,AbortSignal.timeout(15000)]);
      if (pending) {
        const receipt = await lookup(key,signal);
        raw = outcome.extend({ operation:z.literal('disposeItem'), requestId:z.literal(key) }).parse(receipt);
      }
      else {
        const result = await fetch('/api/v1/works/' + workId + '/items/' + itemId + '/disposition',{
          method:'POST',redirect:'error',signal,headers:{'X-Flowmate-CSRF':csrf,'Content-Type':'application/json',
            'Idempotency-Key':key,'If-Match':'"' + revision + '"'},
          body:JSON.stringify({decision:kind === 'accepted' ? {kind,decisionRef} : {kind,reason:reason.trim()}}) });
        if (controller.signal.aborted) return;
        if ([401,403,404].includes(result.status)) { setDenied(true); setReason(''); refresh('原票或接受凭据已不可用。'); return; }
        if (result.status === 412) { setNotice('修订已变化，请核对最新状态后再处置。'); refresh('修订已变化，请核对最新状态后再处置。'); return; }
        if (result.status === 409 || result.status === 422) { setNotice('无法关联，请核对原票凭据或最终理由。'); return; }
        if (!result.ok) throw Error();
        raw = await result.json();
      }
      if (controller.signal.aborted) return;
      const data = outcome.parse(raw);
      if (data.workId !== workId || data.itemId !== itemId || data.disposition !== kind) throw Error();
      setSaved(true); setPending(''); setNotice('本票最终处置已保存。'); setCheck(n => n+1); refresh('本票最终处置已保存。');
    } catch {
      if (!controller.signal.aborted) { setPending(key); setNotice('处置结果待查，请核对原回执。'); }
    } finally { if (!controller.signal.aborted) { active.current=null; setBusy(false); } }
  }
  if (denied) return <p role="alert">原票或接受凭据已不可用。</p>;
  return <section className="disposition-panel" aria-label="逐票最终处置">
    <h2>事项 W{workId} · 第 {itemId} 项</h2>
    {!saved && <>
      <p>复核结果与最终处置分别记录。仅拒绝候选不会结束这张票。</p>
      <fieldset disabled={busy || !!pending}><legend>最终处置</legend>
        {decisionRef && <label><input name={'decision-'+itemId} type="radio" checked={kind==='accepted'} onChange={()=>setKind('accepted')}/>关联原接受凭据</label>}
        <label><input name={'decision-'+itemId} type="radio" checked={kind==='rejected'} onChange={()=>setKind('rejected')}/>最终拒绝</label>
        <label><input name={'decision-'+itemId} type="radio" checked={kind==='excluded'} onChange={()=>setKind('excluded')}/>排除本票</label>
        {kind!=='accepted' && <label>处置理由<textarea required maxLength={2048} value={reason} onChange={e=>setReason(e.target.value)}/></label>}
      </fieldset>
      <button type="button" disabled={busy || kind!=='accepted' && !reason.trim()} onClick={()=>void submit()}>
        {pending ? '查询原处置回执' : '确认最终处置'}</button>
    </>}
    <p role="status">{notice}</p>
    {canReadClosure && <div>{totals ? <p>{totals.closed ? '已结项' : '未结项'} · 未处置 {totals.unresolved} · 未决写入 {totals.pendingWrites}</p>
      : <p>尚未确认结项状态</p>}<button type="button" onClick={()=>setCheck(n=>n+1)}>刷新结项状态</button></div>}
  </section>;
}
