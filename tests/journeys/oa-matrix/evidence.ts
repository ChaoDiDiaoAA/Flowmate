import {scenarios} from '../../fixtures/oa-matrix/scenarios.ts';

export type Observation={
  workspace:string;claim:string;provider:'feishu'|'dingtalk';revision:number;
  scenario:typeof scenarios[number];result:'pass'|'fail'|'blocked';
  source:'native'|'controlled';instance?:string;
};

export function verifyPlatform(records:Observation[],scope:{read:boolean;workspace:string;claim:string},
  provider:Observation['provider'],revision:number){
  if(!scope.read||!scope.workspace||!scope.claim||!Number.isSafeInteger(revision)||revision<1)return [];
  const scoped=records.filter(row=>row.workspace===scope.workspace&&row.claim===scope.claim&&
    row.provider===provider&&row.revision===revision);
  function outcome(scenario:Observation['scenario'],source:Observation['source']){
    const rows=scoped.filter(row=>row.source===source&&row.scenario===scenario);
    if(!rows.length)return 'untested';
    if(rows.some(row=>row.result==='fail'))return 'fail';
    if(rows.some(row=>row.result!=='pass'))return 'blocked';
    if(scenario==='O05'&&(!rows[0].instance?.trim()||rows.some(row=>row.instance!==rows[0].instance)))return 'blocked';
    return 'pass';
  }
  return scenarios.map(scenario=>({scenario,controlled:outcome(scenario,'controlled'),native:outcome(scenario,'native')}));
}
