import {useCallback} from 'react';
import {FolderPreferences,type PreferencePort} from '../../../../packages/ui/src/preferences/folder-preferences.tsx';

type Props=Omit<PreferencePort,'list'|'change'>&{
  csrf:string;
  setRecall?(enabled:boolean,key:string):Promise<void>;
};
async function read(url:string,options:RequestInit){
  const response=await fetch(url,{...options,cache:'no-store'});
  if(!response.ok)throw response.status;
  return response.json();
}

export function WebPreferences({csrf,setRecall,...scope}:Props){
  const path='/api/v1/me/folders/'+scope.folderId+'/memories';
  const list=useCallback<PreferencePort['list']>((q,cursor,signal)=>{
    const params=new URLSearchParams({q});
    if(cursor)params.set('cursor',cursor);
    return read(path+'?'+params,{signal});
  },[path]);
  return <FolderPreferences {...scope} policyManaged={!setRecall} list={list} change={async(intent,key)=>{
    if(intent.kind==='policy'){if(!setRecall)throw Error('403');await setRecall(intent.enabled,key);return {};}
    const headers=new Headers({'X-Flowmate-CSRF':csrf,'Idempotency-Key':key});
    if(intent.kind==='forget'){
      headers.set('If-Match','"'+intent.rev+'"');
      return read(path+'/'+intent.memoryId,{method:'DELETE',headers});
    }
    headers.set('Content-Type','application/json');
    return read(path,{method:'POST',headers,body:JSON.stringify({text:intent.text,source:intent.source,confirmed:true})});
  }}/>;
}
