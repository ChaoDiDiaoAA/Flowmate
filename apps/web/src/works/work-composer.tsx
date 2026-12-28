import { memo, useCallback, useEffect, useRef, useState } from 'react';
import type { DocumentRef } from '@flowmate/contracts';
import { WorkProfileSummary, type WorkProfile } from '../work-config/work-profile.tsx';
import './work-composer.css';

type Invoice = DocumentRef & { name: string };
type Props = {
  scope: string; csrf: string; profile: WorkProfile; documents: readonly Invoice[];
  refreshProfile(): void;
};
type Draft = { goal: string; documents: DocumentRef[]; pending?: string; revision: number };
const rowKey = (doc: DocumentRef) => JSON.stringify([doc.id, doc.version]);
const Choice = memo(function Choice({ doc, checked, toggle }: {
  doc: Invoice; checked: boolean; toggle(doc: Invoice): void;
}) {
  return <label><input type="checkbox" checked={checked} onChange={() => toggle(doc)} />
    <span>{doc.name}</span><small>{doc.version}</small></label>;
});

function readDraft(key: string, revision: number): Draft {
  const raw = sessionStorage.getItem(key);
  if (!raw) return { goal: '', documents: [], revision };
  const value = JSON.parse(raw);
  if (typeof value.goal !== 'string' || !Number.isSafeInteger(value.revision)
    || value.pending !== undefined && typeof value.pending !== 'string'
    || !Array.isArray(value.documents) || !value.documents.every((doc: DocumentRef) =>
      doc && Number.isSafeInteger(doc.id) && typeof doc.version === 'string')) throw Error('invalid_draft');
  return value;
}

export function WorkComposer(props: Props) {
  const storageKey = JSON.stringify(['invoice-group', props.scope, props.profile.location, props.profile.personalAgentId]);
  return <GroupForm key={storageKey} {...props} storageKey={storageKey} />;
}

function GroupForm({ profile, csrf, documents, refreshProfile, storageKey }: Props & { storageKey: string }) {
  const [draft, setDraft] = useState<Draft | null>(() => {
    try { return readDraft(storageKey, profile.revision); } catch { return null; }
  });
  const [message, setMessage] = useState('');
  const confirmation = useRef<HTMLDialogElement>(null);
  const [busy, setBusy] = useState(false);
  const [denied, setDenied] = useState(false);
  const active = useRef<AbortController | null>(null);
  const toggle = useCallback((doc: Invoice) => setDraft(old => {
    if (!old || old.pending) return old;
    const next = old.documents.filter(d => d.id !== doc.id);
    if (next.length === old.documents.length) next.push({ id: doc.id, version: doc.version });
    return { ...old, documents: next };
  }), []);
  useEffect(() => {
    const clear = () => {
      active.current?.abort();
      setDenied(true);
      setDraft(null);
      sessionStorage.removeItem(storageKey);
    };
    window.addEventListener('flowmate:session-change', clear);
    return () => { active.current?.abort(); window.removeEventListener('flowmate:session-change', clear); };
  }, [storageKey]);
  if (denied) return <p role="alert">访问权限已变化，请返回工作区。</p>;
  if (!draft) return <p role="alert">无法读取原草稿。请先查询原事项，避免重复创建。</p>;

  const selected = new Set(draft.documents.map(rowKey));
  const visible = documents.filter(doc => selected.has(rowKey(doc)));
  const blocked = visible.length !== selected.size ? '部分发票已不可读或版本变化，请移除失效选择。'
    : !profile.model ? '原模型不可用，请检查助手配置。' : profile.budget <= 0 ? '调用预算不足，请检查助手配置。' : '';
  function save(next: Draft) {
    try { sessionStorage.setItem(storageKey, JSON.stringify(next)); setDraft(next); return true; }
    catch { setMessage('无法保存本次请求，请检查浏览器存储。'); return false; }
  }
  async function send(input: Draft) {
    if (active.current) return;
    const key = input.pending ?? crypto.randomUUID();
    if (!input.pending && !save({ ...input, pending: key })) return;
    const controller = new AbortController();
    active.current = controller;
    setBusy(true);
    setMessage(input.pending ? '正在核对原回执…' : '正在登记…');
    try {
      const response = await fetch(input.pending ? '/api/v1/operations/' + encodeURIComponent(key) : '/api/v1/works', {
        method: input.pending ? 'GET' : 'POST', cache: 'no-store', redirect: 'error',
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(15000)]),
        headers: input.pending ? {} : { 'Content-Type': 'application/json', 'Idempotency-Key': key, 'X-Flowmate-CSRF': csrf },
        body: input.pending ? undefined : JSON.stringify({ personalAgentId: profile.personalAgentId,
          expectedAgentRevision: input.revision, goal: input.goal, documents: input.documents }),
      });
      if (controller.signal.aborted) return;
      if ([401,403].includes(response.status) || !input.pending && response.status === 404) {
        setDenied(true); setDraft(null); sessionStorage.removeItem(storageKey); return;
      }
      const body = await response.json();
      if (controller.signal.aborted) return;
      if (response.status === 412 || response.status === 422) {
        if (!save({ ...input, pending: undefined })) return;
        if (response.status === 412) refreshProfile();
        setMessage(response.status === 412 ? '配置已变化。请核对新配置后再次确认。'
          : body.code === 'budget_exhausted' ? '调用预算不足，请检查助手配置。' : '请检查发票版本和助手配置。');
        return;
      }
      let id = body.workId;
      if (input.pending) {
        const operation = body.operation;
        id = operation?.requestId === key && operation.state === 'committed' ? Number(operation.resourceId) : null;
      }
      if (!response.ok || !Number.isSafeInteger(id) || id <= 0) {
        setMessage(response.status === 409 ? '原请求内容不同，请核对原事项。' : '尚未确认结果，请查询原回执。');
        return;
      }
      sessionStorage.removeItem(storageKey);
      setDraft({ goal: '', documents: [], revision: profile.revision });
      setMessage('事项 W' + id + ' 已登记。执行需要另行授权。');
    } catch { if (!controller.signal.aborted) setMessage('尚未确认结果，请查询原回执。'); }
    finally { if (!controller.signal.aborted) { active.current = null; setBusy(false); } }
  }

  return <form className="work-composer" aria-label="新建事项" onSubmit={event => {
    event.preventDefault();
    if (!draft.pending && !busy && !blocked && selected.size && draft.goal.trim())
      confirmation.current?.showModal();
  }}>
    <header><h2>新建事项</h2><span>已选 {selected.size} 张</span></header>
    <WorkProfileSummary profile={profile} />
    <fieldset disabled={busy || !!draft.pending}>
      <label>事项目标<textarea required maxLength={22000} value={draft.goal}
        onChange={e => setDraft({ ...draft, goal: e.target.value })} /></label>
      <div className="work-actions"><strong>选择已解析发票</strong>
        <button type="button" onClick={() => setDraft({ ...draft, documents: documents.map(({ id, version }) => ({ id, version })) })}>全选</button>
        <button type="button" onClick={() => setDraft({ ...draft, documents: [] })}>清空</button>
      </div>
      <div className="work-choices">{documents.map(doc =>
        <Choice key={rowKey(doc)} doc={doc} toggle={toggle} checked={selected.has(rowKey(doc))} />)}</div>
      {blocked && <p role="alert">{blocked}</p>}
      <p>确认后固定票组。后续新增发票需另建事项。</p>
      <div className="work-actions">
        <button type="button" onClick={() => { if (save(draft)) setMessage('草稿已保存在当前标签页。'); }}>保存事项草稿</button>
        <button type="submit" disabled={!draft.goal.trim() || !selected.size || !!blocked}>确认创建事项</button>
      </div>
    </fieldset>
    <dialog className="group-review" ref={confirmation} aria-labelledby="group-heading">
      <header><strong>批量事项</strong><button type="button" aria-label="关闭窗口" onClick={()=>confirmation.current?.close()}>×</button></header>
      <h2 id="group-heading">新建票据事项</h2>
      <p>核对目标、票组和助手设置。创建后，原事项沿用这一版预算。</p>
      <dl>
        <dt>目标</dt><dd>{draft.goal}</dd>
        <dt>已选票据</dt><dd>{selected.size} 张 · 不重复</dd>
        <dt>模型</dt><dd>{profile.model}</dd>
        <dt>调用预算</dt><dd>{profile.budget} 次</dd>
        <dt>子任务上限</dt><dd>{profile.childLimit} 个</dd>
      </dl>
      <footer>
        <button type="button" onClick={()=>confirmation.current?.close()}>返回修改</button>
        <button type="button" disabled={busy||!!draft.pending||!!blocked||!draft.goal.trim()||!selected.size}
          onClick={()=>{
            confirmation.current?.close();
            void send({ ...draft, revision: profile.revision });
          }}>确认创建</button>
      </footer>
    </dialog>
    {draft.pending && <button type="button" disabled={busy} onClick={() => void send(draft)}>查询原回执</button>}
    <p role="status">{message || (draft.pending ? '原请求待确认。' : '')}</p>
  </form>;
}

export function WorkProgress({ workId, items }: { workId: number; items: readonly {
  itemId: number; state: 'pending' | 'waiting' | 'running' | 'review' | 'disposed'; document: DocumentRef;
}[] }) {
  const [open, setOpen] = useState(false);
  const labels = { pending: '可继续', waiting: '待处理', running: '办理中', review: '待复核', disposed: '已处置' };
  const remaining = items.filter(item => item.state !== 'disposed');
  return <section className="work-composer" aria-label="事项进度">
    <header><h2>事项 W{workId}</h2><span>{items.length - remaining.length} / {items.length} 张已处置</span></header>
    <label><input type="checkbox" checked={open} onChange={event => setOpen(event.target.checked)} />只看未处置</label>
    <p>{remaining.filter(i => i.state === 'pending').length} 张可继续，{remaining.filter(i => i.state === 'waiting').length} 张待处理</p>
    <ol>{(open ? remaining : items).map(i => <li key={i.itemId}>
      <span>发票 {i.document.id} <small>{i.document.version}</small></span>
      <span data-state={i.state}>{labels[i.state]}</span>
    </li>)}</ol>
  </section>;
}
