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

 await p.evaluate(()=>{
  const paint=C.paintPov;window.framesHeld=[];
  C.paintPov=function(g,d,...args){
   if(d.resource==='item/bow'||d.resource.startsWith('item/crossbow'))window.framesHeld.push(d.povSide+' '+(d.povDraw||d.resource));
   return paint.call(this,g,d,...args)
  };
 });
 const draw=async(side,weapon,full)=>{
  await p.evaluate(()=>window.framesHeld.length=0);
  await p.keyboard.down('g');
  await poll(id=>window.framesHeld.includes(id),side+' item/'+full);
  assert.equal((await state()).pose.side,side);
  const frames=await p.evaluate(()=>[...new Set(window.framesHeld)]);
  console.log('PASS',frames.join(', '));
  await shot(p,'draw-'+side+'-'+weapon);
  await p.evaluate(()=>window.framesHeld.length=0);
  await p.keyboard.up('g');
  await poll(id=>window.framesHeld.includes(id),side+' item/'+weapon);
 };
 await key('Digit4');await poll(()=>A.space.draft.actors[0].right==='item/bow');
 await draw('right','bow','bow_pulling_2');
 await stop();await p.click('#pt-settings summary');await p.selectOption('#pt-dominant','left');await resume();
 await key('f');await poll(()=>A.space.draft.actors[0].left==='item/bow');
 await draw('left','bow','bow_pulling_2');
 await key('e');await role('#pt-gear:visible').waitFor();
 await p.fill('#pt-item-query','crossbow');await role('[data-gear="item/crossbow"],[data-gear="item/crossbow_standby"]').first().click();
 if(await role('#pt-gear').isVisible())await key('Escape');await play();
 await draw('left',(await state()).other.split('/')[1],'crossbow_arrow');
 await stop();await p.click('#pt-cancel');await idle();
 assert.equal(await rig(),original);assert.deepEqual(errors,[]);
 console.log('PASS bow and crossbow draw, release, fixed output camera');
});
