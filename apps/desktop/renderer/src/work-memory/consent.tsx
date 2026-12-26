export function WorkMemoryConsent({workId,itemId,phaseId,local,shared}:{
  workId:number;itemId:number;phaseId:number;local:boolean;shared:boolean;
}){
  return <p className="memory-settings-muted" role="status">
    {local?'本机':'自托管工作区'} · 事项 {workId} · 票项 {itemId} · 阶段 {phaseId}。
    {shared?'仅供同一位置的本人获准事项使用。':'仅供当前事项使用。'}确认后只保存填写的偏好。
  </p>;
}
