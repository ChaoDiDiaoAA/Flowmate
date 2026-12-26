import { CloudRuntimeStatusSchema, CloudRuntimeRetryReceiptSchema, type CloudRuntimeStatus, type CloudRuntimeRetryRequest } from '@flowmate/contracts';
import { appError, CloudDesktopConnectionSchema, fail, ok, type CloudDesktopConnection, type Result } from '@flowmate/contracts';

export const CLOUD_CONNECTION_KEY = 'flowmate.personal-agent.cloud-connection.v1';
export function readCloudConnection(storage: Pick<Storage, 'getItem'>): Result<CloudDesktopConnection | null> {
  try {
    const raw = storage.getItem(CLOUD_CONNECTION_KEY); if (raw === null) return ok(null);
    if (new TextEncoder().encode(raw).byteLength > 16_384) throw Error('cloud_connection_too_large');
    return ok(CloudDesktopConnectionSchema.parse(JSON.parse(raw)));
  } catch { return fail(appError('cloud_connection_unavailable', 'storage', 'The saved cloud connection could not be verified.', true)); }
}
export function saveCloudConnection(storage: Pick<Storage, 'setItem'>, raw: unknown): boolean {
  try {
    const profile = CloudDesktopConnectionSchema.parse(raw), value = JSON.stringify(profile);
    if (new TextEncoder().encode(value).byteLength > 16_384) return false;
    storage.setItem(CLOUD_CONNECTION_KEY, value); return true;
  } catch { return false; }
}

type Item = CloudRuntimeStatus['results']['items'][number];
type Address = Pick<CloudRuntimeStatus,'workId'|'sessionId'|'attemptId'>;
export type DeliveryTarget = {connection:CloudDesktopConnection;address:Address;item:Item;generation:string;revision:number};
export type DeliveryPort = {
  current(): CloudDesktopConnection | null;
  canDeliver():boolean;
  read():Promise<CloudRuntimeStatus>;
  retry(input:CloudRuntimeRetryRequest):Promise<unknown>;
};

export function deliveryState(item:Item):'confirmed'|'sent'|'retryable'|'blocked'{
  if(item.state==='delivered')return 'confirmed';
  if(item.state==='pending')return 'sent';
  return item.attempts===8 && item.blockedReason==='retry_limit' ? 'retryable' : 'blocked';
}

/** C42 can only reset a blocked delivery. C41 is the sole source of confirmation after a disconnect. */
export async function redeliver(target:DeliveryTarget, port:DeliveryPort):Promise<'confirmed'|'blocked'|'sent'|'unknown'> {
  const {connection,address,item}=target;
  function bound(){
    const now=port.current();
    return !!now && now.workspaceId===connection.workspaceId && now.target.host===connection.target.host &&
      now.target.port===connection.target.port && now.target.username===connection.target.username &&
      now.target.privateKeyPath===connection.target.privateKeyPath && now.target.knownHostsPath===connection.target.knownHostsPath;
  }
  async function inspect(){
    const view=CloudRuntimeStatusSchema.parse(await port.read());
    if(!bound() || view.runtimeGeneration!==target.generation || view.workId!==address.workId ||
      view.sessionId!==address.sessionId || view.attemptId!==address.attemptId)return;
    const current=view.results.items.find(row=>row.nativeSubmissionId===item.nativeSubmissionId &&
      row.requestId===item.requestId && row.itemId===item.itemId && row.participant===item.participant &&
      row.nativeStatus===item.nativeStatus);
    if(current)return {state:deliveryState(current),revision:view.observationRevision};
  }
  if(!bound()||!port.canDeliver()||deliveryState(item)!=='retryable')return 'blocked';
  try{
    const before=await inspect();
    if(!before)return 'blocked';
    if(before.state!=='retryable')return before.state;
    if(before.revision!==target.revision||!bound()||!port.canDeliver())return 'blocked';
    const input={...address,requestId:item.requestId,nativeSubmissionId:item.nativeSubmissionId,
      ...(item.itemId===undefined?{}:{itemId:item.itemId}),...(item.participant?{participant:item.participant}:{})};
    try{
      const ack=CloudRuntimeRetryReceiptSchema.parse(await port.retry(input));
      if(ack.workId!==input.workId||ack.sessionId!==input.sessionId||ack.attemptId!==input.attemptId||
        ack.itemId!==input.itemId||ack.participant!==input.participant||ack.nativeSubmissionId!==input.nativeSubmissionId||
        ack.requestId!==input.requestId)return 'unknown';
    }catch{ /* The acknowledgement can be lost after the outbox transaction. */ }
    if(!bound())return 'unknown';
    const after=await inspect();
    return !after || after.state==='retryable' ? 'unknown' : after.state;
  }catch{return 'unknown';}
}
