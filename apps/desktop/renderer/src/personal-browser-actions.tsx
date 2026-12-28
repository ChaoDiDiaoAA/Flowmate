import { type BrowserReadView, type BrowserTarget } from '@flowmate/contracts';
import { useEffect, useRef, useState } from 'react';

export function PersonalBrowserWindow({ workId, itemId, disabled, hostEpoch, workspaceId, onBound }: {
  workId: number; itemId: number; disabled: boolean; hostEpoch: number; workspaceId?: string; onBound: (target: BrowserTarget | null) => void;
}) {
  const [url, setUrl] = useState(''), [message, setMessage] = useState<string | null>(null), [busy, setBusy] = useState(false);
  const generation = useRef(0);
  useEffect(() => { generation.current++; setUrl(''); setMessage(null); setBusy(false); return () => { generation.current++; }; },
    [workId, itemId, hostEpoch, workspaceId]);
  async function bind() {
    const token = ++generation.current; setBusy(true); setMessage(null); onBound(null);
    try {
      const result = await window.flowmate.selectBrowserPage({ workId, itemId, url, ...(workspaceId ? { workspaceId } : {}) });
      if (token === generation.current) {
        if (result.ok) onBound(result.data);
        setMessage(result.ok ? `已为这张发票选用 ${result.data.origin} 的标签页。` : '无法打开专用标签页，请核对网址和浏览器连接。');
      }
    } catch { if (token === generation.current) setMessage('无法选用浏览器标签页。'); }
    finally { if (token === generation.current) setBusy(false); }
  }
  return <section aria-label="选择浏览器标签页"><h4>读取网页</h4>
    <p>为这张发票打开专用 Chrome 标签页，然后选择继续处理。每次读取需要单独批准。</p>
    <label className="field"><span>用于这张发票的网址</span><input type="url" maxLength={2048} value={url} disabled={disabled || busy}
      onChange={event => setUrl(event.target.value)} /></label>
    <button type="button" disabled={disabled || busy || !url.trim()} onClick={() => void bind()}>打开专用标签页</button>
    {message && <p role="status">{message}</p>}
  </section>;
}

export function PersonalBrowserReads({ reads, cloud, disabled, selectedTarget, reboundProposalId, onDecision, onRevoke, onRebind }: {
  reads: readonly BrowserReadView[]; cloud: boolean; disabled: boolean; selectedTarget: BrowserTarget | null; reboundProposalId: number | null;
  onDecision: (read: BrowserReadView, decision: 'approve' | 'reject') => void;
  onRevoke: (read: BrowserReadView) => void;
  onRebind: (read: BrowserReadView, resume: boolean) => void;
}) {
  if (!reads.length) return null;
  return <section aria-label="网页读取审批"><h4>网页读取</h4>{reads.map(read =>
    <article className="personal-todo" key={read.proposalId}>
      {read.status === 'waiting' && read.canDecide && <h5>允许读取这次内容？</h5>}
      <p>允许访问：{read.target.origin}。包含同一站点的其他路径。</p>
      {read.status === 'waiting' && <p>仅限本次读取，不允许点击、提交或付款。</p>}
      <p>共享的网址会去掉查询参数和片段。路径、标题和正文可能含有敏感信息，可能保存在{cloud ? '云端事项历史' : '本地事项历史'}并发送给所选模型服务。</p>
      <p>状态：{{ waiting: '待批准', approved: '已批准', rejected: '已拒绝', claimed: '正在读取', completed: '已读取', unknown: '结果待确认', invalidated: '已失效', revoked: '已撤销' }[read.status]}</p>
      {read.status === 'approved' && read.resumeOriginal && read.executionToolCallId === null && <>
        {!selectedTarget && <p role="status">设备或连接不可用，或尚未在此页确认。</p>}
        <p>连接变化后，请重新打开上方同一站点并确认当前标签页。仅确认不会开始读取。</p>
        <button type="button" disabled={disabled || !selectedTarget || selectedTarget.origin !== read.target.origin}
          onClick={() => onRebind(read, false)}>为原审批确认当前标签页</button>
        {reboundProposalId === read.proposalId && <button type="button" disabled={disabled || !selectedTarget || selectedTarget.origin !== read.target.origin}
          onClick={() => onRebind(read, true)}>恢复原已批准的读取</button>}
      </>}
      {read.status === 'unknown' && <p>读取结果待确认。如需再次读取，请绑定标签页并重新申请批准。</p>}
      {read.status === 'waiting' && !read.canReject && <p>正在等待之前的处理结束。</p>}
      {read.canReject && !read.canDecide && <p>发票或请求已变化，请拒绝此请求后重新发起。</p>}
      {(read.canDecide || read.canReject) && <div className="button-row">
        {read.canDecide && <button type="button" disabled={disabled} onClick={() => onDecision(read, 'approve')}>批准读取一次并继续</button>}
        {read.canReject && <button type="button" disabled={disabled} onClick={() => onDecision(read, 'reject')}>拒绝读取</button>}
      </div>}
      {read.canRevoke && <button type="button" disabled={disabled} onClick={() => onRevoke(read)}>撤销读取授权</button>}
    </article>)}</section>;
}
