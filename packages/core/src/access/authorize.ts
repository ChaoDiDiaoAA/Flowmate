import type { Principal } from '../../../contracts/src/identity.ts';
import type { AccessDecision, ResourceAction, ResourcePolicy, ResourceRef } from '../../../contracts/src/resource-access.ts';

function deny(reason: NonNullable<AccessDecision['reason']>): AccessDecision {
  return { allowed: false, fields: [], reason };
}

export function authorize(principal: Principal, action: ResourceAction, resource: ResourceRef,
  policy: ResourcePolicy | null): AccessDecision {
  if (!policy || !principal.orgId || !principal.userId || policy.orgId !== principal.orgId ||
    policy.kind !== resource.kind || policy.id !== resource.id ||
    (policy.private && policy.ownerId !== principal.userId)) return deny('outside_scope');
  if (!Number.isSafeInteger(resource.revision) || resource.revision < 0 || resource.revision !== policy.revision)
    return deny('stale_revision');
  const assigned = policy.grants.filter(grant => grant.userId === principal.userId &&
    (grant.role === undefined || principal.roles.includes(grant.role)));
  if (!assigned.length) return deny('not_assigned');
  const fields = assigned.flatMap(grant => Object.hasOwn(grant.actions, action) ? [grant.actions[action]] : [])
    .filter((value): value is readonly string[] => Array.isArray(value));
  if (!fields.length) return deny('action_denied');
  return { allowed: true, fields: [...new Set(fields.flat())], reason: null };
}

/** Invoke inside the writer's transaction with the current membership and object policy. */
export function withCurrentAccess<T>(subject: Pick<Principal, 'userId' | 'orgId'>, action: ResourceAction,
  resource: ResourceRef, load: () => { principal: Principal; policy: ResourcePolicy } | null,
  apply: (fields: readonly string[]) => T,
  audit: (event: { action: ResourceAction; reason: AccessDecision['reason'] }) => void) {
  const current = load();
  const decision = current && current.principal.orgId === subject.orgId && current.principal.userId === subject.userId
    ? authorize(current.principal, action, resource, current.policy) : deny('outside_scope');
  audit({ action, reason: decision.reason });
  return decision.allowed ? apply(decision.fields) : null;
}
