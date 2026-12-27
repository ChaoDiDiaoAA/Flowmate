import {OperationKey,type Principal} from '@flowmate/contracts';
import type {DbHandle} from '../../../../packages/core/src/storage/database.ts';
import {readReport,reportPath} from '../../../../agent-eval/src/reports/store.ts';
import {checkExportEvidence,exportReport} from '../../../../agent-eval/src/langfuse/export.ts';
import type {LangfuseConnection} from '../../../../agent-eval/src/configuration.ts';
import {failure} from '../dispatch.ts';
import {z} from 'zod';

const requestSchema=z.object({reportVersion:z.number().int().safe().positive(),target:OperationKey}).strict();
type Grant={repo:string;reportVersion:number;projectId:string;connection:LangfuseConnection};
type Receipt={executionId:string;operationId:string;reportVersion:number;target:string;projectId:string;baseUrl:string};
type Options={
  database:Pick<DbHandle,'transaction'|'read'>;
  resolve(user:Principal,executionId:string,target:string):Grant|null;
};
const missing=()=>failure(404,'not_found');
const invalid=()=>failure(422,'input_invalid');
const reply=(data:unknown,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}});

export function createExportRoute({database,resolve}:Options){
  const active=new Set<string>();
  return async (request:Request,user:Principal)=>{
    const url=new URL(request.url);
    const path=/^\/api\/v1\/evaluations\/([\w.-]+)\/exports(?:\/([\w-]+))?$/.exec(url.pathname);
    if(!path||!user.roles.includes('exporter'))return missing();
    const [,executionId,operationId]=path;
    if(url.search||request.method!==(operationId?'GET':'POST'))return missing();
    const owner={ownerKind:'evaluation-export',ownerId:JSON.stringify([user.orgId,user.userId])};
    async function transfer(receipt:Receipt,grant:Grant,readOnly:boolean){
      const file=reportPath(grant.repo,executionId);
      const report=readReport(file);
      if(report.executionId!==executionId)throw Error('Wrong execution');
      const authorized=()=>{
        const current=resolve(user,executionId,receipt.target);
        return current?.repo===grant.repo&&current.reportVersion===receipt.reportVersion&&current.projectId===receipt.projectId&&
          current.connection.baseUrl===receipt.baseUrl;
      };
      if(!authorized())throw Error('Export revoked');
      return exportReport(report,file,undefined,grant.repo,{connection:grant.connection,projectId:receipt.projectId,authorized,readOnly});
    }
    try{
      if(operationId){
        const stored=await database.read(store=>store.contents.read({...owner,relativePath:'operations/'+operationId}));
        if(!stored)return missing();
        const receipt=JSON.parse(Buffer.from(stored).toString()) as Receipt;
        if(receipt.executionId!==executionId)return missing();
        const grant=resolve(user,executionId,receipt.target);
        if(!grant||grant.reportVersion!==receipt.reportVersion||grant.projectId!==receipt.projectId||grant.connection.baseUrl!==receipt.baseUrl)return missing();
        if(active.has(operationId))return reply({state:'pending',remoteRef:null});
        try{
          const state=await transfer(receipt,grant,true);
          if(!resolve(user,executionId,receipt.target))return missing();
          return state.status==='complete'?reply({state:'sent',remoteRef:executionId}):
            reply({state:state.status==='error'?'failed':'unknown',remoteRef:null});
        }catch{return reply({state:'unknown',remoteRef:null});}
      }
      const key=OperationKey.safeParse(request.headers.get('Idempotency-Key'));
      const parsed=requestSchema.safeParse(await request.json().catch(()=>null));
      if(!parsed.success||!key.success||request.headers.get('content-type')?.split(';')[0]!=='application/json')return invalid();
      async function exportEvidence(id:string,reportVersion:number,target:string,requestId:string){
        const grant=resolve(user,id,target);
        if(!grant||!grant.projectId)return missing();
        const link={...owner,relativePath:'requests/'+requestId};
        const existing=await database.read(store=>store.contents.read(link));
        const replay=(prior:Receipt)=>{
          if(prior.executionId!==id||prior.reportVersion!==reportVersion||prior.target!==target||
             prior.projectId!==grant.projectId||prior.baseUrl!==grant.connection.baseUrl)return failure(409,'intent_conflict');
          return grant.reportVersion===reportVersion?reply({operationId:prior.operationId},202):missing();
        };
        if(existing)return replay(JSON.parse(Buffer.from(existing).toString()));
        if(grant.reportVersion!==reportVersion)return failure(412,'stale_revision');
        const file=reportPath(grant.repo,id);
        const report=readReport(file);
        if(report.executionId!==id)return missing();
        try{checkExportEvidence(report,grant.connection);}catch{return failure(422,'export_denied');}
        const receipt:Receipt={executionId:id,operationId:crypto.randomUUID(),reportVersion,target,projectId:grant.projectId,
          baseUrl:grant.connection.baseUrl};
        const prior=await database.transaction(store=>{
          const saved=store.contents.read(link);
          if(saved)return JSON.parse(Buffer.from(saved).toString()) as Receipt;
          const payload=Buffer.from(JSON.stringify(receipt));
          store.contents.remember(link,payload);
          store.contents.remember({...owner,relativePath:'operations/'+receipt.operationId},payload);
          return null;
        });
        if(prior)return replay(prior);
        active.add(receipt.operationId);
        void transfer(receipt,grant,false).catch(()=>console.error('Evaluation delivery not confirmed'))
          .finally(()=>active.delete(receipt.operationId));
        return reply({operationId:receipt.operationId},202);
      }
      return await exportEvidence(executionId,parsed.data.reportVersion,parsed.data.target,key.data);
    }catch{return failure(503,'unavailable');}
  };
}
