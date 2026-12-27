import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import '@flowmate/ui/theme.css';
import './layout/workspace.css';
import { Workspace, Brand } from './layout/workspace.tsx';
import { MemberSwitcher } from './auth/member-switcher';

interface Identity { orgId: string; userId: string; roles: string[]; expiresAt: string; workspaceId?: string; csrf?: string }
type Session = Identity | 'checking' | 'offline' | 'signed-out';

function valid(value: Partial<Identity> | null): value is Identity {
  return typeof value?.userId === 'string' && !!value.userId && typeof value.orgId === 'string' && !!value.orgId &&
    Array.isArray(value.roles) && value.roles.every(role => typeof role === 'string') &&
    typeof value.expiresAt === 'string' && Date.parse(value.expiresAt) > Date.now();
}

function App() {
  const [session, setSession] = useState<Session>('checking');
  const [attempt, retry] = useState(0);
  useEffect(() => {
    let current: AbortController | undefined;
    let expiry: number | undefined;
    function clear() {
      current?.abort();
      window.clearTimeout(expiry);
      setSession('checking');
    }
    async function refresh() {
      clear();
      const controller = new AbortController();
      current = controller;
      try {
        const response = await fetch('/api/v1/me', { cache: 'no-store', credentials: 'same-origin',
          signal: AbortSignal.any([controller.signal, AbortSignal.timeout(10000)]) });
        const identity = response.ok ? await response.json() : null;
        if (controller.signal.aborted) return;
        if (!valid(identity)) {
          setSession(response.status === 401 ? 'signed-out' : 'offline');
          return;
        }
        setSession({ ...identity, workspaceId: response.headers.get('X-Flowmate-Workspace') || undefined, csrf: response.headers.get('X-Flowmate-CSRF') ?? undefined });
        expiry = window.setTimeout(refresh, Math.min(2147483647, Date.parse(identity.expiresAt) - Date.now()));
      } catch { if (!controller.signal.aborted) setSession('offline'); }
    }
    const restore = (event: PageTransitionEvent) => { if (event.persisted) void refresh(); };
    const channel = new BroadcastChannel('flowmate-session');
    channel.onmessage = () => void refresh();
    void refresh();
    window.addEventListener('pagehide', clear);
    window.addEventListener('pageshow', restore);
    window.addEventListener('flowmate:session-change', refresh);
    return () => {
      clear();
      channel.close();
      window.removeEventListener('pagehide', clear);
      window.removeEventListener('pageshow', restore);
      window.removeEventListener('flowmate:session-change', refresh);
    };
  }, [attempt]);

  if (typeof session !== 'string') {
    const scope = JSON.stringify([session.orgId, session.userId]);
    return <Workspace key={scope} workspaceId={session.workspaceId} scope={scope} roles={session.roles} csrf={session.csrf}
      account={session.csrf && <MemberSwitcher active={session.orgId} csrf={session.csrf} />} />;
  }
  return <main className="session"><Brand />
    <h1 aria-live="polite">{{ checking: '正在检查登录状态…', 'signed-out': '请先登录', offline: '暂时无法连接工作区' }[session]}</h1>
    {session !== 'checking' && <>
      <p>{session === 'signed-out' ? '请在组织入口完成登录，然后重新检查。' : '未能读取账号权限。请检查服务连接后重试。'}</p>
      <button onClick={() => retry(value => value + 1)}>重新检查</button>
    </>}
  </main>;
}

createRoot(document.getElementById('root')!).render(<App />);
