'use strict';
// Exercise rendered layers in the same browser that checked the download.
// This runs against the packaged HTTP server or the public site.
const assert=require('node:assert/strict'),fs=require('node:fs');
const {createHash}=require('node:crypto');
const sha=b=>createHash('sha256').update(b).digest('hex');
function scene(page,id,mask=7){
 return page.locator('#frame[aria-busy="false"][data-scene="'+id+'"][data-layers="'+mask+'"]').waitFor({timeout:30000});
}
async function save(page,id){
 const pending=page.waitForEvent('download');
 await page.locator('#saveArt').click();
 const file=await pending;
 assert.equal(file.suggestedFilename(),'AThumbNail-'+id+'.png');
 const body=fs.readFileSync(await file.path());
 await file.delete();
 assert.equal(body.subarray(1,4).toString(),'PNG');
 assert.equal(body.readUInt32BE(16),1280);
 assert.equal(body.readUInt32BE(20),720);
 return sha(body);
}
async function pointer(page){
 const click=s=>page.locator(s).first().click();
 const box=s=>page.locator(s).first().boundingBox();
 await scene(page,'P001');
 const before=await save(page,'P001');
 const f=await box('#frame'),x=f.x+.12*f.width,y=f.y+.31*f.height;
 await page.mouse.move(x,y);
 await page.mouse.down();await page.mouse.move(x+55,y+26,{steps:8});await page.mouse.up();
 assert.ok(await page.locator('#artwork').isVisible());
 const selected=page.locator('.player[aria-pressed=true]');
 assert.equal(await selected.count(),1);
 const start=await selected.boundingBox();
 await page.keyboard.press('ArrowRight');
 assert.ok((await selected.boundingBox()).x>start.x);
 await page.keyboard.press('-');
 assert.ok((await selected.boundingBox()).width<start.width);
 await page.keyboard.press('Home');
 assert.ok(await page.locator('#scene').isVisible());
 await page.keyboard.press('ArrowLeft');
 assert.ok(await page.locator('#artwork').isVisible());
 await page.keyboard.press('ArrowRight');
 assert.ok(await page.locator('#scene').isVisible());
 const playerIndex=await selected.getAttribute('data-index');
 assert.equal(await save(page,'P001'),before);
 await page.locator('.player[data-index="'+playerIndex+'"]').focus();
 await page.keyboard.press('Shift+ArrowRight');
 const after=await save(page,'P001');
 assert.notEqual(before,after);
 await click('#compare');await page.locator('#wipe').waitFor();
 await page.keyboard.press('ArrowRight');
 assert.equal(await page.locator('#wipe').inputValue(),'51');
 // Display-only controls must not be baked into the saved cover.
 assert.equal(await save(page,'P001'),after);
 await click('#compare');await click('#expand');
 await page.locator('#theatre[open] #frame').waitFor();
 await page.keyboard.press('Escape');await page.locator('#play #frame').waitFor();
 for(const [sceneId,count] of [['S001',1],['F017',1],['T046',3],['P001',2]]){
  await click('#backdropNext');await scene(page,sceneId);
  assert.equal(await page.locator('.player').count(),count);
  if(sceneId==='P001')assert.equal(await save(page,sceneId),after);
  for(const flag of [4,1,2,1,2,4]){
   const mask=Number(await page.locator('#frame').getAttribute('data-layers'))^flag;
   await click('button[data-mask="'+flag+'"]');await scene(page,sceneId,mask);
   assert.equal(await page.locator('.player').count(),mask&1?count:0);
  }
 }
 await click('#resetScene');await scene(page,'P001');
 assert.equal(await save(page,'P001'),before);
 await page.keyboard.press('/');
 const search=page.locator('#query');
 assert.ok(await search.evaluate(e=>document.activeElement===e));
 await search.fill('f 047');
 assert.equal(await page.locator('.tile').getAttribute('data-id'),'F047');
 await click('.star');await search.fill('');await click('#favorites');
 assert.equal(await page.locator('.tile').getAttribute('data-id'),'F047');
 await page.reload();await scene(page,'P001');await click('#favorites');
 assert.equal(await page.locator('.tile').getAttribute('data-id'),'F047');
 await click('.star');assert.ok(await page.locator('#noResults').isVisible());
 await click('#clear');await search.fill('hoplite');assert.equal(await page.locator('.tile').count(),3);
 await search.fill('T046');await click('.tile');await click('#tryIt');await scene(page,'T046');
 await page.reload();await scene(page,'P001');
 console.log('4 editable scenes, keyboard, layers, persisted favorites and 1280×720 PNG contents verified');
}
async function touch(browser,url,errors){
 const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true,deviceScaleFactor:1,reducedMotion:'reduce'});
 try{
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(url.href);await page.tap('#site-language [data-language=zh-CN]');await scene(page,'P001');
  const el=s=>page.locator(s).first(),tap=s=>el(s).tap();
  const cd=await page.context().newCDPSession(page);
  async function drag(x,y,dx,dy){
   for(let i=0;i<=9;i++){
    await cd.send('Input.dispatchTouchEvent',{type:i?'touchMove':'touchStart',touchPoints:[{x:x+i*dx/9,y:y+i*dy/9}]});
   }
   await cd.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
   // Leave the browser's touch gesture suppression window before the next tap.
   await page.waitForTimeout(160);
  }
  // Account for the showcase before the demo. CDP touch coordinates are in the viewport.
  await el('#frame').evaluate(node=>node.scrollIntoView({block:'center',behavior:'instant'}));
  const r=await el('#frame').boundingBox(),player=el('.player:not(.flipped)');
  assert.ok(r.y>0&&r.y+r.height<page.viewportSize().height);
  const left=await player.boundingBox();
  await drag(r.x+.12*r.width,r.y+.31*r.height,29,13);
  const moved=await player.boundingBox();assert.ok(moved.x>left.x+5);
  const grip=await el('.player[aria-pressed=true] .grip').boundingBox();
  await drag(grip.x+grip.width/2,grip.y+grip.height/2,-30,-28);
  assert.ok((await player.boundingBox()).width<moved.width-5);
  // A resize can suppress the following native click on mobile. A
  // deliberate single tap must still switch the comparison on once.
  await el('#compare').evaluate(btn=>{
   window.compareClicks=0;btn.addEventListener('click',()=>window.compareClicks++);
  });
  await tap('#compare');await el('#wipe').waitFor();
  await drag(r.x+.5*r.width,r.y+.5*r.height,-63,0);
  assert.ok(Number(await el('#wipe').inputValue())<45);
  await tap('#compare');await el('#wipe').waitFor({state:'hidden'});
  assert.equal(await page.evaluate(()=>window.compareClicks),2);
  const compare=await el('#compare').boundingBox();
  await drag(compare.x+compare.width/2,compare.y+compare.height/2,-36,0);
  assert.equal(await el('#compare').getAttribute('aria-pressed'),'false');
  assert.equal(await page.evaluate(()=>window.compareClicks),2);
  await tap('#chooseScene');
  await page.evaluate(()=>Promise.all(Array.from(document.querySelectorAll('#sceneOptions img'),img=>img.decode())));
  await tap('#sceneOptions button:nth-child(4)');await scene(page,'T046');
  await tap('#expand');await el('#theatre[open]').waitFor();
  await tap('#expand');await el('#play #frame').waitFor();
  await tap('#menu');await tap('#links a[href="#templates"]');
  assert.equal(await el('#menu').getAttribute('aria-expanded'),'false');
  await tap('[data-id="P001"]');await tap('#tryIt');await scene(page,'P001');
  const view=await el('#frame').boundingBox();assert.ok(view.y>=0&&view.y+view.height<=844);
  console.log('Touch move, resize, comparison, scene chooser and mobile navigation verified');
 }finally{await page.close()}
}
module.exports={pointer,touch};
