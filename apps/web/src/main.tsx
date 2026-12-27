import { useEffect, useState } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import '@flowmate/ui/theme.css';
import './layout/workspace.css';
import { Workspace, Brand } from './layout/workspace.tsx';
import { IdentitySchema, type Identity } from '../../../packages/contracts/src/identity.ts';

type Session = (Identity & { workspaceId?: string; csrf?: string }) | 'checking' | 'offline' | 'restricted';

function App() {
  const [session, setSession] = useState<Session>('checking');
  const [attempt, retry] = useState(0);
  useEffect(() => {
    let current: AbortController | undefined;
    let expiry: number | undefined;
    let authorized = false;
    function clear() {
      current?.abort();
      window.clearTimeout(expiry);
      document.title = 'Flowmate';
      setSession('checking');
    }
    async function refresh() {
      clear();
      const controller = new AbortController();
      current = controller;
      try {
        const read = () => fetch('/api/v1/me', { cache: 'no-store', credentials: 'same-origin', redirect: 'error',
          signal: AbortSignal.any([controller.signal, AbortSignal.timeout(10000)]) });
        let response = await read();
        // A concurrent session rotation can invalidate the previous cookie.
        if (authorized && response.status === 401 && !controller.signal.aborted) response = await read();
        const identity = response.ok ? IdentitySchema.parse(await response.json()) : null;
        if (controller.signal.aborted) return;
        if (!identity || Date.parse(identity.expiresAt) <= Date.now()) {
          const denied = !!identity || response.status === 401 || response.status === 403;
          if (authorized && denied) channel.postMessage('refresh');
          authorized = false;
          setSession(denied ? 'restricted' : 'offline');
          return;
        }
        authorized = true;
        setSession({ ...identity, workspaceId: response.headers.get('X-Flowmate-Workspace') || undefined, csrf: response.headers.get('X-Flowmate-CSRF') ?? undefined });
        expiry = window.setTimeout(refresh, Math.min(2147483647, Date.parse(identity.expiresAt) - Date.now()));
      } catch { if (!controller.signal.aborted) setSession('offline'); }
    }
    // Remove private content before the browser freezes the document.
    const hide = () => flushSync(clear);
    const restore = (event: PageTransitionEvent) => { if (event.persisted) void refresh(); };
    const resume = () => { if (!document.hidden) void refresh(); };
    const channel = new BroadcastChannel('flowmate-session');
    channel.onmessage = () => void refresh();
    void refresh();
    window.addEventListener('pagehide', hide);
    document.addEventListener('visibilitychange', resume);
    window.addEventListener('pageshow', restore);
    window.addEventListener('flowmate:session-change', refresh);
    return () => {
      clear();
      channel.close();
      window.removeEventListener('pagehide', hide);
      document.removeEventListener('visibilitychange', resume);
      window.removeEventListener('pageshow', restore);
      window.removeEventListener('flowmate:session-change', refresh);
    };
  }, [attempt]);

  if (typeof session !== 'string') {
    const scope = JSON.stringify([session.orgId, session.userId]);
    return <Workspace key={scope} workspaceId={session.workspaceId} scope={scope} roles={session.roles} csrf={session.csrf} />;
  }
  return <main className="session"><Brand />
    <h1 aria-live="polite">{{ checking: '正在检查工作区权限…', restricted: '工作区访问受限', offline: '暂时无法连接工作区' }[session]}</h1>
    {session !== 'checking' && <>
      <p>{session === 'restricted' ? '当前没有访问权限。权限恢复后可重新检查。' : '请检查服务连接后重试。'}</p>
      <button onClick={() => retry(value => value + 1)}>重新检查</button>
    </>}
  </main>;
}

createRoot(document.getElementById('root')!).render(<App />);
