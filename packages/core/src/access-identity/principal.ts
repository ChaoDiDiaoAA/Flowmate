import { IdentitySchema, type Membership } from '../../../contracts/src/identity.ts';

export type TrustedSession = { userId: string; orgId: string; expiresAt: string; csrf: string };
type IssuedSession = TrustedSession & { token: string };

/** The identity provider owns grant consumption, expiry and atomic session rotation.
 * Removal of a membership must invalidate affected sessions even if membership is later restored.
 */
export interface IdentitySource {
  redeem(grant: string, state: string): Promise<IssuedSession | null>;
  lookup(token: string): Promise<TrustedSession | null>;
  membership(userId: string, orgId: string): Promise<Membership | null>;
  memberships(userId: string, query: { cursor?: string; limit: number }): Promise<{ items: Membership[]; next: string | null }>;
  rotate(token: string, orgId: string): Promise<IssuedSession | null>;
  revoke(token: string): Promise<void>;
}

export async function resolvePrincipal(source: IdentitySource, token: string) {
  const session = await source.lookup(token);
  if (!session) return null;
  const { userId, orgId, expiresAt, csrf } = session;
  const member = await source.membership(userId, orgId);
  if (!member || member.orgId !== orgId || !csrf || !(Date.parse(expiresAt) > Date.now())) {
    await source.revoke(token);
    return null;
  }
  const identity = IdentitySchema.parse({ orgId, userId, roles: member.roles, expiresAt });
  return { identity, csrf };
}
