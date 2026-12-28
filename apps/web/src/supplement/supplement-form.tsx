import { useEffect, useRef, useState } from 'react';
import { z } from 'zod';
import { InvoiceWorkAttemptReferenceSchema, InvoiceWorkSupplementReceiptSchema } from '../../../../packages/contracts/src/personal-agent.ts';
import { OperationKey } from '../../../../packages/contracts/src/operation-envelope.ts';
import type { DocumentRef } from '../../../../packages/contracts/src/invoice.ts';
import { SupplementEditor, type SupplementDraft } from '../../../../packages/ui/src/supplement/supplement-editor.tsx';

// Web receipts omit internal reasons, todo IDs and admission metadata.
const receipt = InvoiceWorkSupplementReceiptSchema.innerType().extend({
  execution: z.union([
    z.object({ kind:z.literal('waiting'), authorizationAccepted:z.literal(false), attempt:InvoiceWorkAttemptReferenceSchema.nullable() }),
    z.object({ kind:z.literal('pending-boundary'), authorizationAccepted:z.literal(true), attempt:InvoiceWorkAttemptReferenceSchema }),
  ]),
});

type Props = { scope: string; csrf: string; todo: { workId: number; itemId: number; todoId: number; revision: number };
  materials: readonly DocumentRef[]; readOnly?: boolean; onSaved?(revision:number):void; refresh(): void };

export function SupplementForm(props: Props) {
  const { workId,itemId,todoId } = props.todo;
  const storage = JSON.stringify(['supplement',props.scope,workId,itemId,todoId]);
  return <Form key={storage} {...props} storage={storage} />;
}

function Form({ storage, csrf, todo, materials, readOnly, refresh, onSaved }: Props & { storage: string }) {
  const { workId,itemId,todoId,revision } = todo;
  const [draft,setDraft] = useState<SupplementDraft>({ text:'', materials:[] });
  const [pending,setPending] = useState<string | null>(() => {
    try { return sessionStorage.getItem(storage); } catch { return ''; }
  });
  const [lookup,setLookup] = useState('');
  const [message,setMessage] = useState('');
  const [saved,setSaved] = useState(false);
  const [denied,setDenied] = useState(false);
  const [busy,setBusy] = useState(false);
  const active = useRef<AbortController | null>(null);
  useEffect(() => {
    const clear = () => {
      active.current?.abort(); setDenied(true); setPending(null); setLookup(''); setDraft({ text:'', materials:[] });
    };
    window.addEventListener('flowmate:session-change',clear);
    return () => { active.current?.abort(); window.removeEventListener('flowmate:session-change',clear); };
  }, []);
  async function transfer(query: boolean) {
    if (active.current || denied || !query && (pending !== null || readOnly || saved)) return;
    const key = query ? pending || lookup.trim() : crypto.randomUUID();
    if (!OperationKey.safeParse(key).success) { setMessage('请核对原请求号。'); return; }
    if (!query) {
      if (draft.materials.some(m => !materials.some(d => m.id === d.id && m.version === d.version))) {
        setMessage('材料版本已变化，请重新选择。'); setDraft({ ...draft,materials:[] }); return;
      }
      try { sessionStorage.setItem(storage,key); } catch { setMessage('无法保留请求号，本次未提交。'); return; }
      setPending(key);
    }
    const controller = new AbortController();
    active.current = controller; setBusy(true); setMessage(query ? '正在查询原回执…' : '正在保存补件…');
    try {
      const path = query ? 'operations/' + encodeURIComponent(key) + '?operation=supplement'
        : 'items/' + itemId + '/todos/' + todoId + '/supplements';
      const response = await fetch('/api/v1/works/' + workId + '/' + path, {
        method: query ? 'GET' : 'POST', cache:'no-store', redirect:'error',
        signal:AbortSignal.any([controller.signal,AbortSignal.timeout(15000)]),
        headers: query ? {} : { 'If-Match':'"' + revision + '"', 'Content-Type':'application/json',
          'Idempotency-Key':key, 'X-Flowmate-CSRF':csrf },
        body: query ? undefined : JSON.stringify(draft),
      });
      if (controller.signal.aborted) return;
      if ([401,403,404].includes(response.status)) {
        setDenied(true); setDraft({ text:'',materials:[] }); setLookup('');
        window.dispatchEvent(new Event('flowmate:assignments-changed'));
        return;
      }
      if (!query && [409,412,422].includes(response.status)) {
        sessionStorage.removeItem(storage); setPending(null);
        if (response.status === 412) { setMessage('待办版本已变化，已保留输入，请刷新后核对。'); refresh(); }
        else setMessage(response.status === 409 ? '请求号与原内容冲突，请核对回执。' : '请检查说明和材料版本。');
        return;
      }
      if (!response.ok) throw Error('unconfirmed');
      const result = await response.json();
      if (controller.signal.aborted) return;
      const value = receipt.parse(query ? result.receipt : result);
      if (value.workId !== workId || value.itemId !== itemId || value.todoId !== todoId || value.requestId !== key)
        throw Error('different_target');
      if (pending || !query) sessionStorage.removeItem(storage);
      if(pending||!query)onSaved?.(value.revision);
      setPending(null); setLookup(key); setSaved(true); setDraft({ text:'',materials:[] });
      const state = value.execution.kind === 'pending-boundary' ? '等待原尝试在安全边界读取。' : '未启动新尝试。';
      setMessage('已保存补件 ' + value.inputId + ' · 修订 ' + value.revision + '。' + state);
    } catch {
      if (!controller.signal.aborted) setMessage('尚未查到保存结果，请按原请求号查询。');
    } finally { if (!controller.signal.aborted) { active.current = null; setBusy(false); } }
  }
  if (denied) return <p role="alert">已无法查看此待办，请返回清单。</p>;
  return <section className="supplement-panel" aria-label="补件回执">
    <h2>待办 {todoId} · 补充材料</h2>
    {!readOnly && pending === null && !saved && <SupplementEditor value={draft} change={setDraft}
      busy={busy} documents={materials} submit={() => void transfer(false)} />}
    <p role="status">{message || (pending ? '上次提交结果待查。' : '')}</p>
    {pending ? <p>原请求号<code>{pending}</code></p> :
      <label>原请求号<input type="text" value={lookup} disabled={busy} onChange={e => setLookup(e.target.value)} /></label>}
    <button type="button" disabled={busy || !pending && !lookup.trim()} onClick={() => void transfer(true)}>查询原回执</button>
  </section>;
}
