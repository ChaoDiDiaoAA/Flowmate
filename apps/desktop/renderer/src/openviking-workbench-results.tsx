import type { OpenVikingManagementMethod } from '../../../../packages/contracts/src/openviking-management.ts';
import { openVikingRecord, openVikingRowTarget, type OpenVikingRowTarget } from './openviking-workbench-operations.ts';

const statusNames: Record<string, string> = {
  ok: '正常', success: '成功', pending: '等待处理', queued: '排队中', running: '处理中',
  completed: '已完成', failed: '失败', cancelled: '已取消', active: '启用', inactive: '停用',
  complete: '已完成', unavailable: '不可用', healthy: '正常', unhealthy: '异常',
};
const fieldNames: Readonly<Record<string, string>> = {
  name: '名称', title: '标题', path: '路径', uri: '资源位置', to_uri: '目标位置', target_uri: '目标位置',
  session_id: '会话', archive_id: '归档', group_id: '用户组', account_id: '账户', user_id: '用户',
  skill_name: '技能', task_type: '任务类型', resource_id: '资源', principal: '权限主体',
  role: '角色', level: '权限级别', acl_mode: '权限模式', status: '状态', state: '状态',
  type: '类型', context_type: '内容类型', score: '匹配度', count: '数量', total: '总数', line: '行号',
  line_number: '行号', tags: '标签', created_at: '创建时间', updated_at: '更新时间', completed_at: '完成时间',
  is_active: '启用', is_healthy: '服务正常', is_dir: '目录', isDir: '目录', exists: '存在',
  enabled: '启用', available: '可用', valid: '有效', success: '成功', consistent: '一致',
  size: '大小', version: '版本', progress: '进度', watch_interval: '监控间隔', mode: '写入方式',
  vector_status: '索引状态', content_updated: '内容已更新', saved: '文件已保存', keySaved: '凭据已保存到私有文件',
  skipped: '跳过', imported: '已导入', missing: '缺失', conflicts: '冲突', passed: '通过', imported_count: '已导入数量',
  errors: '错误数', processed: '已处理', failed: '失败数', pending: '等待处理', running: '处理中',
  queued: '排队数', queued_count: '排队数量', completed: '已完成', total_count: '总数',
  checks_passed: '通过检查', migrated: '已迁移', cleaned: '已清理', directories: '目录数', resources_count: '资源数量',
  truncated: '结果已截断', eof: '已至结尾', start_date: '开始日期', end_date: '结束日期', provider: '提供方',
  model: '模型', latency_ms: '耗时（毫秒）', archive_count: '归档数量', message_count: '消息数',
};
const textFields: Readonly<Record<string, string>> = {
  summary: '摘要', abstract: '摘要', overview: '概览', description: '说明', excerpt: '摘录',
  snippet: '摘录', content: '内容', text: '正文', match: '匹配内容', line_content: '匹配行',
  context: '上下文', markdown: '正文',
};
const childFields: Readonly<Record<string, string>> = {
  result: '结果', items: '条目', results: '结果', entries: '条目', children: '下级对象', data: '详情',
  resources: '资源', memories: '记忆', users: '用户', accounts: '账户', groups: '用户组', tasks: '任务',
  skills: '技能', watches: '监控', sessions: '会话', matches: '匹配', members: '成员', messages: '消息',
  archives: '归档', checks: '检查结果', issues: '问题', warnings: '提示', assets: '资源清单',
  outcomes: '处理结果', trajectories: '处理记录', files: '文件', operations: '操作', acl: '权限表',
  source: '来源', sources: '来源', provenance: '来源', settings: '设置', agent_evolution: '助手演进',
  auto_commit_policy: '自动保存策略', memory_extraction_config: '提炼设置',
  context: '上下文', hits: '匹配结果', matched: '匹配结果', errors: '错误', statuses: '状态',
};
const textResults = new Set<OpenVikingManagementMethod>(['Read', 'Abstract', 'Overview', 'GetSessionContext', 'GetSessionArchive', 'GetSkill']);
const valueNames: Readonly<Record<string, Readonly<Record<string, string>>>> = {
  status: statusNames, state: statusNames, vector_status: statusNames,
  role: { user: '用户', admin: '账户管理员', root: '系统管理员', assistant: '助手' },
  level: { read: '读取', write: '写入', manage: '管理' },
  acl_mode: { inherit: '继承权限', restricted: '限制访问' },
  mode: { create: '新建', replace: '替换', append: '追加', upsert: '更新或新建', clear: '清空' },
};

export function openVikingResultLocation(value: string) {
  if (!value.includes('://')) return value;
  try {
    const url = new URL(value);
    return `${url.protocol}//${url.host}${url.pathname}`;
  } catch { return '位置不可用'; }
}

function scalarFields(record: Record<string, unknown>) {
  return Object.entries(fieldNames).flatMap(([key, label]) => {
    const value = record[key];
    if (typeof value === 'boolean') return [{ key, label, text: value ? '是' : '否' }];
    if (typeof value === 'number' && Number.isFinite(value)) return [{ key, label, text: String(value) }];
    if (key === 'tags' && Array.isArray(value) && value.every(tag => typeof tag === 'string'))
      return [{ key, label, text: value.join('、') || '无' }];
    if (typeof value !== 'string' || !value) return [];
    const text = ['uri', 'to_uri', 'target_uri', 'path'].includes(key)
      ? openVikingResultLocation(value) : valueNames[key]?.[value] ?? value;
    return [{ key, label, text }];
  });
}

export function openVikingResultCount(result: unknown): number {
  if (Array.isArray(result)) return result.length;
  const rows = Object.entries(openVikingRecord(result)).find(([key, value]) =>
    Object.hasOwn(childFields, key) && Array.isArray(value));
  return Array.isArray(rows?.[1]) ? rows[1].length : 0;
}

type ResultView = {
  method: OpenVikingManagementMethod;
  input: Record<string, unknown>;
  busy?: boolean;
  onSelect?: (target: OpenVikingRowTarget, trigger: HTMLButtonElement) => void;
};
function ResultRows({ items, label, view, depth }: { items: unknown[]; label: string; view: ResultView; depth: number }) {
  if (!items.length) return <p className="ov-muted">暂无{label === '结果' ? '对象' : label}。</p>;
  return <div className="ov-result-table">
    <table aria-label={label}>
      <thead><tr><th scope="col">对象</th><th scope="col">详情</th></tr></thead>
      <tbody>{items.map((item, index) => {
        const object = depth <= 1 ? openVikingRowTarget(view.method, item, view.input) : undefined;
        const fields = openVikingRecord(item);
        const name = object?.name ?? scalarFields(fields)[0]?.text
          ?? (typeof item === 'string' ? openVikingResultLocation(item) : `条目 ${index + 1}`);
        return <tr key={index}>
          <th scope="row">{object && view.onSelect ? <button type="button" className="ov-object-link"
            disabled={view.busy} onClick={event => view.onSelect?.(object, event.currentTarget)}>{name}</button> : name}</th>
          <td><ResultValue value={item} view={view} depth={depth + 1} rowTitle={name} /></td>
        </tr>;
      })}</tbody>
    </table>
  </div>;
}

function ResultValue({ value, view, depth = 0, rowTitle }: { value: unknown; view: ResultView; depth?: number; rowTitle?: string }) {
  if (depth > 5 || value === null || value === undefined) return null;
  if (Array.isArray(value)) return <ResultRows items={value} label="结果" view={view} depth={depth} />;
  if (typeof value === 'boolean') {
    if (view.method === 'Health' || view.method === 'IsHealthy') return <p>{value ? '服务正常' : '服务异常'}</p>;
    if (view.method === 'SessionExists') return <p>{value ? '会话存在' : '会话不存在'}</p>;
    return <p>{value ? '是' : '否'}</p>;
  }
  if (typeof value === 'string') return rowTitle === undefined && textResults.has(view.method) && value
    ? <p className="ov-result-content">{value}</p> : null;
  const record = openVikingRecord(value);
  const fields = scalarFields(record).filter(field =>
    field.text !== rowTitle || !['name', 'title'].includes(field.key));
  const descriptions = Object.entries(textFields).flatMap(([key, label]) => {
    const value = record[key];
    return typeof value === 'string' && value.trim() ? [{ key, label, value }] : [];
  });
  const children = Object.entries(childFields).flatMap(([key, label]) => {
    const value = record[key];
    return value && typeof value === 'object' ? [{ key, label, value }] : [];
  });
  if (fields.length + descriptions.length + children.length === 0)
    return rowTitle === undefined ? <p className="ov-muted">服务未返回可显示的业务字段。</p> : null;
  return <>
    {fields.length > 0 && <dl className="ov-result-fields">
      {fields.map(({ key, label, text }) => <div key={key}><dt>{label}</dt><dd>{text}</dd></div>)}
    </dl>}
    {descriptions.map(({ key, label, value }) => <div key={key} className="ov-result-description">
      <strong>{label}</strong><p className="ov-result-content">{value}</p>
    </div>)}
    {children.map(({ key, label, value }) => Array.isArray(value)
      ? <ResultRows key={key} items={value} label={label} view={view} depth={depth + 1} />
      : <div className="ov-result-description" key={key}><strong>{label}</strong>
        <ResultValue value={value} view={view} depth={depth + 1} /></div>)}
  </>;
}

export function OpenVikingResult({ result, ...view }: ResultView & { result: unknown }) {
  if (result === null || result === undefined || result === '') return <p className="ov-muted">
    {view.method === 'GetTask' ? '未找到该任务。' : '服务未返回内容。'}
  </p>;
  if (typeof result === 'string' && !textResults.has(view.method)) return <p className="ov-muted">服务已返回响应。</p>;
  return <ResultValue value={result} view={view} />;
}
