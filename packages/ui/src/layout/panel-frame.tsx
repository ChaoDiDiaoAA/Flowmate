import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';

const defaults = { sidebar: 240, assistant: 380 };
type Widths = typeof defaults;
type Side = keyof Widths;
type Pane = Side | 'content';

export function fitPanels(width: number, preferred = defaults): Widths {
  if (width < 724) return { sidebar: 0, assistant: 0 };
  const sidebar = width < 1200 ? 64 : Math.min(Math.max(200, preferred.sidebar), width - 660);
  return { sidebar, assistant: Math.min(Math.max(300, preferred.assistant), width - sidebar - 360) };
}

export interface PanelFrameProps {
  navigation: ReactNode;
  children: ReactNode;
  assistant: ReactNode;
  theme?: 'light' | 'dark' | 'system';
  resizePanel?: (widths: Widths) => void;
}

export function PanelFrame({ navigation, children, assistant, theme = 'system', resizePanel }: PanelFrameProps) {
  const frame = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(1200);
  const [active, setActive] = useState<Pane>('content');
  const [preferred, setPreferred] = useState(defaults);
  const drag = useRef<{ side: Side; id: number; x: number; initial: number; next: Widths } | null>(null);
  const fitted = fitPanels(width, preferred);
  const single = width < 724;

  useLayoutEffect(() => {
    const root = frame.current!;
    const measure = () => setWidth(root.clientWidth);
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

  return <div ref={frame} className="fm-frame" data-theme={theme} data-single={single}
    data-compact={width < 1200 && !single}
    style={{ '--fm-left': fitted.sidebar + 'px', '--fm-right': fitted.assistant + 'px' } as CSSProperties}>
    <div className="fm-switch" hidden={!single}>
      {(['sidebar', 'content', 'assistant'] as const).map(pane =>
        <button type="button" key={pane} aria-pressed={active === pane} onClick={() => setActive(pane)}>
          {{ sidebar: '导航', content: '工作台', assistant: '助手' }[pane]}
        </button>)}
    </div>
    <nav hidden={single && active !== 'sidebar'} onFocusCapture={() => setActive('sidebar')}>{navigation}</nav>
    <main hidden={single && active !== 'content'} onFocusCapture={() => setActive('content')}>{children}</main>
    <aside hidden={single && active !== 'assistant'} onFocusCapture={() => setActive('assistant')}>{assistant}</aside>
    {separator('sidebar')}{separator('assistant')}
  </div>;
}
