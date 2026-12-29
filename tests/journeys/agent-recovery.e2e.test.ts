import { test, expect } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, realpathSync, rmSync, rmdirSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { deploymentRoot, localContext, localDocker } from '../../deploy/self-hosted/environment.ts';

test('the isolated Windows controller restarts locked and rejects a missing workspace', async () => {
  test.skip(process.platform !== 'win32' || process.env.FM_TEST_PA_DOCKER !== '1', 'Requires a local Windows Docker trial');
  test.setTimeout(90000);
  expect(await localContext('desktop-linux')).toBe(true);
  expect(relative(deploymentRoot, realpathSync(deploymentRoot))).toBe('');
  const instance = 'fm108-' + randomUUID();
  const workspaceId = randomUUID();
  const trial = mkdtempSync(join(deploymentRoot, instance + '-'));
  const entry = join(trial, 'control.js');
  const workspace = join(trial, 'workspace');
  const run = ['run', '--pull', 'never', '--network', 'none', '--read-only', '--cap-drop', 'ALL',
    '--security-opt', 'no-new-privileges', '--label', 'com.docker.compose.project=' + instance,
    '--tmpfs', '/run/flowmate-authority:rw,uid=2101,gid=2101,mode=0750',
    '--mount', 'type=bind,source=' + entry + ',target=/control.js,readonly',
    '-e', 'PA_START_MODE=locked'];
  const control = ['flowmate-pa-core:2.2.8', 'bun', '/control.js'];
  const containers = () => localDocker('ps', '-aq', '--filter', 'label=com.docker.compose.project=' + instance);
  try {
    execFileSync('bun', ['--no-env-file', 'build', 'deploy/self-hosted/locked-control.ts', '--target=bun', '--outfile', entry],
      { windowsHide:true });
    writeFileSync(workspace, workspaceId, { flag:'wx' });
    // Missing business storage must not create a new workspace or start the listener.
    await expect(localDocker(...run, '--rm', ...control)).rejects.toThrow(/ENOENT.*workspace/);
    const id = await localDocker(...run, '-d', '--mount',
      'type=bind,source=' + trial + ',target=/var/lib/flowmate-authority,readonly', ...control);
    const query = async (target: string) => {
      const request = { version:1, workspaceId:target, requestId:randomUUID(),
        command:{type:'cloud_memory_get_settings', input:{}} };
      const result = await localDocker('exec', id, 'bun', '-e', `
        const response = await fetch('http://localhost/rpc', {
          unix:'/run/flowmate-authority/desktop.sock', method:'POST',
          headers:{'Content-Type':'application/json'}, body:process.argv[1] });
        console.log(await response.text());`, JSON.stringify(request));
      return JSON.parse(result);
    };
    for (const boot of [1, 2]) {
      const start = performance.now();
      if (boot === 2) {
        await localDocker('kill', id);
        await localDocker('start', id);
      }
      await expect.poll(async () => (await localDocker('logs', id)).split('control_locked').length - 1).toBe(boot);
      expect(await query(workspaceId)).toMatchObject({ok:false, error:{code:'execution_locked'}});
      expect(await query(randomUUID())).toMatchObject({ok:false, error:{code:'workspace_mismatch'}});
      console.log('Locked controller', boot, 'probe ms', Math.round(performance.now() - start));
    }
  } finally {
    // The missing-storage probe may still run if startup stops rejecting the volume.
    for (const id of (await containers()).split(/\s+/).filter(Boolean)) await localDocker('rm', '-f', id);
    rmSync(entry, { force:true });
    rmSync(workspace, { force:true });
    rmdirSync(trial);
    expect(await containers()).toBe('');
  }
});
