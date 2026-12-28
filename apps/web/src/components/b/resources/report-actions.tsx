import {useState} from 'react';
import {ExportReceipt} from '../../../evaluation-export/export-receipt';
import {ReplayApproval} from '../../../regression/replay-approval';

type Props={scope:string;roles:string[];csrf:string;run:{executionId:string;scorer:string};refresh():void};

export function ReportActions({scope,roles,csrf,run,refresh}:Props) {
  const [panel,select]=useState<'feedback'|'export'>();
  const [target,setTarget]=useState<{reportVersion:number;target:string}>();
  const [operationId,remember]=useState<string>();
  const [sample,setSample]=useState<{caseId:string;callId:string;repetitions:number}>();
  const {executionId,scorer}=run;
  const exporter=roles.includes('exporter');
  return <>
    {operationId&&<p>导出回执 · {operationId}</p>}
    <div className="task-tabs" role="group" aria-label="结果操作">
      <button aria-pressed={!panel} onClick={()=>select(undefined)}>结果概览</button>
      <button aria-pressed={panel==='feedback'} onClick={()=>select('feedback')}>反馈与重评</button>
      {exporter&&<button aria-pressed={panel==='export'} onClick={()=>select('export')}>导出观测证据</button>}
    </div>
    <div hidden={panel!=='feedback'} className="report-panel">
      {sample?<ReplayApproval {...{scope,csrf,executionId,scorer,refresh,...sample}} reviewer={roles.includes('reviewer')}/>:
        <form onSubmit={event=>{
          event.preventDefault();
          const data=new FormData(event.currentTarget);
          const caseId=String(data.get('case')).trim(),callId=String(data.get('call')).trim();
          if(caseId&&callId)setSample({caseId,callId,repetitions:Number(data.get('count'))});
        }}>
          <p>请按原评测报告填写用例和调用编号。服务端核对来源后才会保存反馈。</p>
          <label>用例编号<input name="case" required maxLength={128}/></label>
          <label>调用编号<input name="call" required maxLength={128}/></label>
          <label>回放次数<input name="count" type="number" min={1} max={20} required defaultValue={1}/></label>
          <button>核对反馈对象</button>
        </form>}
    </div>
    {exporter&&<div hidden={panel!=='export'} className="report-panel">
      {target?<ExportReceipt {...{scope,csrf,executionId,...target}} rememberOperation={remember}/>:
        <form onSubmit={event=>{
          event.preventDefault();
          const data=new FormData(event.currentTarget);
          const destination=String(data.get('target')).trim();
          if(destination)setTarget({target:destination,reportVersion:Number(data.get('version'))});
        }}>
          <p>核对报告版本和获准目标。只有下一步确认后才会导出脱敏证据。</p>
          <label>报告版本<input type="number" min={1} max={Number.MAX_SAFE_INTEGER} name="version" required/></label>
          <label>目标标识<input name="target" required maxLength={128}/></label>
          <button>核对导出范围</button>
        </form>}
    </div>}
  </>;
}
