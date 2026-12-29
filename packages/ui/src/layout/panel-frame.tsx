import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';

const defaults = { sidebar: 240, assistant: 380 };
type Widths = typeof defaults;
type Side = keyof Widths;
type Pane = 'assistant' | 'content';

export function fitPanels(width: number, preferred = defaults): Widths {
  if (width < 724) return { sidebar: 0, assistant: 0 };
  const sidebar = width < 1200 ? 64 : Math.min(Math.max(200, preferred.sidebar), width - 660);
  return { sidebar, assistant: Math.min(Math.max(300, preferred.assistant), width - sidebar - 360) };
}

export interface PanelFrameProps {
  navigation: ReactNode;
  children: ReactNode;
  assistant: ReactNode;
  mobileNavigation?: ReactNode;
  theme?: 'light' | 'dark' | 'system';
  resizePanel?: (widths: Widths) => void;
}

export function PanelFrame({ navigation, children, assistant, mobileNavigation, theme = 'system', resizePanel }: PanelFrameProps) {
  const frame = useRef<HTMLDivElement>(null);
  const navigationPane = useRef<HTMLElement>(null);
  const menu = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const returnToMenu = useRef(false);
  const navigationTop = useRef(0);
  const [width, setWidth] = useState(1200);
  const [active, setActive] = useState<Pane>('content');
  const [preferred, setPreferred] = useState(defaults);
  const drag = useRef<{ side: Side; id: number; x: number; initial: number; next: Widths } | null>(null);
  const fitted = fitPanels(width, preferred);
  const single = width < 724;
  const wide = width >= 1200;

  useLayoutEffect(() => {
    const root = frame.current!;
    const measure = () => {
      if (root.clientWidth < 724 && navigationPane.current?.contains(document.activeElement)) {
        returnToMenu.current = true;
      }
      setWidth(root.clientWidth);
    };
    const observer = new ResizeObserver(measure);
    measure();
    observer.observe(root);
    return () => observer.disconnect();
  }, []);

  useLayoutEffect(() => {
    drag.current = null;
    frame.current?.style.setProperty('--fm-left', fitted.sidebar + 'px');
    frame.current?.style.setProperty('--fm-right', fitted.assistant + 'px');
  }, [width, fitted.sidebar, fitted.assistant]);

  useLayoutEffect(() => {
    if (single) {
      if (returnToMenu.current) opener.current?.focus({ preventScroll: true });
      returnToMenu.current = false;
      return;
    }
    if (menu.current?.open) {
      menu.current.close();
      const nav = navigationPane.current;
      const target = nav?.querySelector<HTMLElement>('[aria-current="page"]') ?? nav?.querySelector<HTMLElement>('button:not(:disabled)');
      target?.focus({ preventScroll: true });
    }
    if (navigationPane.current) navigationPane.current.scrollTop = navigationTop.current;
  }, [single]);

  function commit(next: Widths) {
    setPreferred(next);
    resizePanel?.(next);
  }

  function separator(side: Side) {
    const left = side === 'sidebar';
    if (single || (left && width < 1200)) return null;
    const min = left ? 200 : 300;
    const max = width - 360 - fitted[left ? 'assistant' : 'sidebar'];
    const clamp = (value: number) => Math.round(Math.min(max, Math.max(min, value)));
    const direction = left ? 1 : -1;
    const property = left ? '--fm-left' : '--fm-right';
    return <div className="fm-divider" role="separator" aria-orientation="vertical" tabIndex={0}
      aria-label={left ? '导航宽度' : '助手宽度'} aria-valuenow={fitted[side]} aria-valuemin={min} aria-valuemax={max}
      style={{ [left ? 'left' : 'right']: 'calc(var(' + property + ') - 4px)' }}
      onPointerDown={event => {
        if (drag.current || event.button !== 0) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        drag.current = { side, id: event.pointerId, x: event.clientX, initial: fitted[side], next: preferred };
      }}
      onPointerMove={event => {
        const current = drag.current;
        if (!current || current.id !== event.pointerId || current.side !== side) return;
        const value = clamp(current.initial + direction * (event.clientX - current.x));
        current.next = { ...preferred, [side]: value };
        // Preview only the column size. Commit the preference once on release.
        frame.current?.style.setProperty(property, value + 'px');
      }}
      onPointerUp={event => {
        const current = drag.current;
        if (current?.id !== event.pointerId) return;
        drag.current = null;
        commit(current.next);
      }}
      onLostPointerCapture={event => {
        if (drag.current?.id !== event.pointerId) return;
        drag.current = null;
        frame.current?.style.setProperty(property, fitted[side] + 'px');
      }}
      onKeyDown={event => {
        if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
        event.preventDefault();
        const delta = (event.key === 'ArrowRight' ? 1 : -1) * direction * (event.shiftKey ? 50 : 10);
        const value = event.key === 'Home' ? min : event.key === 'End' ? max : clamp(fitted[side] + delta);
        commit({ ...preferred, [side]: value });
      }} />;
  }

  // Keep the same main element when the workspace moves its navigation below the content.
  if (mobileNavigation) return <div ref={frame} className="fm-frame mobile-workspace" data-theme={theme}>
    <main key="content">{children}</main>
    {mobileNavigation}
  </div>;

  return <div ref={frame} className="fm-frame" data-theme={theme} data-single={single}
    data-compact={width < 1200 && !single}
    style={{ '--fm-left': fitted.sidebar + 'px', '--fm-right': fitted.assistant + 'px' } as CSSProperties}>
    <div className="fm-switch" hidden={!single}>
      <button type="button" ref={opener} aria-haspopup="dialog" onClick={() => {
        if (!menu.current) return;
        menu.current.returnValue = '';
        menu.current.showModal();
        menu.current.scrollTop = navigationTop.current;
      }}>全部功能</button>
      {(['content', 'assistant'] as const).map(pane =>
        <button type="button" key={pane} aria-pressed={active === pane} onClick={() => setActive(pane)}>
          {pane === 'content' ? '工作台' : '助手'}
        </button>)}
    </div>
    <nav ref={navigationPane} hidden={single}
      style={wide ? { margin: '12px 0 12px 12px', borderRadius: 26 } : undefined}
      onScroll={event => { navigationTop.current = event.currentTarget.scrollTop; }}>
      {!single && navigation}
    </nav>
    <main key="content" hidden={single && active !== 'content'} onFocusCapture={() => setActive('content')}>{children}</main>
    <aside hidden={single && active !== 'assistant'} onFocusCapture={() => setActive('assistant')}
      style={wide ? { margin: '12px 12px 12px 0', borderRadius: 26 } : undefined}>{assistant}</aside>
    <dialog className="fm-confirm fm-navigation" ref={menu} aria-label="全部功能" closedby="any"
      onScroll={event => { navigationTop.current = event.currentTarget.scrollTop; }}
      onClose={event => {
        if (event.target !== event.currentTarget || !single) return;
        if (event.currentTarget.returnValue === 'navigate') setActive('content');
        opener.current?.focus({ preventScroll: true });
      }}>
      <button type="button" aria-label="关闭" onClick={() => menu.current?.close()}>×</button>
      {single && navigation}
    </dialog>
    {separator('sidebar')}{separator('assistant')}
  </div>;
}
