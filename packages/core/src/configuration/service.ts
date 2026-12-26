import { readFile } from 'node:fs/promises';
import { normalizeProviderConfig } from '@flowmate/contracts';
import { appError, fail } from '@flowmate/contracts';
import type { Principal, ProviderConfig, Result } from '@flowmate/contracts';
import type { SqlDatabaseStore } from '../storage/database.ts';

export async function loadProviderConfig(file: string): Promise<Result<ProviderConfig>> {
  let raw: string;
  try {
    raw = await readFile(file, 'utf8');
  } catch {
    return fail(appError('config_read_failed', 'input', 'Provider 配置文件不可读。'));
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw) as unknown;
  } catch {
    return fail(appError('config_invalid', 'input', 'Provider 配置不是有效 JSON。'));
  }
  return normalizeProviderConfig(parsed);
}

export type Purpose='chat'|'execution'|'scoring';
export type ModelChoice={profile:string;config:ProviderConfig};
export type PurposeCatalog=(actor:Principal,purpose:Purpose)=>readonly ModelChoice[]|null;

/** Keep the host's credential reference and endpoint inside the original owner store. */
export function modelBinding({config}:ModelChoice){
  return JSON.stringify([config.modelRef.provider,config.modelRef.model,config.revision,
    config.connection?.baseUrl,config.connection?.api,config.credentialRef]);
}

export function profileScope(actor:Principal,purpose:Purpose){
  return JSON.stringify([actor.orgId,actor.userId,purpose]);
}

/** The trusted catalog lists the original default first. Never fall back if a saved binding disappears. */
export function modelChoices(store:SqlDatabaseStore,actor:Principal,purpose:Purpose,catalog:PurposeCatalog){
  const offered=catalog(actor,purpose);
  if(!offered)return null;
  const choices=offered.map(choice=>{
    const result=normalizeProviderConfig(choice.config);
    if(!result.ok || !/^[a-zA-Z0-9._-]{1,64}$/.test(choice.profile))throw Error('invalid_profile');
    return {profile:choice.profile,config:result.data};
  });
  if(new Set(choices.map(c=>c.profile)).size!==choices.length)throw Error('ambiguous_profile');
  const ownerId=profileScope(actor,purpose);
  const latest=store.db.query<{content:Uint8Array},[string]>(`SELECT content FROM managed_file_contents
    WHERE owner_kind='model-default' AND owner_id=? ORDER BY CAST(relative_path AS INTEGER) DESC LIMIT 1`).get(ownerId);
  const saved: {profile:string;model:string;rev:number;binding:string}|null=latest?JSON.parse(Buffer.from(latest.content).toString()):null;
  const active=saved?choices.find(c=>c.profile===saved.profile && modelBinding(c)===saved.binding):choices[0];
  return {choices,active,rev:saved?.rev??1,ownerId};
}

/** Capture once at admission. Recovery must use the original run binding. */
export function resolveProfile(store:SqlDatabaseStore,actor:Principal,purpose:Purpose,catalog:PurposeCatalog){
  const state=modelChoices(store,actor,purpose,catalog);
  return state?.active?structuredClone(state.active.config):null;
}
