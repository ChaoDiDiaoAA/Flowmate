import { z } from 'zod';

const key = z.string().min(1).max(128).refine(value => value === value.trim());
export const MembershipSchema = z.object({ orgId: key, roles: z.array(key) }).strict();
export const PrincipalSchema = MembershipSchema.extend({ userId: key });
export const IdentitySchema = PrincipalSchema.extend({ expiresAt: z.string().datetime({ offset: true }) });
export const AuthorizationSchema = z.object({ grant: z.string().min(1).max(8192), state: key }).strict();
export const OrganizationSchema = z.object({ organization: key }).strict();
export const MembershipQuerySchema = z.object({
  cursor: z.string().min(1).max(512).optional(),
  limit: z.string().regex(/^(?:[1-9]\d?|100)$/).default('20').transform(Number).pipe(z.number().max(100)),
}).strict();
export const MembershipPageSchema = z.object({
  items: z.array(MembershipSchema).max(100), next: z.string().min(1).max(512).nullable(),
}).strict();
export type Principal = z.infer<typeof PrincipalSchema>;
export type Membership = z.infer<typeof MembershipSchema>;
export type Identity = z.infer<typeof IdentitySchema>;
