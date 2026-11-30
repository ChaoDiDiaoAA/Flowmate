import { useState } from 'react';
import { openVikingManagement, type OpenVikingManagementMethod, type OpenVikingManagementReceipt, type OpenVikingManagementView } from '../../../../packages/contracts/src/openviking-management.ts';

const roleNames = { P: '用户', A: '账户管理员', S: '系统管理员' };
const receiptNames = { unknown: '结果待确认', accepted: '已受理', running: '处理中', confirmed: '已确认', verified: '核对通过',
  completed: '已完成', failed: '失败', cancelled: '已取消', abandoned: '已停止检查' };
const operationNames: Record<OpenVikingManagementMethod, string> = {
  AddResource: '增加资源',
  Compile: '编译资源',
  ResolveOpenVikingAssets: '解析资源清单',
  PreflightOpenVikingAsset: '检查资源准备情况',
  List: '列出资源',
  ListPage: '分页列出资源',
  Tree: '查看目录树',
  TreePage: '分页查看目录树',
  Stat: '查看资源状态',
  Attrs: '查看资源属性',
  Read: '读取内容',
  DownloadBytes: '下载文件',
  Abstract: '查看摘要',
  Overview: '查看概览',
  Mkdir: '新建目录',
  Remove: '删除资源',
  Move: '移动资源',
  Write: '写入内容',
  BatchWrite: '批量写入内容',
  SetTags: '设置标签',
  Reindex: '重建索引',
  Find: '查找资源',
  Search: '搜索资源',
  SearchContext: '搜索上下文',
  Grep: '按内容查找',
  Glob: '按路径查找',
  CreateSession: '创建会话',
  ListSessions: '列出会话',
  GetSession: '查看会话',
  UpdateSessionConfig: '更新会话设置',
  SessionExists: '检查会话是否存在',
  GetSessionContext: '查看会话上下文',
  GetSessionArchive: '查看会话归档',
  DeleteSession: '删除会话',
  AddMessage: '添加消息',
  BatchAddMessages: '批量添加消息',
  CommitSession: '保存会话',
  GetTask: '查看任务',
  CancelTask: '取消任务',
  ListTasks: '列出任务',
  AddSkill: '安装技能',
  ListSkills: '列出技能',
  FindSkills: '搜索技能',
  ValidateSkill: '检查技能',
  GetSkill: '查看技能',
  UpdateSkill: '更新技能',
  DeleteSkill: '删除技能',
  ListWatches: '列出监控',
  GetWatch: '查看监控',
  UpdateWatch: '更新监控',
  DeleteWatch: '删除监控',
  TriggerWatch: '触发监控',
  ExportOVPack: '导出资源包',
  BackupOVPack: '备份资源包',
  ImportOVPack: '导入资源包',
  RestoreOVPack: '恢复资源包',
  ACL: '查看访问权限',
  SetACL: '设置访问权限',
  SetACLMode: '设置权限模式',
  GrantACL: '授予访问权限',
  RevokeACL: '撤销访问权限',
  DeleteACL: '删除权限设置',
  ListExperienceTrajectories: '查看历史处理记录',
  GetExperienceOutcomes: '查看历史处理结果',
  AdminCreateAccount: '创建账户',
  AdminCreateAccountWithOptions: '创建账户并应用选项',
  AdminListAccounts: '列出账户',
  AdminListAccountsWithOptions: '按条件列出账户',
  AdminDeleteAccount: '删除账户',
  AdminRegisterUser: '注册用户',
  AdminRegisterUserWithOptions: '注册用户并应用选项',
  AdminListUsers: '列出用户',
  AdminListUsersWithOptions: '按条件列出用户',
  AdminRemoveUser: '删除用户',
  AdminSetRole: '设置角色',
  AdminRegenerateKey: '重新签发密钥',
  AdminRegenerateKeyWithOptions: '按选项重新签发密钥',
  AdminMigrate: '迁移数据',
  AdminCreateGroup: '创建用户组',
  AdminListGroups: '列出用户组',
  AdminDeleteGroup: '删除用户组',
  AdminListGroupMembers: '查看组成员',
  AdminAddGroupMember: '添加组成员',
  AdminRemoveGroupMember: '移除组成员',
  AdminGetAgentEvolution: '查看助手演进设置',
  AdminSetAgentEvolution: '设置助手演进',
  AdminGetAccountSettings: '查看账户设置',
  AdminSetAccountAgentEvolution: '设置账户的助手演进',
  WaitProcessed: '等待处理完成',
  CheckConsistency: '检查一致性',
  Health: '查看服务健康状态',
  QueueStatus: '查看排队状态',
  VikingDBStatus: '查看数据库状态',
  ModelsStatus: '查看模型状态',
  GetStatus: '查看服务状态',
  IsHealthy: '检查服务是否正常',
};

const resultFieldLabels: Readonly<Record<string, string>> = {
  name: '名称', title: '标题', path: '路径', uri: '资源位置', group_id: '用户组', account_id: '账户', user_id: '用户',
  principal: '权限主体', role: '角色', level: '权限级别', acl_mode: '权限模式', status: '状态', count: '数量', total: '总数',
};
const resultValueLabels: Readonly<Record<string, Readonly<Record<string, string>>>> = {
  status: { ok: '正常', success: '成功', pending: '等待处理', running: '处理中', completed: '已完成', failed: '失败', cancelled: '已取消' },
  role: { user: '用户', admin: '账户管理员', root: '系统管理员' },
  level: { read: '读取', write: '写入', manage: '管理' },
  acl_mode: { inherit: '继承权限', restricted: '限制访问' },
};

function resultLocation(value: string): string {
  if (!value.includes('://')) return value;
  try {
    const url = new URL(value);
    return `${url.protocol}//${url.host}${url.pathname}`;
  } catch { return '路径不可用'; }
}

function readableResult(value: unknown): string[] {
  if (typeof value === 'string') return value ? [value] : [];
  if (typeof value === 'boolean') return [value ? '是' : '否'];
  if (Array.isArray(value)) return value.flatMap(readableResult);
  if (!value || typeof value !== 'object') return [];
  const record = value as Record<string, unknown>;
  const fields = Object.entries(resultFieldLabels).flatMap(([key, label]) => {
    const field = record[key];
    if (typeof field === 'number' && Number.isFinite(field) && (key === 'count' || key === 'total')) return [`${label}：${field}`];
    if (typeof field !== 'string' || !field || key === 'count' || key === 'total') return [];
    const text = key === 'uri' || key === 'path' ? resultLocation(field) : resultValueLabels[key]?.[field] ?? field;
    return [`${label}：${text}`];
  });
  if (typeof record.is_healthy === 'boolean') fields.push(`服务状态：${record.is_healthy ? '正常' : '异常'}`);
  if (Array.isArray(record.result)) fields.push(`本页数量：${record.result.length}`);
  if (record.hasMore === true) fields.push('还有后续结果。');
  const descriptions = ['content', 'text', 'description', 'summary'].flatMap(key =>
    typeof record[key] === 'string' ? [record[key]] : []);
  const children = ['result', 'items', 'results', 'entries', 'children', 'data', 'resources', 'memories', 'users', 'accounts', 'groups', 'tasks', 'skills']
    .flatMap(key => readableResult(record[key]));
  if (Array.isArray(record.members)) {
    for (const member of record.members) {
      if (typeof member === 'string') children.push(`成员：${member}`);
    }
  }
  return [...fields, ...descriptions, ...children];
}

export function OpenVikingManagementPanel() {
  const [connection, setConnection] = useState<OpenVikingManagementView | null>(null);
  const [method, setMethod] = useState<OpenVikingManagementMethod | ''>('');
  const [parameters, setParameters] = useState('{}');
  const [result, setResult] = useState<string[]>();
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [receipt, setReceipt] = useState<OpenVikingManagementReceipt | null>(null);
  const unresolved = !!receipt && ['unknown', 'accepted', 'running'].includes(receipt.state);
  const available = (Object.keys(openVikingManagement) as OpenVikingManagementMethod[])
    .filter(key => connection && openVikingManagement[key].roles.includes(connection.role));
  const api = window.flowmate.openVikingManagement;
  async function refreshReceipt(id: string) {
    const found = await api.receipt(id);
    if (!found.ok) throw Error(found.error.message);
    setReceipt(found.data);
  }
  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError(undefined);
    setResult(undefined);
    try { await action(); }
    catch (cause) { setError(cause instanceof Error && /[\u4e00-\u9fff]/u.test(cause.message) ? cause.message : '暂无法确认操作结果，请检查连接和原操作。'); }
    finally { setBusy(false); }
  }
  return <details>
    <summary>OpenViking 管理</summary>
    <p>请选择本机 OpenViking 或云端工作区的管理身份文件。</p>
    <p>云端管理由已连接工作区验证身份。</p>
    <button type="button" disabled={busy} onClick={() => void run(async () => {
      const connected = await api.connect();
      if (!connected.ok) throw Error(connected.error.message);
      if (!connected.data) return;
      setConnection(connected.data);
      setReceipt(null);
      setMethod('');
      setParameters('{}');
      await refreshReceipt(connected.data.connectionId);
    })}>选择管理身份</button>
    {connection && <>
      <p>{roleNames[connection.role]} · {connection.endpoint}</p>
      <button type="button" disabled={busy} onClick={() => void run(async () => {
        const disconnected = await api.disconnect(connection.connectionId);
        if (!disconnected.ok) throw Error(disconnected.error.message);
        setConnection(null);
        setReceipt(null);
      })}>断开管理连接</button>
      {receipt && <p>{operationNames[receipt.method]} · {receiptNames[receipt.state]}</p>}
      {receipt && unresolved && <div>
        <button type="button" disabled={busy} onClick={() => void run(async () => {
          const checked = await api.resolveReceipt({ connectionId: connection.connectionId, operationId: receipt.operationId, action: 'check' });
          if (!checked.ok) throw Error(checked.error.message);
          setReceipt(checked.data);
        })}>检查原操作或继续保存</button>
        <button type="button" disabled={busy} onClick={() => void run(async () => {
          const checked = await api.resolveReceipt({ connectionId: connection.connectionId, operationId: receipt.operationId, action: 'abandon' });
          if (!checked.ok) throw Error(checked.error.message);
          setReceipt(checked.data);
        })}>停止检查本次操作</button>
      </div>}
      <label>操作 <select disabled={busy} value={method} onChange={event => {
        setMethod(event.target.value as OpenVikingManagementMethod | '');
        setParameters('{}');
        setResult(undefined);
        setError(undefined);
      }}><option value="">选择操作</option>{available.map(key => <option key={key} value={key}>{operationNames[key]}</option>)}</select></label>
      {method && <>
        <p>参数字段：{Object.keys(openVikingManagement[method].input.shape).join(', ') || '无'}</p>
        {method === 'CreateSession' && <p>会话名称可留空。</p>}
        <label>操作参数（JSON） <textarea disabled={busy} maxLength={24000} value={parameters}
          onChange={event => setParameters(event.target.value)} /></label>
        <button type="button" disabled={busy || unresolved && openVikingManagement[method].mutates} onClick={() => void run(async () => {
          const parsed = openVikingManagement[method].input.safeParse(JSON.parse(parameters));
          if (!parsed.success) throw Error('参数不符合所选操作的要求，请核对后重试。');
          const response = await api.execute({ connectionId: connection.connectionId, method, input: parsed.data });
          await refreshReceipt(connection.connectionId);
          if (!response.ok) throw Error(response.error.message);
          const displayed = readableResult(response.data);
          setResult(displayed.length ? displayed : [openVikingManagement[method].mutates ? '已提交更改，请检查处理状态。' : '查询完成，暂无可显示的内容。']);
        })}>{openVikingManagement[method].mutates ? '确认更改' : '查询'}</button>
      </>}
    </>}
    {error && <p role="alert">{error}</p>}
    {result && <div role="status">{result.map((content, index) => <p key={index} style={{ whiteSpace: 'pre-wrap' }}>{content}</p>)}</div>}
  </details>;
}
