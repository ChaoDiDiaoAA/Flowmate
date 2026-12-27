import {z} from 'zod';
import {OperationKey,type Principal} from '@flowmate/contracts';
import type {DbHandle} from '../../../../packages/core/src/storage/database.ts';
import {createCurationService,type Candidate} from '../../../../agent-eval/src/curation/index.ts';
import {createControlledReplay} from '../../../../agent-eval/src/curation/replay.ts';
import {publish} from '../../../../agent-eval/src/curation/publication.ts';
import {scanEvidence} from '../../../../agent-eval/src/execution/evidence-safety.ts';
import {failure} from '../dispatch.ts';

const text=z.string().trim().min(1).max(2000);
const schemas={
  feedback:z.object({callId:OperationKey,caseId:OperationKey,reason:text}).strict(),
  edit:z.object({criteria:text}).strict(),
  review:z.object({verdict:z.enum(['approve','reject']),reason:text}).strict(),
  replay:z.object({scorer:OperationKey,repetitions:z.number().int().min(1).max(20)}).strict(),
  publish:z.object({executionId:OperationKey}).strict(),
};
const replayProof=z.object({executionId:OperationKey,plan:z.object({
  scorer:OperationKey,version:z.number().int().positive(),repetitions:z.number().int().positive(),approvalId:z.string().uuid(),
})});
type Workspace={
  repo:string;benchmarkId:string;
  source(executionId:string,caseId:string,callId:string):Candidate|null;
  authorized(sampleId:string):boolean;
  scorer(name:string):{version:number;dependencies:NonNullable<Parameters<typeof createControlledReplay>[2]>}|null;
};
type Options={database:Pick<DbHandle,'transaction'>;workspace(user:Principal):Workspace|null};
const missing=()=>failure(404,'not_found');
const invalid=()=>failure(422,'input_invalid');
const conflict=()=>failure(409,'intent_conflict');
const stale=()=>failure(412,'stale_revision');
const respond=(status:number,payload:unknown)=>Response.json(payload,{status,headers:{'Cache-Control':'no-store'}});

export function createRegressionRoute(options:Options){
  return async (request:Request,user:Principal):Promise<Response>=>{
    const url=new URL(request.url);
    const match=/^\/api\/v1\/(?:evaluations\/([\w.-]+)\/feedback|samples\/([\w-]+)(?:\/(review|replay|publish))?)$/.exec(url.pathname);
    if(!match)return missing();
    const [,executionId,id,verb]=match;
    const action=(executionId?'feedback':verb??'edit') as keyof typeof schemas;
    if(request.method!==(action==='edit'?'PATCH':'POST'))return missing();
    const reviewer=action==='review'||action==='publish';
    if(!user.roles.includes(reviewer?'reviewer':'evaluator'))return missing();
    const space=options.workspace(user);
    if(!space||id&&!space.authorized(id))return missing();
    const key=OperationKey.safeParse(request.headers.get('Idempotency-Key'));
    const version=/^"([1-9]\d*)"$/.exec(request.headers.get('If-Match')??'');
    const rev=Number(version?.[1]);
    if(url.search||!key.success||id&&!Number.isSafeInteger(rev)||request.headers.get('content-type')?.split(';')[0]!=='application/json')return invalid();
    const parsed=schemas[action].safeParse(await request.json().catch(()=>null));
    if(!parsed.success)return invalid();
    const input=parsed.data;
    if(JSON.stringify(scanEvidence(input).value)!==JSON.stringify(input))return invalid();
    const source='callId' in input?space.source(executionId,input.caseId,input.callId):null;
    if(executionId&&!source)return missing();
    const service=createCurationService(space.repo);
    const ownerId=JSON.stringify([user.orgId,user.userId,key.data]);
    const owner={ownerKind:'regression-request',ownerId};
    const intent=JSON.stringify([url.pathname,rev,input]);
    try{
      const existing=await options.database.transaction(store=>{
        const bytes=store.contents.read({...owner,relativePath:'intent'});
        if(bytes){
          if(Buffer.from(bytes).toString()!==intent)return conflict();
          const saved=store.contents.read({...owner,relativePath:'receipt'});
          if(!saved)return failure(503,'effect_unknown');
          const receipt=JSON.parse(Buffer.from(saved).toString());
          return respond(receipt.status,receipt.payload);
        }
        if(id&&service.readCandidate(id).revision!==rev)return stale();
        store.contents.remember({...owner,relativePath:'intent'},Buffer.from(intent));
        return null;
      });
      if(existing)return existing;
      async function save(status:number,payload:unknown){
        await options.database.transaction(store=>store.contents.remember({...owner,relativePath:'receipt'},
          Buffer.from(JSON.stringify({status,payload}))));
        return respond(status,payload);
      }
      const refused=()=>save(409,{code:'intent_conflict',requestId:key.data,retryable:false});
      if('callId' in input&&source){
        const trace=service.readTrace(source.traceRef.id);
        const original=trace.source.kind==='evaluation'?trace.source.executionId:trace.source.runId;
        if(original!==executionId||!trace.complete||trace.gaps.length||trace.revision!==source.traceRef.revision)
          return save(404,{code:'not_found'});
        const feedback=service.addFeedback({operationId:crypto.randomUUID(),target:{kind:'trace-feedback',...source.traceRef},
          reviewer:user.userId,source:'human',verdict:'bad',note:input.reason});
        const candidate=service.saveCandidate({...source,id:crypto.randomUUID(),kind:'regression',revision:1,
          sourceLabels:[...source.sourceLabels,'team-reviewed',feedback.id]});
        return save(201,{feedbackId:feedback.id,sampleId:candidate.id,rev:candidate.revision});
      }
      const candidate=service.readCandidate(id);
      if(candidate.revision!==rev)return save(412,{code:'stale_revision'});
      if(!candidate.sourceLabels.includes('team-reviewed'))return save(404,{code:'not_found'});
      if('criteria' in input){
        if(!candidate.case)return save(422,{code:'input_invalid'});
        // Keep the original source-backed conditions. A new criterion has no independent source quote yet.
        const original=candidate.bindings.flatMap(b=>b.target.kind==='success'?[b.target.text]:[]);
        const success=[...new Set([...original,input.criteria])];
        const updated=service.editCandidate(id,{expectedRevision:rev,
          case:{...candidate.case,expected:{...candidate.case.expected,success}}});
        return save(200,{rev:updated.revision});
      }
      const target={kind:'candidate-review',id,revision:rev};
      if('verdict' in input){
        service.addFeedback({operationId:crypto.randomUUID(),target,reviewer:user.userId,source:'human',verdict:input.verdict,note:input.reason});
        return save(200,{approved:input.verdict==='approve',rev});
      }
      const approval=service.listFeedback(target).filter(row=>row.target.revision===rev&&row.source==='human').at(-1);
      if(!approval||approval.verdict!=='approve')return refused();
      if('scorer' in input){
        const scorer=space.scorer(input.scorer);
        if(!scorer)return save(404,{code:'not_found'});
        const plan={...input,version:scorer.version,approvalId:approval.id};
        const replay=createControlledReplay(space.repo,{},scorer.dependencies,plan);
        const result=await createCurationService(space.repo,{replay}).validateCandidate(id,{expectedRevision:rev,replay:true,signal:request.signal});
        const evidence=replayProof.safeParse(result.replay.evidence);
        if(!evidence.success)return save(409,{code:'replay_incomplete'});
        return save(202,{executionId:evidence.data.executionId,status:result.replay.status});
      }
      if(!('executionId' in input))return invalid();
      const publishSample=(sampleId:string,revision:number,run:string)=>{
        const evidence=replayProof.safeParse(candidate.validation?.replay.evidence);
        if(!evidence.success||evidence.data.executionId!==run||candidate.validation?.replay.status!=='PASS')return null;
        const plan=evidence.data.plan;
        if(plan.approvalId!==approval.id||space.scorer(plan.scorer)?.version!==plan.version)return null;
        return publish(space.repo,{operationId:crypto.randomUUID(),benchmarkId:space.benchmarkId,
          candidateIds:[sampleId],approvals:[plan.approvalId]}, {sampleId,rev:revision,executionId:run,...plan});
      };
      const published=publishSample(id,rev,input.executionId);
      return published?save(201,{datasetId:published.id,datasetVersion:published.revision}):refused();
    }catch{return failure(503,'effect_unknown');}
  };
}
