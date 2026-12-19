'use strict';
const ui=require('./workspace-controls.cjs');
require('./editor-page.cjs')(async({p,assert,open,shot})=>{
 const idle=()=>p.waitForFunction(()=>{const d=A.space;return d?.frame&&!d.frame.live&&d.presented===d.seq&&d.frame.pic.width===d.quality.width(false)});
 const control=key=>p.locator('[data-action="'+key+'"]:visible').first();
 const tune=()=>p.evaluate(()=>A.space.tune);
 await open('');
 await p.setViewportSize({width:1366,height:768});
 await control('begin-3d').click();
 await p.click('[data-action="choose-world"][data-val="orchard"]');
 await p.waitForFunction(()=>A.space?.stands.length===1&&A.space.frame?.cam.distance<10);
 await idle();
 const facts=await p.evaluate(()=>{
  const frames=Array.from({length:1440},(_,t)=>C.timeLight(t));
  return [!('time' in A.space.tune),frames[360].azimuth,frames[1079].azimuth,frames[720].altitude,
   Math.max(...frames.map((s,i)=>Math.abs(s.daylight-frames[(i+1)%1440].daylight))),
   frames.every(s=>s.sky.every(Number.isFinite)&&s.altitude>=5&&s.altitude<=88),
   [-1,1440,3.4,'123',{},true].some(time=>C.validStage({tune:{time}}))];
 });
 assert(facts[0]&&facts[1]>85&&facts[2]<-85&&facts[3]>75&&facts[4]<.012&&facts[5]&&!facts[6],String(facts));
 await p.click('[data-action=finder-pane][data-val=sky]');
 await p.selectOption('[data-sky=weather]','snow');
 await p.selectOption('[data-sky=cloud]','flat');
 await idle();
 const original=await tune(),cam=await p.evaluate(()=>JSON.stringify(A.space.opt));
 const box=await p.locator('#day-minute').boundingBox();
 await p.mouse.move(box.x+box.width*.2,box.y+8);await p.mouse.down();
 // Holding the thumb longer than the history debounce is still one edit.
 await p.waitForTimeout(350);
 await p.mouse.move(box.x+box.width*.87,box.y+8,{steps:7});await p.mouse.up();
 await idle();
 const moved=await tune();
 assert(moved.time>1170&&moved.time<1370);
 await control('space-undo').click();assert.deepEqual(await tune(),original);
 await control('space-redo').click();assert.deepEqual(await tune(),moved);
 await p.fill('#day-time','1536');await p.press('#day-time','Enter');await idle();
 assert.equal(await p.inputValue('#day-time'),'15:36');assert.equal((await tune()).time,936);
 await p.press('#day-minute','ArrowRight');assert.equal((await tune()).time,937);
 await p.fill('#day-time','26:70');await p.press('#day-time','Enter');assert.equal((await tune()).time,937);
 await p.fill('#day-time','23:59');await p.press('#day-time','Enter');await p.press('#day-time','ArrowUp');assert.equal((await tune()).time,0);
 await p.press('#day-time','Shift+ArrowDown');assert.equal((await tune()).time,1380);
 await p.click('[data-action=weather][data-val=sunset]');await idle();
 const saved=await tune();
 assert.equal(saved.time,1060);assert.equal(saved.power,original.power);
 assert.deepEqual(await p.evaluate(()=>JSON.stringify(A.space.opt)),cam);
 assert.equal(await p.inputValue('[data-sky=weather]'),'snow');
 assert.equal(await p.inputValue('[data-sky=cloud]'),'flat');
 await shot(p,'clock-golden');
 await ui.choose(p,'#world-output','1280');await p.click('#accept-view');
 await p.waitForFunction(()=>!A.space&&A.s.background.kind==='scene'&&document.getElementById('busy').hidden);
 assert.deepEqual(await p.evaluate(async()=>{const s=await C.restore(C.serialise(A.s,true));return s.background.view.tune}),saved);
 await control('space').click();await idle();assert.deepEqual(await tune(),saved);
 for(const width of [900,780,680,1480]){
  await p.setViewportSize({width,height:760});
  assert(await p.locator('#weather').evaluate(el=>el.scrollWidth<=el.clientWidth+1&&el.querySelector('input').offsetWidth>110));
 }
 console.log('Clock OK · 1440 minutes, weather, camera, typing, keys, undo, export and reframe');
});
