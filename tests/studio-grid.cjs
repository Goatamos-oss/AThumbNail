'use strict';
const fs=require('node:fs/promises');
const ui=require('./workspace-controls.cjs');
require('./editor-page.cjs')(async({p,open,shot,assert})=>{
 const press=k=>p.locator('[data-action="'+k+'"]:visible').first().click();
 const ready=async()=>p.waitForFunction(()=>{
  window.f=A.space;return !!f?.frame?.pic&&!f.loading&&!f.peopleRAF&&f.presented===f.seq&&f.frame.pic.width===f.quality.width(false);
 });
 const field=k=>p.locator('input[type=number][data-camera="stand-'+k+'"]');
 const type=async(k,v)=>{
  const el=field(k);await el.fill(String(v));await el.press('Tab');
 };
 const state=()=>p.evaluate(()=>{
  const a=f.draft.labels.find(l=>l.id==='atlas-model'),s=f.stands.find(s=>s.id===a.uid);
  return JSON.parse(JSON.stringify({tilt:s.tilt??0,heading:s.heading,roll:a.modelRoll,at:s.at,bones:a.cuboids.rig?.bones,points:a.cuboids.rig&&C.modelFrames(a.cuboids.rig).map(b=>b.point)}));
 });
 p.on('pageerror',e=>console.error(e.stack));
 await open('');
 await press('begin-3d');await shot(p,'grid-menu');await p.click('[data-action="choose-world"][data-val="pose-grid"]');
 await p.waitForFunction(()=>A.space?.stands.length&&A.space.frame?.cam.distance<10);
 await ready();
 await shot(p,'grid-steve');
 const rect=await p.locator('#worldview').boundingBox();
 const limb=p.locator('.direct-tools:visible select');
 assert.equal(await limb.inputValue(),'head');
 await p.keyboard.press('Escape');
 await p.waitForSelector('.direct-tools:visible',{state:'hidden'});
 await p.mouse.click(rect.x+.395*rect.width,rect.y+.42*rect.height);
 assert.equal(await limb.inputValue(),'ra');
 const elbow=await p.locator('.direct-pose [data-hinge=ra]').boundingBox();
 await p.mouse.move(elbow.x+elbow.width/2,elbow.y+elbow.height/2);
 await p.mouse.down();await p.mouse.move(elbow.x+39,elbow.y+3,{steps:5});await p.mouse.up();
 assert.equal(await limb.inputValue(),'ra-flex');
 assert.ok(await p.evaluate(()=>f.draft.actors[0].flex.ra>=30));
 await shot(p,'grid-elbow');
 await p.keyboard.press('Escape');await p.keyboard.press('Delete');
 await p.waitForFunction(()=>!f.stands.length);
 await p.evaluate(()=>f.staging.addLayer(C.labelLayer('mob-fox')));
 await p.mouse.click(rect.x+rect.width*.5,rect.y+rect.height*.9);
 await p.waitForFunction(()=>f.hitBoxes.some(b=>b.uid===f.draft.labels[0]?.uid));
 const nose=await p.evaluate(()=>{
  const a=f.draft.labels[0],s=f.stands[0],cam=f.frame.cam;
  const box=f.hitBoxes.find(b=>b.uid===a.uid);
  const x=box.x;
  for(let y=box.y+.32*box.h;y>box.y-.4*box.h;y-=5){
   if(C.pickAt(f.hitBoxes,x,y)?.uid===a.uid&&C.pickModelBone(a,s,cam,f.data.origin,[x,y])==='head')return [x,y];
  }
 });
 assert.ok(nose);
 await p.mouse.click(rect.x+nose[0]*rect.width/1280,rect.y+nose[1]*rect.height/720);
 assert.equal(await limb.inputValue(),'head');
 const r=await p.locator('.direct-pose:not([hidden]) [data-joint-tip=head]').boundingBox();
 await p.mouse.move(r.x+r.width/2,r.y+r.height/2);await p.mouse.down();
 await p.mouse.move(r.x+23,r.y+9,{steps:4});await p.mouse.up();
 assert.ok(await p.evaluate(()=>f.draft.labels[0].mobBones?.head.some(Boolean)));
 await shot(p,'grid-fox-drag');
 await p.keyboard.press('Escape');await p.keyboard.press('Delete');
 await p.waitForFunction(()=>!f.stands.length);
 await require('./model-robot.cjs')(p);
 const b=await p.locator('#worldview').boundingBox();
 await p.mouse.click(b.x+b.width*.5,b.y+b.height*.9);
 await p.waitForSelector('#model-zero',{timeout:4500});
 await type('scale',170);await type('heading',216);await ready();
 await p.waitForFunction(()=>f.hitBoxes.some(b=>b.uid===f.draft.labels[0].uid&&b.poseView?.yaw===0));
 await shot(p,'grid-imported');
 const taps=await p.evaluate(()=>{
  const a=f.draft.labels.find(l=>l.id==='atlas-model'),s=f.stands.find(s=>s.id===a.uid),cam=f.frame.cam;
  const rig=a.cuboids.rig,basis=C.stageBasis(s,cam.java);
  return [2,4,3,6,0].map(i=>{
   const [low,high]=a.cuboids.blocks[i],mid=low.map((n,j)=>(n+high[j])/2-[8,8+rig.base,8][j]);
   const point=s.at.map((v,j)=>v-f.data.origin[j]+(j===1?s.raise:0)+mid.reduce((q,n,k)=>q+n*basis[k][j],0)*s.height/32);
   const {x,y}=C.projectPoint(cam,point),index=C.pickModelBone(a,s,cam,f.data.origin,[x,y]);
   return {x,y,index,goal:rig.boxes[i],hit:C.pickAt(f.hitBoxes,x,y)?.uid===a.uid};
  });
 });
 const base=await state();
 for(const t of taps){assert.equal(t.index,t.goal);assert.ok(t.hit)}
 for(const {x,y,goal} of taps){
  await p.mouse.click(b.x+x*b.width/1280,b.y+y*b.height/720);
  assert.equal(+(await p.locator('.model-joint[aria-pressed=true]').getAttribute('data-joint',{timeout:2000})),goal);
  if(goal===1)await shot(p,'grid-tap');
 }
 assert.deepEqual(await state(),base);
 await p.mouse.click(b.x+taps[0].x*b.width/1280,b.y+taps[0].y*b.height/720);
 const studioReady=()=>p.waitForSelector('#rig-canvas[data-ready=yes]',{timeout:8000});
 const openStudio=async()=>{await p.click('#stand-pose');await studioReady()};
 assert.ok((await p.textContent('.stand-object #stand-pose')).includes('3D'));
 const entry=p.locator('.stand-object #stand-pose');
 await p.locator('.space-inspector').first().evaluate(el=>el.scrollTop=el.scrollHeight);
 assert.ok(await entry.evaluate(el=>{
  const b=el.getBoundingClientRect();
  return el.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2));
 }),'pose command should remain accessible after scrolling');
 await openStudio();
 assert.equal(await p.locator('#rig-bone').textContent(),base.bones[taps[0].goal].name);
 await p.click('[data-rig=front]');await studioReady();
 const preview=()=>p.evaluate(()=>document.querySelector('#rig-canvas').toDataURL());
 const v=await p.locator('#rig-canvas').boundingBox();
 await p.mouse.click(v.x+v.width*.5,v.y+v.height*.22);
 assert.equal(await p.locator('#rig-bone').textContent(),'头颈');
 await p.mouse.click(v.x+v.width*.645,v.y+v.height*.72);
 assert.equal(await p.locator('#rig-bone').textContent(),'手爪');
 const beforePreview=await preview();
 await p.click('#rig-editor [data-joint="1"]');
 await p.click('[data-rig=translate]');await p.fill('#rig-deg-0','1.5');await p.keyboard.press('Tab');await studioReady();
 await p.click('[data-rig=rotate]');await p.click('#rig-editor [data-joint="2"]');
 await p.fill('#rig-deg-2','-62');await p.keyboard.press('Tab');await studioReady();
 assert.notEqual(await preview(),beforePreview);
 assert.deepEqual(await state(),base);
 await p.fill('#rig-name','挥手');await p.click('[data-rig=save]');
 await shot(p,'grid-model-studio');
 await p.click('[data-rig=undo]');await studioReady();
 assert.equal(await p.inputValue('#rig-deg-2'),'0');
 await p.click('[data-rig=redo]');await studioReady();
 assert.equal(await p.inputValue('#rig-deg-2'),'-62');
 await p.keyboard.press('Escape');await p.waitForSelector('#rig-editor',{state:'hidden'});
 assert.deepEqual(await state(),base);
 await openStudio();await p.selectOption('#rig-presets',{label:'挥手'});await studioReady();
 await p.click('#rig-apply');await ready();
 const shifted=await state();
 assert.deepEqual(shifted.bones[1].offset,[1.5,0,0]);
 assert.deepEqual(shifted.at,base.at);
 assert.deepEqual(shifted.points[2].map((v,i)=>+(v-base.points[2][i]).toFixed(4)),[1.5,0,0]);
 assert.equal(await p.evaluate(()=>f.draft.labels.find(l=>l.id==='atlas-model').cuboids.rig.bones[2].angles[2]),-62);
 await p.keyboard.press('Control+z');await ready();
 assert.deepEqual(await state(),base);
 await p.mouse.click(b.x+taps[0].x*b.width/1280,b.y+taps[0].y*b.height/720);
 // The folded claw sits inside the torso. Its projected centre must
 // hit the opaque torso until the arm is swung back out.
 await type('bone-z',53);await ready();
 const clawPoint=()=>p.evaluate(()=>{
  const a=f.draft.labels.find(l=>l.id==='atlas-model'),s=f.stands.find(s=>s.id===a.uid),cam=f.frame.cam;
  const rig=a.cuboids.rig,basis=C.stageBasis(s,cam.java);
  const mid=C.modelFrames(rig)[2].transform([13.05,3.8,8]).map((n,j)=>n-[8,8+rig.base,8][j]);
  const point=s.at.map((v,j)=>v-f.data.origin[j]+(j===1?s.raise:0)+mid.reduce((q,n,k)=>q+n*basis[k][j],0)*s.height/32);
  const {x,y}=C.projectPoint(cam,point);return [x,y];
 });
 const folded=await clawPoint();
 await p.mouse.click(b.x+folded[0]*b.width/1280,b.y+folded[1]*b.height/720);
 assert.equal(await p.locator('.model-joint[aria-pressed=true]').getAttribute('data-joint'),'0');
 await p.click('.model-joint[data-joint="1"]');
 await type('bone-z',-53);await ready();
 const arm=await state();
 assert.equal(arm.bones[1].angles[2],-53);
 await shot(p,'grid-bent');
 const claw=await clawPoint();
 await p.mouse.click(b.x+claw[0]*b.width/1280,b.y+claw[1]*b.height/720);
 assert.equal(await p.locator('.model-joint[aria-pressed=true]').getAttribute('data-joint'),'2');
 await shot(p,'grid-claw');
 await ui.choose(p,'#world-output','1280');
 const save=async kind=>{
  if(kind==='space-save')await p.click('#space-project');
  const [download]=await Promise.all([p.waitForEvent('download'),press(kind)]);
  return fs.readFile(await download.path());
 };
 const doc=JSON.parse(await save('space-save'));
 const png=await save('save-view');assert.equal(png.readUInt32BE(16),1280);
 const back=await p.evaluate(async data=>{
  const s=window.restored=await C.restore(data);C.validateScene(s);
  const label=s.labels.find(l=>l.id==='atlas-model'),stand=s.background.view.stage.find(p=>p.id===label.uid);
  if(s.background.scene!=='pose-grid')throw Error('Studio not restored');return {bones:label.cuboids.rig.bones,angles:[stand.tilt,stand.heading,label.modelRoll]};
 },doc);
 assert.deepEqual(back.bones,arm.bones);assert.deepEqual(back.angles,[0,216,0]);
 const identical=await p.evaluate(async encoded=>{
  const img=new Image();img.src='data:image/png;base64,'+encoded;await img.decode();
  const cv=C.canvas(1280,720);C.drawCover(cv,restored,C.images.get(restored.background.file),1280);
  const a=C.readPixels(img).p,b=C.readPixels(cv).p;return a.every((v,i)=>v===b[i]);
 },png.toString('base64'));
 assert.ok(identical,'Saved PNG equals render of re-opened project');
 if(process.env.ATH_QA_DIR){
  const dir=process.env.ATH_QA_DIR;
  await fs.writeFile(dir+'/grid-render.png',png);
  await fs.writeFile(dir+'/grid-check.athumb',JSON.stringify(doc));
  await fs.writeFile(dir+'/grid-check.bbmodel',await p.evaluate(()=>rawModel));
 }
 console.log('PASS studio grid, player surface and elbow, rig taps, transformed child, project and PNG');
});
