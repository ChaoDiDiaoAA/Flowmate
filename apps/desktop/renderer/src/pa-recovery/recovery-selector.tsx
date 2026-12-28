import {useEffect,useRef,useState} from 'react';
import type {ControlCommand,ControlReceipt,WorkCheck} from '../../../../../packages/contracts/src/pa-control.ts';
import './recovery.css';

type Status=Extract<ControlReceipt,{previousShutdown:string}>;
type Picked=Extract<ControlReceipt,{items:unknown[];controlRevision:number}>;
type Action='continue'|'stop'|'cancel';
type Confirmation={type:'enable'|'shutdown'}|{type:Action;work:WorkCheck};
type Props={
  mode:'local'|'self-hosted';connection:string;workspaceId:string;instanceId:string;
  workIds:readonly number[];device:'ready'|'offline'|'unknown';
  details?:Readonly<Record<number,{stage:string;oaReview?:string;cancelled?:boolean;reason?:string}>>;
  createLinked?(work:WorkCheck):Promise<void>;
  control(input:ControlCommand):Promise<ControlReceipt>;
  perform(action:Action,work:WorkCheck,requestId:string):Promise<'received'|'confirmed'|'unknown'|'denied'>;
  disconnect():Promise<void>;
};
const labels={resumable:'可按原尝试恢复',selected:'已选择，等待派发',blocked:'请核对依赖、未决动作和预算',
  expired:'授权或唤醒已过期',requiresContinue:'须单独确认继续'};
const controls={enable:'开启',shutdown:'停止服务执行',stop:'停止尝试',cancel:'取消事项',continue:'单独继续'};
const storage={ready:'就绪',blocked:'受阻',unknown:'未知',offline:'离线'};

export function selectRecovery(ids:readonly number[],controlRevision:number,result:Picked){
  const groups:{[K in Picked['items'][number]['state']]:number[]}={selected:[],requiresContinue:[],blocked:[],expired:[]};
  const remaining=new Set(ids);
  if(remaining.size!==ids.length||result.controlRevision!==controlRevision+1)throw Error('stale_control_revision');
  for(const item of result.items){
    if(!remaining.delete(item.workId)||!Object.hasOwn(groups,item.state))throw Error('owner_mismatch');
    groups[item.state].push(item.workId);
  }
  if(remaining.size)throw Error('incomplete_selection');
  return groups;
}

/** Changing location, identity or connection discards every in-flight view and selection. */
export function RecoverySelector(props:Props){
  return <Recovery key={JSON.stringify([props.mode,props.connection,props.workspaceId,props.instanceId,props.workIds])} {...props}/>;
}
function Recovery({mode,workspaceId,instanceId,control,workIds,device,perform,disconnect,details,createLinked}:Props){
  const owner={workspaceId,instanceId};
  const [status,setStatus]=useState<Status>();
  const [rows,setRows]=useState<WorkCheck[]>([]);
  const [chosen,setChosen]=useState<number[]>([]);
  const [states,setStates]=useState<Partial<Record<number,keyof typeof labels>>>({});
  const [confirmation,setConfirmation]=useState<Confirmation>();
  const [busy,setBusy]=useState(false);
  const [notice,setNotice]=useState('');
  const [offline,setOffline]=useState(false);
  const [minutes,setMinutes]=useState(15);
  const [pending,setPending]=useState<number[]>([]);
  const [ended,setEnded]=useState<number[]>([]);
  const gate=useRef(false),generation=useRef(0),lastStop=useRef<string|undefined>(undefined);
  const ready=status && Object.values(status.stores).every(s=>s==='ready') && status.pendingEffects===0;
  const enabled=ready && status.execution==='ON'&&!lastStop.current;
  async function inspect(token:number){
    const info=await control({...owner,type:'pa.describe',protocol:'pa/1'});
    if(token!==generation.current)return;
    if(!('protocol' in info)||info.protocol!=='pa/1'||info.instanceId!==instanceId||info.workspaceId!==workspaceId||info.storageFormat!==2)
      throw Error('owner_mismatch');
    const snapshot=await control({...owner,type:'pa.status',...(lastStop.current?{stopRequestId:lastStop.current}:{})});
    if(token!==generation.current)return;
    if(!('previousShutdown' in snapshot))throw Error('status_unknown');
    setStatus(snapshot);setRows([]);
    const current=workIds.length?await control({...owner,type:'pa.reconcile',workIds:[...workIds]}):{items:[]};
    if(token!==generation.current)return;
    if(!('items' in current)||'controlRevision' in current||current.items.length!==workIds.length||
      current.items.some((w,i)=>w.workId!==workIds[i]||!Object.hasOwn(labels,w.state)))throw Error('work_mismatch');
    setPending(previous=>previous.filter(id=>{
      const old=rows.find(w=>w.workId===id),updated=current.items.find(w=>w.workId===id);
      return !old||!updated||!!updated.pendingEffects||(old.attemptId===updated.attemptId&&old.revision===updated.revision);
    }));
    setRows(current.items);setStates({});
    if(snapshot.epoch!==status?.epoch||snapshot.execution!=='ON'||snapshot.pendingEffects||
      Object.values(snapshot.stores).some(store=>store!=='ready'))setChosen([]);
    else setChosen(previous=>previous.filter(id=>{
      const prior=rows.find(item=>item.workId===id);
      const next=current.items.find(item=>item.workId===id);
      return prior && next && prior.attemptId===next.attemptId && prior.revision===next.revision &&
        prior.state===next.state && !next.pendingEffects && !details?.[id]?.cancelled;
    }));
    if(lastStop.current){
      if(snapshot.lastStop?.stopped && snapshot.execution==='OFF' && !snapshot.lastStop.pendingEffects){
        lastStop.current=undefined;setNotice('原停止请求已确认，事项和进度均保留。');
      }else setNotice('停止结果仍待核对，未退出的执行继续占用名额。');
    }
  }
  async function run(job:(token:number)=>Promise<void>){
    if(gate.current||offline)return;
    const token=generation.current;
    gate.current=true;setBusy(true);setNotice('');setConfirmation(undefined);
    try{await job(token);}
    catch{
      if(token===generation.current){
        setStatus(undefined);setRows([]);setStates({});setChosen([]);
        setNotice('原连接或结果无法确认。请先刷新状态，不要重复提交。');
      }
    }finally{
      if(token===generation.current){gate.current=false;setBusy(false);}
    }
  }
  useEffect(()=>{
    void run(inspect);
    return ()=>{generation.current++;gate.current=false;};
  },[]);
  async function change(token:number,action:Confirmation|'select'){
    if(!status)return;
    const requestId=crypto.randomUUID();
    const common={...owner,requestId,expectedControlRevision:status.controlRevision};
    if(action==='select'){
      if(!enabled||!chosen.length)return;
      const items=rows.filter(w=>chosen.includes(w.workId)&&!ended.includes(w.workId)&&!details?.[w.workId]?.cancelled&&!pending.includes(w.workId)&&!w.pendingEffects)
        .map(({workId,revision,attemptId})=>({workId,revision,attemptId}));
      if(items.length!==chosen.length)throw Error('selection_changed');
      const result=await control({...common,type:'pa.continueSelected',epoch:status.epoch,items});
      if(token!==generation.current)return;
      if(!('items' in result)||!('controlRevision' in result)){
        const denied='code' in result&&result.code==='owner_mismatch';
        await inspect(token);
        if(token===generation.current)setNotice(denied?'无权操作原事项。':'许可或版本已变化，请复核保留的选择。');
        return;
      }
      const groups=selectRecovery(chosen,status.controlRevision,result);
      setStates(Object.fromEntries(result.items.map(i=>[i.workId,i.state])));
      setStatus({...status,controlRevision:result.controlRevision});
      setNotice('本次已选 '+groups.selected.length+' 项，请逐项核对。');setChosen([]);return;
    }
    if(action.type==='enable'){
      if(enabled||!ready||lastStop.current)return;
      const response=await control({...common,type:'pa.enable',validUntil:new Date(Date.now()+minutes*60000).toISOString()});
      if(token!==generation.current)return;
      if(!('validUntil' in response))setNotice('开启未确认，请检查原服务和许可。');
      await inspect(token);return;
    }
    if(action.type==='shutdown'){
      lastStop.current=requestId;setChosen([]);
      try{
        const result=await control({...common,type:'pa.stop',epoch:status.epoch});
        if('code' in result&&result.code==='stale_control_revision'){
          lastStop.current=undefined;setNotice('许可版本已变化，请复核后重新停止。');
        }
      }
      catch { /* Read the original stop result even when the reply was lost. */ }
      if(token===generation.current)await inspect(token);
      return;
    }
    if(!('work' in action))return;
    const {work}=action;
    if(pending.includes(work.workId)||ended.includes(work.workId)||details?.[work.workId]?.cancelled||action.type==='continue'&&(!enabled||work.pendingEffects))return;
    setPending(previous=>[...previous,work.workId]);
    const outcome=await perform(action.type,work,requestId);
    if(outcome==='confirmed'||outcome==='denied')setPending(previous=>previous.filter(id=>id!==work.workId));
    if(token!==generation.current)return;
    if(action.type==='cancel'&&outcome==='confirmed')setEnded(prev=>[...prev,work.workId]);
    setChosen(previous=>previous.filter(id=>id!==work.workId));
    await inspect(token);
    if(token===generation.current)setNotice({received:'已受理，仍须核对最终结果。',confirmed:'已核对原事项回执。',
      unknown:'原事项结果待查。',denied:'此操作未获授权。'}[outcome]);
  }
  if(offline)return <p role="status">已断开连接，未停止服务或取消事项。</p>;
  return <section aria-label="恢复中心" className="pa-recovery">
    <header><div><h2>恢复中心</h2><span>{mode==='local'?'本机':'Docker 自托管'} · {workspaceId}</span>
      <p>原实例 {instanceId}。切换查看不会迁移事项，也不会重置预算。</p></div>
      <button type="button" disabled={busy} onClick={()=>void run(inspect)}>刷新状态</button>
      <button type="button" disabled={busy} onClick={()=>void run(async token=>{
        await disconnect();if(token===generation.current)setOffline(true);
      })}>断开连接</button>
    </header>
    <dl>{[['服务',status?'可达':'未知'],['业务库',storage[status?.stores.business??'unknown']],
      ['原生卷',storage[status?.stores.native??'unknown']],['资料',storage[status?.stores.materials??'unknown']],
      ['设备',storage[device]],['执行许可',status?.execution??'未知']].map(([name,value])=>
        <div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}</dl>
    <p role="status">{notice || (busy?'正在核对原记录…':'刷新不会恢复执行。')}</p>
    {status&&<p>上次退出{status.previousShutdown==='clean'?'正常':'异常'} · 待核实动作 {status.pendingEffects} 项</p>}
    <div className="recovery-controls">
      <button type="button" disabled={busy||!ready||status?.execution!=='OFF'||!!lastStop.current}
        onClick={()=>setConfirmation({type:'enable'})}>开启本次许可</button>
      <button type="button" disabled={busy||!enabled||!chosen.length} onClick={()=>void run(t=>change(t,'select'))}>继续所选事项</button>
      <button type="button" disabled={busy||!status||status.execution==='OFF'||!!lastStop.current}
        onClick={()=>setConfirmation({type:'shutdown'})}>停止服务执行</button>
    </div>
    {confirmation && <fieldset><legend>{controls[confirmation.type]}{'work' in confirmation?' W'+confirmation.work.workId:''}</legend>
      {confirmation.type==='enable' && <label>有效期<select value={minutes} onChange={e=>setMinutes(Number(e.target.value))}>
        {[5,15,30].map(value=><option key={value} value={value}>{value} 分钟</option>)}</select>开启后仍须逐项选择。</label>}
      {confirmation.type==='shutdown' && <p>停止新派发并核对在途执行，不取消事项。</p>}
      {confirmation.type==='cancel' && <p>取消后无法继续原事项，历史会保留。</p>}
      <button autoFocus type="button" onClick={()=>setConfirmation(undefined)}>返回</button>
      <button type="button" onClick={()=>void run(t=>change(t,confirmation))}>确认{controls[confirmation.type]}</button>
    </fieldset>}
    {!busy&&status&&!rows.length&&<p>没有待核对的事项。</p>}
    {rows.map(work=>{
      const id=work.workId,waiting=pending.includes(id),state=states[id]??work.state,done=ended.includes(id)||details?.[id]?.cancelled;
      return <article key={id}><div>
        <label><input type="checkbox" aria-label={'选择 W'+id} checked={chosen.includes(id)}
          disabled={busy||waiting||!enabled||done||!!work.pendingEffects||state==='blocked'||state==='expired'||state==='selected'}
          onChange={e=>setChosen(e.target.checked?prev=>[...prev,id]:prev=>prev.filter(value=>value!==id))}/>
          W{id} · 尝试 {work.attemptId} · 修订 {work.revision}</label>
        <p>{done?'已取消，历史可查':labels[state]}</p>
        {details?.[id]&&<p>{details[id].stage} {details[id].reason}</p>}
        {details?.[id]?.oaReview&&<p>OA 核验 · {details[id].oaReview}。继续任务不会重新送审。</p>}
        {!!work.pendingEffects&&<span>待核实 {work.pendingEffects} 项，仍占用名额</span>}
      </div>
      {done && createLinked && <button type="button" disabled={busy}
        onClick={()=>void run(async()=>createLinked(work))}>另建关联事项 W{id}</button>}
      {waiting&&!done&&<span>操作待核对，请刷新原事项</span>}
      {!done && !waiting && <div>
        {state==='requiresContinue'&&<button type="button" disabled={busy||!enabled||!!work.pendingEffects}
          onClick={()=>setConfirmation({type:'continue',work})}>单独继续 W{id}</button>}
        <button type="button" disabled={busy} onClick={()=>setConfirmation({type:'stop',work})}>停止尝试 W{id}</button>
        <button type="button" disabled={busy} onClick={()=>setConfirmation({type:'cancel',work})}>取消事项 W{id}</button>
      </div>}</article>;
    })}
  </section>;
}
