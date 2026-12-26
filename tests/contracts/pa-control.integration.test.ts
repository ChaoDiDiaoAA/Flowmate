import { expect, test } from 'bun:test';
import { SQL } from 'bun';
import { randomUUID } from 'node:crypto';
import { migrateAuthority } from '../../packages/core/src/storage/self-hosted/migration.ts';
import { migrateControl } from '../../apps/pa-control/postgres.ts';
import { createPaControl } from '../../apps/pa-control/authority.ts';
import { controlCommand } from '../../packages/contracts/src/pa-control.ts';

const instanceId = randomUUID(), workspaceId = randomUUID();
const owner = { instanceId, workspaceId };
const describe = { type: 'pa.describe', ...owner, protocol: 'pa/1' };
test('control inputs have a separate revision and never carry a run permit', () => {
  expect(controlCommand.safeParse(describe).success).toBe(true);
  for (const extra of [{ runPermit: true }, { epoch: 1 }, { type: 'pa.enable' }, { type: 'pa.send' }])
    expect(controlCommand.safeParse({ ...describe, ...extra }).success).toBe(false);
});

const database = process.env.FM_TEST_DB;
test.skipIf(!database)('reading, enabling, selecting and draining the registered owner use distinct gates', async () => {
  if (!database || !/^flowmate_pa_test_[a-f0-9]{12}$/.test(database)) throw Error('test database required');
  const options = { adapter: 'postgres' as const, hostname: '127.0.0.1', port: 54321, database, max: 3 };
  const migration = new SQL({ ...options, username: database + '_migrator', password: process.env.FM_TEST_MIGRATOR! });
  const sql = new SQL({ ...options, username: database + '_app', password: process.env.FM_TEST_PASS! });
  const caller = { ...owner, userId: 'operator' };
  let now = Date.now(), workerInstance = randomUUID(), sent = 0, drains = 0;
  const work = { workId: 41, revision: 8, attemptId: 3 };
  let inspecting = false, nativeOffline = false;
  const dependencies = {
    sql, caller, now: () => now, worker: () => workerInstance,
    async status() {
      if (nativeOffline) throw Error('native_offline');
      return { pendingEffects: 0, stores: { business: 'ready', native: 'ready', materials: 'ready' } } as const;
    },
    async inspect(workId: number) {
      if (nativeOffline) throw Error('native_offline');
      if (inspecting) throw Error('native_volume_busy');
      inspecting = true;
      await Bun.sleep(1);
      inspecting = false;
      return { ...work, workId, pendingEffects: 0, state: workId === 41 ? 'resumable' as const : 'requiresContinue' as const };
    },
    async drain() { drains++; return { stopped: true, pendingEffects: 0 }; },
  };
  try {
    await migrateAuthority(migration, database);
    await migrateControl(migration, database, caller);
    await expect(createPaControl({ ...dependencies, sql: migration })).rejects.toThrow();
    const control = await createPaControl(dependencies);
    const call = (raw: unknown) => control.control(raw, caller);
    const status = { ...owner, type: 'pa.status' };
    expect(await control.control(describe, { ...caller })).toMatchObject({ code: 'owner_mismatch' });
    expect(await call(describe)).toMatchObject({ protocol: 'pa/1', storageFormat: 2 });
    expect(await call({ ...describe, protocol: 'old' })).toMatchObject({ code: 'protocol_mismatch' });
    const initial = await call(status);
    if (!('controlRevision' in initial)) throw Error('status');
    expect(await call(status)).toEqual(initial);
    expect(initial).toMatchObject({ execution: 'OFF' });
    const scans = await Promise.all([[41,45],[45,41]].map(workIds => call({ ...owner, type: 'pa.reconcile', workIds })));
    expect(scans).toMatchObject([{items:[{workId:41},{workId:45}]},{items:[{workId:45},{workId:41}]}]);
    const enable = { ...owner, type: 'pa.enable', requestId: 'enable', expectedControlRevision: initial.controlRevision,
      validUntil: new Date(now + 10000).toISOString() };
    const enabled = await call(enable);
    if (!('epoch' in enabled)) throw Error('enable');
    expect(await call(enable)).toEqual(enabled);
    expect(await call({ ...enable, validUntil: new Date(now + 60000).toISOString() })).toMatchObject({ code: 'request_conflict' });
    const dispatch = () => control.dispatch(enabled.epoch, workerInstance, work, () => ++sent);
    expect(await dispatch()).toBe(false);
    const pick = { ...owner, type: 'pa.continueSelected', requestId: 'pick', epoch: enabled.epoch,
      expectedControlRevision: enabled.controlRevision, items: [work,{ ...work, workId: 45 }] };
    const picked = await call(pick);
    expect(picked).toMatchObject({ items: [{ workId: 41, state:'selected' }, { workId:45, state:'requiresContinue' }] });
    nativeOffline = true;
    expect(await call(pick)).toEqual(picked);
    expect(await call(enable)).toEqual(enabled);
    expect(await call({ ...pick, items: [work] })).toMatchObject({ code: 'request_conflict' });
    expect(await call({ ...pick, requestId: 'old-revision' })).toMatchObject({ code: 'stale_control_revision' });
    nativeOffline = false;
    expect(await dispatch()).toBe(true);
    expect(await control.dispatch(enabled.epoch - 1, workerInstance, work, () => ++sent)).toBe(false);
    expect(await control.dispatch(enabled.epoch, workerInstance, { ...work, workId:45 }, () => ++sent)).toBe(false);
    const stop = { ...owner, type:'pa.stop', requestId:'stop', epoch:enabled.epoch, expectedControlRevision: enabled.controlRevision+1 };
    const stopped = await call(stop);
    expect(stopped).toMatchObject({ execution: 'OFF', stopped: true });
    expect(await call(stop)).toEqual(stopped);
    expect(await call({ ...status, stopRequestId:'stop' })).toMatchObject({ lastStop: stopped });
    expect(await dispatch()).toBe(false);
    expect({ sent, drains }).toEqual({ sent: 1, drains: 1 });
    expect(await call({ ...owner, type:'pa.reconcile', workIds:[41] })).toEqual({ items:[await dependencies.inspect(41)] });
    expect(await call({ ...pick, requestId:'stale' })).toMatchObject({ code: 'stale_control_revision' });
    const next = await call({ ...enable, requestId:'next', expectedControlRevision: enabled.controlRevision+2 });
    if (!('epoch' in next)) throw Error('next');
    const select = { ...pick, requestId:'select', epoch:next.epoch, expectedControlRevision:next.controlRevision };
    await call(select);
    workerInstance = randomUUID();
    expect(await control.dispatch(next.epoch, workerInstance, work, () => ++sent)).toBe(false);
    expect(await call(status)).toMatchObject({ execution:'BLOCKED' });
    const fresh = await createPaControl({ ...dependencies, drainTimeoutMs: 50, drain: () => new Promise(() => {}) });
    const reboot = await fresh.control(status, caller);
    if (!('epoch' in reboot)) throw Error('boot');
    expect(reboot).toMatchObject({ previousShutdown:'unclean', execution:'OFF' });
    expect(await fresh.control(enable, caller)).toEqual(enabled);
    expect(await fresh.control(status, caller)).toEqual(reboot);
    const third = await fresh.control({ ...enable, requestId:'third', expectedControlRevision:reboot.controlRevision }, caller);
    if (!('epoch' in third)) throw Error('third');
    await fresh.control({ ...pick, requestId:'third-pick', expectedControlRevision:third.controlRevision, epoch:third.epoch }, caller);
    now += 11000;
    expect(await fresh.dispatch(third.epoch, workerInstance, work, () => ++sent)).toBe(false);
    const timeout = { ...stop, requestId:'timeout', expectedControlRevision:third.controlRevision+1, epoch:third.epoch };
    const failed = await fresh.control(timeout, caller);
    expect(failed).toMatchObject({ execution:'BLOCKED',stopped:false });
    expect(await fresh.control({ ...status,stopRequestId:'timeout' },caller)).toMatchObject({ lastStop:failed });
    expect(sent).toBe(1);
    const old = await fresh.control(status, caller);
    await createPaControl(dependencies);
    expect(await fresh.control(status, caller)).toMatchObject({ code: 'owner_mismatch' });
    expect(old).toMatchObject({ execution:'BLOCKED' });
  } finally { await Promise.all([sql.close(), migration.close()]); }
}, 60000);
