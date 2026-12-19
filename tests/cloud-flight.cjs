'use strict';
require('./editor-page.cjs')(async({p,open,assert,shot})=>{
 p.setDefaultTimeout(50000);
 await open('');
 await p.click('[data-action=begin-3d]');
 await p.click('[data-action=choose-world][data-val=forest]');
 const idle=()=>p.waitForFunction(()=>!!A.space?.frame&&!A.space.loading&&A.space.presented===A.space.seq&&!A.space.frame.live);
 await idle();
 await p.evaluate(()=>{window.f=A.space});
 assert.equal(await p.evaluate(()=>f.sky.height),192);
 await p.click('#fly-mode');
 const fly=async(y,angle,elevation)=>{
  await p.evaluate(({y,angle,elevation})=>{
   Object.assign(f.opt,{at:[142.5,y,110.4],angle,elevation,f:675,side:0,shiftY:360});
   f.render();
  },{y,angle,elevation});
  await idle();
  assert.match(await p.textContent('#view-origin'),new RegExp('Y '+y.toFixed(1)));
 };
 await fly(83.9,4,15);
 await shot(p,'forest-flight');
 await fly(83.9,4,-15);
 assert.deepEqual(await p.evaluate(()=>f.frame.cam.pos),[142.5,83.9,110.4]);
 await p.locator('#worldview').focus();
 await p.keyboard.down('Space');
 try{await p.waitForFunction(()=>f.opt.at[1]>85)}finally{await p.keyboard.up('Space')}
 await idle();
 assert.equal(await p.evaluate(()=>document.querySelector('#view-origin').textContent.includes('Y '+f.frame.cam.pos[1].toFixed(1))),true);
 await p.click('[data-action=finder-pane][data-val=sky]');
 await p.evaluate(()=>{f.sky.height=C.newSky(f,{height:84}).height});
 await fly(86,0,0);
 assert.match(await p.textContent('#view-origin'),/云层内/);
 await fly(102,0,15);
 assert.match(await p.textContent('#cloud-altitude'),/云层上方/);
 await p.click('[data-action=sky-above]');
 await idle();
 assert.equal(await p.evaluate(()=>f.sky.height),192);
 assert.match(await p.textContent('#cloud-altitude'),/云层下方/);
 await p.click('[data-action=finder-pane][data-val=light]');
 await p.click('[data-action=finder-pane][data-val=stage]');
 assert.match(await p.textContent('#view-origin'),/Y 102\.0/);
 const facts=await p.evaluate(async()=>{
  // Fully covered world-space sheet, terrain behind, tower in front.
  const g=C.makeVolume(32,32,31),v=g.data;
  g.box(0,0,0,32,1,32,'mc:stone');
  g.box(9,1,13,5,15,6,'mc:stone');
  await C.prepareVolume(v);
  const data={world:v,origin:[-512,64,32]},cam={pos:[16.5,20,16.5],yaw:0,pitch:90,shift:[640,360],f:770};
  const light=cloud=>C.cloudClimate({data,style:'vanilla',weather:'day',lights:{day:{}},sky:C.newSky({data},{cloud,height:73,coverage:100,opacity:100,body:'off',cloudDepth:6})},
   {style:'vanilla',haze:0,exposure:1,shadow:0,sun:[0,1,0],quick:true,captureDepth:true});
  const gpu=C.navigationGPU(),worker=C.makeRayWorker(1);
  const ready=await gpu.prepare(v,cam,light('volume'));
  const pixels=x=>x.getContext('2d').getImageData(0,0,x.width,x.height).data;
  const result={ready,reason:gpu.reason,rows:[]};
  try{
   const plain=await worker.render(v,cam,257,light('off')),base=pixels(plain);
   for(const cloud of ['flat','volume','soft','billow']){
    const l=light(cloud),img=await worker.render(v,cam,257,l),rgb=pixels(img);
    const gl=ready?pixels(await gpu.render(v,cam,257,l)):rgb;
    let leaked=0,changed=0,mismatch=0,near=0;
    for(let i=0,j=0;i<img.depth.length;i++,j+=4){
     if(img.depth[i]!==plain.depth[i])throw Error('Cloud changed block picking');
     if(img.depth[i]&&img.depth[i]<7){
      near++;if(rgb[j]!==base[j])leaked++;
     }
     if(img.depth[i]>15&&Math.abs(rgb[j]-base[j])>30)changed++;
     if(Math.abs(rgb[j]-gl[j])>7)mismatch++;
    }
    result.rows.push({cloud,changed,near,leaked,mismatch:mismatch/img.depth.length});
   }
   // At an exact grid seam the ray can be parallel to two slab faces.
   const inside={...cam,pos:[12,11,12],pitch:0};
   const env=C.createSky(v,inside,light('volume'),()=>.5);
   result.parallel=Array.from(env.sky(0,0,1,0,0,0));
   result.below=Array.from(C.createSky(v,{...inside,pos:[12,8,12]},light('volume'),()=>.5).sky(0,-.2,1,0,0,0));
  }finally{gpu.stop();worker.stop()}
  return result;
 });
 if(process.env.ATH_REQUIRE_GPU)assert.ok(facts.ready,facts.reason);
 assert.ok(facts.parallel.every(x=>Number.isFinite(x)&&x>180));
 assert.deepEqual(facts.below,[0,0,0]);
 for(const row of facts.rows){
  assert.ok(row.near>200&&row.leaked===0,JSON.stringify(row));
  if(['flat','volume'].includes(row.cloud))assert.ok(row.changed>20000,JSON.stringify(row));
  assert.ok(row.mismatch<.015,JSON.stringify(row));
 }
 console.log('PASS forest flight, live coordinates, depth, cloud placement',JSON.stringify(facts));
});
