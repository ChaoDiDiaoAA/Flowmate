import { EvaluationClient } from '../../../desktop/main/evaluation-client.ts';
import type { EvaluationResult, EvaluationPreviewRequest, EvaluationConfigurationSnapshot } from '@flowmate/contracts';
import { metricCatalog } from '../../../../agent-eval/src/scoring/catalog.ts';

export type Selection = {datasetId:string; datasetVersion:number; runner:string; scorer:string};
export type Binding = Selection & { runnerVersion:number; scorerVersion:number; scoringVersion:number };
type Workspace = {
  repository:string;
  root:string;
  settings:EvaluationConfigurationSnapshot;
  prepare:Parameters<EvaluationClient['start']>[1];
  request:EvaluationPreviewRequest;
};

export function projectScores(result: Pick<EvaluationResult,'trials'|'metrics'|'summary'|'sourceInvalidation'>) {
  const {trials,summary}=result;
  const total=summary.plannedTrials;
  if (trials.length!==total || new Set(trials.map(t=>t.trialId)).size!==total)
    throw Error('Incomplete trial selection');
  const passed=trials.filter(t=>t.status==='PASS').length;
  const judged=trials.filter(t=>t.status==='PASS'||t.status==='FAIL').length;
  const failures=trials.filter(t=>t.status!=='PASS');
  const metrics=(result.metrics??[]).map(row=>{
    const definition=metricCatalog.find(metric=>metric.id===row.metricId&&metric.version===row.version);
    const {numerator,denominator,missing}=row;
    const unknown=row.unknownDenominators>0||row.unknownMissing>0;
    const na=!unknown&&!row.derivedFrom&&(denominator===0||!denominator&&row.notApplicable>0&&!missing);
    const state=na?'na':unknown||row.value===null?'unscored':'scored';
    return {name:row.metricId,label:definition?.name??row.metricId,version:row.version,unit:row.unit,numerator,denominator,state,
      direction:definition?definition.direction==='up'?'higher':'lower':null,group:definition?.group,
      value:state==='scored'?row.value:null,coverage:!unknown&&denominator&&missing<=denominator?1-missing/denominator:null};
  });
  const complete=summary.executionComplete&&summary.scoring==='complete'&&summary.evidenceComplete===true&&!result.sourceInvalidation;
  return {saved:true,gate:complete&&total>0&&passed===total?'passed':'blocked',
    failures:failures.map(t=>t.trialId),
    details:failures.map(t=>({trialId:t.trialId,status:t.status,execution:t.executionStatus,reason:t.reason})),
    metrics:[{name:'trialsPassed',unit:'trials',direction:'higher',numerator:passed,denominator:total,
      value:total?passed/total:null,coverage:total?judged/total:null,state:total?'scored':'na'},...metrics]};
}
export type Scores=ReturnType<typeof projectScores>;

// The server assigns an isolated root and model bindings. The HTTP caller supplies no paths.
export async function executeEvaluation(workspace:Workspace, binding:Binding, requestId:string, signal:AbortSignal) {
  const client=new EvaluationClient(workspace.repository,workspace.root);
  try {
    const preview=await client.preview(workspace.request,workspace.settings);
    if(!preview.ok||!preview.data.ready)throw Error('Evaluation unavailable');
    const datasets=preview.data.plan.datasets;
    if(datasets.length!==1||datasets[0].id!==binding.datasetId||datasets[0].version!==binding.datasetVersion)
      throw Error('Dataset changed');
    if(signal.aborted)return null;
    const accepted=await client.start({previewId:preview.data.previewId,requestId},workspace.prepare);
    if(!accepted.ok||!accepted.data.batchId)throw Error('Start unconfirmed');
    const batchId=accepted.data.batchId;
    let stopping=false;
    for(;;){
      if(signal.aborted&&!stopping){
        stopping=true;
        const cancellation=await client.cancel({batchId});
        if(!cancellation.ok)throw Error('Stop unconfirmed');
      }
      const current=await client.control({requestId});
      if(!current.ok||current.data.batchId!==batchId||current.data.state==='stop-unconfirmed')throw Error('Unknown execution');
      if(current.data.state!=='finished'){await new Promise(done=>setTimeout(done,100));continue;}
      if(current.data.stop!=='confirmed')throw Error('Unconfirmed cleanup');
      if(current.data.outcome==='cancelled')return null;
      const [executionId]=current.data.executionIds;
      if(!executionId||current.data.executionIds.length!==1)throw Error('Unknown report');
      const first=await client.result({executionId,view:'summary',limit:200});
      if(!first.ok)throw Error('Report unavailable');
      const result=first.data;
      if(result.summary.dataset.id!==binding.datasetId||result.summary.dataset.version!==binding.datasetVersion)
        throw Error('Wrong report dataset');
      let offset=result.page.nextOffset;
      while(offset!==null){
        const next=await client.result({executionId,view:'summary',viewId:result.viewId,offset,limit:200});
        if(!next.ok||next.data.viewId!==result.viewId)throw Error('Report changed');
        result.trials.push(...next.data.trials);
        offset=next.data.page.nextOffset;
      }
      const scores=projectScores(result);
      if(current.data.outcome!=='completed')scores.gate='blocked';
      return {...scores,reportId:executionId};
    }
  } finally {
    const closed=await client.close();
    if(!closed.ok||!closed.data.closed||!closed.data.stopped)throw Error('Worker exit unconfirmed');
  }
}
