import type { ReactNode } from 'react';

export interface SelectionPanelProps {
  surface: 'desktop' | 'b' | 'c' | 'mobile';
  selectedId: number | null;
  phase: 'loading' | 'empty' | 'ready' | 'error' | 'forbidden';
  items: readonly { id: number; label: string; status: string; disabled?: boolean }[];
  onSelect: (id: number) => void;
  children?: ReactNode;
}

export function SelectionPanel({ surface, selectedId, phase, items, onSelect, children }: SelectionPanelProps) {
  if (phase !== 'ready' || !items.length) {
    const message = { loading: '正在加载…', empty: '暂无记录', ready: '暂无记录', forbidden: '没有查看权限', error: '加载失败' };
    return <p role="status">{message[phase]}</p>;
  }
  const selected = items.find(item => item.id === selectedId && !item.disabled);
  return <section className="fm-selection" data-surface={surface}>
    <ul>{items.map(item =>
      <li key={item.id}>
        <button type="button" disabled={item.disabled} aria-current={selected?.id === item.id}
          onClick={() => { if (item.id !== selected?.id) onSelect(item.id); }}>
          <span>{item.label}</span><small>{item.status}</small>
        </button>
      </li>)}</ul>
    {selected && <div key={selected.id}>{children}</div>}
  </section>;
}
