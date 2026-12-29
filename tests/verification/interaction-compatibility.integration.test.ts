import {expect,test} from 'bun:test';
import {webRoutes} from '../visual/surface-baselines/catalogue.ts';
import {locationEntry,resolveEntry} from '../../apps/web/src/navigation/entries.ts';

test('a resumed view needs its own role even after same-address navigation',()=>{
  for(const row of webRoutes){
    const entry=locationEntry(row.path)!;
    const intended=entry.surface==='b'?'finance':'applicant';
    const other=entry.surface==='b'?'applicant':'finance';
    expect(resolveEntry(entry.surface,[intended],entry.route)).toMatchObject({canEnter:true,view:entry.route});
    for(const roles of [[],[other]]){
      expect(resolveEntry(entry.surface,roles,entry.route)).toMatchObject({canEnter:false,view:null});
    }
  }
});
