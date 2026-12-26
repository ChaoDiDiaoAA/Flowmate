import { realpathSync } from 'node:fs';
import { isAbsolute, relative, sep } from 'node:path';
import { z } from 'zod';
import { ToolCallSnapshotSchema } from '../../../../packages/contracts/src/tool-evidence.ts';
import { CandidateReceiptSchema, OperationKey, ResourceIdSchema, resourceRefKey, type Application, type Principal,
  type PromptInputRequest, type ResourceRef } from '@flowmate/contracts';
import type { DbHandle } from '../../../../packages/core/src/storage/database.ts';
import { skillSamples, skillTrialCatalog } from '../../../../packages/core/src/skill-hub/router.ts';
import { failure, type OperationReader } from '../dispatch.ts';

type Sample=keyof typeof skillSamples;
type Room={
  app:Pick<Application,'listResources'|'submitInput'|'queryRun'|'queryRunResources'|'listRunToolCalls'|'queryRunToolEvidence'>;
  root:string; productionRoot:string;
  receipts:Pick<DbHandle,'read'|'transaction'>;
  permits(user:Principal,ref:ResourceRef):boolean;
  /** Select synthetic materials and an isolated session. Never return a production workspace. */
  prepare(sample:Sample,ref:ResourceRef):Promise<Pick<PromptInputRequest,'sessionId'|'clientSequence'|'config'|'workspace'|'research'>>;
};
const trial=z.object({version:ResourceIdSchema,sample:z.string().regex(/^S(?:5[7-9]|6[0-9]|7[0-3])$/),
  input:z.string().refine(s=>s.trim().length>0 && Buffer.byteLength(s)<=65000)}).strict();
const original=z.object({sessionId:z.number().int().positive(),runId:z.number().int().positive(),skillId:ResourceIdSchema,
  version:ResourceIdSchema,requestId:OperationKey});
const missing=()=>failure(404,'not_found');
const invalid=()=>failure(422,'input_invalid');
const reply=(body:unknown,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'no-store'}});
const target=(actor:Principal,path:string)=>({ownerKind:'skill-trial',ownerId:JSON.stringify([actor.orgId,actor.userId]),relativePath:path});
const refOf=(id:string,version:string):ResourceRef=>({kind:'skill',id,version});
const outside=(a:string,b:string)=>{
  const segment=relative(a,b);
  return isAbsolute(segment) || segment==='..' || segment.startsWith('..'+sep);
};

/** Mount for a single terminal. The host binds its application, catalog and receipts to the same trial root. */
export function createSkillTrials(room:Room,terminal:'desktop'|'business'|'mobile') {
  const root=realpathSync(room.root),production=realpathSync(room.productionRoot);
  if(!outside(root,production) || !outside(production,root)) throw Error('trial_root_required');
  const cursors=new Map<string,{actor:string;after:string}>();
  const allowed=(actor:Principal,ref:ResourceRef)=>room.permits(actor,ref) &&
    (terminal!=='mobile' || ref.id===skillSamples.S58 || ref.id===skillSamples.S64);
  const order=(row:{skillId:string;version:string})=>JSON.stringify([row.skillId,row.version]);
  async function lookup(user:Principal,path:string){
    const raw=await room.receipts.read(store=>store.contents.read(target(user,path)));
    if(!raw) return null;
    const saved=original.parse(JSON.parse(Buffer.from(raw).toString()));
    return allowed(user,refOf(saved.skillId,saved.version))?saved:null;
  }
  const operations:OperationReader={
    async lookupOperation(user,key){
      if(!OperationKey.safeParse(key).success) return null;
      const saved=await lookup(user,'requests/'+encodeURIComponent(key));
      if(!saved || saved.requestId!==key) return null;
      return {orgId:user.orgId,userId:user.userId,sequence:1,operation:{state:'committed',
        operationId:String(saved.runId),resourceId:saved.skillId,requestId:key,code:null}};
    },
    async waitForChange(){},
  };
  async function read(user:Principal,skillId:string,runId:number){
    const saved=await lookup(user,'runs/'+runId);
    if(!saved || saved.skillId!==skillId || saved.runId!==runId) return missing();
    const {sessionId}=saved;
    const run=await room.app.queryRun(runId);
    if(!run.ok || run.data.sessionId!==sessionId || run.data.kind!=='agent') return missing();
    const resource=await room.app.queryRunResources({sessionId,runId});
    const ref=refOf(skillId,saved.version);
    if(!resource.ok || !resource.data.frozen?.discoveredSkills.some(item=>resourceRefKey(item)===resourceRefKey(ref))) return missing();
    const page=await room.app.listRunToolCalls({runId,sessionId,limit:100});
    if(!page.ok || page.data.nextBeforeId!==null) return failure(503,'unavailable');
    const calls=await Promise.all(page.data.items.map(async item=>{
      let state='running';
      if(item.status==='succeeded') state='done';
      if(item.status==='failed'||item.status==='cancelled') state='failed';
      const elapsedMs=item.endedAt && item.startedAt ? Math.max(0,Date.parse(item.endedAt)-Date.parse(item.startedAt)) : null;
      let input:string|null=null;
      let output=item.committedCandidateId ? JSON.stringify({candidateId:item.committedCandidateId}) : item.errorCode;
      // Only expose scoped numeric calculations and evidence from the synthetic invoice.
      if(state==='done' && ['calculate_invoice_amounts','read_invoice_evidence','read_invoice_document','save_invoice_candidate'].includes(item.toolName)){
        const detail=await room.app.queryRunToolEvidence({sessionId,runId,toolCallId:item.toolCallId,limit:32768});
        if(detail.ok && detail.data.nextOffset===null){
          const actual=ToolCallSnapshotSchema.parse(JSON.parse(detail.data.chunk));
          if(actual.runId===runId && actual.sessionId===sessionId && actual.toolCallId===item.toolCallId &&
            actual.toolName===item.toolName && actual.result?.status==='succeeded'){
            if(item.toolName==='save_invoice_candidate'){
              const saved=CandidateReceiptSchema.parse(actual.result.data);
              if(item.committedCandidateId!==saved.candidateId) throw Error('candidate_receipt_mismatch');
              output=JSON.stringify({candidateId:saved.candidateId,sequence:saved.sequence});
            }else{
              input=JSON.stringify(actual.args.final);
              output=JSON.stringify(actual.result.data);
            }
          }
        }
      }
      return {callId:String(item.toolCallId),tool:item.toolName,state,elapsedMs,input,output};
    }));
    if(!allowed(user,ref)) return missing();
    let state='running';
    if(run.data.status==='completed') state='done';
    if(run.data.status==='failed'||run.data.status==='cancelled') state='failed';
    const text=run.data.output?.text;
    return reply({state,calls,output:state==='done' && typeof text==='string'?text:null});
  }
  async function route(request:Request,user:Principal){
    const {pathname,searchParams:q}=new URL(request.url);
    const path=/^\/api\/v1\/skills(?:\/([a-zA-Z0-9._-]+)\/trials(?:\/([1-9]\d*))?)?$/.exec(pathname);
    if(!path) return missing();
    try{
      if(path[2]) {
        if(request.method!=='GET'||q.size||!Number.isSafeInteger(Number(path[2]))) return missing();
        return await read(user,path[1]!,Number(path[2]));
      }
      const catalog=await room.app.listResources();
      if(!catalog.ok) return failure(503,'unavailable');
      const rows=skillTrialCatalog(catalog.data.items.filter(item=>item.ref.kind==='skill' && allowed(user,item.ref)));
      if(!path[1]){
        if(request.method!=='GET' || !rows.length) return missing();
        const limit=q.get('limit')??'20',key=q.get('cursor');
        const actor=JSON.stringify([user.orgId,user.userId]),page=key===null?undefined:cursors.get(key);
        if(!/^[1-9]\d*$/.test(limit)||Number(limit)>100||key!==null&&page?.actor!==actor ||
          [...q.keys()].some(k=>!['limit','cursor'].includes(k)||q.getAll(k).length!==1)) return invalid();
        const remaining=rows.sort((a,b)=>order(a)<order(b)?1:-1).filter(r=>!page||order(r)<page.after);
        const items=remaining.slice(0,Number(limit));
        let next:string|null=null;
        if(remaining.length>items.length){
          next=crypto.randomUUID();
          if(cursors.size>=512) cursors.delete(cursors.keys().next().value!);
          cursors.set(next,{actor,after:order(items.at(-1)!)});
        }
        return reply({items,next});
      }
      if(request.method!=='POST'||q.size) return missing();
      if(request.headers.get('content-type')?.split(';')[0]!=='application/json') return invalid();
      const body=trial.safeParse(await request.json().catch(()=>null));
      const key=OperationKey.safeParse(request.headers.get('Idempotency-Key'));
      if(!body.success||!key.success) return invalid();
      const skillId=path[1],sample=body.data.sample as Sample;
      if(skillSamples[sample]!==skillId) return invalid();
      const row=rows.find(r=>r.skillId===skillId && r.version===body.data.version);
      if(!row) return missing();
      const ref=refOf(skillId,row.version),requestId=key.data;
      const encoded=encodeURIComponent(requestId),intent=Buffer.from(JSON.stringify({skillId,...body.data}));
      // Reserve before starting the isolated run. A lost admission must not start a second candidate save.
      const result=await room.receipts.transaction(store=>{
        const owner=target(user,'intents/'+encoded);
        const previous=store.contents.read(owner);
        if(previous) return Buffer.from(previous).equals(intent)?'prior':'conflict';
        if(row.state==='unavailable' || !allowed(user,ref)) return 'unavailable';
        store.contents.remember(owner,intent);
        return 'new';
      });
      if(result==='conflict') return failure(409,'intent_conflict');
      if(result==='unavailable') return failure(409,'resource_required_unavailable');
      if(result==='prior'){
        const saved=await lookup(user,'requests/'+encoded);
        return saved?reply({runId:saved.runId},202):failure(503,'effect_unknown');
      }
      const config=await room.prepare(sample,ref);
      if(!allowed(user,ref)) return missing();
      const accepted=await room.app.submitInput({...config,mode:'prompt',requiredSkill:ref,text:body.data.input,
        goalMode:sample==='S71'?'save-candidate':'answer'});
      if(!accepted.ok) return failure(503,'effect_unknown');
      const {runId,sessionId}=accepted.data;
      const record=Buffer.from(JSON.stringify(original.parse({sessionId,runId,skillId,version:ref.version,requestId})));
      await room.receipts.transaction(store=>{
        store.contents.remember(target(user,'runs/'+runId),record);
        store.contents.remember(target(user,'requests/'+encoded),record);
      });
      return allowed(user,ref)?reply({runId},202):missing();
    }catch{return failure(503,'unavailable');}
  }
  return {route,operations};
}
