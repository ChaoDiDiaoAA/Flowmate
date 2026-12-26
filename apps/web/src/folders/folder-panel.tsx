import { useMemo } from 'react';
import { folderPage, folderReceipt } from '../../../../packages/contracts/src/private-folder.ts';
import { FolderSelector, type FolderPort } from '../../../../packages/ui/src/folders/folder-selector.tsx';

const base = '/api/v1/me/folders';
function client(csrf: string): FolderPort {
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
export function FolderPanel({ scope, csrf }: { scope: string; csrf: string }) {
  const port = useMemo(() => client(csrf), [csrf]);
  const selected = history.state?.folder;
  return <FolderSelector key={scope} port={port} initial={selected?.scope === scope ? selected.id : undefined}
    changeFolder={id => history.replaceState({ ...history.state, folder: { scope, id } }, '')} />;
}
