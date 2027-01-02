(()=>{
'use strict';
const C=window.CoverStudio;
// Legacy desktop texture names are file-format identifiers. Resolve them only
// inside a resource pack chosen by the user; no client classes are loaded.
function classicKey(path){
 const armor=/^models\/armor\/(leather|chainmail|iron|diamond|gold|netherite|turtle)_layer_([12])(_overlay)?$/.exec(path);
 if(armor)return 'entity/equipment/humanoid'+(armor[2]==='2'?'_leggings/':'/')+armor[1]+(armor[3]||'');
 const parts=/^(blocks|items)\/([a-z0-9_]+)$/.exec(path);
 if(!parts)return path;
 const isBlock=parts[1]==='blocks';
 let n=parts[2].replace(/silver$/,'light_gray').replace(/roofed_oak/,'dark_oak').replace(/big_oak/,'dark_oak');
 const blocks=classicKey.blocks??={
  anvil_base:'anvil',anvil_top_damaged_0:'anvil_top',anvil_top_damaged_1:'chipped_anvil_top',anvil_top_damaged_2:'damaged_anvil_top',
  brick:'bricks',cobblestone_mossy:'mossy_cobblestone',command_block:'command_block_front',comparator_off:'comparator',
  deadbush:'dead_bush',dispenser_front_horizontal:'dispenser_front',dropper_front_horizontal:'dropper_front',
  endframe_eye:'end_portal_frame_eye',endframe_side:'end_portal_frame_side',endframe_top:'end_portal_frame_top',
  farmland_dry:'farmland',farmland_wet:'farmland_moist',fire_layer_0:'fire_0',fire_layer_1:'fire_1',
  flower_houstonia:'azure_bluet',flower_rose:'poppy',flower_paeonia:'flower_paeonia',furnace_front_off:'furnace_front',
  grass_side:'grass_block_side',grass_side_overlay:'grass_block_side_overlay',grass_side_snowed:'grass_block_snow',
  grass_top:'grass_block_top',hardened_clay:'terracotta',ice_packed:'packed_ice',itemframe_background:'item_frame',
  mob_spawner:'spawner',mushroom_block_skin_stem:'mushroom_stem',nether_brick:'nether_bricks',noteblock:'note_block',
  piston_top_normal:'piston_top',portal:'nether_portal',prismarine_dark:'dark_prismarine',prismarine_rough:'prismarine',
  pumpkin_face_off:'carved_pumpkin',pumpkin_face_on:'jack_o_lantern',quartz_block_chiseled:'chiseled_quartz_block',
  quartz_block_chiseled_top:'chiseled_quartz_block_top',quartz_block_lines:'quartz_pillar',quartz_block_lines_top:'quartz_pillar_top',
  quartz_ore:'nether_quartz_ore',rail_golden:'powered_rail',rail_golden_powered:'powered_rail_on',rail_normal:'rail',
  rail_normal_turned:'rail_corner',redstone_dust_cross:'redstone_dust_dot',redstone_dust_line:'redstone_dust_line0',
  redstone_lamp_off:'redstone_lamp',redstone_torch_on:'redstone_torch',reeds:'sugar_cane',repeater_off:'repeater',
  slime:'slime_block',sponge_wet:'wet_sponge',stonebrick:'stone_bricks',stonebrick_carved:'chiseled_stone_bricks',
  stonebrick_cracked:'cracked_stone_bricks',stonebrick_mossy:'mossy_stone_bricks',stone_slab_side:'smooth_stone_slab_side',
  stone_slab_top:'smooth_stone',tallgrass:'short_grass',torch_on:'torch',trapdoor:'oak_trapdoor',
  trip_wire:'tripwire',trip_wire_source:'tripwire_hook',waterlily:'lily_pad',web:'cobweb',observer_back_lit:'observer_back_on',
  redstone_dust_cross_overlay:'redstone_dust_cross_overlay',redstone_dust_line_overlay:'redstone_dust_overlay',end_bricks:'end_stone_bricks',red_nether_brick:'red_nether_bricks',shulker_top:'shulker_box'
 };
 const items=classicKey.items??={
  gold_ingot:'gold_ingot',gold_nugget:'gold_nugget',clock:'clock_16',compass:'compass_16',minecart_normal:'minecart',
  apple_golden:'golden_apple',boat:'oak_boat',book_enchanted:'enchanted_book',book_normal:'book',book_writable:'writable_book',
  book_written:'written_book',bow_standby:'bow',bucket_empty:'bucket',carrot_golden:'golden_carrot',fireball:'fire_charge',
  fireworks:'firework_rocket',fireworks_charge:'firework_star',fireworks_charge_overlay:'firework_star_overlay',
  fishing_rod_uncast:'fishing_rod',fish_clownfish_raw:'tropical_fish',fish_pufferfish_raw:'pufferfish',
  map_empty:'map',map_filled:'filled_map',melon:'melon_slice',melon_speckled:'glistering_melon_slice',
  netherbrick:'nether_brick',potato_baked:'baked_potato',potato_poisonous:'poisonous_potato',
  potion_bottle_drinkable:'potion',potion_bottle_lingering:'lingering_potion',potion_bottle_splash:'splash_potion',
  potion_bottle_empty:'glass_bottle',redstone_dust:'redstone',reeds:'sugar_cane',sign:'oak_sign',slimeball:'slime_ball',
  spider_eye_fermented:'fermented_spider_eye',wooden_armorstand:'armor_stand',wooden_door:'oak_door',
  totem:'totem_of_undying',chorus_fruit_popped:'popped_chorus_fruit',bed:'red_bed',
  dye_powder_black:'ink_sac',dye_powder_blue:'lapis_lazuli',dye_powder_brown:'cocoa_beans',dye_powder_white:'bone_meal'
 };
 const alias=isBlock?blocks:items;
 if(Object.hasOwn(alias,n))n=alias[n];
 else if(isBlock)n=n.replace(/^door_wood_/,'door_oak_').replace(/^door_(.+)_(lower|upper)$/,(_,wood,side)=>wood+'_door_'+(side==='upper'?'top':'bottom'))
  .replace(/^log_(.+?)_top$/,'$1_log_top').replace(/^log_(?!.*_top$)(.*)$/,'$1_log')
  .replace(/^(planks|leaves|sapling)_(.*)$/,'$2_$1').replace(/^(?!destroy_)(.+)_stage_(\d+)$/,'$1_stage$2')
  .replace(/^(dirt_)(podzol_.+)$/,'$2').replace(/^grass_path_/,'dirt_path_')
  .replace(/^double_plant_/,'').replace(/^paeonia_/,'peony_').replace(/^syringa_/,'lilac_').replace(/^rose_/,'rose_bush_')
  .replace(/^(grass|fern)_(bottom|top)$/,(_,p,s)=>(p==='grass'?'tall_grass':'large_fern')+'_'+s)
  .replace(/^flower_tulip_(.*)$/,'$1_tulip').replace(/^flower_/,'')
  .replace(/^mushroom_block_skin_(red|brown)$/,'$1_mushroom_block').replace(/^mushroom_(red|brown)$/,'$1_mushroom')
  .replace(/^(.+)_stem_connected$/,'attached_$1_stem').replace(/_stem_disconnected$/,'_stem')
  .replace(/^rail_(activator|detector)(_powered)?$/,(_,kind,on)=>kind+'_rail'+(on?'_on':''))
  .replace(/^(red_)?sandstone_normal$/,'$1sandstone').replace(/^(red_)?sandstone_carved$/,'chiseled_$1sandstone')
  .replace(/^(red_)?sandstone_smooth$/,'cut_$1sandstone')
  .replace(/^stone_(granite|diorite|andesite)(_smooth)?$/,(_,kind,s)=>(s?'polished_':'')+kind)
  .replace(/^wool_colored_(.+)$/,'$1_wool').replace(/^hardened_clay_stained_(.+)$/,'$1_terracotta')
  .replace(/^(concrete_powder|glazed_terracotta|concrete)_(.*)$/,'$2_$1')
  .replace(/^glass_(pane_top_)?(.+)$/,(_,pane,color)=>color==='pane_top'?'glass_pane_top':color+'_stained_glass'+(pane?'_pane_top':''))
  .replace(/^shulker_top_(.+)$/,'$1_shulker_box');
 else n=n.replace(/^door_wood$/,'door_oak').replace(/^door_(.*)$/,'$1_door').replace(/^record_/,'music_disc_')
  .replace(/^dye_powder_(.*)$/,'$1_dye').replace(/^bucket_(.*)$/,'$1_bucket')
  .replace(/^fish_(salmon|cod)_raw$/,'$1').replace(/^fish_(salmon|cod)_cooked$/,'cooked_$1')
  .replace(/^(rabbit|mutton|beef|porkchop|chicken)_raw$/,'$1').replace(/^(.+)_cooked$/,'cooked_$1')
  .replace(/^seeds_(.+)$/,'$1_seeds').replace(/^wood_/,'wooden_').replace(/^gold_/,'golden_')
  .replace(/^minecart_(.+)$/,'$1_minecart').replace(/^skull_(.+)$/,'$1_skull');
 return (isBlock?'block/':'item/')+n;
}
// Three original, tileable pixel treatments. Common materials only. The
// active base edition supplies animated, biome, entity and model textures.
function lookTiles(era){
 const result=new Map(),early=era==='classic8',mid=era==='classic12',old=early||mid;
 const color=hex=>[0,2,4].map(i=>parseInt(hex.slice(i,i+2),16));
 const factor=early?1.25:mid?1.06:.83;
 const hash=(x,y,seed=0)=>{
  let a=Math.imul(x+7,0x3bb0413f)^Math.imul(y+11,0x459343f)^Math.imul(seed+23,0xa571e83);
  a=Math.imul(a^(a>>>15),0x2c1b3c6d);return ((a^(a>>>12))>>>0)/4294967296-.5;
 };
 const W=(n,d)=>((n%d)+d)%d;
 const apply=(name,hex,n,paint)=>{
  const rgb=color(hex),px=new Uint8ClampedArray(1024);
  let seed=0;for(const c of name)seed=Math.imul(seed,33)^c.charCodeAt(0);
  for(let y=0;y<16;y++)for(let x=0;x<16;x++){
   const grain=hash(x,y,seed),fringe=hash(x>>1,y>>1,seed+11);
   const p=paint?.(x,y,grain,fringe)||[0];
   const light=(p[0]+n*(.66*grain+.53*fringe))*factor;
   for(let c=0;c<3;c++){
    const a=(p[1]||rgb)[c]+light;
    const v=early?Math.round(a/7)*7:mid?Math.round(a/4)*4:a;
    px[4*(16*y+x)+c]=v+(c===2&&light<0?-light*.07:c===0&&light>0?light*.1:0);
   }
   px[4*(16*y+x)+3]=p[2]??255;
  }
  result.set('block/'+name,px);
 };
 // Irregular split stone, with the highlight restricted to the upper edge
 // of each fragment. Distances wrap on both axes.
 function quarry(x,y,step,salt){
  const cx=Math.floor(x/step),cy=Math.floor(y/step),wrap=16/step;
  let best=500,other=500,index=0,dx=0,dy=0;
  for(let row=cy-1;row<=cy+1;row++)for(let col=cx-1;col<=cx+1;col++){
   const a=W(col,wrap),b=W(row,wrap),xx=x-(col+.5+hash(a,b,salt)*.78)*step;
   const yy=y-(row+.5+hash(a,b,salt+23)*.8)*step;
   const dist=xx*xx+yy*yy;
   if(dist<best){other=best;best=dist;index=a+b*wrap;dx=xx;dy=yy}
   else other=Math.min(other,dist);
  }
  return [Math.sqrt(other)-Math.sqrt(best),dx+dy,index];
 }
 const minerals={
  stone:early?'828282':mid?'7e7e7d':'79787a',andesite:'858889',granite:'9c7162',diorite:'c1c2bd',obsidian:'231c3c',bedrock:'595854',
  sand:'dfd09e',red_sand:'be6931',gravel:'817c79',dirt:'8a6041',clay:'a3aabb',snow:'edf7fa',end_stone:'e0dfab',
  netherrack:early?'843a38':mid?'783b40':'692f34',soul_sand:'534135',terracotta:'9e5b41',sandstone_top:'dbcb94',
  red_sandstone_top:'b6622e',mossy_cobblestone:'77766a',cobblestone:'737476',sponge:'c5bd54',wet_sponge:'a8a235',
  grass_block_top:'a5a5a5',grass_block_side_overlay:'adadad',grass_block_side:'895d3d',grass_block_snow:'856247',
  mycelium_top:'735e65',podzol_top:'674125',prismarine:'5eaaa2',dark_prismarine:'30574b',glowstone:'ddac61',
  smooth_stone:'b1b1b1',packed_ice:'9fc1ef',ice:'a1c9f1'
 };
 if(!old)Object.assign(minerals,{deepslate:'535258',deepslate_top:'53535c',cobbled_deepslate:'494951',tuff:'65675d',
  calcite:'e4e5e2',dripstone_block:'8e7663',ancient_debris_side:'5d3e37',basalt_side:'4e4d51',blackstone:'2d2932',
  moss_block:'647f38',blue_ice:'72a6e4',mud:'3d3c40',soul_soil:'4b3629',warped_nylium:'277f83',crimson_nylium:'842133'});
 const moss=color('586636'),green=color('798254'),white=color('eef7fc'),glow=color('ffea9c'),char=color('694737');
 const edge=x=>3+Math.floor((hash(x,3,351)+.5)*3);
 for(const [name,hex] of Object.entries(minerals)){
  const rough=/cobb|bedrock|gravel|stone$|sponge|deepslate|obsidian|^dirt|netherrack|soil|end_stone|soul_|^grass/.test(name);
  const noisy=rough?old?44:34:/sand|ice|snow/.test(name)?17:26;
  apply(name,hex,noisy,(x,y,g,f)=>{
   if(name.startsWith('grass_block_')&&name!=='grass_block_top'){
    const bottom=edge(x);
    if(name==='grass_block_side_overlay')return [g*26-(y*2),null,y<bottom?255:0];
    if(y<bottom)return [g*29-y*2,name.endsWith('_snow')?white:green];
    if(y===bottom)return [-19];
   }
   if(name==='glowstone'){
    const [r,face]=quarry(x,y,4,76);
    return r<.63?[-12,char]:r>1.7?[10,glow]:[face<0?15:-12];
   }
   if(/cobbl|bedrock|obsidian|sponge|gravel|netherrack|prismarine$|deepslate|blackstone|soul_sand|end_stone/.test(name)){
    const [r,face,i]=quarry(x,y,name==='bedrock'?2:4,55);
    const glass=name==='obsidian',level=hash(i,26)*27;
    if(name.startsWith('mossy')&&f+g*.4>.24)return [g*12,moss];
    if(name.endsWith('sponge'))return [r>1.8?-48:r>1.3?14:2];
    if(name==='gravel'||name==='end_stone')return [level*.58+(r<.5?-15:0)];
    if(glass)return [r<.7&&face<0?18:level*.45-5];
    return [level+(r<.54?-29:r<1.15&&face<0?21:face>1?-11:1)*(/deepslate|stone$/.test(name)&&!name.includes('cobble')?.58:1)];
   }
   if(name==='ice')return [(x+y)%13===1?41:2,null,156];
   if(name==='stone'||/granite|andesite|diorite|basalt/.test(name)){
    const strata=hash(Math.floor(W(x+2*Math.floor(y/2),16)/4),y>>1,99);
    return [strata*22+(g>.46?9:0)];
   }
   if(name==='grass_block_top')return [hash(x,y>>1)*31];
   return [g>.44?12:g<-.45?-13:0];
  });
 }
 const woods={oak:'ae8753',birch:'d1be84',spruce:'785333',jungle:'a26e4b',dark_oak:'482e20',acacia:'b55d38'};
 if(!old)Object.assign(woods,{cherry:'e2aaa7',mangrove:'773637',pale_oak:'e6e4dd'});
 for(const [wood,hex] of Object.entries(woods)){
  apply(wood+'_planks',hex,19,(x,y,g)=>{
   const j=y>>2,d=y%4,u=W(x+6*(j%2)+3*j,16),grain=hash((u>>2),y,35);
   const nail=(u===1||u===14)&&d===2;
   return [(d===3?-36:d===0?13:0)+(u===15?-29:nail?-17:0)+grain*23+hash(9,j,11)*8];
  });
  apply(wood+'_log',wood==='birch'?'d3d0c5':wood==='cherry'?'51303d':hex,22,(x,y,g)=>{
   if(wood==='birch')return [hash(x>>2,y,88)<-.39&&g<.28?-138:g*40];
   return [hash(x,32)*52+hash(x,y>>2,39)*31-34];
  });
  apply(wood+'_log_top',hex,18,(x,y)=>{
   const a=Math.abs(x-7.5),b=Math.abs(y-7.5),r=Math.floor(Math.max(a,b)+Math.min(a,b)*.15);
   return [Math.max(a,b)===7.5?-39:r%3===0?-8:19];
  });
 }
 const rows={bricks:'a0523e',stone_bricks:'7b7b7b',cracked_stone_bricks:'767677',mossy_stone_bricks:'737574',nether_bricks:'402129',
  prismarine_bricks:'64aba2',sandstone:'dccb90',red_sandstone:'b96b33'};
 if(!early)Object.assign(rows,{red_nether_bricks:'552024',end_stone_bricks:'d8dba1'});
 if(!old)Object.assign(rows,{deepslate_bricks:'49474c',deepslate_tiles:'323137',mud_bricks:'805f49',tuff_bricks:'61665a'});
 const grout=color('b7aaa1');
 for(const [name,hex] of Object.entries(rows)){
  apply(name,hex,18,(x,y,g,f)=>{
   const v=y%4,u=W(x+4*(y>>2),8);
   if(name.startsWith('mossy')&&g*.4+f>.19)return [-6,moss];
   if(name.startsWith('cracked')&&W(x+Math.round(y*.45)+Math.floor(f+.5),8)===3)return [-37];
   if(v===3||u===7)return name==='bricks'?[g*15,grout]:[name.includes('nether')?-17:-30];
   return [(u===0||v===0?14:v===2||u===6?-8:0)+hash(y>>2,(x+4*(y>>2))>>3,337)*21];
  });
 }
 const dyes={white:'e4e7e9',orange:'eb8022',magenta:'bf47ad',light_blue:'48aadd',yellow:'efc139',lime:'86c734',
  pink:'e891b2',gray:'454a51',light_gray:'9a9991',cyan:'1f949d',purple:'7d339c',blue:'3a4eac',brown:'734832',
  green:'56772a',red:'b6332b',black:'232328'};
 for(const [name,hex] of Object.entries(dyes)){
  apply(name+'_wool',hex,20,(x,y)=>[Math.floor((x+y)/2)%2?-8:7]);
  if(!early){
   apply(name+'_concrete',hex,5,()=>[-7]);
   apply(name+'_concrete_powder',hex,38,()=>[4]);
  }
  apply(name+'_terracotta','000000',9,()=>[0,color(hex).map((c,i)=>c*.42+[127,77,58][i]*.58)]);
 }
 const ores={coal:'313237',diamond:'5debd6',gold:'f9cf4d',iron:'e6ac88',emerald:'34da7a',lapis:'345ec3',redstone:'db2229'};
 if(!old)ores.copper='d28158';
 for(const [name,hex] of Object.entries(ores)){
  apply(name+'_block',hex,12,(x,y,g)=>{
   const edge=Math.min(x,y,15-x,15-y);
   return [(edge===0?-28:edge===1?10:x+y<10?15:x+y>23?-14:0)+((x+y)%13===4?11:0)];
  });
  const gem=color(hex);
  for(const dark of old?[false]:[false,true]){
   apply((dark?'deepslate_':'')+name+'_ore',dark?'4e4e53':'7b7b7e',30,(x,y,g)=>{
    const seed=old?12:name.charCodeAt(0)*13+name.charCodeAt(1);
    const [r,face,id]=quarry(x,y,4,seed);
    if(r<1.65||hash(id,seed,87)<-.175)return [hash(x>>2,y>>1)*17];
    return [face<0?32:-16,gem];
   });
  }
 }
 return result;
}
const sets={classic8:'1.8.9',classic12:'1.12.2',modern21:'1.21.x'},tiles=new Map();
function preset(id){
 if(!Object.hasOwn(sets,id))return null;
 if(tiles.has(id))return tiles.get(id);
 const c=C.canvas(16,16),g=c.getContext('2d'),data=g.createImageData(16,16),assets={};
 for(const [key,px] of lookTiles(id)){
  data.data.set(px);g.putImageData(data,0,0);assets[key]=c.toDataURL('image/png');
 }
 const kit=Object.freeze({name:'AThumbNail · '+({classic8:'Retro',classic12:'Soft',modern21:'Vivid'})[id],edition:id,preset:id,assets:Object.freeze(assets)});
 tiles.set(id,kit);return kit;
}
function infer(file,classic,items){
 if(classic){
  if(/(^|\D)1\.8(\D|$)/.test(file.name))return 'classic8';
  return /(^|\D)1\.12(\D|$)/.test(file.name)||items.some(n=>n.name.includes('blocks/concrete_'))?'classic12':'classic8';
 }
 return /(^|\D)1\.21(\D|$)/.test(file.name)?'modern21':'';
}
C.packEd={classicKey,lookTiles,preset,infer,sets};
})();
/* Skin, equipment, sprite and world textures all use the same chosen resource pack.
   A data-URI cache keeps canvas export origin-clean in a double-clicked file:// build. */
(() => {
'use strict';
const C=window.CoverStudio, L=window.CoverLocal||{packs:{},pool:[],plates:[],names:{},defaultVersion:''};
C.local=L;
const defaults=[['steve','Steve 史蒂夫'],['alex','Alex 艾利克斯'],['ari','Ari'],['efe','Efe'],['kai','Kai'],['makena','Makena'],['noor','Noor'],['sunny','Sunny'],['zuri','Zuri']].map(([id,name])=>({id,name,slim:['alex','ari','kai','noor','zuri'].includes(id),base:true}));
const named=L.players;
const winter=L.snowRider?.textures||{};
const refreshStyles=()=>{
 C.skinStyles=[...defaults.slice(0,2),...named.filter(p=>p.texture!=null),...defaults.slice(2)];
 if(winter['player/frostbound'])C.skinStyles.push({id:'frostbound',name:'雪原骑手',slim:false});
};
refreshStyles();
C.skinInfo=key=>C.skinStyles.find(d=>d.id===key);
C.skinSlim=key=>C.images.has(key)?C.detectSlim(C.images.get(key)):!!C.skinInfo(key)?.slim;
C.presetSkin=(key,slim)=>{
 const info=C.skinInfo(key);
 if(!info)return null;
 return C.tex?.(info.base?'entity/player/'+(slim?'slim/':'wide/')+key:'player/'+key);
};
C.loadImage=src=>new Promise((resolve,reject)=>{
 const im=new Image();
 im.onload=()=>resolve(im);im.onerror=()=>reject(Error('图片无法打开，请换一张再试'));im.src=src;
});
const sources=new Map();
C.loadPlate=async ref=>{
 if(!Object.hasOwn(L.photos,ref))throw Error('没有找到背景 '+ref);
 if(!sources.has(ref)){
  if(sources.size>6)sources.delete(sources.keys().next().value);
  sources.set(ref,C.loadImage(L.photos[ref]));
 }
 return sources.get(ref);
};
const equip='entity/equipment/',hud='gui/sprites/hud/',trims='trims/entity/';
C.hud=hud;
C.hudHeart=hud+'heart/';
// Keep retired materials readable on existing actors without offering them on new outfits.
C.armorChoices={diamond:'钻石',netherite:'下界合金',iron:'铁',gold:'金',copper:'铜',chainmail:'锁链',leather:'皮革'};
C.armors={...C.armorChoices,frostbound:'霜铠'};
C.trimStyles={none:'无纹饰',sentry:'哨兵',dune:'沙丘',coast:'海岸',wild:'荒野',ward:'监守',eye:'眼眸',vex:'恼鬼',tide:'海洋',snout:'猪鼻',rib:'肋骨',spire:'尖塔',wayfinder:'向导',shaper:'塑造',silence:'幽静',raiser:'牧民',host:'雇主',flow:'涡流',bolt:'镶铆'};
C.trimColors={redstone:'红石',amethyst:'紫水晶',gold:'金',diamond:'钻石',iron:'铁',netherite:'下界合金',copper:'铜',emerald:'绿宝石',lapis:'青金石',quartz:'石英',resin:'树脂'};
C.trimItems={redstone:'redstone',amethyst:'amethyst_shard',gold:'gold_ingot',diamond:'diamond',iron:'iron_ingot',netherite:'netherite_ingot',copper:'copper_ingot',emerald:'emerald',lapis:'lapis_lazuli',quartz:'quartz',resin:'resin_brick'};
// Pattern and inlay are independent. A gold helmet can follow every change
// to the suit's pattern without losing its own inlay.
C.trimFor=(a,slot)=>{
 const part=a.trims?.[slot];
 const get=k=>part?.[k]&&part[k]!=='inherit'?part[k]:a[k];
 return {trim:get('trim')||'none',trimColor:get('trimColor')||'redstone'};
};
C.setTrim=(a,slot,key,value)=>{
 const all=slot==='all',parts=Object.keys(C.gearSlots);
 if(all){
  a[key]=value;
  for(const p of Object.values(a.trims))p[key]='inherit';
 }else a.trims[slot][key]=value;
 if(value==='inherit'||value==='none')return;
 // Preview a material immediately, even on a new character. Never replace
 // a user's existing armor, or equip unrelated pieces in single-piece mode.
 if(all&&parts.every(k=>a.armor[k]==='none'))a.armor=C.armorSet('diamond');
 if(!all&&a.armor[slot]==='none')a.armor[slot]='diamond';
 if(key==='trimColor'){
  const worn=all?parts.filter(k=>a.armor[k]!=='none'):[slot];
  if(worn.every(k=>C.trimFor(a,k).trim==='none')){
   if(all){
    if(a.trim==='none')a.trim='sentry';
    for(const k of worn)a.trims[k].trim='inherit';
   }else a.trims[slot].trim=a.trim==='none'?'sentry':'inherit';
  }
 }
};
C.trimPalette=(key,armor)=>{
 const base='trims/color_palettes/'+key;
 return (key===armor&&C.tex(base+'_darker'))||C.tex(base);
};
C.equipKey=(slot,mat)=>equip+(slot==='legs'?'humanoid_leggings/':'humanoid/')+
 (slot==='boots'&&mat==='frostbound'?'frostbound_boots':mat);
C.handBlocks=['grass_block','tnt','diamond_block','gold_block','redstone_block','emerald_block','lapis_block','obsidian','ice','oak_log','oak_planks','stone','dirt','amethyst_block','netherrack','glowstone','bookshelf','crafting_table','furnace','sea_lantern','cherry_leaves'];
const handTiles=new Map();
C.handBlock=k=>handTiles.get(k==='cube'?'block/grass_block':C.packPath(k));
C.defaultItems=['diamond_sword','netherite_sword','diamond_pickaxe','mace','golden_apple','ender_pearl','totem_of_undying','diamond','lantern','enchanted_book','trident','shield','nether_star','amethyst_shard','emerald','end_crystal','firework_rocket','spyglass','map','iron_axe','torch','dragon_breath','bow','golden_sword','gold_ingot','iron_sword','ender_eye','netherite_axe','diamond_axe','netherite_shovel','netherite_helmet','netherite_chestplate','netherite_leggings','netherite_boots'];
const aliases={'item/torch':'block/torch','item/soul_torch':'block/soul_torch','item/redstone_torch':'block/redstone_torch','item/crossbow':'item/crossbow_standby',gem:'item/diamond',apple:'item/golden_apple',compass:'item/compass_16',book:'item/enchanted_book',map:'item/map',lantern:'item/lantern',torch:'block/torch',orb:'item/ender_pearl',ice:'block/blue_ice',crystal:'block/amethyst_block',cube:'block/grass_block_side'};
C.resourceName=k=>C.isLocalModel?.(k)?C.modelName(k):k==='item/crossbow_standby'?'弩':k==='block/grass_block'?'草方块':k==='item/shield'?'盾牌':L.names[k]||C.blockLabel?.(k)||L.names[k.replace(/^item\//,'block/')]||L.names[k.replace(/_\d+$/,'')]||C.textureLabel?.(k.split('/').pop())||k.split('/').pop().replaceAll('_',' ');
let active,serial=0;
const decodes=new Map(),overlaid=new Map();
function selectPack(version,custom){
 const from={...L.packs[version]},over=custom?.assets||{},key=++serial;
 for(const player of named)if(player.texture!=null)from['player/'+player.id]=player.texture;
 const names=[...new Set([...Object.keys(from),...Object.keys(winter),...Object.keys(over)])];
 const src=path=>!path.startsWith('player/')&&Object.hasOwn(over,path)?over[path]:Object.hasOwn(winter,path)?winter[path]:L.pool[from[path]];
 const cache=new Map();
 const load=path=>{
  if(!src(path))return Promise.resolve(null);
  if(cache.has(path))return Promise.resolve(cache.get(path));
  const uri=src(path);
  if(!decodes.has(uri)){
   const decode=C.loadImage(uri).then(im=>{
    if(im.width>4096||im.height>16384||im.width*im.height>4194304)throw Error('贴图尺寸过大');
    const strip=/^(?:block|item|particle)\//.test(path)&&im.height>im.width&&im.height%im.width===0;
    let w=im.width,h=strip?im.width:im.height;
    const factor=Math.min(1,256/w,256/h),out=C.canvas(w*factor,h*factor),g=out.getContext('2d');
    g.imageSmoothingEnabled=false;
    g.drawImage(im,0,0,w,h,0,0,out.width,out.height);
    const px=C.readPixels(out);
    return px;
   });
   decodes.set(uri,decode);
  }
  return decodes.get(uri).then(px=>{cache.set(path,px);return px});
 };
 return {version,custom,key,names,src,load,cache};
}
C.packPath=k=>aliases[k]||k;
C.loadTexture=k=>active.load(C.packPath(k));
C.tex=k=>active?.cache.get(C.packPath(k));
C.texSrc=k=>active?.src(C.packPath(k));
C.prepareItems=async (keys,{held=true}={})=>{
 const list=[...new Set(keys)].filter(Boolean);
 const assets=list.map(async k=>{
  if(C.isLocalModel?.(k)){
   try{await C.loadModel(k)}
   catch{C.app?.toast?.('部分手持模型尚未载入。请在「装备 → 本地模型」中选择对应资源包。',true)}
   return;
  }
  await C.loadTexture(k);
  if(k==='item/trident'&&C.texSrc('entity/trident_riptide'))await C.loadTexture('entity/trident_riptide');
  if(k==='item/arrow')for(const name of ['arrow','tipped_arrow']){
   const tile='entity/projectiles/'+name;
   if(C.texSrc(tile))await C.loadTexture(tile);
  }
  if(k==='item/bow'||k==='item/crossbow'||k==='item/crossbow_standby'){
   const stem=k.replace('_standby','');
   await Promise.all([0,1,2].map(i=>C.loadTexture(stem+'_pulling_'+i)));
   if(stem==='item/crossbow')await C.loadTexture('item/crossbow_arrow');
  }
  if(k.endsWith('_spear'))await C.loadTexture(k+'_in_hand');
  if(k==='item/spyglass')await C.loadTexture('item/spyglass_model');
  if(k.startsWith('item/')&&k.endsWith('lantern'))await C.loadTexture(k.replace('item/','block/'));
 });
 if(held&&C.blockItems)assets.push(C.blockItems.prepare(list));
 await Promise.all(assets);
};
let initialPlayers=null,generation=0;
// Keep the 2D document's decoded assets while a separate 3D draft tries
// a pack. Cancelling must restore the exact pack, even without connectivity.
C.holdPack=()=>({pack:active,items:C.paletteItems,tiles:new Map(handTiles)});
C.reactivatePack=held=>{
 generation++;active=C.pack=held.pack;C.paletteItems=held.items;
 handTiles.clear();for(const [key,value] of held.tiles)handTiles.set(key,value);
 overlaid.clear();C.resetRigCache();C.resetCrowdCache?.();C.resetTeamCache?.();
 C.addStatusIcons?.(active.names);
};
C.selectPack=async(version=L.defaultVersion,custom=null)=>{
 const attempt=++generation;
 if(C.vanilla.isClassic(custom?.preset))custom=await C.vanilla.classic(custom.preset);
 else if(custom?.preset&&Object.hasOwn(C.packEd.sets,custom.preset))custom=C.packEd.preset(custom.preset);
 if(attempt!==generation)return false;
 initialPlayers??=C.vanilla.loadPlayers();
 C.vanilla.prepareModels(version);
 await Promise.all([C.vanilla.load(version),initialPlayers]);
 if(attempt!==generation)return false;
 refreshStyles();
 const candidate=selectPack(version,custom);
 const always=candidate.names.filter(n=>/^block\/fire_[01]$/.test(n)||/^block\/destroy_stage_[0-9]$/.test(n)||C.mobTiles?.has(n)||n.startsWith(hud)||n.startsWith('trims/')||n.startsWith(equip)||n.startsWith('entity/shield/')||n==='entity/end_crystal/end_crystal'||n.startsWith('entity/trident/')||n.startsWith('entity/player/')||n.startsWith('player/')||n.startsWith('misc/enchanted_glint_')||n==='font/ascii'||n.startsWith('mob_effect/')||n.startsWith('particle/'));
 await Promise.all([...always,...(C.propTextures||[]),'environment/snow','environment/rain','item/goat_horn','item/potion','item/brush',...(C.particleAssets||[]),...candidate.names.filter(n=>C.gameTexture?.(n)),...(C.gameItems||[]),'entity/equipment/wings/elytra','block/grass_block_top','block/red_mushroom','block/brown_mushroom','item/spyglass_model','block/lantern',...Object.values(aliases),...C.defaultItems.map(n=>'item/'+n)].map(key=>candidate.load(key)));
 if(candidate.key!==serial||attempt!==generation)return false;
 active=C.pack=candidate;
 C.addStatusIcons?.(candidate.names);
 C.paletteItems=candidate.names.filter(n=>n.startsWith('item/')&&(!/_(\d\d|in_hand|pulling_\d|cast)$/.test(n)||/^(item\/(clock|compass|recovery_compass)_16)$/.test(n))&&!n.endsWith('_model')&&!n.endsWith('_overlay'));
 if(candidate.src('entity/shield/shield_base_nopattern'))C.paletteItems.unshift('item/shield');
 overlaid.clear();handTiles.clear();C.resetRigCache();C.resetCrowdCache?.();C.resetTeamCache?.();
 const entries=await Promise.all([...new Set([...C.handBlocks,...C.platformBlocks])].map(async name=>{
  const out=await C.cubeTiles(name);
  if(out)return ['block/'+name,out];
 }));
 if(candidate.key!==serial||attempt!==generation)return false;
 for(const entry of entries)if(entry)handTiles.set(...entry);
 C.paletteItems.push(...[...handTiles.keys()].filter(k=>C.handBlocks.includes(k.slice(6))),...candidate.names.filter(n=>/^block\/(?:copper_|redstone_|soul_)?torch$/.test(n)));return true;
};
// Motifs are drawn in the rectangular front face's UV coordinates.
// The gray rim, back and grip continue to come from the resource pack.
function shieldArt(ctx,style,color){
 ctx.fillStyle=color;
 const rect=(x,y,w,h,alpha=1)=>{ctx.globalAlpha=alpha;ctx.fillRect(x+1,y+1,w,h)};
 if(style==='crescent'){
  for(const [x,y,w,h,t] of [[3,3,1,2,.72],[5,2,2,1,.43],[7,3,2,2,.76],[9,4,1,3,1],[10,6,1,10,.89],
    [9,12,1,5,.65],[7,16,2,2,.76],[4,17,3,1,.42],[3,15,1,2,.76],[5,13,1,2,.24],[8,8,1,2,.43],[8,1,3,2,.33]])rect(x,y,w,h,t);
 }else if(style==='bars'){
  rect(3,2,1,9);rect(3,13,1,6);rect(5,2,1,5);rect(5,9,1,11);rect(7,2,1,16);rect(9,5,1,6);rect(9,13,1,7);
 }else if(style==='gem'){
  // Stepped socket on the front panel. Use the user's base and ink.
  const pixel=(x,y,col,a)=>{ctx.fillStyle=col;rect(x,2*y,1,2,a)};
  for(let y=0;y<11;y++)for(let x=0;x<12;x++){
   const i=Math.min(x,11-x),j=Math.min(y,10-y),edge=Math.min(i,j);
   const dist=Math.abs(x-5.5)+Math.abs(y-5),hi=x+y<10;
   if(Math.abs(x-5.5)>3&&Math.abs(y-5)>3)continue;
   if(!edge)pixel(x,y,'#092436',.91);
   else if(edge===1)pixel(x,y,color,hi?.96:.62);
   else if(edge===2)pixel(x,y,color,hi?.56:.27);
   else pixel(x,y,'#102238',.4);
   if(dist<2.6)pixel(x,y,color,.56);
   if(dist<1.6)pixel(x,y,color,1);
   if(dist<.6)pixel(x,y,'#ffffff',.93);
   if(edge===1&&hi)pixel(x,y,'#d9ffff',.24);
   if(edge===2&&hi)pixel(x,y,'#071f33',.31);
   if(edge===1&&x===2&&y===1)pixel(x,y,'#f7ffff',.78);
  }
 }else if(style==='squares'){
  for(let j=0;j<7;j++)for(let i=0;i<6;i++)if((i+j)%2===1&&Math.hypot(i-2.5,j-3)<3.6)rect(i+3,j+7,1,1,.86);
 }
}
C.shieldTexture=a=>{
 const path='entity/shield/',basic=C.tex(path+'shield_base_nopattern');
 if(!basic||a.shieldPattern==='vanilla'||(!a.shield&&!a.shieldPattern))return basic;
 const key=['shield',a.shield,a.shieldInk,a.shieldPattern,a.shieldText,a.shieldPattern==='text'&&!!a.mirror].join('/');
 if(overlaid.has(key))return overlaid.get(key);
 // Tint only the planks on the unpatterned atlas. Preserve the metal rim,
 // grain and handle, including custom packs with higher UV resolutions.
 if(a.shieldPattern==='wood'){
  const c=C.canvas(basic.width,basic.height),ctx=c.getContext('2d'),rgb=C.rgb(a.shield||'#784529');
  ctx.drawImage(basic.image,0,0);const pix=ctx.getImageData(0,0,c.width,c.height);
  const p=pix.data;
  for(let y=0,j=0;y<c.height;y++)for(let x=0;x<c.width;x++,j+=4){
   const u=x*64/c.width,v=y*64/c.height;
   // Both the face and the inside are the same wood. The narrow rim and
   // separate handle stay untinted on both sides of the shield.
   if(!((u>=2&&u<12)||(u>=15&&u<25))||v<2||v>=22||!p[j+3])continue;
   const lum=(p[j]*.28+p[j+1]*.57+p[j+2]*.15)/112;
   for(let k=0;k<3;k++)p[j+k]=rgb[k]*lum;
  }
  ctx.putImageData(pix,0,0);
  if(overlaid.size>=96)overlaid.clear();
  const out=C.readPixels(c);overlaid.set(key,out);return out;
 }
 const motif=['crescent','bars','squares','gem'].includes(a.shieldPattern);
 const letters=a.shieldPattern==='text',size=letters?Math.max(256,basic.width):basic.width;
 const canvas=C.canvas(size),g=canvas.getContext('2d');
 const base=C.tex(path+'shield_base')||basic;
 g.imageSmoothingEnabled=false;g.drawImage(base.image,0,0,size,size);
 const layers=[['base',a.shield||'#9255ed']];
 if(!letters&&!motif&&a.shieldPattern&&a.shieldPattern!=='plain')layers.push([a.shieldPattern,a.shieldInk||'#efefff']);
 for(const [part,col] of layers){
  const src=C.tex(path+part);if(!src)continue;
  const tile=C.canvas(size),t=tile.getContext('2d');t.imageSmoothingEnabled=false;
  t.drawImage(src.image,0,0,tile.width,tile.height);
  t.globalCompositeOperation='multiply';t.fillStyle=col;t.fillRect(0,0,tile.width,tile.height);
  t.globalCompositeOperation='destination-in';t.drawImage(src.image,0,0,tile.width,tile.height);
  g.drawImage(tile,0,0);
 }
 if(motif){
  g.save();g.scale(size/64,size/64);shieldArt(g,a.shieldPattern,a.shieldInk||'#f5efff');g.restore();
 }
 if(letters){
  const text=String(a.shieldText??'MC').trim().toUpperCase().slice(0,3),font=C.tex('font/ascii');
  const scale=size/64;
  g.save();g.scale(scale,scale);g.translate(7,12);g.rotate(Math.PI/2);
  // Reflect the lettering along its baseline before the armature is mirrored.
  if(a.mirror)g.scale(-1,1);
  g.fillStyle=a.shieldInk||'#ffffff';
  const cell=Math.min(7,18/Math.max(1,text.length));
  for(let j=0;j<text.length;j++){
   const code=text.charCodeAt(j),x=(j-text.length*.5)*cell;
   if(!font||code<32||code>126)continue;
   const d=font.width/16;
   for(let v=0;v<8;v++)for(let u=0;u<7;u++){
    const px=Math.floor((code%16+(u+.5)/8)*d),py=Math.floor(((code>>4)+(v+.5)/8)*d);
    if(font.p[(px+py*font.width)*4+3]>128)g.fillRect(x+(u+.45)*cell/7,v-3.5,cell*.18,1.08);
   }
  }
  g.restore();
 }
 const out=C.readPixels(canvas);
 if(overlaid.size>=96)overlaid.clear();overlaid.set(key,out);return out;
};
C.armorAtlas=(slot,mat,a,base)=>{
 const atlas=mat==='tint'?'iron':mat;
 const src=base||C.tex(C.equipKey(slot,atlas));if(!src)return null;
 const layer=slot==='legs'?'humanoid_leggings':'humanoid';
 const {trim,trimColor}=C.trimFor(a,slot);
 const cacheKey=[layer,mat,trim,trimColor,['leather','tint'].includes(mat)?a.metal:null,base?slot:null,base?a.metal:null].join('|');
 if(overlaid.has(cacheKey))return overlaid.get(cacheKey);
 const tint=C.tex(trims+layer+'/'+trim),palette=C.tex('trims/color_palettes/trim_palette');
 const custom=/^#[0-9a-f]{6}$/i.test(trimColor);
 const chosen=custom?null:C.trimPalette(trimColor,mat);
 if(!tint&&mat!=='leather'&&mat!=='tint')return src;
 const {width:w,height:h}=src,canvas=C.canvas(w,h),g=canvas.getContext('2d');g.imageSmoothingEnabled=false;
 g.drawImage(src.image,0,0);
 if(mat==='leather'||mat==='tint'){
  const t=g.getImageData(0,0,w,h),col=C.rgb(a.metal||'#985d37');
  for(let i=0;i<t.data.length;i+=4)for(let j=0;j<3;j++)t.data[i+j]=t.data[i+j]*col[j]/187;
  g.putImageData(t,0,0);
  const top=mat==='leather'&&C.tex(C.equipKey(slot,mat+'_overlay'));if(top)g.drawImage(top.image,0,0,w,h);
 }
 let trimMask;
 if(tint&&palette&&(chosen||custom)){
  const t=C.readPixels(tint.image,w,h),pixels=t.p;
  const map=new Map(),color=(a,i)=>(a[i]<<16)|(a[i+1]<<8)|a[i+2];
  for(let i=0;i<palette.p.length;i+=4){
   const tone=palette.p[i]/255;
   if(custom){
    const shade=tone>.63?C.mix(trimColor,'#ffffff',(tone-.63)*1.75):C.shade(trimColor,.24+tone*1.2);
    map.set(color(palette.p,i),C.rgb(shade));
   }else if(i<chosen.p.length)map.set(color(palette.p,i),chosen.p.slice(i,i+3));
  }
  trimMask=new Uint8Array(w*h);
  for(let i=0;i<pixels.length;i+=4)if(pixels[i+3]){
   trimMask[i/4]=pixels[i+3];
   const v=map.get(color(pixels,i));if(v)pixels.set(v,i);
  }
  t.image.getContext('2d').putImageData(new ImageData(pixels,w,h),0,0);g.drawImage(t.image,0,0);
 }
 const entry=C.readPixels(canvas);if(trimMask)entry.trimMask=trimMask;
 if(overlaid.size>=96)overlaid.clear();
 if(w<=256)overlaid.set(cacheKey,entry);
 return entry;
};
C.fileString=blob=>new Promise((done,fail)=>{
 const reader=new FileReader();reader.onload=()=>done(reader.result);reader.onerror=()=>fail(Error('无法读取所选文件'));reader.readAsDataURL(blob);
});
C.packFromZip=async file=>{
 const match=/(?:^|\/)assets\/minecraft\/textures\/((?:blocks?|items?|models\/armor|mob_effect|particle|environment(?:\/celestial(?:\/moon)?)?|entity\/(?:bed|chest|signs(?:\/hanging)?|creeper|chicken|pig|cow|enderman|zombie|skeleton|wither|blaze|slime|sheep|spider|villager(?:\/type)?|illager|iron_golem|snow_golem|ghast|squid|bee|warden)|entity\/player\/(?:wide|slim)|entity\/shield|entity\/trident|entity\/end_crystal|palettes\/trim|misc|gui\/sprites\/hud(?:\/heart)?|entity\/equipment\/(?:humanoid(?:_leggings)?|wings)|trims\/(?:color_palettes|entity\/humanoid(?:_leggings)?))\/[a-z0-9_]+|font\/ascii|entity\/(?:shield_base(?:_nopattern)?|trident|blaze|snow_golem|spider_eyes|steve|alex|elytra|chicken|iron_golem|snowman|squid|endercrystal\/endercrystal)|palettes\/trim_base)\.png$/i;
 const textureKey=name=>{
  const path=name.match(match)?.[1]||name.match(/(?:^|\/)assets\/minecraft\/textures\/(gui\/[a-z0-9_\/]+)\.png$/i)?.[1];
  return path&&(match.test(name)||C.gameTexture?.(path.toLowerCase()))?path.toLowerCase():null;
 };
 const sequence=name=>{
  const id=name.match(/(?:^|\/)assets\/minecraft\/particles\/([a-z0-9_]+)\.json$/)?.[1];
  return id&&Object.hasOwn(C.particleInfo,id)?id:null;
 };
 const contents=await C.zipEntries(file,name=>!!textureKey(name)||!!sequence(name));
 const assets=Object.create(null),particleFrames=Object.create(null);
 const classic=contents.some(n=>/\/textures\/(blocks|items)\//.test(n.name));
 const edition=C.packEd.infer(file,classic,contents);
 const priority=Object.create(null);
 let total=0;
 if(!contents.length)throw Error('没有找到 Java 版贴图。光影 ZIP 请到「光影 → 导入光影」打开。');
 if(contents.length>5800)throw Error('贴图超过 5,800 项，请精简材质包');
 for(const {name,read,size} of contents){
  const particle=sequence(name);
  if(particle){
   if(size>32768||Object.hasOwn(particleFrames,particle))throw Error('粒子定义过大或重复 · '+particle);
   const data=await read();
   const sheet=JSON.parse(new TextDecoder().decode(data)).textures;
   if(!Array.isArray(sheet)||!sheet.length||sheet.length>128||
    !sheet.every(k=>typeof k==='string'&&/^(?:minecraft:)?[a-z0-9_]{1,96}$/.test(k)))throw Error('粒子序列格式无效 · '+particle);
   particleFrames[particle]=sheet.map(k=>k.replace(/^minecraft:/,''));
   continue;
  }
  const raw=textureKey(name),mapped=C.packEd.classicKey(raw),key=classic?C.vanilla.classicName(raw):C.vanilla.textureKey(mapped);
  const rank=raw===mapped?3:raw.split('/').pop()===mapped.split('/').pop()?2:1;
  if(priority[key]>rank)continue;
  priority[key]=rank;
  if(size>4194304||total+size>96*1024*1024)throw Error('材质包过大，请使用较小的贴图');
  const arr=await read();total+=arr.length;
  if(arr.length>4194304||total>96*1024*1024)throw Error('材质包过大，请使用较小的贴图');
  const d=new DataView(arr.buffer,arr.byteOffset,arr.byteLength);
  if(arr.length<24||d.getUint32(0)!==0x89504e47||d.getUint32(4)!==0x0d0a1a0a||d.getUint32(16)*d.getUint32(20)>4194304)throw Error('存在无效或过大的贴图 '+key);
  assets[key]=await C.fileString(new Blob([arr],{type:'image/png'}));
 }
 return {name:file.name,assets,particleFrames,edition};
};

const names={
 marble:'quartz_block_side',slate:'deepslate_tiles',brick:'bricks',void:'obsidian',slab:'smooth_stone',
 grass:'grass_block',pine:'spruce_leaves',leaves:'oak_leaves',willow:'jungle_leaves',oak:'oak_log',plank:'oak_planks',wood:'spruce_log',vine:'vine',redstone:'redstone_block',
 water:'water_still',snow:'snow',blue:'blue_concrete',roof:'dark_prismarine',black:'black_concrete',lavender:'purpur_block',magenta:'magenta_concrete',red:'red_concrete',coral:'orange_terracotta',pink:'pink_wool',white:'white_concrete',yellow:'yellow_concrete',blueice:'blue_ice',
 copper:'cut_copper',gold:'gold_block',amethyst:'amethyst_block',purple:'purple_concrete',nether:'netherrack',emerald:'emerald_block',teal:'warped_planks',lime:'lime_concrete',cyan:'cyan_concrete',quartz:'quartz_block',hay:'hay_block',
 lamp:'glowstone',fire:'shroomlight',lava:'lava_still',sun:'ochre_froglight_side',light:'sea_lantern',gate:'white_concrete',aqua:'sea_lantern',magic:'nether_portal',rose:'redstone_block',moss:'moss_block',cherry:'cherry_leaves',iron:'iron_block'
};
const variants={grass_block:['grass_block_side','grass_block_top','dirt'],snow_block:['snow'],water:['water_still'],lava:['lava_still'],bubble_column:['water_still'],dirt_path:['dirt_path_side','dirt_path_top','dirt'],sandstone:['sandstone','sandstone_top','sandstone_bottom'],podzol:['podzol_side','podzol_top','dirt'],glass_pane:['glass'],bricks:['bricks'],crafting_table:['crafting_table_front','crafting_table_top','oak_planks'],bookshelf:['bookshelf','oak_planks'],mycelium:['mycelium_side','mycelium_top','dirt'],tnt:['tnt_side','tnt_top','tnt_bottom'],furnace:['furnace_front','furnace_top'],barrel:['barrel_side','barrel_top','barrel_bottom']};
// Families whose block state cannot be resolved by trimming a suffix.
// The top and end of a slab can differ from the texture on its side.
Object.assign(variants,{
 smooth_stone_slab:['smooth_stone_slab_side','smooth_stone','smooth_stone'],
 quartz_slab:['quartz_block_side','quartz_block_top','quartz_block_top'],
 quartz_stairs:['quartz_block_side','quartz_block_top','quartz_block_top'],
 smooth_quartz:['quartz_block_bottom'],purpur:['purpur_block'],petrified_oak:['oak_planks'],
 snow:['snow'],farmland:['dirt','farmland','dirt'],farmland_moist:['dirt','farmland_moist','dirt']
});
for(const base of ['sandstone','red_sandstone']){
 variants['smooth_'+base]=[base+'_top'];
 variants['cut_'+base]=['cut_'+base,base+'_top',base+'_top'];
}
// Crossed quads and ground decals are transparent shapes. Applying a
// texture to the six faces of a cube produces floating duplicate petals.
C.plantModel=key=>{
 const name=key?.startsWith('mc:')?key.slice(3):'';
 if(/^(?:pink_petals|wildflowers|leaf_litter|lily_pad)$/.test(name))return 2;
 return /^(?:poppy|dandelion|golden_dandelion|blue_orchid|allium|azure_bluet|\w+_tulip|oxeye_daisy|cornflower|lily_of_the_valley|wither_rose|torchflower|cactus_flower|\w+_eyeblossom|bush|dead_bush|firefly_bush|short_grass|(?:short|tall)_dry_grass|fern|(?:brown|red)_mushroom|\w+_sapling|(?:sunflower|tall_grass|rose_bush|peony|lilac|large_fern|pitcher_plant)_(?:top|bottom)|(?:wheat|beetroots|carrots|potatoes|sweet_berry_bush)_stage\d)$/.test(name)?1:0;
};
const tints={pink_petals_stem:'#91bd59',wildflowers_stem:'#91bd59',short_grass:'#91bd59',tall_grass_top:'#91bd59',tall_grass_bottom:'#91bd59',fern:'#83b956',large_fern_top:'#83b956',large_fern_bottom:'#83b956',lily_pad:'#57913d',grass_block_top:'#91bd59',grass_block_side_overlay:'#91bd59',oak_leaves:'#80b448',spruce_leaves:'#66966b',birch_leaves:'#96bb68',dark_oak_leaves:'#73a33f',jungle_leaves:'#5fb240',mangrove_leaves:'#92b745',vine:'#7aa941',water_still:'#508ceb',water_flow:'#508ceb'};
// Pre-1.13 water has baked blue pixels. Applying the modern biome colour
// a second time would crush the red and green channels.
const oldWater=name=>/^water_(still|flow)$/.test(name)&&['classic8','classic12'].includes(active?.custom?.edition)&&
 Object.hasOwn(active.custom.assets,'block/'+name);
C.blockTint=name=>oldWater(name)?undefined:tints[name];
const has=name=>!!C.texSrc('block/'+name);
function faces(id){
 const name=id.startsWith('mc:')?id.slice(3):names[id]||id;
 if(Object.hasOwn(variants,name))return variants[name];
 const side=has(name+'_side')?name+'_side':name,top=has(name+'_top')?name+'_top':side;
 return [side,top,has(name+'_bottom')?name+'_bottom':top];
}
C.blockFaces=faces;
C.baseBlockName=key=>({marble:'quartz_block',magma:'magma',water:'water',lava:'lava',snow:'snow_block'})[key]||names[key]||key;
C.cubeTiles=async name=>{
 const [side,up=side,down=up]=faces('mc:'+name);
 const pieces=await Promise.all([side,up,down].map(k=>tile(k)));
 if(!pieces[0])return;
 return pieces.map(t=>{
  const {p,w,h}=t||pieces[0],image=C.canvas(w,h);
  image.getContext('2d').putImageData(new ImageData(p,w,h),0,0);
  return {p,width:w,height:h,image};
 });
};
C.blockName=name=>{
 if(!/^[a-z0-9_]+$/.test(name))return null;
 if(name.startsWith('waxed_')&&name.includes('copper'))name=name.slice(6);
 const candidates=[name];
 if(/_(slab|stairs|wall|fence|fence_gate|button|pressure_plate)$/.test(name)){
  const base=name.replace(/_(?:slab|stairs|wall|fence|fence_gate|button|pressure_plate)$/,'');
  candidates.push(base,base+'s',base+'_planks');
 }
 if(name.endsWith('_wood'))candidates.push(name.replace(/_wood$/,'_log'));
 if(name.endsWith('_stained_glass_pane'))candidates.push(name.slice(0,-5));
 for(const key of candidates)if(Object.hasOwn(variants,key)||has(key)||has(key+'_side'))return 'mc:'+key;
 return null;
};
async function tile(name,volume=false,strength=null,tint){
 const src=await C.loadTexture(C.blockTileKey(name));
 if(!src)return null;
 const {width:w,height:h}=src;
 const px=new Uint8ClampedArray(src.p);
 let col=oldWater(name)?null:tint?C.rgb(tint):tints[name]&&C.rgb(tints[name]);
 if(strength!==null&&/^redstone_dust_(?:dot|line)/.test(name)){
  // Redstone dust uses a greyscale mask. Tint a fresh copy so that
  // several signal strengths can share one source image in the pack.
  const f=C.clamp(strength/15,0,1);
  col=[f?(.4+.6*f)*255:76,Math.max(0,.7*f*f-.5)*255,0];
 }
 for(let i=0;i<px.length;i+=4){
  if(col)for(let a=0;a<3;a++)px[i+a]*=col[a]/255;
  if(!volume&&(name.includes('glass')||name.includes('ice')||name.startsWith('water_'))){
   if(px[i+3]<40){px[i]=154;px[i+1]=202;px[i+2]=229}
   px[i+3]=255;
  }
 }
 if(name==='grass_block_side'){
  const over=await tile('grass_block_side_overlay');
  if(over)for(let i=0;i<w*h;i++){
   const o=(Math.floor(Math.floor(i/w)*over.h/h)*over.w+Math.floor((i%w)*over.w/w))*4;
   const a=over.p[o+3]/255;
   for(let ch=0;ch<3;ch++)px[i*4+ch]=px[i*4+ch]*(1-a)+over.p[o+ch]*a;
  }
 }
 return {p:px,w,h};
}
// A small set of sub-block boxes handles common Java building shapes.
// Geometry uses the same axes as the voxel grid. Pairs are min/max corners.
function blockBoxes(code){
 const a=[],box=(...args)=>a.push(args.map(v=>v/16));
 const slab=(ya,yb)=>box(0,ya,0,16,yb,16);
 const slabEdge=(d,start,end,ya,yb,w=16)=>{
  const lo=8-w/2,hi=8+w/2;
  if(d===0)box(lo,ya,start,hi,yb,end);
  else if(d===1)box(16-end,ya,lo,16-start,yb,hi);
  else if(d===2)box(lo,ya,16-end,hi,yb,16-start);
  else box(start,ya,lo,end,yb,hi);
 };
 const i=parseInt(code.match(/[0-9]+/)?.[0]||0);
 if(code==='lower')slab(0,8);
 else if(code==='upper')slab(8,16);
 else if(code==='lid')slab(13,16);
 else if(code==='mat')slab(0,3);
 else if(code==='bed'){slab(3,9);for(const x of [0,13])for(const z of [0,13])box(x,0,z,x+3,3,z+3)}
 else if(code==='table')slab(0,12);
 else if(code==='chest')box(1,0,1,15,14,15);
 else if(code==='carpet')slab(0,1);
 else if(code==='path')slab(0,15);
 else if(code==='head')box(4,0,4,12,8,12);
 else if(code.startsWith('headwall'))slabEdge((i+2)%4,0,8,4,12,8);
 else if(code.startsWith('snow'))slab(0,2*i);
 else if(code.startsWith('stair')){
  const d=i%4,lo=i<4?8:0,hi=lo+8;
  slab(i<4?0:8,i<4?8:16);
  if(!code.includes('outer'))slabEdge(d,0,8,lo,hi);
  // A straight stair has a second half on the high side. An inner
  // corner adds the adjacent quarter, an outer corner only keeps it.
  if(/(inner|outer)/.test(code)){
   const t=(d+(code.endsWith('left')?3:1))%4;
   const back=code.includes('inner')?(d+2)%4:d;
   const x=t===1||back===1?8:0,z=t===2||back===2?8:0;
   box(x,lo,z,x+8,hi,z+8);
  }
 }else if(code.startsWith('door'))slabEdge((i+2)%4,0,3,0,16);
 else if(code.startsWith('torch'))slabEdge((i+2)%4,i===4?7:12,i===4?9:14,i===4?0:3,i===4?10:13,2);
 else if(code==='lamp')box(5,0,5,11,9,11);
 else if(code==='hanging')box(5,6,5,11,15,11);
 else if(code==='chain')box(7,0,7,9,16,9);
 else{
  const thin=code.startsWith('pane'),wall=code.startsWith('wall'),r=thin?1:wall?4:2;
  box(8-r,0,8-r,8+r,16,8+r);
  for(let d=0;d<4;d++)if(i&(1<<d)){
   if(thin||wall)slabEdge(d,0,8,0,thin?16:14,thin?2:6);
   else {slabEdge(d,0,8,6,9,2);slabEdge(d,0,8,12,15,2)}
  }
 }
 return a;
}
C.blockBoxes=blockBoxes;
// Keep decoded tiles and texture pyramids with the corresponding
// prepared atlas. Rotating a door or changing travel reuses its pixels.
const preparedTiles=new WeakMap();
C.prepareVolume=async (V,parent=null,paletteOnly=false,added=null)=>{
 const selected=active.key,version=active.version;
 if(V.packKey===selected&&(!V.missingRules||!C.vanilla.models(version)))return V;
 const reuse=parent&&parent.packKey===selected&&!parent.missingRules&&parent.models&&parent.tex;
 const append=!!(paletteOnly&&reuse&&added);
 const entries=Object.entries(append?added:V.ids);
 const hasDetails=entries.some(([k])=>k.indexOf('@')!==k.lastIndexOf('@'));
 const rules=hasDetails?await C.vanilla.readyModels(version):null;
 V.missingRules=hasDetails&&!rules;
 if(!V.canopy){
  const stride=V.width*V.depth,heights=new Uint16Array(stride);
  for(let i=0;i<stride;i++)for(let j=V.height-1;j>=0;j--)if(V.cells[i+j*stride]){heights[i]=j+1;break}
  V.canopy=heights;
 }
 const models=new Uint8Array(V.palette.length),decals=new Uint8Array(V.palette.length);
 const geometry=append?parent.geometry.slice():[],regions=append?parent.regions.slice():[],transforms=append?parent.transforms.slice():[];
 let details=0;
 // Mip levels only live in the local render cache. Average in premultiplied
 // alpha to keep distant leaves and grass from turning into black speckles.
 const mipmaps=t=>{
  if(!t)return null;
  const levels=[];let {w,h,p}=t;
  while(w>=4&&h>=4&&levels.length<5){
   const W=w>>1,H=h>>1,out=new Uint8ClampedArray(W*H*4);
   for(let y=0;y<H;y++)for(let x=0;x<W;x++){
    let red=0,green=0,blue=0,sum=0;
    for(let v=0;v<2;v++)for(let u=0;u<2;u++){
     const i=((2*y+v)*w+2*x+u)*4,a=p[i+3];
     red+=p[i]*a;green+=p[i+1]*a;blue+=p[i+2]*a;sum+=a;
    }
    const i=(y*W+x)*4;
    if(sum>0){out[i]=red/sum;out[i+1]=green/sum;out[i+2]=blue/sum;out[i+3]=sum/4}
   }
   levels.push({p:out,w:W,h:H});p=out;w=W;h=H;
  }
  return {...t,levels};
 };
 const tiles=append&&preparedTiles.get(parent.tex)||new Map();
 const lookup=(name,power=null,tint)=>{
  const key=tint?name+tint:power===null?name:name+'#'+power;
  if(!tiles.has(key))tiles.set(key,tile(name,true,power,tint).then(image=>{
   if(!image){tiles.delete(key);return null}
   const pyramid=mipmaps(image);
   pyramid.tileKey=key;
   return pyramid;
  }));
  return tiles.get(key);
 };
 const get=(name,tint)=>lookup(name,null,tint);
 const tex=append?parent.tex.slice():[],transparent=new Uint8Array(V.palette.length),fluids=new Uint8Array(V.palette.length);
 if(append){
  models.set(parent.models);decals.set(parent.decals);transparent.set(parent.transparent);
  if(parent.water)fluids.set(parent.water.levels);
 }
 // Construction keeps the original palette indices. Reuse its immutable
 // models and texture pyramids, even on a save with thousands of entries.
 await Promise.all(entries.map(async([key,i])=>{
  if(reuse&&parent.ids[key]===i){
   tex[i]=parent.tex[i];geometry[i]=parent.geometry[i];regions[i]=parent.regions[i];transforms[i]=parent.transforms[i];
   models[i]=parent.models[i];decals[i]=parent.decals[i];transparent[i]=parent.transparent[i];
   fluids[i]=parent.water?.levels[i]||0;return;
  }
  const [entry,water]=key.split('~'),[base,shape,state]=entry.split('@');
  const kind=state?.split(',')[0]||base.replace(/^mc:/,'');
  if(C.blockStates.invisible(kind)){
   models[i]=4;geometry[i]=[];regions[i]=[];if(kind!=='barrier')decals[i]=1;
   return;
  }
  if(C.thinDetail(kind))decals[i]=1;
  if(/(?:^|_)glass(?:_pane)?$/.test(kind))transparent[i]=kind==='glass'||kind==='glass_pane'?1:2;
  if(kind==='ice')transparent[i]=3;
  if(kind==='water'||kind==='bubble_column')transparent[i]=4;
  if(water||transparent[i]===4||base==='mc:water')fluids[i]=water?Number(water):8;
  if(rules&&state&&details++<4096){
   const dust=kind==='redstone_wire'?Number(state.match(/,power=(\d+)/)?.[1]||0):null;
   const baked=await C.texturedBlock(rules,state,dust===null?get:name=>lookup(name,dust));
   if(baked){
    geometry[i]=baked.geometry;regions[i]=baked.regions;
    if(baked.transforms.some(Boolean))transforms[i]=baked.transforms;
    models[i]=baked.solid?5:4;
    return;
   }
  }
  if(base==='mc:water')transparent[i]=4;
  const [a,b=a,c=b]=faces(base),three=await Promise.all([a,b,c].map(k=>get(k)));
  if(three[0])tex[i]=three.map(t=>t||three[0]);
  if(shape){models[i]=3;geometry[i]=blockBoxes(shape)}else if(three[0])models[i]=C.plantModel(base);
 }));
 if(active.key!==selected)return C.prepareVolume(V);
 const environment=append?parent.environment:await C.environmentTiles();
 const liquid=append&&parent.water?parent.water.tile:fluids.some(Boolean)?await get('water_still'):null;
 preparedTiles.set(tex,tiles);
 if(active.key!==selected)return C.prepareVolume(V);
 V.tex=tex;V.models=models;V.decals=decals;V.geometry=geometry;V.regions=regions;V.transforms=transforms;
 V.transparent=transparent;V.sunKey='';
 V.water=liquid?{tile:liquid,levels:fluids,flow:fluids.some(n=>n>0&&n<8)}:null;
 if(paletteOnly){V.environment=environment;V.packKey=selected;return V}
 // Keep the geometric ceiling for ray traversal. A pane or a flower
 // above a surface does not cast a full skylight shadow on that column.
 const stride=V.width*V.depth,shade=new Uint16Array(stride);
 for(let k=0;k<stride;k++){
  for(let j=V.canopy[k]-1;j>=0;j--){
   const id=V.cells[j*stride+k];if(!id||transparent[id]||models[id]===1||models[id]===2||models[id]===4)continue;
   shade[k]=j+1;break;
  }
 }
 V.estimatedSky=await C.estimateSky(V);
 if(!V.blockLight)V.blockLight=await C.estimateBlockLight(V);
 if(active.key!==selected)return C.prepareVolume(V);
 V.shadeCanopy=shade;V.environment=environment;V.packKey=selected;
 return V;
};
})();
