// Export canonical Java block states as well as the renderer-facing palette.
// Numeric ID + four metadata bits are not sufficient for multi-block shapes.
(()=>{
'use strict';
const C=window.CoverStudio,{state,known,colors,joins,dirs,wood}=C.legacyBlocks;
const idOf=v=>String(v||'').toLowerCase().replace(/^minecraft:/,'');
const biomes=('ocean plains desert windswept_hills forest taiga swamp river nether_wastes the_end frozen_ocean frozen_river snowy_plains snowy_plains mushroom_fields mushroom_fields beach desert forest taiga windswept_hills jungle jungle sparse_jungle deep_ocean stony_shore snowy_beach birch_forest birch_forest dark_forest snowy_taiga snowy_taiga old_growth_pine_taiga old_growth_pine_taiga windswept_forest savanna savanna_plateau badlands wooded_badlands badlands').split(' ');
Object.assign(biomes,{127:'the_void',129:'sunflower_plains',130:'desert',131:'windswept_gravelly_hills',132:'flower_forest',133:'taiga',134:'swamp',140:'ice_spikes',149:'jungle',151:'sparse_jungle',155:'old_growth_birch_forest',156:'old_growth_birch_forest',157:'dark_forest',158:'snowy_taiga',160:'old_growth_spruce_taiga',161:'old_growth_spruce_taiga',162:'windswept_gravelly_hills',163:'windswept_savanna',164:'windswept_savanna',165:'eroded_badlands',166:'wooded_badlands',167:'badlands'});
const biome=(id,dim)=>'minecraft:'+(dim==='minecraft:the_nether'?'nether_wastes':dim==='minecraft:the_end'?'the_end':biomes[id]||'plains');
const special=new Set([2,25,26,51,99,100,104,105,106,110,131,132,140,144,176,177,199]);
const potName=t=>{
 const s=idOf(t?.Item);
 if(!s||s==='air')return;
 const n=({red_flower:38,yellow_flower:37,sapling:6,brown_mushroom:39,red_mushroom:40,cactus:81,tallgrass:31,deadbush:32})[s]||Number(s);
 if(![38,37,6,39,40,81,31,32].includes(n))return;
 const name=state((n<<4)|((+t.Data||0)&15)).Name;
 return name==='short_grass'?null:'potted_'+name;
};
function modern(code,near,t){
 const id=code>>>4,m=code&15,q=m&3;
 let {Name:name,Properties:p}=state(code,near,t?.SkullType||0);
 if(id===2||id===110||id===3&&m===2)p.snowy=[78,80].includes(near(5)>>>4);
 if(id===6)p.stage=(m>>3)&1;
 if(id===25)p.note=Math.max(0,Math.min(24,Number(t?.note)||0));
 if(id===26&&colors[t?.color])name=colors[t.color]+'_bed';
 if(id===51||id===81||id===83)p.age=m;
 if(id===63||id===176)p.rotation=m;
 if(id===70||id===72)p.powered=!!(m&1);
 if(id===74)p.lit=true;
 if(id===99||id===100){
  if(m===10||m===15)name='mushroom_stem';
  for(const [key,face] of Object.entries({north:[1,2,3],south:[7,8,9],west:[1,4,7],east:[3,6,9],up:[1,2,3,4,5,6,7,8,9],down:[]}))
   p[key]=m>=14||m===10&&key!=='up'&&key!=='down'||face.includes(m);
 }
 if(id===104||id===105){
  p.age=m&7;
  if(p.age===7)for(let j=0;j<4;j++)if(near(j)>>>4===(id===105?103:86)){
   name='attached_'+name;delete p.age;p.facing=dirs[j];break;
  }
 }
 if(id===106){
  for(let i=0;i<4;i++)p[dirs[i]]=!!(m&(1<<((i+2)%4)));
  p.up=!!(near(5)>>>4);
 }
 if(id===117)for(let j=0;j<3;j++)p['has_bottle_'+j]=!!(m&1<<j);
 if(id===118&&q){name='water_cauldron';p.level=q}
 if(id===120)p.eye=!!(m&4);
 if(id===127){p.age=Math.min(2,m>>2);p.facing=dirs[(q+2)&3]}
 if(id===131||id===132){
  p.powered=!!(m&(id===131?8:1));p.attached=!!(m&4);
  if(id===131)p.facing=dirs[(q+2)&3];
  else{
   p.disarmed=!!(m&8);
   for(let j=0;j<4;j++)p[dirs[j]]=[131,132].includes(near(j)>>>4);
  }
 }
 if(id===140)name=potName(t)||name;
 if(id===144&&!(m>=2&&m<=5))p.rotation=(Number(t?.Rot)||0)&15;
 if(id===147||id===148||id===151||id===178)p.power=m;
 if(id===178)p.inverted=true;
 if(id===154){p.enabled=!(m&8);if(p.facing==='up')p.facing='down'}
 if(id===176||id===177)name=(colors[15-((+t?.Base||0)&15)]||'white')+name.slice(5);
 if(id===199)for(let j=0;j<6;j++)p[dirs[j]||(j===4?'down':'up')]=[199,200,j===4?121:-1].includes(near(j)>>>4);
 if(id===200)p.age=Math.min(m,5);
 if(id===212)p.age=q;
 if(id===218)p.powered=!!(m&8);
 const entry={Name:'minecraft:'+name};
 if(Object.keys(p).length){
  const values={};
  for(const key of Object.keys(p))values[key]=String(p[key]);
  entry.Properties=values;
 }
 return entry;
}
const tileName={
 23:'dispenser',25:null,26:'bed',36:'piston',52:'mob_spawner',54:'chest',61:'furnace',62:'furnace',63:'sign',
 68:'sign',84:'jukebox',116:'enchanting_table',117:'brewing_stand',119:'end_portal',130:'ender_chest',137:'command_block',
 138:'beacon',144:'skull',146:'trapped_chest',149:'comparator',150:'comparator',154:'hopper',158:'dropper',176:'banner',177:'banner',
 209:'end_gateway',210:'command_block',211:'command_block',255:'structure_block'
};
for(let i=219;i<=234;i++)tileName[i]='shulker_box';
const variable=id=>joins(id)||special.has(id)||id===3;
const simple=new Map();
function block(code,near,t){
 if(variable(code>>>4))return modern(code,near,t);
 if(!simple.has(code))simple.set(code,modern(code,()=>0,null));
 return simple.get(code);
}
C.javaPalette={block,biome,variable,known,tileName,idOf};
})();
