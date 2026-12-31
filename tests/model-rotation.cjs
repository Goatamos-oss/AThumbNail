'use strict';
const fs=require('node:fs/promises');
const ui=require('./workspace-controls.cjs');
require('./editor-page.cjs')(async({p,open,shot,assert})=>{
 const press=k=>p.locator('[data-action="'+k+'"]:visible').first().click();
 const ready=async()=>p.waitForFunction(()=>{
  window.f=A.space;return !!f?.frame?.pic&&!f.loading&&f.presented===f.seq&&f.frame.pic.width===f.quality.width(false);
 });
 const field=k=>p.locator('input[type=number][data-camera="stand-'+k+'"]');
 const type=async(k,v)=>{
  const el=field(k);await el.fill(String(v));await el.press('Tab');
 };
 const state=()=>p.evaluate(()=>{
  const a=f.draft.labels.find(l=>l.id==='atlas-model'),s=f.stands.find(s=>s.id===a.uid);
  return JSON.parse(JSON.stringify({tilt:s.tilt,heading:s.heading,roll:a.modelRoll,at:s.at,bones:a.cuboids.rig?.bones,points:a.cuboids.rig&&C.modelFrames(a.cuboids.rig).map(b=>b.point)}));
 });
 p.on('pageerror',e=>console.error(e.stack));
 await open('');
 await press('begin-3d');await p.click('[data-action="choose-world"][data-val="orchard"]');
 await p.waitForFunction(()=>A.space?.stands.length&&A.space.frame?.cam.distance<10);
 await ready();
 await p.evaluate(async()=>{
  const pic=C.canvas(16,16),ctx=pic.getContext('2d');
  ['#3fa8ad','#fcad48','#303868','#ffe39e'].forEach((color,i)=>{ctx.fillStyle=color;ctx.fillRect(0,i*4,16,4)});
  const cube=(uuid,from,to,c)=>({uuid,from,to,origin:from,
   faces:Object.fromEntries(['north','south','east','west','up','down'].map(k=>[k,{texture:0,uv:[0,c*4,16,c*4+4]}]))});
  const elements=[
   cube('body',[-4,4,-3],[4,13,3],0),cube('foot',[-6,0,-4],[6,4,4],2),
   cube('head',[-4,13,-4],[4,19,4],1),cube('visor',[-3,15,-4.4],[3,17,4.4],2),
   cube('upper',[4,7,-2],[8,13,2],1),cube('claw',[4,2,-2],[8,7,2],3),
   cube('other',[-8,5,-2],[-4,13,2],1)];
  window.rawModel=JSON.stringify({meta:{format_version:'4.9'},resolution:{width:16,height:16},
   textures:[{uuid:'tex',id:'0',source:pic.toDataURL(),name:'metal.png'}],elements,
   outliner:[{uuid:'trunk',name:'躯干',origin:[0,0,0],children:['body','foot',
    {uuid:'s',name:'右肩',origin:[6,12,0],children:['upper',{uuid:'w',name:'手爪',origin:[6,7,0],children:['claw']}]},
    {uuid:'neck',name:'头颈',origin:[0,13,0],children:['head','visor']},
    {uuid:'l',name:'左肩',origin:[-6,12,0],children:['other']}]}]});
  const pack=await C.readBlockbench(new File([rawModel],'robot.bbmodel'));
  const asset=C.blockbenchAsset(pack),file=await C.registerImage(asset.image.toDataURL(),'item');
  const a=C.labelLayer('atlas-model',{file,cuboids:asset.cuboids,name:'巡逻机器人',modelYaw:0,modelPitch:0});
  f.staging.addLayer(a);
 });
 const b=await p.locator('#worldview').boundingBox();
 await p.mouse.click(b.x+b.width*.86,b.y+b.height*.79);
 await ready();await shot(p,'model-stand');
 await p.waitForSelector('#model-zero',{timeout:4500});
 await type('scale',147);
 await p.click('#model-zero');
 const base=await state();assert.equal(base.bones.length,5);
 const vertexData=async()=>p.evaluate(()=>{
  window.cast??=C.navigationCast(f);
  const plan=cast.plan(f.frame.cam,f.frame.light,f.frame.lamp);
  if(!plan)throw Error('No preview mesh');
  const same=window.vertices===plan.data.vertices;
  window.vertices=plan.data.vertices;
  return {same,count:vertices.length};
 });
 const initial=await vertexData();assert.ok(initial.count>0);
 await type('pitch',7);await type('heading',-11);await type('model-roll',35);
 await ready();
 const pose=await state();assert.deepEqual([pose.tilt,pose.heading,pose.roll],[7,349,-35]);
 assert.deepEqual(pose.at,base.at);
 await shot(p,'model-xyz');
 assert.equal((await vertexData()).same,true,'reuse model mesh for XYZ rotation');
 const ring=await p.evaluate(()=>{
  const canvas=document.querySelector('#stand-markers'),ctx=canvas.getContext('2d');
  const {width:w,height:h}=canvas,{data}=ctx.getImageData(0,0,w,h),rect=canvas.getBoundingClientRect();
  // Collect blue arc pixels. Prefer a point well away from the two other axes.
  for(let k=0;k<data.length;k+=4)if(Math.abs(data[k]-117)<6&&Math.abs(data[k+1]-172)<6&&data[k+2]>244&&data[k+3]>200)
    return [rect.x+(k/4%w+.5)/w*rect.width,rect.y+(Math.floor(k/4/w)+.5)/h*rect.height];
 });
 assert.ok(ring);await p.mouse.move(...ring);await p.mouse.down();
 await p.mouse.move(ring[0]+25,ring[1]+10,{steps:5});await p.mouse.up();
 const turned=await state();assert.notEqual(turned.roll,pose.roll);
 assert.deepEqual(turned.at,pose.at);
 await p.keyboard.press('Control+z');await ready();assert.deepEqual(await state(),pose);
 await p.keyboard.press('p');
 await p.waitForSelector('#bone-filter',{timeout:2200});
 await p.keyboard.press('Escape');
 await p.waitForSelector('#bone-filter',{state:'detached',timeout:2200});
 await p.click('[data-stage-tool=pose]');await p.fill('#bone-filter','肩');
 assert.equal(await p.locator('.model-joint:visible').count(),2);
 await p.click('.model-joint[data-joint="1"]');
 await type('bone-x',45);
 await type('bone-z',66);
 await ready();
 const arm=await state();
 assert.deepEqual(arm.bones[1].angles,[45,0,66]);assert.notDeepEqual(arm.points[2],base.points[2]);
 for(const n of [0,1,3,4])assert.deepEqual(arm.points[n],base.points[n]);
 await shot(p,'model-bone');assert.equal((await vertexData()).same,false,'arm changes the pose mesh');
 const box=await field('bone-y').boundingBox();
 await p.mouse.move(box.x+14,box.y+11);await p.mouse.down();await p.mouse.move(box.x+44,box.y+11,{steps:4});
 assert.equal((await state()).bones[1].angles[1],30);
 await p.keyboard.press('Escape');await p.mouse.up();
 assert.deepEqual(await state(),arm);
 await p.click('#model-zero');assert.deepEqual((await state()).bones,base.bones);
 await p.keyboard.press('Control+z');await ready();assert.deepEqual(await state(),arm);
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
  return {bones:label.cuboids.rig.bones,angles:[stand.tilt,stand.heading,label.modelRoll]};
 },doc);
 assert.deepEqual(back.bones,arm.bones);assert.deepEqual(back.angles,[7,349,-35]);
 const identical=await p.evaluate(async encoded=>{
  const img=new Image();img.src='data:image/png;base64,'+encoded;await img.decode();
  const cv=C.canvas(1280,720);C.drawCover(cv,restored,C.images.get(restored.background.file),1280);
  const a=C.readPixels(img).p,b=C.readPixels(cv).p;return a.every((v,i)=>v===b[i]);
 },png.toString('base64'));
 assert.ok(identical,'Saved PNG equals render of re-opened project');
 if(process.env.ATH_QA_DIR){
  const dir=process.env.ATH_QA_DIR;
  await fs.writeFile(dir+'/model-render.png',png);
  await fs.writeFile(dir+'/model-check.athumb',JSON.stringify(doc));
  await fs.writeFile(dir+'/model-check.bbmodel',await p.evaluate(()=>rawModel));
 }
 const flat=await p.evaluate(()=>{
  const a=f.draft.labels.find(a=>a.id==='atlas-model');
  delete a.cuboids.rig;
  f.staging.choose(a.uid);
  return JSON.stringify(a.cuboids);
 });
 await p.waitForSelector('#model-relink',{timeout:3200});
 const [choose]=await Promise.all([p.waitForEvent('filechooser'),p.click('#model-relink')]);
 await choose.setFiles({name:'robot.bbmodel',mimeType:'application/json',buffer:Buffer.from(await p.evaluate(()=>rawModel))});
 await p.waitForSelector('#bone-filter',{timeout:3200});
 assert.deepEqual((await state()).bones,base.bones);
 assert.equal(await p.evaluate(()=>{
  const {rig,...geometry}=f.draft.labels.find(a=>a.id==='atlas-model').cuboids;
  return JSON.stringify(geometry);
 }),flat);
 console.log('PASS model stand XYZ, bone selection, hierarchy, drag, cancel, undo, project and PNG');
});
