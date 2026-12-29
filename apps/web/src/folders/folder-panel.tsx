import { MemoryBinding } from '../memory-policy/memory-binding';
import { useMemo } from 'react';
import { FolderSessions } from '../session-directory/folder-sessions.tsx';
import { folderPage, folderReceipt } from '../../../../packages/contracts/src/private-folder.ts';
import { FolderSelector, type FolderPort } from '../../../../packages/ui/src/folders/folder-selector.tsx';

const base = '/api/v1/me/folders';
export function folderClient(csrf: string): FolderPort {
  return {
    async list(signal) {
      const items = [];
      let url: string | null = base + '?limit=100';
      while (url) {
        const response: Response = await fetch(url, { signal });
        if (!response.ok) throw Error(String(response.status));
        const page = folderPage.parse(await response.json());
        items.push(...page.items);
        url = page.next ? base + '?limit=100&cursor=' + encodeURIComponent(page.next) : null;
      }
      return items;
    },
    async save(key, name, target) {
      const headers: Record<string, string> = { 'Content-Type': 'application/json', 'X-Flowmate-CSRF': csrf, 'Idempotency-Key': key };
      if (target) headers['If-Match'] = '"' + target.rev + '"';
      const result = await fetch(target ? base + '/' + target.id : base, { method: target ? 'PATCH' : 'POST', headers, body: JSON.stringify({ name }) });
      if (!result.ok) throw Error(String(result.status));
      return folderReceipt.parse(await result.json());
    }
  };
}
type Session={scope:string;folderId:number;sessionId:number};
export function FolderPanel({ scope, csrf, active, onSession, memory }: {
  scope:string;csrf:string;memory?:boolean;active?:Session;onSession?(value:Session|undefined):void;
}) {
  const port = useMemo(() => folderClient(csrf), [csrf]);
  const selected = history.state?.folder;
  return <FolderSelector key={scope} port={port} initial={selected?.scope === scope ? selected.id : undefined}
    changeFolder={id => history.replaceState({ ...history.state, folder: { scope, id } }, '')}>
    {folder=>memory?<MemoryBinding scope={scope} folderId={folder.id} csrf={csrf}/>:<>
      {active?.scope===scope&&active.folderId===folder.id&&<p role="status">当前会话 S{active.sessionId}</p>}
      <FolderSessions scope={scope} folderId={folder.id} csrf={csrf} unbind={id=>{
        if(active?.scope!==scope||active.folderId!==folder.id||active.sessionId!==id)return;
        history.replaceState({...history.state,session:null},'');
        onSession?.(undefined);
      }} open={sessionId=>{
        const session={scope,folderId:folder.id,sessionId};
        history.replaceState({...history.state,session},'');
        onSession?.(session);
      }}/>
    </>}
  </FolderSelector>;
}
