import {copilotRunMetadata} from './copilot-message.tsx';
import { useEffect, useRef, useState } from 'react';
import type { ForkSessionRequest, ForkSessionResult, NativeHistoryPage, SessionHistoryEntryDetail, SessionHistoryEntryRequest, Result } from '@flowmate/contracts';
import { acceptHistoryRead, beginHistoryRead, createHistoryRead, failHistoryRead, finishHistoryRead, freezeForkRequest, historyError, invalidateHistoryRead,
  historyLease, matchesHistoryDetail, matchesHistoryRead, mergeHistoryPage, sameHistoryIdentity, type HistoryIdentity } from './history-state.ts';

type Props = { sessionId: number; hostEpoch: number; navigationToken: number; hostReady: boolean; compact?: boolean; messageLabels?: ReadonlyMap<string, string>;
  onOwner(sessionId: number, runId: number | null): void } & ({ readOnly: true } | {
  readOnly?: false;
  initialForkRequest: ForkSessionRequest | null; onForkRequest(request: ForkSessionRequest | null): void;
  selectionToken: number; captureSelection(): () => boolean;
  onBranch(sessionId: number): void;
  onFork(result: ForkSessionResult, current: () => boolean): Promise<boolean>;
});
type TextDetail = { detail: SessionHistoryEntryDetail; chunks: readonly { kind: string; text: string }[] };
function useHistoryRead<T>(identity: HistoryIdentity) {
  const state = useRef(createHistoryRead<T>(identity)), sequence = useRef(0), alive = useRef(true);
  const [, render] = useState(0);
  if (!sameHistoryIdentity(state.current.identity, identity)) state.current = createHistoryRead<T>(identity);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  async function read(key: string, query: () => Promise<Result<T>>, validate: (value: T) => boolean = () => true) {
    state.current = beginHistoryRead(state.current, ++sequence.current, key);
    const lease = historyLease(state.current), current = () => alive.current && matchesHistoryRead(state.current, lease);
    render(n => n + 1);
    try {
      const result = await query();
      if (!current()) return null;
      if (!result.ok) {
        const code = result.error.code;
        // Retain verified text during transport failures, never after loss of access.
        if (['session_scope_revoked', 'session_not_found', 'source_invalid', 'tool_access_denied'].includes(code)) {
          state.current = { ...state.current, data: null };
        }
        state.current = failHistoryRead(state.current, lease, historyError(code));
      } else if (!validate(result.data)) state.current = failHistoryRead(state.current, lease, '暂无法读取历史。');
      else { state.current = acceptHistoryRead(state.current, lease, result.data); return result.data; }
      return null;
    } catch { if (current()) state.current = failHistoryRead(state.current, lease, '暂无法读取历史。'); return null; }
    finally { if (current()) { state.current = finishHistoryRead(state.current, lease); render(n => n + 1); } }
  }
  function invalidate() { state.current = invalidateHistoryRead(state.current, ++sequence.current); render(n => n + 1); }
  return { state: state.current, read, invalidate };
}
function OriginalRun({sessionId,runId}:{sessionId:number;runId:number}){
  const [facts,setFacts]=useState<ReturnType<typeof copilotRunMetadata>|null>(null);
  useEffect(()=>{
    let current=true;
    void window.flowmate.queryRun(runId).then(result=>{
      if(!current)return;
      const run=result.ok&&result.data.runId===runId&&result.data.sessionId===sessionId?result.data:null;
      setFacts(copilotRunMetadata(run));
    },()=>{if(current)setFacts(copilotRunMetadata(null));});
    return ()=>{current=false;};
  },[runId,sessionId]);
  return facts?<p>原运行 {runId} · {facts.model} · {facts.tokens}</p>:null;
}

export function SessionHistory(props: Props) {
  const [opened, setOpened] = useState(Boolean(props.readOnly || props.compact)), [entryId, setEntryId] = useState<string | null>(null), [generation, setGeneration] = useState(0);
  const [title, setTitle] = useState('会话分支'), [confirmation, setConfirmation] = useState<string | null>(null),
    [frozen, setFrozen] = useState(props.readOnly ? null : props.initialForkRequest);
  const [notice, setNotice] = useState<string | null>(null), [pending, setPending] = useState(false);
  const [detailRefresh, setDetailRefresh] = useState(0);
  const identity: HistoryIdentity = { sessionId: props.sessionId, hostEpoch: props.hostEpoch, navigationToken: props.navigationToken, entryId: opened ? 'open' : 'closed' };
  const pages = useHistoryRead<NativeHistoryPage>(identity);
  const details = useHistoryRead<TextDetail>({ ...identity, entryId: `${entryId}:${pages.state.data?.commit.commitRevision}` });
  const operation = useRef(0), alive = useRef(true), latest = useRef('');
  const identityKey = `${props.sessionId}:${props.hostEpoch}:${props.navigationToken}:${opened}`;
  const leaseKey = `${identityKey}:${entryId}:${generation}`;
  latest.current = leaseKey;
  useEffect(() => { alive.current = true; return () => { alive.current = false; operation.current++; }; }, []);
  useEffect(() => { operation.current++; setPending(false); setNotice(null); }, [leaseKey, props.readOnly ? null : props.selectionToken]);
  const page = pages.state.data, selected = page?.items.find(item => item.entryId === entryId);
  const target = selected && page ? JSON.stringify([leaseKey, page.commit.commitRevision]) : null;
  const confirming = target !== null && confirmation === target;
  const source = frozen ? page?.items.find(item => item.entryId === frozen.targetEntryId) : selected;
  const messageIndex = (confirming || frozen) && source && props.messageLabels ? [...props.messageLabels.keys()].indexOf(source.entryId) : -1;
  const canSelect = selected?.canSelect && props.hostReady && !pages.state.pending && !pages.state.error
    && !!details.state.data && !details.state.pending && !details.state.error;
  const forkButton = useRef<HTMLButtonElement>(null);
  function cancelFork() {
    setConfirmation(null);
    setTitle('会话分支');
    setNotice(null);
    forkButton.current?.focus();
  }
  async function load(afterSequence?: number) {
    if (!props.hostReady) return;
    const held = pages.state.data;
    if (afterSequence !== undefined && !held) return;
    const input = { sessionId: props.sessionId, limit: 50, ...(afterSequence === undefined ? {} : { afterSequence, expectedCommitRevision: held!.commit.commitRevision }) };
    const loaded = await pages.read(JSON.stringify(input), async () => {
      const result = await window.flowmate.querySessionHistory(input);
      if (!result.ok) return result;
      const merged = mergeHistoryPage(held, result.data, afterSequence);
      return merged ? { ok: true, data: merged } : { ok: false, error: { code: 'state_conflict', category: 'runtime', retryable: false, message: 'History changed. Reload to continue.' } };
    }, value => value.session.sessionId === props.sessionId);
    if (loaded && afterSequence === undefined) setDetailRefresh(n => n + 1);
  }
  async function loadDetail(next?: { partIndex: number; offset: number }) {
    if (!page || !entryId || !props.hostReady) return;
    const input: SessionHistoryEntryRequest = { sessionId: props.sessionId, entryId, expectedCommitRevision: page.commit.commitRevision, ...(next ?? { partIndex: 0, offset: 0 }) };
    const prior = next ? details.state.data?.chunks ?? [] : [];
    await details.read(JSON.stringify(input), async () => {
      const result = await window.flowmate.querySessionHistoryEntry(input);
      if (!result.ok) return result;
      if (!matchesHistoryDetail(page, input, result.data)) return { ok: false, error: { code: 'internal_error', category: 'internal', retryable: false, message: '暂无法读取历史。' } };
      return { ok: true, data: { detail: result.data, chunks: result.data.part ? [...prior, result.data.part] : prior } };
    });
  }
  useEffect(() => { if (opened) void load(); }, [identityKey, props.hostReady]);
  useEffect(() => { if (opened && entryId) void loadDetail(); }, [identityKey, entryId, page?.commit.commitRevision, detailRefresh, props.hostReady]);
  async function manage(kind: 'branch' | 'fork') {
    if (props.readOnly || !page || pending || !props.hostReady || pages.state.error) return;
    if (kind === 'branch' && !canSelect) return;
    if (kind === 'fork' && !frozen && (!confirming || !canSelect)) return;
    let forkInput = frozen;
    if (kind === 'fork' && !forkInput) {
      try { forkInput = freezeForkRequest({ sourceSessionId: props.sessionId, expected: page.commit, targetEntryId: selected!.entryId, title, clientOperationId: crypto.randomUUID() }); }
      catch { setNotice('会话历史请求不正确。'); return; }
      setFrozen(forkInput);
      props.onForkRequest(forkInput);
    }
    const key = latest.current, token = ++operation.current;
    const selectionCurrent = props.captureSelection();
    const current = () => alive.current && latest.current === key && operation.current === token && selectionCurrent();
    setPending(true); setNotice(null);
    try {
      if (kind === 'branch') {
        const result = await window.flowmate.branchSession({ sessionId: props.sessionId, expectedCommitRevision: page.commit.commitRevision,
          expectedLeafId: page.commit.leafId, expectedEntryCount: page.commit.entryCount, targetEntryId: selected!.entryId });
        if (!current()) return;
        if (!result.ok) { setNotice('未能确认原操作，请刷新历史后重试。'); return; }
        props.onBranch(props.sessionId); setNotice('已保存对话位置。'); await load();
      } else {
        const result = await window.flowmate.forkSession(forkInput!);
        if (!current()) return;
        if (!result.ok) { setNotice('未能确认原操作，请刷新历史后重试。'); return; }
        if (result.data.sourceSessionId !== props.sessionId || result.data.selectedEntryId !== forkInput!.targetEntryId ||
          result.data.session.sessionId === props.sessionId) {
          setNotice('分支回执与原消息不符，请核对原请求。');
          return;
        }
        const selectedTarget = await props.onFork(result.data, current);
        if (selectedTarget) {
          props.onForkRequest(null);
          if (current()) {
            setConfirmation(null);
            setFrozen(null);
          }
        }
        if (current()) setNotice(selectedTarget ? '已打开新会话分支。' : '分支已保存，工作区选择结果待确认。');
      }
    } catch { if (current()) setNotice(kind === 'fork' ? '分支结果待确认，可再次检查原请求。' : '暂无法读取历史。'); }
    finally { if (current()) setPending(false); }
  }
  return <section className="session-history">{!props.compact && <h3>会话历史</h3>}
    {!props.compact && <button className="secondary-button" onClick={() => setOpened(value => !value)}>{opened ? '收起历史' : '浏览历史'}</button>}
    {opened && <><button className="text-button" disabled={!props.hostReady || pages.state.pending} onClick={() => { details.invalidate(); setGeneration(n => n + 1); void load(); }}>刷新历史</button>
      {(!props.hostReady || pages.state.error) && <p className="notice bad" role="alert">暂无法读取历史，请刷新后重试。</p>}
      {!pages.state.error && page && (page.session.historyState === 'invalid' || page.session.availability === 'unusable' || page.session.availability === 'history-unavailable')
        && <p className="notice bad" role="alert">{props.readOnly ? '模型使用受限，已保存历史仍可查看。' : '暂无法读取历史。'}</p>}
      {pages.state.pending && <p role="status">正在读取历史…</p>}
      {page && <>
        <ol className="history-tree">{page.items.filter(item => item.type === 'message' || item.type === 'branch_summary'
          || !props.compact && (item.type === 'compaction' || item.type === 'custom_message')).map(item => <li key={item.entryId} data-parent-id={item.parentId ?? ''}>
          <button className="text-button" data-testid={`history-entry-${item.entryId}`} aria-pressed={entryId === item.entryId} onClick={() => {
            if (entryId !== item.entryId) setConfirmation(null);
            setEntryId(item.entryId);
          }}>
            {new Date(item.timestamp).toLocaleString('zh-CN')} · {props.messageLabels?.get(item.entryId)
              ?? (item.type === 'message' ? '会话消息' : item.type === 'custom_message' ? '附加消息' : '会话摘要')}</button>
          <p>{item.isLeaf ? '当前位置' : item.isCurrentPath ? '当前对话' : '其他分支'}</p>
          {(!props.compact || entryId === item.entryId) && <button className="text-button" onClick={() => props.onOwner(item.originSessionId, item.originRunId)}>查看来源</button>}
          {!item.canSelect && <p>此处只读</p>}</li>)}</ol>
        {page.nextAfterSequence !== null && <button className="secondary-button" disabled={pages.state.pending} onClick={() => void load(page.nextAfterSequence!)}>更多历史</button>}
      </>}
      {details.state.error && <p className="notice bad" role="alert">暂无法读取所选记录。</p>}
      {details.state.pending && <p role="status">正在读取记录…</p>}
      {selected && <section aria-label="历史记录"><h4>{props.compact ? '所选消息' : '所选记录'}</h4>
        {opened && props.hostReady && selected.originRunId && selected.originSessionId === props.sessionId &&
          !details.state.error && details.state.data?.detail.fields.type === 'message' &&
          details.state.data.detail.fields.role === 'assistant' && <OriginalRun key={leaseKey+':'+selected.originRunId}
            sessionId={props.sessionId} runId={selected.originRunId}/>}
        {details.state.data && <>
          {details.state.data.detail.fields.type !== 'message' || ['user', 'assistant'].includes(details.state.data.detail.fields.role)
            ? <pre data-testid="history-text">{details.state.data.chunks.filter(chunk => chunk.kind === 'text' || chunk.kind === 'summary').map(chunk => chunk.text).join('')}</pre>
            : <p>此处没有可显示的会话正文。</p>}
          {details.state.data.detail.next && <button className="secondary-button" disabled={details.state.pending} onClick={() => void loadDetail(details.state.data!.detail.next!)}>更多正文</button>}</>}
        {!props.readOnly && <><button className="secondary-button" disabled={!canSelect || pending} onClick={() => void manage('branch')}>从此处继续</button>
        <button ref={forkButton} className="secondary-button" disabled={!canSelect || pending} onClick={() => setConfirmation(target)}>创建会话分支</button>
        </>}
      </section>}
      {!props.readOnly && (confirming || frozen) && <section role="group" aria-label="创建分支" className="desktop-create">
        <h3>{frozen ? '核对原分支请求' : '从这条消息创建分支？'}</h3>
        <p>保留原会话，仅带入当前仍可访问的上下文。</p>
        <p>来源 S{props.sessionId}{messageIndex >= 0 && <> · 当前列表消息 {messageIndex + 1}</>}</p>
        <label>分支名称<input aria-label="分支名称" autoFocus={!frozen} maxLength={120} value={title}
          onFocus={event => event.currentTarget.closest('section')?.scrollIntoView({ block: 'nearest' })}
          onChange={event => setTitle(event.target.value)} /></label>
        <footer className="history-fork">
          {!frozen && <button className="text-button" disabled={pending} onClick={cancelFork}>取消</button>}
          <button className="desktop-primary" disabled={pending || !props.hostReady || !page || !!pages.state.error || (!frozen && !canSelect)}
            onClick={() => void manage('fork')}>{frozen ? '检查原分支请求' : '确认创建分支'}</button>
          {frozen && <p>再次检查会沿用上一次确认的记录和分支名称。</p>}
          {frozen && <button className="text-button" disabled={pending || !canSelect}
            onClick={() => { operation.current++; setConfirmation(target); setFrozen(null); props.onForkRequest(null); setNotice(null); }}>新建分支请求</button>}
        </footer>
      </section>}
      {notice && <p role="status">{notice}</p>}
    </>}
  </section>;
}
