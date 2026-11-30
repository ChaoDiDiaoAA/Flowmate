import { useEffect, useRef, useState } from 'react';
import type { DesktopEvent, ModelProfile, ProviderOutcome } from '@flowmate/contracts';

const goal = 'Optimize the supplied prompt. Preserve its language, task, factual meaning, and constraints. Apply the optional requirements without inventing facts. Return only the improved prompt, without commentary or code fences.';
type Finished = Extract<DesktopEvent, { type: 'provider_finished' }>;
type Operation = { requestId: string | null; runId: number | null };

export function PromptOptimizer({ visible, hostEpoch, ready, model, onUse }: {
  visible: boolean; hostEpoch: number; ready: boolean; model: ModelProfile | null; onUse(text: string): void;
}) {
  const [original, setOriginal] = useState(''), [requirements, setRequirements] = useState('');
  const [optimized, setOptimized] = useState(''), [feedback, setFeedback] = useState('');
  const [operation, setOperation] = useState<Operation | null>(null), [stopping, setStopping] = useState(false);
  const current = useRef<Operation | null>(null), early = useRef(new Map<string, Finished>());
  const text = `Original prompt:\n${original}\n\nOptimization requirements:\n${requirements}`;
  const tooLarge = new TextEncoder().encode(`${goal}\n\n${text}`).byteLength > 65_536;

  function finish(owner: Operation, result: Finished['result']) {
    if (current.current !== owner) return;
    if (result.ok && !result.data.stopped) { setFeedback('请求已结束，停止结果待确认。请检查状态。'); return; }
    if (result.ok && result.data.status === 'completed') { setOptimized(result.data.text); setFeedback('优化完成，可在使用前继续编辑。'); }
    else setFeedback(result.ok && result.data.status === 'cancelled' ? '优化已停止，草稿已保留。' : '优化失败，草稿已保留。请检查模型连接后重试。');
    current.current = null; setOperation(null); setStopping(false); early.current.clear();
  }
  async function check(owner: Operation) {
    if (!owner.runId || current.current !== owner) return;
    try {
      const result = await window.flowmate.queryRun(owner.runId);
      if (current.current !== owner) return;
      if (!result.ok) { setFeedback('无法检查已保存结果，草稿已保留。'); return; }
      const run = result.data;
      if (run.runId !== owner.runId || run.kind !== 'provider') return;
      if (run.status === 'completed' || run.status === 'failed' || run.status === 'cancelled') {
        const outcome: ProviderOutcome = { runId: run.runId, status: run.status, text: typeof run.output?.text === 'string' ? run.output.text : '',
          error: run.error, stopped: run.stoppedAt !== null, cleanupErrors: [] };
        finish(owner, { ok: true, data: outcome });
      }
    } catch { if (current.current === owner) setFeedback('无法检查已保存结果，草稿已保留。'); }
  }
  useEffect(() => {
    if (current.current) setFeedback('工作台连接已更改，草稿已保留。请检查连接后重试。');
    current.current = null; setOperation(null); setStopping(false); early.current.clear();
    return window.flowmate.subscribe(event => {
      if (event.type !== 'provider_finished') return;
      const owner = current.current;
      if (!owner) return;
      if (owner.requestId === event.requestId && owner.runId === event.runId) finish(owner, event.result);
      else if (owner.requestId === null) {
        early.current.set(event.requestId, event);
        if (early.current.size > 4) early.current.delete(early.current.keys().next().value!);
      }
    });
  }, [hostEpoch]);
  useEffect(() => {
    if (!operation?.runId) return;
    void check(operation);
    const timer = window.setInterval(() => { void check(operation); }, 2000);
    return () => window.clearInterval(timer);
  }, [operation]);
  async function optimize() {
    if (!ready || !model || !original.trim() || tooLarge || current.current) return;
    const owner: Operation = { requestId: null, runId: null };
    current.current = owner; setOperation(owner); setFeedback('正在优化提示词…');
    try {
      const runtime = await window.flowmate.queryRuntimeState();
      if (current.current !== owner) return;
      if (!runtime.ok || runtime.data.blocked || runtime.data.active !== null) {
        current.current = null; setOperation(null); setFeedback('工作台暂不可用或正在处理，草稿已保留。'); return;
      }
      const accepted = await window.flowmate.callProvider({ goal, text, modelId: model.id });
      if (current.current !== owner) return;
      if (!accepted.ok) {
        current.current = null; setOperation(null); setFeedback('未能提交优化请求，草稿已保留。请检查模型连接后重试。'); return;
      }
      owner.requestId = accepted.data.requestId; owner.runId = accepted.data.runId;
      const active = { ...owner }; current.current = active; setOperation(active);
      const finished = early.current.get(active.requestId!); early.current.clear();
      if (finished?.runId === active.runId) finish(active, finished.result);
    } catch {
      if (current.current === owner) { current.current = null; setOperation(null); setFeedback('无法提交优化，草稿已保留。'); }
    }
  }
  async function stop() {
    const owner = current.current;
    if (!owner?.requestId || stopping) return;
    setStopping(true);
    try {
      const result = await window.flowmate.cancelProvider(owner.requestId);
      if (current.current !== owner) return;
      if (!result.ok) { setStopping(false); setFeedback('停止结果待确认，请检查状态。'); }
      else { setFeedback('正在停止优化…'); await check(owner); }
    } catch { if (current.current === owner) { setStopping(false); setFeedback('停止结果待确认，请检查原请求。'); } }
  }
  async function copy() {
    try { await navigator.clipboard.writeText(optimized); setFeedback('已复制优化结果。'); }
    catch { setFeedback('复制失败，可选中优化结果手动复制。'); }
  }
  return <section hidden={!visible} className="page-content prompt-workbench">
    <div className="page-heading"><div><h1>提示词</h1></div></div>
    <p className="optimizer-model">{model ? `当前模型：${model.name}` : '请在模型页面选择可用模型。'} · 优化会向所选模型发送请求，可能产生费用。</p>
    <div className="prompt-editors"><section className="panel prompt-editor"><label className="field"><span>原提示词</span>
      <textarea aria-label="原提示词" value={original} disabled={operation !== null} onChange={event => setOriginal(event.target.value)} placeholder="粘贴要优化的提示词…" rows={10} /></label>
      <label className="field"><span>优化要求 <small>选填</small></span><textarea aria-label="优化要求" value={requirements}
        disabled={operation !== null} onChange={event => setRequirements(event.target.value)} placeholder="例如，明确输出格式" rows={3} /></label>
      {tooLarge && <p role="alert">提示词和要求过长，请精简后重试。</p>}
      <div className="config-actions">{operation ? <><button className="secondary-button" disabled={!operation.requestId || stopping} onClick={() => void stop()}>{stopping ? '正在停止…' : '停止'}</button>
        <button className="text-button" disabled={!operation.runId} onClick={() => void check(current.current!)}>检查状态</button></>
        : <button className="primary-button" disabled={!ready || !model || !original.trim() || tooLarge} onClick={() => void optimize()}>优化</button>}</div></section>
      <section className="panel prompt-editor"><label className="field"><span>优化结果</span><textarea aria-label="优化结果" value={optimized}
        disabled={operation !== null} onChange={event => setOptimized(event.target.value)} placeholder="优化后的提示词将显示在这里…" rows={16} /></label>
        <div className="config-actions"><button className="secondary-button" disabled={!optimized.trim() || operation !== null} onClick={() => void copy()}>复制</button>
          <button className="primary-button" disabled={!optimized.trim() || operation !== null} onClick={() => { onUse(optimized); setFeedback('已加入对话草稿。'); }}>加入对话草稿</button></div></section></div>
    {feedback && <p role="status" className="optimizer-feedback">{feedback}</p>}
  </section>;
}
