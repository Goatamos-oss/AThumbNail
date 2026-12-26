// New Java level.dat. Use a clean set of vanilla dimensions. Custom
// generators, data packs and scripts from a source archive are never run.
(()=>{
'use strict';
const C=window.CoverStudio,{version,over}=C.javaChunks,{B,F}=C.javaWrite;
const {num,limit}=C.javaEntities;
const long=(v,f=0n)=>typeof v==='bigint'?v:Number.isSafeInteger(v)?BigInt(v):f;
const rules=('announceAdvancements commandBlockOutput disableElytraMovementCheck doDaylightCycle doEntityDrops doFireTick doLimitedCrafting doMobLoot doMobSpawning doTileDrops doWeatherCycle keepInventory logAdminCommands maxCommandChainLength maxEntityCramming mobGriefing naturalRegeneration randomTickSpeed reducedDebugInfo sendCommandFeedback showDeathMessages spawnRadius spectatorsGenerateChunks').split(' ');
function worldGen(data,choice,stats){
 const mode=String(data.generatorName||'default').toLowerCase();
 const flat=choice==='void'||choice!=='normal'&&mode==='flat';
 const noise=(d,setting,source)=>({type:'minecraft:'+d,generator:{type:'minecraft:noise',settings:'minecraft:'+setting,
  biome_source:source||{type:'minecraft:multi_noise',preset:'minecraft:'+setting}}});
 let main=noise('overworld',mode==='amplified'?'amplified':mode==='largebiomes'?'large_biomes':'overworld',
  {type:'minecraft:multi_noise',preset:over});
 stats.generator='normal';
 if(flat){
  const raw=String(data.generatorOptions||'').split(';'),spec=raw.length>1?raw[1]:raw[0];
  const empty=choice==='void'||/^(?:\d+[x*])?(?:0|(?:minecraft:)?air)(?::0)?$/i.test(spec);
  const layers=empty?[{height:1,block:'minecraft:air'}]:
   [{height:1,block:'minecraft:bedrock'},{height:2,block:'minecraft:dirt'},{height:1,block:'minecraft:grass_block'}];
  stats.generator=empty?'void':'flat';
  if(!empty&&spec&&spec!=='7,2x3,2'&&spec!=='minecraft:bedrock,2*minecraft:dirt,minecraft:grass')stats.details++;
  main={type:over,generator:{type:'minecraft:flat',settings:{biome:'minecraft:plains',layers,structure_overrides:[]}}};
 }else if(!['default','amplified','largebiomes','default_1_1','flat'].includes(mode))stats.details++;
 return {seed:long(data.RandomSeed),generate_features:!flat&&data.MapFeatures!==0,bonus_chest:false,
  dimensions:{[over]:main,'minecraft:the_nether':noise('the_nether','nether'),
   'minecraft:the_end':noise('the_end','end',{type:'minecraft:the_end'})}};
}
function level(data,options,stats,model){
 const title=(String(options.title||data.LevelName||'World').replace(/[\x00-\x1f]/g,' ').trim().slice(0,96)||'World')+' · 1.21.6';
 const coord=(v,h=false)=>num(v,h?-64:-29999984,h?319:29999984,h?70:0);
 const out={DataVersion:version,version:19133,Version:{Id:version,Name:'1.21.6',Series:'main',Snapshot:false},
  LevelName:title,initialized:true,LastPlayed:BigInt(Date.now()),GameType:num(data.GameType,0,3),
  SpawnX:coord(data.SpawnX),SpawnY:coord(data.SpawnY,true),SpawnZ:coord(data.SpawnZ),
  SpawnAngle:F(limit(data.SpawnAngle,-360,360,0)),allowCommands:!!data.allowCommands,hardcore:!!data.hardcore,
  Time:long(data.Time),DayTime:long(data.DayTime,long(data.Time)),Difficulty:B(num(data.Difficulty,0,3,2)),
  DifficultyLocked:!!data.DifficultyLocked,raining:!!data.raining,thundering:!!data.thundering,
  rainTime:num(data.rainTime),thunderTime:num(data.thunderTime),clearWeatherTime:num(data.clearWeatherTime),
  WorldGenSettings:worldGen(data,options.terrain,stats),GameRules:{},DataPacks:{Enabled:['vanilla'],Disabled:[]}};
 for(const k of rules){
  const v=data.GameRules?.[k];
  if(v==='true'||v==='false')out.GameRules[k]=v;
  else if(/^\d{1,8}$/.test(v))out.GameRules[k]=String(Math.min(+v,k==='randomTickSpeed'?128:65536));
 }
 if(data.Player&&options.players!==false){
  out.Player=model.person(data.Player,true);
  if(out.Player){out.Player.DataVersion=version;stats.players++}else stats.details++;
 }
 stats.spawn=[out.SpawnX,out.SpawnY,out.SpawnZ];stats.name=title;
 return {Data:out};
}
C.javaLevel=level;
})();
