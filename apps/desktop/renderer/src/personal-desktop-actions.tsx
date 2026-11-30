import type { DesktopActionView } from '@flowmate/contracts';
import { useEffect, useRef, useState } from 'react';

export function PersonalDesktopWindow({ workId, itemId, disabled, hostEpoch, workspaceId, onSelected }: {
  workId: number; itemId: number; disabled: boolean; hostEpoch: number; workspaceId?: string;
  onSelected: (window: DesktopActionView['target']['window'] | null) => void;
}) {
  const [windows, setWindows] = useState<DesktopActionView['target']['window'][]>([]), [selected, setSelected] = useState('');
  const [message, setMessage] = useState<string | null>(null), [busy, setBusy] = useState(false), generation = useRef(0);
  useEffect(() => { generation.current++; setWindows([]); setSelected(''); setMessage(null); setBusy(false);
    return () => { generation.current++; }; }, [workId, itemId, hostEpoch, workspaceId]);
  async function list() {
    const token = ++generation.current; setBusy(true); setMessage(null); onSelected(null);
    try {
      const result = await window.flowmate.desktopWindows(); if (token !== generation.current) return;
      if (result.ok) { setWindows(result.data); setSelected(''); setMessage(result.data.length ? '请选择用于这张发票的确切窗口。' : '没有找到可用窗口。'); }
      else setMessage(result.error.message);
    } catch { if (token === generation.current) setMessage('无法读取桌面窗口列表。'); }
    finally { if (token === generation.current) setBusy(false); }
  }
  async function bind() {
    const target = windows.find(value => String(value.id) === selected); if (!target) return;
    const token = ++generation.current; setBusy(true); setMessage(null); onSelected(null);
    try {
      const result = await window.flowmate.selectDesktopWindow({ workId, itemId, window: target, ...(workspaceId ? { workspaceId } : {}) });
      if (token === generation.current) {
        if (result.ok) onSelected(target);
        setMessage(result.ok ? `已为这张发票选择 ${target.app} · ${target.title}。` : result.error.message);
      }
    } catch { if (token === generation.current) setMessage('无法确认选择的窗口。'); }
    finally { if (token === generation.current) setBusy(false); }
  }
  return <section aria-label="选择桌面窗口"><h4>外部桌面应用</h4>
    <p>涉及金额、账户或发布的操作请谨慎，确认只能降低风险。</p>
    <p>输入操作可激活所选窗口并使用鼠标和键盘。</p>
    <p>请选择要用于这张发票的窗口。</p>
    <p>选用窗口后，助手可读取其中的可访问文本。文本可能保存在{workspaceId ? '云端事项历史' : '本地事项历史'}并发送到所选模型服务。</p>
    <button type="button" disabled={disabled || busy} onClick={() => void list()}>查找桌面窗口</button>
    <label className="field"><span>用于这张发票的窗口</span><select value={selected} disabled={disabled || busy}
      onChange={event => setSelected(event.target.value)}><option value="">请选择窗口</option>
      {windows.map(value => <option key={value.id} value={String(value.id)}>{value.app} · {value.title}</option>)}</select></label>
    <button type="button" disabled={disabled || busy || !selected} onClick={() => void bind()}>选用此窗口</button>
    {message && <p role="status">{message}</p>}
  </section>;
}

export function PersonalDesktopActions({ actions, disabled, selectedWindow, reboundProposalId, onDecision, onDiscard, onRebind }: {
  actions: readonly DesktopActionView[]; disabled: boolean; selectedWindow: DesktopActionView['target']['window'] | null;
  reboundProposalId: number | null;
  onDecision: (action: DesktopActionView, decision: 'approve' | 'reject') => void;
  onDiscard: (action: DesktopActionView) => void;
  onRebind: (action: DesktopActionView, resume: boolean) => void;
}) {
  if (!actions.length) return null;
  return <section aria-label="桌面操作审批"><h4>桌面操作</h4>{actions.map(action =>
    <article className="personal-todo" key={action.proposalId}>
      <p>应用： {action.target.window.app} · 窗口： {action.target.window.title}</p>
      <p>控件： {action.target.element}</p>
      <p>操作： {{ click: '点击', set_value: '填写', type_text: '输入文字' }[action.action.kind]} · {{ waiting: '待批准', approved: '已批准', rejected: '已拒绝', claimed: '正在操作', dispatched: '已发送操作', unknown: '结果待确认', invalidated: '已失效' }[action.status]}</p>
      {'value' in action.action && <pre>{action.action.value}</pre>}
      {'text' in action.action && <><pre>{action.action.text}</pre><p>输入会覆盖系统剪贴板。</p></>}
      {action.status === 'unknown' && <p>操作可能已经执行。请先在原应用中核对，再发起新的操作。</p>}
      {action.status === 'dispatched' && <p>操作已发送，结果待确认。</p>}
      {action.status === 'invalidated' && <p>批准已失效，请重新核对目标并确认新请求。</p>}
      {action.status === 'approved' && action.resumeOriginal && action.executionToolCallId === null && <>
        {!selectedWindow && <p role="status">设备或连接不可用，或尚未在此页确认。</p>}
        <p>连接变化后，请重新选中并确认上方同一窗口。仅确认不会执行输入。</p>
        <button type="button" disabled={disabled || !selectedWindow || selectedWindow.id !== action.target.window.id
          || selectedWindow.app !== action.target.window.app || selectedWindow.title !== action.target.window.title}
          onClick={() => onRebind(action, false)}>为原审批确认所选窗口</button>
        {reboundProposalId === action.proposalId && <button type="button" disabled={disabled || !selectedWindow || selectedWindow.id !== action.target.window.id
          || selectedWindow.app !== action.target.window.app || selectedWindow.title !== action.target.window.title}
          onClick={() => onRebind(action, true)}>恢复原已批准的操作</button>}
      </>}
      {action.status === 'approved' && <button type="button" disabled={disabled} onClick={() => onDiscard(action)}>撤销批准</button>}
      {action.status === 'waiting' && !action.canReject && <p>正在等待之前的处理结束。</p>}
      {action.canReject && !action.canDecide && <p>发票或原请求已变化，请放弃此请求后重新核对目标。</p>}
      {(action.canDecide || action.canReject) && <div className="button-row">
        {action.canDecide && <button type="button" disabled={disabled} onClick={() => onDecision(action, 'approve')}>批准并继续</button>}
        {action.canReject && <button type="button" disabled={disabled} onClick={() => onDecision(action, 'reject')}>{action.canDecide ? '拒绝操作' : '放弃过期请求'}</button>}
      </div>}
    </article>)}</section>;
}
