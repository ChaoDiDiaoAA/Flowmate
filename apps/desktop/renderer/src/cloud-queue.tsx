import { useEffect, useRef, useState } from 'react';
import { matchesCloudQueueReceipt, CloudQueueControlSchema, CloudQueueReceiptSchema, CloudQueueViewSchema,
  type CloudDesktopUserCommand, type CloudQueueControl, type CloudQueueOwner, type CloudQueueView } from '@flowmate/contracts';
import { clearCloudQueueControl, readCloudQueueControl, saveCloudQueueControl } from './cloud-queue-state.ts';

export function CloudQueuePanel(props: { workspaceId: string; owner: CloudQueueOwner | null; refreshSignal: number; onChanged(): void }) {
  return <QueueEditor key={props.workspaceId} {...props} />;
}

function QueueEditor(props: Parameters<typeof CloudQueuePanel>[0]) {
  const [initial] = useState(() => readCloudQueueControl(localStorage, props.workspaceId));
  const [pending, setPending] = useState<CloudQueueControl | null>(initial.ok ? initial.data : null), pendingRef = useRef(pending);
  const [queue, setQueue] = useState<CloudQueueView | null>(null), [edits, setEdits] = useState<Record<number, { base: string; text: string }>>({});
  const [instruction, setInstruction] = useState('');
  const [error, setError] = useState<string | null>(initial.ok ? null : initial.error.message), [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false), [retryReady, setRetryReady] = useState(false), active = useRef(false), generation = useRef(0);
  const owner = props.owner;
  const ownerRef = useRef(owner), loadedOwner = useRef<string | null>(null), displayedOwner = useRef<string | null>(null);
  const instructions = useRef(new Map<string, string>());
  const ownerKey = (value: CloudQueueOwner) => JSON.stringify([value.workId, value.sessionId, value.attemptId, value.itemId ?? null]);
  useEffect(() => { ownerRef.current = owner; }, [owner?.workId, owner?.sessionId, owner?.attemptId, owner?.itemId]);
  async function request(command: CloudDesktopUserCommand) {
    const result = await window.flowmate.cloudDesktop.request({ workspaceId: props.workspaceId, command });
    if (!result.ok) throw Error(result.error.message); return result.data;
  }
  async function load(target: CloudQueueOwner, token = generation.current) {
    const view = CloudQueueViewSchema.parse(await request({ type: 'cloud_queue_read', input: target }));
    if (token !== generation.current) return;
    if (view.workId !== target.workId || view.sessionId !== target.sessionId || view.attemptId !== target.attemptId || view.itemId !== target.itemId)
      throw Error('此队列属于另一张发票。');
    const key = ownerKey(target), sameOwner = loadedOwner.current === key;
    loadedOwner.current = key; setQueue(view);
    setEdits(previous => Object.fromEntries(view.items.map(item => {
      const saved = sameOwner ? previous[item.submissionId] : undefined;
      return [item.submissionId, saved && saved.text !== saved.base ? saved : { base: item.content, text: item.content }];
    })));
  }
  useEffect(() => {
    const token = ++generation.current, key = owner ? ownerKey(owner) : null;
    if (displayedOwner.current !== key) { displayedOwner.current = key; setQueue(null); setEdits({}); setInstruction(key ? instructions.current.get(key) ?? '' : ''); }
    if (owner) void load(owner, token).catch(cause => { if (token === generation.current) setError(cause instanceof Error ? cause.message : '云端队列暂不可用。'); });
    return () => { generation.current++; };
  }, [props.workspaceId, owner?.workId, owner?.sessionId, owner?.attemptId, owner?.itemId, props.refreshSignal]);
  async function run(action: () => Promise<void>) {
    if (active.current) return; active.current = true; setBusy(true); setError(null); setMessage(null);
    try { await action(); } catch (cause) { setError(cause instanceof Error ? cause.message : '原队列操作待确认。'); }
    finally { active.current = false; setBusy(false); }
  }
  async function received(raw: unknown, original: CloudQueueControl) {
    const receipt = CloudQueueReceiptSchema.parse(raw);
    if (!matchesCloudQueueReceipt(original, receipt)) throw Error('回执与原队列操作不符。');
    const saved = readCloudQueueControl(localStorage, props.workspaceId);
    if (!saved.ok || saved.data?.controlRequestId !== original.controlRequestId) throw Error('本机待确认的操作已变化，请重新连接。');
    if (!clearCloudQueueControl(localStorage, props.workspaceId)) throw Error('无法清除本机保存的原队列请求。');
    pendingRef.current = null; setPending(null); setRetryReady(false);
    if (receipt.status === 'applied' && original.action.kind === 'enqueue' && instructions.current.get(ownerKey(original)) === original.action.content) {
      instructions.current.delete(ownerKey(original));
      if (ownerRef.current && ownerKey(ownerRef.current) === ownerKey(original)) setInstruction('');
    }
    if (receipt.status === 'applied' && original.action.kind === 'edit' && ownerRef.current?.workId === original.workId
      && ownerRef.current.sessionId === original.sessionId && ownerRef.current.attemptId === original.attemptId && ownerRef.current.itemId === original.itemId) {
      const action = original.action;
      setEdits(previous => previous[action.submissionId]?.text === action.content ? { ...previous,
        [action.submissionId]: { base: action.content, text: action.content } } : previous);
    }
    setMessage(receipt.status === 'applied' ? '已确认原队列操作。' : '处理前队列已有变化，请核对当前内容。');
    props.onChanged(); if (ownerRef.current) await load(ownerRef.current);
  }
  async function apply(action: CloudQueueControl['action']) {
    if (!initial.ok || !owner || !queue || ownerKey(queue) !== ownerKey(owner) || pendingRef.current) return;
    if ((action.kind === 'enqueue' || action.kind === 'edit') && new TextEncoder().encode(action.content).byteLength > 22_000)
      throw Error('单条指令不能超过 22,000 个 UTF-8 字节。');
    const control = CloudQueueControlSchema.parse({ ...owner, controlRequestId: crypto.randomUUID(), expectedVersion: queue.version, action });
    if (!saveCloudQueueControl(localStorage, props.workspaceId, control)) throw Error('无法保存原队列请求，未提交任何操作。');
    pendingRef.current = control; setPending(control); setRetryReady(false);
    await received(await request({ type: 'cloud_queue_control', input: control }), control);
  }
  async function recover(retry = false) {
    const original = pendingRef.current; if (!original) return;
    const token = generation.current;
    const receipt = await request({ type: 'cloud_queue_query_control', input: { workId: original.workId, sessionId: original.sessionId,
      ...(original.itemId === undefined ? {} : { itemId: original.itemId }), attemptId: original.attemptId, controlRequestId: original.controlRequestId } });
    if (receipt !== null) { await received(receipt, original); return; }
    if (token !== generation.current || !ownerRef.current || ownerKey(original) !== ownerKey(ownerRef.current)) {
      setRetryReady(false); setMessage('请回到原事项和尝试，重新核对队列。'); return;
    }
    const saved = readCloudQueueControl(localStorage, props.workspaceId);
    if (!saved.ok || saved.data?.controlRequestId !== original.controlRequestId) {
      setRetryReady(false); throw Error('原队列操作已变化，请重新读取。');
    }
    setRetryReady(true); setMessage('没有找到回执，原操作仍可查询。');
    if (retry) await received(await request({ type: 'cloud_queue_control', input: original }), original);
  }
  function move(index: number, direction: -1 | 1) {
    if (!queue) return; const target = index + direction; if (target < 0 || target >= queue.items.length) return;
    const ids = queue.items.map(item => item.submissionId); [ids[index], ids[target]] = [ids[target]!, ids[index]!];
    void run(() => apply({ kind: 'reorder', submissionIds: ids }));
  }
  return <section className="panel" aria-label="自托管处理队列"><h2>自托管处理队列</h2>
    {error && <p role="alert">{error}</p>}{message && <p role="status">{message}</p>}
    {!initial.ok && <p>无法确认已保存的队列操作，原请求仍保留。</p>}
    {pending && <div className="notice"><p>原队列操作待确认。事项 W{pending.workId} · 尝试 {pending.attemptId}</p>
      <button type="button" disabled={busy} onClick={() => void run(() => recover())}>检查队列操作回执</button>
      {retryReady && owner && ownerKey(pending) === ownerKey(owner) && <button type="button" disabled={busy} onClick={() => void run(() => recover(true))}>重试原队列操作</button>}</div>}
    {owner && !queue && !error && <p role="status">正在读取原生队列…</p>}
    {!owner ? <p>请先选择有执行记录的自托管事项和发票。</p> : <>
      <button type="button" disabled={busy} onClick={() => void run(() => load(owner))}>刷新云端队列</button>
      {queue && <><p>有 {queue.items.length} 条待处理指令</p>
        {queue.items.length >= 100 && <p role="status">队列已满，处理或取消指令后可继续添加。</p>}
        {queue.activePhaseRequestId && <div><label className="field"><span>新增云端指令</span><textarea maxLength={22000}
          value={instruction} disabled={busy || !!pending || !initial.ok} onChange={event => {
            instructions.current.set(ownerKey(owner), event.target.value); setInstruction(event.target.value);
          }} /></label>
          <p>指令只用于当前发票和已有授权范围。</p><div className="button-row">
            <button type="button" disabled={busy || !!pending || !initial.ok || queue.items.length >= 100 || !instruction.trim()} onClick={() => void run(() => apply({ kind: 'enqueue',
              phaseRequestId: queue.activePhaseRequestId!, mode: 'steer', content: instruction }))}>发送调整指令</button>
            <button type="button" disabled={busy || !!pending || !initial.ok || queue.items.length >= 100 || !instruction.trim()} onClick={() => void run(() => apply({ kind: 'enqueue',
              phaseRequestId: queue.activePhaseRequestId!, mode: 'followUp', content: instruction }))}>发送补充指令</button></div></div>}
        {queue.items.map((item, index) => { const edit = edits[item.submissionId] ?? { base: item.content, text: item.content };
          const stale = edit.base !== item.content;
          return <article key={item.submissionId}><h3>第 {index + 1} 条指令 · {item.mode === 'steer' ? '调整当前处理' : '后续补充'}</h3>
          <label className="field"><span>待处理指令</span><textarea maxLength={22000} disabled={busy || !!pending || !initial.ok}
            value={edit.text} onChange={event => { const text = event.target.value;
              setEdits(previous => ({ ...previous, [item.submissionId]: { base: previous[item.submissionId]?.base ?? item.content, text } })); }} /></label>
          {stale && <div className="notice"><p>队列中的指令已变化，未发送的编辑仍保留。</p><p>当前待处理指令： {item.content}</p>
            <button type="button" disabled={busy || !!pending} onClick={() => setEdits(previous => ({ ...previous,
              [item.submissionId]: { base: item.content, text: item.content } }))}>使用当前指令</button></div>}
          <div className="button-row"><button type="button" disabled={busy || !!pending || !initial.ok || stale || !edit.text.trim() || edit.text === item.content}
            onClick={() => void run(() => apply({ kind: 'edit', submissionId: item.submissionId, content: edit.text }))}>保存指令修改</button>
            <button type="button" disabled={busy || !!pending || !initial.ok || item.mode === 'steer'} onClick={() => void run(() => apply({ kind: 'mode', submissionId: item.submissionId, mode: 'steer' }))}>改为调整当前处理</button>
            <button type="button" disabled={busy || !!pending || !initial.ok || item.mode === 'followUp'} onClick={() => void run(() => apply({ kind: 'mode', submissionId: item.submissionId, mode: 'followUp' }))}>改为后续补充</button>
            <button type="button" disabled={busy || !!pending || !initial.ok || index === 0} onClick={() => move(index, -1)}>上移</button>
            <button type="button" disabled={busy || !!pending || !initial.ok || index === queue.items.length - 1} onClick={() => move(index, 1)}>下移</button>
            <button type="button" disabled={busy || !!pending || !initial.ok} onClick={() => void run(() => apply({ kind: 'cancel', submissionId: item.submissionId }))}>取消指令</button></div></article>; })}
      </>}
    </>}
  </section>;
}
