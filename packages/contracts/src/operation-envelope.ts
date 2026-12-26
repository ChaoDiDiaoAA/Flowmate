import { z } from 'zod';

export const OperationKey = z.string().min(1).max(128).refine(value =>
  value.trim() === value && !/[\\/\u0000-\u001f]/.test(value) && value !== '.' && value !== '..');
const fields = {
  requestId: OperationKey, operationId: OperationKey,
  state: z.enum(['pending', 'committed', 'rejected', 'unknown']),
};
export const OperationSchema = z.object({
  ...fields, resourceId: OperationKey.nullable(), code: OperationKey.nullable(),
}).strict();
export const OperationNoticeSchema = z.object({
  ...fields, sequence: z.number().int().positive().safe(),
}).strict();
export type Operation = z.infer<typeof OperationSchema>;
export type OperationNotice = z.infer<typeof OperationNoticeSchema>;
