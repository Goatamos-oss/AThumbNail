// Pre-flattening Java maps. Decode locally into the same material keys as
// palette-based worlds. No game process, Java runtime or conversion service.
// Layout reference: HiveGamesOSS/Chunker JavaChunkReader. ID cross-check:
// PrismarineJS/minecraft-data data/pc/common/legacy.json. See THIRD_PARTY.md.
(()=>{
'use strict';
const C=window.CoverStudio;
const wood='oak spruce birch jungle acacia dark_oak'.split(' ');
const colors='white orange magenta light_blue yellow lime pink gray light_gray cyan purple blue brown green red black'.split(' ');
const dirs=['north','east','south','west'],dx=[0,1,0,-1],dz=[-1,0,1,0];
const side=['down','up','north','south','west','east'],axis=['y','x','z','y'];
const names=[
 'air stone grass_block dirt cobblestone oak_planks oak_sapling bedrock water water lava lava sand gravel gold_ore iron_ore',
 'coal_ore oak_log oak_leaves sponge glass lapis_ore lapis_block dispenser sandstone note_block red_bed powered_rail detector_rail sticky_piston cobweb dead_bush',
 'dead_bush piston piston_head white_wool moving_piston dandelion poppy brown_mushroom red_mushroom gold_block iron_block smooth_stone_slab smooth_stone_slab bricks tnt bookshelf',
 'mossy_cobblestone obsidian torch fire spawner oak_stairs chest redstone_wire diamond_ore diamond_block crafting_table wheat farmland furnace furnace oak_sign',
 'oak_door ladder rail cobblestone_stairs oak_wall_sign lever stone_pressure_plate iron_door oak_pressure_plate redstone_ore redstone_ore redstone_torch redstone_torch stone_button snow ice',
 'snow_block cactus clay sugar_cane jukebox oak_fence carved_pumpkin netherrack soul_sand glowstone nether_portal jack_o_lantern cake repeater repeater white_stained_glass',
 'oak_trapdoor infested_stone stone_bricks brown_mushroom_block red_mushroom_block iron_bars glass_pane melon pumpkin_stem melon_stem vine oak_fence_gate brick_stairs stone_brick_stairs mycelium lily_pad',
 'nether_bricks nether_brick_fence nether_brick_stairs nether_wart enchanting_table brewing_stand cauldron end_portal end_portal_frame end_stone dragon_egg redstone_lamp redstone_lamp oak_slab oak_slab cocoa',
 'sandstone_stairs emerald_ore ender_chest tripwire_hook tripwire emerald_block spruce_stairs birch_stairs jungle_stairs command_block beacon cobblestone_wall flower_pot carrots potatoes oak_button',
 'skeleton_skull anvil trapped_chest light_weighted_pressure_plate heavy_weighted_pressure_plate comparator comparator daylight_detector redstone_block nether_quartz_ore hopper quartz_block quartz_stairs activator_rail dropper white_terracotta',
 'white_stained_glass_pane acacia_leaves acacia_log acacia_stairs dark_oak_stairs slime_block barrier iron_trapdoor prismarine sea_lantern hay_block white_carpet terracotta coal_block packed_ice sunflower',
 'white_banner white_wall_banner daylight_detector red_sandstone red_sandstone_stairs red_sandstone_slab red_sandstone_slab spruce_fence_gate birch_fence_gate jungle_fence_gate dark_oak_fence_gate acacia_fence_gate spruce_fence birch_fence jungle_fence dark_oak_fence',
 'acacia_fence spruce_door birch_door jungle_door acacia_door dark_oak_door end_rod chorus_plant chorus_flower purpur_block purpur_pillar purpur_stairs purpur_slab purpur_slab end_stone_bricks beetroots',
 'dirt_path end_gateway repeating_command_block chain_command_block frosted_ice magma_block nether_wart_block red_nether_bricks bone_block structure_void observer'
].join(' ').split(' ');
names.push(...colors.map(c=>c+'_shulker_box'),...colors.map(c=>c+'_glazed_terracotta'),
 'white_concrete','white_concrete_powder','','','structure_block');
const variants={
 1:'stone granite polished_granite diorite polished_diorite andesite polished_andesite',
 3:'dirt coarse_dirt podzol',12:'sand red_sand',19:'sponge wet_sponge',
 24:'sandstone chiseled_sandstone cut_sandstone',31:'dead_bush short_grass fern',
 38:'poppy blue_orchid allium azure_bluet red_tulip orange_tulip white_tulip pink_tulip oxeye_daisy',
 97:'infested_stone infested_cobblestone infested_stone_bricks infested_mossy_stone_bricks infested_cracked_stone_bricks infested_chiseled_stone_bricks',
 98:'stone_bricks mossy_stone_bricks cracked_stone_bricks chiseled_stone_bricks',
 139:'cobblestone_wall mossy_cobblestone_wall',155:'quartz_block chiseled_quartz_block quartz_pillar quartz_pillar quartz_pillar',
 168:'prismarine prismarine_bricks dark_prismarine',179:'red_sandstone chiseled_red_sandstone cut_red_sandstone'
};
for(const k in variants)variants[k]=variants[k].split(' ');
const slabs='smooth_stone sandstone petrified_oak cobblestone brick stone_brick nether_brick quartz'.split(' ');
const flowers='sunflower lilac tall_grass large_fern rose_bush peony'.split(' ');
const rails='north_south east_west ascending_east ascending_west ascending_north ascending_south south_east south_west north_west north_east'.split(' ');
const stairDir=[1,3,2,0];
const facing=m=>dirs[(m+2)&3];
const wall=m=>['floor','east','west','south','north','floor'][m&7]||'floor';
const isDoor=id=>id===64||id===71||id>=193&&id<=197;
const isStair=id=>names[id]?.endsWith('_stairs');
const isGate=id=>id===107||id>=183&&id<=187;
const isPane=id=>id===101||id===102||id===160;
const isFence=id=>id===85||id===113||id>=188&&id<=192;
const connected=names.map((_,id)=>isDoor(id)||isStair(id)||isPane(id)||isFence(id)||[54,139,146,175,55].includes(id));
const partial=new Set([0,6,8,9,10,11,26,27,28,30,31,32,34,36,37,38,39,40,44,50,51,54,55,59,60,63,65,66,68,69,70,72,75,76,77,78,81,83,90,92,93,94,96,104,105,106,111,115,116,117,118,119,120,122,126,127,130,131,132,140,141,142,143,144,145,146,147,148,149,150,151,154,157,166,167,171,175,176,177,178,182,198,199,200,205,208,209,217]);
const solid=id=>!partial.has(id)&&!connected[id]&&!isGate(id);
const none=()=>0;
function state(code,near=none,skull=0){
 const id=code>>>4,m=code&15,q=m&3;
 let name=variants[id]?.[m]||names[id]||'stone';
 const props={};
 if(id===5||id===6)name=(wood[m&7]||'oak')+(id===5?'_planks':'_sapling');
 else if(id>=8&&id<=11)props.level=m;
 else if(id===17||id===162){
  name=wood[id===17?q:4+(m&1)]+(m>=12?'_wood':'_log');props.axis=axis[m>>2];
 }else if(id===18||id===161){
  name=wood[id===18?q:4+(m&1)]+'_leaves';props.persistent=!!(m&4);props.distance=1;
 }else if([35,95,159,160,171,251,252].includes(id))name=colors[m]+name.slice(5);
 if(id===26){props.facing=facing(m);props.part=m&8?'head':'foot'}
 if([43,44,125,126,181,182,204,205].includes(id)){
  const double=id===43||id===125||id===181||id===204;
  if(id===43||id===44)name=slabs[m&7]+'_slab';
  if(id===125||id===126)name=(wood[m&7]||'oak')+'_slab';
  if(double&&m>=8&&[43,181].includes(id)&&[8,9,15].includes(m))name=id===181?'smooth_red_sandstone':m===8?'smooth_stone':m===9?'smooth_sandstone':'smooth_quartz';
  if(name.endsWith('_slab'))props.type=double?'double':m&8?'top':'bottom';
 }
 if([50,75,76].includes(id)){
  if(wall(m)!=='floor'){name=name.replace('torch','wall_torch');props.facing=wall(m)}
  if(id!==50)props.lit=id===76;
 }
 if([23,29,33,34,54,61,62,65,68,130,137,146,154,158,177,198,210,211,218].includes(id)||id>=219&&id<=234){
  props.facing=side[m&7]||'north';
  if((m&7)<2&&[54,61,62,65,68,130,146,177].includes(id))props.facing='north';
  if(id===54||id===146){
   props.type='single';
   const d=dirs.indexOf(props.facing);
   if(d>=0){
    if(near((d+1)&3)===code)props.type='left';
    else if(near((d+3)&3)===code)props.type='right';
   }
  }
  if(id===61||id===62)props.lit=id===62;
  if(id===29||id===33)props.extended=!!(m&8);
  if(id===34)props.type=m&8?'sticky':'normal';
 }
 if([27,28,66,157].includes(id)){props.shape=rails[id===66?m:(m&7)>5?0:m&7]||rails[0];if(id!==66)props.powered=!!(m&8)}
 if(id===59||id===141||id===142||id===207||id===115)props.age=m&(id===207||id===115?3:7);
 if(id===60)props.moisture=m&7;
 if(id===78)props.layers=(m&7)+1;
 if(id===86||id===91||id===120||id>=235&&id<=250)props.facing=facing(m);
 if(id===90)props.axis=m===2?'z':'x';
 if(id===92)props.bites=Math.min(6,m);
 if(id===93||id===94||id===149||id===150){
  props.facing=dirs[q];props.powered=id===94||id===150;
  if(id<100)props.delay=1+(m>>2);else props.mode=m&4?'subtract':'compare';
 }
 if(id===96||id===167){props.facing=['north','south','west','east'][q];props.half=m&8?'top':'bottom';props.open=!!(m&4)}
 if(id===123||id===124)props.lit=id===124;
 if(id===144){
  name=['skeleton_skull','wither_skeleton_skull','zombie_head','player_head','creeper_head','dragon_head'][skull]||'skeleton_skull';
  if(m>=2&&m<=5){name=name.replace(/_(head|skull)$/,'_wall_$1');props.facing=side[m]}
 }
 if(id===145){name=['anvil','chipped_anvil','damaged_anvil','anvil'][m>>2];props.facing=dirs[q]}
 if(id===155&&name==='quartz_pillar')props.axis=['y','x','z'][m-2];
 if([170,202,216].includes(id))props.axis=axis[m>>2];
 if(id===175){
  const under=near(4);
  name=flowers[(m&8&&under>>>4===175?under:m)&7]||flowers[0];props.half=m&8?'upper':'lower';
 }
 if(id===69||id===77||id===143){props.powered=!!(m&8);props.face=(m&7)===0||(m&7)===7?'ceiling':wall(m)==='floor'?'floor':'wall';props.facing=wall(m)==='floor'?(m&1?'north':'east'):wall(m)}
 if(isGate(id)){props.facing=facing(m);props.open=!!(m&4);props.in_wall=false}
 if(isDoor(id)){
  const top=!!(m&8),other=near(top?4:5);
  const half=other>>>4===id?other&15:0;
  const lower=top?half:m,upper=top?m:half;
  props.half=top?'upper':'lower';props.facing=dirs[((lower&3)+1)&3];
  props.open=!!(lower&4);props.hinge=upper&1?'right':'left';props.powered=!!(upper&2);
 }
 if(isStair(id)){
  const d=stairDir[q];
  props.facing=dirs[d];props.half=m&4?'top':'bottom';props.shape='straight';
  // Stair corner metadata is derived from the neighbours, never saved in
  // the two facing bits. Test across chunk seams as well as within a chunk.
  const sameHeight=c=>isStair(c>>>4)&&!((c^m)&4);
  for(const back of [0,2]){
   const adj=near((d+back)&3),turn=stairDir[adj&3];
   if(!sameHeight(adj)||!((turn^d)&1))continue;
   const flank=near((turn+2-back)&3);
   if(sameHeight(flank)&&(flank&3)===q)continue;
   props.shape=(back?'inner_':'outer_')+((turn+1)%4===d?'left':'right');break;
  }
 }
 if(isPane(id)||isFence(id)||id===139||id===55){
  let mask=0;
  for(let j=0;j<4;j++){
   const adj=near(j),other=adj>>>4;
   const connect=id===55?[55,69,75,76,93,94,149,150,152].includes(other):
    isPane(id)?isPane(other)||solid(other)&&other!==18&&other!==161:
    isGate(other)?(adj&1)!==(j&1):
    id===139?other===139||solid(other):
    isFence(other)?(other===113)===(id===113):solid(other)&&![18,20,79,95,161,174].includes(other);
   props[dirs[j]]=id===139?(connect?'low':'none'):id===55?(connect?'side':'none'):connect;
   if(connect)mask|=1<<j;
  }
  if(id===139)props.up=mask!==5&&mask!==10||!!near(5);
  if(id===55)props.power=m;
 }
 return {Name:name,Properties:props};
}
const nibble=(a,k)=>a?(a[k>>>1]>>>((k&1)*4))&15:0;
function checked(b,n){
 if(!(b instanceof Uint8Array)||b.length!==n)throw Error('旧版区块的数字方块或附加数据不完整');
}
// McRegion stored columns contiguously with Y fastest, not X as in Anvil.
// Reorder skylight and block light with exactly the same permutation.
function column({Blocks,Data,BlockLight,SkyLight}){
 checked(Blocks,32768);
 for(const plane of [Data,BlockLight,SkyLight])if(plane!=null)checked(plane,16384);
 const parts=[];
 for(let y=0;y<8;y++){
  const s={Y:y,Blocks:new Uint8Array(4096)},planes=[];
  for(const [key,src] of Object.entries({Data,BlockLight,SkyLight}))if(src)planes.push([src,s[key]=new Uint8Array(2048)]);
  for(let i=0;i<4096;i++){
   const p=((i&15)<<11)|((i&240)<<3)|(y<<4)|(i>>>8);
   s.Blocks[i]=Blocks[p];
   for(const [src,dst] of planes)dst[i>>>1]|=nibble(src,p)<<((i&1)*4);
  }
  parts.push(s);
 }
 return parts;
}
const codeOf=(s,i)=>((s.Blocks[i]|(nibble(s.Add,i)<<8))<<4)|nibble(s.Data,i);
function reader(block){
 const shared=new Map();
 const resolve=(code,near)=>{
  if(!code)return 'air';
  let value=shared.get(code);
  if(!value||near){
   value=block(state(code,near));
   if(!near&&shared.size<4096)shared.set(code,value);
  }
  return value;
 };
 function section(s,heads){
  checked(s.Blocks,4096);
  for(const p of [s.Data,s.Add])if(p!=null)checked(p,2048);
  if(!Number.isInteger(s.Y)||s.Y< -128||s.Y>=128)throw Error('旧版区块的层高度无效');
  const table=[],codes=[],index=new Map();
  let data=new Uint8Array(4096),joins=false;
  for(let k=0;k<4096;k++){
   const code=codeOf(s,k);
   const type=(code>>>4)===144?heads?.get(k)||0:0,key=code+(type<<16);
   let j=index.get(key);
   if(j===undefined){
    j=table.length;
    if(j===256)data=Uint16Array.from(data);
    table.push(type?block(state(code,none,type)):resolve(code));codes.push(code);index.set(key,j);
    if(connected[code>>>4])joins=true;
   }
   data[k]=j;
  }
  return {table,codes:Uint16Array.from(codes),data:table.length>1?data:null,joins};
 }
 return {section,resolve};
}
// The cache contains the source palette, not a neighbouring region's
// resolved shapes. Rebuild just the connected states for the current crop.
async function connect(volume,sections,low,resolve,signal){
 const {width:w,depth:d,height:h,cells}=volume.data;
 const stride=w*d,cols=w/16,lookup=new Map(),joins=[];
 const sectionKey=(x,y,z)=>((y>>4)*(d>>4)+(z>>4))*cols+(x>>4);
 for(const s of sections){
  if(!s.codes||s.base<low||s.base>=low+h)continue;
  lookup.set(sectionKey(s.x,s.base-low,s.z),s);
  if(s.joins)joins.push(s);
 }
 if(!joins.length)return;
 function read(x,y,z){
  if(x<0||y<0||z<0||x>=w||y>=h||z>=d)return 0;
  const s=lookup.get(sectionKey(x,y,z));
  // At a boundary with a modern chunk only infer a solid neighbour.
  if(!s)return cells[x+z*w+y*stride]?16:0;
  const i=(x&15)+((z&15)<<4)+((y&15)<<8);
  return s.codes[s.data?.[i]||0];
 }
 let tick=performance.now();
 const memo=new Map();
 for(const s of joins){
  if(performance.now()-tick>12){await new Promise(r=>setTimeout(r,0));signal?.throwIfAborted();tick=performance.now()}
  for(let i=0;i<4096;i++){
   const code=s.codes[s.data?.[i]||0];
   if(!connected[code>>>4])continue;
   const x=s.x+(i&15),z=s.z+((i>>4)&15),y=s.base-low+(i>>8);
   const near=k=>k<4?read(x+dx[k],y,z+dz[k]):read(x,y+(k===4?-1:1),z);
   const key=String.fromCharCode(code,near(0),near(1),near(2),near(3),near(4),near(5));
   let id=memo.get(key);
   if(id==null){
    id=volume.material(resolve(code,near));
    if(memo.size<8192)memo.set(key,id);
   }
   cells[x+z*w+y*stride]=id;
  }
 }
}
C.legacyBlocks={reader,column,connect,state,codeOf,
 joins:id=>!!connected[id],known:id=>!!names[id],colors,dirs,wood};
})();
