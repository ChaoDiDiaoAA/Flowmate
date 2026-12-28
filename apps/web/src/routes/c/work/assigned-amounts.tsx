import {z} from 'zod';
import {addDecimal,parseDecimal,toDecimalString} from '../../../../../../packages/shared/src/decimal';
import {useWorkspaceRead} from '../../../layout/use-workspace-read';

const id=z.number().int().positive().safe();
const amount=z.string().regex(/^-?\d+(?:\.\d+)?$/);
const invoice=z.object({
  candidate:z.object({jobId:id,candidateId:id,sequence:id,currency:z.string().regex(/^[A-Z]{3}$/),total:amount}),
  draft:z.object({fields:z.object({invoiceNumber:z.string(),netAmount:z.string(),taxAmount:z.string(),totalAmount:z.string()})}),
});

export default function AssignedAmounts({jobId,candidateId,sequence}:{jobId:number;candidateId:number;sequence:number}) {
  const {data,notice}=useWorkspaceRead('/api/v1/jobs/'+jobId+'/candidates/'+candidateId,invoice,true);
  if(!data)return notice;
  const row=data.candidate;
  if(row.jobId!==jobId||row.candidateId!==candidateId||row.sequence!==sequence)
    return <p role="alert">候选版本已变更，请返回待办重新核对。</p>;
  const fields=data.draft.fields;
  const display=(value:string)=>amount.safeParse(value).success?value:'待核对';
  const total=parseDecimal(fields.totalAmount);
  const saved=parseDecimal(row.total);
  const changed=total&&saved&&toDecimalString(total)!==toDecimalString(saved);
  const parts=[fields.netAmount,fields.taxAmount];
  const unbalanced=total&&parts.every(value=>parseDecimal(value))&&addDecimal(parts)!==toDecimalString(total);
  return <section aria-label="候选金额核对" className="task-summary">
    <small>{fields.invoiceNumber||'票号待核对'} · 候选 v{sequence} · {row.currency}</small>
    <dl>
      <div><dt>未税金额</dt><dd>{display(fields.netAmount)}</dd></div>
      <div><dt>税额</dt><dd>{display(fields.taxAmount)}</dd></div>
      <div><dt>价税合计</dt><dd>{display(fields.totalAmount)}</dd></div>
    </dl>
    {unbalanced&&<p>未税金额与税额之和不等于价税合计，请复核原件。</p>}
    {changed && <p>保存的候选合计为 {row.total}，请对照原件检查差异。</p>}
  </section>;
}
