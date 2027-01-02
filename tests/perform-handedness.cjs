'use strict';
require('./perform-page.cjs')(async({p,scene,idle,assert,shot})=>{
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 const poll=(fn,arg)=>p.waitForFunction(fn,arg,{timeout:5500});
 const key=code=>p.keyboard.press(code);
 const play=()=>p.waitForSelector('#perform[data-mode=move]');
 const pause=()=>p.waitForSelector('#perform[data-mode=hold]');
 const rig=()=>p.evaluate(()=>JSON.stringify(A.space.cameras.save()));
 const state=()=>p.evaluate(()=>{
  const d=A.space,p=d.stands[0],a=d.draft.actors[0],opt=d.opt;
  const roles=delivery=>C.sceneDraft({...d,delivery},d.frame.cam,d.frame.light).stage.map(r=>r.id);
  return {eye:d.performing?.eyeActor,at:opt.at,pos:p.at,heading:p.heading,yaw:opt.angle,up:opt.elevation,
   distance:opt.distance,item:a.right,other:a.left,id:p.id,pose:a.motionFrame,
   preview:roles(false),delivery:roles(true),capture:document.pointerLockElement?.id};
 });
 const open=async()=>{await p.click('#perform-open');await play();await p.waitForSelector('#pt-output[data-revision="0"]');await idle()};
 const role=selector=>p.locator(selector);
 await scene();
 const original=await rig(),world=await p.evaluate(()=>JSON.stringify(A.space.stands));
 await open();

 p.setDefaultTimeout(8000);
 const resume=async()=>{await key('q');await play()};
 const stop=async()=>{await key('q');await pause();await idle()};
 const pref=p.locator('#pt-dominant');
 await stop();
 const before=await state();
 await p.locator('#pt-settings summary').click();
 assert.equal(await pref.inputValue(),'right');
 await pref.selectOption('left');
 assert.equal(await p.evaluate(()=>C.perform.keys.saved().mainHand),'left');
 assert.equal((await state()).item,before.item);assert.equal((await state()).other,before.other);
 await shot(p,'hold-left');
 await resume();
 await key('e');await role('#pt-gear:visible').waitFor();
 assert.equal(await role('[data-pt-hand=left]').getAttribute('aria-pressed'),'true');
 assert.match(await role('[data-pt-hand=left] small').innerText(),/左手.*主手/);
 await p.fill('#pt-item-query','shield');await role('[data-gear="item/shield"]').click({button:'right'});
 await play();assert.equal((await state()).item,'item/shield');
 await key('e');await role('#pt-gear:visible').waitFor();
 await p.fill('#pt-item-query','diamond_sword');await role('[data-gear="item/diamond_sword"]').click();
 if(await role('#pt-gear').isVisible())await key('Escape');
 await play();
 assert.equal((await state()).other,'item/diamond_sword');
 await p.mouse.down();await poll(()=>A.space.draft.actors[0].motionFrame?.action==='strike');await p.mouse.up();await stop();
 let a=await state();assert.equal(a.pose.side,'left');assert.equal(a.item,'item/shield');assert.equal(a.other,'item/diamond_sword');
 await shot(p,'left-swing');
 await resume();await p.waitForTimeout(420);
 await p.mouse.down({button:'right'});await poll(()=>A.space.draft.actors[0].motionFrame?.action==='guard');await key('q');await p.mouse.up({button:'right'});await pause();
 a=await state();assert.equal(a.pose.side,'right');assert.equal(a.item,'item/shield');
 await resume();await key('3');await key('1');
 await poll(()=>A.space.draft.actors[0].left==='item/diamond_sword');await stop();
 await p.click('#pt-cancel');await idle();await open();await stop();assert.equal(await pref.inputValue(),'left');
 if(!await pref.isVisible())await p.click('#pt-settings summary');
 await pref.selectOption('right');assert.equal(await p.evaluate(()=>C.perform.keys.saved().mainHand),'right');
 assert.equal(await rig(),original);assert.deepEqual(errors,[]);
 console.log('PASS hand preference: inventory, melee, shield, slots, cancel, reopen, return to right hand');
});
