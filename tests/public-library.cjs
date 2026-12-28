'use strict';
// Exercise the packaged catalog in an isolated browser with a local content
// origin. No external analytics, user accounts or file pickers are needed.
const {chromium}=require('playwright-core');
const path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'../dist/amosgame/athumbnail');
const base='https://studio.athumbnail.invalid/athumbnail/';
const cache=require('../tools/vanilla-cache.cjs');
(async()=>{
 const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome',headless:true});
 try{
  const p=await browser.newPage({serviceWorkers:'block',viewport:{width:1440,height:900}});
  const errors=[],loads=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.addInitScript(()=>{
   localStorage.setItem('athumbnail.editor.language','zh-CN');localStorage.setItem('athumbnail.site.language','zh-CN');
   Object.defineProperty(Element.prototype,'requestPointerLock',{value:()=>Promise.reject()});
  });
  await p.route('**/*',route=>{
   const url=route.request().url();
   if(!url.startsWith(base))return cache.files.has(url)?cache.resources(route):route.abort();
   const pathname=new URL(url).pathname.slice('/athumbnail/'.length);
   if(pathname.includes('api/'))return route.abort();
   if(pathname.match(/assets\/cover-/))loads.push(pathname);
   const file=path.join(root,pathname,pathname.endsWith('/')||!pathname?'index.html':'');
   return fs.existsSync(file)?route.fulfill({path:file}):route.abort();
  });
  await p.goto(base,{waitUntil:'domcontentloaded'});
  const ids=await p.evaluate(async()=>{
   const el=id=>document.getElementById(id);
   el('more').click();const list=[...document.querySelectorAll('#gallery .tile')];
   await Promise.all(list.map(async t=>{const im=t.querySelector('img');im.loading='eager';await im.decode();
    if(im.naturalWidth*9!==im.naturalHeight*16||im.naturalWidth<400)throw Error(t.dataset.id)}));
   for(const t of list){
    t.click();const id=t.dataset.id;
    if(!el('editTemplate').href.endsWith('/editor/#'+id)||el('video').href!==athGallery.find(r=>r.id===id).url||!el('detail').textContent)throw Error('details '+id);
    el('preview').close();
   }
   el('lang').click();
   if(athGallery.some(t=>!t.en))throw Error('missing English title');
   const search=el('query');search.value='WU011';search.dispatchEvent(new Event('input',{bubbles:true}));
   if(document.querySelectorAll('#gallery .tile').length!==1||document.querySelector('#gallery .tile').dataset.id!=='WU011')throw Error('search');
   return list.map(t=>t.dataset.id);
  });
  assert.equal(new Set(ids).size,100);assert.equal(ids.length,100);assert.deepEqual(loads,[]);
  console.log('100 cards, previews, credits and editor links, English titles and ID search');
  await p.goto(base+'editor/#J016',{waitUntil:'domcontentloaded'});
  await p.waitForFunction(()=>document.querySelector('#access-choice[open] .access-guest')||document.querySelector('#steps button'));
  await p.evaluate(()=>document.querySelector('#access-choice[open] .access-guest')?.click());
  await p.locator('#steps button').first().waitFor({state:'attached'});await p.locator('#busy').waitFor({state:'hidden'});
  assert.deepEqual(loads,['editor/assets/cover-J016.js']);
  const report=await p.evaluate(async ids=>{
   const C=window.CoverStudio,A=C.app;
   if(A.s.ref!=='J016'||!A.s.labels.some(l=>l.id==='hinged-chest'))throw Error('direct link failed');
   if(C.templateOptions.length!==100)throw Error('template count');
   for(const id of ids){
    const data=await C.templateSettings(id);
    if(data.ref!==id||data.trace||(!data.labels.length&&!data.actors.length))throw Error(id);
    C.validateScene(data);
   }
   for(const id of ['F048','WU011','SH030']){
    A.run('apply-template',id);
    for(let i=0;i<400&&(!document.getElementById('busy').hidden||A.s.ref!==id);i++)await new Promise(r=>setTimeout(r,40));
    if(A.s.ref!==id)throw Error('Could not apply '+id);
    const img=C.exportCanvas(A.s,await C.loadBackdrop(A.s),640);
    if(img.width!==640||img.height!==360)throw Error('Output size');
   }
   return C.version;
  },ids);
  assert.equal(report,require('../package.json').version);
  assert.deepEqual(errors,[]);console.log('PASS',report,'100 packaged scenes, direct launch, lazy load, three replacements and exports');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
