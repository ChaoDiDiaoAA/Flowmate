const types=['input','input','input','radioV2','date','input','amount','radioV2','radioV2','radioV2','textarea','attachmentV2','textarea'];
export const controls=types.map((type,i)=>({id:'field-'+(i+1),type,required:i<11,
  option:type==='radioV2'?[{value:'opt-'+i,text:'example'}]:[]}));
export const fields=['R-1','Travel','000123','opt-3','2026-12-23T00:00:00+08:00','Example','1280.00','opt-7','opt-8','opt-9','2 nights',null,'No payment']
  .flatMap((value,i)=>value?[{id:controls[i].id,type:controls[i].type,value,...(i===6?{currency:'CNY'}:{})}]:[]);
