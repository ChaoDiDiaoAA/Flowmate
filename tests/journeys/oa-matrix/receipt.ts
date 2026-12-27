import {expect} from 'bun:test';
import type {Principal} from '@flowmate/contracts';

export async function checkReceipt(workspaceId:string,claimId:string,sessionId:string,instanceId:string,
  history:(request:Request,user:Principal)=>Promise<Response>,revoke:()=>void){
  const {buildSync}=await import('esbuild');
  const {chromium}=await import('playwright');
  const files=buildSync({bundle:true,write:false,outdir:'out',jsx:'automatic',platform:'browser',
    define:{'process.env.NODE_ENV':'"production"'},stdin:{resolveDir:process.cwd(),loader:'tsx',contents:`
      import {createRoot} from 'react-dom/client';
      import {DesktopFinance} from './apps/desktop/renderer/src/oa/finance.tsx';
      import {WebFinance} from './apps/web/src/routes/b/oa/finance.tsx';
      import {ApplicantClaim} from './apps/web/src/routes/c/oa/claim.tsx';
      import {MobileClaim} from './apps/web/src/routes/mobile/oa/claim.tsx';
      const props={scope:'review',workspaceId:${JSON.stringify(workspaceId)},sessionId:${JSON.stringify(sessionId)},
        csrf:'exercise',initialClaimId:${JSON.stringify(claimId)},roles:['finance'],openOriginal(){},openSource(){},
        request:path=>fetch('/api/v2/workspaces/'+props.workspaceId+'/oa/'+path)};
      const Component=[DesktopFinance,WebFinance,ApplicantClaim,MobileClaim][Number(location.search.slice(1))];
      createRoot(document.querySelector('main')).render(<Component {...props}/>);`}}).outputFiles;
  const browser=await chromium.launch({channel:'chrome'});
  try{
    const pages=[];
    for(let i=0;i<4;i++){
      const mobile=i===3,finance=i<2;
      const page=await browser.newPage({viewport:{width:mobile?390:1400,height:900},isMobile:mobile,hasTouch:mobile});
      page.setDefaultTimeout(5000);
      const principal={orgId:'org',userId:finance?'reviewer':'applicant',roles:[finance?'finance':'applicant']};
      await page.route('**/*',async route=>{
        const request=route.request();
        if(request.method()!=='GET')throw Error('read only');
        if(new URL(request.url()).pathname==='/')return route.fulfill({contentType:'text/html',body:'<main></main>'});
        const response=await history(new Request(request.url()),principal);
        return route.fulfill({status:response.status,contentType:'application/json',body:await response.text()});
      });
      await page.goto('https://receipt.invalid/?'+i);
      for(const file of files){
        if(file.path.endsWith('.css'))await page.addStyleTag({content:file.text});
        else await page.addScriptTag({content:file.text});
      }
      if(!finance)await page.locator('summary').click();
      await page.getByText(instanceId,{exact:finance}).first().waitFor();
      const text=await page.locator('body').innerText();
      for(const field of [claimId,sessionId,instanceId,'已通过'])expect(text).toContain(field);
      expect(text.includes('<script>ignore</script>')).toBe(finance);
      pages.push(page);
    }
    revoke();
    for(const page of pages){
      await page.getByRole('button',{name:'刷新',exact:true}).click();
      await page.getByText(/无权查看/).waitFor();
      expect(await page.locator('body').innerText()).not.toContain(claimId);
    }
  }finally{await browser.close();}
}
