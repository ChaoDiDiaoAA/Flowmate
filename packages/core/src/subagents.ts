import { SUBAGENT_TOOL_NAMES, DelegateArgsSchema, NativeToolOutputSchema, ToolExecutionFailure, appError } from '@flowmate/contracts';
import type { AgentPort, DelegateArgs, NativeToolOutput, ToolDefinition } from '@flowmate/contracts';

/** The plugin runs the child; this definition keeps delegation inside Executor/Recorder. */
export function createSubagentTool(agent: () => AgentPort): ToolDefinition<DelegateArgs, NativeToolOutput> {
  return { name: 'Agent', version: '0.19.0-p13.2', label: 'Agent', effect: 'READ', executionMode: 'parallel',
    description: 'Delegate a foreground task to a registered role. Independent calls may run concurrently (maximum four). Return actual findings. No background, nested delegation, or writes.',
    inputSchema: DelegateArgsSchema, outputSchema: NativeToolOutputSchema,
    execute: async (args, call, product) => {
      const adapter = agent();
      if (!adapter.invokeSubagent) throw new ToolExecutionFailure(appError('subagent_origin_invalid', 'runtime', 'Managed delegation is unavailable.'));
      return adapter.invokeSubagent({ ...product, ...call }, args);
    } };
}

type ChildScope=Pick<import('@flowmate/contracts').RunScope,'allowedTools'|'allowedDocumentIds'|'allowedArtifactIds'|'allowedResourcePaths'>;

/** A child cannot regain a resource removed after the parent prepared the call. */
export function readOnlyChildScope(parent:ChildScope,current:ChildScope){
  return {
    allowedTools:parent.allowedTools.filter(name=>current.allowedTools.includes(name)&&
      (SUBAGENT_TOOL_NAMES as readonly string[]).includes(name)),
    allowedDocumentIds:parent.allowedDocumentIds.filter(id=>current.allowedDocumentIds.includes(id)),
    allowedArtifactIds:parent.allowedArtifactIds.filter(id=>current.allowedArtifactIds.includes(id)),
    allowedResourcePaths:parent.allowedResourcePaths.filter(path=>current.allowedResourcePaths.includes(path)),
  };
}

export type ChildFacts=Pick<import('@flowmate/contracts').SubagentSummary,'parentRunId'|'childRunId'|'originToolCallId'|
  'description'|'status'|'cancelRequestedAt'|'stoppedAt'>&{
    revision:number;cleanup:Readonly<Record<string,unknown>>;output:Readonly<Record<string,unknown>>|null;delivery:{state:string};
  };

export function delegationView(child:ChildFacts){
  const terminal=child.status!=='created'&&child.status!=='running';
  const stopped=terminal&&child.cleanup.stopped===true&&child.stoppedAt!==null;
  const generated=!!child.output&&typeof child.output.text==='string'&&child.output.text.trim().length>0;
  return {childId:child.childRunId,parentRunId:child.parentRunId,callId:child.originToolCallId,revision:child.revision,
    description:child.description,status:child.status,stopping:!stopped&&!!child.cancelRequestedAt,
    occupied:!stopped,generated,received:generated&&child.delivery.state==='request_observed'};
}
