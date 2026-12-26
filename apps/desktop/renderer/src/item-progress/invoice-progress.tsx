import { memo } from 'react';
import type { ItemProgress } from '../../../../../packages/core/src/personal-agent/coordination.ts';

const labels = { pending: '可继续', waiting: '等待处理', running: '办理中', review: '待复核', disposed: '已处置' };

/** Desktop navigation keeps the original item and attempt together. */
export const InvoiceProgress = memo(function InvoiceProgress({ progress, active, open }: {
  progress: ItemProgress; active: boolean; open(itemId: number, attemptId: number | null): void;
}) {
  const { item, attemptId, reason } = progress;
  return <button type="button" className="invoice-work-option" aria-pressed={active}
    onClick={() => open(item.itemId, attemptId)}>
    <strong>发票 {item.document.id} · {item.document.version}</strong>
    <span>{labels[item.state]}{attemptId !== null && ' · 尝试 ' + attemptId}</span>
    {reason && <small>{reason}</small>}
  </button>;
});
