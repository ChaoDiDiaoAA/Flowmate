import {Database} from 'bun:sqlite';
import type {SQL} from 'bun';
import {isDeepStrictEqual} from 'node:util';
import {z} from 'zod';
import {authorityBinding,createAuthorityStore} from '../../packages/core/src/storage/self-hosted/authority-store.ts';

type Fact={facts:Record<string,unknown>};
const key=z.string().trim().min(1).max(256);
const id=z.number().int().safe().positive();
const link=z.object({workId:id,requestId:key,nativeSubmissionId:id,deliveryId:key});
const evidence=z.object({
  instanceId:z.string().uuid(),workspaceId:z.string().uuid(),source:z.literal('service'),
  writer:z.boolean(),dispatch:z.boolean(),enabled:z.boolean(),volume:key,runtimeId:key,
  writes:z.number().int().nonnegative().safe(),links:z.array(link),
});
type Snapshot=z.infer<typeof evidence>;
type Readers={
  inspect(endpoint:string):Promise<unknown>;
  compare(from:Snapshot,to:Snapshot):Promise<string[]>;
  /** Verify both the preserved delta and its reverse import against the same source revision. */
  reverse?(from:Snapshot,to:Snapshot):Promise<{savedThrough:number;importedThrough:number}>;
};

/** Read-only preflight. A positive result grants neither dispatch nor ownership of the Pi volume. */
export async function auditCutover(from:string,to:string,dryRun:true,readers:Readers){
  const missing=new Set<string>();
  let oldWriter=true;
  const result=()=>({missing:[...missing],oldWriter,allowSwitch:missing.size===0});
  if(dryRun!==true||!key.safeParse(from).success||!key.safeParse(to).success||from.trim()===to.trim()){
    missing.add('route');return result();
  }
  try{
    const raw=await readers.inspect(from);
    if(raw==='not-deployed'){missing.add('not-deployed');return result();}
    const old=evidence.safeParse(raw);
    if(!old.success){missing.add('unverified-source');return result();}
    oldWriter=old.data.writer;
    const next=evidence.safeParse(await readers.inspect(to));
    if(!next.success){missing.add('unverified-target');return result();}
    const a=old.data,b=next.data;
    if(a.writer||b.writer)missing.add('writer');
    if(a.dispatch||b.dispatch||a.enabled||b.enabled)missing.add('execution');
    if(a.workspaceId!==b.workspaceId||a.instanceId!==b.instanceId)missing.add('owner');
    if(a.volume!==b.volume||a.runtimeId!==b.runtimeId||a.runtimeId==='local')missing.add('volume');
    const sorted=(data:Snapshot)=>[...data.links].sort((x,y)=>x.workId-y.workId||x.nativeSubmissionId-y.nativeSubmissionId);
    if(!isDeepStrictEqual(sorted(a),sorted(b))||new Set(a.links.map(item=>item.deliveryId)).size!==a.links.length)
      missing.add('delivery');
    if(missing.size)return result();
    if(a.writes||b.writes){
      const delta=await readers.reverse?.(a,b);
      if(a.writes<b.writes||delta?.savedThrough!==a.writes||delta.importedThrough!==a.writes)missing.add('unverified-delta');
    }
    for(const mismatch of await readers.compare(a,b))missing.add(mismatch);
    const unchanged=async(route:string,value:Snapshot)=>isDeepStrictEqual(value,evidence.parse(await readers.inspect(route)));
    const finalSource=evidence.parse(await readers.inspect(from));
    oldWriter=finalSource.writer;
    if(!isDeepStrictEqual(a,finalSource)||!await unchanged(to,b))missing.add('changed-during-audit');
  }catch{missing.add('unreachable');}
  return result();
}

/** Compare an explicitly selected offline service copy with an RLS-scoped, read-only authority snapshot. */
export async function compareAuthorityCopy(sql:SQL,binding:typeof authorityBinding._input,file:string,snapshot:Snapshot){
  const {instanceId,workspaceId,scope}=authorityBinding.parse(binding);
  if(snapshot.instanceId!==instanceId||snapshot.workspaceId!==workspaceId)return ['owner'];
  await createAuthorityStore(sql,binding);
  const db=new Database(file,{readonly:true,create:false});
  const missing=new Set<string>();
  try{
    db.exec('BEGIN');
    if(db.query('PRAGMA foreign_key_check').get()||!db.query('SELECT 1 FROM schema_migrations WHERE version=30').get())return ['schema'];
    const works=db.query<{id:number},[]>('SELECT id FROM invoice_works ORDER BY id').all();
    if(!works.length)return ['empty-source'];
    const phases=db.query<{work_id:number;request_id:string;native_submission_id:number;durable_runtime_id:string},[]>(
      'SELECT work_id,request_id,native_submission_id,durable_runtime_id FROM invoice_work_phases WHERE native_submission_id IS NOT NULL').all();
    if(phases.length!==snapshot.links.length||phases.some(row=>row.durable_runtime_id!==snapshot.runtimeId||
      !snapshot.links.some(item=>item.workId===row.work_id&&item.requestId===row.request_id&&item.nativeSubmissionId===row.native_submission_id)))
      missing.add('native-submission');
    if(db.query("SELECT 1 FROM invoice_work_attempts WHERE stopped_at IS NULL LIMIT 1").get())missing.add('old-attempt');
    await sql.begin(async tx=>{
      await tx`SET TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY`;
      await tx`SELECT set_config('pa.instance',${instanceId},true),set_config('pa.workspace',${workspaceId},true)`;
      const current=await tx<{work_id:string}[]>`SELECT work_id FROM pa.works ORDER BY work_id`;
      if(!isDeepStrictEqual(works.map(row=>row.id),current.map(row=>Number(row.work_id))))missing.add('works');
      for(const {id:work} of works){
        const row=db.query('SELECT * FROM invoice_works WHERE id=?').get(work);
        const [target]=await tx`SELECT revision,status,facts FROM pa.works WHERE work_id=${work} AND org_id=${scope.orgId} AND user_id=${scope.userId}`;
        const service=db.query(`SELECT s.id FROM sessions s JOIN invoice_works w ON w.session_id=s.id
          WHERE w.id=? AND s.cloud_workspace_id=? AND s.durable_runtime_id=? AND s.durable_runtime_id!='local'`)
          .get(work,workspaceId,snapshot.runtimeId);
        if(!service||!target||!isDeepStrictEqual(row,target.facts)||target.status!==target.facts.status||Number(target.revision)!==target.facts.revision)missing.add('work');
        const read=(query:string)=>db.query<Record<string,unknown>,[number]>(query).all(work);
        const compare=(table:string,source:unknown[],destination:unknown[])=>{
          if(!isDeepStrictEqual(source,destination))missing.add(table);
        };
        const tables=[
          ['items','invoice_work_items','id','item_id'],
          ['todos','invoice_work_todos','id','todo_id'],
          ['attempts','invoice_work_attempts','id','attempt_id'],
          ['model_bindings','invoice_work_model_bindings','model_id','model_id'],
          ['inputs','invoice_work_inputs','request_id','request_id'],
        ] as const;
        for(const [table,legacy,order,sort] of tables){
          const saved=await tx.unsafe<(Fact&{original:string})[]>('SELECT facts,'+sort+'::text AS original FROM pa.'+table+' WHERE work_id=$1 ORDER BY '+sort,[work]);
          if(saved.some(record=>record.original!==String(record.facts[order])))missing.add(table);
          compare(table,read('SELECT * FROM '+legacy+' WHERE work_id=? ORDER BY '+order),saved.map(record=>record.facts));
        }
        const grants=await tx<Fact[]>`SELECT facts FROM pa.memory_grants WHERE work_id=${work} ORDER BY entry_id`;
        compare('grants',read("SELECT * FROM memory_grants WHERE scope_kind='work' AND scope_id=CAST(? AS TEXT) ORDER BY entry_id"),
          grants.map(row=>row.facts));
        const candidates=await tx<(Fact&{sequence:string})[]>`SELECT facts,sequence FROM pa.candidates WHERE work_id=${work} ORDER BY candidate_id`;
        const accepted=read(`SELECT c.*,i.id AS item_id FROM invoice_candidates c JOIN invoice_work_items i
          ON i.candidate_id=c.id AND i.candidate_sequence=c.sequence WHERE i.work_id=? ORDER BY c.id`);
        compare('candidates',accepted,candidates.map(row=>row.facts));
        if(candidates.some(row=>Number(row.sequence)!==row.facts.sequence))missing.add('sequence');
        const events=await tx<Fact[]>`SELECT facts FROM pa.business_events WHERE work_id=${work} ORDER BY original_id`;
        compare('events',read(`SELECT e.*,i.id AS item_id FROM business_events e JOIN jobs j ON j.id=e.job_id
          JOIN invoice_work_items i ON i.job_id=j.id WHERE i.work_id=? AND json_extract(j.input_json,'$.version')=2
          AND json_extract(j.input_json,'$.workId')=i.work_id AND json_extract(j.input_json,'$.itemId')=i.id ORDER BY e.id`),
          events.map(row=>row.facts));
        const original=read(`SELECT d.*,a.relative_path,a.bytes FROM documents d JOIN artifacts a ON a.id=d.original_artifact_id
          JOIN invoice_work_items i ON i.document_id=d.id AND i.document_version=d.version WHERE i.work_id=? ORDER BY d.id`);
        const files=await tx<(Fact&{document_id:string;version:string})[]>`SELECT facts,document_id,version FROM pa.source_files WHERE work_id=${work} ORDER BY document_id`;
        if(files.some(f=>Number(f.document_id)!==f.facts.id||f.version!==f.facts.version)||
          original.length!==read('SELECT id FROM invoice_work_items WHERE work_id=?').length)missing.add('files');
        compare('files',original,files.map(file=>file.facts));
        const stops=await tx<{attempt_id:string;request_id:string;receipt:unknown}[]>`SELECT attempt_id,request_id,receipt FROM pa.stop_requests WHERE work_id=${work} ORDER BY attempt_id,request_id`;
        compare('stops',read('SELECT attempt_id,request_id,receipt_json FROM invoice_work_attempt_stop_requests WHERE work_id=? ORDER BY attempt_id,request_id')
          .map(item=>[item.attempt_id,item.request_id,JSON.parse(String(item.receipt_json))]),
          stops.map(item=>[Number(item.attempt_id),item.request_id,item.receipt]));
        const receipts=await tx<{request_id:string;request:unknown;receipt:{receipt:string}}[]>`SELECT request_id,request,receipt FROM pa.operations WHERE work_id=${work} ORDER BY request_id`;
        compare('operations',read('SELECT request_id,request_json,receipt_json FROM invoice_work_operations WHERE work_id=? ORDER BY request_id')
          .map(item=>[item.request_id,JSON.parse(String(item.request_json)),item.receipt_json]),
          receipts.map(item=>[item.request_id,item.request,item.receipt.receipt]));
      }
    });
    return [...missing];
  }finally{db.close();}
}
