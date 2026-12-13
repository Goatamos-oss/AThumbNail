'use strict';
const fs=require('fs'),path=require('path');
const {unzipSync}=require('../editor/vendor/fflate-0.8.2.js');
// Optional local client files let maintainers compare every block state.
// Nothing from the models or the client's JSON is bundled in this project.
function blockTable(ver){
 const file=process.env.ATHUMBNAIL_RESOURCES&&path.join(process.env.ATHUMBNAIL_RESOURCES,'vanilla-'+ver+'.jar');
 if(!file||!fs.existsSync(file))return [];
 const data=unzipSync(fs.readFileSync(file),{filter:e=>/^assets\/minecraft\/(?:blockstates|models\/block)\/[a-z0-9_]+\.json$/.test(e.name)});
 const get=k=>JSON.parse(Buffer.from(data['assets/minecraft/'+k+'.json']));
 const rows=[];
 for(const key in data){
  if(!/blockstates\/.*_(slab|stairs)\.json$/.test(key))continue;
  const name=key.split('/').at(-1).slice(0,-5),items=get('blockstates/'+name).variants;
  for(const [state,variants] of Object.entries(items)){
   const v=Array.isArray(variants)?variants[0]:variants;
   const m=get('models/'+v.model.replace('minecraft:',''));
   const faces=m.textures;
   const top=faces.top||faces.end||faces.all;
   const textures=[faces.side||faces.all,top,faces.bottom||top].map(k=>k?.split('/').at(-1));
   let boxes=m.elements,of=m;
   for(let t=0;!boxes&&of.parent&&t<7;t++){
    of=get('models/'+of.parent.replace('minecraft:',''));boxes=of.elements;
   }
   if(!boxes||!textures.every(Boolean))throw Error('Unresolved model '+name+' '+state);
   // Check occupied octants after the model's X and Y quarter turns.
   let mask=0;
   for(let k=0;k<8;k++){
    let x=k&1,y=k>>1&1,z=k>>2;
    const inside=boxes.some(b=>[x,y,z].every((n,i)=>b.from[i]<n*8+4&&b.to[i]>n*8+4));
    if(!inside)continue;
    for(let i=0;i<(v.x||0);i+=90)[y,z]=[z,1-y];
    for(let i=0;i<(v.y||0);i+=90)[x,z]=[1-z,x];
    mask|=1<<(x+y*2+z*4);
   }
   rows.push([name,state,textures,mask]);
  }
 }
 return rows;
}
require('./editor-page.cjs')(async({p,open,assert})=>{
 await open('F001');
 for(const version of ['26.2','1.21.11','26.3']){
  const rows=blockTable(version);if(!rows.length)continue;
  const report=await p.evaluate(async({rows,version})=>{
   if(C.pack.version!==version)await C.selectPack(version);
   const faults=[],types=new Set(),keys=new Set();
   for(const [name,state,expected,mask] of rows){
    const k=C.worldMaterial({Name:'minecraft:'+name,Properties:Object.fromEntries(state.split(',').map(s=>s.split('=')))});
    const alt=C.worldMaterial('minecraft:'+name+'['+state+']');
    const [key,code]=k.split('@'),[a,b=a,c=b]=C.blockFaces(key);
    const boxes=code?C.blockBoxes(code):[[0,0,0,1,1,1]];
    let bits=0;
    for(let t=0;t<8;t++){
     const mid=[t&1,t>>1&1,t>>2].map(v=>v*.5+.25);
     if(boxes.some(b=>mid.every((v,i)=>v>b[i]&&v<b[i+3])))bits|=1<<t;
    }
    const ids=[a,b,c];
    if(bits!==mask||String(ids)!==String(expected)||alt!==k||ids.some(t=>!C.texSrc('block/'+t))){
     types.add(name);
     if(faults.length<6)faults.push([name,state,k,String(ids),String(expected),bits,mask]);
    }
    keys.add(name);
   }
   return {errors:[...types],faults,count:keys.size};
  },{rows,version});
  console.log('Local Java '+version+' · '+report.count+' slabs and stairs · '+rows.length+' states');
  assert.deepEqual(report.errors,[],JSON.stringify(report.faults));
 }
 await p.evaluate(()=>C.selectPack('26.2'));
 // The first study seat is exactly on the x=64 boundary. Selecting
 // the closest centre instead used to discard the stored player pose.
 const study=await p.evaluate(async encoded=>{
  const f=new File([Uint8Array.from(atob(encoded),c=>c.charCodeAt(0))],'Block-Study.zip');
  const file=await C.openWorld([f]),d=await file.sample();
  await C.prepareVolume(d.world);
  const seat=C.playerView(d),cam={...C.orbitCamera(seat),java:true};
  const view=C.rayImage(d.world,cam,640,{style:'vanilla',captureDepth:true});
  const heights=[[69.5,65.5,62.5],[64.5,66,62.5],[59.5,66,62.5]].map(pos=>{
   const pt=C.projectPoint(cam,pos.map((n,i)=>n-d.origin[i]));
   return C.sceneSupport(view,cam,d,pt.x,pt.y)?.at[1];
  });
  return [d.place.kind,d.chunks,d.failed,cam.yaw,cam.pitch,heights];
 },Buffer.from(require('../tools/block-study.cjs')()).toString('base64'));
 assert.deepEqual(study,['player',64,0,0,18,[65.5,66,66]]);
 const out=await p.evaluate(async()=>{
  // A real ZIP containing a region with both nibble orders. Light and
  // block state must survive the reader's cached radius changes.
  const str=s=>[0,s.length,...new TextEncoder().encode(s)];
  const terrain=[10,0,0,9,...str('sections'),10,0,0,0,1,1,...str('Y'),2,
   10,...str('block_states'),9,...str('palette'),10,0,0,0,1,8,...str('Name'),...str('minecraft:smooth_stone_slab'),
   10,...str('Properties'),8,...str('type'),...str('top'),0,0,0,
   7,...str('SkyLight'),0,0,8,0,...new Uint8Array(2048).fill(0xa7),
   7,...str('BlockLight'),0,0,8,0,...new Uint8Array(2048).fill(0xb2),0,0];
  const chunk=fflate.zlibSync(Uint8Array.from(terrain)),region=new Uint8Array(3*4096),v=new DataView(region.buffer);
  v.setUint32(0,513);v.setUint32(8192,chunk.length+1);region[8196]=2;region.set(chunk,8197);
  const zip=new File([fflate.zipSync({'slabs/region/r.0.0.mca':region})],'slabs.zip');
  const open=await C.openWorld([zip]);
  const data=await open.sample(),W=data.world;
  const i=W.cells.findIndex(n=>n!==0);
  await C.prepareVolume(W);
  const top=[W.models[W.cells[i]],W.geometry[W.cells[i]][0][1],W.skyLight[i>>1],W.blockLight[i],W.blockLight[i+1]];
  const grid=C.makeVolume(16,14,8);
  grid.box(0,0,0,16,1,14,'mc:oak_planks');
  const key=(k,v)=>C.worldMaterial('minecraft:'+k+'['+v+']');
  const slabs=['bottom','top','double'];
  for(let j=0;j<3;j++)for(let x=2;x<=12;x+=2){
   const name=['smooth_stone','smooth_quartz','cut_sandstone','purpur','stone_brick','oak'][x/2-1]+'_slab';
   grid.put(x,1,4+j*2,key(name,'type='+slabs[j]));
  }
  for(let k=0;k<5;k++)grid.put(2+k*2,1,10,key('oak_stairs','facing=north,half=bottom,shape='+['straight','inner_right','inner_left','outer_right','outer_left'][k]));
  const V=grid.data;await C.prepareVolume(V);
  const state={origin:[0,0,0],world:V};
  function shoot(pos,pitch,yaw=0){
   const cam={pos,yaw,pitch,shift:[640,360],f:745,java:true};
   const pic=C.rayImage(V,cam,16,{captureDepth:true,style:'vanilla'});
   // Use an odd sample raster for a true centre ray.
   const depth=new Float32Array(1);
   C.raycast(V,cam,1,1,{style:'vanilla'},depth);
   const hit=C.sceneSupport({width:1,height:1,depth},cam,state,640,360);
   return [+depth[0].toFixed(3),hit?.at[1]];
  }
  const heights=[4,6,8].map(z=>shoot([2.5,6,z+.5],90));
  const tread=[10.25,10.75].map(z=>shoot([2.3,6,z],90));
  const free=shoot([2.5,1.75,1],0),filled=shoot([2.5,1.25,1],0);
  const cam={pos:[7.5,4,.5],yaw:0,pitch:17,f:719,shift:[640,350],java:true};
  const photo=C.rayImage(V,cam,960,{style:'vanilla',light:[1,1,1],haze:0,captureDepth:true});
  const lane=C.makeRayWorker();
  const image=await lane.render(V,cam,960,{style:'vanilla',light:[1,1,1],haze:0,captureDepth:true});
  lane.stop();
  return {top,heights,tread,free,filled,match:photo.depth.every((n,i)=>n===image.depth[i])&&photo.toDataURL()===image.toDataURL(),
   url:photo.toDataURL()};
 });
 if(process.env.ATH_QA_DIR)fs.writeFileSync(path.join(process.env.ATH_QA_DIR,'slabs.png'),Buffer.from(out.url.split(',')[1],'base64'));
 assert.deepEqual(out.top,[3,.5,0xa7,2,11]);
 assert.deepEqual(out.heights,[[4.5,1.5],[4,2],[4,2]]);
 assert.deepEqual(out.tread,[[4,2],[4.5,1.5]]);
 assert.equal(out.free[0],5);assert.equal(out.filled[0],3);assert.equal(out.match,true);
 console.log('Block rendering OK · ZIP · light nibbles · upper/lower/double · stair support · unobstructed rays · worker parity');
});
