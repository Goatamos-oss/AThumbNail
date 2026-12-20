'use strict';
const ui=require('./workspace-controls.cjs');
const fs=require('node:fs/promises');
require('./editor-page.cjs')(async({p,open,assert,shot})=>{
 p.setDefaultTimeout(65000);
 await open('T005');
 await p.evaluate(()=>A.run('look'));
 const add='#properties button[data-action=fx][data-val=spotlight]';
 const selected=()=>p.evaluate(()=>A.s.fx.find(f=>f.id==='spotlight'));
 if(!await p.locator(add).first().isVisible())await p.click('#properties details[data-id=一键打光] > summary');
 await p.locator(add).first().click();
 const s=await selected();
 assert.equal(s.bind,await p.evaluate(()=>A.actor().id));assert.equal(s.anchor,'feet');
 const result=await p.evaluate(()=>{
  const f=A.s.fx.find(C.isSpot),a=A.actor();
  C.validateScene(A.s);
  const copy=structuredClone(A.s);
  const items=C.sceneActors(copy,'');
  const x=C.spots(copy,items)[0].x;
  items.find(a=>a.id===f.bind).x+=78;
  if(C.spots(copy,items)[0].x!==x+78)throw Error('spot did not follow');
  const invalid=[];
  for(const [key,value] of Object.entries({dim:101,width:0,depth:0,incline:-57,beam:NaN,soft:'bad',anchor:'face',behind:false})){
   const bad=structuredClone(A.s);bad.fx.find(C.isSpot)[key]=value;
   try{C.validateScene(bad);invalid.push(key)}catch{}
  }
  const light=C.coverJobs(A.s).find(j=>j.a.id===a.id).light;
  const get=v=>{
   const g=C.canvas(640,360).getContext('2d');g.scale(.5,.5);g.fillStyle='#7795cf';g.fillRect(0,0,1280,720);
   C.paintSpot(g,C.fxLayer('spotlight',v));return g.getImageData(0,0,640,360).data;
  };
  const d=get(),e=get(),lum=(x,y)=>d[(x+640*y)*4+1];
  const extremes=get({soft:100,spread:0,incline:55,depth:42,pool:100,opacity:100,beam:100,dust:100});
  const off=get({opacity:0}),muted=get({visible:false});
  return {stable:d.every((v,i)=>e[i]===v),off:off.every((v,i)=>muted[i]===v),changed:extremes.some((v,i)=>v!==d[i]),
   values:[lum(15,40),lum(320,53),lum(320,298),lum(320,358)],invalid,key:light.spotPower};
 });
 assert.deepEqual(result.invalid,[]);assert(result.off&&result.stable&&result.changed&&result.key>.5);
 const [edge,cone,hot,lower]=result.values;
 assert(edge<42&&cone>edge+35&&hot>218&&lower<72,result.values.toString());
 const input=key=>p.locator('#properties input[type=number][data-field="f.'+key+'"]');
 await input('incline').fill('21');await input('incline').press('Tab');assert.equal((await selected()).incline,21);
 await p.click('#properties [data-spot-extra] summary');
 await input('pool').fill('59');await input('pool').press('Tab');assert.equal((await selected()).pool,59);
 await shot(p,'spot-2d');
 await p.selectOption('#properties select[data-field="f.bind"]','');
 assert.equal((await selected()).bind,'');assert.equal((await selected()).anchor,'free');
 await p.selectOption('#properties select[data-field="f.bind"]',s.bind);
 assert.equal((await selected()).anchor,'feet');
 await p.locator('#properties [data-action=select-fx][data-val="'+s.uid+'"]').click();
 await p.keyboard.press('Delete');assert.equal(await selected(),undefined);
 await p.keyboard.press('Control+z');await p.waitForFunction(()=>A.s.fx.some(C.isSpot));
 assert.equal((await selected()).pool,59);
 await p.evaluate(()=>A.run('new-document'));
 await p.click('[data-action="begin-3d"]');await p.click('[data-action="choose-world"][data-val="orchard"]');
 const ready=()=>p.waitForFunction(()=>{window.f=A.space;return f?.stands.length&&!f.loading&&f.frame?.cam.distance<15&&!f.frame.live&&f.presented===f.seq});
 await ready();
 await p.click('[data-action=finder-pane][data-val=light]');
 await p.click('#lens [data-action=spot-add-3d]');await ready();
 const stage=()=>p.evaluate(()=>f.draft.fx.find(C.isSpot));
 const initial=await stage();
 assert.equal(initial.bind,await p.evaluate(()=>f.staging.id()));
 await p.waitForFunction(()=>document.querySelector('#preview-backend').dataset.state!=='starting');
 const gpu=await p.evaluate(async()=>{
  if(!f.preview.active)return document.getElementById('preview-backend').title;
  const {cam,light,lamp}=f.frame,shot=async c=>{
   const model=f.motionCast.plan(c,light,lamp),s=model.appearance.spots[0];
   const pic=await f.preview.render(f.data.world,c,640,{...light,quick:true,captureDepth:true},model);
   if(!pic.accelerated)throw Error('Spotlight disabled the live GPU path');
   const dst=C.canvas(640,360);C.presentView(dst,pic,true);
   const data=C.readPixels(dst).p;
   const x=Math.round(s.origin[0]/2+s.origin[2]/4),y=Math.round(s.origin[1]/2);
   return [x,data[(x+y*640)*4+1],data[4*640+5],model.serial];
  };
  return [await shot(cam),await shot({...cam,shift:[cam.shift[0]+40,cam.shift[1]]})];
 });
 if(Array.isArray(gpu)){
  assert.equal(gpu[1][3],gpu[0][3]);
  assert.equal(gpu[1][0]-gpu[0][0],20);
  for(const [,lit,dark] of gpu)assert(lit>200&&dark<60,JSON.stringify(gpu));
 }else if(process.env.ATH_REQUIRE_GPU)assert.fail(gpu);
 const angle=p.locator('input[type=number][data-spot="f.incline"]');
 await angle.fill('-15');await angle.press('Tab');await ready();assert.equal((await stage()).incline,-15);
 await p.click('#spot-panel [data-action=spot-toggle-3d]');assert.equal((await stage()).visible,false);
 await p.keyboard.press('Control+z');await ready();assert.equal((await stage()).visible,true);
 assert.equal((await stage()).incline,-15);assert(await p.locator('#spot-panel').evaluate(el=>el.open));
 await p.click('#spot-panel [data-action=spot-add-3d]');
 assert.equal(await p.evaluate(()=>f.draft.fx.filter(C.isSpot).length),2);
 await p.selectOption('#spot-select',initial.uid);
 await p.click('#spot-panel [data-action=spot-delete-3d]');
 assert.notEqual((await stage()).uid,initial.uid);
 await p.keyboard.press('Control+z');await ready();
 assert.equal((await stage()).uid,initial.uid);
 await p.click('#spot-panel [data-action=spot-delete-3d]');await ready();
 await shot(p,'spot-3d');
 await ui.choose(p,'#world-output','1280');
 const save=async selector=>{
  if(selector.includes('space-save'))await p.click('#space-project');
  const [down]=await Promise.all([p.waitForEvent('download'),p.locator(selector).first().click()]);
  await ready();return fs.readFile(await down.path());
 };
 const project=JSON.parse(await save('[data-action=space-save]'));
 assert.equal(project.project.fx.filter(f=>f.id==='spotlight').length,1);
 const png=await save('#save-view');
 await p.click('#accept-view');await p.waitForFunction(()=>!A.space&&A.s.background.kind==='scene'&&document.getElementById('busy').hidden);
 const match=await p.evaluate(async encoded=>{
  const img=new Image();img.src='data:image/png;base64,'+encoded;await img.decode();
  C.validateScene(A.s);
  const a=C.readPixels(img).p,b=C.readPixels(C.exportCanvas(A.s,C.images.get(A.s.background.file),1280)).p;
  let count=0;for(let i=0;i<a.length;i++)if(a[i]!==b[i])count++;
  return [A.s.fx.filter(C.isSpot).length,count];
 },png.toString('base64'));
 assert.deepEqual(match,[1,0]);
 console.log('Stage light: cone, floor, player highlights, follow, hide, delete, multiple lights, undo, save and 3D/2D PNG parity',result.values);
});
