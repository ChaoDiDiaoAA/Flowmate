import type { DesktopBridge } from '@flowmate/contracts';

/** Keep the original selection order and recheck each committed version through the desktop bridge. */
export async function importInvoices(bridge: Pick<DesktopBridge, 'chooseAndImportInvoices' | 'queryDocument'>) {
  const selected = await bridge.chooseAndImportInvoices();
  if (!selected.ok) return selected;
  const items = [];
  for (const { folderName, result } of selected.data) {
    if (!result.ok) { items.push({ folderName, state: 'failed', reason: result.error.message }); continue; }
    const document = result.data.documentRef;
    const saved = await bridge.queryDocument(document.id);
    const ready = saved.ok && saved.data.documentRef.id === document.id && saved.data.documentRef.version === document.version
      && saved.data.status === 'available' && !saved.data.isHidden;
    items.push({ folderName, document, state: ready ? 'ready' : 'failed', reason: ready ? null : '请核对原件版本与解析状态' });
  }
  return { ok: true as const, data: items };
}
