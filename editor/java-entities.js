// Convert vanilla item stacks, entities and block entities to the 1.21.6
// schema. All keys written here are intentional. Never copy resources,
// scripting hooks, texture URLs or account records into the exported map.
(()=>{
'use strict';
const C=window.CoverStudio,{B,S,F,L}=C.javaWrite,{tileName,idOf}=C.javaPalette;
const {ids,byName,entities}=C.javaItems;
const n=(v,f=0)=>typeof v==='number'&&Number.isFinite(v)?v:f;
const limit=(v,a,b,f=a)=>Math.min(b,Math.max(a,n(v,f)));
const num=(v,lo=0,hi=2147483647,f=0)=>Math.trunc(limit(v,lo,hi,f));
const list=v=>Array.isArray(v)?v:[];
const names=('protection fire_protection feather_falling blast_protection projectile_protection respiration aqua_affinity thorns depth_strider frost_walker binding_curse').split(' ');
for(const [offset,s] of [[16,'sharpness smite bane_of_arthropods knockback fire_aspect looting sweeping_edge'],[32,'efficiency silk_touch unbreaking fortune'],[48,'power punch flame infinity'],[61,'luck_of_the_sea lure'],[70,'mending vanishing_curse']])s.split(' ').forEach((k,i)=>names[offset+i]=k);
const rename={
 thrownenderpearl:'ender_pearl',thrownegg:'egg',thrownpotion:'splash_potion',thrownexpbottle:'experience_bottle',
 primedtnt:'tnt',fallingsand:'falling_block',itemframe:'item_frame',endercrystal:'end_crystal',leashknot:'leash_knot',
 fireworkentity:'firework_rocket',fireworksrocketentity:'firework_rocket',minecartrideable:'minecart',
 minecartchest:'chest_minecart',minecartfurnace:'furnace_minecart',minecarthopper:'hopper_minecart',
 minecarttnt:'tnt_minecart',minecartspawner:'spawner_minecart',minecartcommandblock:'command_block_minecart',
 pigzombie:'zombified_piglin',zombiepigman:'zombified_piglin',villagergolem:'iron_golem',snowman:'snow_golem',
 lavaslime:'magma_cube',entityhorse:'horse',ozelot:'ocelot',mushroomcow:'mooshroom',witherboss:'wither',
 xporb:'experience_orb',xpbottle:'experience_bottle',eyeofendersignal:'eye_of_ender',potion:'splash_potion',
 evocationfangs:'evoker_fangs',evocationillager:'evoker',vindicationillager:'vindicator',illusionillager:'illusioner',
 commandblockminecart:'command_block_minecart',boat:'oak_boat',smallfireball:'small_fireball'
};
const compact=s=>s.replaceAll('_','');
const mobTable=new Map(Array.from(entities,id=>[compact(id),id]));
const spawnIDs={50:'creeper',51:'skeleton',52:'spider',54:'zombie',55:'slime',56:'ghast',57:'zombified_piglin',58:'enderman',59:'cave_spider',60:'silverfish',61:'blaze',62:'magma_cube',65:'bat',66:'witch',67:'endermite',68:'guardian',90:'pig',91:'sheep',92:'cow',93:'chicken',94:'squid',95:'wolf',96:'mooshroom',98:'ocelot',100:'horse',101:'rabbit',120:'villager'};
const mapEntity=value=>{
 const s=compact(idOf(value)),k=Object.hasOwn(rename,s)?rename[s]:mobTable.get(s);
 return entities.has(k)?k:null;
};
function plain(input){
 const value=String(input??'').slice(0,4096);
 if(!/^["[{]/.test(value.trim()))return value;
 function visit(item,depth){
  if(depth>12||item==null)return '';
  if(typeof item!=='object')return String(item);
  if(Array.isArray(item))return item.map(v=>visit(v,depth+1)).join('');
  return visit(item.text??item.translate,depth+1)+visit(item.extra,depth+1);
 }
 try{return visit(JSON.parse(value),0).slice(0,4096)}catch{return value}
}
const finite=(a,k)=>Array.isArray(a)&&a.length===k&&a.every(Number.isFinite);
// A player head may actually be a custom decorative block. Preserve the
// official texture identifier only. Never resolve a skin, retain a player
// UUID, forward a signature, or open a URL while converting.
function headTexture(src){
 const value=src?.Properties?.textures?.[0]?.Value;
 if(typeof value!=='string'||value.length>8192)return;
 try{
  const url=JSON.parse(atob(value))?.textures?.SKIN?.url;
  const key=typeof url==='string'&&url.match(/^https?:\/\/textures\.minecraft\.net\/texture\/([0-9a-f]{32,64})$/i)?.[1];
  if(!key)return;
  // A stable local UUID keeps different textures out of each other's cache.
  const id=Int32Array.from([0,8,16,24],i=>parseInt(key.slice(i,i+8),16));
  id[1]=(id[1]&0xffff0fff)|0x4000;id[2]=(id[2]&0x3fffffff)|0x80000000;
  const data=btoa(JSON.stringify({textures:{SKIN:{url:'https://textures.minecraft.net/texture/'+key}}}));
  return {id,properties:[{name:'textures',value:data}]};
 }catch{}
}
function factory(stats){
 function stack(item,slot=false){
  if(!item||typeof item!=='object'||item.Count===0||!item.id)return;
  const key=idOf(item.id),source=/^\d+$/.test(key)?ids.get(+key):byName.get(key);
  if(!source){stats.unknownItems++;return}
  const damage=num(item.Damage,0,65535),tag=item.tag;
  let name=source.options[damage]||source.options[0]||source.options[1];
  if(!name||name==='air'){stats.unknownItems++;return}
  if(name==='pig_spawn_egg'){
   const mob=mapEntity(tag?.EntityTag?.id)||spawnIDs[damage];
   if(mob&&Object.values(spawnIDs).includes(mob))name=mob+'_spawn_egg';
  }
  const out={id:'minecraft:'+name,count:num(item.Count,1,127,1)};
  if(slot&&Number.isInteger(item.Slot))out.Slot=B(item.Slot);
  const parts={};
  if(source.durability&&damage)parts['minecraft:damage']=Math.min(source.durability,damage);
  if(tag?.display?.Name)parts['minecraft:custom_name']=plain(tag.display.Name);
  if(Array.isArray(tag?.display?.Lore))parts['minecraft:lore']=tag.display.Lore.slice(0,128).map(plain);
  if(tag?.display?.color!=null)parts['minecraft:dyed_color']=num(tag.display.color,0,0xffffff);
  if(tag?.Unbreakable)parts['minecraft:unbreakable']={};
  if(tag?.RepairCost)parts['minecraft:repair_cost']=num(tag.RepairCost);
  if(tag?.Potion&&/^minecraft:[a-z_]{1,40}$/.test(tag.Potion))parts['minecraft:potion_contents']={potion:tag.Potion};
  for(const field of ['ench','StoredEnchantments']){
   const en={};
   for(const entry of list(tag?.[field])){
    const id=names[Number(entry?.id)];
    if(id)en['minecraft:'+id]=num(entry.lvl,1,255,1);
    else stats.details++;
   }
   if(Object.keys(en).length)parts[field==='ench'?'minecraft:enchantments':'minecraft:stored_enchantments']=en;
  }
  if(Object.keys(parts).length)out.components=parts;
  if(tag&&Object.keys(tag).some(k=>!['display','Unbreakable','RepairCost','Potion','ench','StoredEnchantments','EntityTag'].includes(k)))stats.details++;
  stats.items++;return out;
 }
 const slots=items=>L(10,list(items).slice(0,512).map(item=>stack(item,true)).filter(Boolean));
 const common=t=>{
  const fields={};
  if(t?.CustomName)fields.CustomName=plain(t.CustomName);
  if(Array.isArray(t?.Items))fields.Items=slots(t.Items);
  return fields;
 };
 function tile(id,t,x,y,z){
  const kind=tileName[id];if(!kind)return;
  const out={id:'minecraft:'+kind,x,y,z,...common(t)};
  if(kind==='sign'){
   out.front_text={messages:Array.from({length:4},(_,j)=>plain(t?.['Text'+(j+1)])),color:'black',has_glowing_text:false};
   out.back_text={messages:['','','',''],color:'black',has_glowing_text:false};
  }else if(kind==='mob_spawner'){
   const mob=mapEntity(t?.SpawnData?.id||t?.EntityId);
   if(mob)out.SpawnData={entity:{id:'minecraft:'+mob}};
   out.Delay=S(num(t?.Delay,0,32767,20));
  }else if(kind==='furnace'){
   out.lit_time_remaining=S(n(t?.BurnTime));out.cooking_time_spent=S(n(t?.CookTime));
   out.cooking_total_time=S(n(t?.CookTimeTotal,200));
  }else if(kind==='brewing_stand'){
   out.BrewTime=S(n(t?.BrewTime));out.Fuel=B(n(t?.Fuel));
  }else if(kind==='jukebox'&&t?.RecordItem)out.RecordItem=stack(t.RecordItem);
  else if(kind==='skull'&&(t?.Owner||t?.SkullOwner)){
   out.profile=headTexture(t.Owner||t.SkullOwner);
   if(out.profile)stats.textures++;else stats.profiles++;
  }
  else if(kind==='command_block'){out.auto=false;out.Command='';if(t?.Command)stats.commands++}
  else if(kind==='structure_block'){out.powered=false;out.mode='DATA'}
  else if(kind==='end_gateway'&&t?.ExitPortal)out.exit_portal=Int32Array.of(n(t.ExitPortal.X),n(t.ExitPortal.Y),n(t.ExitPortal.Z));
  if(t?.LootTable||t?.Patterns||t?.Lock||t?.SpawnPotentials||t?.note)stats.details++;
  stats.tiles++;return out;
 }
 function person(input,player=false,depth=0){
  if(!input||depth>8||!finite(input.Pos,3)||input.Pos.some(v=>Math.abs(v)>30000000))return;
  const kind=player?'':mapEntity(input.id);
  if(!player&&(!kind||kind==='player'||kind==='command_block_minecart'))return;
  const out={...common(input),Pos:L(6,input.Pos),Rotation:L(5,finite(input.Rotation,2)?input.Rotation:[0,0]),
   Motion:L(6,finite(input.Motion,3)?input.Motion:[0,0,0]),OnGround:!!input.OnGround,
   Air:S(n(input.Air,300)),Fire:S(n(input.Fire,-1)),FallDistance:F(0)};
  if(Number.isFinite(input.Health))out.Health=F(input.Health);
  if(!player){
   out.id='minecraft:'+kind;
   for(const key of ['Age','Variant','Size','TileX','TileY','TileZ','Value','PickupDelay','HurtTime','Anger','Fuse','ExplosionRadius'])
    if(Number.isFinite(input[key]))out[key]=key==='Fuse'?S(input[key]):input[key]|0;
   for(const key of ['Silent','NoAI','NoGravity','PersistenceRequired','Invulnerable','IsBaby','CustomNameVisible','Invisible',
    'ShowArms','Small','NoBasePlate','Marker','Glowing','Powered','Saddle','Sheared','Sitting','Angry','ChestedHorse','Tame','CanPickUpLoot'])
    if(input[key]!=null)out[key]=!!input[key];
   if(input.Color!=null)out.Color=B(n(input.Color));
   if(input.Facing!=null)out.Facing=B(n(input.Facing));
   if(input.ItemRotation!=null)out.ItemRotation=B(n(input.ItemRotation));
   if(input.Item)out.Item=stack(input.Item);
   if(input.Pose){
    out.Pose={};
    for(const part of ['Head','Body','LeftArm','RightArm','LeftLeg','RightLeg'])if(finite(input.Pose[part],3))out.Pose[part]=L(5,input.Pose[part]);
   }
   if(input.Equipment||input.HandItems||input.ArmorItems){
    const eq=list(input.Equipment),hands=list(input.HandItems),armor=list(input.ArmorItems);
    const equipment={mainhand:stack(hands[0]||eq[0]),offhand:stack(hands[1])};
    ['feet','legs','chest','head'].forEach((k,j)=>equipment[k]=stack(armor[j]||eq[j+1]));
    out.equipment=equipment;
   }
   if(input.Offers||input.Attributes||input.ActiveEffects||input.Riding||input.Leash||input.Properties)stats.details++;
   if(Array.isArray(input.Passengers))out.Passengers=L(10,input.Passengers.slice(0,128).map(p=>person(p,false,depth+1)).filter(Boolean));
   stats.entities++;
  }else{
   out.Inventory=slots(input.Inventory);out.EnderItems=slots(input.EnderItems);
   out.Dimension=input.Dimension===-1?'minecraft:the_nether':input.Dimension===1?'minecraft:the_end':'minecraft:overworld';
   out.playerGameType=num(input.playerGameType,0,3,0);
   out.SelectedItemSlot=num(input.SelectedItemSlot,0,8);
   out.XpLevel=num(input.XpLevel);out.XpTotal=num(input.XpTotal);out.XpP=F(limit(input.XpP,0,1));
   out.foodLevel=num(input.foodLevel,0,20,20);out.foodSaturationLevel=F(limit(input.foodSaturationLevel,0,20,5));
   if(input.abilities){
    const a=input.abilities;
    out.abilities={mayfly:!!a.mayfly,flying:!!a.flying,mayBuild:a.mayBuild!==0,instabuild:!!a.instabuild,
     invulnerable:!!a.invulnerable,flySpeed:F(limit(a.flySpeed,0,1,.05)),walkSpeed:F(limit(a.walkSpeed,0,1,.1))};
   }
  }
  return out;
 }
 return {person,tile,stack};
}
C.javaEntities={factory,num,n,list,limit};
})();
