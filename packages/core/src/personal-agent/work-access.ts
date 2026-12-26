import type { Principal } from '@flowmate/contracts';
export type WorkTerminal = 'personal' | 'mobile';
export type Assignment = { workId: number; itemId: number; todoId: number };
export type AccessChange = { member: string; personal: boolean; mobile: boolean };
export type TodoChange = { itemId: number; todoId: number; assigneeId: string };

export function canManageWork(actor: Principal, owner: Principal) {
  return actor.orgId === owner.orgId && actor.userId === owner.userId && actor.roles.includes('finance');
}

/** These flags belong to the server-selected terminal, never to request parameters. */
export function canOpenWork(access: readonly AccessChange[], member: string, terminal: WorkTerminal) {
  return access.some(grant => grant.member === member && grant[terminal] === true);
}
