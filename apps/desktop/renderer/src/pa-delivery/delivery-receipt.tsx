import {useRef,useState} from 'react';
import {deliveryState,redeliver,type DeliveryPort,type DeliveryTarget} from '../cloud-connection-state.ts';

const message={confirmed:'结果已送达',sent:'等待送达',unknown:'送达状态待查，请刷新原结果。',blocked:'当前无法补投，请核对位置与权限。',retryable:'结果暂未送达'};
export function DeliveryReceipt({target,port}:{target:DeliveryTarget;port:DeliveryPort}){
  const {item,connection,generation,revision,address}=target;
  return <Receipt key={JSON.stringify([connection.workspaceId,generation,revision,address.workId,address.sessionId,
    address.attemptId,item.requestId,item.nativeSubmissionId,item.itemId,item.participant,item.state,item.attempts,item.blockedReason])} target={target} port={port}/>;
}
function Receipt({target,port}:{target:DeliveryTarget;port:DeliveryPort}){
  const {item}=target;
  const [state,setState]=useState<keyof typeof message>(deliveryState(item));
  const [busy,setBusy]=useState(false);
  const running=useRef(false);
  async function retry(){
    if(running.current)return;
    running.current=true;setBusy(true);
    try{setState(await redeliver(target,port));}
    catch{setState('unknown');}
    finally{setBusy(false);running.current=false;}
  }
  return <article>
    <p>原事项 W{target.address.workId} · 尝试 {target.address.attemptId}</p>
    <h3>原提交 {item.nativeSubmissionId} · 已尝试 {item.attempts} 次</h3>
    {state==='confirmed' && <p>原投递已查回。无需再次投递，原预算保持不变。</p>}
    <p role="status">{busy?'正在核对原结果…':message[state]}</p>
    {item.blockedReason==='size_limit'&&<p>原文超过送达上限，仍保存在原生历史中。</p>}
    {state==='retryable'&&<>
      <p>只补投已生成的结果，不重新执行事项。</p>
      <button type="button" disabled={busy||!port.canDeliver()} onClick={()=>void retry()}>重试送达原结果</button>
    </>}
  </article>;
}
