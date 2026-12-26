import { z } from 'zod';
import { OperationKey } from './operation-envelope.ts';

const revision = z.number().int().positive().safe();
const minor = z.number().int().nonnegative().safe();
export const expenseReference = z.object({
  workId: OperationKey, itemId: OperationKey, dispositionRequestId: OperationKey, documentVersion: revision,
}).strict();
export const transferRequest = expenseReference.extend({ transferId: OperationKey });
export const reviewRequest = z.object({
  decision: z.enum(['ACCEPT', 'RETURN']), amountMinor: minor, taxMinor: minor,
  seller: z.string().trim().min(1).max(256), number: OperationKey, reason: z.string().trim().min(1).max(2048).optional(),
}).strict();
export const invoiceRegistration = z.object({ originalId: OperationKey }).strict();
export const expenseSnapshot = expenseReference.extend({
  expenseId: OperationKey, invoiceId: OperationKey, reviewId: OperationKey,
  amountMinor: revision, taxMinor: minor, currency: z.literal('CNY'),
});
export type ExpenseReference = z.infer<typeof expenseReference>;
export type TransferRequest = z.infer<typeof transferRequest>;
export type ReviewRequest = z.infer<typeof reviewRequest>;
export type Expense = z.infer<typeof expenseSnapshot>;
