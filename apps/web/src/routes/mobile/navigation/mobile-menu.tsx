import {useState,type RefObject} from 'react';
import {menus,type EntryKey} from '../../../navigation/entries';
import {EntryIcon} from '../../../navigation/entry-icon';
import './mobile-menu.css';

export function MobileMenu({dialog,current,navigate}:{
  dialog:RefObject<HTMLDialogElement|null>;current:EntryKey;navigate(key:EntryKey):void;
}){
  const [query,search]=useState('');
  const needle=query.trim().toLowerCase();
  const matches=menus.mobile.filter(item=>(item.label+' '+item.key).toLowerCase().includes(needle));
  return <dialog ref={dialog} className="mobile-menu" aria-label="全部功能" onClose={()=>search('')}>
    <header><h2>全部功能</h2><button type="button" aria-label="关闭" onClick={()=>dialog.current?.close()}>×</button></header>
    <input type="search" value={query} aria-label="搜索功能" placeholder="搜索功能"
      onChange={event=>search(event.target.value)}
      onKeyDown={event=>{
        if(!event.nativeEvent.isComposing&&event.key==='Enter'&&matches.length===1)navigate(matches[0]!.key);
      }}/>
    <div>{matches.map(({key,label})=><button type="button" key={key} aria-current={current===key?'page':undefined}
      onClick={()=>navigate(key)}>{label}<EntryIcon name={key}/></button>)}</div>
    {!matches.length&&<p role="status">没有匹配的功能。<button type="button" onClick={()=>search('')}>清空搜索</button></p>}
  </dialog>;
}
