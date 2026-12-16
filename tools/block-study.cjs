'use strict';
// Synthetic ZIP specifically for the still editor. The region contains
// standard packed block palettes, not a full playable save. No copy of an
// actual world, texture, private profile or reference thumbnail is needed.
const fs=require('node:fs'),path=require('node:path');
const {gzipSync,zlibSync,zipSync}=require('../editor/vendor/fflate-0.8.2.js');
function build(){
 const blocks=new Map();
 function set(x,y,z,id){
  if(x<0||x>=128||z<0||z>=128||y<0||y>=16)throw Error('Outside study');
  blocks.set(x+128*(z+y*128),id);
 }
 function box(x,y,z,w,h,d,id){
  for(let j=y;j<y+h;j++)for(let k=z;k<z+d;k++)for(let i=x;i<x+w;i++)set(i,j,k,id);
 }
 // Stand on the wooden deck and look south. +X is screen left.
 box(53,0,53,22,1,22,'spruce_planks');
 for(const z of [59,66,73])box(53,0,z,22,1,1,'stripped_spruce_log[axis=x]');
 for(const [i,type] of ['bottom','top','double'].entries()){
  box(68-5*i,1,62,2,1,2,'smooth_stone_slab[type='+type+',waterlogged=false]');
  box(68-5*i,1,65,2,1,1,'oak_slab[type='+type+',waterlogged=false]');
 }
 for(const [i,shape] of ['straight','inner_left','inner_right','outer_left','outer_right'].entries()){
  const x=70-3*i;
  set(x,1,70,'quartz_stairs[facing=south,half=bottom,shape='+shape+',waterlogged=false]');
  set(x,1,72,'oak_stairs[facing=north,half=top,shape='+shape+',waterlogged=false]');
 }
 // Two blocks of clearance, one and a half, and an unobstructed slab.
 for(let i=0;i<3;i++){
  const x=69-5*i;
  box(x-1,1,38,2,1,2,'smooth_stone_slab[type=bottom,waterlogged=false]');
  if(i===2)continue;
  box(x-1,3,38,2,1,2,'smooth_stone_slab[type='+(i?'bottom':'top')+',waterlogged=false]');
  box(x-1,1,40,2,3,1,'stripped_oak_log[axis=y]');
 }
 // Waterlogged front row and dry controls behind.
 box(31,0,55,18,1,16,'smooth_sandstone');
 const samples=['smooth_stone_slab[type=bottom','smooth_stone_slab[type=top',
  'oak_stairs[facing=south,half=bottom,shape=straight',
  'oak_fence[east=false,north=false,south=false,west=false'];
 for(const [j,s] of samples.entries())for(const wet of [true,false]){
  set(44-j*3,1,wet?62:65,s+',waterlogged='+wet+']');
 }
 box(32,1,69,16,1,1,'stone_bricks');
 // Crops, flowers and pots.
 box(78,0,68,18,1,2,'spruce_planks');
 for(let j=0;j<8;j++){
  for(const [i,crop] of ['wheat','carrots','potatoes'].entries()){
   set(90-j,0,64+i,'farmland[moisture=7]');set(90-j,1,64+i,crop+'[age='+j+']');
  }
  set(90-j,1,62,(j%2?'wildflowers':'pink_petals')+'[facing=east,flower_amount='+(j%4+1)+']');
  set(90-j,1,61,'redstone_wire[power='+Math.round(j*15/7)+',east=side,north=none,south=none,west=side]');
 }
 box(82,1,67,10,1,1,'oak_slab[type=bottom,waterlogged=false]');
 box(82,1,68,10,1,1,'oak_planks');
 for(const [i,k] of ['poppy','dandelion','cactus','bamboo','blue_orchid','azalea_bush','oak_sapling','red_mushroom','fern'].entries())set(91-i,2,68,'potted_'+k);
 // Shallow pool with submerged plants.
 box(80,0,80,15,1,11,'sand');box(81,1,81,13,1,9,'water[level=0]');
 for(const [i,k] of ['brain_coral','tube_coral','horn_coral','bubble_coral_fan','fire_coral'].entries())set(91-i*2,1,83,k+'[waterlogged=true]');
 for(const [i,k] of ['seagrass','kelp_plant','kelp','seagrass','horn_coral_fan[waterlogged=true]','sea_pickle[pickles=4,waterlogged=true]','seagrass'].entries())set(90-i,1,86,k);
 // Closed chests, wall and standing signs, paired beds and rails.
 box(53,0,84,22,1,17,'oak_planks');box(53,1,99,22,4,1,'stone_bricks');
 for(const [i,c] of ['red','light_blue','yellow'].entries()){
  set(69-2*i,1,93,c+'_bed[facing=south,part=head,occupied=false]');
  set(69-2*i,1,92,c+'_bed[facing=south,part=foot,occupied=false]');
 }
 set(63,1,92,'chest[type=single,facing=north,waterlogged=false]');
 set(60,1,92,'chest[type=left,facing=north,waterlogged=false]');
 set(61,1,92,'chest[type=right,facing=north,waterlogged=false]');
 set(69,1,96,'oak_sign[rotation=8,waterlogged=false]');
 set(67,1,96,'cherry_sign[rotation=10,waterlogged=false]');
 set(65,1,96,'oak_sign[rotation=7,waterlogged=false]');
 set(63,1,96,'enchanting_table');
 set(61,1,96,'campfire[facing=east,lit=true,signal_fire=false,waterlogged=false]');
 box(58,1,96,1,3,1,'oak_log[axis=y]');box(59,3,96,2,1,1,'oak_log[axis=x]');
 set(59,2,96,'dark_oak_hanging_sign[attached=false,rotation=8,waterlogged=false]');
 set(60,2,96,'dark_oak_hanging_sign[attached=true,rotation=8,waterlogged=false]');
 for(let x=55;x<=72;x++)set(x,1,90,'rail[shape=east_west,waterlogged=false]');
 for(let x=32;x<=47;x++){
  const slope=x===37?'ascending_east':x===42?'ascending_west':'east_west';
  const high=x>=38&&x<=41;
  if(high)set(x,1,94,'stone_bricks');
  set(x,high?2:1,94,'rail[shape='+slope+',waterlogged=false]');
 }
 const tree=(x,z,h)=>{
  box(x-2,h-2,z-2,5,3,5,'oak_leaves');box(x-1,h+1,z-1,3,1,3,'oak_leaves');
  box(x,1,z,1,h,1,'oak_log[axis=y]');
 };
 for(const [x,z,h] of [[49,72,7],[53,80,6],[78,76,7],[35,77,6],[45,84,7],[75,84,6],[93,72,7],[80,51,6],[45,51,8],[57,46,6],[97,94,7],[43,48,7],[39,55,7],[68,79,6],[58,77,7]])tree(x,z,h);
 for(let x=8;x<120;x+=8)tree(x,106+x%5,5+x%4);
 return encode({blocks});
}
// Small deterministic region fixtures for the preview and render tests.
function encode({blocks,name='Block Study',position=[64,66.1,57],pitch=18,nether=false,end=false,ground='grass_block'}){
 const now=new Date(2025,0,1);
 const str=s=>[s.length>>8,s.length&255,...Buffer.from(s)];
 const num=(n,k)=>{const b=Buffer.alloc(k);if(k===4)b.writeFloatBE(n);else b.writeDoubleBE(n);return b};
 const integer=n=>[n>>>24,n>>>16&255,n>>>8&255,n&255];
 const start=[10,0,0];
 const level=gzipSync(Uint8Array.from([...start,10,...str('Data'),
  8,...str('LevelName'),...str(name),10,...str('Player'),
  ...(nether||end?[8,...str('Dimension'),...str(end?'minecraft:the_end':'minecraft:the_nether')]:[]),
  9,...str('Pos'),6,...integer(3),...position.flatMap(v=>Array.from(num(v,8))),
  9,...str('Rotation'),5,...integer(2),...num(0,4),...num(pitch,4),0,0,0]),{mtime:0});
 const header=Buffer.alloc(8192),chunks=[header];
 let offset=2;
 for(let z=0;z<8;z++)for(let x=0;x<8;x++){
  const palette=new Map(),ids=[];
  for(let j=0;j<4096;j++){
   const u=(j&15)+16*x,v=(j>>4&15)+16*z,y=j>>8;
   const name=blocks.get(u+128*(v+y*128))||(y?'air':ground);
   if(!palette.has(name))palette.set(name,palette.size);
   ids.push(palette.get(name));
  }
  const bits=Math.max(4,Math.ceil(Math.log2(palette.size))),per=Math.floor(64/bits);
  const data=Buffer.alloc(Math.ceil(4096/per)*8);
  for(let i=0;i<4096;i+=per){
   let word=0n;
   for(let j=0;j<per&&i+j<4096;j++)word|=BigInt(ids[i+j])<<BigInt(j*bits);
   data.writeBigUInt64BE(word,i/per*8);
  }
  const entries=[];
  for(const key of palette.keys()){
   const [name,props]=key.split('[');
   entries.push(8,...str('Name'),...str('minecraft:'+name));
   if(props){
    entries.push(10,...str('Properties'));
    for(const pair of props.slice(0,-1).split(',')){
     const [k,v]=pair.split('=');entries.push(8,...str(k),...str(v));
    }
    entries.push(0);
   }
   entries.push(0);
  }
  const bytes=Uint8Array.from([...start,3,...str('xPos'),...integer(x),3,...str('zPos'),...integer(z),
   9,...str('sections'),10,...integer(1),1,...str('Y'),4,10,...str('block_states'),
   9,...str('palette'),10,...integer(palette.size),...entries,12,...str('data'),...integer(data.length/8),...data,0,0,0]);
  const compressed=zlibSync(bytes),n=Math.ceil((5+compressed.length)/4096);
  header.writeUInt32BE((offset<<8)|n,4*(x+z*32));
  const chunk=Buffer.alloc(n*4096);chunk.writeUInt32BE(compressed.length+1);chunk[4]=2;
  chunk.set(compressed,5);chunks.push(chunk);offset+=n;
 }
 const root=name.replaceAll(' ','-')+'/';
 return zipSync({[root+'level.dat']:level,[root+(end?'DIM1/':nether?'DIM-1/':'')+'region/r.0.0.mca']:Buffer.concat(chunks)},{level:6,mtime:now});
}
module.exports=build;
module.exports.encode=encode;
if(require.main===module){
 const dir=path.resolve(__dirname,'../dist');
 fs.mkdirSync(dir,{recursive:true});
 const zip=build();
 fs.writeFileSync(path.join(dir,'AThumbNail-block-study.zip'),zip);
 console.log('AThumbNail-only test world · 64 chunks · '+zip.length+' bytes');
}
