import { useEffect, useRef, useState } from 'react';
import { MembershipPageSchema, type Membership } from '../../../../packages/contracts/src/identity.ts';

export function refreshSession() {
  window.dispatchEvent(new Event('flowmate:session-change'));
  const channel = new BroadcastChannel('flowmate-session');
  channel.postMessage('refresh');
  channel.close();
}

// The authorized identity callback supplies both values in memory, never as URL parameters.
export async function exchangeAuthorization(grant: string, state: string) {
  const response = await fetch('/api/v1/auth/sessions', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ grant, state }), cache: 'no-store', redirect: 'error',
  });
  if (response.status === 201) refreshSession();
  return response.status;
}

export function MemberSwitcher({ active, csrf }: { active: string; csrf: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const request = useRef<AbortController | null>(null);
  const [items, setItems] = useState<Membership[]>([]);
  const [next, setNext] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState('');
  useEffect(() => () => request.current?.abort(), []);

  async function perform(action: 'read' | 'logout' | 'switch', value?: string) {
    if (busy) return;
    const controller = new AbortController();
    request.current = controller;
    setBusy(true);
    setFailure('');
    if (!value || action !== 'read') { setItems([]); setNext(null); }
    try {
      const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(10000)]);
      const options = { signal, redirect: 'error', cache: 'no-store' } as const;
      if (action === 'read') {
        const url = new URL('/api/v1/me/memberships', location.origin);
        if (value) url.searchParams.set('cursor', value);
        const response = await fetch(url, options);
        if (controller.signal.aborted) return;
        if ([401, 403].includes(response.status)) { refreshSession(); return; }
        if (!response.ok) throw Error('Memberships unavailable');
        const page = MembershipPageSchema.parse(await response.json());
        if (!controller.signal.aborted) {
          setItems(previous => value ? [...previous, ...page.items] : page.items);
          setNext(page.next);
        }
      } else {
        const logout = action === 'logout';
        const response = await fetch(logout ? '/api/v1/auth/session' : '/api/v1/me/organization', {
          ...options, method: logout ? 'DELETE' : 'POST',
          headers: { 'X-Flowmate-CSRF': csrf, 'Content-Type': 'application/json' },
          body: logout ? undefined : JSON.stringify({ organization: value }),
        });
        if (controller.signal.aborted) return;
        if (response.ok || response.status === 401 || response.status === 403) refreshSession();
        else throw Error('Session change unavailable');
      }
    } catch {
      if (!controller.signal.aborted) {
        setItems([]);
        setNext(null);
        setFailure(action === 'read' ? '无法加载组织，请重试。' : '结果未确认，请重新检查登录状态。');
      }
    } finally { if (!controller.signal.aborted) setBusy(false); }
  }
  return <>
    <button onClick={() => { dialog.current?.showModal(); void perform('read'); }}>组织与登录</button>
    <dialog className="fm-confirm commands" ref={dialog} aria-label="组织与登录"
      onCancel={event => { if (busy) event.preventDefault(); }}>
      <h2>组织与登录</h2>
      <p>当前组织 · {active}</p>
      <div>{items.map(item => <button key={item.orgId} disabled={busy || item.orgId === active}
        onClick={() => void perform('switch', item.orgId)}>{item.orgId}</button>)}</div>
      {busy && <p role="status">正在核实…</p>}
      {!busy && !failure && !items.length && <p role="status">没有可切换的组织</p>}
      {next && <button disabled={busy} onClick={() => void perform('read', next)}>更多组织</button>}
      {failure && <><p role="alert">{failure}</p><button onClick={refreshSession}>重新检查</button></>}
      <footer>
        <button disabled={busy} onClick={() => dialog.current?.close()}>关闭</button>
        <button disabled={busy} onClick={() => void perform('logout')}>退出登录</button>
      </footer>
    </dialog>
  </>;
}
