import { expect, test } from 'bun:test';
import { baselineErrors, matchesApprovalSource } from '../support/finance-scenarios.ts';

test('equal amounts cannot hide swapped documents or stale receipts', () => {
  const original = 'FM-231 FS-831 TR-1218 ¥1,286.00';
  const revision = 'FM-240 FS-840 TR-1220 ¥1,286.00';
  expect(matchesApprovalSource(98, original)).toBe(true);
  expect(matchesApprovalSource(102, revision)).toBe(true);
  expect(matchesApprovalSource(102, original)).toBe(false);
  expect(matchesApprovalSource(98, original.replace('TR-1218', 'TR-1220'))).toBe(false);
  expect(matchesApprovalSource(102, revision + ' FS-831')).toBe(false);
});

test('personal catalogue rejects a team row even if the row count is unchanged', () => {
  const menu = ['我的待办', '我的事项', 'OA 审批', '票据复核', '补充材料', '工作区', '深度研究', '运行记录', '处理结果', '长期记忆'];
  const rows = Array.from({length:103}, (_,i) => 'S' + (i + 1) + ' · 2 条消息');
  expect(baselineErrors('c', menu, rows)).toEqual([]);
  rows[101] = 'S10235 · 2 条消息';
  expect(baselineErrors('c', menu, rows)).toEqual(['c: S102']);
  expect(baselineErrors('c', menu.slice(1), rows)).toEqual(['c: 我的待办', 'c: S102', 'c: count']);
});
