import {useMemo} from 'react';
import {SessionDirectory} from '../../../../packages/ui/src/session-directory/session-directory.tsx';
import {folderSessionClient} from '../sessions/client.ts';

export function FolderSessions(props:{
  scope:string;folderId:number;csrf:string;open(id:number):void;unbind?(id:number):void;referenceIds?:number[];
  message?:{sessionId:number;messageId:number};
}){
  const port=useMemo(()=>folderSessionClient(props.folderId,props.csrf),[props.folderId,props.csrf]);
  return <SessionDirectory key={JSON.stringify([props.scope,props.folderId])} port={port} open={props.open} unbind={props.unbind}
    referenceIds={props.referenceIds} message={props.message}/>;
}
