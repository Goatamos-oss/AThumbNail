'use strict';
const ui=require('./workspace-controls.cjs');
// Exercise the moving renderer on a real WebGL 2 device when available.
// The fallback, interaction and precise-frame checks also run on software
// CI. ATH_REQUIRE_GPU=1 makes a hardware skip a release-test failure.
require('./editor-page.cjs')(async({p,open,assert,shot})=>{
 p.setDefaultTimeout(55000);
 await open('');
 const result=await p.evaluate(async()=>{
  const g=C.makeVolume(32,37,17);
  let v=g.data;
  const mat=x=>C.paletteMaterial('minecraft:'+x);
  g.box(0,0,0,32,2,37,'mc:stone');
  g.box(0,2,19,32,4,1,'mc:oak_planks');
  g.box(0,2,4,32,1,3,mat('water[level=0]'));
  for(let i=0;i<32;i++){
   g.put(i,2,7,mat('stone_slab[type='+(i%2?'bottom':'top')+',waterlogged=true]'));
   g.put(i,2,9,mat('oak_stairs[facing=north,half=bottom,shape=straight]'));
   g.put(i,2,11,mat(i%2?'red_tulip':'glass'));
   if(i%4===0)g.box(i,2,16,1,6,1,'mc:oak_log');
  }
  await C.prepareVolume(v);
  const view={data:{world:v,origin:[0,64,-24]},style:'vanilla',weather:'day',lights:{day:{}}};
  const camera={pos:[16.23,4.33,1.1],yaw:4,pitch:9,shift:[621,360],java:true,f:663};
  function light(style,weather='clear',cloud='volume'){
   return C.cloudClimate({...view,sky:C.newSky(view,{weather,cloud})},
    {style,haze:.32,shadow:1,exposure:1,sun:[0,.28,.96],quick:true,captureDepth:true});
  }
  const daylight=light('vanilla'),gpu=C.navigationGPU(),cpu=C.makeRayWorker(1);
  const frames=[];
  try{
   if(!await gpu.prepare(v,camera,daylight))return {reason:gpu.reason};
   const compare=async(w,cam,l)=>{
    const a=await gpu.render(v,cam,w,l),b=await cpu.render(v,cam,w,l);
    if(!a||!b||a.height!==b.height||a.depth.length!==b.depth.length)throw Error(gpu.reason||'lost frame');
    const pixels=x=>x.getContext('2d').getImageData(0,0,x.width,x.height).data;
    const x=pixels(a),y=pixels(b),n=a.depth.length;
    let total=0,wrong=0,depth=0,solid=0;
    for(let i=0,j=0;i<n;i++,j+=4){
     if(!Number.isFinite(a.depth[i])||a.depth[i]<0||x[j+3]!==255)throw Error('malformed frame');
     const delta=Math.max(Math.abs(x[j]-y[j]),Math.abs(x[j+1]-y[j+1]),Math.abs(x[j+2]-y[j+2]));
     total+=delta;
     if(a.depth[i])solid++;
     if(delta>7)wrong++;
     if(Math.abs(a.depth[i]-b.depth[i])>.01)depth++;
    }
    frames.push({w,mean:total/n,colour:wrong/n,depth:depth/n,solid});
   };
   await compare(401,camera,daylight);
   await compare(512,{...camera,pitch:28,yaw:15},daylight);
   await compare(310,{...camera,pitch:-25},light('vanilla','rain','soft'));
   await compare(413,{...camera,pitch:-28},light('studio','clear','billow'));
   await compare(428,{...camera,pitch:1,yaw:-23},light('studio','snow','flat'));
   if(await gpu.render(v,camera,503,{...daylight,quick:false}))throw Error('still used preview');
   const first=gpu.render(v,camera,310,daylight),drop=gpu.render(v,camera,311,daylight),last=gpu.render(v,camera,402,daylight);
   const [a,b,c]=await Promise.all([first,drop,last]);
   if(a?.width!==310||b!==null||c?.width!==402)throw Error('latest frame queue');
   const stale=gpu.render(v,camera,640,daylight);
   v.cells.fill(0);v.packKey+='_empty';
   if(gpu.available(v)||!await gpu.prepare(v,camera,daylight)||await stale)throw Error('stale model table');
   const empty=await gpu.render(v,camera,210,daylight);
   if(empty.depth.some(Boolean))throw Error('old geometry survived');
   // High, shallow entry from above and from the far world edge. A
   // single-precision epsilon is smaller than one ULP at this ceiling.
   const high=C.makeVolume(64,128,384);
   high.box(0,255,0,64,1,128,'mc:oak_planks');
   high.box(20,256,37,12,4,22,'mc:oak_log');
   v=high.data;await C.prepareVolume(v);
   if(!await gpu.prepare(v,camera,daylight))throw Error(gpu.reason);
   for(const [y,z,pitch,yaw] of [[261,2,7,0],[271,131,23,-181],[355,2,68,0]]){
    await compare(368,{...camera,pos:[32,y,z],pitch,yaw,shift:[640,360],f:910},daylight);
    if(frames.at(-1).solid<20000)throw Error('high terrain vanished');
   }
   const interrupted=gpu.render(v,camera,480,daylight);
   gpu.stop();if(await interrupted||gpu.available(v))throw Error('stopped worker published');
   return {frames};
  }finally{gpu.stop();cpu.stop()}
 });
 if(result.reason){
  assert.notEqual(process.env.ATH_REQUIRE_GPU,'1',result.reason);
  assert.match(result.reason,/unavailable|unavailable on this hardware|software graphics|^Unavailable$/i);
  console.log('GPU unavailable, exercising CPU compatibility path',result.reason);
 }else{
  assert.ok(result.frames[0].solid>1000);
  for(const m of result.frames)assert(m.mean<1.5&&m.colour<.01&&m.depth<.004,JSON.stringify(m));
  console.log('PASS hardware colours and depth',JSON.stringify(result.frames));
 }
 const ready=()=>p.waitForFunction(()=>{
  const f=A.space;
  return f?.frame?.pic&&!f.loading&&!f.inFlight&&!f.pendingFrame&&!f.frame.live&&
    f.presented===f.seq&&f.frame.pic.width===f.quality.width(false);
 });
 const launch=async()=>{
  await p.locator('[data-action="begin-3d"]:visible').first().click();
  await p.click('[data-action="choose-world"][data-val="orchard"]');
  await p.waitForFunction(()=>A.space?.stands.length&&A.space.frame?.cam.distance<10);
  await ready();
 };
 await launch();
 await p.waitForFunction(()=>document.querySelector('#preview-backend').dataset.state!=='starting');
 const backend=()=>p.getAttribute('#preview-backend','data-state');
 if(result.frames)assert.equal(await backend(),'gpu');
 await shot(p,'navigation-hardware');
 const check=await p.evaluate(async()=>{
  const f=A.space,{pic,cam,lamp,light}=f.frame;
  const saved=[f.draft.actors,f.stands];
  try{
   f.draft.actors=[];f.stands=[];
   for(let i=0;i<5;i++){
    const s=structuredClone(saved[1][0]),a=structuredClone(saved[0][0]);
    s.id=a.id='preview-'+i;
    s.at[0]+=(i-2)*.82;s.at[2]+=Math.abs(i-2)*1.2;
    s.heading+=i*7;
    if(i%2){a.armor={helmet:'diamond',chest:'diamond',legs:'diamond',boots:'diamond'};a.glint=true}
    f.stands.push(s);f.draft.actors.push(a);
   }
   const checks=[];
   for(const live of [true,false]){
    C.resetRigCache();
    const primed=await f.cast.prime(pic.width,cam,light,lamp,live);
    const render=ready=>C.renderStands(f,pic,cam,light,lamp,live,ready).toDataURL();
    const a=render(primed);C.resetRigCache();checks.push(a===render(null));
    if(primed){
     f.stands[0].heading+=45;
     const updated=render(primed);C.resetRigCache();checks.push(updated===render(null));
     f.stands[0].heading-=45;
    }
   }
   return checks;
  }finally{[f.draft.actors,f.stands]=saved;f.render()}
 });
 assert.ok(check.every(Boolean),'parallel or edited actors differed from the synchronous composite');
 await ready();
 const spin=async()=>{
  const b=await p.locator('#worldview').boundingBox();
  const x=b.x+b.width/2,y=b.y+b.height/2;
  await p.mouse.move(x,y);await p.mouse.down({button:'right'});
  await p.mouse.move(x+61,y+8,{steps:10});await p.mouse.up({button:'right'});
  await ready();
 };
 await p.evaluate(()=>{
  const f=A.space,prev=f.preview.render;
  let resume=null;
  window.probe={busy:0,peak:0,draws:0,settled:0};
  f.preview.render=async(...args)=>{
   if(!args[3].quick){
    probe.settled++;
    const pending=prev(...args);
    if(resume){probe.late=true;resume();resume=null}
    return pending;
   }
   probe.peak=Math.max(probe.peak,++probe.busy);probe.draws++;
   if(probe.delay)await new Promise(r=>{resume=r});
   else await new Promise(r=>setTimeout(r,34));
   try{return await prev(...args)}finally{probe.busy--}
  };
 });
 const initial=await p.evaluate(()=>A.space.frame.cam.yaw);
 await spin();
 const metrics=await p.evaluate(()=>({...probe,yaw:A.space.frame.cam.yaw,pic:A.space.frame.pic.width}));
 assert.equal(metrics.peak,1);assert.equal(metrics.busy,0);
 assert.ok(metrics.draws>0&&metrics.settled>0);assert.notEqual(metrics.yaw,initial);
 await ui.choose(p,'#preview-backend','cpu');await ready();assert.equal(await backend(),'cpu');
 await ui.choose(p,'#preview-quality','half');
 // Hold the motion request until the final full-resolution frame is
 // already queued. A late preview used to cancel it and freeze the view.
 await p.evaluate(()=>{probe.delay=true;probe.yaw=A.space.frame.cam.yaw});
 await spin();
 assert.ok(await p.evaluate(()=>{probe.delay=false;return probe.late&&probe.yaw!==A.space.frame.cam.yaw}));
 assert.equal(await p.evaluate(()=>A.space.frame.pic.width),metrics.pic);
 assert.equal(await p.evaluate(()=>localStorage.getItem('athumbnail.viewfinder.graphics')),'cpu');
 // Drop hardware on the first moving request. A final CPU frame must
 // still arrive, without resetting the workspace or changing user choices.
 await p.evaluate(()=>{
  let failed=false;
  C.navigationGPU=()=>({
   prepare:async()=>true,available:()=>!failed,stop(){},
   render:async()=>{failed=true;return null},
   get reason(){return failed?'Lost WebGL test context':''}
  });
 });
 await ui.choose(p,'#preview-backend','auto');await ready();
 assert.equal(await backend(),'gpu');await spin();
 assert.equal(await backend(),'cpu');
 assert.equal(await p.inputValue('#preview-quality'),'half');
 assert.equal(await p.evaluate(()=>A.space.stands.length),1);
 await shot(p,'navigation-fallback');
 await p.evaluate(()=>{window.closedFinder=A.space;A.stopFinder()});
 assert.equal(await p.evaluate(()=>!A.space&&!closedFinder.preview.active&&!closedFinder.renderer.workers),true);
 console.log('PASS camera coalescing, full still, CPU mode, context loss, actor parity, release',metrics);
});
