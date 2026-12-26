import { useEffect, useRef, useState } from 'react';
import type { EvidenceRef } from '../../../../packages/ui/src/evidence/evidence-viewer.tsx';
import { EvidenceReader } from './reader.tsx';

type Link = { label: string; source: EvidenceRef };
export function EvidenceList({ scope, links }: { scope: string; links: Link[] }) {
  return <CitationList key={scope} links={links} scope={scope} />;
}
function CitationList({ scope, links }: { scope: string; links: Link[] }) {
  const [target, setTarget] = useState<EvidenceRef | null>(null);
  const opener = useRef<HTMLButtonElement | null>(null);
  const list = useRef<HTMLDivElement | null>(null);
  const offset = useRef(0);
  useEffect(() => {
    function restore() {
      setTarget(null);
      requestAnimationFrame(() => {
        if (list.current) list.current.scrollTop = offset.current;
        opener.current?.focus({ preventScroll: true });
      });
    }
    window.addEventListener('popstate', restore);
    return () => window.removeEventListener('popstate', restore);
  }, []);
  return <>
    <div hidden={!!target} ref={list} className="citation-list" aria-label="原件列表">
      {links.map(({ label, source }) => <button type="button" key={JSON.stringify([source.document.id, source.document.version, source.field, source.page, source.jobId, label])}
        onClick={event => {
          opener.current = event.currentTarget;
          offset.current = list.current?.scrollTop ?? 0;
          history.pushState({ ...history.state, evidence: true }, '');
          setTarget(structuredClone(source));
        }}>{label} · 第 {source.page} 页</button>)}
    </div>
    {target && <EvidenceReader scope={scope} target={target} onClose={() => history.back()} />}
  </>;
}
