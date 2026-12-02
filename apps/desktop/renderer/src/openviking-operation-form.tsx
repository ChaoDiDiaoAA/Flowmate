import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { z } from 'zod';
import { isOpenVikingManagementWrite, openVikingManagement, type OpenVikingManagementMethod } from '../../../../packages/contracts/src/openviking-management.ts';

const fieldLabels: Readonly<Record<string, string>> = {
  uri: '目标资源', from: '来源', to: '目标路径', to_uri: '目标路径', parent: '父目录', target_uri: '目标目录',
  sourceUrl: '来源网址', create_parent: '创建父目录', add_type: '资源类型', reason: '原因', instruction: '指令',
  wait: '等待完成', timeout: '等待时限（秒）', strict: '严格检查', directly_upload_media: '直接上传媒体',
  watch_interval: '监控间隔（秒）', ignore_dirs: '忽略目录', include: '包含范围', exclude: '排除范围',
  preserve_structure: '保留目录结构', processing_mode: '处理方式', args: '附加参数',
  acl: '权限设置', acl_mode: '权限模式', entries: '权限条目', principal: '权限主体', level: '权限级别',
  tags: '标签', tag_mode: '标签处理方式', privateOptionsFromFile: '从文件读取私有选项', extra: '补充选项',
  internal_task: '内部处理方式', is_active: '启用', source_name: '来源名称', skill: '技能', skillName: '技能名称',
  description: '说明', recursive: '包含下级资源', content: '正文', content_base64: '编码后的文件内容',
  mode: '处理方式', operations: '写入条目', force: '强制执行', sessionId: '会话', auto_create: '不存在时创建',
  disableAutoCommit: '关闭自动保存', memory_policy: '记忆策略', auto_commit_policy: '自动保存策略',
  memory_extraction_config: '记忆提取设置', role: '角色', parts: '消息段落', created_at: '创建时间', peer_id: '来源身份',
  turn_id: '所属轮次', message_kind: '消息类型', source_message_ids: '原消息', messages: '消息',
  keep_recent_count: '保留的最近消息数', retention_mode: '保留方式', keep_recent_turn_count: '保留的最近对话轮次',
  retained_message_token_budget: '消息保留上限（词元）', min_raw_tail_steps: '最少保留的原始步骤', eventTags: '事件标签',
  reset_context: '重置上下文', extraction_metadata: '提取选项', event: '事件', taskId: '任务', data: '技能内容',
  list_only: '仅列出', source_metadata: '来源信息', skills: '所选技能', from_source: '按原来源更新',
  on_conflict: '冲突处理方式', vector_mode: '索引处理方式', accountId: '目标账户', adminUserId: '管理员用户',
  userId: '目标用户', groupId: '用户组', cleanup: '清理迁移数据', enabled: '启用',
  manifest_yaml: '资源清单', catalog_yaml: '资源目录清单', manifest_label: '清单显示名称', catalog_label: '目录显示名称',
  name: '名称', repo_url: '仓库网址', branch: '分支', commit: '提交版本', output: '显示方式', format: '输出格式',
  abs_limit: '摘要长度上限', overview_limit: '概览长度上限', include_abstract: '包含摘要', include_overview: '包含概览',
  show_all_hidden: '显示隐藏资源', node_limit: '最多返回节点数', offset: '起始偏移', limit: '返回数量', page: '页码',
  extra_fields: '附加显示字段', include_tags: '显示标签', simple: '简化显示', sort_by: '排序字段', sort_order: '排序方向',
  directories_only: '仅显示目录', level_limit: '目录层数上限', query: '查询内容', score_threshold: '最低匹配分数',
  filter: '筛选条件', context_type: '上下文类别', include_provenance: '显示来源', read_content: '读取正文',
  since: '起始时间', until: '截止时间', time_field: '时间字段', events_time_decay_protection: '事件时间衰减保护',
  image_url: '图片地址', imageFromFile: '选择本地图片', search_type: '搜索类型', session_id: '会话',
  query_expansion: '查询扩展方式', max_tokens: '结果上限（词元）', quotas: '各类别配额', purpose: '使用目的', detail: '结果详细程度',
  dedup_turns: '去重轮次', exclude_uris: '排除的资源位置', peer_scope: '来源身份范围', other_peer_penalty: '其他身份的结果降权',
  rewrite: '改写设置', rewrite_max_bullets: '改写要点数量上限', pattern: '匹配规则', case_insensitive: '忽略大小写',
  exclude_uri: '排除的资源位置', token_budget: '上下文预算（词元）', archiveId: '归档', task_type: '任务类型',
  status: '状态', resource_id: '关联资源', source_path: '来源路径', skill_dir_name: '技能所在目录', include_content: '包含正文',
  include_files: '包含文件列表', include_source: '包含来源', active_only: '仅列出已启用项', include_vectors: '包含向量索引',
  start_date: '起始日期', end_date: '截止日期',
};

const optionLabels: Readonly<Record<string, string>> = {
  '': '使用服务默认值', create: '新建', replace: '替换', append: '追加', upsert: '更新或新建', clear: '清除',
  user: '用户', admin: '管理员', assistant: '助手', inherit: '继承权限', restricted: '限制访问',
  read: '读取', write: '写入', manage: '管理', fail: '遇到冲突就停止', overwrite: '覆盖', skip: '跳过',
  auto: '自动', recompute: '重建索引', require: '要求包含现有索引', json: '结构化输出', table: '表格输出', '*': '所有技能',
};
const primaryFields = new Set([
  'sessionId', 'session_id', 'accountId', 'role', 'name', 'limit', 'tags', 'mode', 'acl_mode', 'entries',
  'sourceUrl', 'privateOptionsFromFile', 'parent', 'to', 'to_uri', 'taskId', 'target_uri', 'recursive', 'auto_create',
  'content', 'parts', 'data', 'catalog_yaml', 'image_url', 'imageFromFile', 'filter', 'context_type', 'task_type', 'status',
  'on_conflict', 'vector_mode', 'include_vectors', 'format', 'timeout', 'auto_commit_policy', 'memory_extraction_config',
]);
const multilineFields = new Set(['content', 'instruction', 'description', 'content_base64', 'manifest_yaml', 'catalog_yaml', 'data', 'query']);

type Control =
  | { kind: 'text'; min?: number | null; max?: number | null }
  | { kind: 'number'; min?: number | null; max?: number | null; integer?: boolean }
  | { kind: 'boolean' | 'dynamic' }
  | { kind: 'select'; choices: readonly string[] }
  | { kind: 'object'; fields: Field[] }
  | { kind: 'record'; value: Control }
  | { kind: 'list'; item: Control; max?: number; min?: number }
  | { kind: 'tuple'; items: Control[] }
  | { kind: 'choice'; options: Array<{ schema: z.ZodTypeAny; control: Control }>; labels: string[] };

type Field = { name: string; label: string; control: Control; optional: boolean; nullable: boolean };
type DraftFields = Record<string, Draft>;
type Draft = string | number | boolean | null | undefined
  | { kind: 'object'; fields: DraftFields }
  | { kind: 'list'; items: Array<{ id: number; value: Draft }> }
  | { kind: 'record'; entries: Array<{ id: number; key: string; value: Draft }> }
  | { kind: 'choice'; option: number; value: Draft };
type UpdateDraft = (update: (draft: Draft) => Draft) => void;

function businessLabel(name: string, method: OpenVikingManagementMethod, control?: Control) {
  if (name === 'level' && control && control.kind !== 'select') return method === 'GetSkill' ? '技能详情级别' : '检索层级';
  if (name === 'limit' && method === 'Read') return '读取长度';
  if (name === 'mode' && method === 'SetTags') return '标签处理方式';
  return fieldLabels[name] ?? '此项';
}

function fieldsFor(shape: z.ZodRawShape, method: OpenVikingManagementMethod): Field[] {
  return Object.entries(shape).flatMap(([name, schema]) => {
    if (name === 'telemetry') return [];
    let valueSchema = schema;
    let optional = false;
    let nullable = false;
    while (valueSchema instanceof z.ZodEffects || valueSchema instanceof z.ZodOptional || valueSchema instanceof z.ZodNullable) {
      if (valueSchema instanceof z.ZodEffects) valueSchema = valueSchema.innerType();
      else {
        optional ||= valueSchema instanceof z.ZodOptional;
        nullable ||= valueSchema instanceof z.ZodNullable;
        valueSchema = valueSchema.unwrap();
      }
    }
    const control = controlFor(valueSchema, name, method);
    return [{ name, label: businessLabel(name, method, control), control, optional, nullable }];
  });
}

function choiceLabels(name: string, options: Control[]): string[] {
  if (name === 'skills') return ['选择技能名称', '所有技能'];
  if (name === 'context_type') return ['单个类别', '多个类别'];
  if (name === 'target_uri') return ['单个位置', '位置列表'];
  if (name === 'dedup_turns') return ['指定轮次', '使用开关'];
  if (name === 'other_peer_penalty') return ['统一分值', '按身份设置'];
  return options.map(control => control.kind === 'text' ? '填写正文' : '按字段填写');
}

function controlFor(schema: z.ZodTypeAny, name: string, method: OpenVikingManagementMethod): Control {
  if (schema instanceof z.ZodEffects) return controlFor(schema.innerType(), name, method);
  if (schema instanceof z.ZodString) return { kind: 'text', min: schema.minLength, max: schema.maxLength };
  if (schema instanceof z.ZodNumber) return { kind: 'number', min: schema.minValue, max: schema.maxValue, integer: schema.isInt };
  if (schema instanceof z.ZodBoolean) return { kind: 'boolean' };
  if (schema instanceof z.ZodEnum) return { kind: 'select', choices: schema.options };
  if (schema instanceof z.ZodLiteral && typeof schema.value === 'string') return { kind: 'select', choices: [schema.value] };
  if (schema instanceof z.ZodObject) return { kind: 'object', fields: fieldsFor(schema.shape, method) };
  if (schema instanceof z.ZodRecord) return { kind: 'record', value: controlFor(schema.valueSchema, name, method) };
  if (schema instanceof z.ZodArray) return { kind: 'list', item: controlFor(schema.element, name, method), min: schema._def.minLength?.value, max: schema._def.maxLength?.value };
  if (schema instanceof z.ZodTuple) return { kind: 'tuple', items: schema.items.map((item: z.ZodTypeAny) => controlFor(item, name, method)) };
  if (schema instanceof z.ZodUnknown) return { kind: 'dynamic' };
  if (schema instanceof z.ZodUnion) {
    const options = schema.options.map((option: z.ZodTypeAny) => ({ schema: option, control: controlFor(option, name, method) }));
    const controls = options.map((option: { control: Control }) => option.control) as Control[];
    if (controls.every(control => control.kind === 'text')) return controls[0];
    if (controls.every(control => control.kind === 'select')) return { kind: 'select', choices: [...new Set(controls.flatMap(control => control.choices))] };
    return { kind: 'choice', options, labels: choiceLabels(name, controls) };
  }
  throw Error(`Unsupported OpenViking operation field: ${method}.${name}`);
}

const dynamicOptions: Array<{ label: string; control: Control }> = [
  { label: '文字', control: { kind: 'text' } }, { label: '数字', control: { kind: 'number' } },
  { label: '开关', control: { kind: 'boolean' } }, { label: '列表', control: { kind: 'list', item: { kind: 'dynamic' } } },
  { label: '键值表', control: { kind: 'record', value: { kind: 'dynamic' } } },
];

function dynamicOption(value: unknown) {
  if (value === null) return dynamicOptions.length;
  if (typeof value === 'number') return 1;
  if (typeof value === 'boolean') return 2;
  if (typeof value === 'object' && 'kind' in value && value.kind === 'list') return 3;
  if (typeof value === 'object' && 'kind' in value && value.kind === 'record') return 4;
  return 0;
}

function toDraftFields(fields: Field[], value: unknown): DraftFields {
  const input = typeof value === 'object' && value !== null ? value as Record<string, unknown> : {};
  return Object.fromEntries(fields.map(field => [field.name,
    field.optional && input[field.name] === undefined ? undefined : toDraft(field.control, input[field.name]),
  ]));
}

function toDraft(control: Control, value?: unknown): Draft {
  if (value === null) return null;
  switch (control.kind) {
    case 'text': return typeof value === 'string' ? value : '';
    case 'number': return typeof value === 'number' ? value : NaN;
    case 'boolean': return typeof value === 'boolean' ? value : false;
    case 'select': return typeof value === 'string' ? value : control.choices.length === 1 ? control.choices[0] : undefined;
    case 'object': return { kind: 'object', fields: toDraftFields(control.fields, value) };
    case 'list': return { kind: 'list', items: Array.isArray(value) ? value.map((item, id) => ({ id, value: toDraft(control.item, item) })) : [] };
    case 'tuple': return { kind: 'list', items: control.items.map((item, id) => ({ id, value: toDraft(item, Array.isArray(value) ? value[id] : undefined) })) };
    case 'record': return { kind: 'record', entries: typeof value === 'object' ? Object.entries(value).map(([key, item], id) => ({ id, key, value: toDraft(control.value, item) })) : [] };
    case 'choice': {
      const selected = control.options.findIndex(option => option.schema.safeParse(value).success);
      const byType = control.options.findIndex(option => (option.control.kind === 'text' && typeof value === 'string')
        || ((option.control.kind === 'list' || option.control.kind === 'tuple') && Array.isArray(value))
        || (option.control.kind === 'number' && typeof value === 'number'));
      const option = selected < 0 ? Math.max(0, byType) : selected;
      return { kind: 'choice', option, value: toDraft(control.options[option].control, value) };
    }
    case 'dynamic': {
      let variant = dynamicOption(value);
      if (Array.isArray(value)) variant = 3;
      else if (value && typeof value === 'object') variant = 4;
      return toDraft(dynamicOptions[variant].control, value);
    }
  }
}

function readDraft(draft: Draft): unknown {
  if (typeof draft === 'number' && !Number.isFinite(draft)) throw Error('请填写有效的数值。');
  if (typeof draft !== 'object' || draft === null) return draft;
  switch (draft.kind) {
    case 'object': return readDraftFields(draft.fields);
    case 'list': return draft.items.map(item => readDraft(item.value));
    case 'choice': return readDraft(draft.value);
    case 'record': {
      const keys = draft.entries.map(entry => entry.key);
      if (new Set(keys).size !== keys.length) throw Error('同一组键值中的名称不能重复。');
      if (keys.includes('__proto__')) throw Error('请更换保留的字段名称。');
      return Object.fromEntries(draft.entries.map(entry => [entry.key, readDraft(entry.value)]));
    }
  }
}

function readDraftFields(fields: DraftFields) {
  return Object.fromEntries(Object.entries(fields).flatMap(([name, draft]) => draft === undefined ? [] : [[name, readDraft(draft)]]));
}

type EditorProps = { id: string; name: string; label: string; control: Control; draft: Draft; update: UpdateDraft; optional?: boolean; required?: boolean };

function updateObjectField(draft: Draft, name: string, change: (value: Draft) => Draft): Draft {
  if (typeof draft !== 'object' || draft?.kind !== 'object') return draft;
  return { kind: 'object', fields: { ...draft.fields, [name]: change(draft.fields[name]) } };
}

function FieldEditor({ field, draft, update, topLevel }: { field: Field; draft: Draft; update: UpdateDraft; topLevel?: boolean }) {
  const id = useId();
  const { name, label, control, optional, nullable } = field;
  const direct = control.kind === 'text' || control.kind === 'number' || control.kind === 'boolean' || control.kind === 'select';
  const hasDefaultOption = control.kind === 'select' || control.kind === 'boolean';
  const visible = draft !== null && (direct || draft !== undefined);
  return <div className="ov-form-field" data-operation-field={topLevel ? name : undefined}>
    <div className="ov-form-field-heading">
      {visible && direct ? <label htmlFor={id}>{label}</label> : <span id={`${id}-label`}>{label}</span>}
      {!direct && (draft === undefined || draft === null) && <button type="button" aria-label={`填写${label}`}
        onClick={() => update(() => toDraft(control))}>填写</button>}
      {nullable && draft !== null && <button type="button" aria-label={`清空${label}`} onClick={() => update(() => null)}>清空</button>}
      {optional && draft !== undefined && (!hasDefaultOption || draft === null) && <button type="button" aria-label={`省略${label}`}
        title="使用服务默认值" onClick={() => update(() => undefined)}>用默认值</button>}
    </div>
    {draft === null && <small>已选择清空</small>}
    {visible && <ValueEditor id={id} {...{ name, label, control, draft, update, optional }} required={!optional && !nullable} />}
  </div>;
}

function NumberEditor({ id, label, control, draft, update, optional, required }: EditorProps & { control: Extract<Control, { kind: 'number' }> }) {
  const min = control.min ?? undefined;
  const max = control.max ?? undefined;
  const hasDisplayMax = max !== undefined && max !== Number.MAX_SAFE_INTEGER;
  let range: string | undefined;
  if (min !== undefined && hasDisplayMax) range = `${min} 至 ${max}`;
  else if (min !== undefined && min > 0) range = `至少 ${min}`;
  else if (hasDisplayMax) range = `最多 ${max}`;
  return <>
    <input id={id} aria-label={label} type="number" min={min} max={max} step={control.integer ? 1 : 'any'}
      aria-required={required || undefined} aria-describedby={range ? `${id}-range` : undefined}
      value={typeof draft === 'number' && Number.isFinite(draft) ? draft : ''}
      onChange={event => { const value = event.target.valueAsNumber; update(() => optional && Number.isNaN(value) ? undefined : value); }} />
    {range && <small id={`${id}-range`}>{range}</small>}
  </>;
}

function PayloadFile({ label, maxLength, base64, draft, update }: {
  label: string; maxLength: number; base64: boolean; draft: Draft; update: UpdateDraft;
}) {
  const latest = useRef<File | undefined>(undefined);
  const [notice, setNotice] = useState<string>();
  useEffect(() => () => { latest.current = undefined; }, []);
  return <>
    <label className="ov-form-file">{label}<input type="file" onChange={async event => {
      const file = event.currentTarget.files?.[0];
      event.currentTarget.value = '';
      if (!file) return;
      latest.current = file;
      setNotice(undefined);
      try {
        if (file.size > (base64 ? Math.floor(maxLength / 4) * 3 : maxLength * 4)) throw Error();
        const content = base64 ? btoa(Array.from(new Uint8Array(await file.arrayBuffer()), byte => String.fromCharCode(byte)).join(''))
          : new TextDecoder('utf-8', { fatal: true }).decode(await file.arrayBuffer());
        if (latest.current !== file) return;
        if (content.length > maxLength) throw Error();
        update(current => current === draft ? content : current);
      } catch {
        if (latest.current === file) setNotice('无法读取此文件。请检查文件格式和大小。');
      }
    }} /></label>
    {notice && <small role="alert">{notice}</small>}
  </>;
}

function ListEditor({ id, label, name, control, draft, update }: EditorProps & { control: Extract<Control, { kind: 'list' | 'tuple' }> }) {
  if (typeof draft !== 'object' || draft?.kind !== 'list') return null;
  const { items } = draft;
  const editable = control.kind === 'list';
  return <div className="ov-form-group" role="group" aria-label={label}>
    {items.map((item, index) => <div className="ov-form-row" key={item.id}>
      <ValueEditor id={`${id}-${item.id}`} label={`${label}第 ${index + 1} 项`} name={name}
        control={editable ? control.item : control.items[index]} draft={item.value}
        update={change => update(current => typeof current === 'object' && current?.kind === 'list'
          ? { kind: 'list', items: current.items.map(row => row.id === item.id ? { ...row, value: change(row.value) } : row) } : current)} />
      {editable && <button type="button" aria-label={`移除${label}第 ${index + 1} 项`} onClick={() => update(current =>
        typeof current === 'object' && current?.kind === 'list' ? { kind: 'list', items: current.items.filter(row => row.id !== item.id) } : current)}>移除</button>}
    </div>)}
    {editable && <>
      {control.min !== undefined && control.min > 0 && <small>至少 {control.min} 项</small>}
      <button type="button" aria-label={`添加${label}`} disabled={control.max !== undefined && items.length >= control.max}
        onClick={() => update(current => typeof current === 'object' && current?.kind === 'list'
          ? { kind: 'list', items: [...current.items, { id: (current.items.at(-1)?.id ?? -1) + 1, value: toDraft(control.item) }] } : current)}>添加一项</button>
    </>}
  </div>;
}

function RecordEditor({ id, label, control, draft, update }: EditorProps & { control: Extract<Control, { kind: 'record' }> }) {
  if (typeof draft !== 'object' || draft?.kind !== 'record') return null;
  function updateEntry(entryId: number, change: (entry: { id: number; key: string; value: Draft }) => { id: number; key: string; value: Draft }) {
    update(current => typeof current === 'object' && current?.kind === 'record'
      ? { kind: 'record', entries: current.entries.map(entry => entry.id === entryId ? change(entry) : entry) } : current);
  }
  return <div className="ov-form-group" role="group" aria-label={label}>
    {draft.entries.map((entry, index) => <div className="ov-form-row" key={entry.id}>
      <label>字段名称<input aria-label={`${label}第 ${index + 1} 项字段名称`} value={entry.key} onChange={event => {
        const key = event.target.value;
        updateEntry(entry.id, row => ({ ...row, key }));
      }} /></label>
      <ValueEditor id={`${id}-${entry.id}`} name="" label={`${label}第 ${index + 1} 项的值`} control={control.value}
        draft={entry.value} update={change => updateEntry(entry.id, row => ({ ...row, value: change(row.value) }))} />
      <button type="button" aria-label={`移除${label}第 ${index + 1} 项`} onClick={() => update(current =>
        typeof current === 'object' && current?.kind === 'record' ? { kind: 'record', entries: current.entries.filter(row => row.id !== entry.id) } : current)}>移除</button>
    </div>)}
    <button type="button" aria-label={`添加${label}字段`} onClick={() => update(current => typeof current === 'object' && current?.kind === 'record'
      ? { kind: 'record', entries: [...current.entries, { id: (current.entries.at(-1)?.id ?? -1) + 1, key: '', value: toDraft(control.value) }] } : current)}>添加字段</button>
  </div>;
}

function ValueEditor(props: EditorProps) {
  const { id, name, label, control, draft, update, optional, required } = props;
  switch (control.kind) {
    case 'text': {
      const value = typeof draft === 'string' ? draft : '';
      const rows = name === '' ? 2 : 4;
      const setText = (text: string) => update(() => text);
      const attributes = { id, 'aria-label': label, 'aria-required': required || undefined, maxLength: control.max ?? undefined, value };
      return <>
        {name === '' || multilineFields.has(name) ? <textarea {...attributes} rows={rows} onChange={event => setText(event.target.value)} />
          : <input {...attributes} onChange={event => setText(event.target.value)} />}
        {optional && draft === undefined && !control.min && <button type="button" aria-label={`将${label}设为空白`} onClick={() => setText('')}>设为空白</button>}
        {optional && draft === '' && <small>已填写空白</small>}
        {['content_base64', 'manifest_yaml', 'catalog_yaml', 'data'].includes(name) && control.max && <PayloadFile
          label={name === 'content_base64' ? '选择本地文件' : `读取${label}文件`} maxLength={control.max} base64={name === 'content_base64'} draft={draft} update={update} />}
      </>;
    }
    case 'number': return <NumberEditor {...props} control={control} />;
    case 'boolean': {
      if (optional) return <select id={id} aria-label={label} value={draft === undefined ? '' : String(draft)} onChange={event => {
        const value = event.target.value;
        update(() => value === '' ? undefined : value === 'true');
      }}><option value="">不填写</option><option value="true">开启</option><option value="false">关闭</option></select>;
      return <input id={id} aria-label={label} type="checkbox" role="switch" checked={draft === true} onChange={event => {
        const checked = event.target.checked;
        update(() => checked);
      }} />;
    }
    case 'select': return <select id={id} aria-label={label} aria-required={required || undefined}
      value={typeof draft === 'string' ? String(control.choices.indexOf(draft)) : ''} onChange={event => {
        const value = event.target.value;
        update(() => value === '' ? undefined : control.choices[Number(value)]);
      }}>
      <option value="" disabled={!optional}>{optional ? '不填写' : '请选择'}</option>
      {control.choices.map((choice, index) => <option key={choice} value={index}>{optionLabels[choice]}</option>)}
    </select>;
    case 'object': return typeof draft === 'object' && draft?.kind === 'object' && <div className="ov-form-group" role="group" aria-label={label}>
      {control.fields.map(field => <FieldEditor key={field.name} field={field} draft={draft.fields[field.name]}
        update={change => update(current => updateObjectField(current, field.name, change))} />)}
    </div>;
    case 'list': case 'tuple': return <ListEditor {...props} control={control} />;
    case 'record': return <RecordEditor {...props} control={control} />;
    case 'choice': return typeof draft === 'object' && draft?.kind === 'choice' && <div className="ov-form-group" role="group" aria-label={label}>
      <select aria-label={`${label}的填写方式`} value={draft.option} onChange={event => {
        const option = Number(event.target.value);
        update(() => ({ kind: 'choice', option, value: toDraft(control.options[option].control) }));
      }}>{control.labels.map((choice, index) => <option key={choice} value={index}>{choice}</option>)}</select>
      <ValueEditor {...props} key={draft.option} control={control.options[draft.option].control} draft={draft.value}
        update={change => update(current => typeof current === 'object' && current?.kind === 'choice' && current.option === draft.option
          ? { ...current, value: change(current.value) } : current)} />
    </div>;
    case 'dynamic': {
      const option = dynamicOption(draft);
      const selected = dynamicOptions[option];
      return <div className="ov-form-group" role="group" aria-label={label}>
        <select aria-label={`${label}的填写方式`} value={option} onChange={event => {
          const next = dynamicOptions[Number(event.target.value)];
          update(() => next ? toDraft(next.control) : null);
        }}>
          {dynamicOptions.map((choice, index) => <option key={choice.label} value={index}>{choice.label}</option>)}
          <option value={dynamicOptions.length}>空值</option>
        </select>
        {selected && <ValueEditor {...props} key={option} name="" control={selected.control} update={change =>
          update(current => dynamicOption(current) === option ? change(current) : current)} />}
      </div>;
    }
  }
}

export function validateOpenVikingOperationInput(method: OpenVikingManagementMethod, input: Record<string, unknown>): string | undefined {
  const checked = openVikingManagement[method].input.safeParse(input);
  if (!checked.success) {
    const issue = checked.error.issues[0];
    const label = [...issue.path].reverse().find(part => typeof part === 'string' && Object.hasOwn(fieldLabels, part));
    const field = typeof label === 'string' ? businessLabel(label, method) : '操作参数';
    if (issue.code === 'too_small' && issue.type === 'array') return `「${field}」至少需要 ${issue.minimum} 项。`;
    if (issue.code === 'too_big' && issue.type === 'array') return `「${field}」最多可填写 ${issue.maximum} 项。`;
    if (issue.code === 'too_small' && issue.type === 'number') return `「${field}」不能小于 ${issue.minimum}。`;
    if (issue.code === 'too_big' && issue.type === 'number') return `「${field}」不能大于 ${issue.maximum}。`;
    if (label === 'sessionId' && typeof input.sessionId === 'string' && input.sessionId && !input.sessionId.startsWith('flowmate-management-'))
      return '请输入以 flowmate-management- 开头的管理会话。';
    return `请核对「${field}」的填写内容。`;
  }
  const fields: Record<string, unknown> = checked.data;
  if (fields.imageFromFile && fields.image_url !== undefined) return '请在图片地址和本地图片中选择一种来源。';
  if (method === 'GetSession' && fields.auto_create && !String(fields.sessionId).startsWith('flowmate-management-'))
    return '自动创建只适用于以 flowmate-management- 开头的管理会话。';
  if (method === 'AddResource') {
    if (fields.to && fields.parent) return '请在目标路径和父目录中填写一项。';
    const extra = fields.extra as { add_type?: string; source_name?: string } | undefined;
    if (!fields.sourceUrl && (fields.privateOptionsFromFile || extra?.source_name !== undefined)) return '使用私有选项文件或指定来源名称时，请填写来源网址。';
    if (fields.add_type && extra?.add_type !== undefined) return '请只填写一处资源类型。';
    if (String(fields.add_type ?? extra?.add_type ?? '').trim() && (!fields.sourceUrl || !fields.to)) return '指定资源类型时，请填写来源网址和目标路径。';
  }
  if (method === 'BatchWrite') {
    const operations = fields.operations as Array<{ uri: string; content?: string; content_base64?: string }>;
    const index = operations.findIndex(item => !item.uri.startsWith(`${fields.uri}/`) || (item.content === undefined) === (item.content_base64 === undefined));
    if (index >= 0) return `写入条目的第 ${index + 1} 项必须位于目标资源下，并使用一种内容来源。`;
  }
  if (method === 'AddMessage' && fields.content === undefined && fields.parts === undefined) return '请填写正文或添加消息段落。';
  if (method === 'BatchAddMessages' && (fields.messages as Array<{ content?: string; parts?: unknown[] }>)
    .some(message => message.content === undefined && message.parts === undefined)) return '请为每条消息填写正文或添加消息段落。';
  if (method === 'CommitSession' && fields.eventTags !== undefined && (fields.extra as { extraction_metadata?: unknown } | undefined)?.extraction_metadata !== undefined)
    return '请在事件标签和补充选项中的提取选项之间选择一种填写方式。';
  if (method === 'UpdateSkill' && fields.data !== undefined && (fields.extra as { from_source?: boolean } | undefined)?.from_source === true)
    return '请在技能内容和按原来源更新之间选择一种方式。';
  if ((method === 'UpdateWatch' || method === 'DeleteWatch' || method === 'TriggerWatch') && !fields.taskId && !fields.to_uri)
    return '请填写任务或目标路径。';
  if (method === 'UpdateWatch' && ['watch_interval', 'is_active', 'reason', 'instruction'].every(name => fields[name] === undefined))
    return '请填写至少一项监控设置。';
}

function fileStep(method: OpenVikingManagementMethod, draft: DraftFields) {
  if ((method === 'AddResource' && !draft.sourceUrl) || (method === 'AddSkill' && draft.data === undefined))
    return '继续后选择本地文件。';
  if (method === 'UpdateSkill' && draft.data === undefined && !readFromSource(draft.extra)) return '继续后选择本地文件。';
  if (method === 'ImportOVPack' || method === 'RestoreOVPack') return '继续后选择资源包文件。';
  if (draft.imageFromFile === true) return '继续后选择本地图片。';
  if (draft.privateOptionsFromFile === true) return '继续后选择私有选项文件。';
  if (method === 'DownloadBytes' || method === 'ExportOVPack' || method === 'BackupOVPack') return '继续后选择保存位置。';
}

function readFromSource(draft: Draft) {
  return typeof draft === 'object' && draft?.kind === 'object' && draft.fields.from_source === true;
}

type OperationFormProps = {
  method: OpenVikingManagementMethod;
  disabled?: boolean;
  initialInput?: Record<string, unknown>;
  submitLabel?: string;
  onSubmit(input: Record<string, unknown>): void;
};

function OperationForm({ method, disabled, initialInput, submitLabel, onSubmit }: OperationFormProps) {
  const fields = useMemo(() => fieldsFor(openVikingManagement[method].input.shape, method), [method]);
  const [draft, setDraft] = useState(() => toDraftFields(fields, initialInput));
  const [error, setError] = useState<string>();
  const fileHint = fileStep(method, draft);
  const write = isOpenVikingManagementWrite(method, { auto_create: draft.auto_create });
  const defaultLabel = write ? '确认更改' : '查询';
  const actionLabel = method === 'GetSession' && write ? '确认按需创建会话' : submitLabel ?? defaultLabel;
  const advanced = fields.filter(field => fields.length > 6 && field.optional && !primaryFields.has(field.name));
  const primary = fields.filter(field => !advanced.includes(field));
  function renderField(field: Field) {
    return <FieldEditor key={field.name} field={field} draft={draft[field.name]} topLevel update={change => {
      setDraft(current => ({ ...current, [field.name]: change(current[field.name]) }));
      setError(undefined);
    }} />;
  }
  return <form className="ov-operation-form" noValidate onSubmit={event => {
    event.preventDefault();
    if (disabled) return;
    let input: Record<string, unknown>;
    try { input = readDraftFields(draft); }
    catch (cause) { setError(cause instanceof Error ? cause.message : '请核对填写内容。'); return; }
    const errorMessage = validateOpenVikingOperationInput(method, input);
    setError(errorMessage);
    if (!errorMessage) onSubmit(input);
  }}>
    <fieldset className="ov-form-fields" disabled={disabled}>
      {primary.map(renderField)}
      {advanced.length > 0 && <details className="ov-form-advanced" open={advanced.some(field => initialInput?.[field.name] !== undefined) || undefined}>
        <summary>更多选项</summary>{advanced.map(renderField)}
      </details>}
      {fileHint && <p className="ov-form-file-step">{fileHint}</p>}
      {error && <p role="alert" className="ov-form-error">{error}</p>}
      <button type="submit" className="ov-form-submit">{actionLabel}</button>
    </fieldset>
  </form>;
}

export function OpenVikingOperationForm(props: OperationFormProps) {
  return <OperationForm key={props.method} {...props} />;
}
