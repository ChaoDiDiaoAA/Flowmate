import {lstatSync,readFileSync} from 'node:fs';
import {resolve} from 'node:path';

export type Requirement={key:string;role:string;surface:string;kind:'live'|'native'|'static'|'engineering'};
export type Receipt=Requirement & {
  version:string;tenant:string;path:string;bytes:Buffer;executed:number;exitCode:number;
  verified:boolean;cleaned:boolean;instance?:string;
};

// The runner supplies the original bytes and scope. A review can only select files from this run.
export function releaseCheck(required:Requirement[],tenant:string,observations:Receipt[]){
  const plan=required.map(item=>({...item}));
  const records=observations.map(row=>({...row,path:resolve(row.path),bytes:Buffer.from(row.bytes)}));
  return function verifyRelease(version:string,evidenceRoots:string[],signal?:AbortSignal){
    const selected=new Set(evidenceRoots.map(path=>resolve(path)));
    const missing:string[]=[];
    for(const item of plan){
      const rows=records.filter(row=>row.key===item.key&&selected.has(row.path));
      const row=rows[0];
      if(!tenant.trim()||!version.trim()||signal?.aborted||rows.length!==1||row.tenant!==tenant||
        row.role!==item.role||row.surface!==item.surface||row.kind!==item.kind||row.version!==version||
        !Number.isSafeInteger(row.executed)||row.executed<1||row.exitCode!==0||row.cleaned!==true||row.verified!==true||
        (item.kind==='native'&&!row.instance?.trim())||records.some(other=>other!==row&&other.path===row.path)){
        missing.push(item.key);
        continue;
      }
      try{
        const stat=lstatSync(row.path);
        if(!stat.isFile()||!stat.size||stat.size!==row.bytes.length||!readFileSync(row.path).equals(row.bytes))
          missing.push(item.key);
      }catch{missing.push(item.key);}
    }
    const covered=plan.length-missing.length;
    const complete=covered>0&&!missing.length&&new Set(plan.map(item=>item.key)).size===plan.length;
    return {covered,missing,outcome:!complete?'blocked':selected.size!==covered?'changed':'clean'};
  };
}
