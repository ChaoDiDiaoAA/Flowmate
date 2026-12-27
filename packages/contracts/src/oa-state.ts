import {z} from 'zod';
export const approvalState=z.enum(['DRAFT','QUEUED','SENDING','PENDING','UNKNOWN','HOLD','APPROVED','REJECTED','CANCELED']);
export type ApprovalState=z.infer<typeof approvalState>;
export const revisionRequest=z.object({expectedRevision:z.number().int().positive().safe(),
  expectedSeq:z.number().int().nonnegative().safe(),reason:z.string().trim().min(1).max(1000)}).strict();
export type RevisionRequest=z.infer<typeof revisionRequest>;
export type ClaimNotice={claimId:string;stateSeq:number};
