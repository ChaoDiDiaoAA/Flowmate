import type { Result, SourceRef } from '@flowmate/contracts';
import { MAX_INVOICE_BLOCKS_PER_PAGE, SourceRefSchema } from '../../../../packages/contracts/src/invoice.ts';

export async function readInvoiceEvidence(reference: SourceRef, current: () => boolean,
  readError: (result: Result<unknown>) => string = () => '无法读取原文，请重试。') {
  if (!current()) return null;
  const source = SourceRefSchema.parse(reference);
  const index = await window.flowmate.listDocumentPages({ documentId: source.documentId });
  if (!current()) return null;
  if (!index.ok) throw new Error(readError(index));
  if (index.data.documentRef.id !== source.documentId || index.data.documentRef.version !== source.version
    || index.data.parsedArtifactId !== source.artifactId || !index.data.pages.some(page => page.page === source.page)) {
    throw new Error('已保存的来源与当前发票不匹配。');
  }
  let afterBlockId: string | null = null;
  const texts: string[] = [];
  const visited = new Set<string>();
  for (;;) {
    const result = await window.flowmate.readDocumentPage({ documentId: source.documentId, page: source.page, afterBlockId, limit: 50 });
    if (!current()) return null;
    if (!result.ok) throw new Error(readError(result));
    const page = result.data;
    if (page.documentRef.id !== source.documentId || page.documentRef.version !== source.version
      || page.parsedArtifactId !== source.artifactId || page.page !== source.page) {
      throw new Error('复核时，已解析的来源发生了变化。');
    }
    for (const block of page.blocks) {
      if (visited.has(block.id)) throw new Error('来源内容未能完整读取，请重试。');
      visited.add(block.id);
      if (source.blockId === null || source.blockId === block.id) texts.push(block.text);
    }
    if ((source.blockId !== null && texts.length) || page.nextAfterBlockId === null) break;
    if (page.nextAfterBlockId === afterBlockId || visited.size >= MAX_INVOICE_BLOCKS_PER_PAGE) throw new Error('无法读取下一段来源，请重试。');
    afterBlockId = page.nextAfterBlockId;
  }
  const text = texts.join('\n');
  return { text, error: !texts.length ? '未找到引用所指的原文。'
    : source.quote !== null && !text.includes(source.quote) ? '已解析的原文中未找到这段引文。' : null };
}
