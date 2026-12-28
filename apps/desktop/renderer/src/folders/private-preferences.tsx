import {useCallback, useEffect, useState} from 'react';
import {z} from 'zod';
import {folderPage, type PrivateFolder} from '../../../../../packages/contracts/src/private-folder.ts';
import {FolderPreferences, type PreferencePort} from '../../../../../packages/ui/src/preferences/folder-preferences.tsx';

type Reply={status:number;scope?:string;expiresAt?:string;body?:unknown};
declare global {
  interface Window {
    folderPreferences?(request?:{scope:string;command:object}):Promise<Reply>;
  }
}

const id=z.number().int().positive().safe();
const policy=z.object({
  enabled:z.boolean(),allowRecall:z.boolean(),providerForNewSessions:z.enum(['native','openviking']),rev:id,
});
const memories=z.object({next:z.string().nullable(),items:z.array(z.object({
  memoryId:id,rev:id,text:z.string(),consentAt:z.string(),
  source:z.discriminatedUnion('kind',[z.object({kind:z.literal('manual')}),
    z.object({kind:z.literal('message'),sourceSessionId:id,sourceMessageId:id})]),
}))});

async function request(scope:string,command:object) {
  const response=await window.folderPreferences?.({scope,command});
  if(!response||response.status<200||response.status>=300)throw Error(String(response?.status??503));
  return response.body;
}

function Preferences({scope,folder}:{scope:string;folder:PrivateFolder}) {
  const [current,setCurrent]=useState<z.infer<typeof policy>>();
  const [error,setError]=useState(false);
  const folderId=folder.id;
  useEffect(()=>{
    let active=true;
    void request(scope,{kind:'policy',folderId}).then(value=>{
      if(active)setCurrent(policy.parse(value));
    }).catch(()=>{if(active)setError(true)});
    return ()=>{active=false};
  },[scope,folderId]);
  const list=useCallback<PreferencePort['list']>(async(q,cursor,signal)=>{
    const data=await request(scope,{kind:'list',folderId,q,cursor:cursor??undefined});
    signal.throwIfAborted();
    return memories.parse(data);
  },[scope,folderId]);
  if(error)return <p role="alert">无法核对当前目录权限，请刷新目录。</p>;
  if(!current)return <p role="status">正在读取目录设置…</p>;
  if(!current.enabled)return <p>此目录已停用记忆。</p>;
  return <FolderPreferences scope={scope} folderId={folderId} list={list} enabled={current.allowRecall}
    engine={current.providerForNewSessions==='native'?'本机':'OpenViking'} source={{kind:'manual'}}
    change={async (intent,key)=>{
      if(intent.kind==='policy'){
        const saved=policy.parse(await request(scope,{kind:'recall',key,folderId,rev:current.rev,enabled:intent.enabled}));
        if(saved.rev!==current.rev+1||saved.allowRecall!==intent.enabled)throw Error('unconfirmed');
        setCurrent(saved);
        return {};
      }
      const command=intent.kind==='save'?{kind:'save',text:intent.text,confirmed:true}:intent;
      const result=await request(scope,{...command,key,folderId});
      if(intent.kind==='forget')return z.object({operationId:z.string().uuid()}).parse(result);
      z.object({memoryId:id,rev:id,consentAt:z.string()}).parse(result);
      return {};
    }}/>;
}

export function PrivatePreferences(){
  const [folders,show]=useState<{scope:string;items:PrivateFolder[]}>();
  const [selected,select]=useState<number>();
  const [notice,setNotice]=useState('');
  const [attempt,refresh]=useState(0);
  useEffect(()=>{
    let active=true;
    let expiry:ReturnType<typeof setTimeout>|undefined;
    function clear(){
      show(undefined);select(undefined);setNotice('目录访问已失效，请刷新目录。');
    }
    function onVisibility(){
      if(document.hidden){active=false;clear()}
      else refresh(n=>n+1);
    }
    document.addEventListener('visibilitychange',onVisibility);
    async function read(){
      show(undefined);select(undefined);setNotice('正在核对目录权限…');
      const grant=await window.folderPreferences?.();
      const deadline=Date.parse(grant?.expiresAt??'');
      if(!grant?.scope||grant.status!==200||!Number.isFinite(deadline)||deadline<=Date.now())throw Error();
      const items:PrivateFolder[]=[];
      let cursor:string|undefined;
      const seen=new Set<string>();
      do{
        const page=folderPage.parse(await request(grant.scope,{kind:'folders',cursor}));
        if(!active)return;
        items.push(...page.items);
        cursor=page.next??undefined;
        if(cursor&&seen.has(cursor))throw Error();
        if(cursor)seen.add(cursor);
      }while(cursor);
      if(deadline<=Date.now())throw Error();
      expiry=setTimeout(clear,Math.min(2147483647,deadline-Date.now()));
      show({scope:grant.scope,items});
      setNotice(items.length?'':'当前工作区没有已授权的私人目录。');
    }
    void read().catch(()=>{if(active)setNotice('当前工作区未提供私人目录权限。')});
    return ()=>{active=false;clearTimeout(expiry);document.removeEventListener('visibilitychange',onVisibility)};
  },[attempt]);
  const folder=folders?.items.find(item=>item.id===selected);
  return <section className="private-preferences" aria-label="目录偏好">
    <header>
      <label>私人目录
        <select value={selected??''} disabled={!folders?.items.length} onChange={event=>select(Number(event.target.value)||undefined)}>
          <option value="">选择已授权的目录</option>
          {folders?.items.map(row=><option key={row.id} value={row.id}>{row.name} · #{row.id}</option>)}
        </select>
      </label>
      <button type="button" className="secondary-button" onClick={()=>refresh(n=>n+1)}>刷新目录</button>
    </header>
    {notice&&<p className="memory-settings-muted">{notice}</p>}
    {folders&&folder&&<Preferences key={folder.id} scope={folders.scope} folder={folder}/>}
  </section>;
}
