'use strict';
const fs=require('fs'),path=require('path');
require('./editor-page.cjs')(async({p,open,assert})=>{
 await open('F001');
 for(const version of ['1.21.11','26.3','26.2']){
  const {count,errors}=await p.evaluate(async version=>{
   if(C.pack.version!==version)await C.selectPack(version);
   const rules=await C.vanilla.prepareModels(version),errors=[];
   let count=0;
   if(!rules)throw Error('Cannot access the verified test metadata');
   for(const [name,raw] of rules.states){
    const k=C.paletteMaterial('minecraft:'+name);
    if(k.indexOf('@')===k.lastIndexOf('@'))continue;
    const data=typeof raw==='string'?JSON.parse(raw):raw;
    const inputs=Object.keys(data.variants||{});
    const special={
     bamboo:['age=0,leaves=none','age=1,leaves=small','age=1,leaves=large'],
     leaf_litter:[1,2,3,4].map(n=>'segment_amount='+n+',facing=south'),
     redstone_wire:['east=none,north=up,south=side,west=none','east=none,north=none,south=none,west=none']
    };
    if(!inputs.length&&special[name])inputs.push(...special[name]);
    if(!inputs.length)inputs.push('north=true,east=false,south=true,west=false,up=true,facing=north,powered=false,bottom=true,in_wall=false,slot_0_occupied=true,slot_1_occupied=false,slot_2_occupied=true,slot_3_occupied=false,slot_4_occupied=true,slot_5_occupied=false');
    for(const state of inputs){
     const m=C.paletteMaterial('minecraft:'+name+'['+state+']');
     if(name==='pitcher_crop'&&/^age=[012],half=upper$/.test(state)){
      if(m!=='air')errors.push(name+' '+state+' expected empty');
      count++;continue;
     }
     const pieces=C.compileBlock(rules,m.split('@')[2]);
     if(!pieces){errors.push(name+' '+state+' shape');continue}
     for(const el of pieces){
      if(!el.box.every(Number.isFinite)||el.matrix&&!el.matrix.every(Number.isFinite))errors.push(name+' dimensions');
      for(const f of el.sides.filter(Boolean)){
       if(!C.texSrc(C.blockTileKey(f.name)))errors.push(name+' texture '+f.name);
       if(![f.us,f.vs,f.uo,f.vo].every(Number.isFinite))errors.push(name+' UV');
      }
     }
     count++;
    }
   }
   return {count,errors:[...new Set(errors)].slice(0,8)};
  },version);
  assert.deepEqual(errors,[]);assert.ok(count>=2200);
  console.log('Java',version,'·',count,'additional states, models, face mappings and UVs');
 }


const out=await p.evaluate(async()=>{
 const g=C.makeVolume(18,18,9);
 g.box(0,0,0,18,1,18,'mc:oak_planks');
 const put=(x,y,z,name)=>g.put(x,y,z,C.paletteMaterial('minecraft:'+name));
 for(const [i,name] of ['oak_log[axis=x]','oak_log[axis=z]','red_carpet','smooth_stone_slab[type=bottom]','soul_lantern[hanging=false]','candle[candles=1,lit=true]','red_stained_glass','glass'].entries())put(1+i*2,1,5,name);
 for(const [i,name] of ['oak_fence_gate[facing=north,open=true,in_wall=false]','oak_fence_gate[facing=north,open=false,in_wall=false]','oak_door','warped_door','oak_trapdoor[open=true,facing=south,half=top]','furnace[facing=north,lit=true]','barrel[facing=north,open=false]','stone_brick_wall[north=none,west=low,east=tall,south=none,up=true]'].entries()){
  const x=1+i*2;
  if(name.endsWith('_door'))for(let n=0;n<2;n++)put(x,1+n,9,name+'[open=false,hinge=left,facing=north,half='+(n?'upper':'lower')+']');
  else put(x,1,9,name);
 }
 for(let j=0;j<12;j++)put(j+2,1,14,'oak_fence[west=true,east=true,south=false,north=false]');
 put(1,1,14,'oak_planks');
 await C.prepareVolume(g.data);
 const report=Object.entries(g.data.ids).filter(([k,n])=>k.includes('@')).map(([k,n])=>[k.split('@')[2]?.split(',')[0]||k,g.data.models[n],g.data.geometry[n]?.length]);
 const cam={pos:[8.4,5.1,-3.6],yaw:0,pitch:18,shift:[640,360],f:748,java:true};
 const light={style:'vanilla',light:[1,1,1],haze:.25};
 const snap=C.rayImage(g.data,cam,1360,light);

 const worker=C.makeRayWorker(),copy=await worker.render(g.data,cam,1360,light);worker.stop();
 const ray=(x,y,z,angle=0)=>{
  const depth=new Float32Array(1),image=C.raycast(g.data,{pos:[x,y,z],yaw:0,pitch:angle,shift:[640,360],f:780},1,1,light,depth);
  return [depth[0],...image.slice(0,3)];
 };
 const window=ray(15.5,2.6,5.5,90),stained=ray(13.5,2.6,5.5,90),bare=ray(14.5,2.6,5.5,90);
 const carpet=ray(5.5,2.6,5.5,90);
 const gateOpen=ray(1.5,1.47,8),gateShut=ray(3.5,1.47,8);
 const face=(axis,side)=>C.compileBlock(C.vanilla.models('26.2'),'oak_log,axis='+axis)[0].sides[side].name;
 const log=[face('x',0),face('x',2),face('z',4),face('y',3)];
 return {report,image:snap.toDataURL(),match:snap.toDataURL()===copy.toDataURL(),window,bare,stained,carpet,gateOpen,gateShut,log};
});
 if(process.env.ATH_QA_DIR)fs.writeFileSync(path.join(process.env.ATH_QA_DIR,'model-rows.png'),Buffer.from(out.image.split(',')[1],'base64'));
 assert.ok(out.report.every(([name,model,n])=>model>=3&&n>0),JSON.stringify(out.report));
 assert.ok(out.match);
 assert.deepEqual(out.log,['oak_log_top','oak_log','oak_log_top','oak_log_top']);
 assert.deepEqual(out.window,out.bare);assert.equal(out.stained[0],out.bare[0]);assert.ok(out.stained[2]<out.bare[2]);
 assert.ok(Math.abs(out.carpet[0]-1.5375)<1e-4);
 assert.ok(out.gateOpen[0]>4&&out.gateShut[0]<2&&out.gateShut[0]>0,JSON.stringify([out.gateOpen,out.gateShut]));
 console.log('Glass, carpet, logs, gates and worker pixel parity passed');
});
