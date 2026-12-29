export type Item={claimId:string;revision:number};
export type Strategy='page'|'window'|'more';
export const strategies:Strategy[]=['page','window','more'];

// Render the same three positions, including a return to the first page.
export function visibleRange(strategy:Strategy,offset:number,total:number){
  if(strategy==='window')return [offset,Math.min(total,offset+12)] as const;
  if(strategy==='more')return [0,Math.min(total,offset+40)] as const;
  return [offset,Math.min(total,offset+40)] as const;
}

export function percentile(values:number[],fraction:number){
  if(!values.length||!values.every(Number.isFinite)||fraction<=0||fraction>1)throw Error('Invalid sample');
  return [...values].sort((a,b)=>a-b)[Math.ceil(values.length*fraction)-1]!;
}

export function validateVersions(rows:Item[],expected:Item[]){
  if(!expected.length||rows.length!==expected.length)throw Error('Incomplete set of claims');
  const seen=new Set<string>();
  rows.forEach((row,i)=>{
    if(seen.has(row.claimId)||row.claimId!==expected[i]?.claimId||row.revision!==expected[i]?.revision)
      throw Error('Unexpected claim or revision');
    seen.add(row.claimId);
  });
}
