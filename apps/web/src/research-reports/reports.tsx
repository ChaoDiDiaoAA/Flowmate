import {useEffect,useRef,useState} from 'react';
import {z} from 'zod';
import type {Citation} from '../../../../packages/contracts/src/answer-blocks.ts';
import {ClaimReader,Review,DetailSchema,ReportSchema,type Detail} from '../../../../packages/ui/src/research-report/claim-reader.tsx';

type Props={scope:string;personal?:boolean;researchId:number;reportId:number;csrf:string;canReview:boolean;full:boolean};
type Intent={verdict:'approve'|'reject';reason:string;key:string;revision:number};
type Action={citation:Citation}|{review:Intent}|{format:'pdf'|'markdown'}|{read:true};

export function ResearchReports(props:Props){
  return <Reader key={JSON.stringify([props.scope,props.personal,props.researchId,props.reportId,props.full,props.canReview])} {...props}/>;
}
function Reader({personal,researchId,reportId,csrf,canReview,full}:Props){
  const base='/api/v1/research/'+researchId+'/reports/'+reportId;
  const [detail,show]=useState<Detail>();
  const [selected,select]=useState<Citation>();
  const [pending,hold]=useState<Intent>();
  const [busy,wait]=useState(false),[error,report]=useState('');
  const current=useRef<AbortController|null>(null);
  async function load(action:Action){
    if(current.current)return;
    const controller=new AbortController();
    const {signal}=controller;
    current.current=controller;wait(true);report('');select(undefined);
    try{
      if('review' in action){
        const {verdict,reason,key,revision}=action.review;
        const receipt=await fetch(base+'/review',{method:'POST',signal,headers:{
          'X-Flowmate-CSRF':csrf,'Content-Type':'application/json','Idempotency-Key':key,'If-Match':'"'+revision+'"'},
          body:JSON.stringify({verdict,reason})});
        if(!receipt.ok)throw receipt.status;
        const result=ReportSchema.parse((await receipt.json()).report);
        if(result.reportId!==reportId)throw Error('unknown review');
        if(signal.aborted)return;
        hold(undefined);action={read:true};
      }
      if('format' in action){
        const response=await fetch(base+'/content?format='+action.format,{signal,cache:'no-store'});
        if(!response.ok)throw response.status;
        const blob=await response.blob();
        if(signal.aborted)return;
        const link=document.createElement('a');
        link.href=URL.createObjectURL(blob);
        link.download='report-'+reportId+(action.format==='pdf'?'.pdf':'.md');
        try{link.click();}finally{setTimeout(()=>URL.revokeObjectURL(link.href),0);}
        return;
      }
      const response=await fetch(base,{signal,cache:'no-store',redirect:'error',headers:personal?{'X-Flowmate-View':'personal'}:undefined});
      if(!response.ok)throw response.status;
      const value=DetailSchema.parse(await response.json());
      if(value.report.reportId!==reportId)throw 404;
      if(signal.aborted)return;
      show(value);
      if('citation' in action){
        const ref=action.citation;
        const match=value.claims.flatMap(row=>row.citations).find(item=>item.sourceId===ref.sourceId&&
          item.document.id===ref.document.id&&item.document.version===ref.document.version&&item.page===ref.page&&
          item.start===ref.start&&item.end===ref.end);
        if(match)select(match);else report('引文已不可见。');
      }
    }catch(status){
      if(signal.aborted)return;
      show(undefined);
      if('review' in action&&!(typeof status==='number'&&status>=400&&status<500)){
        hold(action.review);report('审核结果待核对。');
      }else{
        hold(undefined);report('报告、版本或权限已变化，请重新读取。');
      }
    }finally{if(current.current===controller){current.current=null;wait(false);}}
  }
  useEffect(()=>{
    void load({read:true});
    return ()=>{current.current?.abort();current.current=null;};
  },[base,personal]);
  return <section aria-label="研究报告">
    {error&&<p role="alert">{error}</p>}
    {busy&&<p role="status">核对中…</p>}
    <button disabled={busy} onClick={()=>void load(pending?{review:pending}:{read:true})}>{pending?'核对原操作':'刷新报告'}</button>
    {detail&&<>
      <ClaimReader detail={detail} busy={busy} selected={selected} openCitation={citation=>void load({citation})}/>
      {full&&canReview&&detail.report.state==='pending'&&<Review key={detail.report.revision} busy={busy} submit={(verdict,reason)=>
        void load({review:{verdict,reason,key:crypto.randomUUID(),revision:detail.report.revision}})}/>}
      {full&&detail.report.state==='approved'&&(['pdf','markdown'] as const).map(format=>
        <button key={format} disabled={busy} onClick={()=>void load({format})}>下载 {format.toUpperCase()}</button>)}
    </>}
  </section>;
}
