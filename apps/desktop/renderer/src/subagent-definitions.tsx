import { useEffect, useState } from 'react';
import type { SubagentDefinition } from '@flowmate/contracts';
import { useRead } from './context-state.ts';

export function SubagentDefinitions({ hostEpoch, ready }: { hostEpoch: number; ready: boolean }) {
  const identity = { hostEpoch, sessionId: 0, runId: null, selectionToken: 0 };
  const list = useRead<SubagentDefinition[]>(identity), saving = useRead<SubagentDefinition>(identity);
  const [id, setId] = useState(''), [content, setContent] = useState('');
  const [expectedContent, setExpectedContent] = useState<string | null>(null), [editing, setEditing] = useState(false);
  const [recovery, setRecovery] = useState(false), [notice, setNotice] = useState('');
  async function refresh() { if (ready) await list.read('agents', () => window.flowmate.listSubagentDefinitions(), () => true); }
  useEffect(() => { void refresh(); }, [hostEpoch, ready]);
  function select(role?: SubagentDefinition) {
    setId(role?.id ?? ''); setExpectedContent(role?.content ?? null); setRecovery(false); setNotice(''); setEditing(!!role);
    setContent(role?.content ?? '---\nname: new-agent\ndescription: 说明何时将工作交给这个子助手。\ntools: []\n---\n独立分析分配的任务，给出结论和不确定之处。');
  }
  async function save() {
    if (!ready || recovery || saving.state.pending) return;
    const result = await saving.read('save:'+id, () => window.flowmate.saveSubagentDefinition({ id, expectedContent, content }),
      value => value.id === id && value.content === content);
    if (result) { setExpectedContent(result.content); setEditing(true); setNotice('已保存，更改用于之后的执行。'); await refresh(); }
    else { setRecovery(true); setNotice('保存结果待确认，草稿仍保留。请先核对已保存的助手定义。'); }
  }
  async function recover() {
    const result = await saving.read('query:'+id, () => window.flowmate.getSubagentDefinition({ id }), value => value.id === id);
    if (result) { setExpectedContent(result.content); setEditing(true); setRecovery(false);
      setNotice(result.content === content ? '已确认原保存操作。' : '已读取当前版本。草稿仍保留，请核对后保存。'); await refresh(); }
    else {
      const current = await list.read('recover-agents', () => window.flowmate.listSubagentDefinitions(), () => true);
      if (current && !current.some(role => role.id === id)) { setExpectedContent(null); setEditing(false); setRecovery(false);
        setNotice('没有找到这名助手，草稿仍保留。'); }
    }
  }
  return <section className="panel agent-definitions" aria-label="子助手定义">
    <div className="panel-head"><h2>管理子助手</h2><button type="button" className="secondary-button" disabled={!ready || saving.state.pending}
      onClick={() => select()}>新建子助手</button></div>
    <p>子助手只能使用其声明且当前任务允许的只读能力。编辑内置助手会创建自定义版本。</p>
    {[list.state.error, saving.state.error].filter(Boolean).map((error, index) => <p role="alert" key={index}>{error}</p>)}
    <div className="button-row">{list.state.data?.map(role => <button className="secondary-button" type="button" key={role.id}
      disabled={saving.state.pending} onClick={() => select(role)}>{role.id} · {role.source === 'user' ? '自定义' : '内置'}</button>)}</div>
    <label className="field">子助手标识<input value={id} disabled={editing || saving.state.pending} onChange={event => setId(event.target.value)}
      placeholder="new-agent" pattern="[a-z][a-z0-9-]{0,63}" /></label>
    <label className="field">子助手指令（Markdown）<textarea value={content} rows={12} disabled={saving.state.pending} onChange={event => setContent(event.target.value)} /></label>
    <div className="button-row"><button className="primary-button" type="button" disabled={!ready || !id || !content || recovery || saving.state.pending}
      onClick={() => void save()}>保存子助手</button>
      <button className="secondary-button" type="button" disabled={!ready || !id || saving.state.pending} onClick={() => void recover()}>核对已保存的定义</button>
      <button className="secondary-button" type="button" disabled={!ready || saving.state.pending} onClick={() => void refresh()}>刷新子助手</button></div>
    {notice && <p role="status">{notice}</p>}
  </section>;
}
