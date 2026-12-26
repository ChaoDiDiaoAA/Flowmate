import {useState} from 'react';
import './plan.css';

export function StepOrder({steps,disabled,change}:{steps:string[];disabled:boolean;change(steps:string[]):void}){
  const [ordered,setOrdered]=useState(steps);
  function move(index:number,offset:number){
    const target=index+offset;
    if(target<0||target>=ordered.length)return;
    const next=ordered.slice();
    [next[target],next[index]]=[ordered[index]!,ordered[target]!];
    setOrdered(next);change(next);
  }
  return <ol className="research-order">{ordered.map((label,i)=><li key={i}>
    <span>{i+1}. {label}</span>
    <button type="button" aria-label={'上移第 '+(i+1)+' 步'} disabled={disabled||!i} onClick={()=>move(i,-1)}>上移</button>
    <button type="button" aria-label={'下移第 '+(i+1)+' 步'} disabled={disabled||i===ordered.length-1} onClick={()=>move(i,1)}>下移</button>
  </li>)}</ol>;
}
