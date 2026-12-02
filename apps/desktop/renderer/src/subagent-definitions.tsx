import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import type { SubagentDefinition } from '@flowmate/contracts';
import { useRead } from './context-state.ts';

const newRoleContent = '---\nname: new-agent\ndescription: 说明何时将工作交给这个子助手。\ntools: []\n---\n独立分析分配的任务，给出结论和不确定之处。';
const builtInRoles = new Map([
  ['general-analyst', { name: '通用分析', description: '独立分析分配的任务，仅使用已提供的内容。' }],
  ['invoice-evidence-checker', { name: '发票依据核对', description: '核对发票证据，说明引用依据、疑点和缺失信息。' }],
  ['research-investigator', { name: '研究调查', description: '根据获准的只读资料调查子问题，梳理证据、冲突和缺口。' }],
]);

export function SubagentDefinitions({ hostEpoch, ready, leaveGuard, onBack }: {
  hostEpoch: number; ready: boolean; leaveGuard: RefObject<(() => Promise<boolean>) | null>; onBack(): void;
}) {
  const identity = { hostEpoch, sessionId: 0, runId: null, selectionToken: 0 };
  const list = useRead<SubagentDefinition[]>(identity), saving = useRead<SubagentDefinition>(identity);
  const [id, setId] = useState(''), [content, setContent] = useState('');
  const [expectedContent, setExpectedContent] = useState<string | null>(null), [editing, setEditing] = useState(false);
  const [recovery, setRecovery] = useState(false), [notice, setNotice] = useState('');
  const [editorOpen, setEditorOpen] = useState(false);
  const [discardOpen, setDiscardOpen] = useState(false);
  const discardDialog = useRef<HTMLDialogElement>(null);
  const decision = useRef<((confirmed: boolean) => void) | null>(null);
  const dirty = editorOpen && (expectedContent === null ? Boolean(id || content !== newRoleContent) : content !== expectedContent);
  async function confirmLeave() {
    if (saving.state.pending || decision.current) return false;
    if (!dirty) return true;
    return new Promise<boolean>(resolve => { decision.current = resolve; setDiscardOpen(true); });
  }
  function decide(confirmed: boolean) {
    const resolve = decision.current;
    decision.current = null; setDiscardOpen(false); resolve?.(confirmed);
  }
  useEffect(() => {
    leaveGuard.current = confirmLeave;
    return () => { if (leaveGuard.current === confirmLeave) leaveGuard.current = null; };
  }, [dirty, saving.state.pending]);
  useEffect(() => () => { decision.current?.(false); decision.current = null; }, []);
  useLayoutEffect(() => {
    if (!discardOpen) return;
    const modal = discardDialog.current; modal?.showModal();
    return () => { modal?.close(); };
  }, [discardOpen]);
  async function refresh() { if (ready) await list.read('agents', () => window.flowmate.listSubagentDefinitions(), () => true); }
  useEffect(() => { void refresh(); }, [hostEpoch, ready]);
  async function select(role?: SubagentDefinition) {
    if (role && role.id === id && editing || !await confirmLeave()) return;
    setId(role?.id ?? ''); setExpectedContent(role?.content ?? null); setRecovery(false); setNotice(''); setEditing(!!role);
    setContent(role?.content ?? newRoleContent); setEditorOpen(true);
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
  const role = list.state.data?.find(item => item.id === id);
  return <section className="extension-roles" aria-label="子助手定义">
    <button type="button" className="text-button extension-back" onClick={() => void confirmLeave().then(confirmed => {
      if (confirmed) onBack();
    })}>← 返回扩展详情</button>
    <header className="page-heading extensions-heading"><h1>管理子助手</h1>
      <div className="extension-actions">
        <button className="secondary-button" type="button" disabled={!ready || saving.state.pending || list.state.pending}
          onClick={() => void refresh()}>刷新子助手</button>
        <button className="primary-button" type="button" disabled={!ready || saving.state.pending} onClick={() => void select()}>新建子助手</button>
      </div>
    </header>
    {list.state.error && <p className="extension-notice" role="alert">无法读取子助手列表，请刷新后重试。</p>}
    <div className="extension-roles-split">
      <section className="extension-role-list" aria-label="子助手列表">
        {list.state.pending && !list.state.data && <p className="extension-empty">正在读取子助手…</p>}
        {list.state.data?.length === 0 && <p className="extension-empty">暂无子助手。可以新建一个子助手。</p>}
        {list.state.data?.map(item => {
          const display = item.source === 'builtin' ? builtInRoles.get(item.id) : undefined;
          return <button className="extension-role-row" type="button" key={item.id}
          aria-current={editing && id === item.id ? 'true' : undefined} disabled={saving.state.pending}
          onClick={() => void select(item)}>
          <strong>{display?.name ?? item.id}</strong><span className="extension-badge">{item.source === 'user' ? '自定义' : '内置'}</span>
          <small>{display?.description ?? item.description}</small>
        </button>;
        })}
      </section>
      {editorOpen && <section className="extension-role-editor" aria-label="编辑子助手">
        <h2>{editing ? '编辑子助手' : '新建子助手'}</h2>
        <p>子助手只能使用其声明且当前任务允许的只读能力。</p>
        {editing && role?.source === 'builtin' && <p>保存后会生成此子助手的自定义版本。</p>}
        <label className="field"><span>子助手标识</span><input value={id} disabled={editing || recovery || saving.state.pending}
          onChange={event => setId(event.target.value)} placeholder="new-agent" pattern="[a-z][a-z0-9-]{0,63}" /></label>
        <label className="field"><span>子助手指令（Markdown）</span><textarea value={content} rows={10} disabled={saving.state.pending}
          onChange={event => setContent(event.target.value)} /></label>
        {!editing && <p>指令中的 name 要与子助手标识一致。</p>}
        <div className="extension-actions">
          {recovery && <button className="secondary-button" type="button" disabled={!ready || !id || saving.state.pending}
            onClick={() => void recover()}>核对已保存的定义</button>}
          <button className="primary-button" type="button" disabled={!ready || !id || !content || recovery || saving.state.pending}
            onClick={() => void save()}>{saving.state.pending ? '正在处理…' : '保存子助手'}</button>
        </div>
        {notice && <p className="extension-notice" role="status">{notice}</p>}
      </section>}
    </div>
    {discardOpen && <dialog ref={discardDialog} className="invoice-work-dialog extension-dialog" aria-labelledby="extension-draft-title"
      onCancel={event => { event.preventDefault(); decide(false); }}>
      <h2 id="extension-draft-title">放弃子助手草稿？</h2>
      <p>离开此编辑区会丢弃未保存的修改。</p>
      <div className="extension-actions">
        <button type="button" className="secondary-button" autoFocus onClick={() => decide(false)}>继续编辑</button>
        <button type="button" className="secondary-button danger-text" onClick={() => decide(true)}>放弃修改</button>
      </div>
    </dialog>}
  </section>;
}
