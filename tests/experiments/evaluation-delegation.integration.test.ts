import { test, expect } from 'bun:test';
import { randomUUID } from 'node:crypto';
import { join, resolve } from 'node:path';
import { readdirSync, existsSync } from 'node:fs';
import { ok } from '@flowmate/contracts';
import { scanEvidence } from '../../agent-eval/src/execution/evidence-safety.ts';
import { delegate, trialRoot } from './evaluation-fixtures.ts';

const dataset = 'facility-test';
const runs = resolve(import.meta.dir,'../../agent-eval/runs');
const production = () => existsSync(runs) ? readdirSync(runs).sort() : [];
const repetitions = process.env.FM_DELEGATION_PERF === '1' ? 3 : 1;

for (const strategy of ['organization','dedicated']) {
  for (let sample=0;sample<repetitions;sample++) test(strategy+' Worker trial '+sample,async()=>{
    const original = production();
    const roots = [trialRoot(),trialRoot()];
    const previous = process.env.FM_PROBE_TOKEN;
    process.env.FM_PROBE_TOKEN = randomUUID();
    try {
      const foreign: {executionId:string;requestId:string}[]=[];
      for (const [index,root] of roots.entries()) {
        const org='org-'+index;
        const other=roots[1-index]!;
        const observed: typeof foreign=[];
        let session=delegate(org,root);
        const rows: object[]=[];
        let closed=false;
        let calls=0, delay=false;
        const server=Bun.serve({hostname:'127.0.0.1',port:0,async fetch(request){
          calls++;
          if(delay)await new Promise<void>(done=>{
            const timeout=setTimeout(done,5000);
            request.signal.addEventListener('abort',()=>{clearTimeout(timeout);done();},{once:true});
          });
          const chunks=['synthetic answer',''].map(content=>'data: '+JSON.stringify({id:'synthetic',model:'gpt-oss-120b',
            object:'chat.completion.chunk',created:1,choices:[{index:0,delta:{content},finish_reason:content?null:'stop'}]})+'\n\n');
          return new Response(chunks.join('')+'data: [DONE]\n\n',{headers:{'content-type':'text/event-stream'}});
        }});
        const settings={revision:1,agent:{api:'openai-completions' as const,model:'gpt-oss-120b',baseUrl:server.url.origin+'/v1'},
          judge:null,credentials:{agent:'configured' as const,judge:'missing' as const}};
        async function probeWorker(orgId:string,directory:string,datasetId:string,cancel:boolean,loseResponse=false){
          const requestId=randomUUID();
          const began=performance.now();
          const client=session.claim(orgId,directory,datasetId,requestId);
          if(!client)throw Error('Unexpected admission failure');
          const claimed=performance.now();
          const ready=await client.control();
          if(!ready.ok)throw Error(ready.error.code);
          const started=performance.now();
          for(const entry of foreign){
            expect((await client.control({requestId:entry.requestId})).ok).toBe(false);
            expect(await session.read(org,directory,entry.executionId)).toBeNull();
          }
          const preview=await client.preview({datasetId,selection:'case',caseId:'test-lines',repeat:1,judge:'off',configuration:{}},settings);
          if(!preview.ok)throw Error(preview.error.code);
          const credential=randomUUID(), before=calls;
          delay=cancel;
          const reply=await client.start({requestId,previewId:preview.data.previewId},async()=>ok({settings,credentials:{agent:credential,judge:null}}));
          const recovery=performance.now();
          const accepted=loseResponse?await client.control({requestId}):reply;
          if(!accepted.ok||!accepted.data.batchId)throw Error('Missing batch receipt');
          const recovered=performance.now();
          const deadline=performance.now()+35000;
          if(cancel){
            while(calls===before&&performance.now()<deadline)await Bun.sleep(15);
            expect(calls-before).toBe(1);
            expect((await client.cancel({batchId:accepted.data.batchId})).ok).toBe(true);
            expect(await session.release(observed[0]!.requestId)).toBe(false);
            expect(session.claim(org,root,dataset,randomUUID())).toBeNull();
          }
          for(;;){
            if(performance.now()>deadline)throw Error('Trial did not finish');
            const check=await client.control({requestId});
            if(!check.ok)throw Error(check.error.code);
            if(!check.data.outcome){await Bun.sleep(30);continue;}
            expect(check.data.outcome).toBe(cancel?'cancelled':'completed');
            expect(check.data.batchId).toBe(accepted.data.batchId);
            expect(calls-before).toBe(1);
            expect(await session.release(requestId)).toBe(true);
            const executionId=check.data.executionIds[0];
            if(!executionId)throw Error('Missing execution ID');
            expect(check.data.executionIds).toHaveLength(1);
            const summary=await session.read(org,root,executionId);
            expect(summary).not.toBeNull();
            expect(scanEvidence(summary,[credential]).fact.actual).toEqual({leaked:false});
            expect(await session.read('foreign',root,executionId)).toBeNull();
            expect(await session.read(org,other,executionId)).toBeNull();
            observed.push({executionId,requestId});
            const hot:number[]=[];
            if(!cancel&&!loseResponse)for(let j=0;j<20;j++){
              const start=performance.now();
              const read=await session.read(org,root,executionId);
              hot.push(Math.round((performance.now()-start)*1000));
              expect(read).not.toBeNull();
            }
            rows.push({cancel,loseResponse,queueUs:Math.round((claimed-began)*1000),startMs:Math.round(started-claimed),
              recoveryUs:loseResponse?Math.round((recovered-recovery)*1000):null,hot});
            return {executionId,peakBytes:session.peakBytes(),stopped:check.data.stop==='confirmed'};
          }
        }
        try{
          for(const scenario of ['normal','lost','cancel']){
            expect(session.claim(org,other,dataset,randomUUID())).toBeNull();
            expect(session.claim(org,join(root,'..'),dataset,randomUUID())).toBeNull();
            expect(session.claim(org,root,'../facility-test',randomUUID())).toBeNull();
            const result=await probeWorker(org,root,dataset,scenario==='cancel',scenario==='lost');
            expect(result.peakBytes).toBeGreaterThan(0);
            expect(result.stopped).toBe(true);
            if(strategy==='dedicated'||scenario==='cancel'){
              const peakBytes=await session.close();
              closed=true;
              expect(peakBytes).toBeGreaterThan(0);
              console.log('delegation',JSON.stringify({strategy,sample,index,peakBytes,rows:rows.splice(0)}));
              if(scenario!=='cancel'){
                session=delegate(org,root);
                closed=false;
              }
            }
          }
          expect(new Set(observed.map(item=>item.executionId)).size).toBe(3);
          foreign.push(...observed);
        }finally{await server.stop(true);if(!closed)await session.close();}
      }
      expect(production()).toEqual(original);
    }finally{
      if(previous===undefined)delete process.env.FM_PROBE_TOKEN;
      else process.env.FM_PROBE_TOKEN=previous;
    }
  },180000);
}
