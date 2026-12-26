import { memo, useEffect, useRef, useState } from 'react';
import { CandidateReceiptSchema, SessionInputAcceptedSchema, type DocumentRef, type SessionInputAccepted } from '@flowmate/contracts';
import { observeOperation } from '../transport/operation.ts';
import './invoice-check.css';

type CheckResult = { runId: number; document: DocumentRef; answer: string; save?: { callId: string; status: 'succeeded' | 'cancelled' | 'failed'; receipt?: unknown } };
type Props = {
  jobId: number; document: DocumentRef; finance: boolean; csrf: string; scope: string;
  readResult(admission: SessionInputAccepted, signal: AbortSignal): Promise<CheckResult | null>
};

export const InvoiceCheck = memo(function InvoiceCheck(props: Props) {
  return <CheckForm key={JSON.stringify([props.scope, props.jobId, props.document.id, props.document.version, props.finance])} {...props} />;
});

function CheckForm({ jobId, document: doc, finance, csrf, readResult }: Props) {
  const [question, setQuestion] = useState('');
  const [notice, setNotice] = useState('');
  const [answer, setAnswer] = useState('');
  const [busy, setBusy] = useState(false);
  const controller = useRef<AbortController | null>(null);
  const unresolved = useRef<{ key: string; body: string } | null>(null);
  const observer = useRef<(() => void) | null>(null);
  useEffect(() => {
    function clear() { controller.current?.abort(); observer.current?.(); unresolved.current = null; setAnswer(''); setQuestion(''); setNotice(''); setBusy(false) }
    window.addEventListener('flowmate:session-change', clear);
    return () => { window.removeEventListener('flowmate:session-change', clear); controller.current?.abort(); observer.current?.() };
  }, []);
  async function submit(mode: 'answer' | 'save-candidate') {
    if (busy || !question.trim() || mode === 'save-candidate' && !finance) return;
    const body = JSON.stringify({ document: doc, goalMode: mode, question });
    const key = unresolved.current?.body === body ? unresolved.current.key : crypto.randomUUID();
    unresolved.current = { key, body };
    controller.current?.abort(); observer.current?.();
    const pending = new AbortController();
    controller.current = pending;
    setBusy(true); setAnswer(''); setNotice('正在提交…');
    let admitted = false;
    try {
      const response = await fetch('/api/v1/jobs/' + jobId + '/checks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Flowmate-CSRF': csrf, 'Idempotency-Key': key },
        body, signal: AbortSignal.any([pending.signal, AbortSignal.timeout(15000)])
      });
      if (pending.signal.aborted) return;
      if (response.status >= 400 && response.status < 500) { unresolved.current = null; setNotice('请求未受理，请核对原件版本和权限。'); return; }
      if (response.status !== 202) throw Error();
      const input = SessionInputAcceptedSchema.parse(await response.json());
      if (pending.signal.aborted) return;
      admitted = true;
      setNotice('已受理，正在核对结果。');
      const result = await readResult(input, pending.signal);
      if (pending.signal.aborted) return;
      if (!result || result.runId !== input.runId || result.document.id !== doc.id || result.document.version !== doc.version) throw Error();
      setAnswer(result.answer);
      if (mode === 'answer') { setNotice('仅问答，未保存候选。'); unresolved.current = null; return; }
      if (result.save?.status === 'failed' || result.save?.status === 'cancelled') {
        setNotice('保存未完成，请核对调用记录。'); unresolved.current = null; return;
      }
      const parsed = CandidateReceiptSchema.safeParse(result.save?.receipt);
      if (!result.save?.callId || result.save.status !== 'succeeded' || !parsed.success || parsed.data.jobId !== jobId) throw Error();
      setNotice('已保存候选 ' + parsed.data.candidateId + '，待人工复核。');
      unresolved.current = null;
    } catch {
      if (pending.signal.aborted) return;
      setNotice(admitted ? '已受理，结果待核对。' : '提交结果待核对。');
      if (!admitted) observer.current = observeOperation(key, op => {
        if (pending.signal.aborted) return;
        if (op?.state === 'committed') setNotice('已受理，结果待核对。');
        if (op?.state === 'rejected') setNotice('请求未受理。');
      });
    } finally { if (!pending.signal.aborted) setBusy(false) }
  }
  return <section className="invoice-check" aria-label="单票核查">
    <h2>单票核查</h2><p>原件 {doc.id} · {doc.version}</p>
    <label>核查问题<textarea value={question} onChange={event => setQuestion(event.target.value)} disabled={busy} placeholder="例如，复算价税合计并核对销售方税号" /></label>
    <div><button disabled={busy || !question.trim()} onClick={() => void submit('answer')}>仅提问</button>
      {finance && <button disabled={busy || !question.trim()} onClick={() => void submit('save-candidate')}>核查并保存候选</button>}</div>
    <p role="status">{notice}</p>
    {answer && <article><h3>核查答复</h3><p>{answer}</p></article>}
  </section>;
}
