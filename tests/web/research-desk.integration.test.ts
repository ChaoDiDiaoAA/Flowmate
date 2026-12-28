import {expect,test} from 'bun:test';
import {chromium} from 'playwright';

test('personal research rechecks report citations and cannot write through a researcher role',async()=>{
  const entry=`
    import {createRoot} from 'react-dom/client';
    import ResearchDesk from './apps/web/src/routes/c/workspace/research-desk.tsx';
    import '@flowmate/ui/theme.css';
    createRoot(document.querySelector('main')).render(
      <ResearchDesk scope="personal" surface="c" roles={['applicant','researcher']} csrf="fixture"/>
    );
  `;
  const bundle=await Bun.build({entrypoints:['./research-desk.tsx'],files:{'./research-desk.tsx':entry},
    target:'browser',minify:true,define:{'process.env.NODE_ENV':JSON.stringify('production')}});
  expect(bundle.success).toBe(true);
  const script=await bundle.outputs.find(file=>file.path.endsWith('.js'))!.text();
  const css=await bundle.outputs.find(file=>file.path.endsWith('.css'))!.text();
  const browser=await chromium.launch({channel:'chrome'});
  try{
    const page=await browser.newPage({viewport:{width:1440,height:930},serviceWorkers:'block'});
    page.setDefaultTimeout(6000);
    const errors:string[]=[],reads:string[]=[];
    const report={reportId:9,planId:12,revision:2,state:'approved'};
    const citation={sourceId:3,document:{id:17,version:'v2'},page:2,start:2,end:6};
    let visible=true;
    page.on('pageerror',error=>errors.push(error.message));
    await page.route('**/*',async route=>{
      const request=route.request(),url=new URL(request.url()),path=url.pathname;
      if(url.origin!=='https://research.invalid')return route.abort();
      if(path==='/c/research')return route.fulfill({contentType:'text/html',body:
        '<!doctype html><meta charset="utf-8"><style>'+css+'</style><main class="fm-frame" data-single="true"></main>'+
        '<script type="module" src="/desk.js"></script>'});
      if(path==='/desk.js')return route.fulfill({contentType:'text/javascript',body:script});
      if(!path.startsWith('/api/'))return route.abort();
      if(request.method()!=='GET'||request.headers()['x-flowmate-view']!=='personal'){
        errors.push(request.method()+' '+path);
        return route.fulfill({status:403,json:{}});
      }
      reads.push(path+url.search);
      if(path==='/api/v1/research')return route.fulfill({json:{
        items:[{researchId:7,planId:12,revision:2,question:'不可显示完整标题'}],next:null}});
      if(path==='/api/v1/research/7/plan')
        return route.fulfill({json:{planId:12,revision:2,summary:true}});
      if(path==='/api/v1/research/7/reports'){
        if(url.searchParams.get('cursor')==='older')return route.fulfill({json:{
          items:[{...report,reportId:6,revision:1}],next:null}});
        return route.fulfill({json:{items:[report,{...report,reportId:8,state:'partial'}],next:'older'}});
      }
      if(path==='/api/v1/research/7/reports/9')return route.fulfill({json:{
        report:visible?report:{...report,state:'partial'},
        claims:visible?[{text:'税额已核对',callId:'check-1',citations:[citation]}]:[],
      }});
      if(path==='/api/v1/documents/17/pages/2'&&url.search==='?version=v2')
        return route.fulfill({json:{version:'v2',page:2,pageCount:2,text:'摘要原件片段后文',boxes:[]}});
      if(path==='/api/v1/documents/17/original'&&url.search==='?version=v2')
        return route.fulfill({contentType:'text/markdown',body:'原件片段'});
      return route.fulfill({status:403,json:{}});
    });
    await page.goto('https://research.invalid/c/research');
    const query=page.getByLabel('研究编号');
    const button=(name:string)=>page.getByRole('button',{name,exact:true});
    const openReport=()=>page.getByRole('button',{name:/报告 R9/}).click();
    await page.getByRole('button',{name:/研究 #7/}).waitFor();
    expect(await page.getByText('不可显示完整标题').count()).toBe(0);
    await query.fill('-1');
    await button('查找研究').click();
    await page.getByRole('alert').waitFor();
    expect(reads).toEqual(['/api/v1/research']);
    await query.fill('#7');
    await button('查找研究').click();
    await page.getByText('本页通过审核 1 / 2 份').waitFor();
    await button('研究计划').click();
    await page.getByText('计划 12 · 版本 2').waitFor();
    await page.getByText('只读摘要').waitFor();
    expect(await page.getByRole('button',{name:/新建研究|生成计划|保存新版|确认并开始|停止采集|继续采集/}).count()).toBe(0);
    await button('报告与来源').click();
    await page.getByLabel('本页报告状态').selectOption('approved');
    expect(await page.getByRole('button',{name:/报告 R8/}).count()).toBe(0);
    await button('下一页').click();
    await page.getByText(/报告 R6/).waitFor();
    await button('上一页').click();
    await openReport();
    await page.getByText('税额已核对').waitFor();
    expect(await page.getByRole('button',{name:/下载|通过|拒绝/}).count()).toBe(0);
    await button('核对引文 3').click();
    await page.getByText('原件片段',{exact:true}).waitFor();
    await button('查看原件 ↗').click();
    await page.getByRole('region',{name:'原件证据'}).getByText('摘要原件片段后文').waitFor();
    await button('返回报告').click();
    await button('‹ 返回报告列表').click();
    expect(await page.getByLabel('本页报告状态').inputValue()).toBe('approved');
    await page.reload();
    await openReport();
    await button('核对引文 3').waitFor();
    visible=false;
    const count=reads.length;
    await button('核对引文 3').click();
    await page.getByText(/引文已不可见/).waitFor();
    expect(reads.slice(count)).toEqual(['/api/v1/research/7/reports/9']);
    expect(await page.getByText(/原件片段|税额已核对/).count()).toBe(0);
    await query.fill('8');
    await query.press('Enter');
    await page.getByText(/当前工作区的访问权限已失效/).waitFor();
    await page.evaluate(()=>window.dispatchEvent(new Event('flowmate:session-change')));
    await page.getByText(/研究访问权限已失效/).waitFor();
    expect(await query.count()).toBe(0);
    expect(errors).toEqual([]);
  }finally{await browser.close();}
},45000);
