import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createHttpProvider } from '../../support/resources.ts';

const claims=[
  {claimId:'FM-240',sessionId:'S102',workId:'102',invoiceId:'10',state:'REJECTED',revision:2,
    provider:'feishu',purpose:'南京项目住宿报销',instanceId:'FS-840-v2'},
  {claimId:'FM-231',sessionId:'S98',workId:'98',invoiceId:'11',state:'APPROVED',revision:1,
    provider:'dingtalk',purpose:'杭州客户拜访',instanceId:'FS-831'},
].map(row=>({...row,amountMinor:128600,stateSeq:row.revision,checkedAt:'2026-12-03T08:00:00Z',
  history:[{seq:1,revision:row.revision,action:row.state,source:'platform',instanceId:row.instanceId,
    opinion:'请按原件逐项核对金额、入住时间及行程说明。'.repeat(24)}]}));

export const roles={b:['finance','configurator','evaluator','researcher'],c:['applicant'],mobile:['applicant']};
export async function reviewServer() {
  let surface:keyof typeof roles='b';
  const writes:string[]=[];
  const workspace='51000000-1000-4111-8111-000000000007';
  const service=await createHttpProvider(async request=>{
    const url=new URL(request.url),path=url.pathname;
    if(request.method!=='GET'){writes.push(path);return new Response(null,{status:405})}
    const json=(data:unknown)=>Response.json(data);
    const page=(items:unknown[])=>json({items,next:null});
    if(path==='/api/v1/me')return Response.json({
      userId:'sample',orgId:'team',roles:roles[surface],expiresAt:new Date(Date.now()+180000).toISOString(),
    },{headers:{'X-Flowmate-CSRF':'fixture','X-Flowmate-Workspace':workspace}});
    const approval='/api/v2/workspaces/'+workspace+'/oa/';
    if(path===approval+'claims')return page(claims);
    for(const row of claims)if(path===approval+'claims/'+row.claimId||path===approval+'sessions/'+row.sessionId+'/claim')return json(row);
    if(path==='/api/v1/me/todos')return page([
      {todoId:71,workId:7,itemId:1,revision:1,state:'open',invoice:{invoiceNumber:'A-001',sellerName:'演示文具店',currency:'CNY',total:'113.00'}},
      {todoId:72,workId:7,itemId:2,revision:2,state:'submitted',invoice:{invoiceNumber:'B-002',sellerName:'演示耗材店',currency:'CNY',total:'226.00'}}]);
    if(path==='/api/v1/me/works')return page([{workId:7,revision:3,closed:false,attemptId:1}]);
    if(path==='/api/v1/me/folders')return page([{id:1,name:'月末复核',rev:1,sessionCount:1}]);
    const session={sessionId:98,rev:1,title:'核对票组',archived:false,updatedAt:'2026-12-03T08:00:00Z'};
    if(path==='/api/v1/me/folders/1/sessions')return page([session]);
    if(path==='/api/v1/me/folders/1/sessions/98')return json({session,provider:'native',referenceIds:[]});
    if(path==='/api/v1/documents')return page([{name:'A-001.pdf',state:'ready',document:{id:17,version:'v1'}}]);
    if(path==='/api/v1/model-profiles')return json({items:[{purpose:url.searchParams.get('purpose'),model:'local',profile:'approved',rev:1}]});
    if(path==='/api/v1/me/folders/1/memory-policy')return json({enabled:true,allowRecall:true,providerForNewSessions:'native',rev:1});
    if(path==='/api/v1/skills')return page(['invoice','deep-research'].map(skillId=>({skillId,version:'v1',state:'ready',required:[],optional:[]})));
    if(path==='/api/v1/prompts/invoice/versions')return page([{rev:1,version:'v1',body:'核对原件和票据金额。'}]);
    if(path==='/api/v1/extensions')return page([{extensionId:'invoice',enabled:true,rev:1,instanceId:workspace,state:'running'}]);
    if(path==='/api/v1/ledger')return json({
      totals:{currency:'CNY',invoice:'113.00',tax:'13.00',candidate:'0.00',deliverable:'0.00'},
      items:[{jobId:11,candidateId:null,invoice:'113.00',tax:'13.00',deliverable:'0.00'}],next:null});
    if(path==='/api/v1/activity')return page([
      {eventId:1,runId:9,label:'核对差旅金额',occurredAt:'2026-12-03T08:00:00Z'},
      {eventId:2,runId:10,label:'核对票据原件',occurredAt:'2026-12-03T09:00:00Z'}]);
    if(path==='/api/v1/research')return page([53,52,51].map((researchId,i)=>({
      researchId,planId:12+i,revision:i+1,confirmed:i>0,
      ...(surface==='b'?{question:['两张票的金额和税额能否复算？','销售方信息完整性研究','12 月票据交叉核查'][i]}:{})})));
    if(['/api/v1/works','/api/v1/evaluations','/api/v1/me/results'].includes(path))return page([]);
    if(path.startsWith('/api/'))return new Response(null,{status:404});
    const asset=/^\/assets\/[\w.-]+$/.test(path)?path.slice(1):'index.html';
    let mime='text/html';
    if(asset.endsWith('.js'))mime='application/javascript';
    if(asset.endsWith('.css'))mime='text/css';
    return new Response(readFileSync(resolve('apps/web/dist',asset)),{headers:{'Content-Type':mime+';charset=utf-8'}});
  });
  return {origin:'http://127.0.0.1:'+service.port, stop:service.stop, writes,
    select(value:keyof typeof roles){surface=value}};
}
