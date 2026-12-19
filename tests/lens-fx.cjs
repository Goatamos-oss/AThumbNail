'use strict';
const ui=require('./workspace-controls.cjs');
const fs=require('node:fs/promises');
require('./editor-page.cjs')(async({p,open,assert,shot})=>{
 p.setDefaultTimeout(65000);
 await open('P001');
 const stats=await p.evaluate(()=>{
  const w=321,h=181,canvas=C.canvas(w,h),g=canvas.getContext('2d',{willReadFrequently:true});
  let darkest=255,clear=0,marked=0,error=0,parallax=0;
  const read=()=>g.getImageData(0,0,w,h).data;
  for(const mode of ['spin','zoom','pan','tilt']){
   for(const [x,y] of [[0,0],[1280,720],[907,193]]){
    g.fillStyle='#fff';g.fillRect(0,0,w,h);
    C.lensPass(g,C.newLensFX({mode,x,y,strength:100,angle:-33,radius:0,feather:0}));
    for(const value of read())darkest=Math.min(value,darkest);
   }
  }
  g.fillStyle='#000';g.fillRect(0,0,w,h);g.fillStyle='#fff';
  for(let x=0;x<w;x+=10)for(let y=0;y<h;y+=10)g.fillRect(x,y,5,5);
  const before=read();
  C.lensPass(g,C.newLensFX({mode:'spin',strength:45,radius:42}));
  const result=read();
  for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++,i+=4)if(result[i]!==before[i]){
   if(Math.hypot(x-w/2,y-h/2)<32)clear++;
   else marked++;
  }
  let cases=0;
  for(const fly of [false,true])for(const java of [false,true])for(const percent of [-80,-47,93,200])for(const angle of [-138,0,43]){
   const opt={at:[.75,-8,134],f:914,angle,elevation:19,bank:12,side:53,shiftY:351,distance:fly?0:7.2,fly};
   const source={...C.orbitCamera(opt),java},old=JSON.stringify(opt);
   const move=C.dollyZoom(opt,5.8,percent),dest={...C.orbitCamera(move.opt),java};
   if(old!==JSON.stringify(opt))throw Error('mutated source camera');
   for(const [x,y] of [[511,314],[724,583],[301,96],[0,720]]){
    const at=C.unprojectPoint(source,x,y,5.8),q=C.projectPoint(dest,at);
    error=Math.max(error,Math.abs(q.x-x),Math.abs(q.y-y),Math.abs(q.forward-move.depth));
    cases++;
   }
   parallax+=Math.abs(C.projectPoint(dest,C.unprojectPoint(source,231,420,26)).x-231);
  }
  const fx=C.newLensFX();
  const bad=[{x:NaN},{scope:'wrong'},{mode:'blur'},{strength:-3},{angle:500},{fringe:Infinity},{y:804},{extra:20}];
  return {darkest,clear,marked,error,parallax,cases,valid:C.validLensFX(fx),invalid:bad.map(item=>C.validLensFX({...fx,...item}))};
 });
 console.log('Lens raster and camera planes',stats);
 assert(stats.darkest>=250,'Mirrored edges must remain opaque');
 assert.equal(stats.clear,0);assert(stats.marked>24000);
 assert(stats.error<1e-8);assert(stats.parallax>1000);assert.equal(stats.cases,192);
 assert(stats.valid&&!stats.invalid.some(Boolean));
 const wait=async()=>{await p.waitForSelector('#lens-apply:enabled');await p.waitForTimeout(200)};
 const apply=async()=>{await wait();await p.click('#lens-apply');await p.waitForSelector('#lens-dialog',{state:'detached'})};
 await ui.tool(p,'#cover-lens');await wait();
 assert.equal(await p.inputValue('#lens-scope'),'background');
 await shot(p,'lens-backdrop');
 const box=await p.locator('#lens-image').boundingBox();
 await p.mouse.move(box.x+box.width*.32,box.y+box.height*.51);
 await p.mouse.down();await p.mouse.move(box.x+box.width*.72,box.y+box.height*.4,{steps:4});await p.mouse.up();
 await p.keyboard.press('ArrowRight');
 const xy=await p.textContent('#lens-xy');assert.match(xy,/X 92\d +Y 28\d/);
 await p.click('[data-blur="pan"]');await p.selectOption('#lens-scope','frame');
 await p.locator('#lens-fringe').press('ArrowRight');
 await p.click('#lens-before');assert.equal(await p.getAttribute('#lens-before','aria-pressed'),'true');
 await p.keyboard.press('Escape');await p.waitForSelector('#lens-dialog',{state:'detached'});
 assert.equal(await p.evaluate(()=>A.s.lensFX),undefined);
 await ui.tool(p,'#cover-lens');await p.selectOption('#lens-scope','scene');
 await p.click('[data-blur="zoom"]');await apply();
 const only=await p.evaluate(()=>{
  const s=A.s,original={...s,lensFX:null};C.validateScene(s);
  const crop=(v,part)=>C.exportCanvas(v,A.background,480,part).toDataURL();
  return ['cover','background','people'].map(part=>crop(s,part)===crop(original,part));
 });
 assert.deepEqual(only,[false,true,true]);
 await p.keyboard.press('Control+z');await p.waitForFunction(()=>!A.s.lensFX);
 await p.keyboard.press('Control+y');await p.waitForFunction(()=>A.s.lensFX?.mode==='zoom');
 await p.evaluate(()=>A.run('new-document'));
 await p.click('[data-action="begin-3d"]');await p.click('[data-action="choose-world"][data-val=orchard]');
 const ready=()=>p.waitForFunction(()=>{window.f=A.space;return f?.stands.length&&!f.loading&&f.frame?.cam.distance<15&&!f.frame.live&&f.presented===f.seq});
 await ready();
 const eye=()=>p.evaluate(()=>[f.opt.f,f.opt.distance,f.opt.at,f.lensFX?.mode||'']);
 const a=await eye();
 await p.click('#space-lens');await wait();await p.click('[data-lens-tab=dolly]');
 await p.click('[data-zoom="95"]');await wait();await shot(p,'lens-dolly');
 await apply();await ready();
 const b=await eye();assert.equal(b[0],a[0]*1.95);assert.equal(b[3],'');
 await p.keyboard.press('Control+z');await ready();assert.deepEqual(await eye(),a);
 await p.keyboard.press('Control+y');await ready();assert.deepEqual(await eye(),b);
 await p.click('#camera-add');await ready();
 await p.click('#camera-fx');await wait();await p.click('[data-blur="tilt"]');
 await p.locator('#lens-fringe').press('ArrowRight');await apply();await ready();
 assert.deepEqual(await eye(),b,'editing remote lens changed working eye');
 assert.equal(await p.evaluate(()=>f.cameras.output().lensFX.mode),'tilt');
 await p.click('#camera-add');await ready();
 const ids=await p.evaluate(()=>f.cameras.list().map(k=>k.id));
 assert.equal(await p.evaluate(()=>f.cameras.output().lensFX),undefined);
 await p.selectOption('#camera-active',ids[0]);await ready();
 assert.equal(await p.evaluate(()=>f.cameras.output().lensFX.mode),'tilt');
 await ui.choose(p,'#world-output','1280');
 const save=async selector=>{
  if(selector.includes('space-save'))await p.click('#space-project');
  const [down]=await Promise.all([p.waitForEvent('download'),p.locator(selector).first().click()]);
  await ready();return fs.readFile(await down.path());
 };
 const project=JSON.parse(await save('[data-action="space-save"]'));
 assert.equal(project.project.lensFX.mode,'tilt');
 assert.equal(project.project.background.view.cameraRig.items[0].lensFX.mode,'tilt');
 const png=await save('#save-view');
 await p.click('#accept-view');await p.waitForFunction(()=>!A.space&&A.s.background.kind==='scene'&&document.getElementById('busy').hidden);
 const match=await p.evaluate(async encoded=>{
  const img=new Image();img.src='data:image/png;base64,'+encoded;await img.decode();
  C.validateScene(A.s);
  const expected=C.readPixels(img).p,actual=C.readPixels(C.exportCanvas(A.s,C.images.get(A.s.background.file),1280)).p;
  let different=0;for(let i=0;i<actual.length;i++)if(actual[i]!==expected[i])different++;
  return [A.s.lensFX?.mode,different];
 },png.toString('base64'));
 assert.deepEqual(match,['tilt',0]);
 await ui.tool(p,'#cover-lens');await p.click('[data-blur=pan]');await apply();
 await ui.tool(p,'#reframe');await ready();
 assert.equal(await p.evaluate(()=>f.cameras.output().lensFX.mode),'pan');
 console.log('Independent lens, cancel/apply, history, 3D → project and identical PNG, 2D → reframe passed');
});
