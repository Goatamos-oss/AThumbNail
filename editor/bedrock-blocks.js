/* Translate persisted Bedrock block states into the editor's terrain
   palette. Disk order is XZY, with Y packed into the least significant bits.
   See minecraft.wiki/w/Bedrock_Edition_level_format and the Microsoft Learn
   vanilla block list. Network runtime IDs require a different palette. */
(()=>{
'use strict';
const C=window.CoverStudio;
const check=(ok,msg='基岩版子区块数据不完整')=>{if(!ok)throw Error(msg)};
const aliases={
 grass:'grass_block',grass_path:'dirt_path',snow:'snow_block',snow_layer:'snow',
 flowing_water:'water',flowing_lava:'lava',bubble_column:'water',magma:'magma_block',
 stonebrick:'stone_bricks',brick_block:'bricks',nether_brick:'nether_bricks',red_nether_brick:'red_nether_bricks',
 end_bricks:'end_stone_bricks',end_stone_brick:'end_stone_bricks',lit_pumpkin:'jack_o_lantern',lit_furnace:'furnace',
 wooden_door:'oak_door',wooden_button:'oak_button',wooden_pressure_plate:'oak_pressure_plate',trapdoor:'oak_trapdoor',
 darkoak_standing_sign:'dark_oak_sign',standing_sign:'oak_sign',wall_sign:'oak_wall_sign',
 stone_stairs:'cobblestone_stairs',normal_stone_stairs:'stone_stairs',end_brick_stairs:'end_stone_brick_stairs',
 netherbrick_stairs:'nether_brick_stairs',light_block:'light',invisible_bedrock:'barrier',
 portal:'nether_portal',reeds:'sugar_cane',web:'cobweb',waterlily:'lily_pad',yellow_flower:'dandelion',
 noteblock:'note_block',mob_spawner:'spawner',hardened_clay:'terracotta',undyed_shulker_box:'shulker_box',
 slime:'slime_block',lit_redstone_ore:'redstone_ore',lit_redstone_lamp:'redstone_lamp',
 unlit_redstone_torch:'redstone_torch',golden_rail:'powered_rail',beetroot:'beetroots',
 melon_block:'melon',bed:'red_bed',standing_banner:'white_banner',wall_banner:'white_wall_banner',
 tallgrass:'short_grass',sealantern:'sea_lantern'
};
const stoneTypes={granite_smooth:'polished_granite',diorite_smooth:'polished_diorite',andesite_smooth:'polished_andesite'};
const rock=['stone','granite','polished_granite','diorite','polished_diorite','andesite','polished_andesite'];
const wood=['oak','spruce','birch','jungle','acacia','dark_oak'];
const dye=['white','orange','magenta','light_blue','yellow','lime','pink','gray','light_gray','cyan','purple','blue','brown','green','red','black'];
const slabs=[
 ['smooth_stone','sandstone','petrified_oak','cobblestone','brick','stone_brick','quartz','nether_brick'],
 ['red_sandstone','purpur','prismarine','dark_prismarine','prismarine_brick','mossy_cobblestone','smooth_sandstone','red_nether_brick'],
 ['end_stone_brick','smooth_red_sandstone','polished_andesite','andesite','diorite','polished_diorite','granite','polished_granite'],
 ['mossy_stone_brick','smooth_quartz','stone','cut_sandstone','cut_red_sandstone']
];
const slabAlias={stone:'smooth_stone',wood:'petrified_oak',smooth_stone:'smooth_stone',normal_stone:'stone',
 cobblestone:'cobblestone',stone_brick:'stone_brick',nether_brick:'nether_brick',quartz:'quartz',
 prismarine_rough:'prismarine',prismarine_dark:'dark_prismarine',prismarine_brick:'prismarine_brick',end_stone_brick:'end_stone_brick'};
const flowers={poppy:'poppy',orchid:'blue_orchid',houstonia:'azure_bluet',allium:'allium',oxeye:'oxeye_daisy',
 tulip_pink:'pink_tulip',tulip_orange:'orange_tulip',tulip_red:'red_tulip',tulip_white:'white_tulip',cornflower:'cornflower',lily_of_the_valley:'lily_of_the_valley'};
const plants={sunflower:'sunflower',syringa:'lilac',grass:'tall_grass',fern:'large_fern',rose:'rose_bush',paeonia:'peony'};
const pick=(map,key,otherwise)=>typeof key==='string'&&Object.hasOwn(map,key)?map[key]:otherwise;
const safe=(x,def)=>typeof x==='string'&&/^[a-z0-9_]{1,64}$/.test(x)?x:def;
const one=v=>v===true||v===1||v==='true';
const cardinal=['north','east','south','west'];
const wall=['down','up','north','south','west','east'];
const axis=['east','west','south','north'];
function blockState(t){
 check(typeof t?.name==='string'&&t.name.length<=192);
 const key=t.name.replace(/^minecraft:/,''),s=t.states||{},val=Number(t.val)||0;
 const p=Object.create(null);
 let name=pick(aliases,key,key);
 if(key==='air')return {Name:'air'};
 const trees=safe(s.wood_type,wood[val&7]||'oak');
 if(key==='stone'){
  const variety=safe(s.stone_type,rock[val&7]||'stone');
  name=pick(stoneTypes,variety,variety);
 }else if(key==='stonebrick')name=pick({chiseled:'chiseled_stone_bricks',mossy:'mossy_stone_bricks',cracked:'cracked_stone_bricks'},s.stone_brick_type,'stone_bricks');
 else if(key==='planks')name=trees+'_planks';
 else if(key==='wood')name=(one(s.stripped_bit)?'stripped_':'')+trees+'_wood';
 else if(key==='log'||key==='log2')name=safe(s.old_log_type??s.new_log_type,wood[(key==='log2'?4:0)+(val&3)]||'oak')+'_log';
 else if(key==='leaves'||key==='leaves2')name=safe(s.old_leaf_type??s.new_leaf_type,wood[(key==='leaves2'?4:0)+(val&3)]||'oak')+'_leaves';
 else if(key==='fence'||key==='fence_gate')name=trees+'_'+key;
 else if(key==='red_flower')name=pick(flowers,s.flower_type,'poppy');
 else if(key==='double_plant')name=pick(plants,s.double_plant_type,'tall_grass');
 else if(key==='tallgrass'&&(s.tall_grass_type==='fern'||val===2))name='fern';
 else if(key==='dirt'&&s.dirt_type==='coarse')name='coarse_dirt';
 else if(key==='sand'&&s.sand_type==='red')name='red_sand';
 else if(key==='prismarine')name=pick({dark:'dark_prismarine',bricks:'prismarine_bricks'},s.prismarine_block_type,'prismarine');
 else if(/^(?:stained_glass(?:_pane)?|wool|stained_hardened_clay|concrete|concrete_?powder|carpet|shulker_box)$/i.test(key)){
  const color=s.color==='silver'?'light_gray':safe(s.color,dye[val&15]);
  name=color+'_'+(key==='stained_hardened_clay'?'terracotta':/powder/i.test(key)?'concrete_powder':key);
 }
 if(/_slab\d?$/.test(key)){
  const legacy=key.match(/^(?:double_)?stone_(?:block_)?slab([234]?)$/);
  if(legacy){
   const family=slabs[Number(legacy[1]||1)-1],fallback=family[val&7]||family[0];
   const variant=safe(s['stone_slab_type'+legacy[1]],'');
   name=pick(slabAlias,variant,variant||fallback)+'_slab';
  }else if(/^(?:double_)?wooden_slab$/.test(key))name=trees+'_slab';
  else name=key.replace('double_','').replace(/^normal_stone_/,'stone_');
  p.type=key.includes('double_')?'double':one(s.top_slot_bit)||s['minecraft:vertical_half']==='top'||(val&8)?'top':'bottom';
 }
 const direction=s['minecraft:cardinal_direction']??s['minecraft:facing_direction']??s['minecraft:block_face']??
  wall[s.facing_direction]??['south','west','north','east'][s.direction];
 if(wall.includes(direction))p.facing=direction;
 if(name.endsWith('_stairs')){
  p.facing=axis[s.weirdo_direction]||p.facing||axis[val&3];
  p.half=one(s.upside_down_bit)||(val&4)?'top':'bottom';
  const corner=s['minecraft:corner'];
  if(['outer_right','outer_left','inner_right','inner_left'].includes(corner))p.shape=corner;
 }
 if(name==='snow')p.layers=String(C.clamp((Number(s.height??val)||0)+1,1,8));
 if(name==='water'||name==='lava')p.level=String((Number(s.liquid_depth??val)||0)&15);
 if(name==='farmland')p.moisture=String(s.moisturized_amount??0);
 if(s.growth!=null)p.age=String(s.growth);
 if(s.pillar_axis&&['x','y','z'].includes(s.pillar_axis))p.axis=s.pillar_axis;
 if(s.hanging!=null)p.hanging=String(one(s.hanging));
 if(s.open_bit!=null)p.open=String(one(s.open_bit));
 if(s.door_hinge_bit!=null)p.hinge=one(s.door_hinge_bit)?'right':'left';
 if(s.upper_block_bit!=null)p.half=one(s.upper_block_bit)?'upper':'lower';
 if(name.endsWith('_trapdoor')){
  p.half=one(s.upside_down_bit)?'top':'bottom';
  if(s.direction!=null)p.facing=axis[s.direction]||'east';
 }
 if(name.endsWith('_bed'))p.part=one(s.head_piece_bit)?'head':'foot';
 if(name.endsWith('torch')&&cardinal.includes(s.torch_facing_direction)){
  p.facing=cardinal[(cardinal.indexOf(s.torch_facing_direction)+2)%4];
  name=name.replace(/torch$/,'wall_torch');
 }
 if(name.endsWith('_wall')){
  for(const side of cardinal){
   const h=s['wall_connection_type_'+side];p[side]=h==='tall'?'tall':h==='short'?'low':'none';
  }
  p.up=String(one(s.wall_post_bit));
 }
 const state={Name:'minecraft:'+name};
 if(Object.keys(p).length)state.Properties=p;
 return state;
}
C.bedrockState=blockState;

// Bedrock packs whole indices into each little-endian word. For instance,
// the top two bits in 3-, 5- or 6-bit storage are padding, not the start
// of the next entry. Convert XZY to the common YZX section layout once.
const order=Uint16Array.from({length:4096},(_,j)=>((j&15)<<8)|(j&240)|(j>>8));
function storage(src,r,material,nbt){
 const header=src[r.pos++],bits=header>>>1;
 check(header!=null&&!(header&1)&&[0,1,2,3,4,5,6,8,16].includes(bits),'基岩版方块调色板格式不受支持');
 const per=bits?Math.floor(32/bits):0,words=bits?Math.ceil(4096/per):0;
 const view=new DataView(src.buffer,src.byteOffset,src.byteLength),start=r.pos;
 r.pos+=words*4;
 check(r.pos+(bits?4:0)<=src.length);
 const size=bits?view.getUint32(r.pos,true):1;
 if(bits)r.pos+=4;
 check(size>=1&&size<=Math.min(65536,2**bits)&&size<=src.length-r.pos);
 const table=[];
 for(let i=0;i<size;i++)table.push(material(blockState(nbt(src,r))));
 let data=null;
 if(size>1){
  const mask=(1<<bits)-1;
  data=size<=256?new Uint8Array(4096):new Uint16Array(4096);
  for(let i=0,k=0;i<words;i++){
   let word=view.getUint32(start+i*4,true);
   for(let j=0;j<per&&k<4096;j++,k++,word>>>=bits){
    const index=word&mask;check(index<size);
    data[order[k]]=index;
   }
  }
 }
 return {table,data};
}
const water=m=>m==='water'||m==='mc:water'||m.startsWith('mc:water~')||m.startsWith('water~');
function combine(a,b){
 const table=[],slots=new Map(),data=new Uint16Array(4096);
 for(let k=0;k<4096;k++){
  const solid=a.table[a.data?a.data[k]:0],overlay=b.table[b.data?b.data[k]:0];
  let key=solid;
  if(solid==='air')key=overlay;
  else if(water(overlay)&&solid.includes('@')&&!solid.includes('~'))key+='~8';
  if(!slots.has(key)){slots.set(key,table.length);table.push(key)}
  data[k]=slots.get(key);
 }
 return {table,data:table.length>1?data:null};
}
C.bedrockSection=(bytes,y,material,nbt)=>{
 const revision=bytes[0];
 check(revision===1||revision===8||revision===9,'请在新版基岩版中打开旧世界，保存并重新导出');
 const layers=revision===1?1:bytes[1];
 check(layers!=null&&layers<=8);
 const r={pos:revision===9?3:revision===8?2:1};
 check(bytes.length>=r.pos);
 if(revision===9)y=(bytes[2]<<24)>>24;
 let out;
 for(let i=0;i<layers;i++){
  const layer=storage(bytes,r,material,nbt);
  if(layer.table.every(m=>m==='air'))continue;
  out=out?combine(out,layer):layer;
 }
 return out?{...out,base:y*16}:null;
};
})();
