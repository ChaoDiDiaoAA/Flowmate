import type {createOutbox,Submission,DispatchReceipt} from '../../packages/core/src/oa/outbox.ts';

type Adapter={verify(claim:Submission):Promise<boolean>;create(claim:Submission):Promise<DispatchReceipt>};

// Each connection receives one provider. An uncertain request can only go to reconciliation.
export function createSendWorker(store:ReturnType<typeof createOutbox>,adapter:Adapter){
  return {async send(operationId:string,epoch:number){
    const claim=await store.claimSubmission(operationId,epoch);
    if(!claim)return 'unavailable';
    let receipt:DispatchReceipt={state:'unknown'};
    try{
      if(await adapter.verify(structuredClone(claim))&&await store.permit(claim))
        receipt=await adapter.create(structuredClone(claim));
    }catch{ /* The platform can accept a request before the response is lost. */ }
    const saved=await store.finish(claim,receipt);
    return saved&&receipt.state==='pending'&&receipt.instanceId.trim()?'PENDING':'UNKNOWN';
  }};
}
