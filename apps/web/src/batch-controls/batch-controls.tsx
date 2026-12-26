import { useState } from 'react';

export function BatchControls({busy,waiting,canContinue,action,check}:{
  busy:boolean; waiting:boolean; canContinue:boolean; action(kind:'stop'|'cancel'|'continue'):void; check():void;
}) {
  const [confirm,setConfirm] = useState(false);
  return <div>
    {waiting ? <button type="button" disabled={busy} onClick={check}>查询停止状态</button> :
      !canContinue && <button type="button" disabled={busy} onClick={()=>action('stop')}>停止本次</button>}
    <button type="button" disabled={busy || waiting || !canContinue} onClick={()=>action('continue')}>继续处理</button>
    {!confirm ? <button type="button" disabled={busy} onClick={()=>setConfirm(true)}>取消事项</button> :
      <fieldset disabled={busy}><legend>取消后将不再调度，历史仍可查。</legend>
        <button type="button" onClick={()=>setConfirm(false)}>返回</button>
        <button type="button" onClick={()=>action('cancel')}>确认取消事项</button>
      </fieldset>}
  </div>;
}
