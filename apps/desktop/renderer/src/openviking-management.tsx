import { useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  isOpenVikingManagementWrite, openVikingManagement, type OpenVikingManagementMethod,
  type OpenVikingManagementReceipt, type OpenVikingManagementView,
} from '../../../../packages/contracts/src/openviking-management.ts';
import { OpenVikingOperationForm } from './openviking-operation-form.tsx';
import { MemoryWorkspace, type MemoryContext } from './memory.tsx';
import {
  openVikingOutputMethods, openVikingRecord, openVikingPageInput, openVikingWorkbenchSections,
  type OpenVikingRowTarget, type OpenVikingSectionId,
} from './openviking-workbench-operations.ts';
import { OpenVikingResult, openVikingResultCount, openVikingResultLocation } from './openviking-workbench-results.tsx';
import './openviking-workbench.css';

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

const sectionDefaultInputs: Partial<Record<OpenVikingManagementMethod, Record<string, unknown>>> = {
  List: { uri: 'viking://resources' },
  ListPage: { uri: 'viking://resources', limit: 25 },
  Tree: { uri: 'viking://resources' },
  TreePage: { uri: 'viking://resources', limit: 25 },
  AdminListAccountsWithOptions: { limit: 25 },
  AdminListUsersWithOptions: { limit: 25 },
  ListExperienceTrajectories: { limit: 25 },
  Read: { offset: 0, limit: -1 },
};
function defaultSectionOperation(section: { id: OpenVikingSectionId; methods: readonly OpenVikingManagementMethod[] } | undefined) {
  if (section?.id === 'directory' && section.methods.includes('ListPage')) return 'ListPage';
  return section?.methods[0];
}
const objectActions: Partial<Record<OpenVikingSectionId, ReadonlySet<OpenVikingManagementMethod>>> = {
  resource: new Set(['Read', 'Stat', 'Attrs', 'Abstract', 'Overview', 'DownloadBytes', 'Write', 'SetTags', 'Reindex', 'Compile', 'Move', 'Remove']),
  sessions: new Set(['GetSession', 'SessionExists', 'GetSessionContext', 'GetSessionArchive', 'UpdateSessionConfig', 'AddMessage', 'BatchAddMessages', 'CommitSession', 'DeleteSession']),
  tasks: new Set(['GetTask', 'CancelTask']),
  skills: new Set(['GetSkill', 'UpdateSkill', 'DeleteSkill']),
  watches: new Set(['GetWatch', 'UpdateWatch', 'TriggerWatch', 'DeleteWatch']),
  accounts: new Set(['AdminGetAccountSettings', 'AdminSetAccountAgentEvolution', 'AdminDeleteAccount', 'AdminListUsers', 'AdminListUsersWithOptions', 'AdminRegisterUser', 'AdminRegisterUserWithOptions']),
  users: new Set(['AdminSetRole', 'AdminRegenerateKey', 'AdminRegenerateKeyWithOptions', 'AdminRemoveUser']),
  groups: new Set(['AdminListGroupMembers', 'AdminAddGroupMember', 'AdminRemoveGroupMember', 'AdminDeleteGroup']),
};
const accountMethods = new Set<OpenVikingManagementMethod>(['AdminListUsers', 'AdminListUsersWithOptions',
  'AdminRegisterUser', 'AdminRegisterUserWithOptions', 'AdminRemoveUser', 'AdminSetRole', 'AdminRegenerateKey',
  'AdminRegenerateKeyWithOptions', 'AdminGetAccountSettings', 'AdminSetAccountAgentEvolution']);
const listMethods = new Set<OpenVikingManagementMethod>([
  'List', 'ListPage', 'Tree', 'TreePage', 'Find', 'Search', 'SearchContext', 'Grep', 'Glob',
  'ListSessions', 'ListTasks', 'ListExperienceTrajectories', 'ListSkills', 'FindSkills', 'ListWatches',
  'AdminListAccounts', 'AdminListAccountsWithOptions', 'AdminListUsers', 'AdminListUsersWithOptions', 'AdminListGroups',
]);

const errorNames: Readonly<Record<string, string>> = {
  operation_cancelled: '已取消操作。',
  input_invalid: '输入或所选文件不符合要求。请核对后继续。',
  memory_scope_denied: '当前身份无权执行此操作，或服务无法核验该身份。',
  memory_unavailable: '管理连接不可用。请重新选择原管理身份。',
  openviking_request_failed: '服务拒绝了此操作。请检查对象、权限或服务状态。',
  operation_result_unknown: '结果待确认。请检查原操作。',
  openviking_unavailable: '暂时无法查询结果。请检查管理连接。',
  cloud_openviking_transport_lost: '云端管理连接已中断。请检查连接和原操作。',
  cloud_openviking_transfer_unavailable: '暂时无法确认所选文件或回执。请检查原操作。',
};
function readableError(code: string) {
  return errorNames[code] ?? '暂无法确认操作结果，请检查连接和原操作。';
}
function isUnresolved(receipt: OpenVikingManagementReceipt | null) {
  return receipt && (receipt.state === 'unknown' || receipt.state === 'accepted' || receipt.state === 'running');
}

type SelectedOperation = {
  method: OpenVikingManagementMethod;
  initialInput?: Record<string, unknown>;
  formRevision?: number;
};
type OperationResult = {
  method: OpenVikingManagementMethod;
  input: Record<string, unknown>;
  result: unknown;
  writes: boolean;
  receiptId?: string;
};
type OpenVikingManagementPanelProps = {
  memoryContext: MemoryContext;
  sidebar?: HTMLElement | null;
  onOpenFollowup?: () => void;
  onBack?: () => void;
  active?: boolean;
};
type ScrollSnapshot = { element: HTMLElement; top: number };
type ObjectSelection = {
  button: HTMLButtonElement;
  scroll?: ScrollSnapshot;
  target: OpenVikingRowTarget | null;
  operation: SelectedOperation | null;
  result?: OperationResult;
};
function workspaceScrollFor(button: HTMLButtonElement): ScrollSnapshot | undefined {
  for (let node = button.parentElement; node; node = node.parentElement) {
    if (/auto|scroll/.test(getComputedStyle(node).overflowY)) return { element: node, top: node.scrollTop };
  }
}

export function OpenVikingManagementPanel({ sidebar, onOpenFollowup, onBack, active = true, memoryContext }: OpenVikingManagementPanelProps) {
  const [connection, setConnection] = useState<OpenVikingManagementView | null>(null);
  const [managing, setManaging] = useState(false);
  const memoryHome = !onBack && !managing;
  const [sectionId, setSectionId] = useState<OpenVikingSectionId>('directory');
  const [operation, setOperation] = useState<SelectedOperation | null>(null);
  const [detailOperation, setDetailOperation] = useState<SelectedOperation | null>(null);
  const [target, setTarget] = useState<OpenVikingRowTarget | null>(null);
  const [listResults, setListResults] = useState<Partial<Record<OpenVikingSectionId, OperationResult>>>({});
  const [sectionResult, setSectionResult] = useState<{ sectionId: OpenVikingSectionId; entry: OperationResult }>();
  const [detailResult, setDetailResult] = useState<OperationResult>();
  const [error, setError] = useState<string>();
  const [notice, setNotice] = useState<string>();
  const [busy, setBusy] = useState<string>();
  const [receipt, setReceipt] = useState<OpenVikingManagementReceipt | null>(null);
  const [receiptAvailable, setReceiptAvailable] = useState(false);
  const foregroundAction = useRef(false);
  const originalConnectionId = useRef<string | undefined>(undefined);
  const detailHeading = useRef<HTMLHeadingElement>(null);
  const detailTrail = useRef<ObjectSelection[]>([]);
  const returnFocus = useRef<ObjectSelection | undefined>(undefined);
  const workbench = useRef<HTMLElement>(null);
  const api = window.flowmate.openVikingManagement;
  const groups = connection ? openVikingWorkbenchSections(connection.role) : [];
  const group = groups.find(item => item.sections.some(section => section.id === sectionId));
  const section = group?.sections.find(item => item.id === sectionId);
  const visibleOperation = target ? detailOperation : operation;
  const sectionActionResult = sectionResult?.sectionId === sectionId && sectionResult.entry.method === operation?.method
    ? sectionResult.entry : undefined;
  const listResult = listResults[sectionId];
  // Keep the directory result mounted while its detail view owns focus.
  const listBeforeForm = listResult !== undefined && !sectionActionResult && listResult.method === operation?.method;
  const visibleResult = target ? detailResult : sectionActionResult ?? listResult;
  const pending = isUnresolved(receipt);
  const groupMethods = groups.flatMap(item => item.sections.flatMap(section => section.methods));
  const targetMethods = target
    ? groupMethods.filter(method => objectActions[target.sectionId]?.has(method)).filter(method => {
      if (target.fields.sessionId && !target.fields.sessionId.startsWith('flowmate-management-'))
        return !openVikingManagement[method].mutates;
      if (target.fields.userId && target.sectionId === 'groups')
        return method === 'AdminRemoveGroupMember';
      return true;
    })
    : [];
  if (target?.sectionId === 'resource') {
    if (target.directory) targetMethods.unshift('ListPage', 'TreePage');
    if (groupMethods.includes('ACL')) targetMethods.push('ACL');
    if (groupMethods.includes('ExportOVPack')) targetMethods.push('ExportOVPack');
  }
  const accountId = connection?.accountId;

  useLayoutEffect(() => {
    if (!active) return;
    if (returnFocus.current) {
      const { button, scroll } = returnFocus.current;
      returnFocus.current = undefined;
      if (scroll) scroll.element.scrollTop = scroll.top;
      const restored = button.isConnected ? button : Array.from(workbench.current?.querySelectorAll<HTMLButtonElement>('.ov-detail .ov-object-link') ?? [])
        .find(candidate => candidate.textContent === button.textContent);
      (restored ?? detailHeading.current)?.focus({ preventScroll: true });
    } else if (target) {
      detailHeading.current?.focus({ preventScroll: true });
      detailHeading.current?.scrollIntoView({ block: 'nearest' });
    }
  }, [active, target]);

  async function lookupReceipt(connectionId: string) {
    try {
      const found = await api.receipt(connectionId);
      if (originalConnectionId.current !== connectionId) return;
      setReceiptAvailable(found.ok);
      if (found.ok) {
        setReceipt(found.data);
        return found.data;
      }
      else setError(readableError(found.error.code));
    } catch {
      if (originalConnectionId.current !== connectionId) return;
      setReceiptAvailable(false);
      setError('暂时无法读取最新回执。请核对回执后继续更改。');
    }
  }

  async function run(status: string, action: () => Promise<void>) {
    if (foregroundAction.current) return;
    foregroundAction.current = true;
    setBusy(status);
    setError(undefined);
    setNotice(undefined);
    try {
      await action();
    } catch {
      setError('暂无法确认操作结果，请检查连接和原操作。');
    } finally {
      foregroundAction.current = false;
      setBusy(undefined);
    }
  }

  function connect() {
    void run('正在核验管理身份…', async () => {
      const connected = await api.connect();
      if (!connected.ok) return setError(readableError(connected.error.code));
      if (!connected.data) return;
      const initial = openVikingWorkbenchSections(connected.data.role)[0]?.sections[0];
      originalConnectionId.current = connected.data.connectionId;
      detailTrail.current = [];
      returnFocus.current = undefined;
      setConnection(connected.data);
      setManaging(true);
      setTarget(null);
      setDetailOperation(null);
      setDetailResult(undefined);
      setListResults({});
      setSectionResult(undefined);
      setSectionId(initial?.id ?? 'directory');
      const method = defaultSectionOperation(initial);
      setOperation(method ? { method, initialInput: sectionDefaultInputs[method] } : null);
      setReceipt(null);
      setReceiptAvailable(false);
      await lookupReceipt(connected.data.connectionId);
    });
  }

  function disconnect() {
    if (!connection) return;
    void run('正在断开管理连接…', async () => {
      const disconnected = await api.disconnect(connection.connectionId);
      if (!disconnected.ok) return setError(readableError(disconnected.error.code));
      originalConnectionId.current = undefined;
      detailTrail.current = [];
      returnFocus.current = undefined;
      setConnection(null);
      setTarget(null);
      setDetailOperation(null);
      setDetailResult(undefined);
      setListResults({});
      setSectionResult(undefined);
      setOperation(null);
      setReceipt(null);
      setReceiptAvailable(false);
    });
  }

  function chooseSection(item: NonNullable<typeof section>) {
    setSectionId(item.id);
    setError(undefined);
    setNotice(undefined);
    const previous = listResults[item.id];
    const method = previous?.method ?? defaultSectionOperation(item);
    setOperation(method ? { method, initialInput: previous?.input ?? initialInputFor(method) } : null);
  }

  function initialInputFor(method: OpenVikingManagementMethod, fields: Record<string, string> = {}) {
    const shape = openVikingManagement[method].input.shape;
    const applicable = Object.fromEntries(Object.entries(fields).filter(([name]) => Object.hasOwn(shape, name)));
    return {
      ...sectionDefaultInputs[method],
      ...(accountId && accountMethods.has(method) ? { accountId } : {}),
      ...applicable,
      ...(method === 'Compile' && fields.uri ? { from: [fields.uri] } : {}),
    };
  }

  function chooseOperation(method: OpenVikingManagementMethod) {
    setError(undefined);
    setNotice(undefined);
    const savedInput = visibleResult?.method === method ? visibleResult.input : undefined;
    const next = { method, initialInput: savedInput ?? initialInputFor(method, target?.fields) };
    if (target) {
      setDetailResult(undefined);
      setDetailOperation(next);
    } else setOperation(next);
  }

  function resetFilters(selected: SelectedOperation) {
    const { method } = selected;
    const applied = visibleResult?.method === method ? visibleResult.input : {};
    const scope = Object.fromEntries(['uri', 'accountId'].flatMap(key => typeof applied[key] === 'string'
      ? [[key, applied[key]]] : [])) as Record<string, string>;
    const next = { method, initialInput: initialInputFor(method, { ...scope, ...target?.fields }),
      formRevision: (selected.formRevision ?? 0) + 1 };
    setError(undefined);
    setNotice(undefined);
    if (target) {
      setDetailResult(undefined);
      setDetailOperation(next);
    } else {
      setListResults(current => ({ ...current, [sectionId]: undefined }));
      setOperation(next);
    }
  }

  function selectObject(object: OpenVikingRowTarget, button: HTMLButtonElement) {
    if (busy) return;
    setError(undefined);
    setNotice(undefined);
    detailTrail.current.push({ button, scroll: workspaceScrollFor(button), target, operation: detailOperation, result: detailResult });
    setTarget(object);
    setDetailResult(undefined);
    setDetailOperation(null);
  }

  function leaveObject() {
    if (busy) return;
    setError(undefined);
    setNotice(undefined);
    const previous = detailTrail.current.pop();
    returnFocus.current = previous;
    setDetailOperation(previous?.operation ?? null);
    setDetailResult(previous?.result);
    setTarget(previous?.target ?? null);
  }

  function execute(method: OpenVikingManagementMethod, input: Record<string, unknown>, turnPage = false) {
    if (!connection || !groupMethods.includes(method) || !active || foregroundAction.current) return;
    const parsed = openVikingManagement[method].input.safeParse(input);
    if (!parsed.success) return setError('参数不符合所选操作的要求。请核对表单。');
    const writes = isOpenVikingManagementWrite(method, parsed.data);
    const usesReceipt = writes || connection.location === 'cloud' && openVikingOutputMethods.has(method);
    if (usesReceipt && (pending || !receiptAvailable)) return setError('请先检查原操作，再执行本次操作。');
    if (!listMethods.has(method)) {
      if (target) setDetailResult(undefined);
      else setSectionResult(undefined);
    }
    const currentId = connection.connectionId;
    void run(writes ? '正在等待确认或应用更改…' : '正在读取服务结果…', async () => {
      let response;
      let currentReceipt: OpenVikingManagementReceipt | null | undefined;
      try {
        response = await api.execute({ connectionId: currentId, method, input });
      } finally {
        if (usesReceipt) currentReceipt = await lookupReceipt(currentId);
      }
      if (originalConnectionId.current !== currentId) return;
      if (!response.ok) {
        if (response.error.code === 'operation_cancelled') setNotice(readableError(response.error.code));
        else {
          setListResults({}); setSectionResult(undefined); setDetailResult(undefined);
          detailTrail.current = [];
          setError(readableError(response.error.code));
        }
        return;
      }
      const receiptId = currentReceipt?.method === method && currentReceipt.operationId !== receipt?.operationId
        ? currentReceipt.operationId : undefined;
      const entry = { method, input, result: response.data, writes, receiptId };
      const pageAction = { method, initialInput: input, formRevision: (visibleOperation?.formRevision ?? 0) + 1 };
      if (target) {
        setDetailResult(entry);
        if (turnPage) setDetailOperation(pageAction);
      } else {
        if (listMethods.has(method)) setListResults(current => ({ ...current, [sectionId]: entry }));
        else setSectionResult({ sectionId, entry });
        if (turnPage) setOperation(pageAction);
      }
      if (receiptId && currentReceipt?.state === 'confirmed' && (method === 'Mkdir' || method === 'Move')) {
        const listing = listResults.directory;
        if (listing) {
          try {
            const refreshed = await api.execute({ connectionId: currentId, method: listing.method, input: listing.input });
            if (originalConnectionId.current !== currentId) return;
            if (refreshed.ok) setListResults(current => ({ ...current, directory: { ...listing, result: refreshed.data } }));
            else setNotice('更改已确认。请重新查询原目录。');
          } catch {
            setNotice('更改已确认。请重新查询原目录。');
          }
        }
      }
    });
  }

  function resolveReceipt(action: 'check' | 'abandon') {
    if (!connection || !receipt) return;
    const { connectionId } = connection;
    void run(action === 'check' ? '正在检查原操作…' : '正在关闭原回执…', async () => {
      const checked = await api.resolveReceipt({ connectionId, operationId: receipt.operationId, action });
      if (originalConnectionId.current !== connectionId) return;
      if (!checked.ok) return setError(readableError(checked.error.code));
      setReceipt(checked.data);
      setReceiptAvailable(true);
    });
  }

  function renderOperations(methods: readonly OpenVikingManagementMethod[]) {
    const actionGroups = [
      { title: '查阅与查询', methods: methods.filter(method => !openVikingManagement[method].mutates) },
      { title: '管理操作', methods: methods.filter(method => openVikingManagement[method].mutates) },
    ];
    return <div className="ov-action-panel">
      {actionGroups.filter(item => item.methods.length > 0).map(item => <div className="ov-action-group"
        key={item.title} role="group" aria-label={item.title}>
        <p aria-hidden="true">{item.title}</p>
        <div className="ov-actions">
          {item.methods.map(method => <button key={method} type="button" data-testid={'openviking-operation-' + method}
            className="ov-action" aria-pressed={visibleOperation?.method === method} disabled={!!busy}
            onClick={() => chooseOperation(method)}>{operationNames[method]}</button>)}
        </div>
      </div>)}
    </div>;
  }

  function renderOperationForm(selected: SelectedOperation | null) {
    if (!selected) return null;
    const { method, initialInput } = selected;
    const writes = openVikingManagement[method].mutates;
    const gated = writes || connection?.location === 'cloud' && openVikingOutputMethods.has(method);
    const saving = openVikingOutputMethods.has(method);
    let submitLabel = saving ? '选择保存位置' : '查询';
    if (writes) submitLabel = '确认更改';
    return <section className="ov-operation" aria-label={operationNames[method]}>
      <div className="ov-operation-heading">
        <h3>{listMethods.has(method) ? '查询条件' : operationNames[method]}</h3>
        {listMethods.has(method) && Object.keys(openVikingManagement[method].input.shape).length > 0 &&
          <button className="ov-link" type="button" disabled={!!busy} onClick={() => resetFilters(selected)}>重置筛选</button>}
      </div>
      {writes && <p className="ov-muted">请核对对象和作用范围。桌面确认后执行更改。</p>}
      {method === 'GetSession' && <p className="ov-muted">启用自动创建后，桌面会请求确认。</p>}
      {saving && <p className="ov-muted">使用系统对话框选择保存位置。</p>}
      {gated && (pending || !receiptAvailable) && <p className="ov-muted">请先检查原操作。</p>}
      <OpenVikingOperationForm key={[connection?.connectionId, method, selected.formRevision].join(':')} method={method} initialInput={initialInput}
        disabled={!!busy || !!gated && (!!pending || !receiptAvailable)}
        submitLabel={submitLabel}
        onSubmit={input => execute(method, input)} />
    </section>;
  }

  function renderResult(entry: OperationResult | undefined) {
    if (!entry) return null;
    const { method, input, result, writes } = entry;
    const record = openVikingRecord(result);
    const count = openVikingResultCount(result);
    const previous = openVikingPageInput(method, input, -1);
    const hasMore = record.hasMore ?? record.has_more;
    const fullPage = typeof input.limit === 'number' && count >= input.limit;
    const next = hasMore === true || hasMore !== false && fullPage ? openVikingPageInput(method, input, 1) : undefined;
    const resolvedSameOperation = receipt && receipt.operationId === entry.receiptId && receipt.state !== 'abandoned';
    return <section className="ov-result" aria-label={operationNames[method] + '结果'}>
      <header className="ov-result-heading">
        <h3>{operationNames[method]}结果</h3>
        {count > 0 && <span className="ov-muted">本页数量 {count}{hasMore === true ? '，还有后续结果。' : ''}</span>}
      </header>
      {writes && resolvedSameOperation && <p className="ov-muted">{receiptNames[receipt.state]}</p>}
      <OpenVikingResult method={method} input={input} result={result} onSelect={selectObject} busy={!!busy} />
      {(previous || next) && <div className="ov-pagination">
        <button type="button" className="secondary-button" disabled={!!busy || !previous}
          onClick={() => previous && execute(method, previous, true)}>上一页</button>
        <button type="button" className="secondary-button" disabled={!!busy || !next}
          onClick={() => next && execute(method, next, true)}>下一页</button>
      </div>}
    </section>;
  }

  const receiptView = <section className="ov-receipt" aria-label="最新操作回执">
    {receipt ? <>
      <h3>最新操作回执</h3>
      <p className="ov-receipt-summary"><span>{operationNames[receipt.method]}</span><span className="ov-status"
        data-pending={pending || undefined}>{receiptNames[receipt.state]}</span></p>
      {pending && <div className="ov-receipt-actions">
        <button type="button" className="secondary-button" disabled={!!busy}
          onClick={() => resolveReceipt('check')}>{receipt.canResumeOutput ? '继续保存原结果' : '检查原操作'}</button>
        <button type="button" className="secondary-button" disabled={!!busy}
          onClick={() => resolveReceipt('abandon')}>停止检查</button>
      </div>}
      {receipt.state === 'abandoned' && <p className="ov-muted">远端结果可能仍待确认。</p>}
    </> : null}
    {connection && !receiptAvailable && <button type="button" className="secondary-button" disabled={!!busy}
      onClick={() => void run('正在读取回执…', async () => { await lookupReceipt(connection.connectionId); })}>重新读取回执</button>}
  </section>;

  const followup = <section className="ov-followup" aria-label="OpenViking 管理跟进">
    {memoryHome ? <div className="ov-followup-empty">
      <h3>记忆范围</h3>
      <p className="ov-muted">查看记忆时可核对原消息或发票处理阶段。保存前请确认授权范围。</p>
      {pending && <p role="status">有待确认的管理操作，请返回资源工作台核对回执。</p>}
    </div> : !connection ? <div className="ov-followup-empty">
      <h3>尚未连接</h3><p className="ov-muted">连接管理身份后，这里会显示操作进度和回执。</p>
    </div> : <>
      <div className="ov-followup-context">
        <h3>当前操作</h3>
        {visibleOperation && <p className="ov-followup-operation">{operationNames[visibleOperation.method]}</p>}
        {!visibleOperation && <p className="ov-muted">从中栏选择操作。</p>}
        {target && <dl><dt>对象</dt><dd>{openVikingResultLocation(target.name)}</dd></dl>}
        {busy && <p className="ov-muted">{busy}</p>}
        {error && <p className="ov-error">{error}</p>}
        {notice && <p className="ov-muted">{notice}</p>}
        {visibleResult?.method === visibleOperation?.method && visibleResult && !busy && !error && !notice
          && <span className="ov-status">{visibleResult.writes ? '已收到服务响应' : '已返回查询结果'}</span>}
      </div>
      {receiptView}
    </>}
  </section>;

  return <>
    {active && memoryHome && <MemoryWorkspace context={memoryContext} />}
    <section className="ov-workbench" data-memory-home={memoryHome} aria-label="OpenViking 管理" ref={workbench}>
    <header className="ov-header">
      <div className="ov-heading">
        {onBack && <button type="button" className="ov-back" onClick={onBack}>返回长期记忆</button>}
        {memoryHome ? <h2>OpenViking 资源工作台</h2> : <h1>OpenViking</h1>}
        {connection && !memoryHome && <div className="ov-identity">
          <span className="ov-connected"><span aria-hidden="true" />已连接</span>
          <span>{connection.location === 'cloud' ? '云端工作区' : '本机'}</span>
          <span>{roleNames[connection.role]}</span>
          {connection.accountId && <span>账户 {connection.accountId}</span>}
        </div>}
      </div>
      <div className="ov-header-actions">
        {!onBack && <button type="button" className="secondary-button" disabled={!!busy}
          onClick={() => setManaging(memoryHome)}>{memoryHome ? '打开资源工作台' : '返回长期记忆'}</button>}
        {!memoryHome && <button type="button" className={connection ? 'secondary-button' : 'primary-button'}
          disabled={!!busy} onClick={connect}>{connection ? '切换管理身份' : '选择管理身份'}</button>}
        {connection && !memoryHome && <button type="button" className="secondary-button" disabled={!!busy} onClick={disconnect}>断开连接</button>}
        {onOpenFollowup && !sidebar && connection && !memoryHome && <button type="button" className="secondary-button" onClick={onOpenFollowup}>打开管理跟进</button>}
      </div>
    </header>
    {busy && <p className="ov-feedback ov-muted" role="status">{busy}</p>}
    {error && <p className="ov-feedback ov-error" role="alert">{error}</p>}
    {notice && <p className="ov-feedback ov-muted" role="status">{notice}</p>}
    {memoryHome && <p className="ov-muted">管理身份仅用于资源运维，不会更改会话的记忆服务。</p>}
    {!memoryHome && !connection && !busy && <div className="ov-empty">
      <h2>连接 OpenViking 管理服务</h2>
      <p>选择本机或自托管工作区的管理身份文件。切换管理身份不会迁移历史或改变原会话的记忆服务。</p>
    </div>}
    {connection && !memoryHome && <>
      {!sidebar && receiptView}
      <div className="ov-body" hidden={!!target}>
        <nav className="ov-navigation" aria-label="管理分类">
          <p aria-hidden="true">管理分类</p>
          {groups.map(item => <button type="button" key={item.id} className="ov-group"
            aria-current={item.id === group?.id ? 'true' : undefined} disabled={!!busy}
            onClick={() => item.sections[0] && chooseSection(item.sections[0])}>{item.label}</button>)}
        </nav>
        <label className="ov-compact-navigation">管理分类
          <select value={group?.id ?? ''} disabled={!!busy} onChange={event => {
            const first = groups.find(item => item.id === event.target.value)?.sections[0];
            if (first) chooseSection(first);
          }}>
            {groups.map(item => <option value={item.id} key={item.id}>{item.label}</option>)}
          </select>
        </label>
        <div className="ov-surface">
          {group && group.sections.length > 1 && <nav className="ov-subsection" aria-label="对象类型">
            {group.sections.map(item => <button type="button" key={item.id}
              className="ov-link" aria-current={item.id === sectionId ? 'true' : undefined} disabled={!!busy}
              onClick={() => chooseSection(item)}>{item.label}</button>)}
          </nav>}
          {section && <>
            <div className="ov-section-heading"><h2>{section.label}</h2></div>
            {renderOperations(section.methods)}
            {listBeforeForm && renderResult(listResult)}
            {renderOperationForm(operation)}
            {renderResult(sectionActionResult)}
            {!listBeforeForm && renderResult(listResult)}
          </>}
        </div>
      </div>
      {target && <div className="ov-detail">
        <button type="button" className="ov-back" disabled={!!busy} onClick={leaveObject}>
          {detailTrail.current.at(-1)?.target ? '返回上一对象' : '返回列表'}
        </button>
        <header className="ov-detail-heading">
          <h2 tabIndex={-1} ref={detailHeading}>{openVikingResultLocation(target.name)}</h2>
          {target.fields.uri && target.fields.uri !== target.name && <p className="ov-muted">{openVikingResultLocation(target.fields.uri)}</p>}
        </header>
        {renderOperations(targetMethods)}
        {detailResult && !detailResult.writes && renderResult(detailResult)}
        {renderOperationForm(detailOperation)}
        {detailResult?.writes && renderResult(detailResult)}
      </div>}
    </>}
    {active && sidebar && createPortal(followup, sidebar)}
  </section></>;
}
