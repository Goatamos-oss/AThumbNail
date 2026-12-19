'use strict';
const ui=require('./workspace-controls.cjs');
// Use the real ZIP and project pickers, the on-canvas hit test and exported
// frame. A support height alone does not prove that the saved feet agree.
const fs=require('node:fs/promises');
const study=require('../tools/block-study.cjs');
require('./editor-page.cjs')(async({p,open,assert,shot})=>{
 const zip={name:'block-study.zip',mimeType:'application/zip',buffer:Buffer.from(study())};
 const press=action=>p.locator('[data-action="'+action+'"]:visible').first().click();
 const choose=async(action,file)=>{
  const [picker]=await Promise.all([p.waitForEvent('filechooser'),p.evaluate(a=>A.run(a),action)]);
  await picker.setFiles(file);
 };
 const save=async action=>{
  if(action==='space-save')await p.click('#space-project');
  const [file]=await Promise.all([p.waitForEvent('download'),press(action)]);
  return fs.readFile(await file.path());
 };
 const ready=()=>p.waitForFunction(()=>{
  const f=A.space;
  return !!f?.frame?.pic&&!f.loading&&f.presented===f.seq&&f.frame.pic.width===f.quality.width(false);
 });
 const positions=()=>p.evaluate(()=>A.space.stands.map(s=>s.at));
 const expected=[[69.5,65.5,62.5],[64.5,66,62.5],[59.5,66,62.5]];
 await open('');
 await press('begin-3d');await p.click('[data-action="choose-world"][data-val="zip"]');
 await p.waitForSelector('#world-load-size');
 await p.evaluate(()=>C.vanilla.prepareModels(C.pack.version));
 await choose('world-file',zip);await ready();
 const clicks=await p.evaluate(rows=>{
  const f=A.space;
  return rows.map(at=>{
   const pt=C.projectPoint(f.frame.cam,at.map((v,i)=>v-f.data.origin[i]));
   return [pt.x/1280,pt.y/720];
  });
 },expected);
 for(const [i,[x,y]] of clicks.entries()){
  await p.click(i===0?'#stand-new':'#stand-copy');
  const b=await p.locator('#worldview').boundingBox();
  await p.mouse.click(b.x+b.width*x,b.y+b.height*y);await ready();
  assert.deepEqual(await positions(),expected.slice(0,i+1));
 }
 await ui.choose(p,'#world-output','1280');
 const project=await save('space-save'),png=await save('save-view');
 const {view}=JSON.parse(project).project.background;
 assert.equal(view.workspace,'3d');assert.deepEqual(view.stage.map(p=>p.at),expected);
 assert.equal(png.readUInt32BE(16),1280);
 await p.click('#accept-view');
 await p.waitForFunction(()=>!A.space&&A.s.background.kind==='world'&&document.getElementById('busy').hidden);
 const parity=()=>p.evaluate(async image=>{
  const img=new Image();img.src='data:image/png;base64,'+image;await img.decode();
  const a=C.readPixels(img).p,b=C.readPixels(C.exportCanvas(A.s,A.background,1280)).p;
  return a.length===b.length&&a.every((v,i)=>v===b[i]);
 },png.toString('base64'));
 assert.ok(await parity(),'3D and 2D must agree about occlusion at the shoes');
 await open('F001');
 await choose('open-project',{name:'slabs.athumb',mimeType:'application/json',buffer:project});
 await p.waitForFunction(()=>A.s.background.kind==='world'&&A.s.actors.length===3&&document.getElementById('busy').hidden);
 assert.ok(await parity(),'Opening the project changed a pixel');
 await p.evaluate(()=>A.run('reframe'));await p.waitForSelector('#world-load-size');
 await choose('world-file',zip);await ready();
 assert.deepEqual(await positions(),expected);
 assert.deepEqual(await p.evaluate(()=>A.space.frame.cam),view.cam);
 assert.ok(png.equals(await save('save-view')),'Reconnect changed the rendered PNG');
 await p.evaluate(()=>A.run('turn-lens',10));await ready();
 await p.waitForFunction(()=>A.space.frame.cam.yaw!==0);
 assert.deepEqual(await positions(),expected);
 await shot(p,'slab-actors-turned');
 console.log('PASS lower, upper and double slab clicks, three actors, 3D/2D parity, project, reconnect and turn');
});
