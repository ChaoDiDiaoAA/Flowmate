import {createServicePipeServer,type ServicePipeConnection} from '../apps/service/pipe.ts';
import {readCurrentWindowsSid} from '../packages/shared/src/windows-identity.ts';
import {randomUUID} from 'node:crypto';
import {join} from 'node:path';
import {InMemoryCredentialStore} from '@earendil-works/pi-ai';
import {PiAgentAdapter} from '../packages/runtime-pi/src/session.ts';
import {resolveProductPaths} from '../packages/shared/src/paths.ts';
import {bootstrapDatabase} from '../packages/core/src/storage/bootstrap.ts';
import {migrateScope} from '../packages/core/src/storage/scope-migration.ts';
import {installFolderPreferences} from '../packages/core/src/memory/folder-preferences.ts';
import {installMemoryPolicy} from '../packages/core/src/openviking/manager.ts';
import {privateFolders} from '../packages/core/src/private-folders/repository.ts';
import {startWebServer} from '../apps/web-api/src/server.ts';
import {createFolderRoute} from '../apps/web-api/src/folders/handler.ts';
import {createFolderSessions} from '../apps/web-api/src/folder-sessions/handler.ts';
import {createPreferenceRoute} from '../apps/web-api/src/folder-preferences/handler.ts';
import {createPolicyRoute} from '../apps/web-api/src/memory-policy/handler.ts';
import {createHistoryRoute} from '../apps/web-api/src/history/handler.ts';
import {createMaterialHandler,installMaterialTables} from '../apps/web-api/src/materials/handler.ts';
import {createEvidenceRoute} from '../apps/web-api/src/evidence/handler.ts';
import {createLedgerRoute} from '../apps/web-api/src/ledger/handler.ts';
import {createWorkHandoff} from '../apps/web-api/src/work-handoff.ts';
import {failure} from '../apps/web-api/src/dispatch.ts';
import {applicant,finance,invoice,createDevWorkspace} from './dev-workspace.ts';

// The launcher owns the disposable PostgreSQL container, local files and client sessions.
if (!process.send) throw Error('Use the dev:api launcher.');
const root=process.argv[2];
const paths=resolveProductPaths(root);
if(!paths.ok) throw Error(paths.error.code);
const storage=bootstrapDatabase({...paths.data,databaseFile:join(root,'trial-web.sqlite')});
if(!storage.ok) throw Error(storage.error.code);
const {db,owner}=storage.data;
migrateScope(db,[]);
installFolderPreferences(db);
installMemoryPolicy(db);
installMaterialTables(db);

const database={...owner.coordinator,close:owner.close};
const directories=privateFolders(database);
for(const user of [finance,applicant]) await directories.createFolder(user,'月末复核',randomUUID());
const folders=createFolderRoute(database);
const policy=createPolicyRoute(database);
const preferences=createPreferenceRoute({database,allowsRecall:()=>false});
const agent=new PiAgentAdapter({cwd:root,agentDir:root,credentials:new InMemoryCredentialStore()});
const sessions=createFolderSessions({database,agent,reference:()=>null,invalidate(){},
  allowedMaterial:(_actor,todo,id)=>todo===71&&id===invoice.id});
const messages=createHistoryRoute({database,read:()=>({revision:1,items:[]}),source:()=>null});
const text=invoice.name+' · 金额 '+invoice.invoice+' 元，税额 '+invoice.tax+' 元。';
db.query(`INSERT INTO material_intake(id,version,org,user,todo,name,original,state,pages)
  VALUES(1,'v1','local','applicant',71,?,?,'ready',?)`).run(invoice.name+'.md',Buffer.from(text),JSON.stringify([{page:1,text}]));
const materials=createMaterialHandler({database:owner,allowed:(_actor,todo,id)=>todo===71&&id===invoice.id,
  async parse(){throw Error('No OCR provider in this isolated workspace')}});
const evidence=createEvidenceRoute({
  async allowed(_actor,kind,id,version){return id===1&&(kind==='job'||version==='v1')},
  async readEvidence(_actor,document,page){return page===1?{document,page,pageCount:1,text,boxes:[]}:null},
  async original(_actor,document){return {document,bytes:Buffer.from(text),mime:'text/markdown'}},
  async history(){return {items:[],next:null}},
});
const ledger=createLedgerRoute(async()=>[{...invoice,jobId:1,workId:1,documentId:1,currency:'CNY',canDeliver:false,candidate:null}]);
const workspace=await createDevWorkspace(Number(process.argv[3]),process.env.POSTGRES_PASSWORD!);
const expiresAt=new Date(Date.now()+8*3600000).toISOString();
const clients=[
  {name:'desktop',terminal:'finance',frontendPort:undefined},
  {name:'b',terminal:'finance',frontendPort:5173},
  {name:'c',terminal:'personal',frontendPort:5174},
  {name:'mobile',terminal:'mobile',frontendPort:5175},
] as const;
const servers=clients.map(({name,terminal,frontendPort})=>{
  const actor=terminal==='finance'?finance:applicant;
  const member={orgId:actor.orgId,roles:actor.roles};
  const token=randomUUID(), csrf=randomUUID();
  let active=true;
  const business=createWorkHandoff(workspace.assignments,terminal,async()=>false,async(req,principal)=>{
    const path=new URL(req.url).pathname;
    if(path==='/api/v1/ledger')return ledger(req,principal);
    if(path.startsWith('/api/v1/works'))return workspace.works(req,principal);
    if(path==='/api/v1/documents'&&req.method==='GET')return materials(req,principal);
    if(path.startsWith('/api/v1/documents/')||path.startsWith('/api/v1/jobs/'))return evidence(req,principal);
    if(path.endsWith('/memory-policy'))return policy(req,principal);
    if(path.includes('/memories'))return preferences(req,principal);
    if(path.endsWith('/messages')&&req.method==='GET')return messages(req,principal);
    if(path.includes('/sessions'))return sessions(req,principal);
    if(path.startsWith('/api/v1/me/folders'))return folders(req,principal);
    return failure(404,'not_found');
  });
  const frontendOrigin=frontendPort?'http://127.0.0.1:'+frontendPort:undefined;
  const web=startWebServer({frontendOrigin,audit(){},business,approvals:workspace.approvals,operations:workspace.works.operations(1),
    source:{
      async lookup(value){return active&&value===token?{orgId:actor.orgId,userId:actor.userId,csrf,expiresAt}:null},
      async membership(user,org){return active&&user===actor.userId&&org===actor.orgId?member:null},
      async memberships(user){return {items:active&&user===actor.userId?[member]:[],next:null}},
      async revoke(value){if(value===token)active=false},
      async redeem(){return null},async rotate(){return null},
    }});
  return {web,token,name,frontendPort};
});

// Keep development sessions out of URLs, files and terminal output.
const identity=await readCurrentWindowsSid();
if(!identity.ok)throw Error('无法核对 Windows 用户');
const pipe=await createServicePipeServer({installationId:process.argv[4],ownerSid:identity.data});
async function provideSession(client:ServicePipeConnection){
  const timeout=setTimeout(()=>void client.close(),8000);
  try {
    const name=await client.read();
    const target=servers.find(item=>item.name===name);
    if(!target)return;
    await client.write({port:target.web.port,token:target.token,frontendPort:target.frontendPort});
    await client.read();
  } catch {
    // Reading ends when the client has received its session and closes its end of the pipe.
  } finally {clearTimeout(timeout);await client.close()}
}
let stopping=false;
process.once('disconnect',()=>{stopping=true;void pipe.close()});
process.send('ready');
try {
  while(!stopping){
    const client=await pipe.accept();
    void provideSession(client);
  }
} catch(error){if(!stopping)throw error}
finally {
  await pipe.close();
  for(const {web} of servers)await web.stop(true);
  await workspace.close();
  await owner.close();
}
