'use strict';
// Verify the final pixels and depth rather than just the parsed JSON.
// Test the legacy entity atlases and the block models at the same rays.
require('./editor-page.cjs')(async({p,open,assert})=>{
 await open('F001');
 for(const version of ['1.21.11','26.3','26.2']){
  const m=await p.evaluate(async version=>{
   if(C.pack.version!==version)await C.selectPack(version);
   await C.vanilla.prepareModels(version);
   const g=C.makeVolume(21,18,10),V=g.data,light={style:'vanilla',light:[1,1,1],haze:0,captureDepth:true};
   const put=(x,y,z,id)=>g.put(x,y,z,C.paletteMaterial('minecraft:'+id));
   g.box(0,0,0,21,1,18,'mc:oak_planks');
   for(const [x,facing] of [[1,'north'],[3,'east'],[5,'south'],[7,'west']]){
    const [dx,dz]=({north:[0,-1],east:[1,0],south:[0,1],west:[-1,0]})[facing];
    put(x,1,4,'red_bed[facing='+facing+',part=head]');
    put(x-dx,1,4-dz,'red_bed[facing='+facing+',part=foot]');
   }
   put(9,1,4,'chest[facing=north,type=single]');
   put(11,1,4,'chest[facing=north,type=left]');put(12,1,4,'chest[facing=north,type=right]');
   put(14,1,4,'enchanting_table');
   put(16,1,4,'oak_sign[rotation=8]');put(18,1,4,'oak_sign[rotation=4]');
   put(1,1,9,'rail[shape=east_west]');
   put(3,1,9,'rail[shape=ascending_east]');
   put(4,1,9,'stone');put(4,2,9,'rail[shape=east_west]');
   put(6,1,9,'rail[shape=ascending_west]');
   put(5,1,9,'stone');put(5,2,9,'rail[shape=east_west]');
   for(let x=8;x<=12;x++){
    put(x,1,9,'smooth_stone_slab[type=bottom]');
    if(x<12)put(x,3,9,['smooth_stone_slab[type=top]','smooth_stone_slab[type=bottom]','stone','oak_trapdoor[half=top,open=false,facing=north]'][x-8]);
   }
   put(14,1,9,'oak_hanging_sign[attached=false,rotation=8]');
   put(16,1,9,'oak_hanging_sign[attached=true,rotation=8]');
   put(2,1,14,'redstone_wire[power=0,east=side,west=side,north=none,south=none]');
   put(3,1,14,'redstone_wire[power=15,east=side,west=side,north=none,south=none]');
   put(5,0,14,'grass_block');
   for(const [n,name] of ['kelp','seagrass','brain_coral[waterlogged=true]','brain_coral[waterlogged=false]'].entries())put(7+n,1,14,name);
   put(12,1,14,'potted_blue_orchid');put(13,1,14,'wheat[age=7]');
   await C.prepareVolume(V);
   const snap=(x,y,z,pitch=90,yaw=0,clearance)=>{
    const cam={pos:[x,y,z],pitch,yaw,shift:[640,360],f:780},depth=new Float32Array(1);
    const pix=C.raycast(V,cam,1,1,light,depth);
    const s=C.sceneSupport({width:1,height:1,depth},cam,{world:V,origin:[0,0,0]},640,360,clearance);
    return [+depth[0].toFixed(5),s?.at[1]??null,...pix.slice(0,3)];
   };
   const beds=[[1.5,4.28],[3.72,4.5],[5.5,4.72],[7.28,4.5],[1.5,5.5],[2.5,4.5],[5.5,3.5],[8.5,4.5]].map(([x,z])=>snap(x,3,z));
   const chests=[snap(9.5,3,4.5),snap(11.5,3,4.5),snap(12.5,3,4.5),snap(10.5,1.6,4.5,0,90),snap(13.5,1.6,4.5,0,-90),snap(11.98,1.6,3.5,0),snap(12.02,1.6,3.5,0),snap(9.5,1.6,3.5,0)];
   const signs=[snap(16.3,1.8,3.5,0),snap(18.3,1.8,3.5,0),snap(17.5,1.8,4.3,0,90)];
   const rails=[1.5,3.125,3.5,3.875,4.1,6.125,6.5,6.875].map(x=>snap(x,4,9.15));
   const space=[8.5,9.5,10.5,11.5,12.5].map(x=>snap(x,2.5,9.5)[1]);
   const headroom=[snap(8.5,2.5,9.5,90,0,2)[1],snap(8.5,2.5,9.5,90,0,2.1)[1],snap(10.5,2.5,9.5,90,0,1.45)[1]];
   const table=snap(14.5,3,4.5);
   const links=[14,16].map(x=>{
    let count=0;
    for(let j=0;j<12;j++)for(let i=0;i<32;i++){
     const depth=snap(x+(i+.5)/32,1.625+(j+.5)/32,8.9,0)[0];
     if(depth>.001&&depth<1.1)count++;
    }
    return count;
   });
   const wire=[2,3].map(x=>{
    let strongest=[0,0,0];
    for(let i=0;i<16;i++){
     const [depth,,r,g,b]=snap(x+(i+.5)/16,2,14.5);
     if(depth<1&&r>strongest[0])strongest=[r,g,b];
    }
    return strongest;
   });
   const sea=[7,8,9,10].map(x=>[V.water.levels[g.get(x,1,14)],V.models[g.get(x,1,14)]]);
   const plants=[12,13].map(x=>V.geometry[g.get(x,1,14)].length);
   return {beds,chests,signs,rails,space,headroom,table,links,wire,sea,plants,grass:snap(5.5,2,14.5)};
  },version);
  assert.ok(m.beds.every(([d,y])=>d===1.4375&&y===1.5625));
  assert.ok(m.beds.slice(0,4).every(([_d,_y,r,g,b])=>Math.min(r,g,b)>200),'four white pillows');
  assert.ok(m.beds.slice(4).every(([_d,_y,r,g,b])=>r>g*2&&r>b*2),'red blanket at the foot');
  assert.deepEqual(m.chests.map(a=>a[0]),[1.125,1.125,1.125,.5625,.5625,.5,.5,.5]);
  assert.ok(m.chests.slice(0,3).every(([_d,y,r,g,b])=>y===1.875&&r>130&&g>90&&b<g),'closed lids');
  assert.ok(m.chests.slice(-3).every(([_d,_y,r,g,b])=>r===g&&g===b&&b>90),'single and split latches');
  assert.deepEqual(m.signs.map(a=>a[0]),[.95833,0,.95833]);
  assert.ok(m.links[0]>30&&m.links[1]>m.links[0],'crossed and attached chains');
  assert.deepEqual(m.table.slice(0,2),[1.25,1.75]);
  assert.deepEqual(m.rails.map(a=>a[0]),[2.9375,2.8125,2.4375,2.0625,1.9375,2.0625,2.4375,2.8125]);
  assert.deepEqual(m.rails.map(a=>a[1]),[1,1,1,1,2,1,1,1]);
  assert.deepEqual(m.space,[1.5,null,null,1.5,1.5]);
  assert.deepEqual(m.headroom,[1.5,null,1.5]);
  assert.ok(m.wire[1][0]>m.wire[0][0]*2&&m.wire[0][0]>0&&m.wire[1][2]===0,JSON.stringify(m.wire));
  assert.ok(m.grass[3]>m.grass[2]&&m.grass[4]>0,'wire tint must not leak to grass');
  assert.deepEqual(m.sea,[[8,4],[8,4],[8,4],[0,4]]);
  assert.ok(m.plants[0]>=6&&m.plants[1]===4);
  console.log('Java '+version+' · beds · double chest · sign orientation · chains · rails · slab headroom · wire · underwater plants');
 }
});
