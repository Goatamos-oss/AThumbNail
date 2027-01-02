'use strict';
const ui=require('./workspace-controls.cjs');
// A fixed output camera watches a player flying past a newly built arch.
// The working eye, construction guides and a tracing sheet are editor-only.
const fs=require('node:fs/promises'),path=require('node:path');
require('./editor-page.cjs')(async({p,open,shot,assert})=>{
 p.setDefaultTimeout(70000);await open('');
 const ready=()=>p.waitForFunction(()=>{const f=window.f=A.space;return f?.frame?.pic&&!f.loading&&!f.inFlight&&f.presented===f.seq&&f.frame.buildRevision===f.blocks.version&&!f.frame.live});
 await p.click('[data-action=begin-3d]');await p.click('[data-action=world-group][data-val=examples]');
 await p.click('[data-action=choose-world][data-val=void-crossing]');await ready();
 await p.evaluate(async()=>{
  const a=f.draft.actors[0],s=f.stands[0];
  f.draft.labels=[];f.stands=[s];f.draft.actors=[a];f.draft.name='末地飞行';
  Object.assign(a,{skin:'steve',name:'滑翔 · Steve',slim:false,armor:C.armorSet('none'),elytra:true,wingSpread:83,pose:'glide',roll:10,rotation:0,angles:{},left:'none',right:'none',shadow:0,exposure:133});
  await C.prepareItems(['block/amethyst_block']);C.equipHand(a,'left','block/amethyst_block');
  Object.assign(s,{at:[64,12,60],raise:5.5,heading:144,tilt:8,poseAxes:[0,0]});
  a.angles={...C.actorAngles(a),ra:[-131,-6,-25],la:[-129,6,5],head:[-81,-2,-6],rl:[66,7,-8],ll:[77,-6,8]};
  Object.assign(a.hands.left,{scale:113,y:.5,pitch:17});
  Object.assign(f.opt,{at:[64.66,18.02,59.36],angle:-16,elevation:25,distance:3.1,side:0,shiftY:360,f:845,bank:-8,fly:false});
  f.selected=-1;f.staging.choose('hero');f.staging.update();
  const cells=[],put=(x,y,z,value)=>cells.push({at:[x,y,z],value});
  for(let x=-4;x<=4;x++)for(let y=-4;y<=4;y++){
   const r=Math.hypot(x,y);if(r<3.55||r>=4.68)continue;
   const center=!x||!y,edge=Math.abs(x)+Math.abs(y)>5;
   put(64+x,18+y,63,center?'crying_obsidian':edge?'end_stone_bricks':'purpur_block');
   if(center)put(64+x,18+y,64,'sea_lantern');
  }
  for(let z=63;z<75;z++){
   for(let x=-1;x<=1;x++)put(64+x,13,z,Math.abs(x)?'purpur_block':'end_stone_bricks');
   if(z%5===0)for(const x of [-1,1])put(64+x,14,z,'purpur_block@lower');
  }
  f.blocks.commit(cells);await f.blocks.settle();await f.render();f.history.flush();
  f.cameras.command('add');f.cameras.command('rename','正面 · 固定机位');f.cameras.command('lock');
 });
 await ready();
 const save=async selector=>{
  if(selector.includes('space-save'))await p.click('#space-project');
  const [dl]=await Promise.all([p.waitForEvent('download'),p.click(selector)]);
  const buf=await fs.readFile(await dl.path());await ready();return buf;
 };
 await ui.choose(p,'#world-output','1280');
 const png=await save('#save-view');assert.equal(png.readUInt32BE(16),1280);
 const monitor=()=>p.evaluate(()=>document.querySelector('#camera-monitor canvas').toDataURL());
 await p.waitForFunction(()=>document.querySelector('#camera-monitor canvas')?.getContext('2d').getImageData(166,90,1,1).data[3]>0);
 const initial=await monitor();
 const pose=()=>p.evaluate(()=>JSON.stringify([f.draft.actors[0],f.stands,f.buildPlan]));
 const before=await pose();
 // Reframing a glider must target the actual torso and fit the wing
 // tips and item, even on either third of a portrait crop.
 const fit=await p.evaluate(()=>{
  const actor=f.draft.actors[0],stand=f.stands[0],scale=stand.height/32;
  let views=0,miss=0,drift=0,local;
  for(const java of [false,true]){
   let pivot;
   for(const angle of [-143,-61,0,45,128,177])for(const platformRatio of ['16:9','3:4'])for(const side of [-1,0,1]){
    const draft={...f.draft,platformRatio,cropPosition:73};
    const d={data:{origin:f.data.origin,place:java||null},draft,opt:{...f.opt,angle}};
    const crop=C.platformBounds(draft);
    C.frameStanding(d,stand,crop.x+crop.width*(.5+side/6)-640);
    pivot??=d.opt.at;
    if(!java)local=pivot;
    drift=Math.max(drift,Math.hypot(...d.opt.at.map((q,i)=>q-pivot[i])));
    const cam={...C.orbitCamera(d.opt),java};
    const body={...C.worldRig(actor,stand),yaw:C.turn((java?-1:1)*(180+cam.yaw-stand.heading)),pitch:cam.pitch};
    const q=C.projectPoint(cam,stand.at.map((n,i)=>n-f.data.origin[i]+(i===1?stand.raise:0)));
    const roll=(cam.bank||0)*Math.PI/180,cs=Math.cos(roll),sn=Math.sin(roll);
    for(const [u,v,w] of C.mobShotPoints(body)){
     const x=q.horizontal+u*scale,y=q.vertical+v*scale,z=q.forward-w*scale;
     const X=cam.shift[0]+(x*cs+y*sn)*cam.f/z,Y=cam.shift[1]-(y*cs-x*sn)*cam.f/z;
     if(!(z>0&&X>=crop.x&&X<=1280-crop.right&&Y>=0&&Y<=720))miss++;
    }
    views++;
   }
  }
  return {views,miss,drift,local};
 });
 assert.equal(fit.views,72);assert.equal(fit.miss,0);assert.equal(fit.drift,0);
 const view=async(angle,elevation)=>{
  await p.evaluate(async([angle,elevation])=>{Object.assign(f.opt,{angle,elevation,distance:3.86,bank:0});await f.render()},[angle,elevation]);
  await ready();assert.equal(await pose(),before);
  assert.ok(initial===await monitor(),'The locked monitor changed with the viewing direction');
 };
 await view(24,-7);await view(83,39);await view(177,23);
 await p.evaluate(()=>{
  f.cameras.command('add');f.cameras.command('rename','背面 · 展翼');f.cameras.command('lock');
  f.cameras.command('select',f.cameras.list()[0].id);
 });
 await ready();await view(-109,25);
 const doc=await save('[data-action=space-save]'),file=JSON.parse(doc);
 assert.equal(file.project.background.view.cameraRig.items.length,2);
 assert.equal(file.project.background.view.workspace,'3d');
 assert.ok(file.project.background.view.build.length>20);
 if(process.env.ATH_QA_DIR){
  const write=(name,body)=>fs.writeFile(path.join(process.env.ATH_QA_DIR,'end-flight.'+name),body);
  await write('athumb',doc);await write('png',png);
 }
 await shot(p,'end-flight-3d');
 await ui.tool(p,'#space-trace-tool');
 const choose=p.waitForEvent('filechooser');await p.click('#trace-pick');
 await (await choose).setFiles({name:'reference.png',mimeType:'image/png',buffer:png});
 await p.waitForFunction(()=>A.space?.draft.trace?.file);
 await p.selectOption('#trace-mode','multiply');await p.locator('#trace-opacity').press('End');
 await p.keyboard.press('Escape');await p.click('[data-stage-tool=build]');
 const b=await p.locator('#worldview').boundingBox();
 await p.keyboard.press('r');await p.mouse.move(b.x+.2*b.width,b.y+.45*b.height);await ready();
 const second=await save('#save-view');
 assert.ok(png.equals(second),'The locked output changed when moving the eye or showing the tracing sheet');
 await p.click('#accept-view');
 await p.waitForFunction(()=>!A.space&&A.s.background.kind==='scene'&&A.$('busy').hidden);
 const report=await p.evaluate(async({file,b64})=>{
  const ref=new Image();ref.src='data:image/png;base64,'+b64;await ref.decode();
  const pixels=C.readPixels(ref).p;
  const check=s=>{
   C.validateScene(s);const canvas=C.canvas(1280,720);
   C.drawCover(canvas,s,C.images.get(s.background.file),1280);
   const got=C.readPixels(canvas).p;
   let channels=0,max=0;
   for(let i=0;i<got.length;i++)if(got[i]!==pixels[i]){channels++;max=Math.max(max,Math.abs(got[i]-pixels[i]))}
   return [channels,max];
  };
  const loaded=await C.restore(file);
  const result=[check(A.s),check(loaded)];C.releaseDetached(loaded);return result;
 },{file,b64:png.toString('base64')});
 assert.deepEqual(report,[[0,0],[0,0]]);
 await p.evaluate(doc=>A.openSavedScene(doc),file);
 assert.ok(await p.evaluate(()=>!!A.space),'A bundled 3D project opened on the 2D canvas');
 await ready();const after=await save('#save-view');
 assert.ok(after.equals(png),'Reopened 3D output changed');
 const cameraIDs=file.project.background.view.cameraRig.items.map(k=>k.id);
 await p.selectOption('#camera-active',cameraIDs[1]);await ready();
 const back=await save('#save-view');
 assert.equal(back.readUInt32BE(16),1280);assert.ok(!back.equals(png),'Switching to the rear camera did not change the output');
 if(process.env.ATH_QA_DIR)await fs.writeFile(path.join(process.env.ATH_QA_DIR,'end-flight-rear.png'),back);
 await p.selectOption('#camera-active',cameraIDs[0]);await ready();
 assert.ok(png.equals(await save('#save-view')),'Switching back to the front camera moved the player');
 await p.click('[data-action=finder-pane][data-val=stage]');
 await p.locator('#worldview').focus();await p.keyboard.press('f');await ready();
 assert(await p.evaluate(point=>Math.hypot(...f.opt.at.map((n,i)=>n-point[i]))<1e-6,fit.local));
 assert.ok(png.equals(await save('#save-view')),'F on the working eye moved a locked camera');
 // Exercise the same gesture on machines without WebGL navigation.
 await ui.choose(p,'#preview-backend','cpu');await ready();
 const still=await pose(),angle=await p.evaluate(()=>f.frame.cam.yaw);
 const eye=await p.locator('#worldview').boundingBox();
 await p.mouse.move(eye.x+.48*eye.width,eye.y+.49*eye.height);await p.mouse.down({button:'right'});
 await p.mouse.move(eye.x+.54*eye.width,eye.y+.46*eye.height,{steps:8});await p.mouse.up({button:'right'});
 await p.waitForFunction(yaw=>!f.preview.active&&Math.abs(f.frame.cam.yaw-yaw)>.01,angle);await ready();
 assert.equal(await pose(),still);assert.ok(png.equals(await save('#save-view')),'CPU navigation moved the player');
 console.log('Flight + construction: two cameras, working orbit, visibility, PNG, 2D, reopen all pixel-identical');
 assert(await p.locator('#camera-through').isDisabled());
 const snapshot=()=>p.evaluate(()=>{
  const rig=f.cameras.save();
  return {main:C.orbitCamera(f.opt).pos,out:C.orbitCamera(f.cameras.output().opt).pos,
   editing:rig.editing,valid:C.validCameraRig(rig)};
 });
 const diff=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
 await p.click('#camera-add');await ready();
 const base=await snapshot();
 await p.click('#camera-through');await ready();
 const flying=await snapshot();
 assert(flying.editing&&flying.valid&&diff(base.main,flying.main)<1e-5);
 await p.evaluate(()=>{f.opt.elevation=30;f.render()});await ready();
 await p.locator('#worldview').focus();await p.keyboard.press('w');await ready();
 const next=await snapshot();
 const travel=diff(next.out,flying.out);
 assert(travel>0&&Math.abs((next.out[1]-flying.out[1])/travel+.5)<1e-5);
 await p.click('#camera-work');await ready();
 const working=await snapshot();
 assert(!working.editing&&working.valid&&diff(working.main,base.main)<1e-5&&diff(working.out,next.out)<1e-5);
 console.log('Fly camera updates only the chosen output, in lens direction.');
});
