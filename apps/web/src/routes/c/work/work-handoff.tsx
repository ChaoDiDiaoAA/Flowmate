import { lazy, Suspense, useLayoutEffect, useRef, useState, type ComponentProps } from 'react';
import { AssignedWorks, readAssignedTodo } from '../../../inbox/assigned-works';
import { SupplementForm } from '../../../supplement/supplement-form';
import type { EntryKey } from '../../../navigation/entries';
import { AssignedQueue } from './assigned-queue';
import type {SessionTarget} from '../../mobile/intake/session-binding';
import { PersonalHome } from './personal-home';

const Original = lazy(() => import('../../../evidence/reader').then(m => ({default:m.EvidenceReader})));
const AssignedAmounts = lazy(() => import('./assigned-amounts'));
const MobileMaterials = lazy(() => import('../../mobile/intake/mobile-materials'));
const DeliveryList = lazy(() => import('../../../results/delivery-list').then(m => ({default:m.DeliveryList})));

type Detail = Parameters<ComponentProps<typeof AssignedWorks>['openTodo']>[0];
type Props = SessionTarget & {
  scope: string; csrf?: string; view: EntryKey; surface: 'c'|'mobile';
  queue?:ComponentProps<typeof PersonalHome>['queue'];
  workspaceId?:string; phone?: boolean; navigate(view: EntryKey): void;
};
type ReturnPosition = { button: HTMLButtonElement; container: Element; top: number };

function position(button: HTMLButtonElement): ReturnPosition {
  const main = button.closest('main');
  const container = main && main.scrollHeight > main.clientHeight ? main : document.scrollingElement ?? document.documentElement;
  return {button, container, top: container.scrollTop};
}

export function WorkHandoff(props: Props) {
  const {scope, view, surface, navigate} = props;
  const receipts=useRef<HTMLDialogElement>(null);
  const [showReceipts,show]=useState(false);
  function showResults(){
    show(true);
    receipts.current?.showModal();
  }
  if (view === 'result') return <section className="fm-task">
    <h2>本批次的结果</h2>
    <p>补料回执与人工接受分别记录。</p>
    <div className="task-actions">
      <button onClick={() => navigate(surface === 'mobile' ? 'process' : 'supplement')}>补件记录 ↗</button>
      <button onClick={showResults}>复核与导出 ↗</button>
    </div>
    <Assignments key={scope} {...props} csrf={undefined}/>
    <button className="task-row result-receipts" onClick={showResults}>
      <strong>结果与回执</strong><span aria-hidden="true">›</span>
    </button>
    <dialog className="session-picker" ref={receipts} onClose={()=>show(false)} aria-label="结果与回执">
      <header><h2>结果与回执</h2><button onClick={()=>receipts.current?.close()}>关闭</button></header>
      <p>下载前重新核对原件版本和领取权限。</p>
      {showReceipts&&<Suspense fallback={<p role="status">正在查询交付件…</p>}><DeliveryList scope={scope}/></Suspense>}
    </dialog>
  </section>;
  if (!props.csrf) return <p role="alert">当前工作区没有可用的办理权限。</p>;
  return <Assignments key={JSON.stringify([scope,surface,view])} {...props} csrf={props.csrf}/>;
}

function Assignments({scope, csrf, session,onSession, workspaceId, queue, view, navigate, surface, phone = surface === 'mobile'}: Props) {
  const [detail, setDetail] = useState<Detail | null>(null);
  const [page, turnPage] = useState(1);
  const [screen, setScreen] = useState<'supplement'|'preview'|'original'>('supplement');
  const [uploads, setUploads] = useState<Detail['document'][]>([]);
  const origin = useRef<ReturnPosition | null>(null);
  const supplement = useRef<ReturnPosition | null>(null);
  const restore = useRef<ReturnPosition | null>(null);
  const recordReceipt = useRef<((revision:number) => void) | undefined>(undefined);
  const requestedOriginal = useRef<number | null>(null);
  const detailPanel = useRef<HTMLElement>(null);
  const home = view === 'todos';

  useLayoutEffect(() => {
    const previous = restore.current;
    restore.current = null;
    if (previous?.button.isConnected && !previous.button.closest('[hidden]')) {
      previous.button.focus({preventScroll:true});
      previous.container.scrollTop = previous.top;
    } else if (detailPanel.current) {
      detailPanel.current.focus({preventScroll:true});
      detailPanel.current.scrollIntoView({block:'start'});
    }
  }, [detail?.todo.todoId, screen]);

  async function refresh() {
    if (!detail) return;
    try {
      const next = await readAssignedTodo(detail.todo.todoId, AbortSignal.timeout(10000));
      setDetail(current => current !== detail ? current :
        next.todo.workId === detail.todo.workId && next.todo.itemId === detail.todo.itemId &&
        next.todo.revision >= detail.todo.revision ? next : null);
    } catch { setDetail(current => current === detail ? null : current); }
  }

  function back() {
    restore.current = origin.current;
    setDetail(null);
  }

  return <>
    <div hidden={!!detail} className={home ? 'home-container' : 'assignment-container'}>
      <AssignedWorks embedded scope={scope}
        openTodo={(next, saved) => {
          recordReceipt.current = saved;
          turnPage(1);
          setUploads([]);
          setScreen(view === 'review' || view === 'original' || view==='result' || requestedOriginal.current === next.todo.todoId
            ? 'original' : 'supplement');
          setDetail(next);
        }}
        clearDetail={() => setDetail(null)}
        overview={(todos, message, choose, reload, works, inspectWork, items) => {
          const open = (id:number, showOriginal:boolean, button:HTMLButtonElement) => {
            requestedOriginal.current = showOriginal ? id : null;
            origin.current = position(button);
            choose(id);
          };
          return home ? <PersonalHome queue={queue} {...{todos,message,open,reload,phone,navigate}}/> :
            <AssignedQueue {...{scope,csrf,session,onSession,todos,message,open,reload,works,items,inspectWork,view,navigate,surface}} active={!detail}/>;
        }}/>
    </div>
    {detail && <section ref={detailPanel} tabIndex={-1} className="fm-task" aria-label="待办详情">
      {csrf && screen !== 'original' && <div hidden={screen === 'preview'}>
        <button className="return-to-inbox" onClick={back}>{home ? '返回我的待办' : '返回待办清单'}</button>
        <h2>{view==='library'?'原件与解析资料':'办理详情'} · 待办 {detail.todo.todoId}</h2>
        <p>事项 W{detail.todo.workId} · 第 {detail.todo.itemId} 项 · 原件 {detail.document.id} · {detail.document.version}</p>
        <div className="task-actions">
          <button onClick={event => {
            supplement.current = position(event.currentTarget);
            setScreen('preview');
          }}>查看原件</button>
          <button onClick={() => navigate('result')}>处理结果 ↗</button>
        </div>
        {view === 'library' && surface === 'mobile' && detail.todo.state === 'open' &&
          <Suspense fallback={<p role="status">正在打开资料库…</p>}>
            <MobileMaterials key={detail.todo.todoId} {...{scope,csrf,workspaceId,detail}}
              onRegistered={doc => setUploads(old => old.some(v => v.id === doc.id && v.version === doc.version) ? old : [...old,doc])} />
          </Suspense>}
        <SupplementForm scope={scope} csrf={csrf} todo={detail.todo} materials={[detail.document,...uploads]}
          readOnly={detail.todo.state !== 'open'} refresh={refresh} onSaved={revision => {
            recordReceipt.current?.(revision);
            if (revision >= detail.todo.revision) setDetail({...detail,todo:{...detail.todo,state:'submitted',revision}});
          }} />
      </div>}
      {screen !== 'supplement' && detail.candidate && <Suspense fallback={<p role="status">正在核对票面金额…</p>}>
        <AssignedAmounts {...detail.candidate}/>
      </Suspense>}
      {screen !== 'supplement' && <Suspense fallback={<p role="status">正在打开原件…</p>}>
        <Original personal scope={scope} turnPage={turnPage} target={{document:detail.document,page}} onClose={() => {
          if (screen === 'original') return back();
          restore.current = supplement.current;
          setScreen('supplement');
        }}/>
      </Suspense>}
    </section>}
  </>;
}
