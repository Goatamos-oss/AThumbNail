'use strict';
const ui=require('./workspace-controls.cjs');
require('./editor-page.cjs')(async({p,open,assert,shot})=>{
 await open('T005');
 await ui.tool(p,'#cover-weather');await p.waitForSelector('#weather-apply:enabled');
 const list=['vanilla-snow','vanilla-rain','vanilla-thunder'];
 for(const k of list){
  await p.click('[data-weather="'+k+'"]');await p.waitForTimeout(220);
  assert.equal(await p.getAttribute('[data-weather="'+k+'"]','aria-pressed'),'true');
  if(k===list[0])await shot(p,'weather-vanilla');
 }
 await p.click('#weather-apply');await p.waitForSelector('#weather-dialog',{state:'detached'});
 assert.equal(await p.evaluate(()=>A.s.weather2D.preset),list[2]);
 const result=await p.evaluate(async list=>{
  const summary=[];
  const preview=C.canvas(640,1080),ctx=preview.getContext('2d');
  for(const [i,k] of list.entries()){
   const f=k===list.at(-1)?structuredClone(A.s.weather2D):C.newWeather2D(k),s=structuredClone(A.s);s.weather2D=f;
   const save=JSON.parse(JSON.stringify(C.serialise(s,true))),re=await C.restore(save);
   const make=ss=>C.exportCanvas(ss,A.background,640,'cover');
   const original=make(s);
   ctx.drawImage(original,0,360*i);
   const px=original.toDataURL(),same=make(re).toDataURL()===px;
   s.weather2D.frame=53;
   const changed=make(s).toDataURL()!==px;
   const raw=C.tex('environment/'+f.kind);
   summary.push([same,changed,raw.width,raw.height]);
  }
  const f=C.newWeather2D('vanilla-snow',{haze:0,night:0,shelter:false});
  function count(w){
   const c=C.canvas(w,w*9/16),g=c.getContext('2d');g.scale(w/1280,w/1280);
   C.paintWeather2D(g,f,false);C.paintWeather2D(g,f,true);
   return g.getImageData(0,0,c.width,c.height).data.reduce((a,n,i)=>a+Number(i%4===3&&n>20),0);
  }
  preview.id='preview-sheet';preview.style='position:fixed;inset:0;z-index:100000;display:block;max-height:none';document.body.append(preview);
  const tile=C.canvas(64,256),version=C.pack.version,normal=[160,640,1280].map(count);
  await C.selectPack(version,{assets:{'environment/snow':tile.toDataURL()}});
  const none=count(1280);
  await C.selectPack(version);
  const reset=count(1280);
  return {summary,normal,none,reset};
 },list);
 await p.setViewportSize({width:1260,height:1160});
 if(process.env.ATH_QA_DIR)await p.screenshot({path:process.env.ATH_QA_DIR+'/weather-vanilla-fx.png',clip:{x:0,y:0,width:640,height:1080}});
 assert(result.summary.every(([a,b,w,h])=>a&&b&&w&&h));
 assert(result.normal[0]>60);assert.equal(result.none,0);assert.equal(result.reset,result.normal[2]);
 console.log('PASS vanilla pack weather, seeded frames, transparent custom mask, reload & thumbnail',result);
})
