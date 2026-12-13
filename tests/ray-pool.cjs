'use strict';
// Compare the striped worker against one uninterrupted camera, including
// non-aligned widths, a last partial shaft cell, and queued frame drops.
require('./editor-page.cjs')(async({p,open,assert})=>{
 await open('F001');
 const result=await p.evaluate(async()=>{
  const g=C.makeVolume(25,28,14),V=g.data;
  const block=name=>C.paletteMaterial('minecraft:'+name);
  g.box(0,0,0,25,2,28,'mc:stone');
  g.box(0,2,13,25,5,2,'mc:oak_planks');
  g.box(0,2,3,25,1,3,block('water[level=0]'));
  for(let i=0;i<25;i++){
   g.put(i,2,6,block('stone_slab[type='+(i%2?'top':'bottom')+',waterlogged=true]'));
   g.put(i,2,7,block('oak_stairs[facing=north,half=bottom,shape=straight]'));
   if(i%2===0)g.box(i,3,8,1,6,1,'mc:oak_log');
   else g.put(i,3,8,block('red_tulip'));
  }
  await C.prepareVolume(V);
  const d={data:{world:V,origin:[209000,0,0]},style:'studio',weather:'day',lights:{day:{}}};
  const cam={pos:[12.6,4.25,1.1],yaw:4,pitch:4,shift:[621,360],java:true,f:663};
  const sun=[0,.28,.96];
  const shade=(weather,cloud)=>C.cloudClimate({...d,sky:C.newSky(d,{weather,cloud})},
   {style:'studio',haze:.32,shadow:1,exposure:1,sun,shafts:1,packShadow:2,soft:true,captureDepth:true});
  const light=shade('clear','soft'),test=C.makeRayWorker(),single=C.makeRayWorker(1);
  const n=C.rayBudget(V),budgets=[C.rayBudget(V,2,8),C.rayBudget(V,12,2),C.rayBudget(V,12,8),C.rayBudget(V,4,4)];
  const frames=[];
  try{
   let first;
   for(const [w,l] of [[563,light],[756,shade('rain','volume')],[611,{...light,quick:true}],[1261,light],[367,shade('snow','flat')],[911,{...light,shafts:0}],[413,{...light,style:'vanilla',packShadow:null,shafts:0}]]){
    const a=await single.render(V,cam,w,l),b=await test.render(V,cam,w,l);
    if(w===563)first=a;
    const exact=a.toDataURL()===b.toDataURL(),z=a.depth.every((n,i)=>n===b.depth[i]);
    frames.push([w,exact,z,test.workers===n]);
   }
   const one=test.render(V,cam,563,light,true);
   const drop=test.render(V,cam,759,light);
   const last=test.render(V,cam,563,light);
   const [a,b,c]=await Promise.all([one,drop,last]);
   if(first.toDataURL()!==a.toDataURL()||b!==null||first.toDataURL()!==c.toDataURL())throw Error('stream queue');
   const stopped=test.render(V,cam,1207,light),queued=test.render(V,cam,810,light);
   test.stop();if(await stopped||await queued||test.workers)throw Error('stop');
   const restarted=await test.render(V,cam,563,light);
   if(first.toDataURL()!==restarted.toDataURL())throw Error('restart');
   // Changing the pack invalidates every worker's world, including
   // workers that were not needed at the smaller preview size.
   V.packKey+='_changed';V.cells.fill(0);
   await test.render(V,cam,96,light);
   const empty=await test.render(V,cam,563,light);
   if(empty.depth.some(Boolean)||empty.toDataURL()===first.toDataURL())throw Error('stale geometry');
  }finally{test.stop();single.stop()}
  return {n,budgets,frames};
 });
 assert.deepEqual(result.budgets,[1,1,4,2]);
 assert(result.frames.every(t=>t.slice(1).every(Boolean)),JSON.stringify(result.frames));
 console.log('PASS '+result.n+' workers, '+result.frames.length+' identical full colour and depth images, budget, resize, cancel, restart, queue and pack change');
});
