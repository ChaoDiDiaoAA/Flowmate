import { useEffect, type ReactNode, useState } from 'react';
import './settings-workbench.css';

const settingsCategories = [
  { title: '偏好', entries: [{ id: 'General', label: '常规' }] },
  { title: '连接与能力', entries: [
    { id: 'LLM', label: '模型' }, { id: 'Connections', label: '连接' },
    { id: 'Memory', label: '长期记忆' }, { id: 'Skills', label: '技能' },
  ] },
  { title: '运行与支持', entries: [{ id: 'Performance', label: '运行与后台' }, { id: 'Diagnostics', label: '诊断' }] },
] as const;
type SettingsEntry = typeof settingsCategories[number]['entries'][number];
const settingsEntries = settingsCategories.flatMap<SettingsEntry>(group => [...group.entries]);
export type SettingsTab = SettingsEntry['id'];
const SETTINGS_CATEGORY = 'flowmate.settings-category';

export function readSettingsTab(): SettingsTab {
  try {
    const stored = localStorage.getItem(SETTINGS_CATEGORY);
    return settingsEntries.find(item => item.id === stored)?.id ?? 'General';
  } catch { return 'General'; }
}

export function rememberSettingsTab(tab: SettingsTab) {
  try { localStorage.setItem(SETTINGS_CATEGORY, tab); } catch { /* The selected category still works in this window. */ }
}

export function SettingsWorkbench({ tab, heading, onSelect, status, children, hidden, onBack, sectionLabel }: {
  sectionLabel?: string;
  onBack(): void;
  tab: SettingsTab | null; heading: string; onSelect(tab: SettingsTab): void; status?: ReactNode; children: ReactNode; hidden?: boolean;
}) {
  if (tab === null) return <section className="page-content">
    {sectionLabel && <div className="work-memory-context"><span>{sectionLabel}</span><small>桌面端</small></div>}
    <header className="page-heading"><h1>{heading}</h1></header>
    {status}
    {children}
  </section>;
  const label = settingsEntries.find(entry => entry.id === tab)?.label;
  return <section className="settings-workbench" hidden={hidden}>
    <header className="settings-page-heading"><h1>{heading}</h1><button type="button" className="secondary-button" onClick={onBack}>返回上一页</button></header>
    {status}
    <div className="settings-workbench-layout">
      <div className="settings-navigation" role="tablist" aria-label="设置分类">
        {settingsCategories.map(group => <div key={group.title} className="settings-navigation-group" role="presentation">
          <p aria-hidden="true">{group.title}</p>
          {group.entries.map(entry => <button key={entry.id} type="button" role="tab" id={`settings-tab-${entry.id}`}
            aria-controls="active-settings-panel" aria-selected={entry.id === tab} tabIndex={entry.id === tab ? 0 : -1}
            onClick={() => onSelect(entry.id)} onKeyDown={event => {
              const index = settingsEntries.findIndex(item => item.id === entry.id);
              const step = ['ArrowRight', 'ArrowDown'].includes(event.key) ? 1 : -1;
              let next: SettingsEntry | undefined;
              if (event.key === 'Home') next = settingsEntries[0];
              else if (event.key === 'End') next = settingsEntries.at(-1);
              else if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.key))
                next = settingsEntries[(index + step + settingsEntries.length) % settingsEntries.length];
              if (!next) return;
              event.preventDefault();
              onSelect(next.id);
              document.getElementById(`settings-tab-${next.id}`)?.focus();
            }}>{entry.label}</button>)}
        </div>)}
      </div>
      <div className="settings-content" id="active-settings-panel" role="tabpanel" aria-labelledby={`settings-tab-${tab}`}>
        <h2 className="settings-category-title">{label}</h2>
        {children}
      </div>
    </div>
  </section>;
}

export function SettingsSection({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
  return <section className="settings-section" aria-label={title}>
    <header><h3>{title}</h3>{description && <p>{description}</p>}</header>
    {children}
  </section>;
}

export function SettingRow({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
  return <div className="settings-row">
    <div><strong>{title}</strong>{description && <p>{description}</p>}</div>
    <div className="settings-row-actions">{children}</div>
  </div>;
}

export function ResearchWebConnection({ ready, onOpen }: { ready: boolean; onOpen(): void }) {
  const [connection, setConnection] = useState<'checking' | 'configured' | 'missing' | 'unknown'>('checking');
  useEffect(() => {
    if (!ready) return;
    let active = true;
    void window.flowmate.queryResearchWebStatus().then(result => {
      if (!active) return;
      if (!result.ok) setConnection('unknown');
      else setConnection(result.data.configured ? 'configured' : 'missing');
    }).catch(() => { if (active) setConnection('unknown'); });
    return () => { active = false; };
  }, [ready]);
  const labels = { checking: '正在检查', configured: '已配置', missing: '未配置', unknown: '暂无法确认' };
  return <SettingRow title="网页搜索" description="供深度研究查找公开资料。">
    <span className="settings-status" data-ready={ready && connection === 'configured'}>{ready ? labels[connection] : '暂不可用'}</span>
    <button type="button" className="secondary-button" onClick={onOpen}>打开深度研究</button>
  </SettingRow>;
}
