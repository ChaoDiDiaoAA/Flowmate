import { useEffect, useId, useRef, useState } from 'react';

const pages = {
  conversation: '本地工作台',
  'workspace-detail': '工作区',
  tasks: '处理历史',
  research: '深度研究',
};
const settings = { General: '账户与外观', Performance: '运行与后台', Diagnostics: '诊断' };
export type DesktopTarget = keyof typeof pages | keyof typeof settings;
type Position = { mode: 'local' | 'service'; connected: boolean; revision: number };
type ExecutionLocation = 'local' | 'docker';
type LocationSummary = { state: 'loading' | 'forbidden' | 'offline' | 'empty' } |
  { state: 'ready'; workspace: string; workId: number; sessionId: number; stage: number; remainingSeconds: number };
type OrganizationEntry = 'finance' | 'applicant' | 'oa';
const organizationLabels = { finance: '财务工作台', applicant: '个人工作台', oa: 'OA 审批' };

export function openDesktop(view: DesktopTarget, mode: Position['mode'], revision: number, current: Position) {
  const valid = mode === current.mode && current.revision === revision;
  return { connected: current.connected, active: valid && (current.connected || Object.hasOwn(settings, view)) ? view : null };
}

export function LocationPicker({ mode, connected, revision, onOpen, locations, entries, approvalReason, onShow }: Position & {
  onOpen: (view: DesktopTarget, mode: Position['mode'], revision: number) => void;
  locations?: Partial<Record<ExecutionLocation, LocationSummary>>;
  entries?: Partial<Record<OrganizationEntry, () => void>>;
  approvalReason?: string;
  onShow?: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const title = useId();
  const [selected, setSelected] = useState<ExecutionLocation>('local');
  const summary = locations?.[selected];
  useEffect(() => { dialog.current?.close(); }, [revision, mode]);
  useEffect(() => {
    function shortcut(event: KeyboardEvent) {
      if (event.defaultPrevented || event.repeat || event.isComposing || event.shiftKey || event.altKey ||
          !(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== 'k') return;
      if (document.querySelector('dialog[open], [aria-modal="true"]')) return;
      event.preventDefault();
      onShow?.();
      dialog.current?.showModal();
    }
    window.addEventListener('keydown', shortcut);
    return () => window.removeEventListener('keydown', shortcut);
  }, [onShow]);

  function buttons(entries: typeof pages | typeof settings) {
    return Object.entries(entries).map(([key, label]) => <button key={key} type="button"
      disabled={entries === pages && !connected} onClick={() => {
        dialog.current?.close();
        onOpen(key as DesktopTarget, mode, revision);
      }}>{label}</button>);
  }
  return <>
    <button type="button" className="desktop-command" title="快捷指令 (Ctrl+K)" aria-label="快捷指令" aria-haspopup="dialog"
      aria-keyshortcuts="Control+K Meta+K" onClick={() => { onShow?.(); dialog.current?.showModal(); }}>
      <span>快捷指令</span><kbd aria-hidden="true">Ctrl K</kbd>
    </button>
    <dialog className="desktop-locations" ref={dialog} aria-labelledby={title}>
      <header><h2 id={title}>快捷指令</h2><button type="button" aria-label="关闭快捷指令" onClick={() => dialog.current?.close()}>×</button></header>
      <p role="status">{mode === 'service' ? (connected ? '后台服务已连接' : '后台服务未连接') :
        (connected ? '桌面进程已就绪' : '桌面进程未就绪')}</p>
      {!connected && <p>请在「运行与后台」检查连接。切换页面不会启动其他服务。</p>}
      <div>{buttons(pages)}</div>
      <h3>组织入口</h3>
      {!entries && connected && <p role="status">{approvalReason ?? '当前没有经过验证的组织身份。'}</p>}
      <div>{(Object.keys(organizationLabels) as OrganizationEntry[]).map(key =>
        <button key={key} type="button" disabled={!connected || !entries?.[key]} onClick={() => {
          dialog.current?.close();
          entries?.[key]?.();
        }}>{organizationLabels[key]}</button>)}</div>
      <h3>执行位置</h3>
      <p>个人票据可在本地办理。Docker 自托管提供独立队列和结果交接。查看状态不会启动任务。</p>
      <div>
        <button type="button" aria-pressed={selected === 'local'} onClick={() => setSelected('local')}>本地模式</button>
        <button type="button" disabled={!locations?.docker || locations.docker.state === 'offline' || locations.docker.state === 'forbidden'}
          aria-pressed={selected === 'docker'} onClick={() => setSelected('docker')}>Docker 自托管</button>
      </div>
      <p role="status" data-testid="location-summary">{summary?.state === 'ready'
        ? <>{summary.workspace} · W{summary.workId} · S{summary.sessionId} · 第 {summary.stage} 阶段 · 剩余 {summary.remainingSeconds} 秒</>
        : summary ? { loading: '正在读取状态…', forbidden: '无权查看此位置', empty: '没有可查看的事项', offline: '连接已断开，未切换执行位置' }[summary.state]
          : selected === 'docker' ? '自托管状态未知，未切换执行位置' : '未接入自托管状态'}</p>
      <h3>设置</h3>
      <div>{buttons(settings)}</div>
    </dialog>
  </>;
}
