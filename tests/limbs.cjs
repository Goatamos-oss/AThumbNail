'use strict';
require('./editor-page.cjs')(async({p,open,assert,shot})=>{
 const press=k=>p.locator('[data-action="'+k+'"]:visible').first().click();
 const ready=()=>p.locator('#rig-canvas[data-ready=yes]').waitFor();
 const values=()=>p.locator('.rig-axis input[type=number]').evaluateAll(ns=>ns.map(el=>Number(el.value)));
 const tool=async k=>{await p.click('[data-rig="'+k+'"]');await ready()};
 const studio=async()=>{await p.click('#stand-pose');await ready()};
 await open('');await press('begin-3d');await p.click('[data-action="choose-world"][data-val="orchard"]');
 await p.waitForFunction(()=>A.space?.frame?.cam.distance<10&&A.space?.stands.length&&!A.space.loading);
 const baseline=await p.evaluate(()=>{
  window.f=A.space;
  return {cam:f.frame.cam,at:f.stands[0].at,heading:f.stands[0].heading,canvas:JSON.stringify(A.s)};
 });
 await studio();await p.click('[data-joint=ra]');await p.keyboard.press('g');
 assert.equal(await p.getAttribute('[data-rig=translate]','aria-pressed'),'true');
 const pivot=await p.evaluate(()=>{
  const a=structuredClone(f.draft.actors[0]),{cam,light}=f.frame,v=C.sceneDraft(f,cam,light);
  const {yaw,pitch}=C.stageProjection({...C.backdropDefaults(),view:v},f.stands[0]);
  Object.assign(a,{yaw,pitch,roll:0,facing:'fixed',rotation:0,lensShift:0,disperse:0});
  const sprite=C.actorRender(a,380,{...C.lightFor(A.s.light,a),skipProjection:true});
  const {width:w,height:h,left:x,top:y}=document.getElementById('rig-canvas').getBoundingClientRect();
  const {project}=C.poseViewport.screen(a,sprite,w,h,1,[0,0]);
  const [u,w0]=project(C.poseRig(a).joints.ra.center);
  return [u+x,w0+y];
 });
 const drag=async key=>{
  if(key)await p.keyboard.down(key);
  await p.mouse.move(...pivot);await p.mouse.down();await p.mouse.move(pivot[0]-74,pivot[1]+40,{steps:8});
  await p.mouse.up();if(key)await p.keyboard.up(key);await ready();return values();
 };
 const full=await drag();assert.ok(Math.hypot(...full)>3,JSON.stringify({pivot,full}));
 await tool('undo');assert.deepEqual(await values(),[0,0,0]);
 const slow=await drag('Shift');assert.ok(Math.abs(Math.hypot(...slow)/Math.hypot(...full)-.2)<.015);
 await tool('undo');const snapped=await drag('Control');
 assert.ok(snapped.every(Number.isInteger)&&Math.hypot(...snapped)>2);
 await tool('mirror');assert.deepEqual(await values(),snapped);
 await tool('reset-joint');assert.deepEqual(await values(),[0,0,0]);
 await tool('undo');assert.deepEqual(await values(),snapped);
 await p.focus('#rig-canvas');await p.keyboard.press('r');
 assert.equal(await p.getAttribute('[data-rig=rotate]','aria-pressed'),'true');
 await tool('side');await p.check('#rig-adopt');await p.fill('#rig-name','Shifted');
 await tool('save');await p.waitForSelector('#rig-result.saved');await shot(p,'limb-studio');
 await p.click('#rig-apply');await p.waitForSelector('#modal',{state:'hidden'});
 const state=()=>p.evaluate(()=>({at:f.stands[0].at,heading:f.stands[0].heading,offsets:f.draft.actors[0].offsets||{},cam:f.frame.cam}));
 const edited=await state();
 assert.equal(edited.heading,90);assert.deepEqual(edited.at,baseline.at);assert.deepEqual(edited.cam,baseline.cam);
 assert.deepEqual(edited.offsets.ra,snapped);
 assert.equal(await p.evaluate(()=>JSON.stringify(A.s)),baseline.canvas);
 await press('space-undo');assert.deepEqual((await state()).offsets,{});
 await press('space-redo');assert.deepEqual(await state(),edited);
 await studio();await tool('translate');await tool('straight');await p.click('#modal-actions [data-action="close"]');
 assert.deepEqual(await state(),edited);
 const copy=await p.evaluate(async()=>{
  const w=C.workshop,pose=(await C.personalPoses()).find(v=>v.data.name==='Shifted').data;
  const clone=w.decode(w.encode(w.create('pose',pose.name,'',pose))).data;
  const actor=C.blankActor();C.applyPose(actor,clone);
  for(const bad of [{ra:[0,NaN,0]},{la:[0,0,C.moveLimit+1]},{other:[1,0,0]},{head:[]}]){
   let ok=false;try{C.readPose({...pose,offsets:bad})}catch{ok=true}
   if(!ok)throw Error('Invalid pose accepted');
  }
  return actor.offsets;
 });
 assert.deepEqual(copy.ra,snapped);
 await p.click('#accept-view');await p.waitForSelector('#space-editor',{state:'hidden'});await p.waitForSelector('#busy',{state:'hidden'});
 assert.deepEqual(await p.evaluate(()=>A.s.actors[0].offsets),edited.offsets);
 console.log('3D poses · free movement, Shift, snap, mirror, position, undo, cancel, saved and shared offsets',snapped);
});
