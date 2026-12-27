'use strict';
// A fast frame must contain the cast. Check its actual pixels and hit tests,
// not just the number of requests completed by the worker.
require('./editor-page.cjs')(async({p,open,assert})=>{
 p.setDefaultTimeout(60000);
 await open('');
 await p.locator('[data-action="begin-3d"]:visible').first().click();
 await p.click('[data-action="choose-world"][data-val="orchard"]');
 const idle=()=>p.waitForFunction(()=>A.space?.frame?.pic&&!A.space.frame.live&&
  A.space.presented===A.space.seq&&!A.space.inFlight&&!A.space.loading);
 await p.waitForFunction(()=>A.space?.stands.length&&A.space.frame?.cam.distance<10);
 await idle();
 await p.waitForFunction(()=>document.querySelector('#preview-backend').dataset.state!=='starting');
 await p.click('[data-action="finder-pane"][data-val="light"]');
 await p.click('[data-action="light-style"][data-val="studio"]');
 await p.click('[data-action="finder-pane"][data-val="stage"]');
 await idle();
 // Compare every cached atlas byte and projected corner with a cold
 // rebuild. Changing appearance, light and gear must invalidate samples.
 const snapshots=await p.evaluate(async()=>{
  const d=A.space,actor=d.draft.actors[0],original=structuredClone(actor);
  const {cam,light,lamp}=d.frame;
  const warm=C.navigationCast(d),saved=C.drawRigFace,log=[];
  const same=(a,b)=>a.length===b.length&&a.every((n,i)=>n===b[i]);
  let count=0;
  try{
   await C.prepareItems(['item/trident','item/shield']);
   C.drawRigFace=(...args)=>{count++;return saved(...args)};
   const compare=()=>{
    count=0;
    const x=warm.plan(cam,light,lamp),cost=count;count=0;
    const y=C.navigationCast(d).plan(cam,light,lamp);
    if(!x||!y)throw Error('Missing motion plan');
    log.push([cost,count]);
    for(const k of ['pixels','vertices','instances'])if(!same(x.data[k],y.data[k]))throw Error(k+' differed at step '+log.length);
   };
   compare();
   for(const v of [6,-20,58,0]){
    actor.angles.head=[v,v*1.3,0];actor.angles.ra=[v,0,0];compare();
   }
   actor.hurt=true;actor.hurtStrength=85;actor.hurtFrame=4;compare();
   actor.saturation=40;actor.exposure=69;compare();
   actor.lowerShade=47;compare();
   actor.armor=C.armorSet('diamond');compare();
   C.equipHand(actor,'right','item/trident');C.equipHand(actor,'left','item/shield');compare();
   actor.angles.ra=[-122,30,-20];compare();
   actor.skin='alex';actor.slim=true;compare();
   return log;
  }finally{
   C.drawRigFace=saved;
   d.draft.actors[0]=original;
   d.motionCast.reset();
  }
 });
 assert(snapshots[1][0]<snapshots[1][1],'a moving skin should reuse its unlit atlas');
 const state=await p.evaluate(async()=>{
  const d=A.space,t=C.worldTeam(C.sceneDimension(d.data));
  t.points=C.planTeam(d.data,t,[[125.5,10,21.5],[130.5,10,25.5]],{mode:'rows'},[],d.stands).points.slice(0,24);
  d.teams=[t];
  Object.assign(d.opt,{at:[128,11,22],distance:13,elevation:51});
  await d.render();
  const {cam,lamp,light}=d.frame;
  const plan=d.motionCast.plan(cam,light,lamp);
  const again=d.motionCast.plan({...cam,yaw:cam.yaw+7},light,lamp);
  return {count:t.points.length,cache:plan.data===again.data,active:d.preview.active,
   finite:plan.data.instances.every(Number.isFinite),stride:plan.data.instances.length/16,
   rows:plan.data.groups.reduce((n,g)=>n+g.n,0),primary:plan.data.groups.reduce((n,g)=>n+g.primary,0)};
 });
 assert.deepEqual({...state,active:true},{count:24,cache:true,active:true,finite:true,stride:25,rows:25,primary:1});
 if(!state.active){
  if(process.env.ATH_REQUIRE_GPU==='1')throw Error('GPU required by release tests');
  console.log('Cast layout passed. Device has no hardware preview.');return;
 }
 const result=await p.evaluate(async()=>{
  const d=A.space,world=d.data.world,{cam,lamp,light,pic:still}=d.frame;
  const t=d.teams[0],s=d.stands[0],a=d.draft.actors.find(a=>a.id===s.id),w=768,h=w*9/16;
  const project=(cam,at,height)=>C.projectPoint(cam,at.slice(0,3).map((v,i)=>v-d.data.origin[i]+(i===1?height*.55:0)));
  const from=c=>c.getContext('2d').getImageData(0,0,w,h).data;
  const render=async(c=cam,l=lamp,sky=light)=>{
   const plan=d.motionCast.plan(c,sky,l);
   if(!plan)throw Error('Unexpected fallback');
   const pic=await d.preview.render(world,c,w,{...sky,quick:true,captureDepth:true},plan);
   if(!pic?.accelerated)throw Error('No hardware cast');
   const dst=C.canvas(w,h);
   C.presentView(dst,pic,true);
   if(pic.bitmap)throw Error('Leaked bitmap');
   return {buf:from(dst),pic,serial:plan.serial};
  };
  const diff=(a,b,mask)=>{
   let n=0,sum=0,changed=0;
   for(let i=0;i<a.length;i+=4){
    if(mask&&!mask(i))continue;
    const q=(Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2]))/3;
    n++;sum+=q;if(q>22)changed++;
   }
   return {mean:Math.round(sum/n*100)/100,changed,n};
  };
  const original=await render(),blank=await (async()=>{t.visible=false;try{return await render()}finally{t.visible=true}})();
  const ref=C.canvas(w,h);
  ref.getContext('2d').drawImage(document.getElementById('worldview'),0,0,w,h);
  const stillRGB=from(ref);
  const rgb=original.buf,turquoise=(p,i)=>p[i+1]>151&&p[i+2]>145&&p[i+2]>p[i]+55&&p[i+1]>p[i]+55;
  const match=diff(rgb,stillRGB,i=>turquoise(stillRGB,i));
  let armour=0;
  for(let j=0;j<rgb.length;j+=4)if(turquoise(stillRGB,j)&&turquoise(rgb,j))armour++;
  const picked=[];
  for(const [angle,bank,mode] of [[0,0,'camera'],[-8,12,'fixed'],[7,-9,'point']]){
   t.follow=mode;t.target=mode==='point'?[121,10,21]:null;
   const c={...cam,yaw:cam.yaw+angle,bank};
   const {pic}=await render(c);
   const actor=project(c,s.at,s.height),who=C.pickAt(pic.boxes,actor.x,actor.y);
   let hits=0;
   for(const [index,at] of t.points.entries()){
    // Aim at helmets so a nearer row does not hide the probe point.
    const spot=project(c,at,t.height*1.58);
    const found=pic.teamHits.at(spot.x,spot.y);
    if(found?.id===t.id&&found.index===index)hits++;
   }
   picked.push({angle,hits,subject:who?.uid===s.id});
  }
  t.follow='camera';t.target=null;
  const probe=await render(),comparison=await d.preview.render(world,cam,w,{...light,quick:true,captureDepth:true});
  let gap=0;
  for(const x of [51,188,364,512])for(const y of [179,263,318,402]){
   const first=C.pixelDepth(probe.pic,x,y),second=comparison.depth[y*w+x];
   gap=Math.max(gap,Math.abs(first-second));
  }
  const saved={mask:a.mask,disperse:a.disperse};
  a.mask={mode:'line',points:[[0,320],[1280,320]]};
  const fallback=!d.motionCast.plan(cam,light,lamp);
  a.mask=null;a.disperse=25;
  const dispersed=!d.motionCast.plan(cam,light,lamp);Object.assign(a,saved);
  const dark=await render(cam,{...lamp,shadowMode:'none',shadow:0});
  const noShadow=diff(probe.buf,dark.buf);
  const focus=d.focus,look=d.draft.look;
  d.focus=C.newFocus({mode:'manual',distance:4,amount:97});
  const focused=await render();d.focus=focus;
  d.draft.look={kind:'iris',name:'QA',choice:0,amount:90,profiles:[],options:{GRADE_BRIGHTNESS:.65}};
  const grade=await render();
  const table=[0,0,0,1,1,1];
  for(let b=0;b<2;b++)for(let g=0;g<2;g++)for(let r=0;r<2;r++)table.push(1-r,1-g,1-b);
  const id='file-test-preview';
  C.storeTable(id,2,btoa(String.fromCharCode(...new Uint8Array(new Float32Array(table).buffer))));
  d.draft.look={kind:'cube',file:id,name:'negative',amount:100,size:2};
  const cube=await render();C.dropTable(id);d.draft.look=look;
  let invertError=0;
  for(let i=0;i<rgb.length;i+=4)invertError+=Math.abs(cube.buf[i]+probe.buf[i]-255);
  const reset=await render();
  const again=diff(probe.buf,reset.buf);
  const tilted={...light,sun:[.36,.48,-.8]};
  const beam=await render(cam,lamp,tilted);
  await new Promise(done=>setTimeout(done,400));
  const cachedSun=await render(cam,lamp,tilted);
  const solar=diff(beam.buf,cachedSun.buf);
  const staticGeometry=d.motionCast.plan(cam,light,lamp).data;
  const before=s.at[0];s.at[0]+=1.4;
  const moved=d.motionCast.plan(cam,light,lamp).data;
  const drag=await render();
  const position=project(cam,s.at,s.height),changed=C.pickAt(drag.pic.boxes,position.x,position.y)?.uid===s.id;
  s.at[0]=before;
  const transforms=moved.vertices===staticGeometry.vertices&&moved.pixels===staticGeometry.pixels&&moved.instances!==staticGeometry.instances;
  const prev=d.motionCast.plan(cam,light,lamp).serial;
  C.resetRigCache();
  return {picked,changed,transforms,solar,armour,match,scatter:diff(rgb,blank.buf),gap,noShadow,fallback,dispersed,
   focus:diff(focused.buf,probe.buf),grade:diff(grade.buf,probe.buf),invertError:invertError/(w*h),again,
   refresh:d.motionCast.plan(cam,light,lamp).serial!==prev,unchanged:d.frame.pic===still};
 });
 console.log('Moving frame parity',JSON.stringify(result));
 assert.ok(result.scatter.changed>2000&&result.match.n>2000&&result.armour>result.match.n*.75);
 assert.ok(result.picked.every(row=>row.hits===24&&row.subject));
 assert.ok(result.gap<.05&&result.noShadow.changed>10);
 assert.ok(result.fallback&&result.dispersed&&result.refresh&&result.unchanged);
 assert.ok(result.focus.changed>500&&result.grade.changed>1000&&result.invertError<2);
 assert.ok(result.changed&&result.transforms&&result.solar.mean<.75);
 assert.equal(result.again.changed,0);
});
