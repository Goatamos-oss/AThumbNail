'use strict';
// Use simulated pointer lock, 20 Hz control loop, world and camera canvas.
// Separate frame cadence from first-pixel latency. Never count submissions.
const {stage}=require('./perform-field.cjs');
require('./perform-page.cjs')(async({p,scene,idle,assert,shot})=>{
 const errors=[],cpu=process.env.ATH_STRESS_CPU==='1';
 p.on('pageerror',e=>errors.push(e.message));
 await stage(p,async()=>{
  await scene();
  if(cpu)await p.evaluate(()=>{const s=A.$('preview-backend');s.value='cpu';s.onchange()});
 },idle);
 if(!cpu&&process.env.ATH_REQUIRE_GPU==='1')await p.waitForFunction(()=>A.space.preview.active);
 await p.evaluate(()=>{
  const P=C.perform,start=P.begin;
  P.begin=(...args)=>window.control=start(...args);
 });
 if(!await p.isVisible('#perform-open'))await p.click('[data-action="finder-pane"][data-val="stage"]');
 await p.click('#perform-open');
 await p.waitForSelector('#pt-output[data-revision]');
 await p.waitForFunction(()=>document.pointerLockElement?.id==='pt-focus');
 await p.evaluate(()=>{
  const q=control,d=A.space;
  q.equip(0,'block/stone');q.look(0,12-q.state.pitch);q.world.set('creative');q.draw();
  if(q.world.aim()?.cell?.join()!==bFixture.aim.join())throw Error('Aim did not land on block');
 });
 // Re-select the hotbar slot to exercise the real hand and its cache.
 await p.keyboard.press('Digit1');
 await p.evaluate(()=>{
  const d=A.space,q=control;
  const output=document.getElementById('pt-output'),events=new Map(),gaps=[],stalls=[];
  let active=true,swap=0,prior=null,stamp=0,prev=null,patches=0,copies=0,lanes=0;
  const post=Worker.prototype.postMessage;
  Worker.prototype.postMessage=function(m,...rest){
   if(active&&m?.edits)patches++;
   if(active&&m?.world?.cells)copies++;
   return post.call(this,m,...rest);
  };
  const lane=C.actorLane;
  C.actorLane=(...args)=>{if(active)lanes++;return lane(...args)};
  const commit=d.blocks.commit;
  d.blocks.commit=function(...args){
   const t=performance.now();const result=commit.apply(this,args);
   events.set(d.blocks.version,{t,air:d.blocks.field.lookup(bFixture.aim)==='air'});
   return result;
  };
  const observe=()=>{
   if(!active)return;
   const t=performance.now();
   const id=+output.dataset.build;
   if(output.dataset.quality==='preview'&&events.has(id))events.get(id).preview??=t-events.get(id).t;
   if(d.frame&&d.frame!==prior&&(!window.handsOff||!events.get(d.frame.buildRevision)?.main)){
    const gap=t-stamp;
    if(stamp&&events.size)gaps.push(gap);
    if(events.size&&gap>45)stalls.push({id:d.frame.buildRevision,gap:Math.round(gap)});
    const event=events.get(d.frame.buildRevision);
    if(event)event.main??=t-event.t;
    stamp=t;prior=d.frame;
   }
   if(!window.handsOff){
   // Exercise look interpolation and rendering even between clicks.
   q.look((++swap%2?1:-1)*.18,0);q.draw();
   }
   requestAnimationFrame(observe);
  };
  requestAnimationFrame(observe);
  window.endMonitorProbe=()=>{
   active=false;Worker.prototype.postMessage=post;C.actorLane=lane;
   const stats=s=>{s=s.filter(Number.isFinite).sort((a,b)=>a-b);
    return s.length?[s.length,...[s.reduce((a,b)=>a+b,0)/s.length,s[Math.floor(s.length*.95)],s.at(-1)].map(v=>+v.toFixed(1))]:[]};
   const ticks=[...events.values()];
   return {gpu:d.preview.active,copies,lanes,patches,edits:ticks.map(e=>e.air),
    frames:stats(gaps),main:stats(ticks.map(e=>e.main)),preview:stats(ticks.map(e=>e.preview)),stalls,
    details:ticks.map(e=>[e.main,e.preview].map(x=>Number.isFinite(x)?Math.round(x):null))};
  };
 });
 await p.waitForTimeout(350);
 const times=12;
 for(let i=1;i<=times;i++){
  const button=i%2?'left':'right';
  const t=Date.now();
  await p.mouse.down({button});await p.mouse.up({button});
  await p.waitForFunction(i=>control.world.changes>=i,i,{timeout:3000});
  await p.waitForTimeout(Math.max(85,(cpu?240:145)-(Date.now()-t)));
 }
 // Let the large working view go back to the still tier. The CPU lanes
 // that were dormant during movement must already have the latest edit.
 await p.evaluate(()=>{window.handsOff=true});
 await p.waitForFunction(()=>!A.space.frame.live&&A.space.frame.buildRevision===A.space.blocks.version);

 const stats=await p.evaluate(()=>endMonitorProbe());
 console.log('camera',JSON.stringify(stats));
 assert.equal(stats.edits.length,times);
 assert(stats.edits.every((a,i)=>a===!(i%2)));
 assert.equal(stats.copies,0,'interactive changes must not clone the full terrain');
 assert(stats.patches>=times,'incremental world updates');
 assert(stats.lanes<=2,'actor pool must not restart on every edit');
 if(cpu)assert.equal(stats.gpu,false);
 assert(stats.main[0]>=times-1&&stats.preview[0]>=times/2);
 await p.keyboard.press('q');
 await p.waitForFunction(()=>{
  const el=document.getElementById('pt-output');
  return control.locked&&el.dataset.revision===String(control.revision)&&+el.dataset.build===A.space.buildRevision&&el.dataset.quality==='still';
 });
 const result=await p.evaluate(async()=>{
  const d=A.space,q=control;
  const canvas=document.getElementById('pt-picture');
  const frozen=canvas.toDataURL(),reader=d.lensPreview();
  try{
   const full=await reader.frame({opt:q.output.opt,travel:0,look:{tune:d.tune,finish:d.finish,weather:d.weather,style:d.style,profile:d.profile,focus:q.output.focus}},384);
   const exact=C.platformCrop(await full(q.output.lensFX,false),d.draft);
   full.stop();
   return {width:canvas.width,height:canvas.height,identical:frozen===exact.toDataURL()};
  }finally{reader.stop()}
 });
 console.log('picture',JSON.stringify(result));assert(result.identical,'frozen camera must match an independent full trace');
 await shot(p,'monitor-after');
 await p.click('#pt-cancel');await p.waitForSelector('#perform',{state:'detached'});await idle();
 assert.deepEqual(errors,[]);
 console.log('PASS pointer edits, camera refresh, full still and cancellation');
});
