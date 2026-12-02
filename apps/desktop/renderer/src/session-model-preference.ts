import { AssistantThinkingLevelSchema } from '@flowmate/contracts';
import type { AssistantThinkingLevel } from '@flowmate/contracts';

export type SessionModelPreference = { modelId?: string; thinking?: AssistantThinkingLevel };

export function sessionModelPreferenceKey(dataPath: string, sessionId: number): string {
  return `flowmate.session-model.v1:${encodeURIComponent(dataPath)}:${sessionId}`;
}

export function readSessionModelPreference(storage: Pick<Storage, 'getItem'>, key: string): SessionModelPreference {
  try {
    const stored = storage.getItem(key);
    if (!stored) return {};
    const parsed: unknown = JSON.parse(stored);
    if (!parsed || typeof parsed !== 'object') return {};
    const value = parsed as Record<string, unknown>;
    const thinking = AssistantThinkingLevelSchema.safeParse(value.thinking);
    return {
      ...(typeof value.modelId === 'string' && /^[a-zA-Z0-9._-]{1,64}$/.test(value.modelId) ? { modelId: value.modelId } : {}),
      ...(thinking.success ? { thinking: thinking.data } : {}),
    };
  } catch { return {}; }
}

export function saveSessionModelPreference(storage: Pick<Storage, 'setItem' | 'removeItem'>,
  key: string, preference: SessionModelPreference): boolean {
  try {
    if (preference.modelId === undefined && preference.thinking === undefined) storage.removeItem(key);
    else storage.setItem(key, JSON.stringify(preference));
    return true;
  } catch { return false; }
}
