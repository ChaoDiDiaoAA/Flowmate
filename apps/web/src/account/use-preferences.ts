import { useState } from 'react';

export const themes = { system: '跟随系统', light: '浅色', dark: '深色' };
type Settings = { theme: keyof typeof themes; concise: boolean };

export function usePreferences(scope: string) {
  const key = 'flowmate.appearance.' + scope;
  const [settings, set] = useState<Settings>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(key) ?? 'null');
      if (saved && typeof saved.theme === 'string' && Object.hasOwn(themes, saved.theme) && typeof saved.concise === 'boolean') {
        return { theme: saved.theme, concise: saved.concise };
      }
    } catch { /* The browser can block storage. */ }
    return { theme: 'system', concise: false };
  });
  const [temporary, setTemporary] = useState(false);
  function update(change: Partial<Settings>) {
    const next = { ...settings, ...change };
    set(next);
    try { localStorage.setItem(key, JSON.stringify(next)); setTemporary(false); }
    catch { setTemporary(true); }
  }
  return { settings, update, temporary };
}
