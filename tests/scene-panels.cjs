'use strict';
const path=require('node:path'),fs=require('node:fs/promises'),ui=require('./workspace-controls.cjs');
require('./editor-page.cjs')(async({p,open,shot,assert})=>{
 const press=name=>p.locator('[data-action="'+name+'"]:visible').first().click();
 const ready=()=>p.waitForFunction(()=>{window.f=A.space;return !!f?.frame?.pic&&!f.loading&&f.presented===f.seq&&f.frame.pic.width===f.quality.width(false)});
 await open('');
 await press('begin-3d');await p.click('[data-action=choose-world][data-val=orchard]');await ready();
 assert(await p.locator('[data-panel-image]').isVisible());
 const seed=await p.evaluate(()=>A.space.stands.length);
 const act=what=>p.evaluate(async what=>{
  const d=A.space,v=document.querySelector('#worldview'),r=v.getBoundingClientRect();
  const sheet=C.canvas(160,60),g=sheet.getContext('2d');
  g.fillStyle='#8593df';g.fillRect(0,0,160,60);
  const files=new DataTransfer();files.items.add(new File([await new Promise(done=>sheet.toBlob(done))],'card.png',{type:'image/png'}));
  v.focus();
  if(what==='drop'){
   const hit=C.sceneSupport(d.frame.pic,d.frame.cam,d.data,345,565,1.84,false);
   v.dispatchEvent(new DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer:files,clientX:r.left+r.width*345/1280,clientY:r.top+r.height*565/720}));
   return hit?.at;
  }
  v.dispatchEvent(new ClipboardEvent('paste',{bubbles:true,cancelable:true,clipboardData:files}));
 },what);
 const placed=n=>p.waitForFunction(n=>A.space.stands.length===n,n);
 for(const action of ['drop','paste']){
  const spot=await act(action);await placed(seed+1);await ready();
  const [kind,position]=await p.evaluate(()=>[A.space.draft.labels.at(-1).id,A.space.stands.at(-1).at]);
  assert.equal(kind,'file');
  if(action==='drop'){assert(spot);assert(spot.every((v,i)=>Math.abs(v-position[i])<1))}
  await p.keyboard.press('Control+z');await placed(seed);await ready();
 }
 await p.fill('#space-search','大箱子');
 await p.waitForSelector('[data-add=gui-double]');
 await p.fill('#space-search','');
 await p.click('[data-shelf="item"]');await p.click('[data-panel-picker]');await shot(p,'ui-picker');
 await p.click('[data-add=gui-double]');await p.waitForSelector('#stand-gui');await p.click('#place-right');await ready();
 await shot(p,'ui-added');
 const slot=()=>p.evaluate(()=>f.draft.labels.at(-1).gui.slots[0]?.resource);
 const original=await slot();
 assert.notEqual(original,'item/golden_apple');
 assert.equal(await p.evaluate(()=>f.stands.length),2);
 assert.deepEqual(await p.evaluate(()=>{
  const panel=f.draft.labels.at(-1),stand=f.stands.at(-1);
  const model=C.navigationModel(C.navigationSubject(panel,stand));
  const faces=model.faces.filter(v=>v.panel);
  return [faces.length,faces[0].n.every((n,i)=>Math.abs(n+faces[1].n[i])<1e-6),faces[0].src===faces[1].src];
 }),[2,true,true],'opaque faces share one texture across camera angles');
 await p.click('#stand-gui');await p.click('[data-gslot="0"]');await p.click('[data-gitem="item/golden_apple"]');await p.click('#gui-apply:enabled');
 assert.equal(await slot(),'item/golden_apple');
 await p.keyboard.press('Control+z');await ready();
 assert.equal(await slot(),original,'undo changes contents without moving the screen');
 await p.keyboard.press('Control+Shift+z');await ready();
 assert.equal(await slot(),'item/golden_apple');
 await ready();await shot(p,'ui-edited');
 await p.evaluate(()=>{let a=f.draft.labels.at(-1);a.angle=-12;const s=f.stands.find(v=>v.id===a.uid);s.heading=(s.heading+29)%360;s.tilt=4;f.staging.update()});
 await ready();await shot(p,'ui-tilt');

 const chooser=p.waitForEvent('filechooser');await p.click('[data-panel-image]');
 await (await chooser).setFiles(path.resolve('site/art/ice-rush.webp'));
 await p.waitForFunction(()=>f.draft.labels.at(-1)?.id==='file');await p.click('#place-left');await ready();
 await shot(p,'ui-full');
 assert.deepEqual(await p.evaluate(()=>[f.stands.length,f.hitBoxes.length]),[3,3]);
 await ui.choose(p,'#world-output','1280');
 const save=async kind=>{
  if(kind==='space-save')await p.click('#space-project');
  const [download]=await Promise.all([p.waitForEvent('download'),press(kind)]);
  return fs.readFile(await download.path());
 };
 const project=JSON.parse(await save('space-save'));
 const {view}=project.project.background;
 assert.equal(view.workspace,'3d');assert.equal(view.stage.length,3);
 assert.equal(view.stage.every(s=>s.brightness.length===2),true);
 assert.equal(Object.keys(project.files).length,3);
 const layout=await p.evaluate(async data=>{
  const W=C.workshop;
  const q=await W.copyProject(new File([JSON.stringify(data)],'Workspace.athumb'),'Layout');
  const s=W.decode(W.encode(q.recipe)).data;
  const options={origin:[350,5,110]},where=[377.5,20,149.5];
  const local=C.layoutPlacement(s,where,options);
  const java=C.layoutPlacement(s,where,{...options,place:{dim:'minecraft:overworld'}});
  const project=packet=>packet.stands.map(p=>C.projectPoint(
    {...C.orbitCamera(packet.opt),java:packet===java},p.at.map((n,i)=>n-options.origin[i])));
  const a=project(local),b=project(java);
  const screen=local.labels.find(d=>d.id==='file'),proxy=C.navigationSubject(screen,local.stands.find(p=>p.id===screen.uid));
  const m=C.floatPlanes.panelTile(proxy.sheet);
  const sample=await C.loadBackdrop(s);
  return [local.stands.length,java.stands.length,a.every((v,i)=>Math.hypot(v.x-b[i].x,v.y-b[i].y)<1e-6),
   !!sample&&sample.width>600,Math.abs(m.aspect-screen.placeholder.w/screen.placeholder.h)<1e-9,
   C.imageReferences(s).size,!!s.background.view];
 },project);
 assert.deepEqual(layout,[3,3,true,true,true,0,false]);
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
 assert.deepEqual(parity,[[0,0,3],[0,0,3]],'3D PNG equals 2D and reopened project');

 await press('space');await ready();
 const fixed=await p.evaluate(()=>structuredClone(f.stands));
 const b=await p.locator('#worldview').boundingBox();
 await p.mouse.move(b.x+b.width*.5,b.y+b.height*.55);await p.mouse.down({button:'right'});
 await p.mouse.move(b.x+b.width*.53,b.y+b.height*.52,{steps:5});await p.mouse.up({button:'right'});await ready();
 assert.deepEqual(await p.evaluate(()=>f.stands),fixed,'orbit does not displace screens');
 assert.equal(await p.evaluate(()=>f.draft.labels.find(d=>d.gui).gui.slots[0].resource),'item/golden_apple');
 console.log('PASS floating GUI and image in world · hands · inventory · history · PNG = 2D = reopened · fixed world anchors');
});
