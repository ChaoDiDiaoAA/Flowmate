import { useEffect, useRef, useState } from 'react';
import { CloudRuntimeRetryReceiptSchema, CloudRuntimeStatusSchema, type CloudDesktopUserCommand,
  type CloudQueueOwner, type CloudRuntimeStatus } from '@flowmate/contracts';

export function CloudDeliveryPanel(props: { workspaceId: string; owner: Omit<CloudQueueOwner, 'itemId'> | null; refreshSignal: number }) {
  const [status, setStatus] = useState<CloudRuntimeStatus | null>(null);
  const [busy, setBusy] = useState(false), [error, setError] = useState<string | null>(null), [message, setMessage] = useState<string | null>(null);
  const generation = useRef(0), active = useRef(false), owner = props.owner;
  async function request(command: CloudDesktopUserCommand) {
    const result = await window.flowmate.cloudDesktop.request({ workspaceId: props.workspaceId, command });
    if (!result.ok) throw Error(result.error.message); return result.data;
  }
  async function load(target: Omit<CloudQueueOwner, 'itemId'>, token: number, afterSubmissionId?: number) {
    const data = CloudRuntimeStatusSchema.parse(await request({ type: 'cloud_delivery_status', input: { ...target, limit: 50,
      ...(afterSubmissionId === undefined ? {} : { afterSubmissionId }) } }));
    if (token !== generation.current) return;
    setStatus(previous => afterSubmissionId === undefined || !previous ? data : { ...data,
      results: { ...data.results, items: [...previous.results.items, ...data.results.items] } });
  }
  useEffect(() => {
    const token = ++generation.current; setStatus(null); setError(null); setMessage(null);
    if (owner) void load(owner, token).catch(cause => { if (token === generation.current) setError(cause instanceof Error ? cause.message : '无法读取云端结果送达状态。'); });
    return () => { generation.current++; };
  }, [props.workspaceId, owner?.workId, owner?.sessionId, owner?.attemptId, props.refreshSignal]);
  async function run(action: (token: number) => Promise<void>) {
    if (active.current) return; active.current = true; setBusy(true); setError(null); setMessage(null);
    const token = generation.current;
    try { await action(token); }
    catch (cause) { if (token === generation.current) setError(cause instanceof Error ? cause.message : '原结果的送达状态待确认。'); }
    finally { active.current = false; setBusy(false); }
  }
  return <section className="panel" aria-label="云端结果送达"><h2>云端结果送达</h2>
    {error && <p role="alert">{error} 请刷新以核对原结果。</p>}{message && <p role="status">{message}</p>}
    {!owner ? <p>请选择有执行记录的云端事项。</p> : <>
      <button type="button" disabled={busy} onClick={() => void run(token => load(owner, token))}>刷新送达状态</button>
      {status?.wake?.blocked && <p>暂时无法自动继续。</p>}
      {status?.wake?.active && !status.wake.blocked && <p>已安排自动继续{status.wake.at === null ? '.' : ` · ${new Date(status.wake.at).toLocaleString('zh-CN')}`}</p>}
      {status?.results.items.map(item => <article key={item.nativeSubmissionId}>
        <p>{item.state === 'blocked' ? '结果暂未送达' : item.state === 'pending' ? '等待送达' : '结果已送达'}</p>
        {item.blockedReason === 'size_limit' && <p>原结果大小超过送达上限，仍保存在云端。</p>}
        {item.state === 'pending' && item.nextAt && <p>下次尝试送达： {item.nextAt}</p>}
        {item.state === 'blocked' && <button type="button" disabled={busy} onClick={() => void run(async token => {
          CloudRuntimeRetryReceiptSchema.parse(await request({ type: 'cloud_delivery_retry', input: { ...owner,
            ...(item.itemId === undefined ? {} : { itemId: item.itemId }), ...(item.participant ? { participant: item.participant } : {}),
            requestId: item.requestId, nativeSubmissionId: item.nativeSubmissionId } }));
          if (token === generation.current) { setMessage('原结果已加入送达队列。'); await load(owner, token); }
        })}>重试送达原结果</button>}
      </article>)}
      {status?.results.nextAfterSubmissionId && <button type="button" disabled={busy}
        onClick={() => void run(token => load(owner, token, status.results.nextAfterSubmissionId!))}>更多送达结果</button>}
    </>}
  </section>;
}
