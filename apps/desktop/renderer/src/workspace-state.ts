import type { WorkspaceChange, WorkspaceSelection, WorkspaceSnapshot } from '@flowmate/contracts';
import { WorkspaceFocusSchema, type WorkspaceFocus } from '@flowmate/contracts';

export function readWorkspaceFocus(storage: Pick<Storage, 'getItem'>): WorkspaceFocus | null {
  try {
    const raw = storage.getItem('flowmate.workspace-focus.v1');
    const parsed = WorkspaceFocusSchema.safeParse(raw === null ? null : JSON.parse(raw));
    return parsed.success ? parsed.data : null;
  } catch { return null; }
}
export function saveWorkspaceFocus(storage: Pick<Storage, 'setItem'>, focus: WorkspaceFocus): boolean {
  try { storage.setItem('flowmate.workspace-focus.v1', JSON.stringify(WorkspaceFocusSchema.parse(focus))); return true; }
  catch { return false; }
}

export type WorkspaceStatus = 'loading' | 'saving' | 'ready' | 'error' | 'conflict' | 'unknown' | 'blocked';
export type WorkspaceState = { confirmed: WorkspaceSnapshot | null; hostEpoch: number; requestToken: number;
  status: WorkspaceStatus; pending: WorkspaceChange | null; message: string | null };

export function createWorkspaceState(hostEpoch = 0): WorkspaceState {
  return { confirmed: null, hostEpoch, requestToken: 0, status: 'loading', pending: null, message: null };
}
export function sameWorkspaceBasis(a: WorkspaceSnapshot | null, b: WorkspaceSnapshot | null): boolean {
  return a?.documentRef?.id === b?.documentRef?.id && a?.documentRef?.version === b?.documentRef?.version
    && a?.jobId === b?.jobId && a?.sessionId === b?.sessionId && a?.candidateRef?.id === b?.candidateRef?.id
    && a?.candidateRef?.sequence === b?.candidateRef?.sequence;
}
export function resetWorkspaceHost(state: WorkspaceState, hostEpoch: number): WorkspaceState {
  return { ...state, hostEpoch, requestToken: 0, status: 'loading', pending: null, message: null };
}
export function beginWorkspaceRequest(state: WorkspaceState, requestToken: number,
  status: 'loading' | 'saving', pending: WorkspaceChange | null = null): WorkspaceState {
  return { ...state, requestToken, status, pending, message: null };
}
export function sameWorkspaceSelection(a: WorkspaceSelection | null, b: WorkspaceSelection | null): boolean {
  if (!a || !b) return a === b;
  if (a.kind !== b.kind || a.target !== b.target || a.targetId !== b.targetId || a.targetVersion !== b.targetVersion) return false;
  if (a.kind === 'field' && b.kind === 'field') return a.fieldPath === b.fieldPath;
  if (a.kind === 'line' && b.kind === 'line') return a.lineIndex === b.lineIndex;
  return a.kind === 'source' && b.kind === 'source' && a.artifactId === b.artifactId && a.page === b.page && a.block === b.block;
}
export function acceptWorkspaceSnapshot(state: WorkspaceState, hostEpoch: number, requestToken: number,
  snapshot: WorkspaceSnapshot): WorkspaceState {
  if (hostEpoch !== state.hostEpoch || requestToken !== state.requestToken
    || state.confirmed && (snapshot.revision < state.confirmed.revision
      || snapshot.revision === state.confirmed.revision && (!sameWorkspaceBasis(snapshot, state.confirmed)
        || snapshot.activeView !== state.confirmed.activeView
        || !sameWorkspaceSelection(snapshot.selection, state.confirmed.selection)))) return state;
  return { ...state, confirmed: snapshot, status: snapshot.invalidReferences.length ? 'blocked' : 'ready', pending: null,
    message: snapshot.invalidReferences.length ? '工作区中的资料已失效。修复资料后请刷新工作区。' : null };
}
export function failWorkspaceRequest(state: WorkspaceState, hostEpoch: number, requestToken: number,
  message: string, status: 'error' | 'conflict' | 'unknown' | 'blocked'): WorkspaceState {
  if (hostEpoch !== state.hostEpoch || requestToken !== state.requestToken) return state;
  return { ...state, status, message, pending: null };
}
export function workspaceReady(state: WorkspaceState): boolean {
  return state.status === 'ready' && state.confirmed !== null && state.confirmed.invalidReferences.length === 0;
}
export const invoiceFieldLabels: Readonly<Record<string, string>> = {
  invoiceNumber: '发票号码', issueDate: '开票日期', sellerName: '销售方名称', sellerTaxId: '销售方纳税人识别号',
  buyerName: '购买方名称', buyerTaxId: '购买方纳税人识别号', currency: '币种', netAmount: '金额', taxAmount: '税额',
  totalAmount: '价税合计', description: '项目名称', quantity: '数量', unit: '单位', unitPrice: '单价', taxRate: '税率',
};

export function selectionLabel(selection: WorkspaceSelection | null): string {
  if (!selection) return '未选中内容';
  if (selection.kind === 'line') return `第 ${selection.lineIndex + 1} 行`;
  if (selection.kind === 'source') {
    if (selection.page === undefined) return '选中的来源片段';
    return selection.block ? `第 ${selection.page} 页的片段` : `第 ${selection.page} 页`;
  }
  const parts = selection.fieldPath.split('.');
  const field = invoiceFieldLabels[parts.at(-1)!] ?? '所选字段';
  return `${parts[0] === 'lines' ? `第 ${Number(parts[1]) + 1} 行 · ` : ''}${field}`;
}
