'use strict';
const ui=require('./workspace-controls.cjs');
const fs=require('node:fs/promises');
require('./editor-page.cjs')(async({p,open,shot,assert})=>{
 const press=name=>p.locator('[data-action="'+name+'"]:visible').first().click();
 const point=async(u,v,click=true)=>{
  const b=await p.locator('#worldview').boundingBox();
  const x=b.x+b.width*u,y=b.y+b.height*v;
  if(click)await p.mouse.click(x,y);else await p.mouse.move(x,y);
 };
 const ready=async()=>{
  await p.waitForFunction(()=>{
   window.f=A.space;
   // During re-entry a null workspace used to satisfy both comparisons
   // because both sides were undefined. Require an actual full-size frame.
   return !!f?.frame?.pic&&!f.loading&&f.presented===f.seq&&f.frame.pic.width===f.quality.width(false);
  });
 };
 await open('');
 await press('begin-3d');await p.click('[data-action="choose-world"][data-val="orchard"]');
 await p.waitForFunction(()=>A.space?.stands.length&&A.space.frame?.cam.distance<10);
 await ready();
 assert.equal(await p.evaluate(()=>f.style),'vanilla');
 assert.equal(await p.locator('#modal').isVisible(),false);
 assert.equal(await p.evaluate(()=>f.hitBoxes.length),1);
 await shot(p,'scene-welcome');
 const perf=await p.evaluate(()=>{
  const selector=document.createElement('select'),info=document.createElement('span'),view=document.getElementById('worldview');
  const q=C.previewQuality(view,selector,info),max=q.width(false);
  for(let i=0;i<24;i++)q.record(145);
  const min=q.width(true);
  for(let i=0;i<65;i++)q.record(9);
  return [min/max,q.width(true)/max];
 });
 assert.deepEqual(perf,[.25,1]);
 for(const [mode,fraction] of [['quarter',.25],['half',.5],['full',1]]){
  await ui.choose(p,'#preview-quality',mode);
  assert.equal(await p.evaluate(()=>f.quality.width(true)/f.quality.width(false)),fraction);
 }
 const orig=await p.evaluate(()=>structuredClone(f.stands[0]));
 await p.click('#lens [data-section=orientation] summary');await p.click('#stand-flip');assert.equal(await p.evaluate(()=>f.stands[0].heading),Number(((orig.heading+180)%360).toFixed(8)));
 await p.keyboard.press('Control+z');await ready();assert.equal(await p.evaluate(()=>f.stands[0].heading),orig.heading);
 await p.keyboard.press('Control+Shift+z');await ready();assert.equal(await p.evaluate(()=>f.stands[0].heading),Number(((orig.heading+180)%360).toFixed(8)));
 await p.click('#stand-face');
 await p.click('[data-shelf="mob"]');await p.click('[data-add="mob-pig"]');await point(.70,.82);
 assert.equal(await p.evaluate(()=>f.stands.length),2);
 assert.equal(await p.evaluate(()=>f.draft.labels[0].id),'mob-pig');
 await p.click('#stand-copy');await point(.20,.70);
 assert.equal(await p.evaluate(()=>f.stands.length),3);
 await p.keyboard.press('Delete');assert.equal(await p.evaluate(()=>f.stands.length),2);
 await p.keyboard.press('Control+z');await ready();assert.equal(await p.evaluate(()=>f.stands.length),3);
 await p.keyboard.press('Control+y');await ready();assert.equal(await p.evaluate(()=>f.stands.length),2);
 const before=await p.evaluate(()=>JSON.stringify(f.stands));
 await p.click('#space-project');await press('space-world');await p.waitForSelector('#world-load-size');
 await p.keyboard.press('Escape');await ready();
 assert.equal(await p.evaluate(()=>JSON.stringify(f.stands)),before,'cancel ZIP replacement keeps the current draft');
 await p.click('[data-shelf="block"]');await p.click('#build-prop');await p.locator('[data-add^="block/"]').first().click();
 await p.waitForFunction(()=>f.draft.labels.length===2);
 await point(.18,.8);assert.equal(await p.evaluate(()=>f.stands.length),3);
 await p.click('[data-shelf="item"]');await p.click('[data-add="floating-crystal"]');
 await point(.87,.6);assert.equal(await p.evaluate(()=>f.stands.length),4);
 await ui.choose(p,'#world-output','1280');
 await shot(p,'scene-objects');
 await p.click('#space-project');await press('space-back');await p.waitForSelector('.leave-space[open]');await p.click('.leave-space [value=cancel]');
 assert.equal(await p.evaluate(()=>f.stands.length),4);
 const save=async kind=>{
  if(kind==='space-save')await p.click('#space-project');
  const [download]=await Promise.all([p.waitForEvent('download'),press(kind)]);
  return fs.readFile(await download.path());
 };
 const project=JSON.parse(await save('space-save'));
 const {view}=project.project.background;
 assert.equal(view.workspace,'3d');assert.equal(view.stage.length,4);
 assert.equal(view.stage.every(s=>s.brightness.length===2),true);
 assert.equal(Object.keys(project.files).length,2);
 const png=await save('save-view');assert.equal(png.readUInt32BE(16),1280);
 await p.click('#accept-view');
 await p.waitForFunction(()=>!A.space&&A.s.background.kind==='scene'&&document.getElementById('busy').hidden);
 // Restore after the commit purges unused local images.
 await p.evaluate(async data=>{window.savedStage=await C.restore(data);C.validateScene(savedStage)},project);
 const parity=await p.evaluate(async b64=>{
  const check=async s=>{
   C.validateScene(s);
   const canvas=C.canvas(1280,720),plate=C.images.get(s.background.file);
   C.drawCover(canvas,s,plate,1280);
   const ref=new Image();
   ref.src='data:image/png;base64,'+b64;await ref.decode();
   const a=C.readPixels(ref).p,b=C.readPixels(canvas).p;
   let sum=0,max=0;for(let i=0;i<a.length;i++){const e=Math.abs(a[i]-b[i]);sum+=e;max=Math.max(max,e)}
   return [sum,max,C.sceneActors(s).length];
  };
  return [await check(A.s),await check(savedStage)];
 },png.toString('base64'));
 assert.deepEqual(parity,[[0,0,4],[0,0,4]],'3D PNG equals 2D and reopened project');
 await shot(p,'scene-2d');
 await press('space');await ready();
 assert.equal(await p.evaluate(()=>f===A.space&&f.frame.pic.width>0),true);
 assert.equal(await p.inputValue('#preview-quality'),'full');
 assert.deepEqual(await p.evaluate(()=>f.stands.map(s=>s.at)),view.stage.map(s=>s.at));
 const oldAngle=await p.evaluate(()=>f.frame.cam.yaw);
 await point(.45,.5,false);await p.mouse.down({button:'right'});await point(.55,.44,false);await p.mouse.up({button:'right'});
 await p.waitForFunction(old=>f.frame.cam.yaw!==old,oldAngle);await ready();
 assert.deepEqual(await p.evaluate(()=>f.stands.map(s=>s.at)),view.stage.map(s=>s.at),'camera moves independently');
 await p.click('#space-project');await press('space-back');await p.click('.leave-space [value=discard]');
 const checks=await p.evaluate(()=>{
  const s=structuredClone(A.s),b=s.background,p=b.view.stage[0];
  const q=C.stageProjection(b,p);
  const pos=C.unprojectPoint(b.view.cam,q.x,q.y,q.sceneLens.forward);
  const error=Math.hypot(...pos.map((x,i)=>x+b.view.origin[i]-p.at[i]));
  const a=s.actors[0];a.x+=2;C.syncStands(s);
  const detached=!C.placedStand(b,a)&&b.view.stage.length===3;
  const bad=structuredClone(b.view);bad.opt.f=-1;
  const moved=structuredClone(b.view);moved.stage[0].brightness=[-1,15];
  const sprite={w:3,h:1,scene:{F:9,unit:1},surface:new Float32Array([5,5,5]),alpha:new Uint8ClampedArray(12).fill(255)};
  const test={...C.backdropDefaults(),view:b.view,liveDepth:{width:1280,height:720,depth:new Float32Array([2,0,9])}};
  const occupied={index:1,w:3,h:1,k:1,z:new Float32Array([0,2,0]),owner:new Uint8Array([0,2,0])};
  const depth=C.stageSurface(sprite,test,{stageAlpha:100},0,0,1,occupied).alpha.filter((v,i)=>i%4===3);
  return {error,detached,bad:C.validStage(bad),moved:C.validStage(moved),depth:Array.from(depth)};
 });
 assert.ok(checks.error<1e-6);assert.equal(checks.detached,true);
 assert.equal(checks.bad,false);assert.equal(checks.moved,false);
 assert.deepEqual(checks.depth,[0,0,255],'terrain and nearer actor occlude independently');
 await p.click('#desk-more');await press('new-document');await press('begin-2d');
 await p.waitForFunction(()=>A.s.background.kind!=='scene');
 assert.equal(await p.evaluate(()=>A.step),'templates');
 console.log('Scene OK · player, mob, block, crystal · history · camera · quality · ZIP cancel · depth · 3D PNG = 2D = .athumb');
});
