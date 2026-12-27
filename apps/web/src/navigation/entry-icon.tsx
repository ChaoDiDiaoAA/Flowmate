import type { EntryKey } from './entries';
import '../../../../packages/ui/src/layout/entry-menu.css';

const shortLabels: Partial<Record<EntryKey, string>> = { todos: '待办', result: '结果' };

/** The caller supplies only entries that the current member can open. */
export function EntryMenu({ items, selected, onNavigate }: {
  items: readonly { key: EntryKey; label: string }[];
  selected: EntryKey;
  onNavigate: (key: EntryKey) => void;
}) {
  const current = items.find(item => item.key === selected);
  return <div className="fm-entry-menu">
    <span className="fm-menu-current">{current ? shortLabels[current.key] ?? current.label : '全部功能'}</span>
    {items.map(({ key, label }) =>
      <button type="button" key={key} title={label} aria-label={label} aria-current={selected === key ? 'page' : undefined}
        onClick={event => {
          event.currentTarget.closest('dialog')?.close('navigate');
          if (selected !== key) onNavigate(key);
        }}>
        <EntryIcon name={key} />
        <span>{label}</span>
        {shortLabels[key] && <span className="fm-menu-short">{shortLabels[key]}</span>}
      </button>)}
  </div>;
}

const icons: Record<EntryKey, string> = {
  home: 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
  library: 'M3 4h4v16H3z M10 4v16 M14 5l4-1 4 15-4 1z',
  invoices: 'M5 3h14v18l-4-2-3 2-3-2-4 2z M9 8h6 M9 12h5',
  work: 'M3 7h18v13H3z M8 7V4h8v3 M3 11q9 5 18 0 M12 12v3',
  oa: 'M14 4H4v16h16V10 M9 10l3 3 9-10',
  research: 'M16 16l5 5 M18 10a8 8 0 1 0-16 0 8 8 0 1 0 16 0 M7 11h6 M10 8v6',
  workspace: 'M2 5h8l2 3h10v12H2z M2 11h20',
  runs: 'M2 12h5l3-8 4 16 3-8h5',
  models: 'M12 2 3 7v10l9 5 9-5V7z M3 7l9 5 9-5 M12 12v10',
  evaluation: 'M3 3v18h18 M8 16v-5 M13 16V5 M18 16V8',
  prompts: 'M4 5h16v12H9l-5 4z M8 9h8 M8 13h4',
  skills: 'm13 2-9 12h7l-1 8 10-13h-8z',
  extensions: 'M4 5h6V4a2 2 0 1 1 4 0v1h6v6h1a2 2 0 1 1 0 4h-1v5H4z',
  memory: 'M4 4h16v16H4z M8 4v16 M11 9h5 M11 13h3',
  todos: 'M5 4h14v17H5z M9 3h6v3H9z M9 13l2 2 4-5',
  matters: 'M3 6h18v14H3z M7 6V3h10v3 M9 11h6',
  review: 'M4 3h15v18H4z M8 9h7 M8 14l2 2 5-5',
  supplement: 'M4 3h10l6 6v12H4z M14 3v6h6 M9 14h6 M12 11v6',
  history: 'M3 5v5h5 M3 10a9 9 0 1 1 0 5 M12 7v5l4 2',
  result: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0 M8 12l3 3 5-6',
  process: 'm4 16 12-12 4 4-12 12H4z M13 7l4 4',
  original: 'M3 4h18v16H3z M3 17l5-5 3 3 4-4 6 6',
  assistant: 'M12 3q0 9 9 9-9 0-9 9 0-9-9-9 9 0 9-9z M19 2v5 M16.5 4.5h5',
  team: 'M14 9a4 4 0 1 1-8 0 4 4 0 1 1 8 0 M2 21a8 7 0 0 1 16 0 M17 5q6 4 0 8 M19 15q3 1 3 6',
  account: 'M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0 M4 21a8 6 0 0 1 16 0',
};

export function EntryIcon({ name }: { name: EntryKey }) {
  return <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={icons[name]} /></svg>;
}
