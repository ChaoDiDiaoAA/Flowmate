import { memo, useCallback, useEffect, useRef, useState } from 'react';
import { InvoiceFormDraftSchema, invoiceHeaderFields, invoiceLineFields, type InvoiceFormDraft } from '@flowmate/contracts';
import { addDecimal, parseDecimal } from '../../../../packages/shared/src/decimal.ts';
import './candidate-diff.css';

type Target = { jobId: number; candidateId: number };
type Summary = Target & { sequence: number; state: 'pending' | 'accepted' | 'rejected'; total: string; currency: string };
type Receipt = { candidate: Summary; revision: number; decisionRef?: string };
type Detail = Receipt & { draft: InvoiceFormDraft; readOnly: boolean };
type Action = 'revisions' | 'accept' | 'reject';
type Props = Target & { scope: string; csrf: string; queryOperation(key: string, signal: AbortSignal): Promise<Receipt | null> };
const labels = {
  invoiceNumber: '票号', issueDate: '开票日期', sellerName: '销售方', sellerTaxId: '销售方税号', buyerName: '购买方',
  buyerTaxId: '购买方税号', currency: '币种', netAmount: '未税金额', taxAmount: '税额', totalAmount: '价税合计'
};
const lineLabels = { description: '项目', quantity: '数量', unit: '单位', unitPrice: '单价', netAmount: '未税金额', taxRate: '税率', taxAmount: '税额', totalAmount: '合计' };
type Line = InvoiceFormDraft['lines'][number];
type ChangeLine = (index: number, key: keyof Line, value: string) => void;
const LineEditor = memo(function LineEditor({ line, index, change }: { line: Line; index: number; change: ChangeLine }) {
  return <fieldset><legend>明细 {index + 1}</legend>{invoiceLineFields.map(key => <label key={key}>{lineLabels[key]}
    <input value={line[key]} onChange={e => change(index, key, e.target.value)} /></label>)}</fieldset>;
});

export function CandidateDiff(props: Props) {
  return <Review key={JSON.stringify([props.scope, props.jobId, props.candidateId])} {...props} />;
}
function Review({ jobId, candidateId, csrf, queryOperation }: Props) {
  const [base, setBase] = useState<Detail | null>(null);
  const [draft, setDraft] = useState<InvoiceFormDraft | null>(null);
  const [notice, setNotice] = useState('正在读取候选…');
  const [busy, setBusy] = useState(false);
  const [reason, setReason] = useState('');
  const [blocked, setBlocked] = useState(false);
  const pending = useRef<AbortController | null>(null);
  const path = '/api/v1/jobs/' + jobId + '/candidates/';
  function clear() {
    pending.current?.abort(); setDraft(null); setBase(null); setReason(''); setNotice('无法读取该版本，请核对权限。');
  }
  async function load(id: number, signal: AbortSignal, keep = false) {
    const result = await fetch(path + id, { signal, cache: 'no-store' });
    if (!result.ok) { if (!signal.aborted) clear(); return false }
    const data = await result.json() as Detail;
    if (signal.aborted) return false;
    if (data.candidate.jobId !== jobId || data.candidate.candidateId !== id || result.headers.get('ETag') !== '"' + data.revision + '"'
      || !InvoiceFormDraftSchema.safeParse(data.draft).success) throw Error('invalid_detail');
    const readOnly = result.headers.get('X-Flowmate-Read-Only') !== 'false' || data.candidate.state !== 'pending';
    setBase({ ...data, readOnly }); if (!keep) setDraft(data.draft);
    setNotice(readOnly ? '只读历史版本' : ''); return true;
  }
  useEffect(() => {
    const controller = new AbortController(); pending.current = controller;
    void load(candidateId, controller.signal).catch(() => { if (!controller.signal.aborted) clear() });
    window.addEventListener('flowmate:session-change', clear);
    return () => { pending.current?.abort(); window.removeEventListener('flowmate:session-change', clear) };
  }, [jobId, candidateId]);
  const change = useCallback<ChangeLine>((index, key, value) => setDraft(old => old ? { ...old, lines: old.lines.map((row, i) => i === index ? { ...row, [key]: value } : row) } : null), []);
  if (!base || !draft) return <p role="status">{notice}</p>;
  const dirty = JSON.stringify(base.draft) !== JSON.stringify(draft);
  const fields = draft.fields;
  const { netAmount: net, taxAmount: tax, totalAmount: total } = fields;
  const difference = [net, tax, total].every(value => parseDecimal(value)) ? addDecimal([net, tax, total.startsWith('-') ? total.slice(1) : '-' + total]) : null;
  const canAccept = !dirty && difference === '0' && !!fields.sellerTaxId.trim();
  const disabled = busy || blocked || base.readOnly;
  async function decide(action: Action) {
    if (!base || !draft || disabled || action === 'accept' && !canAccept || action === 'reject' && (!reason.trim() || dirty)) return;
    if (action !== 'revisions' && !window.confirm(action === 'accept' ? '确认接受此候选？' : '确认仅拒绝此候选？')) return;
    const id = base.candidate.candidateId, key = crypto.randomUUID();
    let payload: object = { dirty: false };
    if (action === 'revisions') payload = { draft, lineOrigins: draft.lines.map((_, i) => i) };
    if (action === 'reject') payload = { reason: reason.trim() };
    const controller = new AbortController(), signal = controller.signal;
    pending.current?.abort(); pending.current = controller; setBusy(true); setNotice('正在核对回执…');
    try {
      let receipt: Receipt | null;
      try {
        const result = await fetch(path + id + '/' + action, {
          method: 'POST', signal: AbortSignal.any([signal, AbortSignal.timeout(15000)]),
          headers: { 'Content-Type': 'application/json', 'X-Flowmate-CSRF': csrf, 'Idempotency-Key': key, 'If-Match': '"' + base.revision + '"' }, body: JSON.stringify(payload)
        });
        if (signal.aborted) return;
        if (result.status === 412) {
          if (await load(id, signal, true)) { setBlocked(true); setNotice('版本已更新，已保留草稿。请按最新候选重新核对。') }
          return;
        }
        if ([401, 403, 404].includes(result.status)) { clear(); return; }
        if (result.status === 422 || result.status === 409) { setNotice('未提交，请检查金额、来源和候选状态。'); return; }
        if (!result.ok) throw Error();
        receipt = await result.json();
      } catch {
        if (signal.aborted) return;
        receipt = await queryOperation(key, signal);
      }
      if (signal.aborted) return;
      if (!receipt || receipt.candidate.jobId !== jobId || !Number.isSafeInteger(receipt.revision) || receipt.revision < base.revision
        || action === 'revisions' && (receipt.candidate.state !== 'pending' ||
          receipt.candidate.candidateId !== id && receipt.candidate.sequence <= base.candidate.sequence)
        || action !== 'revisions' && receipt.candidate.candidateId !== id
        || action === 'accept' && (receipt.decisionRef !== key || receipt.candidate.state !== 'accepted')
        || action === 'reject' && receipt.candidate.state !== 'rejected') throw Error();
      if (!await load(receipt.candidate.candidateId, signal)) return;
      if (action === 'revisions') setNotice(receipt.candidate.candidateId === id ? '未新增版本' : '已保存 · 第 ' + receipt.candidate.sequence + ' 版 · 尚未接受');
      else setNotice(action === 'accept' ? '已接受候选，事项仍需单独处置。' : '已拒绝此候选，事项未结案。');
    } catch { if (!signal.aborted) { setBlocked(true); setNotice('原操作结果待核对，请勿重复提交。') } }
    finally { if (!signal.aborted) setBusy(false) }
  }
  return <section className="candidate-diff">
    <h2>复核第 {base.candidate.sequence} 版</h2>
    <p role="status">{notice}</p>
    {difference !== '0' && <p role="alert">{difference === null ? '请补充金额。' : '金额差额 ' + difference + ' · 请核对未税金额、税额与价税合计。'}</p>}
    {!fields.sellerTaxId.trim() && <p>销售方税号待补 · 尚未填表</p>}
    {draft.notes.join('\n') !== base.draft.notes.join('\n') && <p>备注 · {base.draft.notes.join('、') || '空'} → {draft.notes.join('、') || '空'}</p>}
    {dirty && fields.totalAmount === base.draft.fields.totalAmount && fields.netAmount === base.draft.fields.netAmount
      && fields.taxAmount === base.draft.fields.taxAmount && <p>金额未变</p>}
    <fieldset disabled={disabled}><legend>票面字段</legend>{invoiceHeaderFields.map(key => <label key={key}>{labels[key]}
      <input value={fields[key]} onChange={e => setDraft({ ...draft, fields: { ...fields, [key]: e.target.value } })} />
      {base.draft.fields[key] !== fields[key] && <small>{base.draft.fields[key] || '未载明'} → {fields[key] || '空'}</small>}</label>)}
      <label>备注<textarea value={draft.notes.join('\n')} onChange={e => setDraft({ ...draft, notes: e.target.value ? e.target.value.split('\n') : [] })} /></label>
    </fieldset>
    <fieldset disabled={disabled} className="candidate-lines">{draft.lines.map((line, index) => <LineEditor line={line} key={index} index={index} change={change} />)}</fieldset>
    <label>拒绝原因<input value={reason} disabled={disabled} maxLength={256} onChange={e => setReason(e.target.value)} /></label>
    <footer><button disabled={disabled} onClick={() => void decide('revisions')}>保存编辑</button>
      <button disabled={disabled || !canAccept} onClick={() => void decide('accept')}>接受候选</button>
      <button disabled={disabled || dirty || !reason.trim()} onClick={() => void decide('reject')}>拒绝候选</button></footer>
  </section>;
}
