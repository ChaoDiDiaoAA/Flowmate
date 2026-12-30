import { SQL } from 'bun';
import { randomUUID } from 'node:crypto';
import { migrateAuthority } from '../packages/core/src/storage/self-hosted/migration.ts';
import { migrateControl } from '../apps/pa-control/postgres.ts';
import { migrateApprovalLedger } from '../packages/data/src/oa/migrations/approval-ledger.ts';
import { createWorkRoute, grantWorkRegistration } from '../apps/web-api/src/works/handler.ts';
import { createAssignmentScope } from '../packages/core/src/personal-agent/assignment-scope.ts';
import { approvalDatabase } from '../packages/core/src/oa/reconcile.ts';
import { expenseClaims } from '../packages/core/src/oa/claims.ts';
import { historyRoute } from '../apps/web-api/src/oa/history.ts';
import { createDraftRoute } from '../apps/web-api/src/oa/drafts.ts';
import { operationRoute } from '../apps/web-api/src/oa/operations.ts';
import type { Principal } from '@flowmate/contracts';

export const finance = { orgId:'local', userId:'finance', roles:['finance','reviewer'] };
export const applicant = { orgId:'local', userId:'applicant', roles:['applicant'] };
export const invoice = { id:1, version:'v1', name:'本机联调发票 A-001', invoice:'226.00', tax:'26.00' };

// The launcher supplies an empty disposable container. Never use the installed workspace or its secrets.
export async function createDevWorkspace(port:number, password:string) {
  const database = 'flowmate_pa_test_' + randomUUID().slice(-12);
  const config = {adapter:'postgres' as const,hostname:'127.0.0.1',port,max:3};
  const admin = new SQL({...config,database:'postgres',username:'postgres',password});
  const migrationKey=randomUUID(), applicationKey=randomUUID();
  const owner=database+'_owner', login=database+'_app', migration=database+'_migrator';
  try {
    await admin.unsafe(`CREATE ROLE ${owner} NOLOGIN`);
    await admin.unsafe(`CREATE ROLE ${migration} LOGIN NOINHERIT PASSWORD '${migrationKey}'`);
    await admin.unsafe(`GRANT ${owner} TO ${migration}`);
    await admin.unsafe(`CREATE ROLE ${login} LOGIN PASSWORD '${applicationKey}'`);
    await admin.unsafe(`CREATE DATABASE ${database} OWNER ${owner}`);
  } finally { await admin.close(); }

  const migrator=new SQL({...config,database,username:migration,password:migrationKey});
  const instanceId=randomUUID(), workspaceId=randomUUID();
  const binding={instanceId,workspaceId,scope:finance};
  const scope={instanceId,workspaceId,tenantId:'local',connectionId:'offline',epoch:1};
  try {
    await migrateAuthority(migrator,database);
    await migrateControl(migrator,database,{instanceId,workspaceId,userId:finance.userId});
    await grantWorkRegistration(migrator,database);
    await migrateApprovalLedger(migrator,database);
    await migrator.begin(async tx=>{
      await tx.unsafe('SET LOCAL ROLE '+owner);
      const work=tx`${instanceId},${workspaceId},1`;
      const facts={personalAgentId:1,session_id:1,groupCursor:randomUUID(),documents:[{id:1,version:'v1'}],
        access:[{member:'applicant',mobile:true,personal:true}],assignments:[{itemId:1,todoId:71,assigneeId:'applicant'}]};
      await tx`INSERT INTO pa.works VALUES(${work},'local','finance',1,'open',${JSON.stringify(facts)}::text::jsonb)`;
      await tx`INSERT INTO pa.items VALUES(${work},1,'unresolved','{"id":1,"version":"v1"}',null)`;
      await tx`INSERT INTO pa.todos VALUES(${work},1,71,true,'{}')`;
      const tenant=tx`${instanceId},${workspaceId},'local'`;
      await tx`INSERT INTO pa.oa_connection(instance_id,workspace_id,tenant_id,connection_id,provider,org_id,app_id,epoch,enabled,template_id,template_revision)
        VALUES(${tenant},'offline','feishu','local','offline',1,true,'local',1)`;
      await tx`INSERT INTO pa.oa_identity VALUES(${tenant},'offline','applicant','local-member','local-department',now()+interval '8 hours',1)`;
      // Pin two accepted source versions. The second remains available to create a new draft in the UI.
      for(const id of [41,42]){
        const key=tx`${instanceId},${workspaceId},${id}`;
        const decision={kind:'accepted',candidateRef:{id:3,sequence:2},acceptRequest:{
          operationRef:'review-'+id,jobId:id,expectedCandidateId:3,expectedRevision:1,candidateId:3,dirty:false}};
        const command={workId:id,itemId:7,expectedRevision:1,requestId:'disposed-'+id,decision};
        const fields={netAmount:{normalized:'200.00'},taxAmount:{normalized:invoice.tax},totalAmount:{normalized:invoice.invoice},
          invoiceNumber:{normalized:'LOCAL-'+id},sellerName:{normalized:'联调样例'},currency:{normalized:'CNY'}};
        const candidate={status:'accepted',sequence:2,job_id:id,documentVersion:1,fields_json:JSON.stringify(fields)};
        await tx`INSERT INTO pa.works VALUES(${key},'local','applicant',2,'completed','{}')`;
        await tx`INSERT INTO pa.items VALUES(${key},7,'accepted',${JSON.stringify({document_id:id,document_version:'v1'})}::text::jsonb,${JSON.stringify(decision)}::text::jsonb)`;
        await tx`INSERT INTO pa.source_files VALUES(${key},${id},'v1',${JSON.stringify({expenseId:'expense-'+id})}::text::jsonb)`;
        await tx`INSERT INTO pa.candidates VALUES(${key},7,3,2,${JSON.stringify(candidate)}::text::jsonb)`;
        await tx`INSERT INTO pa.operations VALUES(${key},${command.requestId},${JSON.stringify(command)}::text::jsonb,'{"revision":2,"receipt":"ok"}')`;
      }
    });
  } finally { await migrator.close(); }
  const sql=new SQL({...config,database,username:login,password:applicationKey});
  try {
    const db=approvalDatabase(sql,scope);
    const allowed=(actor:Principal)=>actor.orgId==='local' && [finance.userId,applicant.userId].includes(actor.userId);
    const policy={allowed,now:Date.now,validMs:60000};
    await expenseClaims(db,policy).create(applicant,'first-draft',{workId:'41',itemId:'7',
      dispositionRequestId:'disposed-41',provider:'feishu',purpose:'本机联调 · 差旅报销'});
    const assignments=await createAssignmentScope(sql,binding,async(_tx,org,user)=>
      org==='local' && [finance.userId,applicant.userId].includes(user));
    const works=await createWorkRoute(sql,binding,async(_tx,_actor,agent,refs)=>
      agent===1 && refs.every(ref=>ref.id===invoice.id&&ref.version===invoice.version)
        ? {revision:1,modelId:'offline',thinkingLevel:'off',skills:[],tools:[],budget:100,childLimit:0} : null);
    // There is no connector worker. Confirmations remain inside this container.
    const approvals={workspaceId,allowed,history:historyRoute(db,{allowed,opinion:()=>null}),
      drafts:createDraftRoute(db,policy),operations:operationRoute(db,allowed)};
    return {assignments,works,approvals,close:()=>sql.close()};
  } catch(error){await sql.close();throw error}
}
