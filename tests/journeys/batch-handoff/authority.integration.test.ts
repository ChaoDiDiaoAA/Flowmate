import {expect,test} from 'bun:test';
import {SQL} from 'bun';
import {randomUUID} from 'node:crypto';
import {join} from 'node:path';
import {ok,type Principal} from '@flowmate/contracts';
import {migrateAuthority} from '../../../packages/core/src/storage/self-hosted/migration.ts';
import {createAuthorityStore} from '../../../packages/core/src/storage/self-hosted/authority-store.ts';
import {migrateControl} from '../../../apps/pa-control/postgres.ts';
import {createWorkRoute,grantWorkRegistration} from '../../../apps/web-api/src/works/handler.ts';
import {grantAttemptCommands} from '../../../apps/web-api/src/attempts/hosted.ts';
import {createAttemptRoute} from '../../../apps/web-api/src/attempts/handler.ts';
import {createAssignmentScope} from '../../../packages/core/src/personal-agent/assignment-scope.ts';
import {createAssignmentRoute} from '../../../apps/web-api/src/assignments/handler.ts';
import {createSupplementRoute} from '../../../apps/web-api/src/supplement/handler.ts';
import {makeCurrentSelectedCandidate} from '../../support/selected-candidate.ts';
import {createFileStore} from '../../../packages/core/src/storage/file-store.ts';
import {createInvoiceEditService,formatInvoiceExport} from '../../../packages/core/src/invoice-edit/service.ts';
import {createDecisionRoute} from '../../../apps/web-api/src/candidate-decision/handler.ts';
import {createResults} from '../../../apps/web-api/src/results/handler.ts';
import {createWebApi} from '../../../apps/web-api/src/entry.ts';
import {summarize} from '../../../packages/core/src/jobs/invoice-ledger.ts';

const database=process.env.FM_TEST_DB;
const actor={orgId:'team',userId:'owner',roles:['finance','reviewer']};
const applicant={orgId:'team',userId:'staff',roles:['applicant']};
const firstAccepted=process.env.FM_BATCH_SCENARIO==='accept-a';
const first=firstAccepted?{name:'A-001',netAmount:'100.00',taxAmount:'13.00',totalAmount:'113.00'}:
  {name:'B',netAmount:'200.00',taxAmount:'26.00',totalAmount:'226.00'};
const second=firstAccepted?{name:'B-002',invoice:'226.00',tax:'26.00'}:{name:'A',invoice:'113.00',tax:'13.00'};
const documents=[{id:1,version:'v1',name:first.name},{id:2,version:'v1',name:second.name}];

// The parent drives independent clients. Stdin is reserved for fixture setup and assertions, never exposed as API routes.
test.skipIf(!process.env.FM_BATCH_CHILD)('serve the isolated two-invoice journey',async()=>{
  if (!database || !/^flowmate_pa_test_[a-f0-9]{12}$/.test(database)) throw Error('test database required');
  const options = { adapter: 'postgres' as const, hostname: '127.0.0.1', port: 54321, database };
  const migrator = new SQL({ ...options, username: database + '_migrator', password: process.env.FM_TEST_MIGRATOR! });
  const sql = new SQL({ ...options, username: database + '_app', password: process.env.FM_TEST_PASS! });
  const binding = { instanceId: randomUUID(), workspaceId: randomUUID(), scope: actor };
  const {instanceId,workspaceId}=binding;
  const store=await makeCurrentSelectedCandidate(true);
  const files=createFileStore({root:store.root,databaseFile:store.db.filename,artifactsDir:join(store.root,'artifacts'),
    outputsDir:join(store.root,'outputs'),logsDir:join(store.root,'logs'),runtimeDir:join(store.root,'runtime')},store);
  const edits=createInvoiceEditService({database:store,files,now:()=>store.stamp,validate:()=>ok({checks:[],issues:[]})});
  const decision=createDecisionRoute(edits,user=>user.userId===actor.userId?'CNY':null);
  const servers:Bun.Server<undefined>[]=[];
  try{
    await migrateAuthority(migrator,database);
    await migrateControl(migrator,database,{...binding,userId:actor.userId});
    await grantWorkRegistration(migrator,database);
    await grantAttemptCommands(migrator,database);
    const authority=await createAuthorityStore(sql,binding);
    const works=await createWorkRoute(sql,binding,async(_tx,_actor,agent,refs)=>
      agent===1&&refs.every(ref=>documents.some(doc=>doc.id===ref.id&&doc.version===ref.version))
      ?{revision:2,modelId:'test',thinkingLevel:'off',skills:[],tools:[],budget:100,childLimit:1}:null);
    const scope=await createAssignmentScope(sql,binding,async(_tx,org,user)=>org==='team'&&['owner','staff'].includes(user));
    const attempts=createAttemptRoute(async()=>({scope,admit:async()=>true}));
    const base='/api/v1/';
    const job=base+'jobs/'+store.jobId+'/candidates/';
    const call=(candidate:number,path='',body?:unknown,rev=0)=>decision(new Request('http://localhost'+job+candidate+path,{
      method:body?'POST':'GET',body:JSON.stringify(body),headers:{'Content-Type':'application/json','Idempotency-Key':'sample','If-Match':'"'+rev+'"'}}),actor);
    const detail=await (await call(store.candidateId)).json();
    Object.assign(detail.draft.fields,{sellerTaxId:'TESTSELLER001',netAmount:first.netAmount,taxAmount:first.taxAmount,totalAmount:first.totalAmount});
    const saved=await (await call(store.candidateId,'/revisions',{draft:detail.draft},detail.revision)).json();
    const candidateId:number=saved.candidate.candidateId;
    const source={id:candidateId,sequence:saved.candidate.sequence};
    const grant=async(user:Principal,terminal:'personal'|'mobile'|'finance')=>scope.withWork(user,terminal,1,async tx=>{
      const [row]=await tx`SELECT decision FROM pa.items WHERE work_id=1 AND item_id=1 AND disposition='accepted'`;
      return row?.decision?.candidateRef?.id===candidateId;
    });
    const bundle=await Bun.build({entrypoints:['./batch.tsx'],files:{'./batch.tsx':`
      import {createRoot} from 'react-dom/client';
      import {WorkComposer} from './apps/web/src/works/work-composer.tsx';
      import {SupplementForm} from './apps/web/src/supplement/supplement-form.tsx';
      import {DeliveryList} from './apps/web/src/results/delivery-list.tsx';
      const root=createRoot(document.querySelector('main'));
      const profile={location:'批次 07',personalAgentId:1,revision:2,model:'test',thinking:'off',budget:100,childLimit:1,skills:[]};
      if(location.pathname==='/create')root.render(<WorkComposer scope="batch" profile={profile} documents={${JSON.stringify(documents)}} csrf="trial" refreshProfile={()=>{}}/>);
      if(location.pathname==='/supplement')root.render(<SupplementForm scope="batch" csrf="trial" todo={{workId:1,itemId:2,todoId:71,revision:${firstAccepted?4:3}}}
        materials={[{id:2,version:'v1'}]} refresh={()=>{}}/>);
      if(location.pathname==='/receive')root.render(<DeliveryList scope="batch"/>);
      if(location.pathname==='/publish')root.render(<DeliveryList scope="batch" publish={{candidateId:${candidateId},csrf:'trial'}}/>);
    `},target:'browser',minify:true,define:{'process.env.NODE_ENV':'"production"'}});
    if(!bundle.success)throw Error('cannot build journey clients');
    const script=await bundle.outputs.find(o=>o.path.endsWith('.js'))!.text();
    const start=(user:Principal,terminal:'finance'|'personal'|'mobile')=>{
      const assign=createAssignmentRoute(scope,terminal);
      const supplement=createSupplementRoute(scope,terminal,async()=>false);
      const token=randomUUID();
      let api:ReturnType<typeof createWebApi>;
      const server=Bun.serve({hostname:'127.0.0.1',port:0,fetch(request){
        const url=new URL(request.url);
        if(url.pathname==='/bundle.js')return new Response(script,{headers:{'Content-Type':'text/javascript'}});
        if(!url.pathname.startsWith('/api/'))return new Response('<meta charset="utf-8"><meta name="viewport" content="width=device-width"><main></main><script src="/bundle.js"></script>',{headers:{'Content-Type':'text/html'}});
        if(!process.env.FM_BATCH_CLIENT||request.headers.get('X-Batch-Client')!==process.env.FM_BATCH_CLIENT)
          return new Response(null,{status:401});
        request.headers.set('cookie','__Host-flowmate='+token);
        return api(request);
      }});
      servers.push(server);
      api=createWebApi({origin:server.url.origin,audit(){},operations:works.operations(1),source:{
        async lookup(value){return value===token?{userId:user.userId,orgId:user.orgId,csrf:'trial',expiresAt:new Date(Date.now()+120000).toISOString()}:null;},
        async membership(){return {orgId:user.orgId,roles:user.roles};},async memberships(){return {items:[],next:null};},
        async redeem(){return null;},async rotate(){return null;},async revoke(){},
      },business:async(req,principal)=>{
        const path=new URL(req.url).pathname;
        if(path.startsWith(job))return decision(req,principal);
        if(path.includes('/me/results')||path.endsWith('/exports')){
          const allowed=await grant(principal,terminal);
          return createResults({database:store,files,edits,candidates:(_store,_who,action)=>
            allowed&&(action==='download'?terminal!=='finance':terminal==='finance')?[candidateId]:[]}).route(req,principal);
        }
        if(path.includes('/operations/')||path.endsWith('/supplements'))return supplement(req,principal);
        if(path.endsWith('/continue')||path.includes('/attempts/'))return attempts(req,principal);
        if(path.includes('/me/')||path.includes('/todos/')||path.endsWith('/access'))return assign(req,principal);
        return works(req,principal);
      }});
      return server.url.origin;
    };
    const report=(value:unknown)=>process.stdout.write('BATCH '+JSON.stringify(value)+'\n');
    report({b:start(actor,'finance'),desktop:start(actor,'finance'),c:start(applicant,'personal'),
      phone:start(applicant,'mobile'),stranger:start({...applicant,userId:'stranger'},'personal'),job:job+candidateId,revision:saved.revision});
    for await(const line of console){
      const step=line.trim();
      if(!step||step==='finish')break;
      if(step==='fixture'){
        // The two source facts are synthetic runtime outputs. Both must match the Work actually created by finance.
        await migrator.begin(async tx=>{
          await tx.unsafe('SET LOCAL ROLE '+database+'_owner');
          const items=await tx`SELECT item_id,facts FROM pa.items WHERE work_id=1 ORDER BY item_id`;
          expect(items.map((i:{facts:unknown})=>i.facts)).toEqual(documents.map(({id,version})=>({id,version})));
          const keys=tx`${instanceId},${workspaceId},1`;
          await tx`INSERT INTO pa.todos VALUES(${keys},2,71,true,'{}')`;
          await tx`INSERT INTO pa.candidates VALUES(${keys},1,${candidateId},${source.sequence},${JSON.stringify(saved.candidate)}::text::jsonb)`;
        });
        report({ready:true});continue;
      }
      const accepted=await store.read(s=>s.candidates.readAccepted(candidateId));
      if(step==='resolve-a'){
        report(await authority.commitCommand(actor,workspaceId,{workId:1,itemId:2,requestId:'exclude-a',expectedRevision:6,
          decision:{kind:'excluded',reason:'原票 A 不在本次交付范围内'}}));continue;
      }
      if(step==='link'){
        if(!accepted.ok||accepted.data.documentRef.id!==1||accepted.data.documentRef.version!=='v1')throw Error('missing acceptance');
        const value=await store.read(s=>s.db.query<{facts:string},[number]>(
          "SELECT json_extract(safe_summary,'$.requestFacts') AS facts FROM business_events WHERE type='candidate_accepted' AND result='succeeded' AND candidate_id=?").get(candidateId));
        if(!value)throw Error('missing review');
        const decision={kind:'accepted',candidateRef:source,acceptRequest:JSON.parse(value.facts)};
        const dispose=(itemId:number)=>authority.commitCommand(actor,workspaceId,{workId:1,itemId,requestId:'link-'+itemId,expectedRevision:firstAccepted?3:5,decision});
        await expect(dispose(2)).rejects.toThrow('candidate_unavailable');
        report(await dispose(1));continue;
      }
      const released=await grant(actor,'finance');
      const totals=summarize([{workId:1,jobId:store.jobId,documentId:1,version:'v1',name:first.name,currency:'CNY',invoice:first.totalAmount,
        tax:first.taxAmount,canDeliver:!!released,candidate:{id:candidateId,amount:saved.candidate.total,accepted:accepted.ok}},
        {workId:1,jobId:store.jobId+1,documentId:2,version:'v1',...second,currency:'CNY',canDeliver:false,candidate:null}],'CNY').totals;
      const audit=await scope.withWork(actor,'finance',1,async tx=>{
        const [row]=await tx`SELECT count(*)::int AS inputs,count(*) FILTER(WHERE item_id<>2 OR todo_id<>71)::int AS wrong FROM pa.inputs WHERE work_id=1`;
        return row;
      });
      report({totals,audit,expected:accepted.ok?formatInvoiceExport(accepted.data.candidate,accepted.data.documentRef,'json'):null});
    }
  }finally{
    for(const server of servers)server.stop(true);
    await Promise.all([sql.close(),migrator.close()]);
  }
},150000);
