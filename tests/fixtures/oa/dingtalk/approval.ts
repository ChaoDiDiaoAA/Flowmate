const labels=['业务单号','报销事由','发票号码','发票类型','开票日期','销售方','报销金额','费用类别','AI 复核结果','风险等级','AI 复核报告','发票附件','备注'];
const values=['R-v1','模拟差旅','000123','电子普通发票','2026-12-23','模拟酒店','3680.00','差旅费','复核通过','低风险','四晚住宿',null,'不付款'];
const controls=['TextField','TextField','TextField','DDSelectField','DDDateField','TextField','MoneyField','DDSelectField','DDSelectField','DDSelectField','TextareaField','DDAttachment','TextareaField'];
export const items=labels.map((label,i)=>({componentName:controls[i],props:{id:'test-'+i,label,required:i<11,
  options:controls[i]==='DDSelectField'?[values[i]]:[]}}));
export const form=values.flatMap((value,i)=>value?[{id:'test-'+i,name:labels[i],value}]:[]);
