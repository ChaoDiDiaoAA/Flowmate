import { test, expect } from 'bun:test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { mkdtempSync } from '../support/resources.ts';
import { checkLayer, checkJobs, restrictedCheck } from '../../scripts/verification/ci-checks.ts';

test('local layer requires executed tests and preserves a failing subprocess exit',async()=>{
  const root = mkdtempSync(join(tmpdir(),'flowmate-layer-'));
  expect(await checkLayer('unit',root)).toMatchObject({state:'blocked',reason:'missing_test_root'});
  for (const dir of ['tests','agent-eval/tests']) mkdirSync(join(root,dir),{recursive:true});
  expect(await checkLayer('unit',root)).toMatchObject({cases:0,state:'blocked',exitCode:2,reason:'no_unit_files'});
  const file = join(root,'tests','trial.unit.test.ts');
  const setup = "import {test,expect} from 'bun:test';";
  writeFileSync(file,setup);
  expect((await checkLayer('unit',root)).state).not.toBe('passed');
  writeFileSync(file,setup+"test.skip('offline',()=>{});");
  expect(await checkLayer('unit',root)).toMatchObject({cases:0,skipped:1,state:'blocked',exitCode:2});
  writeFileSync(file,setup+"test('controlled failure',()=>expect(2).toBe(1));");
  expect(await checkLayer('unit',root)).toMatchObject({cases:1,state:'failed',exitCode:1});
  writeFileSync(file,setup+"test('ok',()=>expect(2).toBe(2));");
  expect(await checkLayer('unit',root)).toEqual({cases:1,skipped:0,state:'passed',exitCode:0});
});

test('approval, unavailable devices, credentials and incomplete job receipts cannot pass',()=>{
  expect(restrictedCheck(false,true,true)).toBe('not_authorized');
  expect(restrictedCheck(true,false,true)).toBe('missing_device');
  expect(restrictedCheck(true,true,false)).toBe('missing_credentials');
  expect(restrictedCheck(true,true,true)).toBe('ready');
  const job = {name:'unit',revision:'candidate',state:'passed' as const,exitCode:0,evidence:'unit.log'};
  expect(checkJobs('candidate',['unit'],[])).toBe('blocked');
  expect(checkJobs('candidate',['unit'],[{...job,state:'blocked',exitCode:null}])).toBe('blocked');
  expect(checkJobs('candidate',['unit'],[{...job,exitCode:1}])).toBe('failed');
  expect(checkJobs('candidate',['unit'],[{...job,evidence:''}])).toBe('blocked');
  expect(checkJobs('candidate',['unit','integration'],[job,job])).toBe('blocked');
  expect(checkJobs('other',['unit'],[job])).toBe('blocked');
  expect(checkJobs('candidate',['unit'],[job])).toBe('passed');
});
