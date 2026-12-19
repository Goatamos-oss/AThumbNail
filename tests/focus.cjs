'use strict';
const ui=require('./workspace-controls.cjs');
const fs=require('node:fs/promises');
require('./editor-page.cjs')(async({p,open,assert,shot})=>{
 const click=k=>p.locator('[data-action="'+k+'"]:visible').first().click();
 await open('');
 const samples=await p.evaluate(async()=>{
  const w=801,h=451,map={width:w,height:h,depth:new Float32Array(w*h).fill(40)};
  const b={...C.backdropDefaults(),liveDepth:map};
  const g=C.canvas(w,h).getContext('2d',{willReadFrequently:true});
  const q=g.createImageData(w,h);
  const A={focus:1,owner:new Uint8Array(w*h),z:new Float32Array(w*h)};
  for(let i=0;i<w*h;i++){
   const x=i%w,y=Math.floor(i/w),hero=x>=290&&x<500&&y>80&&y<400;
   if(hero){A.owner[i]=1;A.z[i]=2}
   q.data.set([hero?255:0,(x+y)%2*255,hero?0:189,255],i*4);
  }
  const r=[];
  for(const speed of [false,true]){
   g.putImageData(q,0,0);C.focusPass(g,w,h,b,{amount:98,z:6},A,speed);
   const pixels=g.getImageData(0,0,w,h).data;
   let changed=0,bleed=0,sharp=0;
   for(let i=0;i<w*h;i++){
    const n=i*4,j=pixels[n+1]!==q.data[n+1];
    if(A.owner[i])sharp+=+j;else{changed+=+j;bleed+=pixels[n]}
   }
   r.push([sharp,bleed,changed>280000]);
  }
  const m=C.makeVolume(6,6,7),data={world:m.data,origin:[210000,0,-660000]};
  m.box(0,4,0,3,1,6,'mc:stone');await C.prepareVolume(data.world);
  const p={id:'hero',dim:'local',height:1.8,at:[210001.5,1,-659998.5]},l={style:'studio',sun:[0,1,0],shadow:1};
  const day=C.standSun(data,p,l),direct=C.standSun(data,{...p,at:[210004.5,1,-659998.5]},l);
  const v={stage:[p],origin:data.origin,dimension:'local',cam:{pos:[1,2,-2],shift:[640,360],f:780,yaw:0,pitch:5}};
  const pack={kind:'iris',options:{DOF:1,DOF_STRENGTH:1,DOF_FAR_BLUR_ONLY:1},profiles:[],amount:100};
  const plan=C.focusPlan(v,pack);
  return {r,day,direct,pack:[plan.id,plan.amount,plan.far,C.captureZ({...v,stage:[]},pack),C.focusPlan({...v,focus:C.newFocus({mode:'off'})},pack)]};
 });
 assert.deepEqual(samples.r,[[0,0,true],[0,0,true]],'odd size, sharp subject and no colour bleed in motion and at rest');
 assert.deepEqual([samples.day,samples.direct],[0,1]);
 assert.deepEqual(samples.pack,['hero',44,true,true,null]);
 await click('begin-3d');await p.click('[data-action="choose-world"][data-val="orchard"]');
 const ready=()=>p.waitForFunction(()=>{window.f=A.space;return f&&f.presented===f.seq&&f.frame?.pic?.width===f.quality.width(false)});
 await p.waitForFunction(()=>A.space?.stands.length===1&&A.space.frame?.cam.distance<10);await ready();
 const pt=async(u,v)=>{
  const box=await p.locator('#worldview').boundingBox();
  await p.mouse.click(box.x+u*box.width,box.y+v*box.height);
 };
 const plan=()=>p.evaluate(()=>C.focusPlan({cam:f.frame.cam,stage:f.stands,origin:f.data.origin,dimension:'local',focus:f.focus},null));
 await p.click('#space-dof');await p.keyboard.press('Escape');
 assert.deepEqual(await p.evaluate(()=>[f.picking,!!A.space,f.pane]),[false,true,'camera']);
 await p.click('#space-dof');await pt(.5,.34);
 assert.equal(await p.inputValue('#focus-mode'),'subject');assert.equal((await plan()).id,'hero');
 assert.equal(await p.locator('#focus-point').isVisible(),true);
 const old=await plan();
 await p.locator('[data-camera="distance"][type="range"]').press('ArrowRight');
 await p.waitForTimeout(340);await ready();assert((await plan()).z>old.z+.5);
 await p.click('#focus-pick');await pt(.69,.76);
 assert.equal(await p.inputValue('#focus-mode'),'point');
 const ground=await p.evaluate(()=>f.focus.at);
 await p.keyboard.press('Control+z');await ready();assert.equal(await p.inputValue('#focus-mode'),'subject');
 await p.keyboard.press('Control+y');await ready();
 assert.deepEqual(await p.evaluate(()=>f.focus.at),ground);
 await p.selectOption('#focus-mode','manual');
 await p.locator('[data-camera="focus-amount"][type="range"]').press('ArrowRight');
 assert.equal(await p.evaluate(()=>f.focus.amount),43);
 await p.selectOption('#focus-mode','subject');await ready();await shot(p,'dof-follow');
 await ui.choose(p,'#world-output','1280');
 const save=async name=>{
  if(name==='space-save')await p.click('#space-project');
  const [d]=await Promise.all([p.waitForEvent('download'),click(name)]);
  return fs.readFile(await d.path());
 };
 const project=JSON.parse(await save('space-save')),png=await save('save-view');
 assert.equal(project.project.background.view.focus.id,'hero');assert(project.project.background.depthFile);
 await p.click('#accept-view');await p.waitForFunction(()=>!A.space&&A.s.background.kind==='scene'&&document.getElementById('busy').hidden);
 const counts=await p.evaluate(async({data,render})=>{
  const image=new Image();image.src='data:image/png;base64,'+render;await image.decode();
  const original=C.readPixels(image).p;
  const diff=s=>{
   C.validateScene(s);const after=C.readPixels(C.exportCanvas(s,C.images.get(s.background.file),1280)).p;
   let count=0;for(let i=0;i<after.length;i++)if(original[i]!==after[i])count++;
   return count;
  };
  const copy=await C.restore(data);
  const result=[diff(A.s),diff(copy)];
  const v=copy.background.view;
  v.focus=C.newFocus({mode:'off'});result.push(diff(copy)>50000);
  v.origin[0]+=280000;v.light.atmosphere.origin[0]+=280000;
  v.focus=C.newFocus({mode:'point',at:[280000,2,5],dim:'local'});
  C.validateScene(copy);
  v.focus.at[0]=Infinity;
  try{C.validateScene(copy);result.push(false)}catch{result.push(true)}
  return result;
 },{data:project,render:png.toString('base64')});
 assert.deepEqual(counts,[0,0,true,true]);
 await click('space');await ready();
 assert.equal(await p.evaluate(()=>f.focus.id),'hero');
 await p.click('[data-action="finder-pane"][data-val="stage"]');await p.click('#stand-detach');
 await p.click('#space-dof');await pt(.62,.79);
 assert.equal(await p.inputValue('#focus-mode'),'point');
 const empty=JSON.parse(await save('space-save'));
 assert.equal(empty.project.background.view.stage.length,0);
 assert(empty.files[empty.project.background.depthFile],'terrain-only projects retain depth');
 console.log('PASS focus, odd sizes, zero subject bleed, canopy, track + pick, camera travel, undo, bounds and pixel-identical PNG, 2D and saved projects');
});
