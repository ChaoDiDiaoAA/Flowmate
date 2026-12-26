import { useState } from 'react';
import type { DocumentRef } from '@flowmate/contracts';
import './reader.css';

export type EvidenceRef = { document: DocumentRef; page: number; field?: string; jobId?: number };
export type Evidence = {
  text: string; boxes: { x: number; y: number; width: number; height: number }[];
  url?: string; mime: string; history: { candidateId: number; sequence: number; total: string; currency: string; state: 'pending' | 'accepted' | 'rejected' }[]
};
export function EvidenceViewer({ target, content, onClose }: { target: EvidenceRef; content: Evidence; onClose(): void }) {
  const [scale, setScale] = useState(1);
  return <section className="fm-evidence" aria-label="原件证据">
    <header><button onClick={onClose}>返回列表</button><strong>原件 {target.document.id} · 第 {target.page} 页</strong>
      <button disabled={scale === 1} onClick={() => setScale(n => n - .5)}>缩小</button>
      <output>{scale * 100}%</output>
      <button disabled={scale >= 3} onClick={() => setScale(n => n + .5)}>放大</button></header>
    <div className="evidence-sheet" tabIndex={0} aria-label="原件预览">
      {content.url && content.mime.startsWith('image/') && <div style={{ width: scale * 100 + '%', position: 'relative' }}>
        <img src={content.url} alt={'原件第 ' + target.page + ' 页'} />
        {content.boxes.map(({ x, y, width, height }, index) => <span key={index} className="evidence-box"
          style={{ left: x * 100 + '%', top: y * 100 + '%', width: width * 100 + '%', height: height * 100 + '%' }} />)}
      </div>}
      {content.url && content.mime === 'application/pdf' && <a href={content.url + '#page=' + target.page} target="_blank" rel="noopener noreferrer">打开 PDF 原页</a>}
      <p style={{ fontSize: scale + 'em' }}>{content.text}</p>
    </div>
    <ReviewHistory items={content.history} />
  </section>;
}

export function ReviewHistory({items}: {items: Evidence['history']}) {
  if (!items.length) return null;
  return <section aria-label="复核历史"><h3>复核历史</h3><ol>
    {items.map(row => <li key={row.candidateId}>第 {row.sequence} 版 · {row.currency} {row.total} · {({ pending: '待复核', accepted: '已采纳', rejected: '已退回' })[row.state]}</li>)}
  </ol></section>;
}
