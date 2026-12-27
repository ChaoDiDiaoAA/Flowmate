import { randomUUID } from 'node:crypto';
import { candidateSchema } from './schemas.ts';
import { readTrace, candidateDirectory } from './store.ts';
import { expandCandidate } from './expansion.ts';
import { resolveCandidateCase } from './publication.ts';
import { runLocal } from '../execution/runner.ts';
import type { Replay } from './validation.ts';
import { isRequiredScore } from '../scoring/types.ts';

type ReplayDependencies = Pick<NonNullable<Parameters<typeof runLocal>[2]>, 'preparedAgent' | 'preparedJudge' | 'fetcher'>;
export function createControlledReplay(repo: string, env?: NodeJS.ProcessEnv, dependencies: ReplayDependencies = {},
  plan?: {scorer:string; version:number; repetitions:number; approvalId:string}): Replay {
  return async ({ candidate: value, signal }) => {
    const repeat = plan?.repetitions ?? 1;
    if (!Number.isInteger(repeat) || repeat < 1 || repeat > 20) throw Error('Invalid replay count');
    const candidate = candidateSchema.parse(value);
    if (!candidate.scenario || !candidate.case || candidate.scenario.setup || candidate.scenario.selection.enabledExtensions.length)
      throw Error('Controlled replay requires a validated isolated data scenario');
    const actions = new Set(['user-message', 'invoice-message', 'select-candidate', 'research-plan', 'research-confirm', 'research-replay']);
    if (candidate.scenario.steps.some(step => !actions.has(step.action))) throw Error('External effects cannot be replayed');
    const trace = readTrace(repo, candidate.traceRef.id);
    if (trace.revision !== candidate.traceRef.revision || !trace.complete || trace.gaps.length) throw Error('Replay source is incomplete or stale');
    const target = resolveCandidateCase(repo, candidate, trace);
    const dataset = expandCandidate(repo, candidate, trace, target.caseId ?? 'FM-063', 'candidate-replay', 1,
      candidateDirectory(repo, candidate.kind, candidate.id), false, target.caseVersion, target.goldFiles, target.formalCase);
    const { report, file, stopped } = await runLocal(repo, { dataset, backend: 'local', judge: 'required', repeat,
      executionId: 'candidate-replay-' + randomUUID(), config: { controlledReplay: true } }, { ...dependencies, env, signal });
    const trial = report.trials[0];
    const statuses = report.trials.map(item => {
      const execution = item.execution, required = item.scores.filter(score => isRequiredScore(score, item));
      if (!execution?.started || item.status === 'NOT_RUN') return 'NOT_RUN';
      if (execution.error?.infrastructure || execution.status !== 'completed' ||
          required.some(score => !['PASS','FAIL'].includes(score.status))) return 'ERROR';
      if (item.status === 'PASS' && required.every(score => score.status === 'PASS')) return 'PASS';
      if (item.status === 'FAIL' && required.some(score => score.status === 'FAIL')) return 'FAIL';
      return 'ERROR';
    });
    const status = statuses.length !== repeat || statuses.includes('NOT_RUN') ? 'NOT_RUN'
      : stopped || !report.executionComplete || report.scoring !== 'complete' || report.sourceInvalidation || statuses.includes('ERROR')
        ? 'ERROR' : statuses.includes('FAIL') ? 'FAIL' : 'PASS';
    return { status, kind: 'controlled',
      reason: status === 'PASS' ? 'Actual isolated Host replay passed required assertions.' : status === 'FAIL' ? 'Actual started replay reproduced a measured quality failure.' :
        (status === 'NOT_RUN' ? 'Replay was not executed: ' : 'Replay execution or scoring is incomplete: ') + (trial?.reason ?? 'No original Trial'),
      evidence: { plan, executionId: report.executionId, report: file, stopped, executionComplete: report.executionComplete, scoring: report.scoring,
        sourceInvalidation: report.sourceInvalidation ?? null, trials: report.trials.map(trial => ({ trialId: trial.trialId, status: trial.status,
          started: trial.execution?.started ?? false, executionStatus: trial.execution?.status ?? null, error: trial.execution?.error ?? null, reason: trial.reason,
          requiredScores: trial.scores.filter(score => isRequiredScore(score, trial)).map(score => ({ metricId: score.metricId, status: score.status })) })) } };
  };
}
