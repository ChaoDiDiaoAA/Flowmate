import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { z } from 'zod';
import { appError, fail, ok, evaluationRequests, EvaluationExecutionListSchema, EvaluationExecutionSummarySchema,
    EvaluationExportViewSchema, EvaluationMetricEvidenceSchema, EvaluationMetricSummarySchema, EvaluationResultSchema, EvaluationScoreViewSchema, EvaluationTrialViewSchema,
    EvaluationComparisonSchema, EvaluationExecutionConditionsSchema, type EvaluationExecutionSummary, type EvaluationResult, type EvaluationRequest, type EvaluationExportView,
    type EvaluationTrialView, type EvaluationScoreView, type EvaluationReadPageSchema } from '@flowmate/contracts';
import { inside } from '../dataset-loader/local.ts';
import { discoverSavedExecutions, reportPath } from '../reports/paths.ts';
import { comparison, inspectReport, readReport, readReportMetadata, judgeCallSchema, sdkJudgeConfigurationSchema, nativeJudgeConfigurationSchema, legacyJudgeConfigurationSchema, type ReportInspection, type LocalReport } from '../reports/store.ts';
import { agentModelCapabilitiesSchema } from '../configuration.ts';
import { scanEvidence } from '../execution/evidence-safety.ts';
import { metricCatalog } from '../scoring/catalog.ts';
import { compareExecutionSets } from '../experiments/compare.ts';
import { readSnapshot } from '../reports/archive.ts';
import { summarizeRunQuality } from './quality.ts';

const clipped = (value: string) => scanEvidence(value).value.slice(0, 2000);
const failure = (code: string, message: string) => fail(appError(code, 'runtime', clipped(message), true));
const savedModelSchema = z.object({ model: z.string().min(1).max(200), reasoning: z.string().max(32).optional() });
const savedAnswerSchema = z.object({ answer: z.string().nullish() });
const savedOperationsSchema = z.array(z.object({ kind: z.enum(['span', 'generation', 'tool']), endedAt: z.string().nullable() }));
const savedMetricSource = EvaluationMetricEvidenceSchema.pick({
    metricId: true, trialId: true, numerator: true, denominator: true, missing: true, unit: true, status: true, reason: true,
}).extend({ reason: z.string(), unplanned: z.boolean(), scoreIndex: z.number().int().nonnegative().nullable() }).strip();
const savedMetricAggregation = z.object({
    metrics: z.array(EvaluationMetricSummarySchema.extend({ sources: z.array(savedMetricSource) }).strip()),
}).strip();

function readFormalMetrics(inspection: ReportInspection, metricId?: string) {
    const archived = savedMetricAggregation.safeParse(inspection.metadata.aggregation);
    if (!archived.success || inspection.metadata.sourceInvalidation) return { metrics: null, evidence: [] };
    const trials = new Map(inspection.metadata.trials.map(trial => [trial.trialId, trial]));
    const measured = (source: z.infer<typeof savedMetricSource>) => (source.status === 'PASS' || source.status === 'FAIL')
        && source.denominator !== null && source.denominator > 0 && source.missing !== null && source.missing < source.denominator;
    const method = (source: z.infer<typeof savedMetricSource>) => {
        const trial = trials.get(source.trialId);
        const score = source.scoreIndex === null ? undefined : trial?.scores[source.scoreIndex];
        return (score?.metricId === source.metricId ? score.method : undefined) ??
            trial?.evaluatorPlan?.find(entry => entry.outputs.some(output => output.metricId === source.metricId && output.applicable))?.kind ??
            (source.metricId === 'task-success' && !source.unplanned ? 'deterministic' : null);
    };
    const metrics = archived.data.metrics.map(({ sources, ...metric }) => {
        const counted = sources.filter(measured);
        let measuredSamples = counted.length;
        if (metric.derivedFrom) measuredSamples = metric.value === null ? 0 : new Set(counted.map(source => source.trialId)).size;
        const methods = [...new Set(sources.map(method).filter(value => value !== null))];
        return { ...metric, measuredSamples, methods };
    });
    const evidence = archived.data.metrics.find(item => item.metricId === metricId)?.sources.flatMap(source => {
        const trial = trials.get(source.trialId);
        if (!trial || source.unplanned && source.scoreIndex === null) return [];
        const { metricId, trialId, numerator, denominator, missing, unit, status, reason } = source;
        return [{ metricId, trialId, numerator, denominator, missing, unit, status, reason: clipped(reason),
            caseName: clipped(trial.caseName), repetition: trial.repetition, method: method(source) }];
    }) ?? [];
    return { metrics, evidence };
}
function savedOperations(input: unknown, materials: number) {
    const checked = savedOperationsSchema.safeParse(input);
    if (!checked.success && !materials) return '';
    const observations = checked.success ? checked.data : [];
    return [
        ...observations.filter(item => item.kind === 'tool' || item.kind === 'generation').map((item, index) =>
            (index + 1) + ' · ' + (item.kind === 'tool' ? '工具操作' : '模型回答') + ' · ' + (item.endedAt ? '已记录结束' : '结束未确认')),
        ...(materials ? ['已保存 ' + materials + ' 份结果材料'] : []),
    ].join('\n');
}
function savedExecutionModel(file: string) {
    try {
        const saved = savedModelSchema.parse(readSnapshot(file).configuration);
        return scanEvidence({ name: saved.model, thinking: saved.reasoning ?? null }).value;
    } catch { return undefined; }
}

function comparisonReasons(messages: string[]) {
    const reasons = new Set<string>();
    for (const message of messages) {
        if (/Original configuration|snapshot Case members/i.test(message)) reasons.add('原始运行条件或用例清单缺失。');
        else if (/Dataset, Judge|Dataset group/i.test(message)) reasons.add('评测集、评分条件、环境、用例范围或重复次数不一致。');
        else if (/undeclared source/i.test(message)) reasons.add('运行代码、工作设置、用例材料或评分依据有额外差异。');
        else if (/Case\/Gold|Case members/i.test(message)) reasons.add('原用例、材料或分项评分条件无法成对核对。');
        else if (/unmeasured|measurement|applicability|denominator|assertion/i.test(message)) reasons.add('部分指标未测、不可用或适用范围不同。');
        else reasons.add('原始运行或评分证据不完整。');
    }
    return [...reasons];
}

function compareSavedModels(left: LocalReport, right: LocalReport, leftFile: string, rightFile: string) {
    try {
        if (left.executionId === right.executionId) return { comparable: false, reasons: ['请选择两条不同的运行记录。'], rows: [] };
        const before = readSnapshot(leftFile), after = readSnapshot(rightFile);
        if (!savedModelSchema.safeParse(before.configuration).success || !savedModelSchema.safeParse(after.configuration).success)
            return { comparable: false, reasons: ['原始执行模型配置缺失。'], rows: [] };
        const result = compareExecutionSets([{ report: left, snapshot: before, evidenceRef: left.executionId }],
            [{ report: right, snapshot: after, evidenceRef: right.executionId }], ['model']);
        if (result.status !== 'comparable') return { comparable: false, reasons: comparisonReasons(result.reasons.map(reason => reason.message)), rows: [] };
        const rightTrials = new Map(right.trials.map(trial => [JSON.stringify([trial.caseId, trial.caseVersion, trial.repetition]), trial]));
        const rows = left.trials.map(trial => {
            const other = rightTrials.get(JSON.stringify([trial.caseId, trial.caseVersion, trial.repetition]))!;
            return { caseId: trial.caseId, name: trial.caseName.slice(0, 2000), repetition: trial.repetition, before: trial.status,
                after: other.status, leftTrialId: trial.trialId, rightTrialId: other.trialId };
        });
        const metrics = result.metrics.map(metric => {
            const recorded = left.trials.flatMap(trial => trial.scores).find(score => score.metricId === metric.metricId);
            let samples = 0;
            if (metric.before !== null && metric.after !== null) {
                // The comparison service derives task success from whole-trial outcomes when no score row exists.
                if (metric.metricId === 'task-success' && !recorded) samples = rows.length;
                else samples = left.trials.filter(trial => {
                    const other = rightTrials.get(JSON.stringify([trial.caseId, trial.caseVersion, trial.repetition]));
                    const a = trial.scores.find(score => score.metricId === metric.metricId);
                    const b = other?.scores.find(score => score.metricId === metric.metricId);
                    return a?.value != null && b?.value != null && ['PASS', 'FAIL'].includes(a.status) && ['PASS', 'FAIL'].includes(b.status);
                }).length;
            }
            const name = (metricCatalog.find(item => item.id === metric.metricId)?.name ?? recorded?.name ?? '评测指标').slice(0, 2000);
            return { name, samples, before: metric.before, after: metric.after, applicable: metric.applicable, direction: metric.direction };
        });
        return { comparable: true, reasons: [], evidenceKind: result.evidenceKind, rows, metrics };
    } catch { return { comparable: false, reasons: ['无法读取完整的原始评测证据。'], rows: [] }; }
}
function conditions(inspection: ReportInspection): Pick<EvaluationExecutionSummary, 'conditions' | 'conditionsIssue'> {
    if (inspection.snapshot.issue) return { conditions: null, conditionsIssue: inspection.snapshot.issue };
    try {
        const raw = z.object({ dataset: z.string().optional(), repeat: z.number().optional(), configuration: z.record(z.unknown()),
            judge: z.unknown().optional(), runtimeSource: z.unknown().optional() }).strip().parse(inspection.snapshot.data);
        if (raw.dataset !== undefined && raw.dataset !== inspection.metadata.dataset.id || raw.repeat !== undefined && raw.repeat !== inspection.metadata.repeat)
            throw Error('Foreign saved conditions');
        const schema = EvaluationExecutionConditionsSchema, config = raw.configuration;
        const agent = schema.shape.agent.strip().parse({ ...config, modelCapabilities: config.modelCapabilities === undefined ? null : agentModelCapabilitiesSchema.parse(config.modelCapabilities) });
        const run = schema.shape.run.strip().parse(config);
        const originalSource = raw.runtimeSource === undefined ? null : z.object({ contract: z.literal('flowmate-execution-source/v1'),
            runtime: schema.shape.source.unwrap().shape.runtime, dependencies: schema.shape.source.unwrap().shape.dependencies,
            files: z.array(z.object({ path: z.string().max(1024), text: z.string() }).strip()) }).strip().parse(raw.runtimeSource);
        const source = originalSource === null ? null : { runtime: originalSource.runtime, dependencies: originalSource.dependencies,
            fileCount: originalSource.files.length, paths: originalSource.files.slice(0, 200).map(file => file.path), pathsTruncated: originalSource.files.length > 200 };
        const judge = raw.judge === undefined ? undefined : raw.judge === null ? null
            : z.union([sdkJudgeConfigurationSchema, nativeJudgeConfigurationSchema, legacyJudgeConfigurationSchema]).parse(raw.judge);
        return { conditions: schema.parse(scanEvidence({ agent, run, source, scoring: { version: inspection.metadata.scoringConfiguration.version,
            ...(inspection.metadata.scoringConfiguration.scoringVersion?{scoringVersion:inspection.metadata.scoringConfiguration.scoringVersion}:{}),
            judgeMode: inspection.metadata.scoringConfiguration.judgeMode }, ...(judge === undefined ? {} : { judge: judge === null ? null : {
                api: 'api' in judge ? judge.api : null, model: judge.model, baseUrl: 'baseUrl' in judge ? judge.baseUrl : null, timeoutMs: judge.timeoutMs,
                ...('reasoningEffort' in judge ? {reasoningEffort:judge.reasoningEffort} : {}),
                ...('transport' in judge ? { transport: judge.transport } : {}) } }) }).value), conditionsIssue: null };
    } catch { return { conditions: null, conditionsIssue: 'invalid' }; }
}
export function exportView(value: LocalReport['export'] | null): EvaluationExportView | null {
    if (!value) return null;
    const progress = value.progress;
    return EvaluationExportViewSchema.parse(scanEvidence({ backend: value.backend, status: value.status, target: value.target ?? null,
        progress: progress ? { total: progress.total, accepted: progress.acceptedEventIds.length, rejected: progress.rejectedEventIds.length,
            unconfirmed: progress.total - progress.acceptedEventIds.length - progress.rejectedEventIds.length } : null,
        error: value.error === undefined ? null : clipped(value.error), errorTruncated: (value.error?.length ?? 0) > 2000 }).value);
}
function summary(inspection: Pick<ReportInspection, 'metadata' | 'export'>, evidenceComplete: boolean | null): EvaluationExecutionSummary {
    const metadata = inspection.metadata;
    const passed = metadata.trials.filter(trial => trial.status === 'PASS').length;
    const failed = metadata.trials.filter(trial => trial.status === 'FAIL').length;
    return EvaluationExecutionSummarySchema.parse(scanEvidence({ executionId: metadata.executionId, dataset: metadata.dataset, selection: metadata.selection,
        environment: metadata.environment, repeat: metadata.repeat, startedAt: metadata.startedAt, endedAt: metadata.endedAt,
        executionComplete: metadata.executionComplete, scoring: metadata.scoring, plannedTrials: metadata.trials.length,
        evidenceComplete, outcomes: { passed, failed, unmeasured: metadata.trials.length - passed - failed },
        historyGaps: (metadata.history?.gaps ?? []).map(clipped),
        export: exportView(inspection.export) }).value);
}
const researchReportEvidence = z.object({ present: z.literal(true), actual: z.object({
    task: z.object({ currentReportId: z.number().int().positive().nullable() }),
    reports: z.array(z.object({ reportId: z.number().int().positive(),
        semanticReview: z.object({ status: z.enum(['verified', 'rejected', 'no_findings']) }).nullish(),
    })),
}) });
function trialViews(inspection: ReportInspection): EvaluationTrialView[] {
    return inspection.metadata.trials.map(trial => {
        const full = inspection.fullReport?.trials.find(value => value.trialId === trial.trialId);
        const facts = z.object({ status: z.enum(['completed', 'failed', 'timeout', 'cancelled', 'error', 'not-started']),
            error: z.object({ code: z.string() }).optional(),
            usage: z.record(z.number().finite().nonnegative().nullable()).optional(), artifacts: z.array(z.unknown()).optional() }).passthrough()
            .safeParse(inspection.parts.find(part => part.trialId === trial.trialId && part.kind === 'trial')?.data);
        const observation = z.object({ judgeCalls: z.array(judgeCallSchema).max(1), evidence: z.record(z.unknown()).optional() }).passthrough()
            .safeParse(inspection.parts.find(part => part.trialId === trial.trialId && part.kind === 'observation')?.data);
        const calls = full?.judgeCalls ?? (observation.success ? observation.data.judgeCalls : null);
        const executionError = full?.execution?.error?.code ?? facts.data?.error?.code;
        const executionIssue = ['provider_transport_error', 'provider_network_error'].includes(executionError ?? '') ? 'model-connection' : undefined;
        const research = researchReportEvidence.safeParse(full?.execution?.evidence.research ?? observation.data?.evidence?.research).data?.actual;
        const report = research?.reports.find(item => item.reportId === research.task.currentReportId);
        const researchReport = report ? { saved: true, semanticReview: report.semanticReview?.status ?? null }
            : research?.task.currentReportId === null ? { saved: false, semanticReview: null } : undefined;
        return EvaluationTrialViewSchema.parse(scanEvidence({ trialId: trial.trialId, traceId: trial.traceId, caseId: trial.caseId,
            caseVersion: trial.caseVersion, caseName: clipped(trial.caseName), repetition: trial.repetition, status: trial.status,
            reason: clipped(trial.reason), reasonTruncated: trial.reason.length > 2000,
            executionStatus: full ? full.execution?.status ?? 'not-started' : facts.success ? facts.data.status : null,
            executionIssue, researchReport,
            judgeGenerations: calls === null ? null : calls.reduce((total, call) => total + call.attempts, 0),
            usage: full ? full.execution?.usage ?? null : facts.success ? facts.data.usage ?? null : null,
            artifactReferences: full ? full.execution?.artifacts.length ?? 0 : facts.success ? facts.data.artifacts?.length ?? (facts.data.status === 'not-started' ? 0 : null) : null,
        }).value);
    });
}
function scoreViews(inspection: ReportInspection, trialId?: string): EvaluationScoreView[] {
    return inspection.metadata.trials.filter(trial => !trialId || trial.trialId === trialId).flatMap(trial => trial.scores.map(score =>
        EvaluationScoreViewSchema.parse(scanEvidence({ trialId: trial.trialId, caseId: trial.caseId, repetition: trial.repetition,
            metricId: score.metricId, name: clipped(score.name), version: score.version, method: score.method, required: score.required,
            status: score.status, value: score.value, reason: clipped(score.reason), reasonTruncated: score.reason.length > 2000,
            evidence: score.evidence.map(clipped), evaluatorId: score.evaluatorId ?? null, evaluatorVersion: score.evaluatorVersion ?? null,
            judge:score.judge??null,calibration:score.calibration??null,
            category: score.category ?? (metricCatalog.some(metric => metric.id === score.metricId) ? 'formal' : null),
            applicabilityReason: score.applicabilityReason === undefined ? null : clipped(score.applicabilityReason), statistics: score.statistics ?? null,
        }).value)));
}
export function page(total: number, offset: number, limit: number, unit: 'rows' | 'characters'): z.infer<typeof EvaluationReadPageSchema> {
    if (offset > total) throw Error('Read offset is beyond the saved view');
    const end = Math.min(offset + limit, total);
    return { offset, limit, total, nextOffset: end < total ? end : null, complete: end === total, unit };
}
function sameSources(file: string, inspection: ReportInspection) {
    return inspection.sources.every(source => {
        let content: string | null;
        try { content = readFileSync(inside(dirname(file), source.reference), 'utf8'); }
        catch (error) {
            if (!error || typeof error !== 'object' || !('code' in error) || error.code !== 'ENOENT') throw error;
            content = null;
        }
        return content === source.content;
    });
}

export function createEvaluationReader(repo: string, sessionId: string) {
    type ListItem = z.infer<typeof EvaluationExecutionListSchema>['items'][number];
    let list: { viewId: string; locations: ReturnType<typeof discoverSavedExecutions>; shown: Map<string, ListItem> } | null = null;
    const listItem = (location: ReturnType<typeof discoverSavedExecutions>[number]): ListItem => {
        if (location.error || !location.report) return { executionId: location.executionId, summary: null, error: location.error };
        try {
            const metadata = readReportMetadata(location.report);
            if (metadata.metadata.executionId !== location.executionId) throw Error('Saved report identity differs from its directory');
            return { executionId: location.executionId, summary: { ...summary(metadata, null), executionModel: savedExecutionModel(location.report) }, error: null };
        } catch (error) { return { executionId: location.executionId, summary: null, error: clipped('Saved report read failed: ' + String(error)) }; }
    };
    let view: { viewId: string; file: string; request: Pick<EvaluationRequest<'query_evaluation_result'>, 'executionId' | 'trialId' | 'view' | 'failureMode' | 'metricId'>;
        inspection: ReportInspection; summary: EvaluationExecutionSummary; trials: EvaluationTrialView[]; scores: EvaluationScoreView[]; text: string;
        formal?: ReturnType<typeof readFormalMetrics> } | null = null;
    return {
        listExecutions(input: unknown = {}) {
            const checked = evaluationRequests.list_evaluation_executions.safeParse(input);
            if (!checked.success) return failure('input_invalid', '执行列表请求无效。');
            const request = checked.data;
            try {
                if (request.viewId) {
                    if (!list || list.viewId !== request.viewId) return failure('evaluation_view_expired', '原列表视图已失效，请刷新。');
                } else {
                    if (request.offset !== 0) return failure('evaluation_view_expired', '后续分页需要原列表视图身份。');
                    list = { viewId: randomUUID(), locations: discoverSavedExecutions(repo), shown: new Map() };
                }
                const current = list!;
                if (request.viewId && (!isDeepStrictEqual(current.locations, discoverSavedExecutions(repo)) || current.locations.some(location =>
                    current.shown.has(location.executionId) && !isDeepStrictEqual(current.shown.get(location.executionId), listItem(location)))))
                    return failure('evaluation_view_changed', '报告目录或已显示的摘要已变化，请刷新列表。');
                const paging = page(current.locations.length, request.offset, request.limit, 'rows');
                const items = current.locations.slice(request.offset, request.offset + request.limit).map(location => {
                    const item = current.shown.get(location.executionId) ?? listItem(location); current.shown.set(location.executionId, item); return item;
                });
                return ok(EvaluationExecutionListSchema.parse({ version: 1, sessionId, viewId: current.viewId, page: paging,
                    items }));
            } catch (error) { return failure('evaluation_report_invalid', String(error)); }
        },
        result(input: unknown) {
            const checked = evaluationRequests.query_evaluation_result.safeParse(input);
            if (!checked.success) return failure('input_invalid', '结果读取请求无效。');
            const request = checked.data;
            const identity = { executionId: request.executionId, trialId: request.trialId, view: request.view, failureMode: request.failureMode, metricId: request.metricId };
            if (request.failureMode && (request.view !== 'summary' || request.trialId) ||
                (request.view === 'metric' ? !!request.trialId || !metricCatalog.some(metric => metric.id === request.metricId) : request.metricId !== undefined) ||
                request.view === 'quality' && (request.trialId || request.viewId || request.offset))
                return failure('input_invalid', '结果读取范围无效。');
            try {
                if (request.viewId) {
                    if (!view || view.viewId !== request.viewId || !isDeepStrictEqual(view.request, identity)) return failure('evaluation_view_expired', '原结果视图已失效，请刷新。');
                    if (reportPath(repo, request.executionId) !== view.file || !sameSources(view.file, view.inspection))
                        return failure('evaluation_view_changed', '原报告或证据已变化，请刷新结果。');
                } else {
                    if (request.offset !== 0) return failure('evaluation_view_expired', '后续分页需要原结果视图身份。');
                    const file = reportPath(repo, request.executionId), inspection = inspectReport(file);
                    if (inspection.metadata.executionId !== request.executionId) throw Error('Saved report identity differs from the requested Execution');
                    if (request.trialId && !inspection.metadata.trials.some(trial => trial.trialId === request.trialId)) return failure('evaluation_trial_unknown', '该Trial不属于原Execution。');
                    const runSummary = summary(inspection, inspection.fullReport !== null);
                    const { quality, failures } = summarizeRunQuality(inspection);
                    Object.assign(runSummary, conditions(inspection), { quality });
                    // The overview can read independently of a paged or single-Trial detail view.
                    if (request.view === 'quality') return ok(EvaluationResultSchema.parse(scanEvidence({
                        version: 1, sessionId, viewId: randomUUID(), executionId: request.executionId, trialId: null, view: request.view,
                        page: page(0, 0, request.limit, 'rows'), summary: runSummary, trials: [], scores: [], text: '',
                        metrics: readFormalMetrics(inspection).metrics, gaps: [], sourceInvalidation: inspection.metadata.sourceInvalidation ?? null,
                    }).value));
                    if (request.view === 'metric') {
                        view = { viewId: randomUUID(), file, request: identity, inspection, summary: runSummary,
                            trials: [], scores: [], text: '', formal: readFormalMetrics(inspection, request.metricId) };
                    } else {
                        const trials = trialViews(inspection).filter(trial => {
                            if (!request.failureMode) return true;
                            const modes = failures.get(trial.trialId);
                            if (request.failureMode === 'failed') return trial.status === 'FAIL';
                            if (request.failureMode === 'unmeasured') return trial.status !== 'PASS' && trial.status !== 'FAIL';
                            if (request.failureMode !== 'all') return modes?.has(request.failureMode) ?? false;
                            return !!modes?.size || trial.status !== 'PASS';
                        });
                        const parts = inspection.parts.filter(part => !request.trialId || part.trialId === request.trialId);
                        const full = inspection.fullReport?.trials.filter(trial => !request.trialId || trial.trialId === request.trialId);
                        const currentTrial = request.trialId ? full?.[0]?.execution : null;
                        const partialAnswer = savedAnswerSchema.safeParse(parts.find(part => part.kind === 'trial')?.data);
                        const text = request.view === 'answer' ? request.trialId
                            ? currentTrial?.answer ?? (partialAnswer.success ? partialAnswer.data.answer ?? '' : '') : ''
                            : request.view === 'evidence' ? request.trialId ? savedOperations(currentTrial?.observations
                                ?? parts.find(part => part.kind === 'events')?.data, currentTrial?.artifacts.length ?? parts.filter(part => part.kind === 'artifact').length) : ''
                            : request.view === 'summary' ? request.trialId ? JSON.stringify(inspection.metadata.trials.find(trial => trial.trialId === request.trialId), null, 2) : ''
                            : request.view === 'scores' ? '' : JSON.stringify(request.view === 'events' ? full ? full.flatMap(trial => trial.execution?.observations ?? []) : parts.filter(part => part.kind === 'events').map(part => part.data)
                                : request.view === 'artifacts' ? full ? full.flatMap(trial => trial.execution?.artifacts ?? []) : parts.filter(part => part.kind === 'artifact').map(part => part.data)
                                    : full ? full.map(trial => ({ trialId: trial.trialId, evidence: trial.execution?.evidence ?? null, judgeCalls: trial.judgeCalls }))
                                        : parts.filter(part => part.kind === 'observation').map(part => ({ trialId: part.trialId, observation: part.data })), null, 2);
                        view = { viewId: randomUUID(), file, request: identity, inspection, summary: runSummary,
                            trials, scores: scoreViews(inspection, request.trialId), text: scanEvidence(text).value };
                    }
                }
                const current = view!;
                let rows: EvaluationTrialView[] | EvaluationScoreView[] | NonNullable<typeof current.formal>['evidence'] | null = current.formal?.evidence ?? null;
                if (request.view === 'summary' && !request.trialId) rows = current.trials;
                if (request.view === 'scores') rows = current.scores;
                const limit = rows ? Math.min(request.limit, 200) : request.limit, paging = page(rows?.length ?? current.text.length, request.offset, limit, rows ? 'rows' : 'characters');
                let metrics: EvaluationResult['metrics'] = current.formal?.metrics ?? null;
                if (!current.formal) {
                    const aggregation = z.object({ metrics: z.array(EvaluationMetricSummarySchema.strip()) }).passthrough().safeParse(current.inspection.metadata.aggregation);
                    if (aggregation.success) metrics = aggregation.data.metrics;
                }
                const result: EvaluationResult = EvaluationResultSchema.parse(scanEvidence({ version: 1, sessionId, viewId: current.viewId,
                    executionId: request.executionId, trialId: request.trialId ?? null, view: request.view, failureMode: request.failureMode,
                    page: paging, summary: current.summary,
                    trial: request.trialId ? current.trials.find(item => item.trialId === request.trialId) : undefined,
                    trials: request.view === 'summary' && !request.trialId ? current.trials.slice(request.offset, request.offset + limit) : [],
                    scores: request.view === 'scores' ? current.scores.slice(request.offset, request.offset + limit) : [], text: rows ? '' : current.text.slice(request.offset, request.offset + limit),
                    metrics,
                    ...(current.formal ? { metricId: request.metricId, metricEvidence: current.formal.evidence.slice(request.offset, request.offset + limit) } : {}),
                    gaps: current.inspection.gaps, sourceInvalidation: current.inspection.metadata.sourceInvalidation ?? null }).value);
                return ok(result);
            } catch (error) { return failure('evaluation_report_invalid', String(error)); }
        },
        compare(input: unknown) {
            const checked = evaluationRequests.compare_evaluation.safeParse(input);
            if (!checked.success) return failure('input_invalid', '报告比较请求无效。');
            try {
                const leftFile = reportPath(repo, checked.data.left), rightFile = reportPath(repo, checked.data.right);
                const left = readReport(leftFile), right = readReport(rightFile);
                if (left.executionId !== checked.data.left || right.executionId !== checked.data.right) throw Error('Comparison report identity differs');
                if (checked.data.mode === 'models') return ok(EvaluationComparisonSchema.parse(scanEvidence({
                    version: 1, sessionId, ...checked.data, ...compareSavedModels(left, right, leftFile, rightFile),
                }).value));
                return ok(EvaluationComparisonSchema.parse({ version: 1, sessionId, ...checked.data, rows: comparison(left, right) }));
            } catch (error) { return failure('evaluation_not_comparable', String(error)); }
        },
    };
}
