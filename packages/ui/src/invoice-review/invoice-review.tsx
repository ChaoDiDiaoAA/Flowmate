import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { reviewRequest, type ReviewRequest } from '../../../contracts/src/oa-source.ts';
import { OperationKey } from '../../../contracts/src/operation-envelope.ts';
import { EvidenceViewer, type Evidence, type EvidenceRef } from '../evidence/evidence-viewer.tsx';
import './invoice-review.css';

type Fields = { seller: string; number: string; net: string; tax: string; total: string };
export type ReviewSource = {
  invoiceId: string;
  documentVersion: number;
  face: Fields & { currency: 'CNY' };
  writable: boolean;
  target: EvidenceRef;
  evidence: Omit<Evidence, 'mime' | 'url'>;
  original: Blob;
};
type Props = {
  scope: string;
  workspaceId: string;
  invoiceId: string;
  roles: readonly string[];
  readable: boolean;
  read(signal: AbortSignal): Promise<ReviewSource>;
  submit(input: ReviewRequest, documentVersion: number, key: string): Promise<Response>;
  onClose(): void;
};

// Parse decimal digits directly. Multiplying a fractional number by 100 loses cents.
export function invoiceMinor(value: string) {
  const parts = /^(0|[1-9]\d{0,13})(?:\.(\d{1,2}))?$/.exec(value);
  if (!parts) return null;
  const minor = Number(parts[1] + (parts[2] ?? '').padEnd(2, '0'));
  return Number.isSafeInteger(minor) ? minor : null;
}

export function postInvoiceReview(workspaceId: string, invoiceId: string, csrf: string): Props['submit'] {
  const workspace = encodeURIComponent(OperationKey.parse(workspaceId));
  const invoice = encodeURIComponent(OperationKey.parse(invoiceId));
  return (input, version, key) => fetch('/api/v2/workspaces/' + workspace + '/invoices/' + invoice + '/reviews', {
    method: 'POST', credentials: 'same-origin', redirect: 'error', cache: 'no-store',
    signal: AbortSignal.timeout(15000),
    headers: { 'Content-Type': 'application/json', 'X-Flowmate-CSRF': csrf,
      'If-Match': '"' + version + '"', 'Idempotency-Key': key },
    body: JSON.stringify(reviewRequest.parse(input)),
  });
}

export function InvoiceReview(props: Props) {
  if (!props.readable) return <section className="invoice-review">
    <p role="alert">当前无权查看该原件。</p>
    <button type="button" onClick={props.onClose}>返回列表</button>
  </section>;
  const identity = [props.scope, props.workspaceId, props.invoiceId, props.roles.includes('reviewer')];
  return <Review key={JSON.stringify(identity)} {...props}/>;
}

const labels = { seller: '销售方', number: '发票号码', net: '未税金额', tax: '税额', total: '价税合计' };
const fields = Object.keys(labels) as (keyof Fields)[];
function yuan(minor: number) {
  return '¥' + Math.floor(minor / 100) + '.' + String(minor % 100).padStart(2, '0');
}

function Review({ invoiceId, roles, read, submit, onClose }: Props) {
  const [source, setSource] = useState<ReviewSource & { url: string }>();
  const [draft, setDraft] = useState<Fields>();
  const [version, reload] = useState(0);
  const [notice, setNotice] = useState('');
  const [decision, decide] = useState<ReviewRequest['decision']>('ACCEPT');
  const [reason, explain] = useState('');
  const [confirmed, confirm] = useState(false);
  const [saving, save] = useState(false);
  const [receipt, setReceipt] = useState('');
  const [pending, setPending] = useState<string>();
  const request = useRef<AbortController | null>(null);
  const sending = useRef(false);
  const mismatch = useRef<HTMLDialogElement>(null);
  const readOriginal = useEffectEvent(async (signal: AbortSignal) => read(signal));

  function revoke() {
    request.current?.abort();
    setSource(undefined); setDraft(undefined); confirm(false); explain('');
    setReceipt(''); setPending(undefined); setNotice('当前无权查看该原件。');
  }

  useEffect(() => {
    const controller = new AbortController();
    request.current = controller;
    setSource(undefined); confirm(false);
    window.addEventListener('flowmate:session-change', revoke);
    window.addEventListener('pagehide', revoke);
    let preview: string | undefined;
    const release = () => {
      if (preview) URL.revokeObjectURL(preview);
      preview = undefined;
    };
    controller.signal.addEventListener('abort', release, { once: true });
    void readOriginal(controller.signal).then(async value => {
      if (controller.signal.aborted) return;
      if (value.invoiceId !== invoiceId || !Number.isSafeInteger(value.documentVersion) ||
          value.documentVersion < 1 || value.face.currency !== 'CNY' || !value.original.size ||
          !['application/pdf','image/jpeg','image/png'].includes(value.original.type)) {
        throw Error('invalid source');
      }
      preview = URL.createObjectURL(value.original);
      if (value.original.type.startsWith('image/')) {
        const image = new Image();
        image.src = preview;
        await image.decode();
      }
      if (controller.signal.aborted) return;
      setSource({ ...value, url: preview });
      setDraft(current => current ?? value.face);
      setNotice(version ? '已重新读取原件。请核对差异并重新确认。' : '');
    }).catch(error => {
      release();
      if (controller.signal.aborted) return;
      if (['401','403'].includes(String(error instanceof Error ? error.message : error))) return revoke();
      setNotice('原件缺失、版本不符或格式不可用，请重新读取。');
    });
    return () => {
      controller.abort();
      window.removeEventListener('flowmate:session-change', revoke);
      window.removeEventListener('pagehide', revoke);
    };
  }, [invoiceId, version]);

  if (!source || !draft) return <section className="invoice-review">
    <p role={notice ? 'alert' : 'status'}>{notice || '正在读取原件…'}</p>
    {notice && !request.current?.signal.aborted && <button onClick={() => reload(n => n + 1)}>重新读取</button>}
    <button onClick={onClose}>返回列表</button>
  </section>;
  const canReview = roles.includes('reviewer') && source.writable;
  const locked = !canReview || saving || !!receipt || !!pending;
  const net = invoiceMinor(draft.net), tax = invoiceMinor(draft.tax), total = invoiceMinor(draft.total);
  const balanced = net !== null && tax !== null && total !== null && total > 0 && net + tax === total;
  const changes = fields.filter(field => field === 'seller' || field === 'number'
    ? draft[field].trim() !== source.face[field].trim()
    : invoiceMinor(draft[field]) !== invoiceMinor(source.face[field]));
  const input = reviewRequest.safeParse({ decision, seller: draft.seller.trim(), number: draft.number.trim(),
    amountMinor: total, taxMinor: tax, ...(reason.trim() ? { reason } : {}) });
  const valid = balanced && input.success && (decision === 'RETURN' || !changes.length);
  const originalTotal = invoiceMinor(source.face.total);
  const difference = total !== null && originalTotal !== null ? Math.abs(total - originalTotal) : null;
  const action = decision === 'ACCEPT' ? '确认接受' : '确认退回';

  async function send() {
    const signal = request.current?.signal;
    if (!source || !signal || signal.aborted || sending.current || !canReview || receipt || !confirmed || !valid || !input.success) return;
    const key = pending ?? crypto.randomUUID();
    sending.current = true; save(true); setNotice('');
    try {
      const response = await submit(input.data, source.documentVersion, key);
      if (signal.aborted) return;
      if ([401,403,404].includes(response.status)) return revoke();
      if (response.status === 412) {
        setPending(undefined); confirm(false); setSource(undefined); reload(n => n + 1);
        return;
      }
      if ([409,422].includes(response.status)) {
        setPending(undefined); confirm(false); setNotice('复核未保存，请核对原票与决定。');
        return;
      }
      if (response.status !== 201) throw Error('unconfirmed');
      const result = await response.json();
      if (signal.aborted) return;
      setReceipt(OperationKey.parse(result.reviewId));
      setPending(undefined);
    } catch {
      if (!signal.aborted) {
        setPending(key); setNotice('结果待确认。请使用原请求重试。');
      }
    } finally { sending.current = false; save(false); }
  }

  return <section className="invoice-review" aria-label="票面复核">
    <EvidenceViewer key={source.documentVersion} target={source.target}
      content={{...source.evidence, url:source.url, mime:source.original.type}} onClose={onClose}/>
    <form onSubmit={event => { event.preventDefault(); void send(); }}>
      <span className="review-role">{canReview ? '复核员' : '只读核对'}</span>
      <h2>复核决定</h2>
      <p>票据 {source.face.number} · 原件 v{source.documentVersion}</p>
      <fieldset disabled={locked}>
        {fields.map(field => <label key={field}>{labels[field]}
          <input inputMode={field === 'seller' || field === 'number' ? 'text' : 'decimal'} value={draft[field]}
            onChange={e => { setDraft({ ...draft, [field]: e.target.value }); confirm(false); }}/>
        </label>)}
        {!balanced && <p role="alert">价税合计不一致，请核对金额和税额。</p>}
        {!!changes.length && <div className="invoice-diff">
          <h3>与原票的差异</h3>
          {difference !== null && difference > 0 && <button type="button"
            onClick={() => mismatch.current?.showModal()}>合计差额 {yuan(difference)}</button>}
          {changes.map(field => <p key={field}>{labels[field]}　原票 {source.face[field]} → 当前 {draft[field]}</p>)}
          <button type="button" onClick={() => { setDraft(source.face); confirm(false); }}>恢复原值</button>
        </div>}
        {canReview && <>
          <label>票面决定<select value={decision} onChange={e => {
            decide(e.target.value === 'RETURN' ? 'RETURN' : 'ACCEPT'); confirm(false);
          }}><option value="ACCEPT">接受</option><option value="RETURN">退回</option></select></label>
          <label>原因（选填）<input maxLength={2048} value={reason} onChange={e => { explain(e.target.value); confirm(false); }}/></label>
          <label><input type="checkbox" disabled={!valid} checked={confirmed}
            onChange={e => confirm(e.target.checked)}/>已人工核对当前原件和金额</label>
        </>}
      </fieldset>
      {!canReview && <p>无复核权限。仅可核对原件。</p>}
      {notice && <p role="status">{notice}</p>}
      {receipt && <p role="status">复核已保存 · {receipt}</p>}
      {canReview && !receipt && <button type="submit" disabled={saving || !valid || !confirmed}>
        {pending ? '按原请求重试' : action}
      </button>}
    </form>
    {difference !== null && difference > 0 && total !== null && originalTotal !== null &&
      <dialog ref={mismatch} className="invoice-mismatch" aria-label="价税合计不一致" closedby="any">
        <span>暂不可确认</span>
        <button type="button" aria-label="关闭" onClick={() => mismatch.current?.close()}>×</button>
        <h2>价税合计不一致</h2>
        <p>请修正合计并重新勾选人工核对。修改前的确认已失效。</p>
        <dl>
          <div><dt>当前值</dt><dd>{yuan(total)}</dd></div>
          <div><dt>原件合计</dt><dd>{yuan(originalTotal)}</dd></div>
          <div><dt>差额</dt><dd>{yuan(difference)}</dd></div>
        </dl>
        <footer>
          <button type="button" onClick={() => mismatch.current?.close()}>返回</button>
          <button type="button" disabled={locked} onClick={() => {
            mismatch.current?.close(); setDraft(source.face); confirm(false);
          }}>恢复原值</button>
        </footer>
      </dialog>}
  </section>;
}
