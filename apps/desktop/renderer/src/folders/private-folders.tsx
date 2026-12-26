import { FolderSelector, type FolderPort } from '../../../../../packages/ui/src/folders/folder-selector.tsx';

export type DesktopFolders = { scope: string; port: FolderPort; changeFolder(id: number): void };
export function PrivateFolders(props: DesktopFolders) {
  return <FolderSelector key={props.scope} port={props.port} changeFolder={props.changeFolder} />;
}
