import {useEffect, useRef, useState} from 'react';
import {z} from 'zod';
import {OperationKey} from '../../../../packages/contracts/src/operation-envelope';
import {EvidenceReader} from './reader';
import {useWorkspaceRead} from '../layout/use-workspace-read';
import {readAssignedItems} from '../inbox/assigned-works';

export type Source = {kind:'invoice'|'work'; id:string};
const numberId = z.number().positive().int().safe();
const trace = z.object({workId:OperationKey.optional(), itemId:OperationKey.optional(), stateSeq:z.number().nonnegative().int().safe()});
const work = z.object({
  work:z.object({workId:numberId,revision:z.number().nonnegative().int().safe()}),
  items:z.array(z.object({itemId:numberId,document:z.object({id:numberId,version:z.string().min(1)})})),
});

function WorkSource({scope, workId, invoice}: {scope:string; workId:string; invoice?:{id:string;itemId:string}}) {
  const {data,notice} = useWorkspaceRead('/api/v1/works/' + encodeURIComponent(workId),work);
  const [selected, setSelected] = useState<number>();
  if (!data) return notice;
  const items = data.items.filter(row => !invoice ||
    String(row.itemId) === invoice.itemId && String(row.document.id) === invoice.id);
  if (String(data.work.workId) !== workId || invoice && items.length !== 1)
    return <p role="alert">原票与事项不匹配，请重新核对来源。</p>;
  const current = items.find(row => row.itemId === selected);
  if (current) return <EvidenceReader scope={scope} target={{document:current.document,page:1}} onClose={() => setSelected(undefined)}/>;
  return <>
    <h3>持续事项 {workId} · 版本 {data.work.revision} · 共 {items.length} 项</h3>
    {items.map(row => <button key={row.itemId} onClick={() => setSelected(row.itemId)}>
      票项 {row.itemId} · 原件 {row.document.id} · {row.document.version}
    </button>)}
    {!items.length && <p>暂无可查看的票项。</p>}
  </>;
}

function PersonalOriginal({scope,workId,itemId,id}:{scope:string;workId:string;itemId:string;id:string}) {
  const [document,setDocument]=useState<{id:number;version:string}>();
  const [failed,setFailed]=useState(false);
  const [reading,read]=useState(false);
  useEffect(()=>{
    const controller=new AbortController();
    void readAssignedItems(workId,controller.signal).then(items=>{
      if(controller.signal.aborted)return;
      const matches=items.filter(row=>String(row.itemId)===itemId && String(row.document.id)===id);
      if(matches.length===1)setDocument(matches[0]!.document);
      else setFailed(true);
    }).catch(()=>{if(!controller.signal.aborted)setFailed(true)});
    return ()=>controller.abort();
  },[workId,itemId,id]);
  if(failed)return <p role="alert">无权查看或原票与事项不匹配。</p>;
  if(!document)return <p role="status">正在核对个人票项…</p>;
  return reading?<EvidenceReader personal scope={scope} target={{document,page:1}} onClose={()=>read(false)}/>:
    <><p>原票 {id} · 事项 {workId} · 票项 {itemId}</p>
      <button onClick={()=>read(true)}>打开原件 {document.id} · {document.version}</button></>;
}

function InvoiceSource({scope,base,id,personal}:{scope:string;base:string;id:string;personal?:boolean}) {
  const [data,setData] = useState<z.infer<typeof trace>>();
  const [failed,setFailed] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    void fetch(base + '/invoices/' + encodeURIComponent(id) + '/trace', {
      headers:{'X-Flowmate-View':personal?'personal':'finance'}, cache:'no-store', redirect:'error',
      signal:AbortSignal.any([controller.signal, AbortSignal.timeout(10000)]),
    }).then(async response => {
      if (!response.ok) throw Error();
      const row = trace.parse(await response.json());
      if (!controller.signal.aborted) setData(row);
    }).catch(() => { if (!controller.signal.aborted) setFailed(true); });
    return () => controller.abort();
  }, [base,id,personal]);
  if (failed) return <p role="alert">无法查看原票，请核对来源权限。</p>;
  if (!data) return <p role="status">正在核对来源…</p>;
  if (!data.workId || !data.itemId) return <p role="status">原票 {id} 尚未绑定票项。</p>;
  if(personal)return <PersonalOriginal scope={scope} workId={data.workId} id={id} itemId={data.itemId}/>;
  return <WorkSource scope={scope} workId={data.workId} invoice={{id,itemId:data.itemId}}/>;
}

export function ApprovalSource({source,scope,base,close,personal}:{source:Source;scope:string;base:string;close():void;personal?:boolean}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => dialog.current?.showModal(), []);
  return <dialog ref={dialog} onClose={close} aria-label="票据与处置凭证">
    <header><h2>票据与处置凭证</h2><button onClick={() => dialog.current?.close()}>返回审批</button></header>
    {!OperationKey.safeParse(source.id).success ? <p role="alert">来源编号无效。</p>
      : source.kind === 'invoice' ? <InvoiceSource scope={scope} base={base} id={source.id} personal={personal}/>
      : personal ? <p role="alert">无权查看团队事项。</p>
      : <WorkSource scope={scope} workId={source.id}/>}
  </dialog>;
}
