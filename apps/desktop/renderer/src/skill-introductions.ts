// 只翻译已知的内置描述。资源更新后沿用新版描述。
const bundledSkillIntroductions = new Map([
  ['Plan a complex research question, investigate authorized sources and produce a traceable report with visible coverage and evidence gaps.', '规划复杂研究问题，调查获准使用的来源，生成带依据和缺口说明的报告。'],
  ['Prioritize saved candidate issues and checks for human review.', '整理已保存候选中的问题，按优先级列出需要人工核对的项目。'],
  ['Review ambiguous dates and currency labels without guessing formats or exchange rates.', '核对含义不清的日期和币种，保留无法确认的格式或汇率。'],
  ['Check quantity, unit price, net amount, and tax calculations for individual invoice lines.', '逐行核对发票数量、单价、未税金额和税额。'],
  ['Review buyer and seller names and tax IDs against labeled invoice evidence.', '根据发票原文核对买卖方名称和纳税人识别号。'],
  ['Prepare an evidence-backed handoff summary for human invoice review.', '整理有来源依据的复核交接摘要。'],
]);

export function skillIntroduction(description: string): string {
  return bundledSkillIntroductions.get(description) ?? description;
}
