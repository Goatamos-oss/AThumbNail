'use strict';
const {stage}=require('./perform-field.cjs');
require('./perform-page.cjs')(async({p,scene,idle,assert,origin})=>{
 const path=require('node:path');
 // Exercise the same isolation opt-in as the Windows desktop. No fake
 // SharedArrayBuffer, and no browser security flags.
 await p.route(origin+'/editor/index.html',route=>route.fulfill({
  path:path.resolve(__dirname,'..','editor/index.html'),
  headers:{'Cross-Origin-Opener-Policy':'same-origin','Cross-Origin-Embedder-Policy':'require-corp'}
 }));
 await stage(p,scene,idle);
 const res=await p.evaluate(async()=>{
  const {at}=bFixture,d=A.space,q=C.perform.begin(d);
  const worker=C.makeRayWorker(1);
  const pool=C.makeRayWorker(3,{lanes:3,share:true,worldMiB:456});
  if(!crossOriginIsolated)throw Error('Expected isolated desktop scene');
  const pixels=c=>c.getContext('2d').getImageData(0,0,c.width,c.height).data;
  function equal(a,b){return a.length===b.length&&a.every((v,i)=>v===b[i])}
  const cmp=(a,b)=>!!a&&!!b&&equal(pixels(a),pixels(b))&&equal(a.depth,b.depth);
  const before=JSON.stringify(d.buildPlan);
  const cam=d.frame.cam,light={...d.frame.light,style:'studio',quick:false,sun:[-.3,.81,.5],shadow:1,packShadow:1,captureDepth:true};
  let full=0,deltas=0,first,stale,grids=0;
  const stripes=(r,w=400)=>r.render(d.data.world,cam,w,light,true);
  const post=Worker.prototype.postMessage;
  function trace(r){return r.render(d.data.world,cam,256,light)}
  const probe=async()=>{
   const w=C.makeRayWorker(1);try{return await trace(w)}finally{w.stop()}
  };
  try{
   await (await q.outputReady)(false);
   q.world.set('creative');first=await trace(worker);
   Worker.prototype.postMessage=function(m,...rest){
    if(m?.world?.cells){
     if(m.world.cells.buffer instanceof SharedArrayBuffer)grids++;
     full++;
    }
    if(m?.patchOnly)deltas++;
    return post.call(this,m,...rest);
   };
   const prior=await stripes(pool);full=0;
   // Exercise edits arriving during a full CPU render, which may still
   // be reading the previous shared buffer. Ensure the previous image is
   // intact and new terrain is visible even to a late-joining third lane.
   const beforeEdit=stripes(pool);
   // Alternate new palette entries, transparent materials and emitters
   // without allowing the camera to finish each preceding readback.
   const changes=['air','glass','redstone_block','cobweb','glowstone','stone','air'];
   for(const [i,value] of changes.entries()){
    // Start through the public interaction so cancel has a journal to restore.
    if(!i){q.tick({attack:true});q.tick({});if(!q.world.changes)throw Error('Missing first edit')}
    else d.blocks.commit([{at:at(0,1,3),value},{at:at(0,2,3),value}],true);
    await q.world.settle();worker.syncWorld(d.data.world);pool.syncWorld(d.data.world);
    if(!i)stale=q.outputReady;
   }
   Worker.prototype.postMessage=post;
   const oldFrame=cmp(prior,await beforeEdit);
   const newFrame=cmp(await stripes(pool),await stripes(worker));
   const lateJoin=cmp(await stripes(pool,560),await stripes(worker,560));
   q.freeze();
   const old=await stale;
   if(old&&await old(true))throw Error('A superseded camera was shown');
   const latest=await q.outputReady;
   const frame=await latest(false);
   const independent=d.lensPreview();
   let exact;
   try{
    const full=await independent.frame({opt:q.output.opt,travel:0,look:{tune:d.tune,finish:d.finish,weather:d.weather,style:d.style,profile:d.profile,focus:q.output.focus}},384);
    exact=C.platformCrop(await full(q.output.lensFX,false),d.draft);full.stop();
   }finally{independent.stop()}
   const after=await trace(worker),fresh=await probe();
   const report={full,deltas,grids,oldFrame,newFrame,lateJoin,changed:!cmp(first,after),shadowAndDepth:cmp(fresh,after),
    heldShot:equal(pixels(frame),pixels(exact)),last:latest.buildRevision===d.buildRevision};
   q.close(false);await d.blocks.settle();
   return {...report,restored:before===JSON.stringify(d.buildPlan)};
  }finally{Worker.prototype.postMessage=post;worker.stop();pool.stop()}
 });
 console.log('patches',JSON.stringify(res));
 assert(res.changed&&res.shadowAndDepth&&res.heldShot&&res.restored&&res.last);
 assert(res.grids>=2&&res.oldFrame&&res.newFrame&&res.lateJoin);
 assert(res.deltas>=28);assert.equal(res.full,0);
 console.log('PASS rapid mixed-block updates, shadow and depth parity, obsolete camera, freeze and cancellation');
});
