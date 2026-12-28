import {createContext, type RefObject} from 'react';

// Only the active file picker can retain an unsent selection while the browser checks access again.
export type FileSelection={
  open():boolean;
  verify(signal:AbortSignal):Promise<boolean>;
};
export const PendingFileSelection=createContext<RefObject<FileSelection|null>|null>(null);
