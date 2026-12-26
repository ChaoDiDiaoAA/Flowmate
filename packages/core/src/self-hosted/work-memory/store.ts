import type {SQL,TransactionSQL} from 'bun';
import {randomUUID} from 'node:crypto';
import type {Principal} from '@flowmate/contracts';
import {workConsent,workEntry,type WorkChange,type WorkEntry} from '../../../../contracts/src/work-memory.ts';
import {createAuthorityStore,authorityBinding} from '../../storage/self-hosted/authority-store.ts';
import type {createOpenVikingService} from '../../openviking/service.ts';
import {hasCredentialMarker} from '../../openviking/privacy.ts';

export async function migrateWorkMemory(sql:SQL,database:string){
  if(!/^flowmate_pa(?:_test_[a-f0-9]{12})?$/.test(database))throw Error('invalid_database');
  await sql.begin(async tx=>{
    const [role]=await tx`SELECT current_database() AS db,current_user AS login`;
    if(role.db!==database||role.login!==database+'_migrator')throw Error('migration_role_required');
    await tx.unsafe('SET LOCAL ROLE '+database+'_owner');
    await tx`CREATE TABLE pa.work_preferences(
      instance_id uuid NOT NULL,workspace_id uuid NOT NULL,work_id bigint NOT NULL,item_id bigint NOT NULL,
      phase_id bigint NOT NULL,document_id bigint NOT NULL,version text NOT NULL,
      memory_id bigint GENERATED ALWAYS AS IDENTITY,scope text NOT NULL CHECK(scope IN ('work','location')),
      backend text NOT NULL,account text NOT NULL,owner_id text NOT NULL,org_id text NOT NULL,
      operation_id uuid NOT NULL,consent text,rev bigint NOT NULL DEFAULT 1,
      state text NOT NULL CHECK(state IN ('pending','saved','removing','forgotten')),
      PRIMARY KEY(instance_id,workspace_id,memory_id),UNIQUE(operation_id),
      FOREIGN KEY(instance_id,workspace_id,work_id,item_id) REFERENCES pa.items)`;
    await tx`CREATE TABLE pa.work_recall(
      instance_id uuid NOT NULL,workspace_id uuid NOT NULL,work_id bigint NOT NULL,
      allow_recall boolean NOT NULL,rev bigint NOT NULL,
      PRIMARY KEY(instance_id,workspace_id,work_id),FOREIGN KEY(instance_id,workspace_id,work_id) REFERENCES pa.works)`;
    for(const table of ['work_preferences','work_recall']){
      await tx.unsafe('ALTER TABLE pa.'+table+' ENABLE ROW LEVEL SECURITY');
      await tx.unsafe(`CREATE POLICY original_location ON pa.${table} TO ${database}_app
        USING(instance_id=current_setting('pa.instance',true)::uuid AND workspace_id=current_setting('pa.workspace',true)::uuid)`);
    }
    await tx.unsafe(`GRANT SELECT,INSERT,UPDATE(state,rev,consent) ON pa.work_preferences TO ${database}_app`);
    await tx.unsafe(`GRANT SELECT,INSERT,UPDATE(allow_recall,rev) ON pa.work_recall TO ${database}_app`);
  });
}

type Options=typeof authorityBinding._input & {sql:SQL;backend:string;account:string;
  remote:ReturnType<typeof createOpenVikingService>;
  /** Read only the original Authority phase in this volume. Match the invoice and its version. */
  authorizedPhase(work:number,item:number,phase:number,document:number,version:string):Promise<boolean>;
};
// Work preferences are explicit notes. Platform identifiers, decisions and attachments stay in their source systems.
function restricted(text:string){
  return hasCredentialMarker(text)||/(?:审批意见|审批模板|敏感附件|附件地址|令牌|approval[_ -]?(?:code|comment)|process[_ -]?code|access[_ -]?token|app[_ -]?secret|data:[^,]+;base64,)/iu.test(text);
}
const deny=():never=>{throw Error('scope_denied');};
export async function openWorkMemory(options:Options){
  const {instanceId,workspaceId,scope,sql,backend,account,remote,authorizedPhase}=options;
  await createAuthorityStore(sql,{instanceId,workspaceId,scope});
  if(!backend||!/^[a-z0-9_-][a-z0-9._-]*$/i.test(account))return deny();
  const uri=(operation:string)=>'viking://user/'+account+'/memories/work-'+operation+'.md';
  async function scoped<T>(actor:Principal,work:number,write:boolean,run:(tx:TransactionSQL,revision:number)=>Promise<T>){
    if(actor.orgId!==scope.orgId||actor.userId!==scope.userId||!actor.roles.length)return deny();
    return sql.begin(async tx=>{
      await tx`SELECT set_config('pa.instance',${instanceId},true),set_config('pa.workspace',${workspaceId},true)`;
      const [row]=await tx`SELECT revision FROM pa.works WHERE work_id=${work} AND org_id=${actor.orgId} AND user_id=${actor.userId}
        ${write?tx`FOR UPDATE`:tx`FOR SHARE`}`;
      if(!row)return deny();
      return run(tx,Number(row.revision));
    });
  }
  async function policy(tx:TransactionSQL,work:number){
    const [row]=await tx`SELECT allow_recall,rev FROM pa.work_recall WHERE work_id=${work}`;
    return {allowRecall:row?.allow_recall??true,rev:Number(row?.rev??1)};
  }
  async function phase(tx:TransactionSQL,work:number,item:number,phaseId:number){
    const [source]=await tx`SELECT f.document_id,f.version FROM pa.works w JOIN pa.items i USING(instance_id,workspace_id,work_id)
      JOIN pa.source_files f USING(instance_id,workspace_id,work_id)
      WHERE w.work_id=${work} AND i.item_id=${item} AND w.user_id=${scope.userId} AND w.org_id=${scope.orgId}
        AND f.document_id::text=i.facts->>'document_id' AND f.version=i.facts->>'document_version'`;
    if(!source||!await authorizedPhase(work,item,phaseId,Number(source.document_id),source.version))return null;
    return source;
  }
  async function entries(actor:Principal,work:number,before:number){
    return scoped(actor,work,false,async tx=>{
      if(!(await policy(tx,work)).allowRecall)return [];
      const rows=await tx`SELECT p.* FROM pa.work_preferences p LEFT JOIN pa.work_recall r USING(instance_id,workspace_id,work_id)
        WHERE p.backend=${backend} AND p.account=${account} AND p.owner_id=${actor.userId} AND p.org_id=${actor.orgId}
        AND p.state='saved' AND p.memory_id<${before} AND (p.work_id=${work} OR p.scope='location')
        AND coalesce(r.allow_recall,true) ORDER BY p.memory_id DESC`;
      const allowed=[];
      for(const row of rows){
        const source=await phase(tx,Number(row.work_id),Number(row.item_id),Number(row.phase_id));
        if(source&&source.version===row.version&&source.document_id===row.document_id)allowed.push(row);
      }
      return allowed;
    });
  }
  async function list(actor:Principal,work:number,query:string,limit=20,before=Number.MAX_SAFE_INTEGER){
    if(!Number.isSafeInteger(limit)||limit<1||limit>100)throw Error('invalid_input');
    const rows=await entries(actor,work,before);
    const items:WorkEntry[]=[];
    for(const row of rows){
      if(!row.consent?.includes(query)||restricted(row.consent))continue;
      const value=await remote.readMemoryItem(uri(row.operation_id));
      if(!value.ok)throw Error('unavailable');
      if(value.data!==row.consent)continue;
      items.push(workEntry.parse({memoryId:Number(row.memory_id),workId:Number(row.work_id),phaseId:Number(row.phase_id),
        itemId:Number(row.item_id),scope:row.scope,text:value.data,rev:Number(row.rev)}));
      if(items.length>limit)break;
    }
    const live=await entries(actor,work,before);
    const visible=items.filter(item=>live.some(row=>Number(row.memory_id)===item.memoryId&&Number(row.rev)===item.rev));
    return {items:visible.slice(0,limit),before:visible.length>limit?visible[limit-1]!.memoryId:null};
  }

  async function reconcile(actor:Principal,work:number,operation:string){
    const row=await scoped(actor,work,false,async tx=>{
      const [saved]=await tx`SELECT p.* FROM pa.operations o JOIN pa.work_preferences p USING(instance_id,workspace_id,work_id)
        WHERE o.work_id=${work} AND o.receipt->>'receipt'=${operation} AND o.request->>'kind' IN ('remember','forget')
          AND p.memory_id::text=o.request->>'memoryId' AND p.owner_id=${actor.userId} AND p.org_id=${actor.orgId}
          AND p.backend=${backend} AND p.account=${account}`;
      if(!saved)return deny();
      const original=await phase(tx,work,Number(saved.item_id),Number(saved.phase_id));
      if(!original||original.document_id!==saved.document_id||original.version!==saved.version)return deny();
      return saved;
    });
    if(row.state==='saved'||row.state==='forgotten')return row.state;
    const address=uri(row.operation_id);
    const removing=row.state==='removing';
    if(removing){
      if(!await remote.memoryItemAbsent(address))return 'pending';
    }else{
      const original=await remote.readMemoryItem(address);
      if(!original.ok||original.data!==row.consent)return 'pending';
    }
    return scoped(actor,work,true,async tx=>{
      const source=await phase(tx,work,Number(row.item_id),Number(row.phase_id));
      if(!source||source.version!==row.version||source.document_id!==row.document_id)return deny();
      const next=removing?'forgotten':'saved';
      const [changed]=await tx`UPDATE pa.work_preferences SET state=${next}
        WHERE memory_id=${row.memory_id} AND work_id=${work} AND state=${row.state} RETURNING state`;
      return changed?.state??'pending';
    });
  }
  async function change(actor:Principal,work:number,key:string,expected:number,change:WorkChange){
    const intent=JSON.stringify({expected,...(change.kind==='remember'?
      {kind:change.kind,phase:change.input.phaseId,item:change.input.itemId,scope:change.input.scope} :change)});
    const action=await scoped(actor,work,true,async(tx,revision)=>{
      const [prior]=await tx`SELECT request,receipt FROM pa.operations WHERE work_id=${work} AND request_id=${key}`;
      if(prior){
        if(prior.request.intent!==intent||prior.request.backend!==backend||prior.request.account!==account)throw Error('request_conflict');
        if(change.kind!=='policy'){
          const [entry]=await tx`SELECT * FROM pa.work_preferences WHERE work_id=${work} AND memory_id=${prior.request.memoryId}
            AND owner_id=${actor.userId} AND org_id=${actor.orgId}`;
          if(!entry||!await phase(tx,work,Number(entry.item_id),Number(entry.phase_id)))return deny();
          if(change.kind==='remember'&&entry.consent!==change.input.text)throw Error('request_conflict');
        }
        return {operationId:prior.receipt.receipt as string,rev:Number(prior.receipt.revision),fresh:false,address:'',approved:''};
      }
      // A new default must never redirect a previously bound Work to another account.
      const [original]=await tx`SELECT backend,account FROM pa.work_preferences WHERE work_id=${work} ORDER BY memory_id LIMIT 1`;
      if(original&&(original.backend!==backend||original.account!==account))return deny();
      const operationId=randomUUID();
      const rev=expected+1;
      let memoryId:number|null=null,address='',approved='';
      if(change.kind==='policy'){
        if((await policy(tx,work)).rev!==expected)throw Error('stale_revision');
        await tx`INSERT INTO pa.work_recall VALUES(${instanceId},${workspaceId},${work},${change.allowRecall},${rev})
          ON CONFLICT(instance_id,workspace_id,work_id) DO UPDATE SET allow_recall=excluded.allow_recall,rev=excluded.rev`;
      }else if(change.kind==='remember'){
        const input=workConsent.parse(change.input);
        if(restricted(input.text))throw Error('invalid_input');
        const source=await phase(tx,work,input.itemId,input.phaseId);
        if(!source)return deny();
        if(revision!==expected)throw Error('stale_revision');
        const [saved]=await tx`INSERT INTO pa.work_preferences(instance_id,workspace_id,work_id,item_id,phase_id,document_id,
          version,scope,backend,account,owner_id,org_id,operation_id,consent,state)
          VALUES(${instanceId},${workspaceId},${work},${input.itemId},${input.phaseId},${source.document_id},
            ${source.version},${input.scope},${backend},${account},${actor.userId},${actor.orgId},${operationId},${input.text},'pending')
          RETURNING memory_id`;
        memoryId=Number(saved.memory_id);address=uri(operationId);
        await tx`UPDATE pa.works SET revision=revision+1 WHERE work_id=${work}`;
      }else{
        const [row]=await tx`SELECT * FROM pa.work_preferences WHERE memory_id=${change.memoryId} AND work_id=${work}
          AND backend=${backend} AND account=${account} AND owner_id=${actor.userId} AND org_id=${actor.orgId}`;
        if(!row)return deny();
        const bound=await phase(tx,work,Number(row.item_id),Number(row.phase_id));
        if(!bound||bound.document_id!==row.document_id||bound.version!==row.version)return deny();
        if(Number(row.rev)!==expected||row.state!=='saved')throw Error('stale_revision');
        memoryId=change.memoryId;address=uri(row.operation_id);approved=row.consent;
        await tx`UPDATE pa.work_preferences SET state='removing',consent=NULL,rev=rev+1 WHERE memory_id=${memoryId}`;
      }
      const request={intent,kind:change.kind,memoryId,backend,account};
      await tx`INSERT INTO pa.operations VALUES(${instanceId},${workspaceId},${work},${key},
        ${JSON.stringify(request)}::text::jsonb,${JSON.stringify({revision:rev,receipt:operationId})}::text::jsonb)`;
      return {operationId,rev,fresh:true,address,approved};
    });
    if(action.fresh&&change.kind!=='policy'){
      // Commit the original key before crossing the service boundary. Replays never send a second mutation.
      if(change.kind==='forget'){
        const previous=await remote.readMemoryItem(action.address);
        if(!previous.ok||previous.data!==action.approved)return {operationId:action.operationId};
      }
      const response=change.kind==='remember'?await remote.createMemoryItem(action.address,change.input.text)
        :await remote.removeMemoryItem(action.address);
      if(response.ok)await reconcile(actor,work,action.operationId);
    }
    return change.kind==='policy'?{rev:action.rev}:{operationId:action.operationId};
  }
  return {change,list,reconcile,policy:(actor:Principal,work:number)=>scoped(actor,work,false,tx=>policy(tx,work))};
}

/** Use the original Authority volume. Neither a browser nor a directory name can establish phase ownership. */
export function phaseReader(database:Pick<import('../../storage/database.ts').DbHandle,'read'>,workspace:string,runtime:string){
  return (work:number,item:number,phase:number,document:number,version:string)=>database.read(({db})=>
    !!db.query(`SELECT 1 FROM invoice_work_phases p JOIN invoice_work_items i ON p.item_id=i.id AND p.work_id=i.work_id
      JOIN invoice_works w ON w.id=p.work_id JOIN sessions s ON s.id=w.session_id
      JOIN documents d ON d.id=i.document_id AND d.version=i.document_version
      WHERE s.cloud_workspace_id=? AND s.durable_runtime_id=? AND s.hidden_at IS NULL
        AND p.work_id=? AND p.item_id=? AND p.id=? AND d.id=? AND d.version=? AND d.hidden_at IS NULL
        AND d.status='available' AND coalesce(json_extract(s.metadata_json,'$.delete_pending'),0)=0`)
      .get(workspace,runtime,work,item,phase,document,version));
}
