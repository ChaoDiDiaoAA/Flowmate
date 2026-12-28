import {z} from 'zod';
import type {Principal} from '@flowmate/contracts';
import { ResearchPlanBodySchema, ResearchWorkflowSchema, type ResearchWorkflow } from '@flowmate/contracts';
import type { SynchronousDatabaseExecutor as Database } from '../storage/write-coordinator.ts';

/** A checkpoint is a projection of the original plan and actual tool receipts. */
export function readResearchWorkflow(db: Database, researchId: number, planId: number): ResearchWorkflow | null {
  const row = db.query('SELECT revision,body_json FROM research_plans WHERE id=? AND research_id=?').get(planId, researchId) as
    { revision: number; body_json: string } | null;
  if (!row) throw Error('research_plan_missing');
  const plan = ResearchPlanBodySchema.parse(JSON.parse(row.body_json));
  if (!plan.steps) return null;
  const attempts = db.query(`SELECT e.step_id,e.run_id,e.tool_call_id,t.status,t.result_json,t.cleanup_json,
    r.status AS run_status,r.error_json AS run_error,s.id AS source_id FROM research_step_executions e
    JOIN tool_calls t ON t.id=e.tool_call_id AND t.run_id=e.run_id JOIN runs r ON r.id=e.run_id
    LEFT JOIN research_sources s ON s.tool_call_id=t.id WHERE e.plan_id=? AND e.research_id=? ORDER BY e.id DESC`)
    .all(planId, researchId) as { step_id: string; run_id: number; tool_call_id: number; status: string; result_json: string | null;
      cleanup_json: string; run_status: string; run_error: string | null; source_id: number | null }[];
  const latest = new Map<string, (typeof attempts)[number]>();
  for (const attempt of attempts) if (!latest.has(attempt.step_id)) latest.set(attempt.step_id, attempt);
  const items = plan.steps.map(step => {
    const attempt = latest.get(step.id);
    let status: ResearchWorkflow['steps'][number]['status'] = 'pending';
    let error = attempt?.result_json ? JSON.parse(attempt.result_json).error ?? null : null;
    if (attempt) {
      const stopped = JSON.parse(attempt.cleanup_json).stopped === true;
      if (attempt.status === 'succeeded' && stopped && attempt.source_id !== null) status = 'succeeded';
      else if (['requested', 'running'].includes(attempt.status) && ['created', 'running'].includes(attempt.run_status)) status = 'running';
      else if (['requested', 'running'].includes(attempt.status) || attempt.run_error && /interrupted/.test(JSON.parse(attempt.run_error).code ?? '')) {
        status = 'interrupted';
        error ??= { code: 'runtime_interrupted', category: 'runtime', message: 'Acquisition was interrupted before a confirmed receipt.', retryable: true };
      } else status = 'failed';
    }
    return { ...step, status, runId: attempt?.run_id ?? null, toolCallId: attempt?.tool_call_id ?? null,
      sourceSnapshotId: status === 'succeeded' ? attempt!.source_id : null, error };
  });
  return ResearchWorkflowSchema.parse({ planId, revision: row.revision,
    phase: items.some(step => ['pending', 'running', 'interrupted'].includes(step.status)) ? 'acquiring' : 'synthesizing', steps: items });
}

/** A workspace draft has no native planning Run yet. Keep it separate from immutable tool-produced research_plans. */
export function installResearchReview(db:Pick<Database,'exec'>){
  db.exec(`CREATE TABLE IF NOT EXISTS workspace_research_plans(
    id INTEGER PRIMARY KEY, org_id TEXT NOT NULL,user_id TEXT NOT NULL,research_id INTEGER,
    revision INTEGER NOT NULL,question TEXT NOT NULL,steps TEXT NOT NULL,documents TEXT NOT NULL,
    web INTEGER NOT NULL,request_id TEXT NOT NULL,intent TEXT NOT NULL,run_id INTEGER,confirmation_key TEXT,
    UNIQUE(org_id,user_id,request_id),UNIQUE(org_id,user_id,confirmation_key),
    UNIQUE(research_id,revision),UNIQUE(run_id)) STRICT`);
}

const numberId=z.number().int().positive().safe();
const sources=z.array(z.object({id:numberId,version:z.string().trim().min(1).max(128)}).strict())
  .min(1).max(128).refine(items=>new Set(items.map(item=>item.id)).size===items.length);
const prompt=z.string().trim().min(1).max(4000);
export const proposeResearch=z.object({question:prompt,documents:sources,web:z.boolean()}).strict();
export const editResearch=proposeResearch.omit({question:true}).extend({
  steps:z.array(prompt).min(1).max(128),question:prompt.optional(),
});
export type ReviewedPlan=z.infer<typeof proposeResearch>&{steps:string[];researchId:number;planId:number;revision:number};
export type ResearchReviewPort={
  allowed(db:Database,actor:Principal,document:ReviewedPlan['documents'][number]):boolean;
  /** Reserve the run inside this transaction. Dispatch only after commit. */
  admit(db:Database,actor:Principal,plan:ReviewedPlan):number;
};
type ReviewRow={id:number;research_id:number|null;revision:number;question:string;steps:string;documents:string;
  web:number;request_id:string;intent:string;run_id:number|null;confirmation_key:string|null};
export class ReviewError extends Error{
  constructor(readonly status:number,code:string){super(code);}
}

export function researchReview(db:Database,actor:Principal,port:ResearchReviewPort){
  const owner=[actor.orgId,actor.userId] as const;
  const missing=():never=>{throw new ReviewError(404,'not_found');};
  const stale=():never=>{throw new ReviewError(412,'stale_revision');};
  const conflict=():never=>{throw new ReviewError(409,'intent_conflict');};
  const canWrite=()=>actor.roles.includes('researcher');
  const authorize=(items:ReviewedPlan['documents'])=>{
    if(!items.every(doc=>port.allowed(db,actor,doc)))missing();
  };
  const scope='SELECT * FROM workspace_research_plans WHERE org_id=? AND user_id=?';
  const load=(researchId:number)=>db.query<ReviewRow>(scope+
    ' AND coalesce(research_id,id)=? ORDER BY revision DESC LIMIT 1').get(...owner,researchId)??missing();
  const original=(key:string)=>db.query<ReviewRow>(scope+
    ' AND (request_id=? OR confirmation_key=?)').get(...owner,key,key);
  function view(row:ReviewRow):ReviewedPlan{
    const documents=sources.parse(JSON.parse(row.documents));
    authorize(documents);
    return {researchId:row.research_id??row.id,planId:row.id,revision:row.revision,question:row.question,
      documents,steps:JSON.parse(row.steps),web:row.web===1};
  }
  return {
    list(before?:number){
      const rows=db.query<ReviewRow>(`SELECT * FROM (
        SELECT *,row_number() OVER (PARTITION BY coalesce(research_id,id) ORDER BY revision DESC) AS position
        FROM workspace_research_plans WHERE org_id=? AND user_id=?
      ) WHERE position=1 AND coalesce(research_id,id)<? ORDER BY coalesce(research_id,id) DESC LIMIT 31`)
        .all(...owner,before??Number.MAX_SAFE_INTEGER);
      const page=rows.slice(0,30);
      const items=page.flatMap(row=>{
        const documents=sources.parse(JSON.parse(row.documents));
        if(!documents.every(doc=>port.allowed(db,actor,doc)))return [];
        const summary={researchId:row.research_id??row.id,revision:row.revision,planId:row.id};
        return [{...summary,...(canWrite()?{question:row.question,confirmed:row.run_id!==null,sourceCount:documents.length}:{})}];
      });
      const last=page.at(-1);
      return {items,next:rows.length>30&&last?String(last.research_id??last.id):null};
    },
    read(researchId:number){
      const row=load(researchId);
      const {planId,revision,steps,documents,web}=view(row);
      if(!canWrite())return {planId,revision,summary:true};
      return {planId,revision,steps,documents,web,...(row.run_id!==null?{confirmed:true}:{})};
    },
    save(key:string,input:z.infer<typeof proposeResearch>|z.infer<typeof editResearch>,target?:{researchId:number;revision:number}){
      if(!canWrite())return missing();
      const intent=JSON.stringify({input,target});
      const previous=original(key);
      if(previous){
        if(previous.request_id!==key||previous.intent!==intent)return conflict();
        const {researchId,planId,revision}=view(previous);
        return {researchId,planId,revision};
      }
      const current=target?load(target.researchId):undefined;
      if(current){
        view(current);
        if(current.revision!==target?.revision)return stale();
        if(current.run_id!==null)return conflict();
      }
      authorize(input.documents);
      const question=input.question??current?.question;
      if(!question)throw new ReviewError(422,'input_invalid');
      const steps='steps' in input?input.steps:input.documents.map(doc=>'核对材料 '+doc.id+'（'+doc.version+'）');
      const revision=(current?.revision??0)+1;
      const saved=db.query(`INSERT INTO workspace_research_plans(org_id,user_id,research_id,revision,question,
        steps,documents,web,request_id,intent) VALUES(?,?,?,?,?,?,?,?,?,?)`).run(...owner,target?.researchId??null,
          revision,question,JSON.stringify(steps),JSON.stringify(input.documents),Number(input.web),key,intent);
      const planId=numberId.parse(Number(saved.lastInsertRowid));
      return {researchId:target?.researchId??planId,planId,revision};
    },
    confirmPlan(researchId:number,planId:number,revision:number,key:string){
      if(!canWrite())return missing();
      const current=load(researchId),previous=original(key);
      const plan=view(current);
      if(previous){
        if(previous.confirmation_key!==key||previous.id!==planId||previous.revision!==revision||
          current.id!==previous.id||!previous.run_id)return conflict();
        return {planId,runId:previous.run_id};
      }
      if(current.id!==planId||current.revision!==revision)return stale();
      if(current.run_id!==null)return conflict();
      const runId=numberId.parse(port.admit(db,actor,plan));
      if(db.query('UPDATE workspace_research_plans SET run_id=?,confirmation_key=? WHERE id=? AND run_id IS NULL')
        .run(runId,key,planId).changes!==1)return conflict();
      return {planId,runId};
    }
  };
}
