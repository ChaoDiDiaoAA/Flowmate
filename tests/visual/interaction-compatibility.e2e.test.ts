import {test,expect,_electron,chromium,type Page} from '@playwright/test';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {cleanupResources,closeDesktopFixture,mkdtemp} from '../support/resources.ts';
import {reviewServer} from './surface-baselines/review-server.ts';

test.afterEach(cleanupResources);

test('keyboard cancellation preserves the approval, focus and reading position',async({},info)=>{
  test.setTimeout(90000);
  const service=await reviewServer();
  const env:Record<string,string>={FLOWMATE_TEST_MODE:'1',FLOWMATE_OA_ORIGIN:service.origin};
  for(const k of ['PATH','Path','SystemRoot','COMSPEC','PATHEXT','TEMP','TMP','WINDIR','USERPROFILE','HOME','LOCALAPPDATA','APPDATA']){
    if(process.env[k])env[k]=process.env[k]!;
  }
  async function cancel(page:Page,surface:'desktop'|'b'){
    page.setDefaultTimeout(6500);
    const row=page.locator('[data-claim="FM-240"]');
    await row.focus();
    await page.keyboard.press('Enter');
    const trigger=page.getByRole('button',{name:'核验原单',exact:true});
    const scroll=()=>trigger.evaluate(button=>{
      const pane=button.closest('main')!;
      return pane.scrollTop;
    });
    for(const [i,method] of ['Escape','cancel','Escape'].entries()){
      await trigger.scrollIntoViewIfNeeded();
      await trigger.focus();
      const top=await scroll();
      const started=performance.now();
      await page.keyboard.press('Enter');
      const prompt=page.getByRole('dialog',{name:'核验原单'});
      await expect(prompt).toContainText('FM-240');
      await expect(prompt).toContainText('FS-840-v2');
      await expect(prompt).toContainText('v2');
      const initial=await prompt.evaluate(el=>el.contains(document.activeElement));
      expect(initial).toBe(true);
      await page.keyboard.press('Tab');
      expect(await prompt.evaluate(el=>el.contains(document.activeElement))).toBe(true);
      if(i===0)await page.screenshot({path:info.outputPath(surface+'-verify.png')});
      if(method==='Escape')await page.keyboard.press('Escape');
      else await prompt.getByRole('button',{name:/^取消/}).click();
      await expect(prompt).toBeHidden();
      await expect(trigger).toBeFocused();
      expect(await scroll()).toBe(top);
      expect(service.writes).toEqual([]);
      console.log('focus',surface,method,Math.round(performance.now()-started),top);
    }
    await page.getByRole('button',{name:'返回台账'}).click();
    await expect(row).toBeFocused();
  }
  try{
    const root=await mkdtemp(join(tmpdir(),'flowmate-accessibility-'));
    const app=await _electron.launch({executablePath:resolve('node_modules/electron/dist/electron.exe'),
      args:[resolve('out/main/index.js')],env:{...env,FLOWMATE_TEST_USER_DATA_ROOT:root}});
    try{
      const desktop=await app.firstWindow();
      await desktop.getByRole('button',{name:'打开 OA 审批'}).click();
      await cancel(desktop,'desktop');
    }finally{await closeDesktopFixture(app,root)}
    const browser=await chromium.launch({channel:'chrome'});
    try{
      const page=await browser.newPage({viewport:{width:1090,height:800}});
      await page.goto(service.origin+'/b/oa');
      await cancel(page,'b');
      await page.locator('[data-claim="FM-240"]').click();
      const verify=page.getByRole('button',{name:'核验原单',exact:true});
      await verify.click();
      const modal=page.getByRole('dialog',{name:'核验原单'});
      await expect(modal).toBeVisible();
      await page.mouse.click(5,5);
      await expect(modal).toBeHidden();
      await expect(verify).toBeFocused();
      expect(service.writes).toEqual([]);
      await verify.click();
      await expect(modal).toBeVisible();
      await page.evaluate(()=>window.dispatchEvent(new Event('flowmate:session-change')));
      await expect(page.getByRole('dialog',{name:'核验原单'})).toHaveCount(0);
      await expect(page.getByText('FS-840-v2',{exact:false})).toHaveCount(0);
      service.select('c');
      await page.goto(service.origin+'/c/oa');
      await page.locator('[data-claim="FM-240"]').click();
      const field=page.getByLabel('补充说明');
      await field.fill('  ');
      await expect(page.getByRole('button',{name:'保存补件'})).toBeDisabled();
      await field.fill('住宿费用与原件一致。'.repeat(20));
      await page.setViewportSize({width:640,height:460});
      await expect(field).toHaveValue('住宿费用与原件一致。'.repeat(20));
      await expect(page.getByRole('button',{name:'核验原单'})).toHaveCount(0);
      expect(service.writes).toEqual([]);
    }finally{await browser.close()}
  }finally{await service.stop()}
});
