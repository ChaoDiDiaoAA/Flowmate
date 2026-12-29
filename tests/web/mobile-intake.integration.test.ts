import {expect,test} from 'bun:test';
import {chromium} from 'playwright';
import {createInvoiceSourceRoute} from '../../apps/web-api/src/oa/invoices';

test('mobile invoice registration rejects empty or oversized material before the register call',async()=>{
  const saved:string[]=[];
  const unexpected=async():Promise<never>=>{throw Error('unexpected operation')};
  const route=createInvoiceSourceRoute({
    async allowed(scope,action){return scope.workspaceId==='team'&&scope.userId==='alice'&&action==='register'},
    async register(_scope,key){saved.push(key);return {invoiceId:'10',documentVersion:2}},
    original:unexpected,review:unexpected,trace:unexpected,transfers:{find:unexpected,accept:unexpected},
  });
  const limit=10*1024*1024;
  for(const [name,type,size,status] of [
    ['empty.pdf','application/pdf',0,415],['type.txt','text/plain',8,415],
    ['large.png','image/png',limit+1,413],['limit.jpg','image/jpeg',limit,201],
  ] as const){
    const data=new FormData();
    data.set('file',new File([new Uint8Array(size)],name,{type}));
    const response=await route(new Request('https://intake.invalid/api/v2/workspaces/team/invoices',{
      method:'POST',headers:{'Idempotency-Key':name},body:data,
    }),{orgId:'org',userId:'alice',roles:['applicant']});
    expect(response.status).toBe(status);
  }
  expect(saved).toEqual(['limit.jpg']);
});

test('touch intake keeps the assigned ticket and previews a single authorized version without submitting a claim',async()=>{
  const entry=`
    import {WorkHandoff} from '../routes/c/work/work-handoff';
    export function Brand(){return <span>Flowmate</span>}
    export function Workspace(props){
      return <div className="fm-frame" data-theme="light" data-single="true"><main>
        <WorkHandoff {...props} session={{folderId:7,sessionId:18}} view="library" surface="mobile" phone navigate={()=>{}}/>
      </main></div>
    }`;
  // The production identity boundary owns resume. Only substitute the navigation shell for this isolated lane.
  let isolated=false;
  const build=await Bun.build({entrypoints:['./apps/web/src/main.tsx'],target:'browser',minify:true,
    plugins:[{name:'mobile-intake-route',setup(builder){
      builder.onLoad({filter:/[\\/]layout[\\/]workspace\.tsx$/},()=>{
        isolated=true;
        return {contents:entry,loader:'tsx'};
      });
    }}],
    define:{'process.env.NODE_ENV':'"production"'}});
  expect(build.success).toBe(true);
  expect(isolated).toBe(true);
  const css=await build.outputs.find(item=>item.path.endsWith('.css'))!.text();
  const js=await build.outputs.find(item=>item.path.endsWith('.js'))!.text();
  const browser=await chromium.launch({channel:'chrome'});
  try{
    const sheet=await browser.newPage({viewport:{width:220,height:160}});
    await sheet.setContent('<article>A-001<br>113.00 CNY</article>');
    const pdf=await sheet.pdf();
    const png=await sheet.screenshot();
    const jpeg=await sheet.screenshot({type:'jpeg'});
    await sheet.close();
    for(const [width,height] of [[390,844],[360,800]] as const){
      const page=await browser.newPage({viewport:{width,height},isMobile:true,hasTouch:true,deviceScaleFactor:2});
      const todos=[71,72].map((todoId,index)=>({todoId,workId:7,itemId:index+1,revision:1,state:'open'}));
      page.setDefaultTimeout(5000);
      const errors:string[]=[],uploads:string[]=[],keys:string[]=[];
      let listed=false,member='alice',bound=false;
      const operations:string[]=[];
      let source={name:'A.pdf',mimeType:'application/pdf',buffer:pdf},deny=false;
      page.on('pageerror',error=>errors.push(error.message));
      await page.route('**/*',route=>{
        const request=route.request(),url=new URL(request.url()),path=url.pathname;
        const json=(data:object,status=200)=>route.fulfill({status,json:data});
        if(url.origin!=='https://intake.invalid')return route.abort();
        if(path==='/mobile/library')return route.fulfill({contentType:'text/html',body:
          '<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>'+css+
          '</style><div id="root"></div><script type="module" src="/app.js"></script>'});
        if(path==='/app.js')return route.fulfill({contentType:'text/javascript',body:js});
        const headers=request.headers();
        const directory='/api/v1/me/folders/7/sessions';
        const currentSession={sessionId:18,rev:1,title:'月末复核',archived:false,updatedAt:'2026-12-22'};
        const document={id:1,version:'v1'};
        if(request.method()==='PATCH'&&path===directory+'/18'){
          if(headers['if-match']!=='"1"'||headers['x-flowmate-csrf']!=='fixture'||!headers['idempotency-key']||
            JSON.stringify(request.postDataJSON())!==JSON.stringify({document}))errors.push('binding scope');
          operations.push(headers['idempotency-key']!);
          bound=true;
          if(operations.length===1)return route.abort('connectionreset');
          return json({session:{...currentSession,rev:2}});
        }
        if(request.method()==='POST'&&path===directory){
          if(request.postDataJSON().title!=='材料核对'||request.postDataJSON().document.version!=='v1')errors.push('create body');
          operations.push(headers['idempotency-key']!);
          return json({sessionId:19,rev:1},201);
        }
        if(request.method()==='GET'){
          if(path==='/api/v1/me/folders')return json({items:[{id:7,name:'本月',rev:1,sessionCount:1}],next:null});
          if(path===directory+'/18'||path===directory+'/19')return json({provider:'native',referenceIds:[],
            session:{...currentSession,sessionId:path.endsWith('/18')?18:19},documents:bound?[document]:[]});
          if(path==='/api/v1/me')return route.fulfill({headers:{'X-Flowmate-CSRF':'fixture','X-Flowmate-Workspace':'test'},
            json:{userId:member,orgId:'team',roles:['applicant'],expiresAt:new Date(Date.now()+60000).toISOString()}});
          if(path==='/api/v1/me/todos')return json({items:todos,next:null});
          if(path==='/api/v1/me/works')return json({items:[],next:null});
          const current=todos.find(item=>path==='/api/v1/me/todos/'+item.todoId);
          if(current)return json({todo:current,document:{id:current.itemId,version:'v1'}});
          if(path==='/api/v1/documents'&&!url.searchParams.has('todoId')&&headers['x-flowmate-view']==='personal'){
            const query=url.searchParams.get('q');
            if(query==='撤权')return json({},403);
            if(url.searchParams.get('cursor')==='more')return json({items:[
              {name:'待解析.png',state:'pending',document:{id:2,version:'v1'}}],next:null});
            return json({items:query&&!('原票.pdf'.includes(query))?[]:[
              {name:'原票.pdf',state:'ready',document:{id:1,version:'v1'}}],next:query?null:'more'});
          }
          if(path==='/api/v1/documents'&&url.searchParams.get('todoId'))return json({items:
            listed&&url.searchParams.get('todoId')==='71'?[{name:'A.pdf',document:{id:10,version:'v2'},state:'ready'}]:[],next:null});
          if(path.startsWith('/api/v1/documents/1/')&&headers['x-flowmate-view']==='personal'&&url.searchParams.get('version')==='v1'){
            if(path.endsWith('/original'))return route.fulfill({contentType:'application/pdf',body:pdf});
            if(path.endsWith('/pages/1'))return json({page:1,pageCount:1,version:'v1',text:'本人原件',boxes:[]});
          }
          if(path.startsWith('/api/v1/documents/10/')&&headers['x-flowmate-view']==='personal'&&url.searchParams.get('version')==='v2'){
            if(deny)return json({},403);
            if(path.endsWith('/original'))return route.fulfill({contentType:source.mimeType,body:source.buffer});
            if(path.endsWith('/pages/1'))return json({page:1,pageCount:1,version:'v2',text:'金额 113 元',boxes:[]});
          }
        }
        if(request.method()==='POST'&&headers['idempotency-key']&&headers['x-flowmate-csrf']==='fixture'&&headers['x-flowmate-view']==='personal'){
          if(path==='/api/v1/documents'){
            const body=request.postDataBuffer()?.toString('latin1')??'';
            if(!body.includes('name="todoId"\r\n\r\n71')||!body.includes('filename="'+source.name+'"'))errors.push('wrong todo or file');
            uploads.push(source.name);
            listed=true;
            return json({document:{id:10,version:'v2'},state:'ready'},201);
          }
          if(path==='/api/v2/workspaces/test/invoices'&&request.postDataJSON().originalId==='10'){
            keys.push(headers['idempotency-key']);
            if(keys.length===1)return route.abort('connectionreset');
            return json({invoiceId:'10',documentVersion:2,state:'registered'},201);
          }
        }
        errors.push(request.method()+' '+path);
        return json({},403);
      });
      await page.goto('https://intake.invalid/mobile/library');
      const byName=(name:string)=>page.getByRole('button',{name,exact:true});
      const search=page.getByRole('searchbox',{name:'筛选待办'});
      const files=page.getByRole('region',{name:'个人资料'});
      const fileSearch=files.getByRole('searchbox',{name:'搜索资料'});
      await byName('下一页资料').tap();
      await files.getByText('待解析.png').waitFor();
      expect(await files.getByRole('button',{name:/待解析.png/}).isDisabled()).toBe(true);
      await byName('上一页资料').tap();
      await fileSearch.fill('找不到');
      await files.getByText('没有匹配的资料').waitFor();
      await fileSearch.fill('原票');
      await files.getByRole('button',{name:/原票.pdf/}).tap();
      const original=files.getByRole('dialog',{name:'查看资料原件'});
      await original.getByText('本人原件',{exact:true}).waitFor();
      await original.getByRole('button',{name:'返回列表'}).tap();
      expect(await fileSearch.inputValue()).toBe('原票');
      await fileSearch.fill('撤权');
      await files.getByText(/访问权限已失效/).waitFor();
      expect(await files.getByText('原票.pdf').count()).toBe(0);
      await fileSearch.clear();
      await files.getByText('原票.pdf').waitFor();
      await search.fill('71');
      await byName('资料处理 ↗').tap();
      const first=page.getByRole('region',{name:'待办 71',exact:true});
      await first.getByRole('button',{name:'查看原件'}).tap();
      await page.getByText('本人原件',{exact:true}).waitFor();
      await byName('返回列表').tap();
      await first.getByRole('button',{name:'绑定资料'}).tap();
      await page.getByRole('heading',{name:'绑定资料'}).waitFor();
      expect(await page.getByRole('region',{name:'待办 72',exact:true}).count()).toBe(0);
      await first.getByRole('button',{name:'选择补件'}).tap();
      const attachment=page.getByRole('checkbox',{name:'原件 1 · v1'});
      await attachment.check();
      expect(await byName('确认保存补件').isEnabled()).toBe(true);
      await byName('返回待办清单').tap();
      await byName('返回资料库').tap();
      expect(await search.inputValue()).toBe('71');
      await byName('绑定资料 ↗').tap();
      await page.getByRole('region',{name:'待办 72',exact:true}).waitFor();
      const link=files.getByRole('button',{name:'绑定资料',exact:true});
      await link.tap();
      await byName('确认关联').waitFor();
      await byName('取消').tap();
      expect(operations).toHaveLength(0);
      await link.tap();
      await byName('确认关联').tap();
      await byName('按原请求重试').tap();
      await page.getByText(/会话 S18 · 原票/).waitFor();
      expect(operations).toHaveLength(2);
      expect(operations[0]).toBe(operations[1]);
      await byName('完成').tap();
      await files.getByRole('button',{name:'创建会话'}).tap();
      await page.getByLabel('会话名称').fill('材料核对');
      await byName('创建对话').tap();
      await page.getByText(/会话 S19 · 原票/).waitFor();
      await byName('完成').tap();
      expect(operations).toHaveLength(3);
      await byName('返回资料库').tap();
      expect(uploads).toHaveLength(0);
      await page.locator('[data-todo="71"]').tap();
      await page.getByRole('region',{name:'待办详情'}).waitFor();
      const picker=page.getByRole('dialog',{name:'选择原始票据'});
      const input=picker.locator('input:not([capture])');
      await byName('拍照 / 上传').tap();
      await input.setInputFiles(source);
      const visibility=(hidden:boolean)=>page.evaluate(hidden=>{
        Object.defineProperty(document,'hidden',{configurable:true,value:hidden});
        document.dispatchEvent(new Event('visibilitychange'));
      },hidden);
      await visibility(true);
      await page.getByText('正在核对待办和文件权限…').waitFor();
      expect(await picker.isVisible()).toBe(false);
      await visibility(false);
      await picker.getByText('A.pdf').waitFor();
      await byName('取消').tap();
      expect(uploads).toHaveLength(0);
      await byName('拍照 / 上传').tap();
      for(const invalid of [
        {name:'empty.pdf',mimeType:'application/pdf',buffer:Buffer.alloc(0)},
        {name:'bad.txt',mimeType:'text/plain',buffer:Buffer.from('x')},
        {name:'large.png',mimeType:'image/png',buffer:Buffer.alloc(10*1024*1024+1)},
      ]){
        await input.setInputFiles(invalid);
        expect(await picker.getByRole('alert').innerText()).toContain(invalid.name==='large.png'?'超过 10 MiB':'格式不支持');
        expect(await byName('登记原件').isDisabled()).toBe(true);
      }
      expect(uploads).toHaveLength(0);
      await input.setInputFiles({name:'boundary.pdf',mimeType:'application/pdf',buffer:Buffer.alloc(10*1024*1024)});
      expect(await byName('登记原件').isEnabled()).toBe(true);
      await byName('取消').tap();
      expect(uploads).toHaveLength(0);
      const preview=page.getByRole('dialog',{name:'核对原件'});
      for(const file of [source,{name:'B.png',mimeType:'image/png',buffer:png},{name:'C.jpg',mimeType:'image/jpeg',buffer:jpeg}]){
        source=file;
        if(!await picker.isVisible())await byName('拍照 / 上传').tap();
        await input.setInputFiles(file);
        const start=performance.now();
        await byName('登记原件').tap();
        await preview.getByText('金额 113 元',{exact:true}).waitFor();
        if(file.mimeType==='application/pdf'){
          console.log('First mobile PDF page',width,Math.round(performance.now()-start));
          await preview.getByRole('link',{name:'打开 PDF 原页'}).waitFor();
          await byName('登记为发票').tap();
          await preview.getByText(/登记结果待查/).waitFor();
          await page.reload();
          await page.locator('[data-todo="71"]').tap();
          await page.locator('.material-intake').getByRole('button',{name:'查看原件'}).tap();
          await byName('核对原登记请求').tap();
          await preview.getByText(/已登记发票 10/).waitFor();
          expect(keys).toHaveLength(2);expect(keys[0]).toBe(keys[1]);
        }else await preview.getByRole('img').waitFor();
        await preview.getByRole('button',{name:'返回列表'}).tap();
        await preview.waitFor({state:'hidden'});
        await page.locator('.fm-evidence').waitFor({state:'detached'});
        expect(await page.locator('.fm-evidence').count()).toBe(0);
      }
      deny=true;
      await byName('拍照 / 上传').tap();
      await input.setInputFiles(source);
      await byName('登记原件').tap();
      await preview.getByText(/无法读取该版本/).waitFor();
      expect(await preview.getByText('金额 113 元').count()).toBe(0);
      await preview.getByRole('button',{name:'返回列表'}).tap();
      await byName('返回待办清单').tap();
      await search.fill('71');
      await page.locator('[data-todo="71"]').tap();
      await byName('返回待办清单').tap();
      expect(await search.inputValue()).toBe('71');
      await search.fill('72');
      await page.locator('[data-todo="72"]').tap();
      await page.getByText(/待办 72 · 补充材料/).waitFor();
      expect(await page.locator('.fm-evidence').count()).toBe(0);
      for(const change of ['revision','member']){
        await page.getByRole('region',{name:'待办详情'}).getByRole('button',{name:'拍照 / 上传',exact:true}).tap();
        await input.setInputFiles(source);
        await visibility(true);
        if(change==='revision')todos[1]!.revision++;else member='bob';
        await visibility(false);
        await page.locator('[data-todo="72"]').waitFor();
        expect(await page.getByText('C.jpg').count()).toBe(0);
        if(change==='revision')await page.locator('[data-todo="72"]').tap();
      }
      expect(uploads).toEqual(['A.pdf','B.png','C.jpg','C.jpg']);
      expect(errors).toEqual([]);
      await page.close();
    }
  }finally{await browser.close()}
},90000);
