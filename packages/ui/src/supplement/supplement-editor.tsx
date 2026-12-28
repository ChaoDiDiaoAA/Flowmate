import type { DocumentRef } from '../../../contracts/src/invoice.ts';
import './supplement.css';

export type SupplementDraft = { text: string; materials: DocumentRef[] };
export function SupplementEditor({ value, change, submit, busy, documents }: {
  value: SupplementDraft; change(value: SupplementDraft): void; submit(draft: SupplementDraft): void;
  busy: boolean; documents: readonly DocumentRef[];
}) {
  const bytes = new TextEncoder().encode(value.text).length;
  const empty = !value.text.trim() && !value.materials.length;
  const stale = value.materials.some(item => !documents.some(doc => doc.id === item.id && doc.version === item.version));
  const blocked = busy || empty || bytes > 22000 || stale;
  return <form onSubmit={event => {
    event.preventDefault();
    if (!blocked) submit({ text: value.text, materials: value.materials.map(({id,version}) => ({id,version})) });
  }}>
    <label>补充说明<textarea rows={5} maxLength={22000} value={value.text} disabled={busy}
      onChange={event => change({ ...value, text:event.target.value })} /></label>
    {bytes > 22000 && <p role="alert">说明超过 22,000 字节，请缩短后再提交。</p>}
    <fieldset disabled={busy}><legend>材料来源</legend>
      {documents.map(doc => <label key={JSON.stringify([doc.id,doc.version])}>
        <input type="checkbox" checked={value.materials.some(m => m.id === doc.id && m.version === doc.version)}
          onChange={event => {
            const other = value.materials.filter(m => m.id !== doc.id);
            change({ ...value, materials:event.target.checked ? [...other, { id:doc.id,version:doc.version }] : other });
          }} />原件 {doc.id} · {doc.version}</label>)}
    </fieldset>
    {stale && <p role="alert">原件版本已变化，请重新选择。
      <button type="button" disabled={busy} onClick={() => change({ ...value, materials: [] })}>清除已选材料</button>
    </p>}
    <p>仅保存补件。已停止的事项需由负责人明确继续。</p>
    <button type="submit" disabled={blocked}>{busy ? '正在保存…' : '确认保存补件'}</button>
  </form>;
}
