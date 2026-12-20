'use strict';
// Used only with the isolated server in site-users.py. Never contacts production.
const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
const url='http://127.0.0.1:'+Number(process.argv[2])+'/athumbnail/';
(async()=>{
 const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome'});
 try{
  for(const [order,start] of [['win',3],['editor',4]]){
   const page=await browser.newPage({acceptDownloads:true});
   page.setDefaultTimeout(8000);
   await page.goto(url);
   const count=()=>page.evaluate(async()=>(await(await fetch('api/users')).json()).users);
   assert.equal(await count(),start);
   const cookies=async()=>(await page.context().cookies()).filter(c=>c.name==='ath_browser');
   assert.equal((await cookies()).length,0);
   for(const action of [order,order==='win'?'editor':'win','win']){
    if(action==='win'){
     const [download]=await Promise.all([page.waitForEvent('download'),page.click('#win')]);
     await download.delete();
    }else{
     await page.click('#editor');
     assert.equal(page.url(),url+'editor/');
     await page.goto(url);
    }
    await page.waitForFunction(async expected=>(await(await fetch('api/users')).json()).users>=expected,start+1);
    assert.equal(await count(),start+1);
    const ids=await cookies();
    assert.equal(ids.length,1);
    assert(ids[0].httpOnly&&ids[0].secure&&ids[0].path==='/athumbnail/');
   }
   await page.evaluate(()=>{document.cookie='ath_count=off; Path=/athumbnail/; SameSite=Lax; Secure'});
   assert.equal(await count(),start+1);
   assert.equal((await cookies()).length,0);
   await page.click('#editor');
   await page.goto(url);
   const [skip]=await Promise.all([page.waitForEvent('download'),page.click('#win')]);
   await skip.delete();
   assert.equal((await cookies()).length,0);
   assert.equal(await count(),start+1);
   await page.close();
  }
  console.log('PASS no landing ID, download-first and editor-first, deduplication, opt-out removes ID and skips counting');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
