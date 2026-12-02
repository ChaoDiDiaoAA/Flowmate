import { useEffect, useState } from 'react';
import type { ResourceFilePage, ResourceRef, RunResourceView } from '@flowmate/contracts';
import { resourceRefKey } from '../../../../packages/contracts/src/resources.ts';
import { useRead, type ContextIdentity } from './context-state.ts';

const label = (ref: ResourceRef) => `${ref.id} ${ref.version}`;
export function ResourceFile({ identity, ref: resource, path, run, enabled = true, retryOnly = false }: {
  identity: ContextIdentity; ref: ResourceRef; path: string; run?: { sessionId: number; runId: number }; enabled?: boolean; retryOnly?: boolean;
}) {
  const file = useRead<ResourceFilePage>(identity, `${resourceRefKey(resource)}:${path}`);
  async function load(offset = 0) {
    await file.read(`file:${offset}`, () => run
      ? window.flowmate.readRunResourceFile({ ...run, ref: resource, path, offset })
      : window.flowmate.readResourceFile({ ref: resource, path, offset }), value => resourceRefKey(value.ref) === resourceRefKey(resource)
        && value.path === path && value.offset === offset && (offset === 0 || value.totalBytes === file.state.data?.totalBytes),
      offset === 0 ? undefined : (previous, next) => ({ ...next, text: (previous?.text ?? '') + next.text }));
  }
  useEffect(() => { if (enabled) void load(); }, [identity.hostEpoch, identity.selectionToken, resourceRefKey(resource), path, enabled]);
  return <section aria-label="资源文件">
    {!enabled && <p>启用此技能后可查看文件。</p>}
    {file.state.error && <p role="alert">无法读取文件，请重试。</p>}
    {file.state.pending && <p>正在加载资源…</p>}
    {enabled && file.state.data && <>
      <pre data-testid="resource-file" style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{file.state.data.text}</pre>
      {file.state.data.nextOffset !== null && <button className="secondary-button" disabled={file.state.pending}
        onClick={() => void load(file.state.data!.nextOffset!)}>继续阅读</button>}</>}
    {enabled && (!retryOnly || file.state.error) && <button className="text-button" disabled={file.state.pending}
      onClick={() => void load()}>{retryOnly ? '重试读取' : '重新加载文件'}</button>}
  </section>;
}

export function RunResources({ identity, ready, refreshToken }: { identity: ContextIdentity; ready: boolean; refreshToken: number }) {
  const facts = useRead<RunResourceView>(identity), [selected, setSelected] = useState<{ ref: ResourceRef; path: string } | null>(null);
  async function refresh() { if (identity.runId !== null) await facts.read('run-resources', () => window.flowmate.queryRunResources({ sessionId: identity.sessionId, runId: identity.runId! }),
    value => value.sessionId === identity.sessionId && value.runId === identity.runId); }
  useEffect(() => { setSelected(null); if (ready) void refresh(); }, [identity.hostEpoch, identity.sessionId, identity.runId, identity.selectionToken, ready]);
  useEffect(() => { if (ready) void refresh(); }, [refreshToken]);
  const data = facts.state.data;
  return <section aria-label="请求使用的资源"><h3>请求使用的资源</h3><button className="text-button" disabled={!ready || identity.runId === null || facts.state.pending} onClick={() => void refresh()}>刷新资源记录</button>
    {facts.state.error && <p role="alert">无法读取已使用的资源。</p>}{facts.state.pending && <p>正在加载资源…</p>}
    {data && <>{data.gap && <p>此请求的资源记录不可用。</p>}
      {data.frozen?.prompt && <p>业务指令：{label(data.frozen.prompt)}</p>}
      {!!data.frozen?.selectedSkills.length && <p>所选技能：{data.frozen.selectedSkills.map(label).join('、')}</p>}
      {[...(data.frozen?.prompt ? [data.frozen.prompt] : []), ...(data.frozen?.discoveredSkills ?? [])].map(ref => <button className="text-button" key={resourceRefKey(ref)} disabled={!ready || data.gap !== null}
        onClick={() => setSelected({ ref, path: ref.kind === 'prompt' ? 'prompt.md' : 'SKILL.md' })}>查看 {label(ref)}</button>)}
      {selected && <><label>资源文件路径<input aria-label="资源文件路径" value={selected.path} onChange={event => setSelected({ ...selected, path: event.target.value })} /></label>
        <ResourceFile key={`${identity.runId}:${resourceRefKey(selected.ref)}:${selected.path}`} identity={identity} ref={selected.ref} path={selected.path}
          run={{ sessionId: identity.sessionId, runId: identity.runId! }} enabled={ready} /></>}
    </>}
  </section>;
}
