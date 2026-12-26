import { useEffect, useRef, useState } from 'react';
import './material-intake.css';

type Material = { document: { id: number; version: string }; name: string; state: 'ready' | 'failed' | 'pending' };
type Props = { csrf: string; todoId?: number; surface: 'b' | 'c' | 'mobile' };
const status = { ready: '已解析', failed: '解析失败', pending: '解析中' };
const endpoint = '/api/v1/documents';

export function MaterialIntake(props: Props) {
  return <MaterialQueue key={JSON.stringify([props.surface, props.todoId, props.csrf])} {...props} />;
}

function MaterialQueue({ csrf, todoId, surface }: Props) {
  const [items, setItems] = useState<Material[]>([]);
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [next, setNext] = useState<string | null>(null);
  const current = useRef<AbortController | null>(null);
  const lifetime = useRef(new AbortController());
  useEffect(() => {
    lifetime.current = new AbortController();
    return () => lifetime.current.abort();
  }, []);
  const retry = useRef(new Map<string, { url: string; method: string; file?: File }>());
  const finance = surface === 'b';

  async function reload(cursor?: string) {
    current.current?.abort();
    const controller = new AbortController();
    current.current = controller;
    const params = new URLSearchParams({ limit: '20', q: query });
    if (cursor) params.set('cursor', cursor);
    try {
      const response = await fetch(endpoint + '?' + params, { signal: controller.signal });
      if (!response.ok) throw Error();
      const result = await response.json() as { items: Material[]; next: string | null };
      if (!controller.signal.aborted) {
        setItems(previous => cursor ? previous.concat(result.items) : result.items);
        setNext(result.next);
      }
    } catch {
      if (!controller.signal.aborted) setNotice('资料列表暂时不可用，请刷新。');
    }
  }

  useEffect(() => {
    const timer = setTimeout(() => { void reload(); }, 160);
    return () => { clearTimeout(timer); current.current?.abort(); };
  }, [query, csrf, todoId]);

  async function submit(id: string, request: { url: string; method: string; file?: File }) {
    const headers: Record<string, string> = { 'X-Flowmate-CSRF': csrf, 'Idempotency-Key': id };
    if (request.method === 'DELETE') headers['If-Match'] = '"1"';
    let body: FormData | undefined;
    if (request.file) {
      body = new FormData();
      body.set('file', request.file);
      if (todoId !== undefined) body.set('todoId', String(todoId));
    }
    try {
      const result = await fetch(request.url, { method: request.method, headers, body, signal: lifetime.current.signal });
      if (!result.ok) throw Error();
      retry.current.delete(id);
    } catch { retry.current.set(id, request); }
  }

  async function run(actions: [string, { url: string; method: string; file?: File }][]) {
    if (!actions.length || busy) return;
    setBusy(true);
    setNotice('');
    for (const [id, request] of actions) {
      if (lifetime.current.signal.aborted) return;
      await submit(id, request);
    }
    if (lifetime.current.signal.aborted) return;
    const failures = [...retry.current.values()].map(request => request.file?.name ?? '资料操作');
    setNotice(failures.length ? '请核对后重试：' + failures.join('、') : '已更新资料列表。');
    await reload();
    setBusy(false);
  }

  return <section className="material-intake" aria-busy={busy}>
    <header><div><h2>{finance ? '原件与解析资料' : '补充材料'}</h2>
      <p>{finance ? '按原件版本查看解析结果' : todoId ? '待办 ' + todoId : '请先选择本人待办'}</p></div>
      <label className="material-picker">{surface === 'mobile' ? '拍照 / 上传' : '上传原件'}
        <input type="file" disabled={busy || (!finance && !todoId)} multiple={finance}
          accept="application/pdf,image/png,image/jpeg,text/markdown,.md"
          capture={surface === 'mobile' ? 'environment' : undefined}
          onChange={event => {
            const files = Array.from(event.currentTarget.files ?? []);
            event.currentTarget.value = '';
            void run(files.map(file => [crypto.randomUUID(), { url: endpoint, method: 'POST', file }]));
          }} />
      </label>
    </header>
    <input type="search" disabled={busy} aria-label="搜索资料" placeholder="搜索资料" value={query} onChange={event => setQuery(event.target.value)} />
    <div role="status">{busy ? '正在处理…' : notice}</div>
    {!!retry.current.size && <button disabled={busy} onClick={() => void run([...retry.current])}>重试未确认项</button>}
    <ul>{items.map(({ document: doc, name, state }) => <li key={doc.version}>
      <div><strong>{name}</strong><small>原件 {doc.id} · {doc.version}</small></div>
      <span data-state={state}>{status[state]}</span>
      {state === 'failed' && <button disabled={busy} onClick={() => void run([[crypto.randomUUID(), {
        url: endpoint + '/' + doc.id + '/versions/' + encodeURIComponent(doc.version) + '/parse', method: 'POST'
      }]])}>重试解析</button>}
      {finance && <button disabled={busy} onClick={() => void run([[crypto.randomUUID(), {
        url: '/api/v1/ledger/documents/' + doc.id, method: 'DELETE'
      }]])}>移出台账</button>}
    </li>)}</ul>
    {!items.length && !busy && <p>暂无匹配的资料</p>}
    {next && <button disabled={busy} onClick={() => void reload(next)}>加载更多</button>}
  </section>;
}
