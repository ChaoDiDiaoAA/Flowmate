import { test, expect } from 'bun:test';
import { scenes, webRoutes, checkClaims } from '../visual/surface-baselines/catalogue.ts';

test('every approved entry maps to a distinct frame in both themes', () => {
  expect(scenes).toHaveLength(53);
  expect(new Set(scenes.map(row=>row.id)).size).toBe(53);
  expect(new Set(scenes.flatMap(row=>[row.fileKey+'/'+row.light,row.fileKey+'/'+row.dark])).size).toBe(106);
  expect(webRoutes).toHaveLength(42);
  const web=scenes.filter(row=>row.path!=='Electron');
  expect(web).toHaveLength(39);
  expect(webRoutes.filter(route=>!web.some(scene=>scene.path===route.path)).map(route=>route.path))
    .toEqual(['/b/team','/b/account','/c/account']);
});

test('a small but significant error cannot pass a whole-screen comparison', () => {
  const rows=['FM-240','FM-231'].map(id=>({id,amount:'¥1,286.00',visible:true,unobstructed:true}));
  expect(checkClaims(rows,true)).toEqual([]);
  expect(checkClaims(rows,false)).toEqual(['missing warning']);
  expect(checkClaims(rows.slice().reverse(),true)).toContain('wrong application');
  expect(checkClaims(rows.map(row=>({...row,amount:'¥1,268.00'})),true)).toContain('wrong amount');
  expect(checkClaims(rows.map(row=>({...row,unobstructed:false})),true)).toContain('blocked control');
});
