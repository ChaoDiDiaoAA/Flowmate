import './resources.css';
import {z} from 'zod';
import {useWorkspaceRead} from '../../../layout/use-workspace-read';
import { useState, type FormEvent } from 'react';
import { TeamEvaluation } from '../../../evaluation/evaluation-metrics';
import { PromptVersions } from '../../../prompts/prompt-versions';
import { ProfileProbe } from '../../../model-settings/profile-probe';
import { ExtensionStatus } from '../../../extensions/extension-manager';
import type { EntryKey } from '../../../navigation/entries';

type Props={view:EntryKey;scope:string;csrf:string;roles:string[]};
const titles={prompts:'业务指令',models:'企业模型配置',extensions:'扩展',evaluation:'团队评测与回归'};

function Evaluations({scope,csrf,roles}:Omit<Props,'view'>){
  const [selection,setSelection]=useState<{datasetId:string;datasetVersion:number;runner:string;scorer:string}>();
  const [trial,inspect]=useState('');
  function configure(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form=new FormData(event.currentTarget);
    const text=(name:string)=>String(form.get(name)??'').trim();
    const datasetId=text('dataset'),datasetVersion=Number(text('version')),runner=text('runner'),scorer=text('scorer');
    if(!datasetId||!runner||!scorer||!Number.isSafeInteger(datasetVersion)||datasetVersion<1)return;
    setSelection({datasetId,datasetVersion,runner,scorer});inspect('');
    event.currentTarget.closest('details')?.removeAttribute('open');
  }
  return <>
    <p>查看已保存的结果、审核回归样本，或设置独立的执行器与评分器。</p>
    <details className="task-panel">
      <summary>评测设置</summary>
      <form onSubmit={configure} className="evaluation-settings">
        <label>数据集<input required name="dataset" maxLength={128} pattern=".*\S.*" /></label>
        <label>数据版本<input required name="version" type="number" min={1} max={Number.MAX_SAFE_INTEGER} /></label>
        <label>执行器<input required name="runner" maxLength={128} pattern=".*\S.*"/></label>
        <label>评分器<input required name="scorer" maxLength={128} pattern=".*\S.*"/></label>
        <button>应用评测设置</button>
      </form>
    </details>
    {selection&&<p>{selection.datasetId} · v{selection.datasetVersion} · {selection.runner} / {selection.scorer}</p>}
    {trial && <p role="status">当前查看 · {trial}</p>}
    <TeamEvaluation roles={roles} scope={scope} csrf={csrf} selection={selection} inspectScore={inspect}/>
  </>;
}

const versions=z.object({items:z.array(z.object({rev:z.number().positive().int(),version:z.string(),body:z.string()})),
  next:z.string().nullable()});

function VersionComparison({promptId}:{promptId:string}){
  const [cursor,setCursor]=useState('');
  const [version,select]=useState('');
  const url='/api/v1/prompts/'+encodeURIComponent(promptId)+'/versions?limit=20';
  const {data,notice}=useWorkspaceRead(url+(cursor?'&cursor='+encodeURIComponent(cursor):''),versions);
  const selected=data?.items.find(item=>item.version===version);
  return <section aria-label="已发布的指令版本">
    {notice}
    {data&&<label>已发布版本<select value={version} onChange={event=>select(event.target.value)}>
      <option value="">选择版本</option>
      {data.items.map(item=><option key={item.version} value={item.version}>第 {item.rev} 版 · {item.version}</option>)}
    </select></label>}
    {selected&&<pre>{selected.body}</pre>}
    {cursor&&<button onClick={()=>{select('');setCursor('')}}>最新版本</button>}
    {data?.next&&<button onClick={()=>{select('');setCursor(data.next!)}}>更早版本</button>}
  </section>;
}

function Instructions({scope,csrf,promptId}:{scope:string;csrf:string;promptId:string}){
  const [comparing,compare]=useState(false);
  return <>
    <details className="task-panel">
      <summary>编辑{promptId==='invoice'?'票据初审':'缺件说明'}</summary>
      <PromptVersions scope={scope} csrf={csrf} promptId={promptId}/>
    </details>
    <details className="task-panel" onToggle={event=>compare(event.currentTarget.open)}>
      <summary>版本对照</summary>
      {comparing&&<VersionComparison promptId={promptId}/>}
    </details>
  </>;
}

export default function Resources({view,scope,csrf,roles}:Props){
  const [promptId,select]=useState('invoice');
  const canView=roles.includes(view==='evaluation'?'evaluator':'configurator');
  return <section className="fm-task resources">
    <h2>{titles[view as keyof typeof titles]}</h2>
    {!canView ? <p role="alert">{view==='evaluation'?'当前账号没有评测权限。':'当前账号没有配置权限。'}</p> :
    view==='models'?<>
      <p>按用途配置连接。更改默认模型只影响新请求。</p>
      <ProfileProbe scope={scope} csrf={csrf}/>
    </>:view==='extensions'?<>
      <p>核对扩展依赖和会话占用。停用扩展与释放实例分别确认。</p>
      <ExtensionStatus scope={scope} csrf={csrf}/>
    </>:view==='evaluation'?<Evaluations scope={scope} csrf={csrf} roles={roles}/>:<>
      <p>选择指令，编辑本次草稿并核对与已保存版本的差异。</p>
      <div className="task-tabs" role="group" aria-label="指令版本">
        <button aria-pressed={promptId==='invoice'} onClick={()=>select('invoice')}>票据初审</button>
        <button aria-pressed={promptId==='supplement'} onClick={()=>select('supplement')}>缺件说明</button>
      </div>
      <Instructions key={promptId} scope={scope} csrf={csrf} promptId={promptId}/>
    </>}
  </section>;
}
