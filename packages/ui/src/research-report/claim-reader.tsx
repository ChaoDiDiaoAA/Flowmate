import {useState} from 'react';
import {z} from 'zod';
import {CitationSchema,type Citation} from '../../../contracts/src/answer-blocks.ts';
import './report.css';

const id=z.number().int().positive().safe();
export const ReportSchema=z.object({reportId:id,planId:id,revision:id,state:z.enum(['partial','pending','approved','rejected'])});
export const DetailSchema=z.object({report:ReportSchema,
  claims:z.array(z.object({text:z.string(),callId:z.string(),citations:z.array(CitationSchema)}))});
export type Detail=z.infer<typeof DetailSchema>;
const states={partial:'部分结果，证据缺失或不可见',pending:'待审核',approved:'已通过审核',rejected:'审核未通过'};

export function ClaimReader({detail,openCitation,selected,busy}:{detail:Detail;openCitation:(ref:Citation)=>void;selected?:Citation;busy:boolean}){
  const {report,claims}=detail;
  return <article className="claim-reader">
    <h2>报告 {report.reportId} · 版本 {report.revision}</h2>
    <p>计划 {report.planId} · {states[report.state]}</p>
    {!claims.length&&<p>暂无可核对的结论。</p>}
    {claims.map((claim,index)=><section key={claim.callId+'-'+index}>
      <h3>{claim.text}</h3>
      <p>原调用 {claim.callId}</p>
      {claim.citations.map((ref,i)=><button key={i} disabled={busy} type="button" onClick={()=>openCitation(ref)}>
        核对引文 {ref.sourceId}</button>)}
    </section>)}
    {selected&&<p role="status">原件 {selected.document.id} · {selected.document.version} · 第 {selected.page} 页 · 区间 {selected.start}–{selected.end}</p>}
  </article>;
}

export function Review({submit,busy}:{submit:(verdict:'approve'|'reject',reason:string)=>void;busy:boolean}){
  const [reason,edit]=useState('');
  return <fieldset disabled={busy}>
    <legend>审核当前版本</legend>
    <label>理由<textarea value={reason} maxLength={256} onChange={event=>edit(event.target.value)}/></label>
    <button disabled={!reason.trim()} onClick={()=>submit('approve',reason.trim())}>通过</button>
    <button disabled={!reason.trim()} onClick={()=>submit('reject',reason.trim())}>拒绝</button>
  </fieldset>;
}
