import { themes, type usePreferences } from './use-preferences';

export function Preferences({ settings, update, temporary }: ReturnType<typeof usePreferences>) {
  return <section className="preferences">
    <h2>外观</h2>
    <div className="theme-options">{(Object.keys(themes) as (keyof typeof themes)[]).map(theme =>
      <button key={theme} aria-pressed={settings.theme === theme} onClick={() => update({ theme })}>
        <span aria-hidden="true" className={'preview ' + theme} />{themes[theme]}
      </button>)}</div>
    <label><span>精简回答<small>仅用于后续请求。历史回答和记忆授权保持不变。</small></span>
      <input type="checkbox" role="switch" checked={settings.concise} onChange={e => update({ concise: e.target.checked })} />
    </label>
    <p role="status">{temporary ? '浏览器无法保存设置，本次更改仅在当前页生效。' : '设置保存在此浏览器，仅当前账号可用。'}</p>
  </section>;
}
