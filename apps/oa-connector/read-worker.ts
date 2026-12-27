import {originalClaim,requireApproval,sameExpense,type ApprovalDatabase,type Detail,type Match,type Original} from '../../packages/core/src/oa/reconcile.ts';

type Reader={
  db:ApprovalDatabase;allowed():boolean;now():number;overlapMs:number;retentionMs:number;
  refresh():Promise<void>;wait(ms:number):Promise<void>;
  page(start:number,end:number,cursor:string|null,original:Original):Promise<{ids:string[];next:string|null}>;
  detail(id:string,original:Original):Promise<Detail>;
};

function verified(detail:Detail):Match{
  const {revision,provider,orgId,appId,templateId,applicant,reference,amountMinor,currency,instanceId,status,result,uuid}=detail;
  return {state:'MATCH',detail:{revision,provider,orgId,appId,templateId,applicant,reference,amountMinor,currency,instanceId,status,result,uuid}};
}
export function createReadWorker(options:Reader){
  const {db,allowed}=options;
  const {connectionId}=db.scope;
  async function reconcile(claimId:string,revision:number,cursor:number):Promise<Match>{
    requireApproval(allowed());
    const {original}=await db.transaction(tx=>originalClaim(tx,connectionId,claimId,revision));
    let refreshed=false,delayed=false;
    async function read<T>(query:()=>Promise<T>):Promise<T>{
      for(;;){
        requireApproval(allowed());
        try{
          const value=await query();
          requireApproval(allowed());
          return value;
        }catch(error){
          const reason=error instanceof Error?error.message:'';
          if(!refreshed&&/(?:_http_401|feishu_code_9999166[38])$/.test(reason)){
            refreshed=true;requireApproval(allowed());await options.refresh();
          }else if(!delayed&&reason.endsWith('_http_429')){
            delayed=true;await options.wait(1000);
          }else throw error;
        }
      }
    }
    if(original.instanceId){
      const item=await read(()=>options.detail(original.instanceId!,original));
      return sameExpense(original,item)?verified(item):{state:'HOLD',reason:'mismatch'};
    }
    const end=options.now(),start=Math.max(0,cursor-options.overlapMs);
    requireApproval(Number.isSafeInteger(options.overlapMs)&&options.overlapMs>=0&&options.retentionMs>0,422,'invalid_window');
    if(!Number.isSafeInteger(cursor)||cursor<0||cursor>=end||end-start>options.retentionMs)
      return {state:'HOLD',reason:'offline_gap'};
    let token:string|null=null,match:Detail|undefined;
    const seen=new Set<string>(),ids=new Set<string>();
    do{
      const page=await read(()=>options.page(start,end,token,original));
      for(const id of page.ids){
        if(ids.has(id))continue;
        ids.add(id);
        const item=await read(()=>options.detail(id,original));
        if(item.instanceId!==id)return {state:'HOLD',reason:'mismatch'};
        if(item.reference!==original.reference)continue;
        if(!sameExpense(original,item))return {state:'HOLD',reason:'mismatch'};
        if(match)return {state:'HOLD',reason:'ambiguous'};
        match=item;
      }
      token=page.next;
      if(token!==null){
        requireApproval(token&&!seen.has(token),503,'cursor_loop');
        seen.add(token);
      }
    }while(token!==null);
    return match?verified(match):{state:'HOLD',reason:'absent'};
  }
  async function run(operationId:string,cursor:number){
    requireApproval(allowed());
    const record=await db.transaction(async tx=>{
      const [row]=await tx`SELECT claim_id,revision,receipt FROM pa.oa_operation WHERE operation_id=${operationId} AND effect LIKE 'verify:%'`;
      requireApproval(row,404,'not_found');
      await originalClaim(tx,connectionId,row.claim_id,Number(row.revision));
      return row;
    });
    if(record.receipt)return record.receipt as Match;
    const match=await reconcile(record.claim_id,Number(record.revision),cursor);
    return db.transaction(async tx=>{
      const claim=await originalClaim(tx,connectionId,record.claim_id,Number(record.revision));
      requireApproval(allowed());
      if(match.state==='MATCH')requireApproval(sameExpense(claim.original,match.detail),409,'claim_changed');
      const [prior]=await tx`SELECT receipt FROM pa.oa_operation WHERE operation_id=${operationId} FOR UPDATE`;
      if(prior.receipt)return prior.receipt as Match;
      const [saved]=await tx`UPDATE pa.oa_operation SET receipt=${JSON.stringify(match)}::text::jsonb
        WHERE operation_id=${operationId} RETURNING receipt`;
      const receipt=saved.receipt as Match;
      if(receipt.state==='HOLD'&&['UNKNOWN','PENDING'].includes(claim.phase))
        await tx`UPDATE pa.oa_claim SET phase='HOLD' WHERE claim_id=${record.claim_id}`;
      const {instanceId,workspaceId,tenantId}=db.scope;
      await tx`INSERT INTO pa.oa_audit(instance_id,workspace_id,tenant_id,actor_id,role_name,source,trace_id,revision,reason)
        VALUES(${instanceId},${workspaceId},${tenantId},'read-worker','connector',${record.claim_id},${operationId},${record.revision},'reconciled')`;
      requireApproval(allowed());
      return receipt;
    });
  }
  return {reconcile,run};
}
