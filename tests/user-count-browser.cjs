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
   const cookies=(await page.context().cookies()).filter(c=>c.name==='ath_browser');
   assert.equal(cookies.length,1);
   assert(cookies[0].httpOnly&&cookies[0].secure&&cookies[0].path==='/athumbnail/');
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
   }
   await page.close();
  }
  console.log('PASS two Chrome profiles, download-first and editor-first, deduplicated across both');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
