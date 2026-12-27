import {z} from 'zod';
import {OperationKey} from './operation-envelope.ts';
import {providerSchema} from './oa-connection.ts';

export const draftRequest=z.object({
  workId:OperationKey,itemId:OperationKey,dispositionRequestId:OperationKey,
  provider:providerSchema,purpose:z.string().trim().min(1).max(1000),
}).strict();
export const previewRequest=z.object({expectedRevision:z.number().int().positive().safe()}).strict();
export const confirmRequest=previewRequest.extend({confirmation:z.string().uuid()});
export type DraftRequest=z.infer<typeof draftRequest>;
