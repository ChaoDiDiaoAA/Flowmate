import type {Answer,Citation} from '../../../contracts/src/answer-blocks.ts';
import './history.css';

const time=(ms:number|null)=>ms===null?'耗时未记录':ms+' 毫秒';
export function MessageBlocks({answer,revealSource}:{answer:Answer;revealSource:(source:Citation)=>void}){
  return <article className="answer-history" aria-label={answer.role==='assistant'?'历史回答':'历史提问'}>
    {answer.role==='assistant'&&<p>{answer.model??'模型未记录'} · {answer.usage?answer.usage.totalTokens+' Token':'用量未记录'} · {time(answer.elapsedMs)}</p>}
    <time dateTime={answer.createdAt}>{new Date(answer.createdAt).toLocaleString('zh-CN')}</time>
    {!answer.blocks.length&&<p role="status">正文不可用。</p>}
    {answer.blocks.map((block,i)=>{
      switch(block.kind){
        case 'table':return <div key={i} className="answer-table"><table><caption>{block.text??'原始数据'}</caption>
          <tbody>{block.rows?.map((row,n)=><tr key={n}>{row.cells.map((cell,j)=><td key={j}>{cell}</td>)}</tr>)}</tbody>
        </table></div>;
        case 'heading':return <h3 key={i}>{block.text}</h3>;
        case 'quote':return <blockquote key={i}>{block.text}</blockquote>;
        case 'list':return <ul key={i}>{block.text?.split('\n').map((line,n)=><li key={n}>{line}</li>)}</ul>;
        default:return <p key={i}>{block.text}</p>;
      }
    })}
    {answer.publicSteps.map((step,i)=><p key={i}>{step.label} · {time(step.stepDurationMs)}</p>)}
    {answer.toolCalls.map(call=><p key={call.callId}>{call.tool} · {{running:'进行中',done:'已完成',failed:'失败'}[call.state]} · {time(call.elapsedMs)}</p>)}
    {answer.sourceRefs.map(ref=><button key={ref.sourceId} onClick={()=>revealSource(ref)} type="button">核对来源 {ref.sourceId}</button>)}
  </article>;
}
