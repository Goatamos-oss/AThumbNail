'use strict';
const {chromium}=require('playwright-core');
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const origin='https://editor.athumbnail.invalid',root=path.resolve(__dirname,'..');
const cache=require('../tools/vanilla-cache.cjs');
const shot=(page,name)=>process.env.ATH_QA_DIR?page.screenshot({path:path.join(process.env.ATH_QA_DIR,name+'.png'),animations:'disabled'}):Promise.resolve();
async function test(run,{firstLaunch=false,context={},filePickers=false,signedIn=true,supporter=false}={}){
 const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome',headless:true});
 try{
  const page=await browser.newPage({viewport:{width:1480,height:910},acceptDownloads:true,...context});
  // Most suites exercise the browser download fallback. File-specific tests
  // opt in and use real sandboxed file handles instead of opening OS dialogs.
  if(!filePickers)await page.addInitScript(()=>{delete window.showSaveFilePicker;delete window.showOpenFilePicker});
  // Production only accepts a current status response. Keep test credentials
  // and simulated responses inside this isolated browser context.
  if(signedIn)await page.addInitScript(()=>{
   if(location.origin==='https://editor.athumbnail.invalid')localStorage.setItem('athumbnail.desktop.workshop','T'.repeat(43));
  });
  if(supporter)await page.addInitScript(()=>{
   if(location.origin==='https://editor.athumbnail.invalid'&&!localStorage.getItem('athumbnail.appearance.v2')&&!localStorage.getItem('athumbnail.appearance'))
    localStorage.setItem('athumbnail.appearance.v2',JSON.stringify({layout:'studio',palette:'mint'}));
  });
  if(!firstLaunch)await page.addInitScript(()=>{
   if(location.origin==='https://editor.athumbnail.invalid'&&!localStorage.getItem('athumbnail.editor.language'))localStorage.setItem('athumbnail.editor.language','zh-CN');
  });
  page.setDefaultTimeout(23000);
  const errors=[],outgoing=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route(/^https?:/,route=>{
   const url=new URL(route.request().url());
   if(url.origin===origin&&/^\/(?:art|editor\/assets)\/(?:(?:solstice|stormlight|video-intro|video-winter)\.webp|highlights\.json)$/.test(url.pathname))
    return route.fulfill({path:path.join(root,'site/art',path.basename(url.pathname))});
   if(url.origin===origin&&/^\/editor\/[a-zA-Z0-9._/-]+$/.test(url.pathname)){
    const file=path.join(root,url.pathname);
    return fs.existsSync(file)?route.fulfill({path:file}):route.abort();
   }
   if(!cache.files.has(url.href))outgoing.push(url.href.slice(0,150));
   return cache.resources(route);
  });
  // The app verifies short-lived receipts even for local desktop sessions.
  // This test process has its own signing key and only pins it at the mock origin.
  let signedProfile;
  if(supporter&&signedIn){
   const {generateKeyPairSync,sign,createHash}=require('node:crypto');
   const {privateKey,publicKey}=generateKeyPairSync('rsa',{modulusLength:3072});
   const spki=publicKey.export({type:'spki',format:'der'}),pin=createHash('sha256').update(spki).digest('hex');
   const script=fs.readFileSync(path.join(root,'editor','interface.js'),'utf8');
   const testScript=script.replace(/const pin='[0-9a-f]{64}'/,"const pin='"+pin+"'");
   assert.notEqual(testScript,script);
   await page.route(origin+'/editor/interface.js*',r=>r.fulfill({contentType:'application/javascript',body:testScript}));
   signedProfile=()=>{
    const {owner,pack}=require('./style-fixture.cjs')().decoration,now=Math.floor(Date.now()/1000);
    pack.layouts['ore-plus']=pack.layouts.ore;
    const body=JSON.stringify({aud:'athumbnail.appearance.v1',owner,iat:now-1,exp:now+145,pack});
    return {supporter:true,id:owner,decoration:{body,signature:sign('sha256',Buffer.from(body),privateKey).toString('base64'),spki:spki.toString('base64')}};
   };
  }
  if(signedIn)await page.route('https://amosgame.com/athumbnail/api/community/desktop/read',r=>{
   const payload=JSON.parse(r.request().postData()||'{}');
   if(payload.action!=='status')return r.fallback();
   return r.fulfill({headers:{'access-control-allow-origin':origin},json:{name:'TestMaker',...(signedProfile?signedProfile():{}),expires:Math.floor(Date.now()/1000)+3600}});
  });
  await page.route(origin+'/local/community/highlights',r=>r.fulfill({path:path.join(root,'site/art/highlights.json')}));
  await page.route(origin+'/local/community/metrics',r=>r.fulfill({json:{users:0,minutes:30,active:0}}));
  await page.route(origin+'/local/community/shelf/**',r=>r.fulfill({json:{items:[],total:0}}));
  // Tests that exercise the updater register their own more specific reply.
  await page.route('https://amosgame.com/athumbnail/release.json',r=>r.abort());
  const open=async id=>{
   if(page.url().startsWith(origin+'/editor/index.html'))await page.goto('about:blank');
   // Empty fixture IDs open the new-project chooser. The actual home is
   // covered separately, including its authenticated first-launch flow.
   await page.goto(origin+'/editor/index.html#'+(id===null?'':id||'new-cover'));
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
