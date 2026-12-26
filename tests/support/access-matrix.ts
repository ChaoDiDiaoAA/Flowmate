import type { ResourcePolicy } from '../../packages/contracts/src/resource-access.ts';

export const applicant = { orgId: 'one', userId: 'owner', roles: ['applicant'] };
export const assigned = { ...applicant, userId: 'assignee' };
export const reviewer = { ...applicant, userId: 'reviewer', roles: ['finance'] };
export const colleague = { ...reviewer, userId: 'unassigned' };
export const outsider = { ...reviewer, orgId: 'two' };
export const administrator = { ...applicant, userId: 'admin', roles: ['admin'] };
export const invoice = { kind: 'invoice', id: '71', revision: 1 };

export function invoicePolicy(): ResourcePolicy {
  return {
    ...invoice, orgId: 'one', ownerId: 'owner', private: false, grants: [
      { userId: 'owner', actions: { read: ['id', 'status', 'total'], submit: [], progress: ['id', 'status'] } },
      { userId: 'assignee', actions: { read: ['id', 'status'], submit: [], download: ['file'] } },
      { userId: 'reviewer', role: 'finance', actions: { read: ['id', 'status', 'total', 'source'],
        download: ['file'], export: ['total'], useModel: ['source'], progress: ['status'], subscribe: ['status'] } },
    ],
  };
}
