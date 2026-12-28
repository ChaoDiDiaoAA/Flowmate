import {useState} from 'react';
import {z} from 'zod';
import {useWorkspaceRead} from '../../../layout/use-workspace-read';
import {RunTimeline} from '../../../timeline/run-timeline';
import {ChildRunTree} from '../../../delegation/child-run-tree';

const id=z.number().int().positive().safe();
const events=z.object({items:z.array(z.object({eventId:id,runId:id,label:z.string(),occurredAt:z.string()})),
  next:z.string().min(1).nullable()});

type Props={scope:string;personal:boolean;initialRunId?:number};
export default function ActivityDesk(props:Props){
  return <Activities key={JSON.stringify([props.scope,props.personal,props.initialRunId])} {...props}/>;
}

function Activities({scope,personal,initialRunId}:Props){
  const [cursors,move]=useState<string[]>([]);
  const cursor=cursors.at(-1);
  const [selected,inspect]=useState<number>();
  const [directRun,openRun]=useState(id.safeParse(initialRunId).data);
  const [expanded,expand]=useState(false);
  const [query,search]=useState('');
  const {data,notice,retry}=useWorkspaceRead('/api/v1/activity?limit=30'+
    (cursor?'&cursor='+encodeURIComponent(cursor):''),events,personal);
  const visible=data?.items.filter(row=>(row.label+' '+row.runId).includes(query.trim()))??[];
  const active=visible.find(t=>t.eventId===selected);
  const runId=directRun??active?.runId;
  function back(){inspect(undefined);openRun(undefined);expand(false)}
  return <section className="fm-task">
    <header><h2>{personal?'我的处理记录':'执行时间线'}</h2>
      <button onClick={()=>{back();retry()}}>刷新记录</button></header>
    <p>展示已记录的执行步骤。切换步骤不会重跑任务。</p>
    {notice}
    {runId && data ? <>
      <div className="task-actions"><button onClick={back}>‹ 返回记录</button></div>
      <h3>{active?.label ?? '运行 '+runId+' · 历史记录'}</h3>
      <RunTimeline personal={personal} scope={scope} runId={runId}/>
      {!personal&&<button aria-expanded={expanded} onClick={()=>expand(!expanded)}>{expanded?'收起子任务':'查看子任务'}</button>}
      {!personal&&expanded&&<ChildRunTree scope={scope} runId={runId}/>}
    </> : data && <>
      <div className="task-search"><h3>操作流水</h3>
        <input type="search" aria-label="筛选记录" placeholder="按运行编号或步骤筛选" value={query} onChange={e=>search(e.target.value)}/>
      </div>
      {visible.map((row,index)=><button className="task-row" key={row.eventId} onClick={()=>inspect(row.eventId)}>
        <b>{String(index+1).padStart(2,'0')}</b>
        <span><strong>{row.label}</strong><small>运行 {row.runId} · {new Date(row.occurredAt).toLocaleString('zh-CN')}</small></span>
        <span>调用详情　›</span>
      </button>)}
      {!visible.length&&<p>{query?'没有匹配的记录。':'暂无可查看的活动。'}</p>}
      <div className="task-actions">{cursor&&<button onClick={()=>move(cursors.slice(0,-1))}>上一页</button>}
        {data.next&&<button onClick={()=>move([...cursors,data.next!])}>更早的记录</button>}</div>
    </>}
  </section>;
}
