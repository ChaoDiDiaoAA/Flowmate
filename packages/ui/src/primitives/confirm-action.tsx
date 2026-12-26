import { useId, useRef, type ReactNode } from 'react';

export function ConfirmAction({ label, children, disabled, onConfirm }: {
  label: string; children: ReactNode; disabled?: boolean; onConfirm: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const title = useId();
  return <>
    <button type="button" ref={trigger} disabled={disabled} onClick={() => dialog.current?.showModal()}>{label}</button>
    <dialog className="fm-confirm" ref={dialog} aria-labelledby={title}
      onClose={() => { if (trigger.current?.isConnected) trigger.current.focus(); }}>
      <h2 id={title}>{label}</h2>
      {children}
      <footer>
        <button type="button" onClick={() => dialog.current?.close()}>取消</button>
        <button type="button" disabled={disabled} onClick={() => {
          if (!dialog.current?.open || disabled) return;
          dialog.current.close();
          onConfirm();
        }}>确认</button>
      </footer>
    </dialog>
  </>;
}
