import {approvalInbox,type EventSource} from '../../../packages/core/src/oa/inbox.ts';
import type {ApprovalDatabase} from '../../../packages/core/src/oa/reconcile.ts';
import type {createReadWorker} from '../read-worker.ts';

type Options={db:ApprovalDatabase;connection:EventSource;authorized():boolean;reader:Pick<ReturnType<typeof createReadWorker>,'reconcile'>};

// The SDK authenticates the stream. Its protocol acknowledgement does not mark a business decision.
export function createEventReceiver(options:Options){
  const inbox=approvalInbox(options.db,{...options.connection},options.authorized);
  return {
    receive<T extends {eventId:string;instanceId:string}>(verified:EventSource,event:T){
      return inbox.acceptEvent(verified,event.eventId,event.instanceId);
    },
    async drain(instanceId:string,project:Parameters<typeof inbox.complete>[2]){
      const batch=await inbox.pending(instanceId);
      if(!batch)return 0;
      const result=await options.reader.reconcile(batch.claimId,batch.revision,0);
      return inbox.complete(batch,result,project);
    },
  };
}
