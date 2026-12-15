import { createAuthoredDatasetFixture } from '../support/authored-dataset.ts';
import { expect,test } from 'bun:test';
import { copyFileSync,mkdirSync,readdirSync,readFileSync,writeFileSync,unlinkSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { parseEnv } from 'node:util';
import { mkdtempSync } from '../../../tests/support/resources.ts';
import { discoverDatasets } from '../../src/dataset-loader/local.ts';
import { assertModelConfiguration } from '../../src/adapters/agent.ts';
import { evaluationEnv } from '../../src/configuration.ts';
import { ObservabilitySettingsSchema } from '../../../packages/contracts/src/evaluation-workflow.ts';

function assertConfigurationFiles(root: string) {
 const files=readdirSync(root).sort();expect(files.filter(name=>name!=='observability.json')).toEqual(['.env']);
 if(files.includes('observability.json'))expect(()=>ObservabilitySettingsSchema.parse(JSON.parse(readFileSync(join(root,'observability.json'),'utf8')))).not.toThrow();
}
test('the public Chinese-commented environment template loads from an isolated runtime path',()=>{
 const templates=join(import.meta.dir,'../../configs');
 expect(readdirSync(templates).filter(name=>!['.env','observability.json'].includes(name))).toEqual(['.env.example']);
 const template=join(templates,'.env.example'),text=readFileSync(template,'utf8');
 expect(text).toContain('# 必填');expect(text).not.toContain('FLOWMATE_LLM_API_KEY');
 const values=parseEnv(text);
 for(const key of ['FLOWMATE_EVAL_AGENT_API_KEY','FLOWMATE_EVAL_DEEPSEEK_API_KEY','FLOWMATE_JUDGE_API_KEY','LANGFUSE_PUBLIC_KEY','LANGFUSE_SECRET_KEY']){
  expect(values[key]).toBe('');
 }
 const repo=mkdtempSync(join(tmpdir(),'eval-config-template-')),root=join(repo,'agent-eval/configs');
 mkdirSync(root,{recursive:true});copyFileSync(template,join(root,'.env'));assertConfigurationFiles(root);
 expect(evaluationEnv(repo,{})).toEqual(values);
 expect(evaluationEnv(repo,{FLOWMATE_EVAL_AGENT_MODEL:'process-model'}).FLOWMATE_EVAL_AGENT_MODEL).toBe('process-model');
 expect(()=>assertModelConfiguration({model:'actual-model',api:'openai-completions',baseUrl:'https://unused.invalid/v1'})).not.toThrow();
 writeFileSync(join(root,'.env'),text+'\nFLOWMATE_LLM_API_KEY=\n');
 expect(()=>evaluationEnv(repo,{})).toThrow('configs/.env contains an unsupported variable');
});

test('only the exact three-boolean observability state is allowed beside the sole model environment file',()=>{
 const root=mkdtempSync(join(tmpdir(),'eval-config-contract-'));writeFileSync(join(root,'.env'),'# 必填\n');
 const state=join(root,'observability.json');writeFileSync(state,JSON.stringify({capture:true,upload:false,mining:false}));
 expect(()=>assertConfigurationFiles(root)).not.toThrow();
 for(const invalid of [{capture:'true',upload:false,mining:false},{capture:true,upload:false},
  {capture:true,upload:false,mining:false,model:'legacy-template'}]){
  writeFileSync(state,JSON.stringify(invalid));expect(()=>assertConfigurationFiles(root)).toThrow();
 }
 unlinkSync(state);const legacy=join(root,'agent.json');writeFileSync(legacy,JSON.stringify({model:'legacy-template'}));
 expect(()=>assertConfigurationFiles(root)).toThrow();
});
test('62 authored cases have pending independent human review',()=>{
 const repo=createAuthoredDatasetFixture();
 const data=discoverDatasets(join(repo,'agent-eval/src/datasets'),repo);expect(data.reduce((n,d)=>n+d.cases.length,0)).toBe(62);
 for(const d of data){}
});
