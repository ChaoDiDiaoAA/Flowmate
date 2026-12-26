import { z } from 'zod';

export const folderName = z.string().transform(value => value.normalize('NFKC').trim())
  .refine(value => [...value].length >= 1 && [...value].length <= 32 && !/[\u0000-\u001f\u007f]/.test(value));
export const folderInput = z.object({ name: folderName }).strict();
export const folderReceipt = z.object({ id: z.number().int().positive().safe(), name: folderName, rev: z.number().int().positive().safe() }).strict();
export const folderPage = z.object({
  items: z.array(folderReceipt.extend({
    sessionCount: z.number().int().nonnegative().safe(), memoryCount: z.number().int().nonnegative().safe().optional(),
  })), next: z.string().nullable()
}).strict();
export type PrivateFolder = z.infer<typeof folderPage>['items'][number];
export type FolderReceipt = z.infer<typeof folderReceipt>;
