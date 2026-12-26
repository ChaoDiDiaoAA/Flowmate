import { appError, fail, ok, resourceRefKey } from '@flowmate/contracts';
import type { ResourceRef, Result, ResourceCatalog } from '@flowmate/contracts';

/** Match Pi 0.85.1's literal prefix and space delimiter, without keyword routing. */
export function resolveRequiredSkill(text: string, requested: ResourceRef | undefined,
  available: readonly ResourceRef[]): Result<ResourceRef | null> {
  const space = text.indexOf(' '), name = text.startsWith('/skill:') ? text.slice(7, space < 0 ? undefined : space) : null;
  const command = name === null ? null : available.find(ref => ref.kind === 'skill' && ref.id === name);
  if (name !== null && !command || requested && (requested.kind !== 'skill'
    || !available.some(ref => resourceRefKey(ref) === resourceRefKey(requested))
    || command && resourceRefKey(command) !== resourceRefKey(requested)))
    return fail(appError('resource_required_unavailable', 'input', 'The explicitly requested Skill is not enabled at this version.'));
  return ok(requested ?? command ?? null);
}

/** A sample chooses a skill, never a version or a grant. The workspace supplies both. */
export const skillSamples = {
  S57:'invoice',
  S58:'invoice-evidence-discovery',
  S59:'invoice-header-extraction',
  S60:'invoice-party-role-review',
  S61:'invoice-date-currency-review',
  S62:'invoice-line-item-extraction',
  S63:'invoice-line-calculation-review',
  S64:'invoice-amount-reconciliation',
  S65:'invoice-conflict-review',
  S66:'invoice-missing-info-review',
  S67:'invoice-candidate-comparison',
  S68:'invoice-candidate-issue-triage',
  S69:'invoice-form-readiness-review',
  S70:'invoice-source-audit',
  S71:'invoice-candidate-save',
  S72:'invoice-review-handoff',
  S73:'deep-research',
} as const;

export function skillTrialCatalog(authorized:ResourceCatalog['items']){
  return authorized.filter(item=>item.ref.kind==='skill').map(item=>{
    const optional=item.optionalCapabilityChecks??[];
    let state:'ready'|'partial'|'unavailable'='ready';
    if(!item.available || item.dependencies.length!==item.dependencyChecks.length ||
      item.dependencyChecks.some(check=>!check.available)) state='unavailable';
    else if(optional.some(check=>!check.available)) state='partial';
    return {skillId:item.ref.id,version:item.ref.version,state,
      required:item.dependencies.map(dep=>dep.kind==='tool'?dep.name:dep.id+'@'+dep.version),
      optional:optional.map(check=>check.dependency.name)};
  });
}
