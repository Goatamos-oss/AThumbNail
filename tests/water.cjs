'use strict';
const path=require('node:path'),fs=require('node:fs');
require('./editor-page.cjs')(async({p,open,assert})=>{
 await open('F001');
 const report=await p.evaluate(async()=>{
  const g=C.makeVolume(20,14,9),V=g.data;
  g.box(0,0,0,20,1,14,'mc:smooth_stone');
  g.box(0,1,6,20,1,1,'mc:quartz_block');
  const material=desc=>C.paletteMaterial(typeof desc==='string'?'minecraft:'+desc:desc);
  for(const [n,shape] of ['smooth_stone_slab[type=bottom','smooth_stone_slab[type=top','oak_stairs[facing=south,half=bottom,shape=straight','oak_fence[north=false,south=false,west=false,east=false'].entries()){
   for(const wet of [false,true]){
    const k=material(shape+',waterlogged='+wet+']');
    g.put(1+n*4+2*Number(wet),1,5,k);
   }
  }
  g.put(17,1,5,material('water[level=0]'));
  g.put(18,1,5,material('water[level=5]'));
  g.put(17,1,9,material('water[level=0]'));
  g.put(18,1,9,material('water[level=0]'));
  g.put(19,1,9,material('water[level=0]'));
  g.put(19,2,9,material('water[level=0]'));
  g.put(5,1,9,material('water[level=7]'));
  g.put(8,1,9,material('water[level=8]'));
  const same=material({Name:'minecraft:smooth_stone_slab',Properties:{type:'bottom',waterlogged:'true'}})===material('smooth_stone_slab[type=bottom,waterlogged=true]');
  await C.prepareVolume(V);
  const light={style:'vanilla',light:[1,1,1],haze:0},cam={pos:[10,4,-4],yaw:0,pitch:13,shift:[640,360],f:830};
  const ray=(x,y,z,angle=0)=>{
   const depth=new Float32Array(1);
   const color=C.raycast(V,{...cam,pos:[x,y,z],pitch:angle},1,1,light,depth);
   return [Number(depth[0].toFixed(3)),...color.slice(0,3)];
  };
  const at=(x,y,z)=>ray(x,y,z,90);
  const pairs=[
   [ray(1.5,1.24,4.5),ray(3.5,1.24,4.5)],
   [ray(1.5,1.75,4.5),ray(3.5,1.75,4.5)],
   [ray(1.5,1.94,4.5),ray(3.5,1.94,4.5)],
   [at(1.5,2.4,5.5),at(3.5,2.4,5.5)],
   [ray(5.5,1.24,4.5),ray(7.5,1.24,4.5)],
   [ray(5.5,1.75,4.5),ray(7.5,1.75,4.5)],
   [at(5.5,2.4,5.5),at(7.5,2.4,5.5)],
   [at(9.5,2.4,5.25),at(11.5,2.4,5.25)],
   [at(9.5,2.4,5.75),at(11.5,2.4,5.75)],
   [ray(13.15,1.45,4.5),ray(15.15,1.45,4.5)],
  ];
  const fluid=(x,y,z,level,above=.6)=>{
   const ptr=g.offset(x,1,z);
   const value=C.createWater(V,{pos:[x+above,1+y,z]},light)(x,1,z,ptr,level,0,1e-9,1,0,1,false,2);
   return !!value;
  };
  const surface=[fluid(17,.881,9,8),fluid(17,.91,9,8),fluid(19,.94,9,8),fluid(5,.125,9,1),fluid(8,.85,9,8),fluid(18,.6,5,3,.02),fluid(18,.6,5,3,.98)];
  const shot=C.rayImage(V,cam,992,light);
  const next={...light,sun:[-.52,.57,.62],style:'studio',packShadow:3,haze:.33,soft:true,shafts:1};
  const sunny=C.rayImage(V,cam,992,{...next,waterGloss:1}),cloudy=C.rayImage(V,cam,992,next);
  const worker=C.makeRayWorker();
  const sameWorker=(await worker.render(V,cam,992,{...next,waterGloss:1})).toDataURL()===sunny.toDataURL();
  worker.stop();
  return {same,pairs,surface,sameWorker,shade:sunny.toDataURL()!==cloudy.toDataURL(),picture:shot.toDataURL(),sunny:sunny.toDataURL()};
 });
 if(process.env.ATH_QA_DIR)for(const name of ['picture','sunny'])fs.writeFileSync(path.join(process.env.ATH_QA_DIR,'water-'+name+'.png'),Buffer.from(report[name].split(',')[1],'base64'));
 assert(report.same&&report.sameWorker&&report.shade,'palette syntax, worker, reflections');
 for(const [i,[a,b]]of report.pairs.entries()){
  assert.equal(a[0],b[0],'fluid must not change occupied depth '+i);
  if([0,2,5,6,8].includes(i))assert.deepEqual(a,b,'dry face or above water '+i);
  else assert.notDeepEqual(a,b,'water visible '+i);
 }
 assert.deepEqual(report.surface,[true,false,true,false,true,true,false]);
 assert.deepEqual(report.pairs.slice(0,9).map(a=>a[0][0]),[.5,1.5,1.5,.9,1.5,.5,.4,.9,.4]);
 console.log('PASS wet and dry slabs, treads, fence, water levels, joined flow, water highlights and worker parity');
});
