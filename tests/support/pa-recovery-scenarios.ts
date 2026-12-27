import {SQL} from 'bun';
import {createInterface} from 'node:readline';
import {randomUUID} from 'node:crypto';
import {ok} from '@flowmate/contracts';
import {migrateAuthority} from '../../packages/core/src/storage/self-hosted/migration.ts';
import {createPaControl} from '../../apps/pa-control/authority.ts';
import {controlStorage,migrateControl} from '../../apps/pa-control/postgres.ts';
import {createDispatch,enqueuePhase,migrateDispatch} from '../../packages/core/src/self-hosted/dispatch/claims.ts';

const [instanceId,workspaceId,unknown,mode]=process.argv.slice(2);
const database=process.env.FM_TEST_DB;
if(!database||!/^flowmate_pa_test_[a-f0-9]{12}$/.test(database)||!['first','additional','restart'].includes(mode))
  throw Error('Disposable recovery fixture required');
const config={adapter:'postgres' as const,hostname:'127.0.0.1',port:54321,database,max:3};
const sql=new SQL({...config,username:database+'_app',password:process.env.FM_TEST_PASS!});
const caller={instanceId,workspaceId,userId:'operator'};
const selection={workId:41,revision:8,attemptId:3};
const query={workId:41,itemId:71,attemptId:3,sessionId:12,requestId:'P17'};
const worker=randomUUID();
if(mode!=='restart'){
  const migrator=new SQL({...config,username:database+'_migrator',password:process.env.FM_TEST_MIGRATOR!});
  try{
    if(mode==='first'){
      await migrateAuthority(migrator,database);
      await migrateControl(migrator,database,caller);
      await migrateDispatch(migrator,database);
    }
    await migrator.begin(async tx=>{
      await tx.unsafe('SET LOCAL ROLE '+database+'_owner');
      if(mode==='additional')await tx`INSERT INTO pa.control(instance_id,workspace_id,user_id) VALUES(${instanceId},${workspaceId},'operator')`;
      const keys=tx`${instanceId},${workspaceId},41`;
      await tx`INSERT INTO pa.works VALUES(${keys},'team','operator',8,'open','{"current_attempt_id":3}')`;
      await tx`INSERT INTO pa.attempts VALUES(${keys},3,'{"attempt":3,"phase":17,"submission":81,"task":126,"seconds":77}')`;
      await tx`INSERT INTO pa.items SELECT ${keys},n,CASE WHEN n<=60 THEN 'accepted' ELSE 'unresolved' END,
        jsonb_build_object('waiting',n BETWEEN 61 AND 70,'unknown',n=71 AND ${unknown==='true'}::boolean),NULL
        FROM generate_series(1,100) n`;
    });
  }finally{await migrator.close();}
}
const db=await controlStorage(sql,caller);
if(mode!=='restart')await db.transaction(async tx=>enqueuePhase(tx,{instanceId,workspaceId,dispatchId:17,selection,query,
  validUntil:new Date(Date.now()+180000).toISOString()}));
const authority=await createPaControl({
  sql,caller,worker:()=>worker,async status(){return {pendingEffects:0,stores:{business:'ready',native:'ready',materials:'ready'}};},
  async inspect(workId){
    return {...selection,workId,pendingEffects:workId===45?1:0,state:workId===41?'resumable':workId===43?'requiresContinue':'blocked'};
  },
  async drain(){return {stopped:true,pendingEffects:0};},
});
const dispatch=createDispatch({db,worker,caller,orgId:'team',owner:'isolated-worker',permit:authority.dispatch,
  async eligible(tx,input){
    const [item]=await tx`SELECT facts FROM pa.items WHERE work_id=${input.workId} AND item_id=${input.itemId}`;
    return !!item&&!item.facts.unknown&&!item.facts.waiting;
  },
});
const effects:number[]=[];
const endpoint=Bun.serve({hostname:'127.0.0.1',port:0,fetch(request){
  if(request.method!=='POST'||new URL(request.url).pathname!=='/'+worker)return new Response(null,{status:404});
  effects.push(query.itemId);
  return new Response(null,{status:204});
}});
async function driveWorker(){
  const status=await authority.control({type:'pa.status',instanceId,workspaceId},caller);
  if(!('execution' in status&&'epoch' in status))throw Error('Missing original control revision');
  const claim=await dispatch.claim({selection,dispatchId:17,epoch:status.epoch,claimVersion:0});
  if(claim.lease){
    const result=await dispatch.deliver(claim.lease,async()=>ok(null),async()=>{
      const sent=await fetch(new URL('/'+worker,endpoint.url),{method:'POST'});
      if(!sent.ok)throw Error('Unconfirmed effect');
      return ok({...query,nativeConversationId:71,nativeSubmissionId:81,status:'queued' as const,answer:null,reason:null});
    });
    if(result!=='linked')throw Error('No delivery receipt');
    return true;
  }
  return false;
}
let selectedInSession=false;
async function verifyRecovery(workId:number,attemptId:number,phase:number,selected:boolean){
  if(workId!==selection.workId||attemptId!==selection.attemptId||phase!==17||selected!==selectedInSession)
    throw Error('Unexpected checkpoint or selection');
  return db.transaction(async tx=>{
    const [receipt]=await tx`SELECT state,native_submission_id::int AS submission FROM pa.dispatches WHERE work_id=41 AND dispatch_id=17`;
    const [attempt]=await tx`SELECT facts FROM pa.attempts WHERE work_id=41 AND attempt_id=3`;
    const records=await tx<{id:number;disposition:string;facts:{waiting:boolean;unknown:boolean}}[]>
      `SELECT item_id::int AS id,disposition,facts FROM pa.items WHERE work_id=41 ORDER BY item_id`;
    const items=records.map(({id,disposition,facts})=>{
      let state='pending';
      if(disposition!=='unresolved')state='disposed';
      else if(facts.waiting)state='waiting';
      else if(facts.unknown)state='review';
      return {itemId:id,state,document:{id,version:'FP-'+String(id).padStart(3,'0')}};
    });
    const count=(state:string)=>items.filter(item=>item.state===state).length;
    return {items,dispatchState:receipt.state,linked:receipt.submission,checkpoint:attempt.facts,disposed:count('disposed'),waiting:count('waiting'),unknown:count('review'),
      eligible:count('pending'),first:items.find(item=>item.state==='pending')?.document.version,newEffects:effects.length};
  });
}
try{
  for await(const line of createInterface({input:process.stdin})){
    const command=JSON.parse(line);
    if(command.tick)console.log(JSON.stringify(await driveWorker()));
    else if(command.inspect)console.log(JSON.stringify(await verifyRecovery(command.workId,command.attemptId,command.phase,command.selected)));
    else{
      const reply=await authority.control(command,caller);
      if(command.type==='pa.continueSelected'&&'items' in reply)
        selectedInSession=reply.items.some(item=>item.workId===selection.workId&&item.state==='selected');
      console.log(JSON.stringify(reply));
    }
  }
}finally{endpoint.stop(true);await sql.close();}
