import {z} from 'zod';
import {ExportInvoiceCandidateRequestSchema,OperationKey,type InvoiceExportReference,type Principal} from '@flowmate/contracts';
import type {DbHandle,SqlDatabaseStore} from '../../../../packages/core/src/storage/database.ts';
import type {InvoiceEditService} from '../../../../packages/core/src/invoice-edit/service.ts';
import type {FileStore} from '../../../../packages/core/src/storage/file-store.ts';
import {failure,type OperationReader} from '../dispatch.ts';

type Options={
  database:Pick<DbHandle,'read'>;
  files:Pick<FileStore,'readInvoiceExport'>;
  edits:Pick<InvoiceEditService,'export'>;
  /** Recheck current membership and candidate-level grants inside this read. */
  candidates(store:SqlDatabaseStore,user:Principal,action:'export'|'download'):readonly number[];
};
const body=z.object({format:ExportInvoiceCandidateRequestSchema.shape.format}).strict();
const media={json:'application/json',csv:'text/csv',markdown:'text/markdown'};
const missing=()=>failure(404,'not_found');
const invalid=()=>failure(422,'input_invalid');
const reply=(data:unknown,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
const operation=(user:Principal,key:string)=>JSON.stringify([user.orgId,user.userId,key]);
const artifact=({artifactId,candidateId,format,bytes,createdAt}:InvoiceExportReference)=>({artifactId,candidateId,format,bytes,createdAt});

type RecordKey={operationRef:string;candidateId:number;format:InvoiceExportReference['format']};
function accepted(store:SqlDatabaseStore,key:RecordKey){
  const result=store.candidates.findExport(key);
  return result.ok?result.data:null;
}

/** Exports remain owned by the original store. A download never generates or publishes a new copy. */
export function createResults({database,files,edits,candidates}:Options){
  const pages=new Map<string,{owner:string;before:number}>();
  const operations:OperationReader={
    async lookupOperation(user,key){
      if(!user.roles.includes('finance')||!OperationKey.safeParse(key).success)return null;
      return database.read(store=>{
        const row=store.db.query<RecordKey,[string]>(`SELECT operation_ref operationRef,candidate_id candidateId,
          json_extract(safe_summary,'$.format') format FROM business_events
          WHERE type='candidate_exported' AND result='succeeded' AND operation_ref=?`).get(operation(user,key));
        if(!row||!candidates(store,user,'export').includes(row.candidateId))return null;
        const item=accepted(store,row);
        if(!item)return null;
        return {orgId:user.orgId,userId:user.userId,sequence:1,operation:{requestId:key,
          operationId:String(item.artifactId),resourceId:String(item.candidateId),state:'committed',code:null}};
      });
    },
    async waitForChange(){},
  };
  function read(store:SqlDatabaseStore,key:RecordKey){
    const ref=accepted(store,key);
    if(!ref)return null;
    const expected=store.contents.read({ownerKind:'invoice-export',ownerId:String(ref.candidateId),relativePath:ref.relativePath});
    if(!expected)return null;
    const saved=files.readInvoiceExport(ref,expected);
    if(!saved.ok || saved.data.byteLength!==ref.bytes)return null;
    return {ref,bytes:saved.data};
  }
  async function route(request:Request,user:Principal){
    const url=new URL(request.url),q=url.searchParams;
    const issue=/^\/api\/v1\/candidates\/([1-9]\d*)\/exports$/.exec(url.pathname);
    try{
      if(issue){
        if(request.method!=='POST'||!user.roles.includes('finance'))return missing();
        const candidateId=Number(issue[1]),key=OperationKey.safeParse(request.headers.get('Idempotency-Key'));
        if(q.size||!Number.isSafeInteger(candidateId)||!key.success||request.headers.get('content-type')?.split(';')[0]!=='application/json')return invalid();
        const parsed=body.safeParse(await request.json().catch(()=>null));
        const operationRef=operation(user,key.data);
        if(!parsed.success||operationRef.length>256)return invalid();
        const eligible=()=>database.read(store=>candidates(store,user,'export').includes(candidateId)&&store.candidates.readAccepted(candidateId).ok);
        if(!await eligible())return missing();
        const result=await edits.export({operationRef,candidateId,format:parsed.data.format});
        if(!result.ok)return result.error.code==='state_conflict'?failure(409,'intent_conflict'):failure(503,'effect_unknown');
        if(!await eligible())return missing();
        return reply(artifact(result.data),201);
      }
      const content=/^\/api\/v1\/me\/results\/([1-9]\d*)\/content$/.exec(url.pathname);
      if(request.method!=='GET'||!user.roles.some(role=>role==='applicant'||role==='finance'))return missing();
      if(content){
        const artifactId=Number(content[1]),id=q.get('candidateId')??'',candidateId=Number(id);
        if(q.size!==1 || !/^[1-9]\d*$/.test(id)||!Number.isSafeInteger(artifactId)||!Number.isSafeInteger(candidateId))return invalid();
        return await database.read(store=>{
          if(!candidates(store,user,'download').includes(candidateId))return missing();
          const row=store.db.query<RecordKey,[number,number]>(`SELECT operation_ref operationRef,candidate_id candidateId,
            json_extract(safe_summary,'$.format') format FROM business_events WHERE type='candidate_exported'
            AND result='succeeded' AND artifact_id=? AND candidate_id=? ORDER BY id DESC LIMIT 1`).get(artifactId,candidateId);
          const file=row&&read(store,row);
          if(!file||file.ref.artifactId!==artifactId||!candidates(store,user,'download').includes(candidateId))return missing();
          const format=file.ref.format;
          return new Response(Buffer.from(file.bytes),{headers:{'Content-Type':media[format]+'; charset=utf-8',
            'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Content-Length':String(file.ref.bytes),
            'Content-Disposition':'attachment; filename="invoice-'+candidateId+'.'+(format==='markdown'?'md':format)+'"'}});
        });
      }
      if(url.pathname!=='/api/v1/me/results')return missing();
      const owner=JSON.stringify([user.orgId,user.userId]),cursor=q.get('cursor'),limit=q.get('limit')??'20';
      const page=cursor===null?undefined:pages.get(cursor);
      if(!/^[1-9]\d*$/.test(limit)||Number(limit)>100||cursor!==null&&page?.owner!==owner||
        [...q.keys()].some(k=>!['limit','cursor'].includes(k)||q.getAll(k).length!==1))return invalid();
      return await database.read(store=>{
        const granted=candidates(store,user,'download');
        if(!granted.length)return missing();
        const rows=store.db.query<RecordKey,[string,number,number]>(`SELECT e.operation_ref operationRef,e.candidate_id candidateId,
          json_extract(e.safe_summary,'$.format') format FROM business_events e JOIN jobs j ON j.id=e.job_id
          WHERE e.type='candidate_exported' AND e.result='succeeded' AND j.accepted_candidate_id=e.candidate_id
          AND e.candidate_id IN (SELECT value FROM json_each(?)) AND e.artifact_id<?
          AND e.id=(SELECT max(x.id) FROM business_events x WHERE x.artifact_id=e.artifact_id
            AND x.type='candidate_exported' AND x.result='succeeded')
          ORDER BY e.artifact_id DESC LIMIT ?`).all(JSON.stringify(granted),page?.before??Number.MAX_SAFE_INTEGER,Number(limit)+1);
        const items=[];
        let next:string|null=null;
        for(const row of rows.slice(0,Number(limit))){
          const found=read(store,row);
          if(found)items.push(artifact(found.ref));
        }
        if(rows.length>Number(limit)){
          const last=accepted(store,rows[Number(limit)-1]!);
          if(last){
            next=crypto.randomUUID();
            if(pages.size>=512)pages.delete(pages.keys().next().value!);
            pages.set(next,{owner,before:last.artifactId});
          }
        }
        return reply({items,next});
      });
    }catch{return failure(503,'unavailable');}
  }
  return {route,operations};
}
