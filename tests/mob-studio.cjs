'use strict';
const ui=require('./workspace-controls.cjs');
require('./editor-page.cjs')(async({p,open,assert,shot,click})=>{
 await p.setViewportSize({width:1366,height:768});await open('F056');
 const ready=()=>p.locator('.mob-editor #rig-canvas[data-ready=yes]').waitFor();
 const picked=()=>p.evaluate(()=>structuredClone(A.mobTarget()));
 const tool=key=>p.locator('[data-rig="'+key+'"]').click();
 const edit=async(axis,value)=>{await p.fill('#rig-deg-'+axis,''+value);await p.keyboard.press('Tab');await ready()};
 const studio=async()=>{await click('pose-studio');await ready()};
 await p.evaluate(()=>A.run('actor-tab','mob'));
 const group='[data-list="mob-group"]',cards='[data-action=add-mob]';
 assert.equal(await p.locator(cards).count(),91);
 await p.selectOption(group,'air');assert.equal(await p.locator(cards).count(),10);
 await p.click(cards+'[data-val="mob-phantom"]');
 const base=await picked();
 assert.equal(base.id,'mob-phantom');await shot(p,'mob-inspector');
 await p.click('#properties [data-action="pose-studio"]');await ready();
 assert.equal(await p.locator('.mob-editor [data-joint]').count(),9);
 const tip=await p.evaluate(()=>{
  const a=C.mobActor(A.mobTarget());a.mobFrame=C.mobViewFrame(a);
  const sprite=C.actorRender(a,160,{...C.defaultLight,skipProjection:true});
  const el=document.getElementById('rig-canvas'),{width,height,left,top}=el.getBoundingClientRect();
  const view=C.poseViewport.screen(a,sprite,width,height,1,[0,0]);
  const [x,y]=view.project(C.poseRig(a).joints.leftTip.tip);return [x+left,y+top];
 });
 await p.mouse.move(...tip);await p.mouse.down();await p.mouse.move(tip[0]-18,tip[1]-54,{steps:9});await p.mouse.up();await ready();
 assert.equal(await p.locator('[data-joint="leftTip"]').getAttribute('aria-pressed'),'true');
 assert.ok(Math.abs(+await p.inputValue('#rig-deg-2'))>4,'dragging the wing tip should bend its joint');
 await tool('undo');await ready();assert.equal(+await p.inputValue('#rig-deg-2'),0);
 await tool('redo');await ready();assert.ok(Math.abs(+await p.inputValue('#rig-deg-2'))>4);
 await p.keyboard.press('Escape');assert.deepEqual(await picked(),base,'cancel must discard the working copy');
 await studio();await p.click('[data-joint="leftWing"]');await p.check('#rig-link');await edit(2,36);
 await tool('translate');await edit(1,3);await tool('rotate');await ready();
 await shot(p,'mob-linked');
 await p.click('#mob-save-as');await p.fill('#rig-name','展翅测试');await tool('save');await p.locator('#rig-result.saved').waitFor();
 await p.selectOption('#rig-presets','idle');await ready();
 await p.selectOption('#rig-presets','local-0');await ready();
 await p.click('#rig-apply');
 const bones={leftWing:[0,0,36,0,3,0],rightWing:[0,0,-36,0,3,0]};
 assert.deepEqual((await picked()).mobBones,bones);
 await click('undo');assert.deepEqual(await picked(),base);
 await click('redo');assert.deepEqual((await picked()).mobBones,bones);
 const results=await p.evaluate(async()=>{
  const w=C.workshop,s=A.s,id=A.selection;
  const restored=await C.restore(C.serialise(s,true));
  const get=q=>q.labels.find(d=>d.uid===id);
  const clone=structuredClone(s),wrong=get(clone),checks=[];
  for(const bad of [{head:[NaN,0,0]},{body:[181,0,0]},{leftWing:[0,0,0,23,0,0]},{unknown:[0,0,4]},{head:42},'bad',[]]){
   wrong.mobBones=bad;
   try{C.validateScene(clone);checks.push(false)}catch{checks.push(true)}
  }
  const view=C.labelImage(get(restored),330),source=C.labelImage(get(s),330);
  const same=view.toDataURL()===source.toDataURL();
  const payload=w.decode(w.encode(w.create('template','生物测试','',s)));
  await w.apply(payload);
  return [same,get(restored).mobBones,A.s.labels.find(v=>v.id==='mob-phantom')?.mobBones,checks];
 });
 assert.equal(results[0],true);assert.deepEqual(results[1],bones);assert.deepEqual(results[2],bones);assert.ok(results[3].every(Boolean));
 // New project, same species. A stored pose must not bring along a skin, a pack, or a scene position.
 await open('F001');await p.evaluate(()=>A.run('add-mob','mob-phantom'));
 await p.keyboard.press('p');await ready();await p.selectOption('#rig-presets','local-0');await ready();
 await p.click('#rig-apply');assert.deepEqual((await picked()).mobBones,bones);
 await p.click('#desk-more');await p.click('[data-action="new-document"]:visible');await p.locator('[data-action="begin-3d"]:visible').first().click();
 await p.click('[data-action="choose-world"][data-val="orchard"]');
 const settle=()=>p.waitForFunction(()=>A.space?.frame&&!A.space.frame.live&&A.space.presented===A.space.seq&&!A.space.raf&&!A.space.inFlight);
 await p.waitForFunction(()=>A.space?.stands.length&&A.space.frame?.cam.distance<10);await settle();
 await p.click('[data-shelf=mob]');assert.equal(await p.locator('[data-kind=mob]').count(),91);
 await p.selectOption('#space-mob-group','wild');await p.click('[data-add="mob-fox"]');
 const box=await p.locator('#worldview').boundingBox();
 await p.mouse.click(box.x+.68*box.width,box.y+.8*box.height);
 await p.waitForFunction(()=>A.space.stands.length===2);await settle();
 const before=await p.evaluate(()=>({cam:A.space.frame.cam,stand:A.space.stands[1]}));
 await p.click('[data-stage-tool="pose"]');await ready();
 await p.selectOption('#rig-presets','sit');await ready();await p.click('[data-joint="tail"]');
 await edit(1,46);await shot(p,'mob-3d-studio');await p.click('#rig-apply');await settle();
 const fox=()=>p.evaluate(()=>A.space.draft.labels[0]);
 assert.equal((await fox()).mobPose,'sit');assert.deepEqual((await fox()).mobBones,{tail:[0,46,0]});
 assert.deepEqual(await p.evaluate(()=>({cam:A.space.frame.cam,stand:A.space.stands[1]})),before);
 await p.keyboard.press('Control+z');await settle();assert.equal((await fox()).mobPose,'idle');assert.equal((await fox()).mobBones,undefined);
 await p.keyboard.press('Control+y');await settle();assert.equal((await fox()).mobPose,'sit');
 await p.click('#stand-pose');await ready();assert.equal(await p.inputValue('#rig-presets'),'sit');await p.keyboard.press('Escape');
 await shot(p,'mob-3d-result');await ui.choose(p,'#world-output','1280');
 await p.click('#accept-view');await p.waitForFunction(()=>!A.space&&A.s.background.view?.stage?.length===2);
 const data=await p.evaluate(async()=>{
  const state=await C.restore(C.serialise(A.s,true));
  const keep=state.labels.find(a=>a.id==='mob-fox');
  const pixels=async s=>{
   const g=C.canvas(1280,720).getContext('2d');C.drawCover(g.canvas,s,await C.loadBackdrop(s));
   return new Uint32Array(g.getImageData(0,0,1280,720).data.buffer);
  };
  const placed=!!C.placedStand(state.background,keep),rig=C.sceneActors(state).find(a=>a.mob==='mob-fox');
  const first=await pixels(A.s),second=await pixels(state);
  delete keep.mobBones;keep.mobPose='idle';
  const third=await pixels(state);
  let diff=0,changed=0;
  for(let i=0;i<first.length;i++){if(first[i]!==second[i])diff++;if(second[i]!==third[i])changed++}
  return {diff,changed,placed,bones:rig.mobBones};
 });
 assert.equal(data.diff,0);assert.ok(data.changed>1000);assert.ok(data.placed);assert.deepEqual(data.bones,{tail:[0,46,0]});
 await ui.tool(p,'#reframe');await settle();assert.deepEqual((await fox()).mobBones,data.bones);
 console.log('PASS creature gallery, wing IK, cancel, linked angles and offsets, local poses, workshop, validation, camera, 3D undo, reframe and project pixels',data);
});
