import { useId, useRef, useState, type ReactNode } from 'react';

export function ConfirmAction({
  label, children, disabled, disabledReason, loading, loadingLabel = '正在处理…',
  variant = 'primary', selected, surface, theme, onConfirm,
}: {
  label: string;
  children: ReactNode;
  variant?: 'primary' | 'secondary';
  surface?: 'desktop' | 'b' | 'c' | 'mobile';
  theme?: 'light' | 'dark' | 'system';
  selected?: boolean;
  disabled?: boolean;
  disabledReason?: string;
  loading?: boolean;
  loadingLabel?: string;
  onConfirm: () => unknown;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const title = useId();
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);
  const busy = pending || loading;
  const blocked = disabled || busy;
  const reason = disabled ? disabledReason || '当前操作不可用' : undefined;
  const appearance = { 'data-action-surface': surface, 'data-theme': theme };

  async function confirm() {
    if (!dialog.current?.open || blocked) return;
    // Close synchronously so a second input cannot confirm the same dialog.
    dialog.current.close();
    setPending(true);
    try { await onConfirm(); }
    catch { setFailed(true); }
    finally { setPending(false); }
  }

  return <>
    <button type="button" className="fm-action" ref={trigger} {...appearance} data-variant={variant}
      disabled={blocked} aria-busy={busy} aria-pressed={selected} aria-description={reason} title={reason}
      aria-haspopup="dialog" onClick={() => { setFailed(false); dialog.current?.showModal(); }}>
      {busy ? loadingLabel : label}
    </button>
    {failed && <span className="fm-action-error" {...appearance} role="alert">操作结果未确认，请先核对原记录。</span>}
    <dialog className="fm-confirm" ref={dialog} {...appearance} aria-labelledby={title}
      onClose={() => { if (trigger.current?.isConnected) trigger.current.focus(); }}>
      <h2 id={title}>{label}</h2>
      {children}
      <footer>
        <button type="button" className="fm-action" data-variant="secondary" onClick={() => dialog.current?.close()}>取消</button>
        <button type="button" className="fm-action" data-variant="primary" disabled={blocked}
          aria-description={reason} onClick={confirm}>确认</button>
      </footer>
    </dialog>
  </>;
}
