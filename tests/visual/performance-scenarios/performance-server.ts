import { createHttpProvider } from '../../support/resources.ts';
import { reviewServer } from '../surface-baselines/review-server.ts';
import { createLedgerRoute } from '../../../apps/web-api/src/ledger/handler.ts';
import type { LedgerFact } from '../../../packages/core/src/jobs/invoice-ledger.ts';

export function invoices(count:number):LedgerFact[]{
  return Array.from({length:count},(_,i)=>({
    jobId:i+1,documentId:i+1,workId:i+1,version:'v'+(i%4+1),name:'发票 '+(i+1),currency:'CNY',
    invoice:'113.00',tax:'13.00',candidate:null,canDeliver:false,
    item:{itemId:i+1,workId:i+1,revision:i%4+1},
  }));
}

export async function performanceServer(size:number){
  const app=await reviewServer();
  const rows=invoices(size);
  const actor={orgId:'team',userId:'sample',roles:['finance']};
  let denied=false;
  const ledger=createLedgerRoute(async()=>denied?null:rows);
  const requests:string[]=[];
  const service=await createHttpProvider(async request=>{
    const url=new URL(request.url),path=url.pathname;
    if(request.method!=='GET')return new Response(null,{status:405});
    if(path.startsWith('/api/'))requests.push(path);
    if(path==='/api/v1/ledger')return ledger(request,actor);
    const offset=Number(url.searchParams.get('cursor')??0);
    const limit=Number(url.searchParams.get('limit')??40);
    const page=(items:unknown[])=>denied?new Response(null,{status:403}):
      Response.json({items,next:offset+items.length<size?String(offset+items.length):null});
    const visible=rows.slice(offset,offset+limit);
    const at='2026-12-03T08:00:00Z';
    if(path==='/api/v1/works')return page(visible.map(row=>({
      workId:row.workId,revision:row.item!.revision,closed:false,attemptId:1})));
    if(path==='/api/v1/activity')return page(visible.map(row=>({
      eventId:row.jobId,runId:row.jobId,label:row.name+' · '+row.version,occurredAt:at})));
    if(path==='/api/v1/me/results')return page(visible.map(row=>({
      artifactId:row.jobId,candidateId:row.jobId,format:'json',bytes:113,createdAt:at})));
    if(path.endsWith('/oa/claims'))return page(visible.map(row=>({
      claimId:'FM-'+row.jobId,sessionId:'S'+row.jobId,revision:row.item!.revision,stateSeq:row.item!.revision,
      provider:'feishu',state:'PENDING',instanceId:'FS-'+row.jobId,workId:String(row.jobId),
      invoiceId:String(row.jobId),amountMinor:11300,purpose:row.name})));
    return fetch(app.origin+url.pathname+url.search);
  });
  return {origin:'http://127.0.0.1:'+service.port,requests,select:app.select,
    revoke(){denied=true},async close(){await service.stop();await app.stop()}};
}
