import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { folderInput, type FolderReceipt, type PrivateFolder } from '../../../contracts/src/private-folder.ts';
import './folders.css';

export type FolderPort = {
  list(signal: AbortSignal): Promise<PrivateFolder[]>;
  save(key: string, name: string, target?: PrivateFolder): Promise<FolderReceipt>;
};
type Props = {
  port: FolderPort;
  initial?: number;
  changeFolder?(id: number): void;
  children?(item: PrivateFolder, invalidate: (id: number) => void): ReactNode;
};

export function FolderSelector({ port, initial, changeFolder, children }: Props) {
  const [items, setItems] = useState<PrivateFolder[]>([]);
  const [selected, setSelected] = useState(initial);
  const [editing, setEditing] = useState<number>();
  const [name, setName] = useState('');
  const [notice, setNotice] = useState('');
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const controller = useRef<AbortController | null>(null);
  const mounted = useRef(false);
  const intent = useRef<{ key: string; name: string; target?: PrivateFolder } | null>(null);
  const editor = useRef<HTMLInputElement>(null);
  const active = items.find(item => item.id === selected);
  const target = items.find(item => item.id === editing);

  useLayoutEffect(() => {
    if (editing === undefined || target) return;
    setEditing(undefined); setName(''); intent.current = null;
  }, [editing, target]);

  function invalidate(id: number) {
    if (!mounted.current) return;
    setItems(previous => previous.filter(row => row.id !== id));
    setSelected(previous => previous === id ? undefined : previous);
    void refresh();
  }

  function select(id: number | undefined) {
    setSelected(id);
    setEditing(undefined); setName(''); setNotice(''); intent.current = null;
    if (id !== undefined) changeFolder?.(id);
  }
  async function refresh() {
    controller.current?.abort();
    const read = new AbortController();
    controller.current = read;
    setLoading(true);
    try {
      const page = await port.list(read.signal);
      if (read.signal.aborted) return;
      setItems(page);
      setSelected(previous => page.some(row => row.id === previous) ? previous : page[0]?.id);
    } catch {
      if (read.signal.aborted) return;
      setItems([]); select(undefined); setNotice('目录不可用，请重新检查访问权限。');
    } finally { if (!read.signal.aborted) setLoading(false); }
  }
  useEffect(() => {
    mounted.current = true;
    const refreshVisible = () => { if (!document.hidden) void refresh() };
    void refresh();
    window.addEventListener('pageshow', refreshVisible);
    document.addEventListener('visibilitychange', refreshVisible);
    return () => { mounted.current = false; controller.current?.abort(); window.removeEventListener('pageshow', refreshVisible); document.removeEventListener('visibilitychange', refreshVisible) };
  }, [port]);

  async function save() {
    if (saving || loading) return;
    const input = folderInput.safeParse({ name });
    if (!input.success) { setNotice('请输入 1 到 32 个字符的目录名。'); editor.current?.focus(); return; }
    if (editing !== undefined && !target) { setNotice('原目录已不可用，请重新选择。'); return; }
    const previous = intent.current;
    const key = previous && previous.name === input.data.name && previous.target?.id === target?.id && previous.target?.rev === target?.rev
      ? previous.key : crypto.randomUUID();
    intent.current = { key, name: input.data.name, target };
    setSaving(true); setNotice('正在保存…');
    try {
      const receipt = await port.save(key, input.data.name, target);
      if (!mounted.current) return;
      select(receipt.id);
      await refresh();
    } catch (error) {
      if (!mounted.current) return;
      const status = error instanceof Error ? error.message : '';
      if (status === '401' || status === '403' || status === '404') {
        setItems([]); select(undefined); setNotice('无法读取目录，请重新检查访问权限。');
      } else if (status === '412') {
        await refresh(); setNotice('目录已更新，请核对名称后再保存。');
      } else setNotice(status === '409' ? '该名称已存在，请换一个名称。' : '保存结果待确认，请重试原操作。');
    } finally { setSaving(false) }
  }

  return <section className="fm-folders" aria-label="我的文件夹">
    <h2>我的文件夹</h2>
    <form onSubmit={event => { event.preventDefault(); void save() }}>
      <input ref={editor} aria-label="目录名称" placeholder="输入目录名称" value={name} disabled={saving} onChange={event => setName(event.target.value)} />
      <button className="folder-save" disabled={saving || loading}>{target ? '保存改名' : '新建文件夹'}</button>
      {target && <button disabled={saving} type="button" onClick={() => select(selected)}>取消</button>}
    </form>
    <div role="status">{notice || (loading ? '正在读取目录…' : '')}</div>
    <ul>{items.map(item => <li key={item.id}>
      <button type="button" disabled={saving} aria-pressed={item.id === active?.id} onClick={() => select(item.id)}>
        <strong>{item.name}</strong>
        <small>{item.sessionCount} 个会话{item.memoryCount !== undefined ? ' · ' + item.memoryCount + ' 条记忆' : ''}</small>
      </button>
      <button type="button" disabled={saving} aria-label={'改名 ' + item.name} onClick={() => {
        select(item.id); setEditing(item.id); setName(item.name); editor.current?.focus();
      }}>改名</button>
    </li>)}</ul>
    {!loading && !items.length && !notice && <p>还没有文件夹。新建后可在此整理个人会话。</p>}
    {active && children && <div key={active.id}>{children(active, invalidate)}</div>}
  </section>;
}
