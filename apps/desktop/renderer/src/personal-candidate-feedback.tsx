import { useState } from 'react';
import type { InvoiceWorkFeedback, InvoiceWorkFeedbackApi } from '@flowmate/contracts';

type Target = Parameters<InvoiceWorkFeedbackApi['get']>[0];
export type AssociatedExecution = Extract<InvoiceWorkFeedback['association'], { status: 'associated' }>;

export function PersonalCandidateFeedback({ target, onOpen }: { target: Target; onOpen(execution: AssociatedExecution): void }) {
  const [saved, setSaved] = useState<InvoiceWorkFeedback | null>(), [busy, setBusy] = useState(false), [error, setError] = useState<string | null>(null);
  const association = saved?.association;
  async function read() {
    setBusy(true); setError(null);
    try {
      const result = await window.flowmate.invoiceWorkFeedback.get(target);
      if (result.ok) setSaved(result.data); else setError(result.error.message);
    } catch { setError('无法读取结果反馈。'); }
    finally { setBusy(false); }
  }
  async function submit(helpful: boolean) {
    setBusy(true); setError(null);
    try {
      const result = await window.flowmate.invoiceWorkFeedback.submit({ ...target, helpful });
      if (result.ok) setSaved(result.data); else setError(result.error.message);
    } catch { setError('反馈待确认，请重新打开以检查已保存的评价。'); }
    finally { setBusy(false); }
  }
  return <details onToggle={event => { if (event.currentTarget.open && !busy) void read(); }}>
    <summary>结果反馈</summary>
    {error && <p role="alert">{error}</p>}
    {saved === null && <div className="button-row">
      <button type="button" disabled={busy} onClick={() => void submit(true)}>有帮助</button>
      <button type="button" disabled={busy} onClick={() => void submit(false)}>没有帮助</button>
    </div>}
    {saved && <p>反馈已保存 · {saved.helpful ? '有帮助' : '没有帮助'}{saved.association.status === 'unavailable' && ' · 原处理记录不可用'}</p>}
    {association?.status === 'associated' && <button type="button" onClick={() => onOpen(association)}>查看原处理记录</button>}
  </details>;
}
