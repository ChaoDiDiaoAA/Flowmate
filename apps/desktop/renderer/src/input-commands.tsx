import { useEffect, useRef, useState, type RefObject } from 'react';
import type { InputCommandItem } from '@flowmate/contracts';
import { skillIntroduction } from './skill-introductions.ts';

const introduction = (item: InputCommandItem) => item.group === 'Skills' ? skillIntroduction(item.description) : item.description;

export function InputCommands({ input, onChange, onSend, composerRef, sessionId, ready, busy, example }: {
  example?():void;
  input: string; onChange(text: string): void; onSend(): void; composerRef: RefObject<HTMLTextAreaElement | null>;
  sessionId: number | null; ready: boolean; busy: boolean;
}) {
  const [items, setItems] = useState<readonly InputCommandItem[]>([]), [selected, setSelected] = useState(0);
  const [dismissed, setDismissed] = useState(false), [error, setError] = useState<string | null>(null);
  const reads = useRef(0), alive = useRef(true), composing = useRef(false);
  const query = input.startsWith('/') && !/\s/.test(input) ? input.slice(1).toLowerCase() : null;
  const [picking,showSkills]=useState(false);
  const skillsOnly=!!example && picking;
  const matches = skillsOnly ? items.filter(item=>item.group==='Skills') :
    query === null ? [] : items.filter(item => item.text.toLowerCase().includes(query));
  const open = matches.length > 0 && !dismissed;
  useEffect(() => { alive.current = true; return () => { alive.current = false; reads.current++; }; }, []);
  useEffect(() => { setDismissed(false); setSelected(0); showSkills(false); }, [input,sessionId,!!example]);
  useEffect(() => {
    const token = ++reads.current; setItems([]); setError(null);
    if ((query === null && !skillsOnly) || !ready) return;
    void window.flowmate.listInputCommands(sessionId ? { sessionId } : {}).then(result => {
      if (!alive.current || reads.current !== token) return;
      if (result.ok) {
        setItems(result.data);
        if(skillsOnly&&!result.data.some(item=>item.group==='Skills'))setError('当前会话暂无可选技能。');
      } else setError(result.error.message);
    }).catch(() => { if (alive.current && reads.current === token) setError('快捷命令不可用，草稿已保留。'); });
  }, [query !== null, sessionId, ready,skillsOnly]);
  function choose(item: InputCommandItem) {
    if (!item.available || busy && item.group !== 'Skills') return;
    onChange(skillsOnly ? item.text+input.replace(/^\/skill:\S*\s*/, '') : item.text);
    showSkills(false); setDismissed(true); composerRef.current?.focus();
  }
  return <><label className="sr-only" htmlFor="agent-chat-input">消息输入框</label>
    {example&&<div className="review-assistant-actions">
      <button type="button" disabled={!ready} aria-expanded={skillsOnly&&open} aria-haspopup="listbox"
        onClick={()=>{showSkills(!picking);setDismissed(false);setSelected(0);composerRef.current?.focus()}}>选技能</button>
      <button type="button" onClick={()=>{showSkills(false);example()}}>示例问题</button>
    </div>}
    <textarea ref={composerRef} id="agent-chat-input" aria-label="消息输入框" value={input}
      aria-expanded={open} aria-controls={open ? 'input-command-list' : undefined}
      aria-activedescendant={open ? `input-command-${selected}` : undefined}
      onChange={event => onChange(event.target.value)} onCompositionStart={() => { composing.current = true; }}
      onCompositionEnd={() => { composing.current = false; }} onKeyDown={event => {
        if (composing.current || event.nativeEvent.isComposing) return;
        if(skillsOnly&&!open&&(event.key==='Enter'||event.key==='Escape')){
          event.preventDefault();event.stopPropagation();showSkills(false);return;
        }
        if (open && ['ArrowDown', 'ArrowUp', 'Escape', 'Enter'].includes(event.key) && !event.shiftKey) {
          event.preventDefault(); event.stopPropagation();
          if (event.key === 'Escape') { setDismissed(true);showSkills(false); }
          else if (event.key === 'Enter') { if (matches[selected]) choose(matches[selected]!); }
          else setSelected(index => (index + (event.key === 'ArrowDown' ? 1 : -1) + matches.length) % matches.length);
        } else if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); onSend(); }
      }} placeholder="输入消息…" rows={3} />
    {error && <p role="alert">{error}</p>}
    {open && <div id="input-command-list" role="listbox" aria-label="快捷命令" className="input-command-list">
      {matches.map((item, index) => <div key={item.group+item.name}>
        {(index === 0 || matches[index-1]?.group !== item.group) && <h4>{item.group === 'Skills' ? '技能' : '命令'}</h4>}
        <button id={`input-command-${index}`} type="button" role="option" aria-selected={selected === index}
          aria-disabled={!item.available || busy && item.group !== 'Skills'} onClick={() => choose(item)}
          className={selected === index ? 'selected' : ''} title={[introduction(item), item.reason].filter(Boolean).join('\n')}>
          <strong>{item.text}</strong><span>{introduction(item)}</span>
          <small>{!item.available ? item.reason : busy && item.group !== 'Skills' ? '请等待当前请求停止。'
            : item.assembled ? '当前会话可用' : '已配置，发送时检查'}</small>
        </button></div>)}
    </div>}
  </>;
}
