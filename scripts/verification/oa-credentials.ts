import {localApprovalCredentials} from '../../apps/oa-connector/credentials.ts';

try{
  const local=localApprovalCredentials();
  const config=local.status();
  const authentication=process.argv.includes('--authenticate')?await local.authenticate():undefined;
  console.log(JSON.stringify({config,authentication}));
  if(Object.values(authentication??config).some(value=>value!=='accepted'&&value!=='ready'))process.exitCode=1;
}catch{
  console.error('OA configuration is unreadable or inconsistent.');
  process.exitCode=1;
}
