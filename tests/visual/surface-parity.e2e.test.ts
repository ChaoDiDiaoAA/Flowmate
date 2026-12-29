import {test,expect,_electron,chromium,type Page,type TestInfo} from '@playwright/test';
import {join,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {writeFileSync} from 'node:fs';
import {cleanupResources,closeDesktopFixture,mkdtemp} from '../support/resources.ts';
import {checkClaims,scenes,webRoutes} from './surface-baselines/catalogue.ts';
import {reviewServer,roles} from './surface-baselines/review-server.ts';

test.afterEach(cleanupResources);
const themes=['light','dark'] as const;
const desktop={width:1440,height:930};
const phone={width:390,height:844};

async function settle(page:Page){
  await page.waitForFunction(()=>document.fonts.status==='loaded');
  await page.waitForFunction(()=>new Promise<boolean>(done=>requestAnimationFrame(()=>done(true))));
}

async function capture(page:Page,info:TestInfo,id:string,theme:typeof themes[number],role:string,route:string){
  await settle(page);
  const scene=scenes.find(row=>row.id===id);
  const geometry=()=>page.evaluate(()=>{
    const area=document.querySelector('.work-content,.desktop-shell');
    if(!area)throw Error('Missing application surface');
    const box=area.getBoundingClientRect();
    return {width:innerWidth,height:innerHeight,dpr:devicePixelRatio,font:getComputedStyle(area).fontFamily,
      region:[box.x,box.y,box.width,box.height],overflow:document.documentElement.scrollWidth-innerWidth,
      state:area.querySelector('[role=alert]')?.textContent||area.querySelector('[role=status]')?.textContent||'ready'};
  });
  const before=await geometry();
  const name=id+'-'+theme;
  const screenshot=(tag:string)=>page.screenshot({path:info.outputPath(tag+'.png'),scale:'css',animations:'disabled'});
  await screenshot(name);
  await settle(page);
  const after=await geometry();
  const drift=Math.max(...before.region.map((n,i)=>Math.abs(n-after.region[i]!)));
  if(scene)await screenshot(name+'-repeat');
  writeFileSync(info.outputPath(name+'.json'),JSON.stringify({id,route,role,theme,fileKey:scene?.fileKey,nodeId:scene?.[theme],...after,drift}));
  expect.soft(after.overflow,name).toBeLessThanOrEqual(1);
  expect.soft(drift,name).toBeLessThanOrEqual(1);
}

test('desktop opens fourteen product entries in both themes',async({},info)=>{
  test.setTimeout(180000);
  const server=await reviewServer();
  const root=await mkdtemp(join(tmpdir(),'flowmate-visual-'));
  const env:Record<string,string>={FLOWMATE_TEST_MODE:'1',FLOWMATE_TEST_USER_DATA_ROOT:root,FLOWMATE_OA_ORIGIN:server.origin};
  for(const k of ['PATH','Path','SystemRoot','SYSTEMROOT','COMSPEC','PATHEXT','TEMP','TMP','WINDIR','USERPROFILE','HOME','LOCALAPPDATA','APPDATA']){
    if(process.env[k])env[k]=process.env[k]!;
  }
  try{
    const app=await _electron.launch({executablePath:resolve('node_modules/electron/dist/electron.exe'),
      args:[resolve('out/main/index.js')],env});
    try{
      const page=await app.firstWindow();
      await page.locator('.sidebar-new-chat').waitFor({timeout:25000});
      await app.evaluate(({BrowserWindow},size)=>BrowserWindow.getAllWindows()[0]!.setContentSize(size.width,size.height),desktop);
      page.setDefaultTimeout(6500);
      const errors:string[]=[];
      page.on('pageerror',e=>errors.push(e.message));
      for(const scene of scenes.filter(row=>row.path==='Electron')){
        const approval=scene.id==='DT-03';
        const nav=page.locator('.rail').getByRole('button',{name:approval?'打开 OA 审批':scene.title,exact:true});
        if(scene.id!=='DT-01'){
          await nav.click();
          if(approval){
            await page.locator('main [data-claim="FM-240"]').waitFor();
            await expect(page.locator('.approval-browser[open]')).toHaveCount(0);
          }
          else await expect(nav).toHaveAttribute('aria-current','page');
        }
        if(scene.id==='DT-10')await page.getByText('暂无评测记录。',{exact:true}).first().waitFor();
        if(scene.id==='DT-11')await page.getByRole('button',{name:'发票整理指令',exact:true}).waitFor();
        if(scene.id==='DT-12')await page.locator('.skill-list .skill-row').first().waitFor();
        for(const theme of themes){
          await page.emulateMedia({colorScheme:theme});
          await capture(page,info,scene.id,theme,approval?'finance':'local',scene.title);
        }
        for(const [width,height] of [[1920,1080],[1440,920],[1280,800],[1090,920]] as const){
          await page.setViewportSize({width,height});
          await settle(page);
          const bounds=await page.locator('.desktop-shell').evaluate(el=>[innerWidth,innerHeight,el.scrollWidth-el.clientWidth]);
          expect.soft(bounds,scene.id).toEqual([width,height,0]);
        }
        await page.setViewportSize(desktop);
        if(approval)await page.getByRole('button',{name:'返回工作台',exact:true}).click();
      }
      expect(errors).toEqual([]);
      expect(server.writes).toEqual([]);
    }finally{await closeDesktopFixture(app,root)}
  }finally{await server.stop()}
});

test('Chrome opens every Web route with its own role and viewport',async({},info)=>{
  test.setTimeout(240000);
  const server=await reviewServer();
  try{
    const browser=await chromium.launch({channel:'chrome'});
    try{
      for(const surface of ['b','c','mobile'] as const){
        server.select(surface);
        const mobile=surface==='mobile';
        const page=await browser.newPage({viewport:mobile?phone:desktop,isMobile:mobile,hasTouch:mobile,deviceScaleFactor:mobile?2:1});
        page.setDefaultTimeout(6500);
        const errors:string[]=[];
        page.on('pageerror',e=>errors.push(e.message));
        for(const {path,label} of webRoutes.filter(route=>route.surface===surface)){
          const id=scenes.find(scene=>scene.path===path)?.id??path.slice(1).replace('/','-');
          for(const theme of themes){
            await page.emulateMedia({colorScheme:theme});
            await page.goto(server.origin+path);
            await page.getByRole('heading',{level:1,name:label,exact:true}).waitFor();
            const content=page.locator('.work-content');
            await expect(content).not.toContainText(/正在(加载|读取|检查|打开|查询)/);
            await expect(content).not.toContainText('此功能尚未接入');
            if(path.endsWith('/oa'))await page.locator('[data-claim="FM-240"]').waitFor();
            if(path==='/mobile/assistant'){
              await page.locator('.phone-assistant-header .assistant-location').tap();
              await page.getByRole('button',{name:'核对票组',exact:true}).tap();
              await page.getByLabel('消息',{exact:true}).waitFor();
            }
            await capture(page,info,id,theme,roles[surface].join(','),path);
          }
        }
        expect(errors).toEqual([]);
        await page.close();
      }
      expect(server.writes).toEqual([]);
    }finally{await browser.close()}
  }finally{await server.stop()}
});

test('Chrome keeps document and content within each transition width',async({},info)=>{
  test.setTimeout(190000);
  const server=await reviewServer();
  try{
    const browser=await chromium.launch({channel:'chrome'});
    try{
      for(const surface of ['b','c','mobile'] as const){
        server.select(surface);
        const mobile=surface==='mobile';
        const sizes:[number,number][]=mobile?[[360,800],[320,568],[365,800],[480,860],[550,900]]:
          [[1920,1080],[1440,920],[1280,800],[1090,920],[768,1024],[723,920],[724,920],[1199,920],[1200,920]];
        const page=await browser.newPage({isMobile:mobile,hasTouch:mobile,deviceScaleFactor:mobile?2:1});
        page.setDefaultTimeout(6000);
        const findings:{path:string;width:number;height:number;excess:number}[]=[];
        for(const {path,label} of webRoutes.filter(route=>route.surface===surface)){
          await page.goto(server.origin+path);
          await page.getByRole('heading',{level:1,name:label,exact:true}).waitFor();
          await expect(page.locator('.work-content')).not.toContainText(/正在(加载|读取|检查|打开|查询)/);
          for(const [width,height] of sizes)await test.step(path+' '+width+'×'+height,async()=>{
            await page.setViewportSize({width,height});
            await page.waitForFunction(size=>innerWidth===size.width&&innerHeight===size.height&&
              Boolean(document.querySelector('.mobile-workspace'))===(size.mobile||size.width<724)&&
              document.fonts.status==='loaded',{width,height,mobile});
            await settle(page);
            const excess=await page.locator('.work-content').evaluate(area=>Math.max(
              area.scrollWidth-area.clientWidth,document.documentElement.scrollWidth-innerWidth));
            findings.push({path,width,height,excess});
            if(excess>1)await page.screenshot({path:info.outputPath(path.slice(1).replace('/','-')+'-'+width+'.png'),scale:'css'});
          },{timeout:12000});
        }
        writeFileSync(info.outputPath(surface+'-widths.json'),JSON.stringify(findings));
        expect.soft(findings.filter(row=>row.excess>1)).toEqual([]);
        await page.close();
      }
      expect(server.writes).toEqual([]);
    }finally{await browser.close()}
  }finally{await server.stop()}
});

test('an incorrect claim or hidden decision fails even in a small region',async({},info)=>{
  const server=await reviewServer();
  try{
    const browser=await chromium.launch({channel:'chrome'});
    try{
      const page=await browser.newPage({viewport:desktop});
      page.setDefaultTimeout(6000);
      const inspect=async()=>{
        const rows=await page.locator('.oa-rows button[data-claim]').evaluateAll(buttons=>buttons.map(button=>{
          const box=button.getBoundingClientRect();
          return {id:button.getAttribute('data-claim')??'',amount:button.querySelector('span:last-child b')?.textContent??'',
            visible:box.height>0&&box.width>0,unobstructed:button.contains(document.elementFromPoint(box.x+box.width/2,box.y+box.height/2))};
        }));
        return checkClaims(rows,await page.locator('[data-claim="FM-240"] [data-state="REJECTED"]').isVisible());
      };
      for(const issue of ['wrong amount','missing warning','blocked control','wrong application','restored']){
        await page.goto(server.origin+'/b/oa');
        await page.locator('[data-claim="FM-240"]').waitFor();
        await settle(page);
        expect(await inspect()).toEqual([]);
        if(issue==='restored')break;
        await page.locator('[data-claim="FM-240"]').evaluate((button,fault)=>{
          if(fault==='wrong amount')button.querySelector('span:last-child b')!.textContent='¥1,268.00';
          if(fault==='missing warning')button.querySelector<HTMLElement>('[data-state]')!.style.visibility='hidden';
          if(fault==='wrong application'){
            const second=document.querySelector('[data-claim="FM-231"]')!;
            button.setAttribute('data-claim','FM-231');
            second.setAttribute('data-claim','FM-240');
          }
          if(fault==='blocked control'){
            const mask=document.createElement('div');
            mask.style.cssText='position:fixed;inset:0;background:#0008;z-index:99999';
            document.body.append(mask);
          }
        },issue);
        expect(await inspect()).toContain(issue);
        await page.screenshot({path:info.outputPath(issue+'.png')});
      }
      await page.locator('[data-claim="FM-240"]').click();
      const opinion=page.locator('.oa-opinion');
      await expect(opinion).toContainText('请按原件');
      for(const width of [365,480,550]){
        await page.setViewportSize({width,height:844});
        await settle(page);
        await expect(opinion).toBeVisible();
        expect(await opinion.evaluate(el=>el.scrollWidth-el.clientWidth)).toBeLessThanOrEqual(1);
        await page.screenshot({path:info.outputPath('opinion-'+width+'.png')});
      }
      expect(server.writes).toEqual([]);
    }finally{await browser.close()}
  }finally{await server.stop()}
});
