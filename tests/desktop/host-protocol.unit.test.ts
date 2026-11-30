import { describe, expect, it } from 'bun:test';
import { parseHostCommand, parseWorkspaceHostResult } from '../../apps/host/protocol.ts';
import * as historyProtocol from '../../apps/host/protocol.ts';
import { randomUUID } from 'node:crypto';
import type { PreparedInvoiceMaterial } from '@flowmate/contracts';
import { RuntimeEventsQuerySchema, RuntimeEventsSubscriptionRequestSchema, RuntimeEventsReadResultSchema,
  RuntimeEventsWakeSchema, RuntimeSubscriptionResultSchema, RuntimeToolPageResultSchema, RuntimeToolResultSchema,
  RunToolCallsRequestSchema, RunToolCallRequestSchema } from '@flowmate/contracts';

it('accepts a model thinking choice only on a new desktop prompt', () => {
  const envelope = { version: 1, requestId: 'desktop-thinking', type: 'submit_session_input' };
  const target = { sessionId: 1, clientSequence: 1, text: 'Review the evidence.' };
  const input = { ...target, mode: 'prompt', modelId: 'configured-model' };
  expect(parseHostCommand({ ...envelope, input: { ...input, thinkingLevel: 'high' } }))
    .toMatchObject({ input: { thinkingLevel: 'high' } });
  expect(parseHostCommand({ ...envelope, input })).not.toBeNull();
  expect(parseHostCommand({ ...envelope, input: { ...input, thinkingLevel: 'extreme' } })).toBeNull();
  for (const mode of ['steer', 'followUp']) {
    expect(parseHostCommand({ ...envelope, input: { ...target, mode, runId: 1, thinkingLevel: 'high' } })).toBeNull();
  }
});

it('prepared invoice import accepts only a bounded frozen source and sequential uniquely identified pages', () => {
  const input: PreparedInvoiceMaterial = { contract: 'flowmate-prepared-invoice/v1', sample: 'synthetic-text',
    original: { name: 'source.md', base64: Buffer.from('Synthetic invoice').toString('base64') },
    sourceText: 'Synthetic invoice', pages: [{ page: 1, blocks: [{ id: 'b1', kind: 'text', text: 'Synthetic invoice',
      sourceIndex: 0, sourceType: 'prepared-text', bbox: null }] }] };
  const command = { version: 1, requestId: 'prepared-invoice', type: 'import_prepared_invoice_material', input } as const;
  expect(parseHostCommand(command)).toEqual(command);
  expect(parseHostCommand({ ...command, input: { ...input, gold: { amount: 42 } } })).toBeNull();
  expect(parseHostCommand({ ...command, input: { ...input, pages: [{ ...input.pages[0], page: 2 }] } })).toBeNull();
  expect(parseHostCommand({ ...command, input: { ...input, pages: [{ page: 1, blocks: [input.pages[0]!.blocks[0], input.pages[0]!.blocks[0]] }] } })).toBeNull();
  expect(parseHostCommand({ ...command, input: { ...input, original: { ...input.original, name: '../gold.json' } } })).toBeNull();
});

it('P13 validates the three child commands without accepting model-owned identities or replay controls', () => {
  for (const command of [
    { type: 'list_subagents', input: { parentRunId: 1, parentSessionId: 1 } },
    { type: 'query_subagent', input: { parentRunId: 1, parentSessionId: 1, childRunId: 2 } },
    { type: 'cancel_subagent', input: { parentRunId: 1, childRunId: 2 } },
  ]) {
    expect(parseHostCommand({ version: 1, requestId: 'p13', ...command })).not.toBeNull();
    for (const key of ['pluginAgentId', 'childNativeSessionId', 'scope', 'resume', 'run_in_background'])
      expect(parseHostCommand({ version: 1, requestId: 'p13', ...command, input: { ...command.input, [key]: 'untrusted' } })).toBeNull();
    expect(parseHostCommand({ version: 1, requestId: 'p13', ...command, additional: true })).toBeNull();
  }
});

it('P11 validates all five resource commands, results and original owner identity', () => {
  const ref = { kind: 'prompt', id: 'invoice', version: 'v1' }, owner = { sessionId: 1, runId: 2 };
  const file = { ref, path: 'prompt.md' }, commands = [
    { type: 'list_resources' }, { type: 'read_resource_file', input: file },
    { type: 'update_resource_selection', input: { expectedRevision: 1, selection: { prompt: ref, enabledSkills: [] } } },
    { type: 'query_run_resources', input: owner }, { type: 'read_run_resource_file', input: { ...owner, ...file } },
  ];
  for (const command of commands) {
    expect(parseHostCommand({ version: 1, requestId: 'p11', ...command })).not.toBeNull();
    expect(parseHostCommand({ version: 1, requestId: 'p11', ...command, extra: 'private' })).toBeNull();
  }
  const parse = Reflect.get(historyProtocol, 'parseResourceHostResult'), matches = Reflect.get(historyProtocol, 'matchesResourceResponse');
  expect(typeof parse).toBe('function'); expect(typeof matches).toBe('function');
  if (typeof parse !== 'function' || typeof matches !== 'function') throw new Error('Resource boundary is missing.');
  const command = parseHostCommand({ version: 1, requestId: 'p11', type: 'query_run_resources', input: owner })!;
  const result = { ok: true, data: { ...owner, frozen: null, evidence: null, gap: 'legacy-not-collected' } } as const;
  expect(parse(command.type, result)).toEqual(result); expect(matches(command, result)).toBe(true);
  expect(matches(command, { ...result, data: { ...result.data, runId: 3 } })).toBe(false);
  expect(parse(command.type, { ...result, data: { ...result.data, sdk: 'private' } })).toBeNull();
});

describe('P7 Workspace protocol', () => {
  it('accepts only the parameterless restore command and registered selections', () => {
    const envelope = { version: 1, requestId: 'p7-restore', type: 'restore_workspace' } as const;
    expect(parseHostCommand(envelope)).toEqual(envelope);
    expect(parseHostCommand({ ...envelope, path: 'outside' })).toBeNull();
    const input = { expectedRevision: 3, change: { kind: 'selection', selection: {
      formatVersion: 1, kind: 'field', target: 'candidate', targetId: 4, targetVersion: 2, fieldPath: 'fields.taxAmount',
    } } };
    expect(parseHostCommand({ version: 1, requestId: 'p7-select', type: 'update_workspace', input })).not.toBeNull();
    expect(parseHostCommand({ version: 1, requestId: 'p7-select', type: 'update_workspace', input: { ...input, extra: true } })).toBeNull();
  });
  it('uses the actual parsed-page maximum and cursor schema', () => {
    const command = { version: 1, requestId: 'p7-page', type: 'read_document_page',
      input: { documentId: 1, page: 2, afterBlockId: 'b50', limit: 50 } };
    expect(parseHostCommand(command)).not.toBeNull();
    expect(parseHostCommand({ ...command, input: { ...command.input, limit: 51 } })).toBeNull();
    expect(parseHostCommand({ ...command, input: { ...command.input, afterBlockId: 'anything' } })).toBeNull();
  });
  it('rejects malformed read, update and restore response payloads', () => {
    const workspace = { documentRef: null, jobId: null, sessionId: null, candidateRef: null,
      activeView: 'original', selection: null, revision: 0, updatedAt: '2026-10-03T00:00:00.000Z',
      invalidReferences: [], nextTaskSequence: 1 };
    for (const type of ['read_workspace', 'update_workspace']) {
      expect(parseWorkspaceHostResult(type, { ok: true, data: workspace })).toEqual({ ok: true, data: workspace });
      expect(parseWorkspaceHostResult(type, { ok: true, data: { ...workspace, revision: -1 } })).toBeNull();
      expect(parseWorkspaceHostResult(type, { ok: true, data: { ...workspace, selection: { kind: 'unknown' } } })).toBeNull();
      expect(parseWorkspaceHostResult(type, { ok: true, data: workspace, extra: true })).toBeNull();
    }
    expect(parseWorkspaceHostResult('restore_workspace', { ok: true, data: { workspace, clearedReferences: ['selection_location_missing'] } }))
      .toEqual({ ok: true, data: { workspace, clearedReferences: ['selection_location_missing'] } });
    expect(parseWorkspaceHostResult('restore_workspace', { ok: true, data: workspace })).toBeNull();
  });
});

describe('P8 Context commands', () => {
  it.each(['list_context_snapshots', 'list_context_requests'] as const)('normalizes %s and rejects forged request fields', type => {
    const input = { sessionId: 1, ...(type === 'list_context_requests' ? { runId: 2 } : {}) };
    expect(parseHostCommand({ version: 1, requestId: 'context-page', type, input }))
      .toMatchObject({ version: 1, requestId: 'context-page', type, input: { ...input, limit: 20 } });
    for (const patch of [{ limit: 21 }, { limit: 0 }, { extra: true }, { beforeId: 0 }, { beforeRequestSequence: 0 }])
      expect(parseHostCommand({ version: 1, requestId: 'context-page', type, input: { ...input, ...patch } })).toBeNull();
  });
  it('requires original detail identities without accepting internal material', () => {
    const command = { version: 1 as const, requestId: 'context-detail', type: 'query_context_snapshot' as const, input: { sessionId: 1, runId: 2, snapshotId: 3 } };
    expect(parseHostCommand(command)).toEqual(command);
    expect(parseHostCommand({ ...command, input: { ...command.input, promptText: 'forged' } })).toBeNull();
    expect(parseHostCommand({ ...command, input: { sessionId: 1, snapshotId: 3 } })).toBeNull();
  });
});

describe('versioned desktop Host protocol', () => {
  it('shares new Run budget bounds across chat, ordinary Run, and Fill while active inputs cannot override them', () => {
    const overrides = { budget: { maxModelCalls: 64, maxToolCalls: 100, toolTimeoutMs: 1_800_000 }, timeoutMs: 1_800_000, stopGraceMs: 10_000 };
    const workspace = { revision: 2, documentRef: { id: 4, version: 'v1' }, jobId: 7, candidateRef: { id: 9, sequence: 1 }, sessionId: 12 };
    const commands = [
      { type: 'submit_session_input', input: { sessionId: 12, clientSequence: 4, mode: 'prompt', text: 'Review', modelId: 'model', goalMode: 'answer', ...overrides } },
      { type: 'start_run', input: { sessionId: 12, text: 'Review', modelId: 'model', goalMode: 'answer', ...overrides } },
      { type: 'submit_invoice_form_input', input: { modelId: 'model', clientSequence: 4, target: { formInstanceId: 'form-1', expectedRevision: 0 }, workspace, ...overrides } },
    ];
    for (const command of commands) {
      const envelope = { version: 1, requestId: 'budget-input', expectedSettingsRevision: 4, expectedCredentialRef: '00000000000000000000000000000020', ...command };
      expect(parseHostCommand(envelope)).not.toBeNull();
      expect(parseHostCommand({ ...envelope, input: { ...command.input, budget: { maxModelCalls: 65 } } })).toBeNull();
      expect(parseHostCommand({ ...envelope, input: { ...command.input, timeoutMs: 1_800_001 } })).toBeNull();
    }
    for (const mode of ['steer', 'followUp']) expect(parseHostCommand({ version: 1, requestId: 'active-budget', type: 'submit_session_input',
      input: { sessionId: 12, clientSequence: 5, mode, runId: 21, text: 'Next', budget: {} } })).toBeNull();
  });
  it('validates stable ordinary and active inputs without allowing active configuration changes', () => {
    const prompt = { version: 1, requestId: 'input-prompt', type: 'submit_session_input',
      input: { sessionId: 12, clientSequence: 4, mode: 'prompt', text: 'First input', modelId: 'profile-1', goalMode: 'answer' },
      expectedSettingsRevision: 4, expectedCredentialRef: '00000000000000000000000000000020' } as const;
    expect(parseHostCommand(prompt)).toEqual(prompt);
    expect(parseHostCommand({ ...prompt, expectedSettingsRevision: undefined, expectedCredentialRef: undefined })).not.toBeNull();
    expect(parseHostCommand({ ...prompt, input: { ...prompt.input, desktopRequestIdentity: 'forged request' } })).toBeNull();
    for (const mode of ['steer', 'followUp'] as const) {
      const active = { version: 1, requestId: `input-${mode}`, type: 'submit_session_input',
        input: { sessionId: 12, clientSequence: 5, mode, runId: 21, text: 'Additional input' } } as const;
      expect(parseHostCommand(active)).toEqual(active);
      for (const field of [{ modelId: 'profile-2' }, { goalMode: 'answer' }, { timeoutMs: 1000 },
        { stopGraceMs: 1000 }, { workingDirectory: 'D:\\work' }, { config: {} }, { formTarget: {} }])
        expect(parseHostCommand({ ...active, input: { ...active.input, ...field } })).toBeNull();
      expect(parseHostCommand({ ...active, expectedSettingsRevision: 4, expectedCredentialRef: '00000000000000000000000000000020' })).toBeNull();
    }
    expect(parseHostCommand({ ...prompt, input: { ...prompt.input, clientSequence: 0 } })).toBeNull();
    expect(parseHostCommand({ ...prompt, input: { ...prompt.input, mode: 'steer' } })).toBeNull();
    expect(parseHostCommand({ ...prompt, expectedCredentialRef: undefined })).toBeNull();
    expect(parseHostCommand({ ...prompt, input: { ...prompt.input, formTarget: {} } })).toBeNull();
  });

  it('bounds input lookup and listing and exposes strict archive and saved-position commands', () => {
    const query = { version: 1, requestId: 'input-query', type: 'query_session_input' } as const;
    expect(parseHostCommand({ ...query, input: { sessionId: 12, inputId: 9 } })).not.toBeNull();
    expect(parseHostCommand({ ...query, input: { sessionId: 12, clientSequence: 4, inputId: 9 } })).toBeNull();
    const list = { version: 1, requestId: 'input-list', type: 'list_session_inputs', input: { sessionId: 12 } } as const;
    expect(parseHostCommand(list)).toMatchObject({ ...list, input: { sessionId: 12, limit: 50 } });
    expect(parseHostCommand({ ...list, input: { sessionId: 12, runId: 21, beforeInputId: 9, limit: 100 } })).not.toBeNull();
    for (const input of [{ sessionId: 12, limit: 101 }, { sessionId: 12, beforeInputId: null }, { sessionId: 12, mode: 'prompt' }])
      expect(parseHostCommand({ ...list, input })).toBeNull();
    const archive = { version: 1, requestId: 'archive', type: 'set_session_status',
      input: { sessionId: 12, expectedStatus: 'active', status: 'archived' } } as const;
    expect(parseHostCommand(archive)).toEqual(archive);
    expect(parseHostCommand({ ...archive, input: { ...archive.input, status: 'hidden' } })).toBeNull();
    expect(parseHostCommand({ ...archive, input: { ...archive.input, hiddenAt: null } })).toBeNull();
    const branch = { version: 1, requestId: 'branch', type: 'branch_session',
      input: { sessionId: 12, expectedLeafId: 'leaf-2', expectedEntryCount: 5, expectedCommitRevision: 7, targetEntryId: 'assistant-1' } } as const;
    expect(parseHostCommand(branch)).toEqual(branch);
    expect(parseHostCommand({ ...branch, input: { ...branch.input, newSessionId: 13 } })).toBeNull();
    expect(parseHostCommand({ ...branch, input: { ...branch.input, expectedEntryCount: -1 } })).toBeNull();
  });

  it('validates human candidate commands and original-operation lookup without model or Run fields', () => {
    const base = { operationRef: 'human-fixture-1', jobId: 7, candidateId: 9, expectedCandidateId: 9, expectedRevision: 3 };
    for (const command of [
      { type: 'accept_invoice_candidate', input: { ...base, dirty: false } },
      { type: 'reject_invoice_candidate', input: { ...base, reason: 'Reviewed and incorrect' } },
      { type: 'export_invoice_candidate', input: { operationRef: base.operationRef, candidateId: 9, format: 'json' } },
      { type: 'query_invoice_candidate_operation', input: { kind: 'accept', request: { ...base, dirty: false } } },
    ]) {
      expect(parseHostCommand({ version: 1, requestId: 'human-wire', ...command })).not.toBeNull();
      expect(parseHostCommand({ version: 1, requestId: 'human-wire', ...command, input: { ...command.input, runId: 2 } })).toBeNull();
    }
    expect(parseHostCommand({ version: 1, requestId: 'human-wire', type: 'accept_invoice_candidate', input: { ...base, dirty: true } })).toBeNull();
  });
  it('separates trusted Fill admission from ordinary Send and validates private application replies', () => {
    const input = { modelId: 'profile-1', clientSequence: 3, target: { formInstanceId: 'form-1', expectedRevision: 0 },
      workspace: { revision: 2, documentRef: { id: 4, version: 'v1' }, jobId: 7, candidateRef: { id: 9, sequence: 1 }, sessionId: 12 } };
    const command = { version: 1, requestId: 'fill-1', type: 'submit_invoice_form_input', input,
      expectedSettingsRevision: 4, expectedCredentialRef: '00000000000000000000000000000020' } as const;
    expect(parseHostCommand(command)).toEqual(command);
    expect(parseHostCommand({ ...command, input: { ...input, goalMode: 'answer' } })).toBeNull();
    expect(parseHostCommand({ ...command, input: { ...input, candidate: {} } })).toBeNull();
    expect(parseHostCommand({ ...command, input: { ...input, clientSequence: 0 } })).toBeNull();
    const receipt = { runId: 101, toolCallId: 21, formInstanceId: 'form-1', candidateId: 9, candidateSequence: 1,
      observedAt: '2026-10-01T00:00:00.000Z', outcome: 'unknown' } as const;
    const reply = { version: 1, requestId: 'application-1', type: 'invoice_form_response', receipt } as const;
    expect(parseHostCommand(reply)).toEqual(reply);
    expect(parseHostCommand({ ...reply, receipt: { ...receipt, outcome: 'applied' } })).toBeNull();
    expect(parseHostCommand({ ...reply, execute: 'arbitrary script' })).toBeNull();
    expect(parseHostCommand({ version: 1, requestId: 'lookup-1', type: 'query_invoice_form_application',
      input: { runId: 101, toolCallId: 21 } })).not.toBeNull();
    expect(parseHostCommand({ version: 1, requestId: 'lookup-2', type: 'query_session_input',
      input: { sessionId: 12, clientSequence: 3 } })).not.toBeNull();
  });
  it('accepts optional working directories on ordinary Runs and rejects retired or forged permissions', () => {
    expect(parseHostCommand({ version: 1, requestId: 'local-new', type: 'create_local_task_session', input: { title: 'Local task' } })).toBeNull();
    expect(parseHostCommand({ version: 1, requestId: 'native-tools', type: 'query_native_tools' })).not.toBeNull();
    expect(parseHostCommand({ version: 1, requestId: 'local-new', type: 'create_local_task_session', input: { title: 'Local task', toolProfile: 'trusted-local' } })).toBeNull();
    const request = { version: 1, requestId: 'local-start', type: 'start_run', input: {
      sessionId: 5, text: 'Read this directory.', modelId: 'profile-1', goalMode: 'answer',
      workspace: { revision: 0, documentRef: null, jobId: null, candidateRef: null, sessionId: 5 },
      workingDirectory: 'D:\\work',
    }, expectedSettingsRevision: 4, expectedCredentialRef: '00000000000000000000000000000020' } as const;
    expect(parseHostCommand(request)).toEqual(request);
    for (const input of [
      { ...request.input, goalMode: 'unknown' },
      { ...request.input, goalMode: 'local-task' },
      { ...request.input, workingDirectory: 'relative' },
      { ...request.input, workingDirectory: ' ' },
      { ...request.input, localTask: { workingDirectory: 'D:\\work' } },
      { ...request.input, commandAccess: 'all' },
      { ...request.input, workspace: undefined },
    ]) expect(parseHostCommand({ ...request, input })).toBeNull();
  });
  it('accepts only bounded native message queries', () => {
    const request = { version: 1, requestId: 'messages-1', type: 'list_session_messages', input: { sessionId: 4 } };
    expect(parseHostCommand(request)).toMatchObject({ ...request, input: { sessionId: 4, limit: 50 } });
    for (const input of [{ sessionId: 0 }, { sessionId: 4, limit: 101 }, { sessionId: 4, limit: null },
      { sessionId: 4, beforeEntryId: 'x'.repeat(129) }, { sessionId: 4, beforeEntryId: null }, { sessionId: 4, role: 'assistant' }]) {
      expect(parseHostCommand({ ...request, input })).toBeNull();
    }
  });
  it('accepts only typed commands and bounded identifiers', () => {
    expect(parseHostCommand({ version: 1, requestId: 'rpc-1', type: 'query_run', runId: 2 })).toEqual({
      version: 1, requestId: 'rpc-1', type: 'query_run', runId: 2,
    });
    expect(parseHostCommand({ version: 1, requestId: 'rpc-2', type: 'query_run', runId: -1 })).toBeNull();
    expect(parseHostCommand({ version: 1, requestId: 'rpc-3', type: 'query_run', runId: 1, sql: 'DROP TABLE runs' })).toBeNull();
    expect(parseHostCommand({ version: 2, requestId: 'rpc-4', type: 'get_state' })).toBeNull();
  });

  it('accepts provider requests without putting credentials in the command', () => {
    const value = {
      version: 1,
      requestId: 'run-request-1',
      type: 'call_provider',
      input: { goal: 'Reply briefly', text: 'Hello', modelId: 'model-1' },
    } as const;
    expect(parseHostCommand(value)).toEqual(value);
    expect(parseHostCommand({ ...value, input: { ...value.input, modelId: '../outside' } })).toBeNull();
    expect(parseHostCommand({ ...value, apiKey: 'synthetic-test-key' })).toBeNull();
  });

  it('allows only a bounded material identifier for access revocation', () => {
    expect(parseHostCommand({ version: 1, requestId: 'revoke-1', type: 'revoke_document_use', documentId: 8 }))
      .toEqual({ version: 1, requestId: 'revoke-1', type: 'revoke_document_use', documentId: 8 });
    expect(parseHostCommand({ version: 1, requestId: 'revoke-2', type: 'revoke_document_use', documentId: 0 })).toBeNull();
    expect(parseHostCommand({ version: 1, requestId: 'revoke-3', type: 'revoke_document_use', documentId: 8, sessionId: 3 })).toBeNull();
  });

  it('accepts strict session and Agent commands without embedded credentials', () => {
    expect(parseHostCommand({ version: 1, requestId: 'new-1', type: 'create_session', input: { title: 'Invoice' } }))
      .toEqual({ version: 1, requestId: 'new-1', type: 'create_session', input: { title: 'Invoice' } });
    expect(parseHostCommand({ version: 1, requestId: 'sessions-1', type: 'list_sessions', input: { limit: 20 } })).not.toBeNull();
    expect(parseHostCommand({ version: 1, requestId: 'query-session-1', type: 'query_session', sessionId: 5 })).not.toBeNull();
    expect(parseHostCommand({ version: 1, requestId: 'rename-session-1', type: 'rename_session', input: { sessionId: 5, title: 'Invoice review' } })).not.toBeNull();
    expect(parseHostCommand({ version: 1, requestId: 'rename-session-2', type: 'rename_session', input: { sessionId: 5, title: '  ' } })).toBeNull();
    expect(parseHostCommand({ version: 1, requestId: 'delete-1', type: 'delete_session', sessionId: 5 })).toEqual({ version: 1, requestId: 'delete-1', type: 'delete_session', sessionId: 5 });
    expect(parseHostCommand({ version: 1, requestId: 'delete-2', type: 'delete_session', sessionId: -1 })).toBeNull();
    expect(parseHostCommand({ version: 1, requestId: 'runs-1', type: 'list_session_runs', input: { sessionId: 5, limit: 20 } })).not.toBeNull();
    expect(parseHostCommand({ version: 1, requestId: 'trace-1', type: 'query_prompt_trace', runId: 5, callSequence: 1 })).not.toBeNull();
    expect(parseHostCommand({ version: 1, requestId: 'trace-2', type: 'query_prompt_trace', runId: 5, raw: true })).toBeNull();
    expect(parseHostCommand({ version: 1, requestId: 'runtime-1', type: 'query_runtime_state' })).not.toBeNull();

    const start = {
      version: 1,
      requestId: 'agent-1',
      type: 'start_run',
      input: {
        sessionId: 5, text: 'Invoice summary', modelId: 'profile-1', timeoutMs: 60_000,
        workspace: { revision: 0, documentRef: null, jobId: null, candidateRef: null, sessionId: 5 }, goalMode: 'answer',
      },
      expectedSettingsRevision: 4,
      expectedCredentialRef: '00000000000000000000000000000020',
    } as const;
    expect(parseHostCommand(start)).toEqual(start);
    expect(parseHostCommand({ ...start, apiKey: 'synthetic-test-key' })).toBeNull();
    expect(parseHostCommand({ ...start, input: { ...start.input, apiKey: 'renderer-secret' } })).toBeNull();
    expect(parseHostCommand({ ...start, expectedCredentialRef: '../outside' })).toBeNull();
    expect(parseHostCommand({ ...start, expectedSettingsRevision: 0 })).toBeNull();
    expect(parseHostCommand({ ...start, type: 'cancel_run', runId: 5 })).toBeNull();
    expect(parseHostCommand({ version: 1, requestId: 'stop-1', type: 'cancel_run', runId: 5, apiKey: 'secret' })).toBeNull();
  });
});

describe('P9 T08 History public requests', () => {
  it('checks complete results against captured identity, revision, cursor and safe error facts', () => {
    const protocol = historyProtocol as unknown as { parseHistoryHostResult: (type: string, value: unknown) => unknown;
      matchesHistoryResponse: (command: unknown, value: unknown) => boolean };
    expect(typeof protocol.parseHistoryHostResult).toBe('function');
    const session = { sessionId: 12, nativeSessionId: 'native', title: 'Chat', status: 'active', createdAt: '2026-10-04T00:00:00.000Z', updatedAt: '2026-10-04T00:00:00.000Z',
      availability: 'ready', historyState: 'recoverable', activeRunId: null, modelUseBlocked: false, hasBusinessHistory: false, deletePending: false };
    const commit = { commitRevision: 7, leafId: 'user', entryCount: 1 };
    const item = { sequence: 0, entryId: 'user', parentId: null, type: 'message', timestamp: session.createdAt, isCurrentPath: true, isLeaf: true,
      preview: 'hello', truncated: false, originSessionId: 3, originRunId: 4, canSelect: true, cannotSelectReason: null };
    const page = { ok: true, data: { session, commit, items: [item], nextAfterSequence: null } };
    const command = parseHostCommand({ version: 1, requestId: 'x', type: 'query_session_history', input: { sessionId: 12, expectedCommitRevision: 7 } });
    expect(protocol.matchesHistoryResponse(command, page)).toBe(true);
    expect(protocol.matchesHistoryResponse(command, { ...page, data: { ...page.data, session: { ...session, sessionId: 99 } } })).toBe(false);
    expect(protocol.matchesHistoryResponse(command, { ...page, data: { ...page.data, commit: { ...commit, commitRevision: 8 } } })).toBe(false);
    expect(protocol.parseHistoryHostResult('query_session_history', { ...page, secret: 'credential' })).toBeNull();
    const error = { code: 'state_conflict', category: 'runtime', retryable: false, message: 'private SDK credential' };
    const safe = protocol.parseHistoryHostResult('query_session_history', { ok: false, error });
    expect(safe).toMatchObject({ ok: false, error: { ...error, message: 'History changed. Reload to continue.' } });
    expect(protocol.parseHistoryHostResult('fork_session', { ok: false, error: { code: 'session_history_unavailable', category: 'session', retryable: false, message: 'The original fork target was deleted.' } }))
      .toMatchObject({ ok: false, error: { message: 'The original fork target was deleted.' } });
    for (const value of [{ ok: false, error: { ...error, sessionId: 99 } }, { ok: false, error: { ...error, runId: 4 } },
      { ok: false, error: { ...error, toolCallId: 4 } }, { ok: false, error, runId: 4 }, { ok: false, error: { ...error, code: 'internal_error', category: 'internal', retryable: true } }])
      expect(protocol.matchesHistoryResponse(command, value)).toBe(false);
    const fork = parseHostCommand({ version: 1, requestId: 'f', type: 'fork_session', input: { sourceSessionId: 12, expected: commit, targetEntryId: 'user', title: 'Child', clientOperationId: '5d095824-9dbf-4219-be5b-a85b2bd12a24' } });
    expect(protocol.matchesHistoryResponse(fork, { ok: true, data: { session: { ...session, sessionId: 13 }, commit: { commitRevision: 9, entryCount: 2, leafId: 'later' }, sourceSessionId: 12, selectedEntryId: 'user' } })).toBe(true);
    const branch = parseHostCommand({ version: 1, requestId: 'b', type: 'branch_session', input: { sessionId: 12, expectedCommitRevision: 7, expectedLeafId: 'user', expectedEntryCount: 1, targetEntryId: 'user' } });
    expect(protocol.matchesHistoryResponse(branch, { ok: true, data: { session, leafId: 'user', entryCount: 1 } })).toBe(true);
    expect(protocol.matchesHistoryResponse(branch, { ok: true, data: { session, leafId: 'other', entryCount: 1 } })).toBe(false);
    const detail = { ok: true, data: { summary: item, commit, fields: { type: 'message', role: 'user', toolName: null, callId: null, stopReason: null, isError: null, hasImages: false, imageMimeTypes: [] }, part: { kind: 'text', text: 'hello' }, partIndex: 1, offset: 0, next: null } };
    const detailCommand = parseHostCommand({ version: 1, requestId: 'd', type: 'query_session_history_entry', input: { sessionId: 12, entryId: 'user', expectedCommitRevision: 7 } });
    expect(protocol.matchesHistoryResponse(detailCommand, detail)).toBe(true);
    const endedPart = parseHostCommand({ version: 1, requestId: 'end', type: 'query_session_history_entry', input: { sessionId: 12, entryId: 'user', expectedCommitRevision: 7, partIndex: 0, offset: 17 } });
    expect(protocol.matchesHistoryResponse(endedPart, detail)).toBe(true);
    expect(protocol.matchesHistoryResponse(detailCommand, { ...detail, data: { ...detail.data, summary: { ...item, entryId: 'other', isLeaf: false } } })).toBe(false);
  });
  it('normalizes all history commands and rejects old branch requests and injected SDK fields', () => {
    const envelope = { version: 1, requestId: 'history-request' } as const;
    expect(parseHostCommand({ ...envelope, type: 'query_session_history', input: { sessionId: 12 } }))
      .toEqual({ ...envelope, type: 'query_session_history', input: { sessionId: 12, limit: 50 } });
    expect(parseHostCommand({ ...envelope, type: 'query_session_history_entry', input: { sessionId: 12, entryId: 'user', expectedCommitRevision: 7 } }))
      .toEqual({ ...envelope, type: 'query_session_history_entry', input: { sessionId: 12, entryId: 'user', expectedCommitRevision: 7, partIndex: 0, offset: 0 } });
    const fork = { sourceSessionId: 12, expected: { commitRevision: 7, entryCount: 2, leafId: 'user' }, targetEntryId: 'user',
      title: '  Child  ', clientOperationId: '5D095824-9DBF-4219-BE5B-A85B2BD12A24' };
    expect(parseHostCommand({ ...envelope, type: 'fork_session', input: fork })).toMatchObject({ input: { title: 'Child', clientOperationId: fork.clientOperationId.toLowerCase() } });
    for (const input of [{ sessionId: 12, afterSequence: 0 }, { sessionId: 12, limit: 101 }, { sessionId: 12, cwd: 'private' }])
      expect(parseHostCommand({ ...envelope, type: 'query_session_history', input })).toBeNull();
    expect(parseHostCommand({ ...envelope, type: 'fork_session', input: { ...fork, runId: 3 } })).toBeNull();
    expect(parseHostCommand({ ...envelope, type: 'branch_session', input: { sessionId: 12, expectedLeafId: 'user', expectedEntryCount: 2, targetEntryId: 'user' } })).toBeNull();
  });
});

describe('P6 strict DTOs at the desktop protocol boundary', () => {
  const empty = { runId: 21, sessionId: null, highWatermark: 0, availableRange: null, coverage: 'none' };
  const subscriptionId = '72e9078d-d110-4a4f-a875-7893f0e7aa75';
  it('keeps wire subscription requests separate from queries and trusted ownership', () => {
    const input = { runId: 21, sessionId: null, cursor: { runId: 21, lastPersistedSequence: 0 } };
    expect(RuntimeEventsQuerySchema.parse(JSON.parse(JSON.stringify(input)))).toEqual({ ...input, limit: 50 });
    expect(RuntimeEventsSubscriptionRequestSchema.safeParse(input).success).toBe(true);
    for (const fields of [{ subscriptionId }, { owner: 'renderer' }, { connectionEpoch: 2 }, { availableAfterSequence: 1 }]) {
      expect(RuntimeEventsSubscriptionRequestSchema.safeParse({ ...input, ...fields }).success).toBe(false);
    }
    expect(RuntimeEventsQuerySchema.safeParse({ ...input, subscriptionId }).success).toBe(true);
    expect(RunToolCallsRequestSchema.safeParse({ runId: 21, sessionId: null }).success).toBe(true);
    expect(RunToolCallRequestSchema.safeParse({ runId: 21, sessionId: null, toolCallId: 8 }).success).toBe(false);
  });
  it('retains independent null failure context through JSON transport and rejects functions or forged notifications', () => {
    const failed = { ok: false, error: { code: 'storage_read_failed', category: 'storage', retryable: true, message: 'Unavailable.' }, context: null } as const;
    expect(RuntimeEventsReadResultSchema.parse(JSON.parse(JSON.stringify(failed)))).toEqual(failed);
    expect(RuntimeEventsReadResultSchema.safeParse({ ok: false, error: failed.error }).success).toBe(false);
    expect(RuntimeEventsReadResultSchema.safeParse({ ...failed, error: { ...failed.error, context: empty } }).success).toBe(false);
    const info = { ok: true, data: { ...empty, subscriptionId } };
    expect(RuntimeSubscriptionResultSchema.safeParse(info).success).toBe(true);
    expect(RuntimeSubscriptionResultSchema.safeParse({ ...info, data: { ...info.data, unsubscribe() {} } }).success).toBe(false);
    const wake = { type: 'runtime_events_available', subscriptionId, runId: 21, sequence: 1 };
    expect(RuntimeEventsWakeSchema.safeParse(wake).success).toBe(true);
    expect(RuntimeEventsWakeSchema.safeParse({ ...wake, owner: 'renderer' }).success).toBe(false);
    expect(RuntimeEventsWakeSchema.safeParse({ ...wake, event: { prompt: 'private' } }).success).toBe(false);
  });
  it('keeps readonly tool results strict and ordinary failure envelopes compatible', () => {
    expect(RuntimeToolPageResultSchema.safeParse({ ok: true, data: { items: [], nextBeforeId: null } }).success).toBe(true);
    const failed = { ok: false, error: { code: 'tool_call_not_found', category: 'storage', retryable: false, message: 'Missing.' }, runId: 21 };
    expect(RuntimeToolResultSchema.safeParse(failed).success).toBe(true);
    expect(RuntimeToolResultSchema.safeParse({ ...failed, args: {} }).success).toBe(false);
    expect(RuntimeToolPageResultSchema.safeParse({ ok: true, data: { items: [], nextBeforeId: null, context: empty } }).success).toBe(false);
  });
  it('parses five P6 commands with private Main ownership while public input cannot forge that identity', () => {
    const ownerToken = 'trusted-frame-page-connection';
    const input = { runId: 21, sessionId: null, cursor: { runId: 21, lastPersistedSequence: 0 } };
    const commands = [
      { type: 'query_runtime_events', ownerToken, input },
      { type: 'subscribe_runtime_events', ownerToken, subscriptionId, input },
      { type: 'unsubscribe_runtime_events', ownerToken, subscriptionId },
      { type: 'list_run_tool_calls', input: { runId: 21, sessionId: null } },
      { type: 'query_run_tool_call', input: { runId: 21, sessionId: 12, toolCallId: 8 } },
    ];
    for (const command of commands) expect(parseHostCommand({ version: 1, requestId: 'p6-wire', ...command })).not.toBeNull();
    expect(parseHostCommand({ version: 1, requestId: 'p6-wire', type: 'subscribe_runtime_events', subscriptionId, input })).toBeNull();
    expect(parseHostCommand({ version: 1, requestId: 'p6-wire', type: 'subscribe_runtime_events', subscriptionId, ownerToken,
      input: { ...input, ownerToken: 'forged' } })).toBeNull();
    expect(parseHostCommand({ version: 1, requestId: 'p6-wire', type: 'query_runtime_events', ownerToken,
      input: { ...input, cursor: { runId: 21, lastPersistedSequence: -1 } } })).not.toBeNull();
  });
});

it('P9 T08 fix1 projects bounded Context errors and retains only registered matching facts', () => {
  for (const type of ['list_context_snapshots', 'query_context_snapshot', 'list_context_requests']) {
    const error = { code: 'internal_error', category: 'internal', retryable: false, message: 'PRIVATE-CONTEXT'.repeat(4096), sessionId: 1, runId: 2 } as const;
    expect(historyProtocol.parseContextHostResult(type, { ok: false, error, runId: 2 }))
      .toEqual({ ok: false, error: { ...error, message: 'Context query could not be completed.' }, runId: 2 });
    expect(historyProtocol.parseContextHostResult(type, { ok: false, error: { ...error, secret: 'PRIVATE-CONTEXT' } })).toBeNull();
  }
});
it('P10 Host commands retain compaction identity and refuse renderer-supplied native facts', () => {
  const operationId = randomUUID();
  const inputs = {
    compact_session: { sessionId: 7, operationId, expected: { commitRevision: 3, entryCount: 4, leafId: 'entry' }, modelId: 'invoice' },
    query_session_compaction: { sessionId: 7, operationId, runId: 11 },
    cancel_session_compaction: { sessionId: 7, operationId },
  };
  for (const [type, input] of Object.entries(inputs)) {
    const command = { version: 1, requestId: randomUUID(), type, input,
      ...(type === 'compact_session' ? { expectedSettingsRevision: 2, expectedCredentialRef: '00000000000000000000000000000025' } : {}) };
    expect(JSON.stringify(parseHostCommand(command))).toBe(JSON.stringify(command));
    for (const patch of [{ config: {} }, { nativeSessionId: 'forged' }, { saved: {} }, { operationId: 'invalid' }])
      expect(parseHostCommand({ ...command, input: { ...input, ...patch } })).toBeNull();
    const parsed = parseHostCommand(command)!;
    const result = { ok: true, data: { sessionId: 7, operationId, ...(type === 'cancel_session_compaction' ? { accepted: true } : {}) } };
    if (type !== 'query_session_compaction') {
      expect(historyProtocol.matchesCompactionResponse(parsed, result)).toBe(true);
      expect(historyProtocol.matchesCompactionResponse(parsed, { ...result, data: { ...result.data, sessionId: 8 } })).toBe(false);
      expect(historyProtocol.matchesCompactionResponse(parsed, { ...result, data: { ...result.data, operationId: randomUUID() } })).toBe(false);
    }
    const failure = historyProtocol.parseCompactionHostResult(type, { ok: false, error: {
      code: 'storage_write_failed', category: 'storage', retryable: true, message: 'PRIVATE_PROVIDER_TEXT' } });
    expect(JSON.stringify(failure)).not.toContain('PRIVATE_PROVIDER_TEXT');
    expect(failure).toMatchObject({ ok: false, error: { code: 'storage_write_failed' } });
  }
});


it('P11 necessary Skill references cross every input command without allowing a Prompt reference or native facts', () => {
  const requiredSkill = { kind: 'skill', id: 'invoice', version: 'v1' } as const;
  const workspace = { revision: 1, documentRef: { id: 3, version: 'v1' }, jobId: 4, candidateRef: { id: 5, sequence: 1 }, sessionId: 7 };
  const inputs = [
    { type: 'start_run', input: { sessionId: 7, text: 'invoice', modelId: 'invoice', goalMode: 'answer', requiredSkill } },
    { type: 'submit_invoice_form_input', input: { modelId: 'invoice', clientSequence: 1, target: { formInstanceId: randomUUID(), expectedRevision: 0 }, workspace, requiredSkill } },
    ...['prompt', 'steer', 'followUp'].map(mode => ({ type: 'submit_session_input', input: { sessionId: 7, clientSequence: 1, mode, text: 'invoice', requiredSkill,
      ...(mode === 'prompt' ? { modelId: 'invoice', goalMode: 'answer' } : { runId: 11 }) } })),
  ];
  for (const value of inputs) {
    const command = { version: 1, requestId: randomUUID(), ...value, ...(value.type === 'submit_session_input' && 'mode' in value.input && value.input.mode !== 'prompt' ? {}
      : { expectedSettingsRevision: 2, expectedCredentialRef: '00000000000000000000000000000025' }) };
    expect(parseHostCommand(command)).toMatchObject({ input: { requiredSkill } });
    expect(parseHostCommand({ ...command, input: { ...command.input, requiredSkill: { ...requiredSkill, kind: 'prompt' } } })).toBeNull();
    expect(parseHostCommand({ ...command, input: { ...command.input, resourceExpansion: {} } })).toBeNull();
  }
});
