import {z} from 'zod';

const rev=z.number().int().nonnegative().safe();
const id=rev.positive();
const key=z.string().min(1).max(128);
export const CitationSchema=z.object({
  sourceId:id,document:z.object({id,version:z.string().min(1).max(512)}),page:id,start:rev,end:rev,
}).refine(ref=>ref.end>ref.start);
const block=z.object({
  kind:z.enum(['heading','text','table','list','quote']),
  text:z.string().optional(),
  rows:z.array(z.object({cells:z.array(z.string().max(1024))})).optional(),
});
const call=z.object({callId:key,tool:key,state:z.enum(['running','done','failed']),elapsedMs:rev.nullable().default(null)})
  .transform(fields=>({...fields,input:null,output:null}));

/** Only saved public fields belong here. Never project raw SDK events or tool arguments. */
export const AnswerSchema=z.object({
  messageId:id,sessionId:id,role:z.enum(['user','assistant']),createdAt:z.string().datetime({offset:true}),rev,
  blocks:z.array(block).default([]),model:key.nullable().default(null),elapsedMs:rev.nullable().default(null),
  usage:z.object({totalTokens:rev}).nullable().default(null),
  publicSteps:z.array(z.object({label:z.string(),stepDurationMs:rev.nullable()})).default([]),
  toolCalls:z.array(call).default([]),sourceRefs:z.array(CitationSchema).default([]),
}).refine(answer=>new Set(answer.sourceRefs.map(ref=>ref.sourceId)).size===answer.sourceRefs.length);
export type Answer=z.output<typeof AnswerSchema>;
export type Citation=z.output<typeof CitationSchema>;
