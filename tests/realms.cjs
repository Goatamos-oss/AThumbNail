'use strict';
const ui=require('./workspace-controls.cjs');
// Change atmosphere on a finished shot, then import a ZIP with distinct
// legacy and modern dimension directories and switch the real terrain.
const study=require('../tools/block-study.cjs'),{zipSync,unzipSync}=require('../editor/vendor/fflate-0.8.2.js');
require('./editor-page.cjs')(async({p,open,assert,shot})=>{
 const press=action=>p.locator('[data-action="'+action+'"]:visible').first().click();
 const pane=key=>p.click('#finder-pane [data-val="'+key+'"]');
 const ready=(dim=null)=>p.waitForFunction(dim=>{
  const d=window.f=A.space;
  return d?.frame?.pic&&!d.frame.live&&!d.loading&&d.presented===d.seq&&d.frame.pic.width===d.quality.width(false)&&(!dim||d.data.place?.dim===dim);
 },dim);
 const change=async(id,key)=>{await p.selectOption(id,key);await ready()};
 const sample=()=>p.evaluate(()=>{const {light}=f.frame,q=light.atmosphere;
  return {realm:light.realm||'overworld',sky:light.sky,haze:light.haze,cloud:q.cloud,weather:q.weather,body:q.body,
   fogStart:light.fogStart,day:f.tune.time,stands:f.stands.map(p=>p.at),opt:{...f.opt,extend:f.opt.extend!==false}};
 });
 await open('');await press('begin-3d');await p.click('[data-action="choose-world"][data-val="orchard"]');
 await p.waitForFunction(()=>A.space?.stands.length&&A.space.frame?.cam.distance<10);await ready();
 await pane('sky');await change('[data-sky=weather]','storm');await change('[data-sky=cloud]','billow');
 await p.fill('#day-time','2345');await p.press('#day-time','Enter');await ready();
 const before=await sample();assert.equal(before.day,1425);
 await change('#realm-select','nether');assert.equal(await p.locator('#day-time').count(),0);
 const nether=await sample();assert.equal(nether.realm,'nether');
 assert.deepEqual([nether.cloud,nether.weather,nether.body],['off','clear','off']);
 assert(nether.sky[0]>nether.sky[1]*2&&nether.haze>1&&nether.fogStart<3);
 assert.deepEqual(nether.opt,before.opt);assert.deepEqual(nether.stands,before.stands);
 const colors=new Set();
 for(const biome of ['wastes','crimson','warped','valley','basalt']){
  await change('#nether-type',biome);assert.equal(await p.inputValue('[data-sky=netherType]'),biome);
  colors.add((await sample()).sky.join(','));
 }
 assert.equal(colors.size,5);
 for(const width of [1366,1152,900,780,680,1480]){
  await p.setViewportSize({width,height:774});
  const bar=await p.locator('#weather').evaluate(el=>[el.clientWidth,el.scrollWidth,el.clientHeight]);
  assert(bar[1]<=bar[0]+1&&bar[2]<=51,'environment bar '+width+' / '+bar.join(','));
 }
 await change('[data-sky=realm]','end');
 assert.equal(await p.locator('#nether-type').count(),0);
 const end=await sample();assert.equal(end.realm,'end');assert.equal(end.cloud,'off');assert.equal(end.body,'off');
 await change('#realm-select','auto');assert.deepEqual(await sample(),before);
 await change('#realm-select','nether');await change('[data-sky=netherType]','valley');
 await shot(p,'sky-valley');
 await ui.choose(p,'#world-output','1280');await p.click('#accept-view');
 await p.waitForFunction(()=>!A.space&&A.s.background.kind==='scene'&&document.getElementById('busy').hidden);
 const restored=await p.evaluate(async()=>{
  const s=await C.restore(C.serialise(A.s,true)),v=s.background.view;
  const a={...v.sky};delete a.realm;delete a.realmFog;delete a.realmHeat;delete a.realmTint;delete a.netherType;
  return [v.light.realm,v.sky.realm,v.sky.netherType,v.tune.time,C.validSky(a),C.validSky({...a,realm:'bad'}),C.validSky({...a,realmHeat:999})];
 });
 assert.deepEqual(restored,['nether','nether','valley',1425,true,false,false]);
 await press('space');await ready();assert.equal((await sample()).realm,'nether');assert.equal(await p.inputValue('#nether-type'),'valley');
 await change('#realm-select','overworld');assert.deepEqual(await sample(),before);
 const sealed=await p.evaluate(()=>{
  const V=C.makeVolume(48,48,144),N=48*48;
  V.box(0,0,0,48,41,48,'nether');V.box(0,119,0,48,9,48,'mc:bedrock');
  V.box(19,41,13,4,78,14,'nether');
  const raw={world:V.data,origin:[0,0,0],heights:new Uint16Array(N).fill(128),focus:[20,22]};
  const place={dim:'minecraft:the_nether',kind:'region'};
  const map={...raw,place};C.netherInterior(map);
  const shots=[0,1,2].map(style=>C.frameWorld(map,map.focus,style));
  const open=shots.every(s=>{
   const eye=C.orbitCamera(s).pos;
   return eye[1]>41&&eye[1]<119&&!V.get(...eye.map(Math.floor))&&s.distance>=3;
  });
  const above={...raw,place:{...place,kind:'player',y:128}};
  C.netherInterior(above);
  const outside={...raw,place:{...place,dim:'minecraft:overworld'}};
  C.netherInterior(outside);
  return [open,map.heights[map.focus[0]+map.focus[1]*48],above.interior==null,outside.interior==null,!!V.get(5,127,5)];
 });
 assert.deepEqual(sealed,[true,41,true,true,true]);
 const files=unzipSync(study()),chunk=files['Block-Study/region/r.0.0.mca'];
 files['Block-Study/DIM-1/region/r.0.0.mca']=chunk;
 files['Block-Study/dimensions/minecraft/the_end/region/r.0.0.mca']=chunk;
 const zip={name:'dimensions.zip',mimeType:'application/zip',buffer:Buffer.from(zipSync(files))};
 await p.click('#space-project');await press('space-world');await p.waitForSelector('#world-load-size');
 await p.evaluate(()=>C.vanilla.prepareModels(C.pack.version));
 const [picker]=await Promise.all([p.waitForEvent('filechooser'),p.evaluate(()=>A.run('world-file'))]);await picker.setFiles(zip);
 await ready('minecraft:overworld');await pane('camera');
 assert.equal(await p.locator('#world-dimension option').count(),3);
 await change('#realm-select','nether');assert.equal(await p.inputValue('#world-dimension'),'minecraft:overworld');
 for(const [name,realm] of [['the_end','end'],['the_nether','nether'],['overworld','overworld']]){
  const dim='minecraft:'+name;
  await p.selectOption('#world-dimension',dim);await ready(dim);
  assert.equal(await p.inputValue('#realm-select'),'auto');assert.equal((await sample()).realm,realm);
  assert.equal(await p.evaluate(()=>A.space.pane),'camera');assert(await p.isVisible('#world-dimension'));
  assert.equal(await p.evaluate(()=>C.sceneDimension(f.data)),dim);
 }
 console.log('Dimensions OK: three ZIP sources, all five Nether palettes, weather, time, responsive controls and reframe');
});
