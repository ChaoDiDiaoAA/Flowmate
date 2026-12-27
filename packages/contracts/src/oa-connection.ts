import {z} from 'zod';
import {OperationKey} from './operation-envelope.ts';

export const providerSchema=z.enum(['feishu','dingtalk']);
export const connectionCheck=z.object({configRef:OperationKey}).strict();
export const permissionChange=z.object({
  read:z.boolean(),send:z.boolean(),scope:z.array(OperationKey).max(1000),
  revision:z.number().int().positive().safe(),
}).strict().refine(input=>new Set(input.scope).size===input.scope.length);
export const fieldList=z.array(z.object({
  id:OperationKey,type:OperationKey,required:z.boolean(),options:z.array(z.string().max(500)),
}));
export const probeResult=z.object({
  identity:z.boolean(),schema:z.boolean(),events:z.boolean(),quota:z.number().int().nonnegative().safe(),
});
export type ConnectionProvider=z.infer<typeof providerSchema>;
export type PermissionChange=z.infer<typeof permissionChange>;
export type ConnectionProbe=z.infer<typeof probeResult>;
