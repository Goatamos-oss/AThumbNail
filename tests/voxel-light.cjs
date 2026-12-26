'use strict';
const fs=require('node:fs'),path=require('node:path');
const save=(name,data)=>process.env.ATH_QA_DIR&&fs.writeFileSync(path.join(process.env.ATH_QA_DIR,'voxel-'+name+'.png'),Buffer.from(data.split(',')[1],'base64'));
require('./editor-page.cjs')(async({p,open,assert})=>{
 const errors=[];p.on('pageerror',err=>errors.push(err.message));
 await open('');
 await p.locator('[data-action="begin-3d"]:visible').first().click();
 await p.click('[data-action="choose-world"][data-val="orchard"]');
 await p.waitForFunction(()=>A.space?.frame?.cam&&A.space.frame.pic&&!A.space.frame.live&&A.space.presented===A.space.seq&&!A.space.inFlight&&!A.space.loading);
 const result=await p.evaluate(async()=>{
  const g=C.makeVolume(36,36,20),v=g.data,mat=(name,props={})=>C.blockStates.material(name,{...C.blockStates.standard(name),...props});
  const plank=mat('oak_planks'),cobble=mat('cobblestone'),brick=mat('stone_bricks'),glass=mat('glass'),torch=mat('wall_torch',{facing:'north'});
  g.box(0,0,0,36,2,36,mat('grass_block'));
  g.box(4,1,2,28,1,21,plank);
  g.box(6,2,15,24,6,1,brick);
  g.box(14,2,10,1,6,6,cobble);
  g.box(14,7,9,15,1,7,plank);
  for(const x of [9,13,19,25])g.box(x,2,10,1,5,1,mat('oak_log'));
  g.box(14,2,9,1,5,1,brick);
  g.box(22,2,11,2,1,2,mat('stone'));
  g.box(8,2,12,2,2,2,brick);
  g.put(12,3,12,glass);g.put(11,2,12,mat('stone_slab'));
  g.put(21,4,14,torch);g.put(17,3,15,mat('redstone_lamp',{lit:'true'}));g.put(11,3,15,mat('redstone_lamp',{lit:'false'}));
  const at=(x,y,z)=>x+z*36+y*1296,lights=[[17,3,15],[17,3,14],[11,3,15],[21,4,14],[18,4,11],[13,3,11]];
  await C.prepareVolume(v);
  const view={data:{world:v,origin:[0,0,0]},style:'vanilla',weather:'day',lights:{day:{}}};
  const camera={pos:[16.6,4.62,3.21],yaw:-3,pitch:11,shift:[640,360],java:true,f:691};
  const light=(time,style='vanilla')=>C.cloudClimate({...view,style,sky:C.newSky(view,{weather:'clear',cloud:'flat'})},
    {style,haze:.31,shadow:1,exposure:1,sun:[-.3,.81,.5],quick:true,captureDepth:true,...C.timeLight(time)});
  const gpu=C.navigationGPU(),cpu=C.makeRayWorker(1);
  const metrics=[],images={},measures=lights.map(point=>v.blockLight?.[at(...point)]||0);
  try{
   if(!await gpu.prepare(v,camera,light(720)))throw Error('GPU '+gpu.reason);
   for(const [label,time,style,era=21] of [['day',720],['night',0],['night8',0,'vanilla',8],['night12',0,'vanilla',12],['studio',720,'studio'],['day2',720]]){
    const l={...light(time,style),voxelEra:era},w=976;
    const a=await gpu.render(v,camera,w,l),b=await cpu.render(v,camera,w,l),c=await cpu.render(v,camera,w,{...l,quick:false});
    if(!a||!b||!c)throw Error('frame '+gpu.reason);
    const pixels=pic=>pic.getContext('2d').getImageData(0,0,pic.width,pic.height).data;
    const x=pixels(a),y=pixels(b),z=pixels(c);
    let ab=0,bc=0,n=0,worst=0;
    for(let i=0;i<x.length;i+=4){
     if(!a.depth[i>>2]||!b.depth[i>>2])continue;
     const dif=(u,v)=>Math.max(Math.abs(u[i]-v[i]),Math.abs(u[i+1]-v[i+1]),Math.abs(u[i+2]-v[i+2]));
     const delta=dif(x,y);ab+=delta;if(delta>8)worst++;
     bc+=dif(y,z);n++;
    }
    metrics.push([label,+((ab/n).toFixed(3)),+((bc/n).toFixed(3)),+((worst/n).toFixed(4))]);
    if(label!=='day2'){images[label]=c.toDataURL();images[label+'GPU']=a.toDataURL()}
    if(label==='day2'&&images.dayGPU!==a.toDataURL())throw Error('day changed on return');
   }
  }finally{gpu.stop();cpu.stop()}
  return {metrics,images,measures};
 });
 console.log('light levels',result.measures,'GPU - CPU quick, CPU quick - still, fraction >8',result.metrics);
 for(const [key,data] of Object.entries(result.images))save(key,data);
 if(!process.env.ATH_LIGHT_STUDY){
  assert.notEqual(result.images.night,result.images.night8);assert.notEqual(result.images.night8,result.images.night12);
  assert.deepEqual(result.measures.slice(0,4),[15,14,0,14]);
  assert.ok(result.metrics.filter(([k])=>k!=='studio').every(([,ab,bc,ratio])=>ab<1&&bc<1&&ratio<.02));
 }
 assert.deepEqual(errors,[]);
});
