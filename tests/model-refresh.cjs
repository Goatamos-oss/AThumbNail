'use strict';
const {files}=require('../tools/vanilla-cache.cjs');
require('./editor-page.cjs')(async({p,open,assert})=>{
 for(const interrupted of [false,true]){
  let resume,network=interrupted?'offline':'slow',requests=0;
  const hold=new Promise(resolve=>{resume=resolve});
  const intercept=async route=>{
   const req=route.request(),f=files.get(req.url());
   if(f?.models?.some(m=>req.headers().range==='bytes='+m.start+'-'+(m.end-1))){
    requests++;
    if(network==='offline')return route.abort();
    if(network==='slow')await hold;
   }
   await route.fallback();
  };
  // Use a separate version on the second pass so cached metadata cannot
  // hide the outage. Resource replies still come from the local cache.
  await p.route('**/client.jar',intercept);
  try{
   await open('F001');
   await p.evaluate(async interrupted=>{
    if(interrupted)await C.selectPack('1.21.11');
    const builder=C.sceneBuilder;
    C.sceneBuilder=id=>{
     const scene=builder(id),v=scene.world;
     window.modelKey=C.paletteMaterial('minecraft:chest[type=single,facing=north]');
     v.ids[modelKey]=v.palette.length;v.palette.push([70,70,70,0]);v.cells[0]=v.ids[modelKey];
     return scene;
    };
    await A.viewActions['scene-view']('orchard',null,{seed:true,pane:'stage'});
   },interrupted);
   const retry=p.locator('#retry-blocks');
   await p.waitForFunction(()=>{
    const d=A.space;
    return d?.frame&&d.stands.length&&d.frame.pic.width===d.quality.width(false)&&d.frame.cam.distance<11;
   });
   assert.ok(requests>0);
   assert.equal(await retry.isVisible(),interrupted);
   const prev=await p.evaluate(()=>{
    const d=A.space;
    d.opt.angle+=17;d.tune.azimuth+=22;d.render();
    window.record=()=>[d.opt.angle,d.tune.azimuth,d.stands[0].id,d.stands[0].at.slice(),d.staging.id()];
    window.oldWorld=d.data.world;
    return {model:oldWorld.models[oldWorld.ids[modelKey]],record:record(),missing:oldWorld.missingRules};
   });
   assert.equal(prev.missing,true);assert.equal(prev.model,3);
   const before=requests;
   network='ready';resume();
   if(interrupted)await retry.click();
   await p.waitForFunction(()=>{
    const d=A.space;
    return !d.data.world.missingRules&&d.presented===d.seq&&d.frame.pic.width===d.quality.width(false);
   });
   assert.equal(await retry.isVisible(),false);
   assert.deepEqual(await p.evaluate(()=>{
    const w=A.space.data.world;
    return [w!==oldWorld,w.cells===oldWorld.cells,w.models[w.ids[modelKey]],record()];
   }),[true,true,4,prev.record]);
   assert.equal(requests>before,interrupted);
   console.log(interrupted?'Explicit retry after disconnect':'Late model data', '· camera, light, stage and decoded cells retained');
  }finally{resume();await p.unroute('**/client.jar',intercept)}
 }
});
