export type ResourceAction = 'read' | 'download' | 'useModel' | 'submit' | 'decide' | 'export' | 'progress' | 'subscribe';
export type ResourceRef = { kind: string; id: string; revision: number };
export type ResourceGrant = {
  userId: string;
  role?: string;
  actions: Partial<Record<ResourceAction, readonly string[]>>;
};

/** Constructed by the owning repository, never by a browser request. */
export type ResourcePolicy = ResourceRef & {
  orgId: string;
  ownerId: string;
  private: boolean;
  grants: readonly ResourceGrant[];
};
export type AccessDecision = {
  allowed: boolean;
  fields: readonly string[];
  reason: 'outside_scope' | 'stale_revision' | 'not_assigned' | 'action_denied' | null;
};
