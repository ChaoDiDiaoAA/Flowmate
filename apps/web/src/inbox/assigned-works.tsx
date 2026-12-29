import { PendingFileSelection } from '../routes/mobile/intake/file-selection';
import { useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { z } from 'zod';
import './assigned-works.css';

const id = z.number().int().positive().safe();
const revision = z.number().int().nonnegative().safe();
const preview = z.object({invoiceNumber:z.string().min(1),sellerName:z.string().min(1),
  currency:z.string().regex(/^[A-Z]{3}$/),total:z.string().regex(/^-?\d+(?:\.\d{1,6})?$/)});
export function assignedAmount(invoice:z.infer<typeof preview>) {
  return (invoice.currency==='CNY'?'¥':invoice.currency+' ')+invoice.total;
}
const todo = z.object({ invoice:preview.optional(),todoId: id, workId: id, itemId: id, revision, state: z.enum(['open', 'submitted', 'closed']) });
const work = z.object({ workId: id, revision, attemptId: id.nullable(), closed: z.boolean() });
const detail = z.object({ todo, candidate:z.object({jobId:id,candidateId:id,sequence:id}).optional(), document: z.object({ id, version: z.string().min(1) }) });
const item = z.object({ itemId: id, document: detail.shape.document, state: z.enum(['pending','waiting','running','review','disposed']) });
const labels = { pending: '待办理', waiting: '待补充', running: '办理中', review: '待复核', disposed: '已处置' };

export function readAssignedItems(workId:string,signal:AbortSignal) {
  if(!/^[1-9]\d{0,15}$/.test(workId))return Promise.reject(Error('invalid_work'));
  return pageRows('works/'+workId,item,signal);
}

async function pageRows<T>(path: string, schema: z.ZodType<T>, signal: AbortSignal) {
  const rows: T[] = [];
  let cursor: string | null = null;
  const seen = new Set<string>();
  do {
    const url = cursor ? path + '?cursor=' + encodeURIComponent(cursor) : path;
    const result = z.object({ items: z.array(schema), next: z.string().min(1).nullable() }).parse(await read(url,signal));
    rows.push(...result.items);
    cursor = result.next;
    if (cursor && seen.has(cursor)) throw Error('invalid_cursor');
    if (cursor) seen.add(cursor);
  } while (cursor);
  return rows;
}
async function read(path: string, signal: AbortSignal) {
  const response = await fetch('/api/v1/me/' + path, { cache: 'no-store', redirect: 'error',
    signal: AbortSignal.any([signal, AbortSignal.timeout(10000)]) });
  if (!response.ok) throw Error([401,403,404].includes(response.status) ? 'denied' : 'unavailable');
  return response.json();
}

export async function readAssignedTodo(selected: number, signal: AbortSignal) {
  const next = detail.parse(await read('todos/' + selected, signal));
  if (next.todo.todoId !== selected) throw Error('denied');
  return next;
}
export type AssignedTodo = z.output<typeof todo>;
export type AssignedWork = z.output<typeof work>;
export type AssignedItem = z.output<typeof item>;
export type InboxOverview = (todos: AssignedTodo[] | null, message: string,
  open: (todoId: number,showOriginal?:boolean) => void, reload: () => void, works: AssignedWork[],
  inspect: (workId: number) => void, items: AssignedItem[]) => ReactNode;
type Props = { scope: string; openTodo(value: z.output<typeof detail>, saved:(revision:number)=>void): void; clearDetail(): void; embedded?: boolean;
  overview?: InboxOverview };
export function AssignedWorks(props: Props) {
  return <Inbox key={props.scope} {...props} />;
}
function Inbox({ openTodo, clearDetail, embedded, overview }: Props) {
  const [rows, setRows] = useState<{ todos: z.output<typeof todo>[]; works: z.output<typeof work>[] } | null>(null);
  const [items, setItems] = useState<z.output<typeof item>[]>([]);
  const [message, setMessage] = useState('');
  const [retry, setRetry] = useState(0);
  const current = useRef<AbortController | null>(null);
  const selection=useContext(PendingFileSelection);
  const clear = useRef(clearDetail);
  clear.current = clearDetail;
  useEffect(() => {
    const reset = () => { current.current?.abort(); setRows(null); setItems([]); clear.current(); };
    const reload = async () => {
      reset();
      if (document.hidden) return;
      const controller = new AbortController();
      current.current = controller; setMessage('正在核对办理权限…');
      try {
        const [todos,works] = await Promise.all([pageRows('todos',todo,controller.signal), pageRows('works',work,controller.signal)]);
        if (controller.signal.aborted) return;
        setRows({ todos, works }); setMessage('');
      } catch (error) {
        if (!controller.signal.aborted) setMessage(error instanceof Error && error.message === 'denied'
          ? '没有办理权限。' : '读取失败，请重新加载。');
      }
    };
    void reload();
    window.addEventListener('flowmate:session-change', reset);
    window.addEventListener('flowmate:assignments-changed', reload);
    // The shell rechecks the identity and this exact todo while the system picker is open.
    const resume=()=>{if(!selection?.current?.open())void reload()};
    document.addEventListener('visibilitychange', resume);
    return () => {
      current.current?.abort(); clear.current();
      window.removeEventListener('flowmate:session-change', reset);
      window.removeEventListener('flowmate:assignments-changed', reload);
      document.removeEventListener('visibilitychange', resume);
    };
  }, [retry,selection]);
  async function open(kind: 'works' | 'todos', selected: number) {
    current.current?.abort(); clear.current(); setItems([]); setMessage('正在核对原件权限…');
    const controller = new AbortController();
    current.current = controller;
    try {
      if (kind === 'todos') {
        const next = await readAssignedTodo(selected,controller.signal);
        if (controller.signal.aborted) return;
        const expected = rows?.todos.find(t=>t.todoId===selected);
        if (!expected || expected.workId!==next.todo.workId || expected.itemId!==next.todo.itemId ||
          next.todo.revision < expected.revision) throw Error('denied');
        openTodo(next,revision=>{
          if(controller.signal.aborted||revision<next.todo.revision)return;
          setRows(current=>current&&{...current,todos:current.todos.map(row=>
            row.todoId===selected&&row.workId===next.todo.workId&&row.itemId===next.todo.itemId&&row.revision<=revision ?
              {...row,state:'submitted' as const,revision}:row)});
        });
      } else {
        const next = await readAssignedItems(String(selected),controller.signal);
        if (controller.signal.aborted) return;
        setItems(next);
        if (!next.length) { setMessage('事项没有可见发票。'); return; }
      }
      setMessage('');
    } catch (error) {
      if (controller.signal.aborted) return;
      setRows(null); setItems([]); clear.current();
      setMessage(error instanceof Error && error.message === 'denied' ? '指派已变化，请重新加载。' : '无法连接，请重新加载。');
    }
  }
  if (overview) return overview(rows?.todos ?? null,message,id => void open('todos',id),() => setRetry(x => x+1),
    rows?.works ?? [],id => void open('works',id),items);
  return <section className="assigned-inbox" aria-label="本人办理范围">
    <header><h2>{embedded ? '待办清单' : '我的待办'}{rows && ' · ' + rows.todos.length}</h2>
      <button type="button" onClick={() => setRetry(x => x+1)}>重新加载</button></header>
    <p role="status">{message}</p>
    {rows && <>
      {!rows.todos.length && <p>暂无待办</p>}
      {rows.todos.map(t => <button type="button" key={t.todoId} onClick={() => void open('todos',t.todoId)}>
        待办 {t.todoId} · 事项 W{t.workId} · 第 {t.itemId} 项</button>)}
      <h2>{embedded ? '获准事项' : '我的事项'} · {rows.works.length}</h2>
      {rows.works.map(w => <button type="button" key={w.workId} onClick={() => void open('works',w.workId)}>
        事项 W{w.workId} · {w.closed ? '已结束' : '办理中'}</button>)}
      {items.map(i => <p key={i.itemId}>发票 {i.document.id} · {i.document.version} · {labels[i.state]}</p>)}
    </>}
  </section>;
}

type EditorProps = { scope: string; csrf: string; workId: number; revision: number;
  target?: { itemId: number; todoId: number }; members?: readonly { id: string; name: string }[];
  lookup(key: string, signal: AbortSignal): Promise<{ revision: number } | null>; refresh(message:string): void; onPending?(busy:boolean):void };
export function WorkAccessEditor(props: EditorProps) {
  return <Editor key={JSON.stringify([props.scope, props.workId, props.target?.itemId, props.target?.todoId])} {...props} />;
}
function Editor({ csrf, workId, revision, target, members, lookup, refresh, onPending }: EditorProps) {
  const [member,setMember] = useState('');
  const [personal,setPersonal] = useState(false), [mobile,setMobile] = useState(false);
  const [pending,setPending] = useState('');
  const [busy,setBusy] = useState(false), [message,setMessage] = useState('');
  const active = useRef<AbortController | null>(null);
  useEffect(() => () => active.current?.abort(), []);
  async function submit() {
    if (active.current || !pending && (!member.trim() || member!==member.trim() || members&&!members.some(m=>m.id===member))) return;
    const controller = new AbortController();
    active.current = controller;
    const key = pending || crypto.randomUUID();
    setBusy(true); onPending?.(true); setMessage('正在核对…');
    try {
      const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(10000)]);
      if (pending) {
        const prior = await lookup(pending, signal);
        if (!prior) throw Error('unconfirmed');
      } else {
        const path = target ? 'items/' + target.itemId + '/todos/' + target.todoId : 'access';
        const response = await fetch('/api/v1/works/' + workId + '/' + path, { method: target ? 'PATCH' : 'PUT',
          redirect: 'error', signal, headers: { 'Content-Type':'application/json', 'X-Flowmate-CSRF':csrf,
            'If-Match':'"' + revision + '"', 'Idempotency-Key':key },
          body: JSON.stringify(target ? { assigneeId: member } : { member, personal, mobile }) });
        if (controller.signal.aborted) return;
        if (response.status === 412) { setMessage('修订已变化，请核对后重新确认。'); onPending?.(false); refresh('修订已变化，请核对后重新确认。'); return; }
        if (response.status >= 500) throw Error('unconfirmed');
        if (!response.ok) { setMember(''); setMessage('无法变更，请核对办理资格。'); onPending?.(false); refresh('无法变更，请核对办理资格。'); return; }
        revisionResult.parse(await response.json());
      }
      if (controller.signal.aborted) return;
      setPending(''); setMessage('变更已保存。'); onPending?.(false); refresh('变更已保存。');
    } catch {
      if (!controller.signal.aborted) { setPending(key); setMessage('结果待查，请核对原请求。'); }
    } finally { if (!controller.signal.aborted) { active.current = null; setBusy(false); } }
  }
  return <section className="assigned-inbox" aria-label={target ? '转派待办' : '终端授权'}>
    {members?<label>办理人<select value={member} disabled={busy || !!pending} onChange={e => setMember(e.target.value)}>
      <option value="">选择成员</option>{members.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}</select></label>:
      <label>办理人成员编号<input required maxLength={128} value={member} disabled={busy||!!pending}
        placeholder="仅限本组织有效成员" onChange={e=>setMember(e.target.value)}/></label>}
    {!target && <fieldset disabled={busy || !!pending}><legend>允许查看的终端</legend>
      <label><input type="checkbox" checked={personal} onChange={e => setPersonal(e.target.checked)} />电脑</label>
      <label><input type="checkbox" checked={mobile} onChange={e => setMobile(e.target.checked)} />手机</label>
    </fieldset>}
    <button type="button" disabled={busy || !pending && (!member.trim()||member!==member.trim())} onClick={() => void submit()}>
      {pending ? '查询原回执' : target ? '确认转派' : personal || mobile ? '保存授权' : '撤销授权'}</button>
    <p role="status">{message}</p>
  </section>;
}
const revisionResult = z.object({ revision });
