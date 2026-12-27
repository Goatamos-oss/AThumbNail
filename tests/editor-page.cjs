'use strict';
const {chromium}=require('playwright-core');
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const origin='https://editor.athumbnail.invalid',root=path.resolve(__dirname,'..');
const cache=require('../tools/vanilla-cache.cjs');
const shot=(page,name)=>process.env.ATH_QA_DIR?page.screenshot({path:path.join(process.env.ATH_QA_DIR,name+'.png'),animations:'disabled'}):Promise.resolve();
async function test(run,{firstLaunch=false,context={},filePickers=false,autoGuest=true}={}){
 const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome',headless:true});
 try{
  const page=await browser.newPage({viewport:{width:1480,height:910},acceptDownloads:true,...context});
  // Most suites exercise the browser download fallback. File-specific tests
  // opt in and use real sandboxed file handles instead of opening OS dialogs.
  if(!filePickers)await page.addInitScript(()=>{delete window.showSaveFilePicker;delete window.showOpenFilePicker});
  // Choose guest once on launch, leaving subsequent resource prompts to the test.
  if(autoGuest)await page.addInitScript(()=>{
   const observer=new MutationObserver(()=>{
    const choice=document.querySelector('#access-choice[open] .access-guest');
    if(choice){observer.disconnect();choice.click()}
   });
   observer.observe(document,{subtree:true,childList:true});
  });
  if(!firstLaunch)await page.addInitScript(()=>{
   if(location.origin==='https://editor.athumbnail.invalid'&&!localStorage.getItem('athumbnail.editor.language'))localStorage.setItem('athumbnail.editor.language','zh-CN');
  });
  page.setDefaultTimeout(23000);
  const errors=[],outgoing=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route(/^https?:/,route=>{
   const url=new URL(route.request().url());
   if(url.origin===origin&&['/art/solstice.webp','/editor/assets/solstice.webp'].includes(url.pathname))
    return route.fulfill({path:path.join(root,'site/art/solstice.webp')});
   if(url.origin===origin&&/^\/editor\/[a-zA-Z0-9._/-]+$/.test(url.pathname)){
    const file=path.join(root,url.pathname);
    return fs.existsSync(file)?route.fulfill({path:file}):route.abort();
   }
   if(!cache.files.has(url.href))outgoing.push(url.href.slice(0,150));
   return cache.resources(route);
  });
  // Tests that exercise the updater register their own more specific reply.
  await page.route('https://amosgame.com/athumbnail/release.json',r=>r.abort());
  const open=async id=>{
   if(page.url().startsWith(origin+'/editor/index.html'))await page.goto('about:blank');
   await page.goto(origin+'/editor/index.html#'+id);
   // Restoring a 3D draft can hide the 2D step bar before the first paint.
   await page.locator('#steps button').first().waitFor({state:'attached'});
   await page.locator('#busy').waitFor({state:'hidden'});
   await page.evaluate(()=>{window.C=CoverStudio;window.A=C.app});
  };
  const click=key=>require('./workspace-controls.cjs').action(page,key);
  await run({page,p:page,open,click,origin,assert,shot});
  assert.deepEqual(outgoing,[],'Unexpected network request');
  assert.deepEqual(errors,[]);
 }finally{await browser.close()}
}
module.exports=(run,options)=>test(run,options).catch(e=>{console.error(e);process.exitCode=1});
