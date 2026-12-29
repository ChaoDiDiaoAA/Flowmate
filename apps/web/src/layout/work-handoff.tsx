import {useEffect,useState,type ComponentProps} from 'react';

type Queue=typeof import('../routes/c/work/work-handoff').WorkHandoff;

// Keep the personal queue out of the finance bundle and render it as soon as the module is ready.
export function WorkHandoff(props:ComponentProps<Queue>){
  const [queue,setQueue]=useState<Queue|null>();
  useEffect(()=>{
    let active=true;
    void import('../routes/c/work/work-handoff').then(module=>{
      if(active)setQueue(()=>module.WorkHandoff);
    }).catch(()=>{if(active)setQueue(null)});
    return ()=>{active=false};
  },[]);
  if(queue===null)return <p role="alert">无法打开待办，请刷新页面。</p>;
  if(!queue)return <p role="status">正在读取待办…</p>;
  const QueueView=queue;
  return <QueueView {...props}/>;
}
