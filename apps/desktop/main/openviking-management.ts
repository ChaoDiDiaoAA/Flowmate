import { dialog, type BrowserWindow } from 'electron';
import { randomUUID } from 'node:crypto';
import { open, lstat, link, rm } from 'node:fs/promises';
import { openAsBlob } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { appError, fail, ok } from '@flowmate/contracts';
import { createCredentialStore } from '../../../packages/shared/src/secure-credential-store.ts';
import { systemSecureStorage } from './secure-storage.ts';
import {
  isOpenVikingManagementWrite, openVikingManagement, OpenVikingManagementConnectionSchema, OpenVikingManagementRequestSchema,
  OpenVikingManagementReceiptSchema, OpenVikingManagementReceiptActionSchema, OpenVikingManagementTaskIdSchema,
  type OpenVikingManagementConnection, type OpenVikingManagementView, type OpenVikingManagementReceipt,
} from '../../../packages/contracts/src/openviking-management.ts';
import { readManagementTaskStatus, runOpenVikingManagement, verifyManagementConnection, verifyManagementOutcome, type OpenVikingManagementFiles } from '../../../packages/core/src/openviking/management.ts';
import { CloudOpenVikingManagementOutcomeSchema, CloudOpenVikingManagementTargetSchema } from '../../../packages/contracts/src/cloud-openviking-management.ts';
import { z } from 'zod';
import { connectCloudOpenVikingManagement } from './cloud-openviking-link.ts';
import { downloadCloudOpenVikingFile, removeCloudOpenVikingPartial, uploadCloudOpenVikingFile } from './cloud-openviking-transfer.ts';

const transferLimit = 256 * 1024 * 1024;
async function selectedJson(path: string, limit: number): Promise<unknown> {
  const file = await open(path, 'r');
  try {
    const info = await file.stat(), bytes = Buffer.alloc(limit + 1);
    if (!info.isFile() || info.size < 1 || info.size > limit) throw Error('invalid JSON file');
    const read = await file.read(bytes, 0, bytes.length, 0);
    if (read.bytesRead !== info.size) throw Error('JSON file changed');
    return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes.subarray(0, read.bytesRead)));
  } finally { await file.close(); }
}

async function chooseOutput(window: BrowserWindow, name: string): Promise<string | null> {
  const selection = await dialog.showSaveDialog(window, {
    title: name.endsWith('-key.json') ? '将签发的密钥保存到私有文件' : '保存 OpenViking 结果',
    defaultPath: name, properties: ['dontAddToRecent'],
  });
  const path = selection.filePath;
  if (selection.canceled || !path) return null;
  // Reject an existing destination before any remote key rotation.
  try { await lstat(path); throw Error('destination exists'); }
  catch (error) { if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error; }
  return path;
}

function nativeFiles(window: BrowserWindow): OpenVikingManagementFiles {
  return {
    async selectUpload() {
      const selection = await dialog.showOpenDialog(window, { title: '选择要上传到 OpenViking 的文件',
        properties: ['openFile', 'dontAddToRecent'] });
      const path = selection.filePaths[0];
      if (selection.canceled || !path) return null;
      const info = await lstat(path);
      if (!info.isFile() || info.isSymbolicLink() || info.size > transferLimit) throw Error('OpenViking upload file is invalid');
      const body = await openAsBlob(path);
      if (body.size !== info.size || body.size > transferLimit) throw Error('OpenViking upload file changed');
      return { name: basename(path), body };
    },
    async selectOutput(name) {
      const path = await chooseOutput(window, name);
      if (!path) return null;
      return async stream => {
        const temporary = join(dirname(path), `.flowmate-openviking-${randomUUID()}.tmp`);
        const output = await open(temporary, 'wx', 0o600);
        try {
          const reader = stream.getReader();
          try {
            let written = 0;
            for (;;) {
              const part = await reader.read();
              if (part.done) break;
              written += part.value.byteLength;
              if (written > transferLimit) throw Error('OpenViking output exceeds the file limit');
              let offset = 0;
              while (offset < part.value.byteLength) {
                const { bytesWritten } = await output.write(part.value, offset, part.value.byteLength - offset);
                if (!bytesWritten) throw Error('OpenViking output could not be written');
                offset += bytesWritten;
              }
            }
          } catch (error) {
            await reader.cancel().catch(() => {});
            throw error;
          } finally { reader.releaseLock(); }
          await output.sync();
          await output.close();
          await link(temporary, path);
        } finally {
          await output.close().catch(() => {});
          await rm(temporary, { force: true }).catch(() => {});
        }
      };
    },
    async selectPrivateOptions() {
      const selection = await dialog.showOpenDialog(window, { title: '选择 OpenViking 私有选项文件',
        properties: ['openFile', 'dontAddToRecent'], filters: [{ name: 'JSON', extensions: ['json'] }] });
      return selection.canceled || !selection.filePaths[0] ? null : selectedJson(selection.filePaths[0], 65000);
    },
  };
}

const desktopReceiptSchema = OpenVikingManagementReceiptSchema.extend({
  cloudOutputPath: z.string().min(1).max(32768).optional(), cloudUploadId: z.string().uuid().optional(),
});
type Receipt = z.infer<typeof desktopReceiptSchema>;
type Request = z.infer<typeof OpenVikingManagementRequestSchema>;
type CloudLink = Extract<Awaited<ReturnType<typeof connectCloudOpenVikingManagement>>, { ok: true }>['data'];
type CloudConnection = CloudLink & CloudLink['identity'] & { endpoint: string };
type Connection = OpenVikingManagementConnection | CloudConnection;
const isCloud = (connection: Connection): connection is CloudConnection => 'target' in connection;
const managementRoleLabels = { P: '用户', A: '账户管理员', S: '系统管理员' };
const changeLabels: Partial<Record<Request['method'], string>> = {
  AddResource: '增加资源', Compile: '编译资源', Mkdir: '新建目录', Remove: '删除资源', Move: '移动资源',
  Write: '写入内容', BatchWrite: '批量写入内容', SetTags: '设置标签', Reindex: '重建索引',
  CreateSession: '创建会话', GetSession: '查看会话，如不存在则创建', UpdateSessionConfig: '更新会话设置',
  DeleteSession: '删除会话', AddMessage: '添加消息', BatchAddMessages: '批量添加消息', CommitSession: '保存会话',
  CancelTask: '取消任务', AddSkill: '安装技能', UpdateSkill: '更新技能', DeleteSkill: '删除技能',
  UpdateWatch: '更新监控', DeleteWatch: '删除监控', TriggerWatch: '触发监控',
  ImportOVPack: '导入资源包', RestoreOVPack: '恢复资源包', SetACL: '设置访问权限', SetACLMode: '设置权限模式',
  GrantACL: '授予访问权限', RevokeACL: '撤销访问权限', DeleteACL: '删除权限设置',
  AdminCreateAccount: '创建账户', AdminCreateAccountWithOptions: '创建账户并应用选项', AdminDeleteAccount: '删除账户',
  AdminRegisterUser: '注册用户', AdminRegisterUserWithOptions: '注册用户并应用选项', AdminRemoveUser: '删除用户',
  AdminSetRole: '设置角色', AdminRegenerateKey: '重新签发密钥', AdminRegenerateKeyWithOptions: '按选项重新签发密钥',
  AdminMigrate: '迁移数据', AdminCreateGroup: '创建用户组', AdminDeleteGroup: '删除用户组',
  AdminAddGroupMember: '添加组成员', AdminRemoveGroupMember: '移除组成员', AdminSetAgentEvolution: '设置助手演进',
  AdminSetAccountAgentEvolution: '设置账户的助手演进',
};
const changeFieldLabels: Readonly<Record<string, string>> = {
  uri: '目标资源', from: '来源', to: '目标路径', to_uri: '目标路径', parent: '父目录', target_uri: '目标目录',
  sourceUrl: '来源网址', create_parent: '创建父目录', add_type: '资源类型', reason: '原因', instruction: '指令',
  wait: '等待完成', timeout: '等待时限（秒）', strict: '严格检查', directly_upload_media: '直接上传媒体',
  watch_interval: '监控间隔', ignore_dirs: '忽略目录', include: '包含范围', exclude: '排除范围',
  preserve_structure: '保留目录结构', processing_mode: '处理方式', telemetry: '观测设置', args: '附加参数',
  acl: '权限设置', acl_mode: '权限模式', entries: '权限条目', principal: '权限主体', level: '权限级别',
  tags: '标签', tag_mode: '标签处理方式', privateOptionsFromFile: '从文件读取私有选项', extra: '补充选项',
  internal_task: '内部处理方式', is_active: '启用', source_name: '来源名称', skill: '技能', skillName: '技能名称',
  description: '说明', recursive: '包含下级资源', content: '正文', content_base64: '编码后的文件内容',
  mode: '处理方式', operations: '批量操作', force: '强制执行', sessionId: '会话', auto_create: '不存在时创建',
  disableAutoCommit: '关闭自动保存', memory_policy: '记忆策略', auto_commit_policy: '自动保存策略',
  memory_extraction_config: '记忆提取设置', role: '角色', parts: '消息段落', created_at: '时间', peer_id: '来源身份',
  turn_id: '所属轮次', message_kind: '消息类型', source_message_ids: '原消息', messages: '消息',
  keep_recent_count: '保留的最近消息数', retention_mode: '保留方式', keep_recent_turn_count: '保留的最近对话轮次',
  retained_message_token_budget: '消息保留上限', min_raw_tail_steps: '最少保留的原始步骤', eventTags: '事件标签',
  reset_context: '重置上下文', extraction_metadata: '提取选项', event: '事件', taskId: '任务', data: '技能内容',
  list_only: '仅列出', source_metadata: '来源信息', skills: '所选技能', from_source: '按原来源更新',
  on_conflict: '冲突处理方式', vector_mode: '索引处理方式', accountId: '目标账户', adminUserId: '管理员用户',
  userId: '目标用户', groupId: '用户组', cleanup: '清理迁移数据', enabled: '启用',
};
const structuredChangeFields = new Set(['acl', 'entries', 'extra', 'operations', 'messages', 'extraction_metadata', 'event']);
const privateChangeFields = new Set(['reason', 'instruction', 'description', 'content', 'content_base64', 'telemetry', 'args',
  'memory_policy', 'auto_commit_policy', 'memory_extraction_config', 'parts', 'data', 'source_metadata']);
const uriChangeFields = new Set(['uri', 'to', 'to_uri', 'parent', 'target_uri', 'sourceUrl', 'from', 'skill']);
const changeOptionLabels: Readonly<Record<string, Readonly<Record<string, string>>>> = {
  mode: { create: '新建', replace: '替换', append: '追加', upsert: '更新或新建', clear: '清除', vectors_only: '仅重建向量索引' },
  tag_mode: { replace: '替换', append: '追加', clear: '清除' },
  role: { user: '用户', admin: '管理员', assistant: '助手' },
  acl_mode: { inherit: '继承权限', restricted: '限制访问' },
  level: { read: '读取', write: '写入', manage: '管理' },
  on_conflict: { fail: '停止', overwrite: '覆盖', skip: '跳过' },
  vector_mode: { auto: '自动', recompute: '重建索引', require: '要求包含现有索引' },
};

function displayChangeText(field: string, value: string): string {
  if (uriChangeFields.has(field)) {
    try {
      const url = new URL(value);
      const hasHiddenParts = url.username || url.password || url.search || url.hash;
      if (hasHiddenParts) return `${url.protocol}//${url.host}${url.pathname}（部分网址信息不显示）`;
    } catch { /* 技能名称等字段也允许普通文本。 */ }
  }
  return changeOptionLabels[field]?.[value] ?? value.replace(/[\p{Cc}\p{Cf}]/gu, ' ');
}

// 只展开已声明的结构。任意内容和私有选项可能含有密钥，仍由用户在原输入处核对。
function describeChangeFields(fields: Record<string, unknown>, indent = ''): string[] {
  const parameterLines: string[] = [];
  for (const [field, value] of Object.entries(fields)) {
    if (value === undefined || value === '') continue;
    const label = changeFieldLabels[field];
    if (!label) continue;
    const prefix = `${indent}${label}：`;
    if (value === null) parameterLines.push(`${prefix}无`);
    else if (privateChangeFields.has(field)) parameterLines.push(`${prefix}使用已填写的内容，请在原输入处核对。`);
    else if (structuredChangeFields.has(field) && typeof value === 'object') {
      const entries = Array.isArray(value) ? value : [value];
      parameterLines.push(`${prefix}${entries.length ? '' : '无'}`);
      for (const [index, entry] of entries.entries()) {
        if (!entry || typeof entry !== 'object') continue;
        if (Array.isArray(value)) parameterLines.push(`${indent}  第 ${index + 1} 项`);
        parameterLines.push(...describeChangeFields(entry as Record<string, unknown>, `${indent}    `));
      }
    } else if (typeof value === 'string') parameterLines.push(`${prefix}${displayChangeText(field, value)}`);
    else if (typeof value === 'number') parameterLines.push(`${prefix}${value}`);
    else if (typeof value === 'boolean') parameterLines.push(`${prefix}${value ? '是' : '否'}`);
    else if (Array.isArray(value)) parameterLines.push(`${prefix}${value.map(item => typeof item === 'string' ? displayChangeText(field, item) : String(item)).join('、') || '无'}`);
  }
  return parameterLines;
}

// 只补足会影响写入结果或作用范围的运行默认值。实际请求仍由 OpenViking 执行链处理。
function approvalChangeFields(method: Request['method'], fields: Record<string, unknown>): Record<string, unknown> {
  const approvalFields = { ...fields };
  if (method === 'Write' || method === 'SetTags') approvalFields.mode ??= 'replace';
  if (method === 'SetTags') approvalFields.tags ??= [];
  if (method === 'Remove' || method === 'SetTags') approvalFields.recursive ??= false;
  if (method === 'Reindex') {
    approvalFields.mode ??= 'vectors_only';
    approvalFields.recursive ??= true;
  }
  if ((method === 'Write' || method === 'Reindex') && approvalFields.tags !== undefined) approvalFields.tag_mode ??= 'replace';
  if (method === 'SetACL') approvalFields.entries ??= [];
  if (method === 'AdminRegisterUser' || method === 'AdminRegisterUserWithOptions') approvalFields.role ??= 'user';
  return approvalFields;
}

function managementIdentityDescription(identity: Pick<Connection, 'role'> & { accountId?: string | null; userId?: string | null }): string {
  const identityLines = [`管理身份：${managementRoleLabels[identity.role]}`];
  if (identity.accountId) identityLines.push(`当前账户：${identity.accountId}`);
  if (identity.userId) identityLines.push(`当前用户：${identity.userId}`);
  return identityLines.join('\n');
}
const outputNames: Partial<Record<Request['method'], string>> = {
  DownloadBytes: 'openviking-content.bin', ExportOVPack: 'openviking-export.ovpack', BackupOVPack: 'openviking-backup.ovpack',
  AdminCreateAccount: 'openviking-user-key.json', AdminCreateAccountWithOptions: 'openviking-user-key.json',
  AdminRegisterUser: 'openviking-user-key.json', AdminRegisterUserWithOptions: 'openviking-user-key.json',
  AdminRegenerateKey: 'openviking-user-key.json', AdminRegenerateKeyWithOptions: 'openviking-user-key.json',
};
function needsUpload(request: Request): boolean {
  switch (request.method) {
    case 'AddResource': return !request.input.sourceUrl;
    case 'AddSkill': return !request.input.data;
    case 'UpdateSkill': return !request.input.data && !(request.input.extra as { from_source?: boolean } | undefined)?.from_source;
    case 'ImportOVPack': case 'RestoreOVPack': return true;
    case 'Find': case 'Search': case 'SearchContext': return request.input.imageFromFile === true;
    default: return false;
  }
}
const unresolved = (receipt: Receipt) => ['unknown', 'accepted', 'running'].includes(receipt.state);
const summary = (receipt: Receipt): OpenVikingManagementReceipt =>
  ({ operationId: receipt.operationId, state: receipt.state, method: receipt.request.method,
    ...(receipt.taskId ? { taskId: receipt.taskId } : {}),
    ...(receipt.cloudOutputPath && unresolved(receipt) ? { canResumeOutput: true } : {}) });

export function createDesktopOpenVikingManagement(owner: () => BrowserWindow | null | undefined, dataRoot: () => string) {
  let current: { id: string; connection: Connection } | undefined;
  let pendingUpload: { request: Request; operationId: string; uploadId: string; name: string; body: Blob } | undefined;
  let busy = false;
  const unavailable = () => fail(appError('memory_unavailable', 'runtime', 'Connect the original management identity first.', true));
  const receiptFailure = () => fail(appError('operation_result_unknown', 'storage', 'Check the original OpenViking operation receipt before continuing.', true));
  const cancelled = () => fail(appError('operation_cancelled', 'input', 'The OpenViking operation was cancelled.'));
  function ledger(connection: Connection) {
    const scope = isCloud(connection) ? ['cloud', connection.workspaceId, String(connection.target.target.port),
      ...connection.target.target.host.toLowerCase().replace(/:/g, '~').split('.').map(part => 'host-' + part),
      'login-' + connection.target.target.username] : [new URL(connection.endpoint).port];
    const identity = connection.role === 'S' ? [] : [connection.accountId, connection.userId];
    if (connection.role === 'P') identity.push(connection.peerId);
    const components = identity.map(value => 'id-' + value!.replace(/[.A-Z]/g, character => character === '.' ? '~~' : '~' + character.toLowerCase()));
    return createCredentialStore(join(dataRoot(), 'security', 'openviking-management', ...scope, connection.role, ...components, 'receipt.json'), systemSecureStorage);
  }
  async function readReceipt(connection: Connection) {
    const value = await ledger(connection).read();
    if (!value.ok || value.data === null) return value.ok ? ok(null) : value;
    try { return ok(desktopReceiptSchema.parse(JSON.parse(value.data))); }
    catch { return receiptFailure(); }
  }
  async function discardPendingUpload() {
    const upload = pendingUpload, original = current?.connection;
    pendingUpload = undefined;
    if (upload && original && isCloud(original))
      await original.request({ type: 'upload_release', input: { operationId: upload.operationId, uploadId: upload.uploadId } });
  }
  async function clearCloudFiles(connection: CloudConnection, receipt: Receipt) {
    const { operationId, cloudOutputPath, cloudUploadId } = receipt;
    if (cloudUploadId) await connection.request({ type: 'upload_release', input: { operationId, uploadId: cloudUploadId } });
    if (cloudOutputPath) {
      await removeCloudOpenVikingPartial(cloudOutputPath, operationId).catch(() => {});
      await connection.request({ type: 'download_release', input: { operationId } });
    }
  }
  async function cloudOutcome(connection: CloudConnection, receipt: Receipt) {
    const checked = await connection.request({ type: 'outcome', input: {
      operationId: receipt.operationId, request: receipt.request, taskId: receipt.taskId,
    } });
    if (!checked.ok) return checked;
    const outcome = CloudOpenVikingManagementOutcomeSchema.safeParse(checked.data);
    return outcome.success ? ok(outcome.data.state) : receiptFailure();
  }

  return {
    async connect() {
      const window = owner();
      if (!window || busy) return unavailable();
      busy = true;
      try {
        const selection = await dialog.showOpenDialog(window, { title: '选择 OpenViking 管理身份',
          properties: ['openFile', 'dontAddToRecent'], filters: [{ name: 'JSON', extensions: ['json'] }] });
        if (selection.canceled || !selection.filePaths[0]) return ok(null);
        let raw: unknown;
        try {
          raw = await selectedJson(selection.filePaths[0], 8192);
        } catch { return fail(appError('input_invalid', 'input', 'The OpenViking identity file is invalid.')); }
        const local = OpenVikingManagementConnectionSchema.safeParse(raw);
        const cloud = CloudOpenVikingManagementTargetSchema.safeParse(raw);
        const remote = cloud.success ? cloud.data : null;
        const identity = local.success ? local.data : remote;
        if (!identity) return fail(appError('input_invalid', 'input', 'The OpenViking identity file is invalid.'));
        const endpoint = 'kind' in identity
          ? `ssh://${identity.target.username}@${identity.target.host}:${identity.target.port}` : identity.endpoint;
        const confirm = await dialog.showMessageBox(window, { type: 'question', title: '连接 OpenViking 管理服务',
          message: `确认连接到 ${endpoint}？`,
          detail: managementIdentityDescription(identity),
          buttons: ['取消', '连接'], cancelId: 0, defaultId: 0 });
        if (confirm.response !== 1) return ok(null);
        let connection: Connection;
        if ('kind' in identity) {
          const result = await connectCloudOpenVikingManagement(identity);
          if (!result.ok) return result;
          connection = { ...result.data, ...result.data.identity, endpoint };
        } else {
          if (!await verifyManagementConnection(identity)) return fail(appError('memory_scope_denied', 'input',
            'The service did not verify the selected identity and role.'));
          connection = identity;
        }
        if (window.isDestroyed() || owner() !== window) { if (isCloud(connection)) connection.close(); return unavailable(); }
        await discardPendingUpload();
        if (current && isCloud(current.connection)) current.connection.close();
        current = { id: randomUUID(), connection };
        const view: OpenVikingManagementView = {
          connectionId: current.id, role: connection.role, endpoint: connection.endpoint,
          accountId: connection.role === 'S' ? null : connection.accountId,
          location: isCloud(connection) ? 'cloud' : 'local',
        };
        return ok(view);
      } finally { busy = false; }
    },
    async disconnect(raw: unknown) {
      if (busy || current?.id !== raw) return unavailable();
      busy = true;
      try {
        await discardPendingUpload();
        if (current && isCloud(current.connection)) current.connection.close();
        current = undefined;
        return ok(undefined);
      } finally { busy = false; }
    },
    async execute(raw: unknown) {
      const checked = OpenVikingManagementRequestSchema.safeParse(raw), original = current, window = owner();
      if (!checked.success) return fail(appError('input_invalid', 'input', 'The management operation is invalid.'));
      if (!original || busy || !window || original.id !== checked.data.connectionId) return unavailable();
      busy = true;
      try {
        const request = checked.data;
        const generatedSession = request.method === 'CreateSession' && request.input.sessionId === undefined;
        if (generatedSession) request.input = { ...request.input, sessionId: `flowmate-management-${randomUUID()}` };
        const connection = original.connection, mutates = isOpenVikingManagementWrite(request.method, request.input);
        const outputName = isCloud(connection) ? outputNames[request.method] : undefined;
        if (mutates || outputName) {
          const previous = await readReceipt(original.connection);
          if (!previous.ok) return previous;
          if (previous.data && unresolved(previous.data)) return receiptFailure();
        }
        let receipt: Receipt | undefined, failedToRecord = false;
        const sameWindow = () => !window.isDestroyed() && owner() === window && current === original;
        const approvalInput = mutates ? openVikingManagement[request.method].input.safeParse(request.input) : null;
        const changeLabel = request.method === 'AdminMigrate' && request.input.cleanup === true ? '清理迁移数据' : changeLabels[request.method];
        if (mutates && (!approvalInput?.success || !changeLabel))
          return fail(appError('input_invalid', 'input', '无法核对本次更改的参数。'));
        const approve = async () => {
          if (!approvalInput?.success || !changeLabel) return false;
          const fields = approvalChangeFields(request.method, approvalInput.data);
          if (generatedSession) fields.sessionId = '自动生成';
          const parameterLines = describeChangeFields(fields);
          if (needsUpload(request)) parameterLines.push('来源：将在确认后选择本地文件。');
          const confirm = await dialog.showMessageBox(window, { type: 'warning', title: '确认 OpenViking 更改',
            message: `确认执行「${changeLabel}」？`,
            detail: [`服务位置：${connection.endpoint}`, managementIdentityDescription(connection), ...parameterLines].join('\n'),
            buttons: ['取消', '应用更改'], defaultId: 0, cancelId: 0 });
          return confirm.response === 1 && sameWindow();
        };
        const record = async (proposed: Receipt) => {
          const recorded = await ledger(connection).write(JSON.stringify(proposed));
          if (!recorded.ok) { failedToRecord = true; return false; }
          receipt = proposed;
          return true;
        };
        let result;
        if (isCloud(connection)) {
          if (mutates && !await approve()) return cancelled();
          const files = nativeFiles(window);
          let operationId: string = randomUUID();
          let cloudUploadId: string | undefined, cloudOutputPath: string | undefined;
          const priorUpload = pendingUpload;
          if (priorUpload && !isDeepStrictEqual(priorUpload.request, request)) await discardPendingUpload();
          if (needsUpload(request)) {
            if (!pendingUpload) {
              const selected = await files.selectUpload();
              if (!selected || !sameWindow()) return cancelled();
              pendingUpload = { ...selected, request, operationId, uploadId: randomUUID() };
            }
            operationId = pendingUpload.operationId;
            cloudUploadId = pendingUpload.uploadId;
            const uploaded = await uploadCloudOpenVikingFile(connection.request, pendingUpload);
            if (!uploaded.ok) return uploaded;
          }
          let privateOptions: Record<string, unknown> | undefined;
          if (request.input.privateOptionsFromFile === true) {
            const chosen = await files.selectPrivateOptions();
            if (chosen === null) return cancelled();
            const parsed = z.record(z.unknown()).safeParse(chosen);
            if (!parsed.success) return fail(appError('input_invalid', 'input', 'The private options file is invalid.'));
            privateOptions = parsed.data;
          }
          if (outputName) {
            cloudOutputPath = await chooseOutput(window, outputName) ?? undefined;
            if (!cloudOutputPath) return cancelled();
          }
          if (!sameWindow()) return cancelled();
          if ((mutates || outputName) && !await record({ operationId, state: 'unknown', request, cloudOutputPath, cloudUploadId })) return receiptFailure();
          if (cloudUploadId) pendingUpload = undefined;
          result = await connection.request({ type: 'execute', input: { operationId, request, uploadId: cloudUploadId,
            output: cloudOutputPath ? true : undefined, privateOptions } });
          if (cloudUploadId && !receipt)
            await connection.request({ type: 'upload_release', input: { operationId, uploadId: cloudUploadId } });
          if (cloudOutputPath && result.ok) {
            const downloaded = await downloadCloudOpenVikingFile(connection.request, operationId, cloudOutputPath);
            if (!downloaded.ok) return downloaded;
          }
        } else {
          result = await runOpenVikingManagement(connection, request, async () => await approve()
            && await record({ operationId: randomUUID(), state: 'unknown', request }), globalThis.fetch, nativeFiles(window));
        }
        if (failedToRecord) return receiptFailure();
        if (!receipt) return result;
        if (result.ok) {
          const task = OpenVikingManagementTaskIdSchema.safeParse(result.data && typeof result.data === 'object' && 'task_id' in result.data
            ? result.data.task_id : undefined);
          const state = connection.role === 'P' && task.success
            ? { state: 'accepted', taskId: task.data } : { state: 'confirmed' };
          const saved = await ledger(connection).write(JSON.stringify({ ...receipt, ...state, cloudOutputPath: undefined, cloudUploadId: undefined }));
          if (saved.ok && isCloud(connection)) await clearCloudFiles(connection, receipt);
          return saved.ok ? result : receiptFailure();
        }
        if (result.error.code === 'operation_cancelled' || result.error.code === 'input_invalid') {
          const cleared = await ledger(connection).remove();
          if (!cleared.ok) return receiptFailure();
          if (isCloud(connection)) await clearCloudFiles(connection, receipt);
        }
        return isCloud(connection) && result.error.code === 'cloud_openviking_transport_lost' ? receiptFailure() : result;
      } catch {
        return fail(appError('cloud_openviking_transfer_unavailable', 'storage', 'The selected OpenViking file or receipt could not be confirmed.', true));
      } finally { busy = false; }
    },
    async receipt(connectionId: unknown) {
      if (!current || current.id !== connectionId) return unavailable();
      const result = await readReceipt(current.connection);
      return result.ok ? ok(result.data ? summary(result.data) : null) : result;
    },
    async resolveReceipt(raw: unknown) {
      const request = OpenVikingManagementReceiptActionSchema.safeParse(raw), original = current, window = owner();
      if (!request.success || !original || busy || !window || request.data.connectionId !== original.id) return unavailable();
      busy = true;
      try {
        const result = await readReceipt(original.connection);
        if (!result.ok) return result;
        const receipt = result.data;
        if (!receipt || receipt.operationId !== request.data.operationId) return unavailable();
        if (!unresolved(receipt)) return ok(summary(receipt));
        const connection = original.connection;
        if (request.data.action === 'check') {
          if (isCloud(connection)) {
            if (receipt.cloudOutputPath) {
              const confirm = await dialog.showMessageBox(window, { type: 'question', title: '继续保存 OpenViking 结果',
                message: `确认将原结果保存到 ${receipt.cloudOutputPath}？`, buttons: ['取消', '继续'], defaultId: 0, cancelId: 0 });
              if (confirm.response !== 1 || window.isDestroyed() || owner() !== window) return ok(summary(receipt));
              const downloaded = await downloadCloudOpenVikingFile(connection.request, receipt.operationId, receipt.cloudOutputPath);
              if (downloaded.ok) receipt.state = 'confirmed';
              else {
                const outcome = await cloudOutcome(connection, receipt);
                if (!outcome.ok || outcome.data !== 'failed' && outcome.data !== 'cancelled') return downloaded;
                receipt.state = outcome.data;
              }
            } else {
              const checked = await cloudOutcome(connection, receipt);
              if (!checked.ok) return checked;
              receipt.state = checked.data;
            }
          } else if (receipt.taskId) {
            const status = await readManagementTaskStatus(connection, receipt.request, receipt.taskId);
            if (status) receipt.state = status;
          } else if (await verifyManagementOutcome(connection, receipt.request)) receipt.state = 'verified';
        } else {
          const confirm = await dialog.showMessageBox(window, { type: 'warning', title: '停止检查原操作',
            message: '确认停止检查本次操作？',
            detail: '远端结果可能仍待确认。停止后将关闭本地回执。',
            buttons: ['取消', '停止检查'], defaultId: 0, cancelId: 0 });
          if (confirm.response === 1) receipt.state = 'abandoned';
        }
        const settled = !unresolved(receipt);
        const saved = await ledger(connection).write(JSON.stringify(settled ? { ...receipt, cloudOutputPath: undefined, cloudUploadId: undefined } : receipt));
        if (saved.ok && settled && isCloud(connection)) await clearCloudFiles(connection, receipt);
        return saved.ok ? ok(summary(receipt)) : saved;
      } finally { busy = false; }
    },
  };
}
