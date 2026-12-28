import { useEffect, useRef, useState } from 'react';
import type { SessionCompactionSnapshot } from '@flowmate/contracts';
import { useRead, type ContextIdentity } from './context-state.ts';

type Props = { identity: ContextIdentity; hostReady: boolean; refreshToken: number; modelId: string | null;
  models: readonly { id: string; name: string }[]; onModelChange(id: string): void };

export function SessionCompaction(props: Props) {
  const [operationId, setOperationId] = useState<string | null>(null), [busy, setBusy] = useState(false);
  const [issue, setIssue] = useState<string | null>(null), [notice, setNotice] = useState<string | null>(null);
  const facts = useRead<SessionCompactionSnapshot>(props.identity, operationId ?? '');
  const alive = useRef(true), writeToken = useRef(0);
  const identityKey = `${props.identity.hostEpoch}:${props.identity.sessionId}:${props.identity.runId}:${props.identity.selectionToken}`;
  const latest = useRef(identityKey); latest.current = identityKey;
  useEffect(() => { alive.current = true; return () => { alive.current = false; writeToken.current++; }; }, []);
  useEffect(() => { setOperationId(null); setBusy(false); setIssue(null); setNotice(null); writeToken.current++; }, [identityKey]);

  async function refresh() {
    if (!props.hostReady) return;
    await facts.read('compaction', () => window.flowmate.querySessionCompaction({ sessionId: props.identity.sessionId,
      ...(operationId ? { operationId } : props.identity.runId === null ? {} : { runId: props.identity.runId }) }),
      data => data.sessionId === props.identity.sessionId
        && (!operationId || !data.operation || data.operation.operationId === operationId)
        && (Boolean(operationId) || props.identity.runId === null || !data.operation || data.operation.runId === props.identity.runId),
      (previous, next) => previous?.operation && next.operation?.operationId === previous.operation.operationId
        && next.operation.observationSequence < previous.operation.observationSequence ? previous : next);
  }
  useEffect(() => { void refresh(); }, [identityKey, props.hostReady, operationId, props.refreshToken]);

  function writeLease() {
    const captured = identityKey, token = ++writeToken.current;
    return () => alive.current && latest.current === captured && writeToken.current === token;
  }
  const modelAvailable = props.models.some(model => model.id === props.modelId);
  async function compact() {
    const saved = facts.state.data;
    if (busy || !props.hostReady || facts.state.pending || facts.state.error || !saved?.manualAllowed || !props.modelId || !modelAvailable) return;
    const current = writeLease(), id = crypto.randomUUID();
    setBusy(true); setIssue(null); setNotice(null);
    try {
      const raw = await window.flowmate.compactSession({ sessionId: props.identity.sessionId, operationId: id,
        expected: saved.commit, modelId: props.modelId });
      if (!current()) return;
      if (raw.ok && (raw.data.sessionId !== props.identity.sessionId || raw.data.operationId !== id))
        setIssue('整理结果待确认，请刷新后再重试。');
      else if (!raw.ok) setIssue('未能提交整理，请核对原请求。');
      else setNotice('已提交整理请求，正在等待保存结果。');
      // Even a lost acceptance is queried by this ID; it is never automatically resubmitted.
      setOperationId(id);
    } catch {
      if (current()) { setIssue('整理结果待确认，请先刷新。'); setOperationId(id); }
    } finally { if (current()) setBusy(false); }
  }
  async function cancel() {
    const operation = facts.state.data?.operation;
    if (busy || !props.hostReady || !operation || operation.stopped || operation.stopRequested) return;
    const current = writeLease(); setBusy(true); setIssue(null);
    try {
      const result = operation.runId === null
        ? await window.flowmate.cancelSessionCompaction({ sessionId: props.identity.sessionId, operationId: operation.operationId })
        : await window.flowmate.cancelRun(operation.runId);
      if (!current()) return;
      if (result.ok && (operation.runId === null
        ? !('sessionId' in result.data) || result.data.sessionId !== props.identity.sessionId || result.data.operationId !== operation.operationId
        : !('runId' in result.data) || result.data.runId !== operation.runId))
        setIssue('停止结果待确认，请刷新。');
      else if (!result.ok) setIssue('停止结果待确认，请刷新。');
      else setNotice(result.data.accepted ? '已请求停止，正在等待确认。' : '暂无可停止的整理操作。');
      await refresh();
    } catch { if (current()) setIssue('停止结果待确认，请刷新。'); }
    finally { if (current()) setBusy(false); }
  }

  const saved = facts.state.data, operation = saved?.operation;
  return <section data-testid="session-compaction">
    <h3>整理对话上下文</h3>
    <p className="config-note">整理会用摘要缩短后续上下文，原会话保留。</p>
    <div className="context-controls">
      <label>整理模型<select aria-label="整理模型" value={props.modelId ?? ''} disabled={busy || !props.hostReady}
        onChange={event => props.onModelChange(event.target.value)}>
        {!modelAvailable && <option value={props.modelId ?? ''} disabled>请选择可用模型</option>}
        {props.models.map(model => <option key={model.id} value={model.id}>{model.name}</option>)}
      </select></label>
      <button className="secondary-button" disabled={busy || !props.hostReady || facts.state.pending || Boolean(facts.state.error)
        || !saved?.manualAllowed || !modelAvailable} onClick={() => void compact()}>整理上下文</button>
      <button className="text-button" disabled={busy || !props.hostReady || !operation || operation.stopped || operation.stopRequested}
        onClick={() => void cancel()}>停止整理</button>
      <button className="text-button" disabled={!props.hostReady || facts.state.pending} onClick={() => void refresh()}>刷新整理状态</button>
    </div>
    {saved && <p>整理只影响后续对话使用的上下文。原消息保留在历史记录中。</p>}
    {props.modelId && !modelAvailable && <section className="notice" role="note">
      <strong>上下文整理未完成</strong>
      <p>原模型已不可用。会话 S{props.identity.sessionId} 的历史消息未修改。请选择其他模型后再整理。</p>
    </section>}
    {facts.state.pending && <p role="status">正在读取整理状态…</p>}
    {(issue || facts.state.error) && <p role="alert">{issue ?? '无法读取整理状态，请刷新后重试。'}</p>}
    {notice && <p role="status">{notice}</p>}
    {saved && !saved.manualAllowed && <p>当前无法整理上下文，请等待会话空闲后重试。</p>}
    {operation && <div data-testid="compaction-operation">
      <p>{!operation.stopped ? operation.stopRequested ? '停止结果待确认' : '正在整理上下文' : operation.saved ? '对话摘要已保存' : '没有新的对话摘要'}</p>
      <p>{operation.mayContinue ? '可以继续对话。' : '请检查原操作后再继续。'}</p>
    </div>}
    {operation?.error && <p role="alert">整理未完成，原对话仍已保存。</p>}
    {saved?.operationAvailability === 'unknown' && <p>整理结果待确认，已保存的历史仍可查看。</p>}
  </section>;
}
