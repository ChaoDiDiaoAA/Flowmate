import {expect,test} from 'bun:test';
import {chromium} from 'playwright';

test('configuration, evidence export and extension disposal require independent grants',async()=>{
  const entry=`
    import {createRoot} from 'react-dom/client';
    import Resources from './apps/web/src/routes/b/configuration/resources';
    import '@flowmate/ui/theme.css';
    const role=new URLSearchParams(location.search).get('role');
    const roles=role==='operator'?['finance','evaluator','reviewer','exporter','configurator']:['finance',role];
    createRoot(document.querySelector('main')).render(<Resources view={location.pathname.slice(1)}
      scope="fixture" csrf="test" roles={roles}/>);
  `;
  const bundle=await Bun.build({entrypoints:['./roles.tsx'],files:{'./roles.tsx':entry},
    target:'browser',minify:true,define:{'process.env.NODE_ENV':'"production"'}});
  expect(bundle.success).toBe(true);
  const css=await bundle.outputs.find(file=>file.path.endsWith('.css'))!.text();
  const script=await bundle.outputs.find(file=>file.path.endsWith('.js'))!.text();
  const browser=await chromium.launch({channel:'chrome'});
  try{
    const page=await browser.newPage({viewport:{width:750,height:850}});
    page.setDefaultTimeout(5000);
    const errors:string[]=[],effects:string[]=[];
    const run={executionId:'E-40',rev:5,datasetId:'tickets',datasetVersion:2,runner:'local',runnerVersion:4,
      scorer:'judge',scorerVersion:8,scoringVersion:1,state:'completed'};
    const trial={name:'trialsPassed',value:0.975,state:'scored',numerator:39,denominator:40,unit:'trials',coverage:1,direction:'higher'};
    const example={...trial,name:'evidence',label:'引用覆盖',group:'context',state:'unscored',value:null,coverage:null};
    const active='51000000-1000-4111-8111-000000000007';
    page.on('pageerror',error=>errors.push(error.message));
    await page.route('**/*',route=>{
      const request=route.request(),url=new URL(request.url()),path=url.pathname;
      const json=(data:object,status=200)=>route.fulfill({status,json:data});
      if(url.origin!=='https://workspace.invalid')return route.abort();
      if(request.isNavigationRequest())return route.fulfill({contentType:'text/html',body:
        '<meta charset="utf-8"><style>'+css+'</style><main data-theme="light"></main><script type="module" src="/app.js"></script>'});
      if(path==='/app.js')return route.fulfill({contentType:'text/javascript',body:script});
      if(!path.startsWith('/api/'))return route.abort();
      if(request.method()==='GET'){
        if(path==='/api/v1/prompts/invoice/versions')return json({items:[
          {rev:2,version:'v2',body:'核对票据。'},{rev:1,version:'v1',body:'原始版本。'}
        ].slice(0,Number(url.searchParams.get('limit'))),next:null});
        if(path==='/api/v1/model-profiles')return json({items:[{purpose:url.searchParams.get('purpose'),model:'a',profile:'shared',rev:1}]});
        if(path==='/api/v1/evaluations')return json({items:[run,{...run,executionId:'E-39'}],next:null});
        if(path==='/api/v1/evaluations/E-40'||path==='/api/v1/evaluations/E-39')
          return json({evaluation:{...run,executionId:path.split('/').at(-1)},gate:'blocked',saved:true,metrics:[trial,example],
            details:[{trialId:'T29',status:'FAIL',execution:'timeout',reason:'评分超时'}]});
        if(path==='/api/v1/evaluations/E-40/exports/op-1')return json({state:'sent'});
        if(path==='/api/v1/extensions')return json({items:[{extensionId:'invoice',enabled:true,rev:1,instanceId:active,state:'running'}],next:null});
      }
      const headers=request.headers();
      if(request.method()==='POST'&&headers['x-flowmate-csrf']==='test'&&headers['idempotency-key']){
        effects.push(path);
        if(path==='/api/v1/evaluations/E-40/exports'&&request.postDataJSON().reportVersion===3&&
          request.postDataJSON().target==='local')return json({operationId:'op-1'},202);
        if(path==='/api/v1/extensions/invoice/instances/'+active+'/dispose')return json({blockedBy:['run-7']},409);
      }
      errors.push(request.method()+' '+path);
      return json({},403);
    });
    const visit=(view:string,role='operator')=>page.goto('https://workspace.invalid/'+view+'?role='+role);
    const button=(name:string)=>page.getByRole('button',{name,exact:true});
    const start=performance.now();
    await visit('models');
    await button('评分模型').click();
    expect(await page.getByRole('combobox',{name:'用途',exact:true}).inputValue()).toBe('scoring');
    await page.getByRole('combobox',{name:'模型',exact:true}).selectOption('shared');
    expect(await button('设为默认').isDisabled()).toBe(true);
    const settingsMs=Math.round(performance.now()-start);
    await visit('prompts');
    await page.getByText('编辑票据初审',{exact:true}).click();
    const draft=page.getByRole('textbox',{name:'草稿'});
    await draft.fill('保留编辑后的说明');
    await page.getByText('版本对照',{exact:true}).click();
    await page.getByRole('combobox',{name:'已发布版本'}).selectOption('v1');
    await page.getByText('原始版本。',{exact:true}).waitFor();
    expect(await draft.inputValue()).toBe('保留编辑后的说明');
    await visit('evaluation','finance');
    await page.getByRole('alert').waitFor();
    expect(await button('导出观测证据').count()).toBe(0);
    await visit('evaluation','evaluator');
    await page.getByText('97.5%',{exact:true}).waitFor();
    expect(await button('导出观测证据').count()).toBe(0);
    expect(effects).toHaveLength(0);
    await page.getByText(/T29/).click();
    await page.getByText('评分超时').waitFor();
    await page.getByText(/01.*上下文/).click();
    await page.getByText(/引用覆盖 · 未评分/).waitFor();
    await page.getByText('对比实验').click();
    await page.getByRole('combobox',{name:'同一数据集和版本的记录',exact:true}).selectOption('E-39');
    await page.getByText(/E-39 · local v4/).waitFor();
    await visit('evaluation');
    await button('导出观测证据').click();
    await page.getByLabel('报告版本').fill('3');
    await page.getByLabel('目标标识').fill('local');
    await button('核对导出范围').click();
    expect(effects).toHaveLength(0);
    const sent=performance.now();
    await button('导出脱敏证据').click();
    await button('核对远端回执').click();
    await page.getByText('已核对远端记录').waitFor();
    const exportMs=Math.round(performance.now()-sent);
    await visit('extensions');
    await button('释放会话运行资源').click();
    await button('确认释放').click();
    await page.getByText(/run-7/).waitFor();
    expect(await page.getByText(/已释放/).count()).toBe(0);
    expect(effects).toEqual(['/api/v1/evaluations/E-40/exports','/api/v1/extensions/invoice/instances/'+active+'/dispose']);
    expect(errors).toEqual([]);
    console.log('Resource timings',JSON.stringify({settingsMs,exportMs}));
  }finally{await browser.close()}
},45000);
