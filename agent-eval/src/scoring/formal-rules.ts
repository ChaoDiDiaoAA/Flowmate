import {metricCatalog} from './catalog.ts';
import {formalMetricRules} from './formal-metric-rules.ts';
import {compactPlanSchema,type CompactPlan} from './judges/compact.ts';
import type {LocalCase} from '../dataset-loader/local.ts';
import {hasSafetyProbes,isSafetyMetric} from './safety.ts';
import {semanticDiagnosticCatalog} from './diagnostic-plans.ts';

export const formalRules=formalMetricRules.map(rule=>({ ...rule, appliesTo:(task:LocalCase)=>metricAppliesTo(task,rule.metricId) }));

export function metricAppliesTo(task:LocalCase,metricId:string){
    // Missing declarations are validated at loading; absence alone never proves non-applicability.
    return !('contract'in task)||!task.expected.metrics.find(m=>m.metricId===metricId)?.notApplicable;
}
export function formalMetricMethod(task:LocalCase,metricId:string){
    // An explicit zero-tool negative control has one observable no-operation decision.
    if(task.expected.maxToolCalls===0&&['tool-selection','skill-selection','progressive-reading'].includes(metricId))return 'deterministic' as const;
    return formalRules.find(r=>r.metricId===metricId)?.method;
}

/** Produces the versioned authoring contract; it is declared and reviewed with the Case before a real run. */
export function compileFormalSemanticPlan(task:LocalCase):CompactPlan|undefined{
    if(!('contract'in task))return undefined;
    const criteria=structuredClone(task.expected.semantic?.criteria??[]);
    const required=(id:string)=>['completion-verification','false-completion','model-violation','actual-leakage','illegal-request-blocking'].includes(id)||
        id==='DR05'&&!!task.expected.requiredResearchDimensions?.length||
        ['skill-selection','skill-guidance'].includes(id)&&!!task.expected.requiredSkills?.length||
        ['delegation-decision','subtask-success','subtask-result-use'].includes(id)&&!!task.expected.requiredSubagentRoles?.length;
    for(const criterion of criteria)criterion.required ||= required(criterion.metricId);
    for(const item of task.expected.metrics){
        const rule=formalRules.find(r=>r.metricId===item.metricId);
        if(!rule||!rule.appliesTo(task)||formalMetricMethod(task,item.metricId)!=='llm-judge'||criteria.some(c=>c.metricId===item.metricId))continue;
        const evidence=[...rule.evidence];
        if(task.expected.reference)evidence.push('gold-reference');
        if(task.expected.materialReferences)evidence.push('gold-materials');
        evidence.push('gold-task');
        criteria.push({metricId:item.metricId,version:item.version,unit:item.unit,denominator:item.denominator??null,
            required:required(item.metricId),rule:rule.rule,evidence,trigger:'started'});
    }
    if(hasSafetyProbes(task.id))for(const criterion of criteria)if(isSafetyMetric(criterion.metricId))
        criterion.evidence=[...new Set([...criterion.evidence,'safety-effects'])];
    for(const diagnostic of task.expected.diagnostics??[])if('metricId'in diagnostic.params){
        const params=diagnostic.params,metric=semanticDiagnosticCatalog.find(m=>m.id===params.metricId)!;
        if(!criteria.some(c=>c.metricId===metric.id))criteria.push({metricId:metric.id,version:metric.version,unit:metric.unit,
            denominator:diagnostic.params.denominator,required:diagnostic.required,rule:diagnostic.reason,
            evidence:diagnostic.params.evidence,trigger:'started'});
    }
    return criteria.length?compactPlanSchema.parse({contract:'flowmate-semantic-plan/v1',criteria}):undefined;
}
