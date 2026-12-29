import {useRef,type ReactNode} from 'react';
import {menus,type EntryKey} from '../../../navigation/entries';
import './mobile-workspace.css';

const entries:EntryKey[]=['workspace','memory','skills','research','library','matters','oa','runs'];

export function MobileProfile({navigate,children}:{navigate(key:EntryKey):void;children:ReactNode}){
  const settings=useRef<HTMLElement>(null);
  return <section className="fm-task mobile-profile">
    <h2 aria-hidden="true">我的</h2>
    <div className="task-actions">
      <button onClick={()=>navigate('memory')}>记忆管理 ↗</button>
      <button onClick={()=>navigate('runs')}>运行记录 ↗</button>
    </div>
    <button className="profile-identity" onClick={()=>{
      settings.current?.focus({preventScroll:true});
      settings.current?.scrollIntoView({block:'start'});
    }}>
      <b aria-hidden="true">我</b><span>个人偏好<small>外观与回答方式</small></span><span aria-hidden="true">›</span>
    </button>
    <div className="profile-links">
      {entries.map(key=><button key={key} onClick={()=>navigate(key)}>
        {menus.mobile.find(entry=>entry.key===key)?.label}<span aria-hidden="true">›</span>
      </button>)}
    </div>
    <section className="profile-settings" tabIndex={-1} ref={settings}>{children}</section>
  </section>;
}
