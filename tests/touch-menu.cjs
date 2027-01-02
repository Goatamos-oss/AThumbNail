'use strict';
// Real Chromium touch input, including native click synthesis and pointer capture.
require('./editor-page.cjs')(async({p,open,assert,shot})=>{
 p.setDefaultTimeout(26000);
 const delay=t=>p.waitForTimeout(t),menu=p.locator('.layer-menu[role=menu]'),tap=([x,y])=>p.touchscreen.tap(x,y);
 const pause=()=>p.keyboard.press('Escape');
 const editorReady=()=>p.waitForFunction(()=>A.frame?.boxes?.length);
 const checkMenu=async visible=>{
  if(visible)await menu.waitFor({state:'visible',timeout:3600});else await delay(175);
  assert.equal(await menu.isVisible(),visible);
  if(visible)assert.equal(await menu.count(),1);
 };
 const point=async spatial=>p.evaluate(spatial=>{
  const canvas=document.getElementById(spatial?'worldview':'surface'),r=canvas.getBoundingClientRect();
  const frames=spatial?A.space.hitBoxes:A.frame.boxes;
  for(let y=140;y<650;y+=12)for(let x=100;x<1210;x+=12){
   const a=C.pickAt(frames,x,y);if(a?.kind!=='actor')continue;
   const cx=Math.round(r.x+x*r.width/1280),cy=Math.round(r.y+y*r.height/720),el=document.elementFromPoint(cx,cy);
   if(!el||!canvas.contains(el)||el.closest('[data-drag]'))continue;
   if([[-20,-24],[20,24],[-20,24],[20,-24]].every(([dx,dy])=>C.pickAt(frames,x+dx,y+dy)?.uid===a.uid))return [cx,cy];
  }
  throw Error('No accessible player on this canvas');
 },spatial);
 await open('P003');await editorReady();
 const set=async(n,save=true)=>{
  await p.evaluate(()=>A.openAppearance());
  const control=p.locator('#object-tap');
  await control.fill(String(n));assert.equal(await control.evaluate(e=>e.nextElementSibling.textContent),n+' ms');
  assert.equal(await control.isDisabled(),false);
  if(save)await p.click('#skin-apply');else await pause();
  await p.locator('#modal[open]').waitFor({state:'detached'});
 };
 const ms=()=>p.evaluate(()=>window.athInterface.doubleTapMs());
 assert.equal(await ms(),320);await set(590,false);assert.equal(await ms(),320);
 await set(180);assert.equal(await ms(),180);
 await open('P003');await editorReady();assert.equal(await ms(),180);
 const a=await point(false);
 console.log('2D actor',a);
 await tap(a);await delay(304);await tap(a);await checkMenu(false);
 await delay(250);
 await set(600);assert.equal(await ms(),600);
 const b=await point(false);
 await tap(b);await delay(85);await tap(b);await checkMenu(true);
 console.log('2D',await menu.locator('button').evaluateAll(bs=>bs.map(b=>b.dataset.layerCommand)));
 assert(await menu.locator('[data-layer-command="backpack"],[data-layer-command="lock"]').count()>0);
 await shot(p,'tap-2d');await pause();await checkMenu(false);
 const testContext=type=>p.evaluate(type=>{
  const n=document.getElementById('surface'),r=n.getBoundingClientRect();
  const ev=new PointerEvent('contextmenu',{pointerType:type,bubbles:true,cancelable:true,button:2,clientX:r.left+30,clientY:r.top+30});
  n.dispatchEvent(ev);return ev.defaultPrevented;
 },type);
 assert.equal(await testContext('touch'),false);
 assert.equal(await testContext('mouse'),true);
 const cdp=await p.context().newCDPSession(p);
 const send=(action,points)=>cdp.send('Input.dispatchTouchEvent',{type:'touch'+action,touchPoints:points.map(([x,y],id)=>({x,y,id}))});
 await send('Start',[b]);await delay(520);await send('End',[]);await checkMenu(false);
 await tap(b);await checkMenu(false);
 await send('Start',[b]);await send('Move',[[b[0]+27,b[1]]]);await send('End',[]);await checkMenu(false);
 console.log('interval, cancel, persistence, hold, context menu and drag OK');
 await open('');await p.locator('[data-action=begin-3d]:visible').first().click();
 await p.click('[data-action=choose-world][data-val=orchard]');
 await p.waitForFunction(()=>A.space?.stands.length&&A.space?.hitBoxes?.length&&A.space.frame.cam.distance<10&&!A.space.loading,{},{timeout:40000});
 const c=await point(true);
 console.log('scene actor',c,await p.evaluate(()=>[A.space.pane,A.space.staging.mode(),!!A.space.outliner]));
 await tap(c);await delay(40);await tap(c);await checkMenu(true);
 console.log('scene',await menu.locator('button').evaluateAll(bs=>bs.map(b=>b.dataset.layerCommand)));
 assert.equal(await p.evaluate(()=>A.space.staging.mode()),'select');
 await shot(p,'tap-scene');await pause();await checkMenu(false);
 const row=p.locator('#space-track [data-entry]:visible').first();
 if(await row.isVisible()){
  await row.tap();await row.tap();await checkMenu(true);assert(await menu.locator('[data-layer-command=lock]').count());
 }
 console.log('PASS primary touch, no accidental second action, right mouse, 2D and 3D');
},{context:{viewport:{width:1180,height:820},hasTouch:true,isMobile:true,deviceScaleFactor:1}});
