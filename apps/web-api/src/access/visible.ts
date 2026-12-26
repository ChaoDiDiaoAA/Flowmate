import type { Principal } from '../../../../packages/contracts/src/identity.ts';
import type { ResourceAction, ResourcePolicy, ResourceRef } from '../../../../packages/contracts/src/resource-access.ts';
import { authorize } from '../../../../packages/core/src/access/authorize.ts';
import { failure } from '../dispatch.ts';

type Row = {
  resource: ResourceRef;
  policy: ResourcePolicy | null;
  data: Readonly<Record<string, string | number | boolean | null>>;
};

export function projectAccess(principal: Principal, action: ResourceAction, row: Row) {
  const decision = authorize(principal, action, row.resource, row.policy);
  if (!decision.allowed) return null;
  return Object.fromEntries(Object.entries(row.data).filter(([field]) => decision.fields.includes(field)));
}

/** A single scoped read must supply policies together with the rows, before pagination. */
export function visibleRows(principal: Principal, rows: readonly Row[], search = '') {
  const items = rows.flatMap(row => {
    const projected = projectAccess(principal, 'read', row);
    if (!projected || (search && !Object.values(projected).some(value => value !== null && String(value).includes(search)))) return [];
    return [projected];
  });
  return { items, count: items.length };
}

export function protectedResponse(principal: Principal, action: ResourceAction, row: Row | null) {
  const result = row && projectAccess(principal, action, row);
  return result ? Response.json(result, { headers: { 'Cache-Control': 'no-store' } }) : failure(404, 'not_found');
}
