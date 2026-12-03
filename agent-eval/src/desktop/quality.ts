import { z } from 'zod';
import type { EvaluationExecutionSummary, EvaluationFailureMode } from '@flowmate/contracts';
import { deriveBadcases } from '../reports/badcases.ts';
import type { ReportInspection } from '../reports/store.ts';
import { scoreAvailability } from '../scoring/availability.ts';
import { metricCatalog } from '../scoring/catalog.ts';
import { semanticDiagnosticCatalog } from '../scoring/diagnostic-plans.ts';
import { diagnosticMetricCatalog } from '../scoring/diagnostics.ts';

type RunQuality = NonNullable<EvaluationExecutionSummary['quality']>;
const metrics = new Map([...metricCatalog, ...diagnosticMetricCatalog, ...semanticDiagnosticCatalog].map(metric => [metric.id, metric]));
const executionFacts = z.object({
    started: z.boolean().optional(),
    status: z.enum(['completed', 'failed', 'timeout', 'cancelled', 'error', 'not-started']),
    endpointReached: z.boolean().optional(),
    error: z.object({ infrastructure: z.boolean().optional() }).optional(),
});
const savedChecks = z.object({ task: z.object({ expected: z.object({
    checks: z.array(z.object({ metric: z.string(), evidence: z.string().optional(), path: z.array(z.string()).optional() })),
}) }) });
const toolMetric = /tool|argument/;

/** Read the original score entries once for the whole saved execution. */
export function summarizeRunQuality(inspection: ReportInspection) {
    const { metadata, fullReport } = inspection;
    const originalTrials = new Map(fullReport?.trials.map(trial => [trial.trialId, trial]));
    const savedExecutions = new Map(inspection.parts.filter(part => part.kind === 'trial').map(part =>
        [part.trialId, executionFacts.safeParse(part.data).data]));
    const signals = new Map((fullReport ? deriveBadcases(fullReport).candidates : []).map(candidate => [candidate.trialId, candidate.signals]));
    const failures = new Map<string, Set<EvaluationFailureMode>>();
    const modeCounts = new Map<EvaluationFailureMode, number>();
    const metricCounts = new Map<string, RunQuality['metrics'][number]>();
    let countedScores = 0, applicableScores = 0, total = 0, coverageKnown = true;
    let executionErrors = 0, scoringErrors = 0, unjudgeable = 0, notRun = 0;

    for (const trial of metadata.trials) {
        const original = originalTrials.get(trial.trialId);
        const execution = original?.execution ?? savedExecutions.get(trial.trialId);
        const originalScores = original?.scores ?? trial.scores;
        const modes = new Set<EvaluationFailureMode>();
        if (trial.status === 'ERROR') {
            if (execution?.status === 'completed' && !execution.error?.infrastructure) scoringErrors++;
            else executionErrors++;
        }
        if (trial.status === 'UNJUDGEABLE') unjudgeable++;
        if (trial.status === 'NOT_RUN') notRun++;
        const cancelled = execution?.status === 'cancelled';
        const infrastructureError = execution?.error?.infrastructure === true;
        const started = execution?.started ?? (execution ? execution.status !== 'not-started' : original ? false : null);
        const eligible = !metadata.sourceInvalidation && !cancelled && !infrastructureError &&
            (started === true || started === null && (trial.status === 'PASS' || trial.status === 'FAIL'));
        if (!cancelled && infrastructureError) modes.add('execution');
        if (!cancelled && trial.status === 'FAIL') modes.add('task');
        if (!cancelled && started === true && ['error', 'timeout'].includes(execution?.status ?? '')) modes.add('execution');

        if (!cancelled && !infrastructureError && (eligible || started === true)) {
            for (const signal of signals.get(trial.trialId) ?? []) {
                if (signal.kind === 'tool-failure') modes.add('tool');
                if (signal.kind === 'capture-gap') modes.add('evidence');
                if (signal.kind === 'judge-error' || signal.kind === 'metric-error') modes.add('scoring');
                if (signal.kind === 'execution-error' || signal.kind === 'infrastructure-error') modes.add('execution');
                if (signal.kind === 'endpoint-not-reached') modes.add('task');
            }
            for (const score of originalScores) {
                if (score.status === 'ERROR') modes.add('scoring');
                if (score.status === 'FAIL' && toolMetric.test(score.metricId)) modes.add('tool');
                if (score.status === 'UNJUDGEABLE' && scoreAvailability(score, original).state === 'missing-evidence') modes.add('evidence');
            }
        }
        if (modes.size) {
            failures.set(trial.trialId, modes);
            for (const mode of modes) modeCounts.set(mode, (modeCounts.get(mode) ?? 0) + 1);
        }
        if (!eligible) {
            if (started === null && trial.status !== 'NOT_RUN') coverageKnown = false;
            continue;
        }
        if (started === null || !trial.evaluatorPlan) coverageKnown = false;
        const declarations = new Map(trial.evaluatorPlan?.flatMap(evaluator => evaluator.outputs.map(output =>
            [output.metricId, { applicable: output.applicable, version: evaluator.version }] as const)));
        const factCheck = declarations.get('fact-check');
        if (factCheck) {
            declarations.delete('fact-check');
            // The saved evaluator plan groups fact checks. Scoring records each check under its original evidence and path.
            const checks = savedChecks.safeParse(trial.caseConditions).data?.task.expected.checks;
            const facts = checks?.filter(check => check.metric === 'fact-check');
            if (!facts?.length || facts.some(check => !check.evidence)) coverageKnown = false;
            for (const check of facts ?? []) {
                if (check.evidence) declarations.set([check.metric, check.evidence, ...(check.path ?? [])].join('/'), factCheck);
            }
        }
        for (const plan of trial.metricPlan ?? []) {
            declarations.set(plan.metricId, { applicable: !plan.notApplicable, version: plan.version });
        }
        const savedScores = new Map(originalScores.map(score => [score.metricId, score]));
        for (const metricId of new Set([...declarations.keys(), ...savedScores.keys()])) {
            const score = savedScores.get(metricId), declaration = declarations.get(metricId);
            if (declaration?.applicable === false) continue;
            const availability = score && scoreAvailability(score, original);
            if (availability?.state === 'not-applicable' || availability?.state === 'no-opportunity') continue;
            if (!original && score?.status === 'NOT_APPLICABLE' && !declaration) {
                coverageKnown = false;
                continue;
            }
            const definedMetric = metrics.get(metricId);
            const version = score?.version ?? definedMetric?.version ?? declaration?.version ?? 1;
            const key = JSON.stringify([metricId, version]);
            let count = metricCounts.get(key);
            if (!count) {
                count = { name: (definedMetric?.name ?? score?.name ?? (metricId.startsWith('fact-check/') ? '事实核对' : '评测指标')).slice(0, 2000),
                    metricId: metricId.slice(0, 200), version, counted: 0, unmeasured: 0 };
                metricCounts.set(key, count);
            }
            applicableScores++;
            const value = score?.value;
            if (availability?.state !== 'measured' || value === null || value === undefined) {
                count.unmeasured++;
                continue;
            }
            // Guardrail scores already express quality. Catalogued rates retain their original direction in the archive.
            total += definedMetric?.direction === 'down' ? 1 - value : value;
            count.counted++;
            countedScores++;
        }
    }
    const failureModes = [...modeCounts].map(([mode, count]) => ({ mode, count }))
        .sort((left, right) => right.count - left.count || left.mode.localeCompare(right.mode));
    const quality: RunQuality = {
        score: countedScores ? total / countedScores * 100 : null,
        countedScores, applicableScores: coverageKnown ? applicableScores : null,
        executionErrors, scoringErrors, unjudgeable, notRun, failureModes, metrics: [...metricCounts.values()],
    };
    return { quality, failures };
}
