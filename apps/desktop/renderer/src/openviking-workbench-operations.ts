import {
  openVikingManagement, type OpenVikingManagementMethod, type OpenVikingManagementRole,
} from '../../../../packages/contracts/src/openviking-management.ts';

const operationGroups = [
  { id: 'resources', label: '资源与检索', sections: [
    { id: 'directory', label: '目录', methods: ['List', 'ListPage', 'Tree', 'TreePage', 'AddResource', 'Mkdir', 'BatchWrite'] },
    { id: 'resource', label: '资源详情', methods: ['Read', 'Stat', 'Attrs', 'Abstract', 'Overview', 'DownloadBytes', 'Write', 'SetTags', 'Reindex', 'Compile', 'Move', 'Remove'] },
    { id: 'search', label: '搜索', methods: ['Find', 'Search', 'SearchContext', 'Grep', 'Glob'] },
    { id: 'manifest', label: '资源清单', methods: ['ResolveOpenVikingAssets', 'PreflightOpenVikingAsset'] },
  ] },
  { id: 'sessions', label: '会话、任务与处理记录', sections: [
    { id: 'sessions', label: '会话', methods: ['ListSessions', 'CreateSession', 'GetSession', 'SessionExists', 'GetSessionContext', 'GetSessionArchive', 'UpdateSessionConfig', 'AddMessage', 'BatchAddMessages', 'CommitSession', 'DeleteSession'] },
    { id: 'tasks', label: '任务', methods: ['ListTasks', 'GetTask', 'CancelTask'] },
    { id: 'experience', label: '处理记录', methods: ['ListExperienceTrajectories', 'GetExperienceOutcomes'] },
  ] },
  { id: 'skills', label: '技能与监控', sections: [
    { id: 'skills', label: '技能', methods: ['ListSkills', 'FindSkills', 'GetSkill', 'ValidateSkill', 'AddSkill', 'UpdateSkill', 'DeleteSkill'] },
    { id: 'watches', label: '监控', methods: ['ListWatches', 'GetWatch', 'UpdateWatch', 'TriggerWatch', 'DeleteWatch'] },
  ] },
  { id: 'packs', label: '资源包与备份恢复', sections: [
    { id: 'packs', label: '资源包', methods: ['ExportOVPack', 'ImportOVPack', 'BackupOVPack', 'RestoreOVPack'] },
  ] },
  { id: 'accounts', label: '账户、用户与用户组', sections: [
    { id: 'accounts', label: '账户', methods: ['AdminListAccounts', 'AdminListAccountsWithOptions', 'AdminCreateAccount', 'AdminCreateAccountWithOptions', 'AdminGetAccountSettings', 'AdminSetAccountAgentEvolution', 'AdminDeleteAccount'] },
    { id: 'users', label: '用户', methods: ['AdminListUsers', 'AdminListUsersWithOptions', 'AdminRegisterUser', 'AdminRegisterUserWithOptions', 'AdminSetRole', 'AdminRegenerateKey', 'AdminRegenerateKeyWithOptions', 'AdminRemoveUser'] },
    { id: 'groups', label: '用户组', methods: ['AdminListGroups', 'AdminCreateGroup', 'AdminListGroupMembers', 'AdminAddGroupMember', 'AdminRemoveGroupMember', 'AdminDeleteGroup'] },
    { id: 'evolution', label: '助手演进', methods: ['AdminGetAgentEvolution', 'AdminSetAgentEvolution'] },
  ] },
  { id: 'access', label: '访问权限', sections: [
    { id: 'access', label: '资源权限', methods: ['ACL', 'SetACL', 'SetACLMode', 'GrantACL', 'RevokeACL', 'DeleteACL'] },
  ] },
  { id: 'service', label: '服务状态与维护', sections: [
    { id: 'service', label: '服务状态', methods: ['Health', 'GetStatus', 'IsHealthy', 'QueueStatus', 'VikingDBStatus', 'ModelsStatus'] },
    { id: 'maintenance', label: '维护', methods: ['WaitProcessed', 'CheckConsistency', 'AdminMigrate'] },
  ] },
] as const satisfies readonly {
  id: string;
  label: string;
  sections: readonly { id: string; label: string; methods: readonly OpenVikingManagementMethod[] }[];
}[];

export type OpenVikingSectionId = (typeof operationGroups)[number]['sections'][number]['id'];
type OpenVikingSection = { id: OpenVikingSectionId; label: string; methods: readonly OpenVikingManagementMethod[] };
type OpenVikingGroup = { id: (typeof operationGroups)[number]['id']; label: string; sections: readonly OpenVikingSection[] };
export const openVikingWorkbenchGroups: readonly OpenVikingGroup[] = operationGroups;

export function openVikingWorkbenchSections(role: OpenVikingManagementRole) {
  return openVikingWorkbenchGroups.map(group => ({
    ...group,
    sections: group.sections.map(section => ({
      ...section,
      methods: section.methods.filter(method => openVikingManagement[method].roles.includes(role)),
    })).filter(section => section.methods.length > 0),
  })).filter(group => group.sections.length > 0);
}

const pagedMethods = new Set<OpenVikingManagementMethod>([
  'ListPage', 'TreePage', 'ListExperienceTrajectories', 'AdminListAccountsWithOptions', 'AdminListUsersWithOptions',
]);
export function openVikingPageInput(method: OpenVikingManagementMethod, input: Record<string, unknown>, direction: -1 | 1) {
  if (!pagedMethods.has(method) || typeof input.limit !== 'number' || input.limit <= 0) return undefined;
  const administration = method === 'AdminListAccountsWithOptions' || method === 'AdminListUsersWithOptions';
  const field = administration ? 'page' : 'offset';
  const minimum = administration ? 1 : 0;
  const current = Number(input[field] ?? minimum);
  if (direction === -1 && current <= minimum) return undefined;
  return { ...input, [field]: Math.max(minimum, current + direction * (administration ? 1 : input.limit)) };
}

export type OpenVikingRowTarget = {
  name: string;
  sectionId: OpenVikingSectionId;
  fields: Record<string, string>;
  directory?: boolean;
};
export function openVikingRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

const resourceMethods = new Set<OpenVikingManagementMethod>([
  'List', 'ListPage', 'Tree', 'TreePage', 'Find', 'Search', 'SearchContext', 'Grep', 'Glob',
]);
export function openVikingRowTarget(method: OpenVikingManagementMethod, value: unknown, input: Record<string, unknown>): OpenVikingRowTarget | undefined {
  const row = openVikingRecord(value);
  const label = typeof row.name === 'string' ? row.name : undefined;
  const id = (item: unknown) => typeof item === 'string' && /^[A-Za-z0-9_-][A-Za-z0-9._-]{0,127}$/.test(item) ? item : undefined;
  if (resourceMethods.has(method)) {
    const path = row.uri ?? row.path ?? value;
    if (typeof path === 'string' && /^viking:\/\/(?:user|resources|agent|session)(?:\/|$)/.test(path) && !/[?#]/.test(path)) {
      const directory = row.is_dir === true || row.isDir === true || row.type === 'directory' || row.type === 'dir'
        || Array.isArray(row.children) || path === 'viking://resources';
      return { name: label || path, sectionId: 'resource', fields: { uri: path }, ...(directory ? { directory } : {}) };
    }
  } else if (method === 'ListSessions' || method === 'CreateSession') {
    const sessionId = id(row.session_id ?? value);
    if (sessionId) return { name: label || sessionId, sectionId: 'sessions', fields: { sessionId } };
  } else if (method === 'ListTasks') {
    const taskId = id(row.task_id ?? row.id);
    if (taskId) return { name: label || '处理任务', sectionId: 'tasks', fields: { taskId } };
  } else if (method === 'ListSkills' || method === 'FindSkills') {
    const skillName = id(row.skill_name ?? row.name ?? value);
    const targetUri = typeof input.target_uri === 'string' ? input.target_uri : undefined;
    if (skillName) return { name: skillName, sectionId: 'skills', fields: { skillName, ...(targetUri ? { target_uri: targetUri } : {}) } };
  } else if (method === 'ListWatches') {
    const taskId = id(row.task_id);
    const toUri = typeof row.to_uri === 'string' ? row.to_uri : undefined;
    if (taskId || toUri) return { name: label || toUri || '监控对象', sectionId: 'watches',
      fields: { ...(taskId ? { taskId } : {}), ...(toUri ? { to_uri: toUri } : {}) } };
  } else if (method === 'AdminListAccounts' || method === 'AdminListAccountsWithOptions') {
    const accountId = id(row.account_id ?? value);
    if (accountId) return { name: accountId, sectionId: 'accounts', fields: { accountId } };
  } else if (method === 'AdminListUsers' || method === 'AdminListUsersWithOptions') {
    const accountId = id(input.accountId), userId = id(row.user_id ?? value);
    if (userId) return { name: userId, sectionId: 'users', fields: { ...(accountId ? { accountId } : {}), userId } };
  } else if (method === 'AdminListGroups' || method === 'AdminListGroupMembers') {
    const groupId = id(method === 'AdminListGroups' ? row.group_id ?? value : input.groupId);
    const userId = method === 'AdminListGroupMembers' ? id(row.user_id ?? value) : undefined;
    if (groupId) return { name: userId ?? groupId, sectionId: 'groups', fields: { groupId, ...(userId ? { userId } : {}) } };
  }
}

export const openVikingOutputMethods: ReadonlySet<OpenVikingManagementMethod> = new Set<OpenVikingManagementMethod>([
  'DownloadBytes', 'ExportOVPack', 'BackupOVPack', 'AdminCreateAccount', 'AdminCreateAccountWithOptions',
  'AdminRegisterUser', 'AdminRegisterUserWithOptions', 'AdminRegenerateKey', 'AdminRegenerateKeyWithOptions',
]);
