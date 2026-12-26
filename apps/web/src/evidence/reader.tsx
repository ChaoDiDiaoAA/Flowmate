import { useEffect, useState } from 'react';
import { EvidenceViewer, ReviewHistory, type EvidenceRef, type Evidence } from '../../../../packages/ui/src/evidence/evidence-viewer.tsx';

export function EvidenceReader(props: { scope: string; target: EvidenceRef; onClose(): void }) {
  const { scope, target } = props;
  return <OriginalPage key={JSON.stringify([scope, target.document.id, target.document.version, target.page, target.field, target.jobId])} {...props} />;
}
function OriginalPage({ target, onClose }: { target: EvidenceRef; onClose(): void }) {
  const [content, setContent] = useState<Evidence | null>(null);
  const [history, setHistory] = useState<Evidence['history']>([]);
  const [failed, setFailed] = useState(false);
  const [attempt, retry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    const base = '/api/v1/documents/' + target.document.id;
    const query = '?version=' + encodeURIComponent(target.document.version);
    const field = target.field ? '&field=' + encodeURIComponent(target.field) : '';
    let url: string | undefined;
    const release = () => { if (url) URL.revokeObjectURL(url); url = undefined };
    const reset = () => { controller.abort(); release(); setHistory([]); setContent(null); setFailed(true) };
    const read = async (path: string) => {
      const result = await fetch(path, { signal, cache: 'no-store' });
      if (!result.ok) throw Error('not_found');
      return result;
    };
    async function load() {
      const [page, original] = await Promise.all([
        read(base + '/pages/' + target.page + query + field).then(r => r.json()),
        read(base + '/original' + query).then(r => r.blob()),
      ]);
      if (signal.aborted) return;
      if (page.version !== target.document.version || page.page !== target.page || typeof page.text !== 'string'
        || !Array.isArray(page.boxes)) throw Error('mismatch');
      if (['image/jpeg', 'image/png', 'application/pdf'].includes(original.type)) {
        url = URL.createObjectURL(original);
        if (original.type.startsWith('image/')) {
          const image = new Image(); image.src = url;
          await image.decode();
        }
      }
      if (!signal.aborted) setContent({ text: page.text, boxes: page.boxes, url, mime: original.type, history: [] });
    }
    setContent(null); setFailed(false); setHistory([]);
    if (target.jobId) void read('/api/v1/jobs/' + target.jobId + '/history?limit=100').then(r => r.json()).then(data => {
      if (!signal.aborted && Array.isArray(data.items) && data.items.every((row: { jobId: number }) => row.jobId === target.jobId))
        setHistory(data.items);
    }).catch(() => { if (!signal.aborted) setHistory([]); });
    void load().catch(() => { if (!signal.aborted) { release(); setFailed(true); } });
    window.addEventListener('flowmate:session-change', reset);
    window.addEventListener('pagehide', reset);
    return () => { controller.abort(); release(); window.removeEventListener('flowmate:session-change', reset); window.removeEventListener('pagehide', reset) };
  }, [attempt, target.document.id, target.document.version, target.page, target.field, target.jobId]);
  if (content) return <EvidenceViewer target={target} content={{...content,history}} onClose={onClose} />;
  return <section><button onClick={onClose}>返回列表</button>{failed ? <p role="alert">无法读取该版本，请核对原件权限。<button onClick={() => retry(n => n + 1)}>重新核对</button></p> : <p role="status">正在读取原件…</p>}<ReviewHistory items={history}/></section>;
}
