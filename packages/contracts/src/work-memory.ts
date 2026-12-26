import {z} from 'zod';

const id=z.number().int().positive().safe();
export const workConsent=z.object({
  phaseId:id,itemId:id,confirmed:z.literal(true),scope:z.enum(['work','location']),text:z.string().trim().min(1).max(2000),
}).strict();
export const workPolicy=z.object({allowRecall:z.boolean()}).strict();
export const workEntry=workConsent.omit({confirmed:true}).extend({workId:id,memoryId:id,rev:id}).strict();
export type WorkEntry=z.infer<typeof workEntry>;
export type WorkChange={kind:'remember';input:z.infer<typeof workConsent>}|{kind:'forget';memoryId:number}|{kind:'policy';allowRecall:boolean};
