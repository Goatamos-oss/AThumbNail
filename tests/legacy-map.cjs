'use strict';
// Synthetic, generated local fixtures only. No real worlds or profiles.
module.exports=function world(C,fflate,mode='ok'){
 const {B,S,L,F,encode,region}=C.javaWrite;
 const data={LevelName:'试验 🧊',version:19133,DataVersion:1343,RandomSeed:-757031953934719283n,GameType:1,
  generatorName:'flat',generatorOptions:'3;minecraft:air;1;',SpawnX:511,SpawnY:65,SpawnZ:2,
  GameRules:{keepInventory:'true',doDaylightCycle:'false'},Time:19701n,
  Player:{Dimension:-1,Pos:L(6,[11.5,73,11.5]),Rotation:L(5,[125,-4]),playerGameType:1,
   Inventory:[{id:S(276),Count:B(1),Damage:S(26),Slot:B(2),tag:{ench:[{id:S(16),lvl:S(5)}],display:{Name:'剑 🗡'}}}],
   EnderItems:[{id:'minecraft:wool',Count:B(7),Damage:S(14),Slot:B(1)}]}};
 if(mode==='new')data.DataVersion=3465;
 const files={'test/level.dat':fflate.gzipSync(encode({Data:data}))};
 if(mode==='multi')files['other/level.dat']=files['test/level.dat'];
 files['test/resources.zip']=Uint8Array.of(55);
 const chunks=new Map();
 function chunk(cx,cz,dim='',old=false){
  const key='test/'+dim+'region/r.'+(cx>>5)+'.'+(cz>>5)+(old?'.mcr':'.mca');
  let writer=chunks.get(key);if(!writer)chunks.set(key,writer=region());
  const root={xPos:cx,zPos:cz,Biomes:new Uint8Array(256).fill(4),Entities:[],TileEntities:[]};
  const planes=new Map();
  const set=(x,y,z,id,m=0,t=null)=>{
   const sy=old?0:y>>4,len=old?32768:4096;
   if(!planes.has(sy))planes.set(sy,{Y:B(sy),Blocks:new Uint8Array(len),Data:new Uint8Array(len/2)});
   const s=planes.get(sy),i=old?(x<<11)|(z<<7)|y:((y&15)<<8)|(z<<4)|x;
   s.Blocks[i]=id;s.Data[i>>1]|=(m<<((i&1)*4));
   if(t)root.TileEntities.push({x:(cx<<4)+x,y,z:(cz<<4)+z,...t});
  };
  const save=()=>{
   if(old){root.Blocks=planes.get(0).Blocks;root.Data=planes.get(0).Data}
   else root.Sections=[...planes.values()];
   if(mode==='bad'&&cx===32)root.Sections[0].Blocks=new Uint8Array(25);
   if(mode==='moved'&&cx===32)root.zPos++;
   writer.add(cx,cz,{DataVersion:cx===32&&mode==='mixed'?1631:1343,Level:root},1650000000);
  };
  return {set,root,save};
 }
 const a=chunk(31,0),b=chunk(32,0),end=chunk(-1,-1,'DIM1/',true),nether=chunk(0,0,'DIM-1/'),far=chunk(-83,-4);
 a.set(15,64,2,54,2,{id:'Chest',Items:[{id:S(264),Count:B(5),Slot:B(0)}]});
 b.set(0,64,2,54,2,{id:'Chest',Items:[{id:'minecraft:golden_apple',Damage:S(1),Count:B(1),Slot:B(15)}]});
 a.set(15,65,4,102);b.set(0,65,4,102);
 a.set(11,63,3,64,4);a.set(11,64,3,64,9);
 a.set(1,64,3,63,8,{id:'Sign',Text1:'{"text":"Hi 🐈","clickEvent":{"action":"run_command","value":"/test"}}',Text2:'天空'});
 a.set(2,64,3,137,3,{id:'Control',Command:'must never execute',auto:true});
 a.set(3,64,3,144,1,{id:'Skull',SkullType:B(3),Owner:{Properties:{textures:[{Value:btoa('{"textures":{"SKIN":{"url":"https://invalid.example/texture"}}}')}]} }});
 a.root.Entities.push({id:'PigZombie',Pos:L(6,[508.5,65,3]),Rotation:L(5,[90,0]),Health:F(18),CustomName:'Z',NoAI:true});
 b.root.Entities.push({id:'ArmorStand',Pos:L(6,[513.5,65,3]),Pose:{LeftArm:L(5,[20,30,40])}});
 b.set(8,64,2,8,5);b.root.TileTicks=[{x:520,y:64,z:2,t:28,p:1}];
 end.set(4,77,5,121);nether.set(11,72,11,87);
 far.set(6,40,9,95,12);far.set(7,40,9,253);
 for(const v of [a,b,end,nether,far])v.save();
 for(const [name,writer] of chunks)writer.write({add(n,parts){
  const a=new Uint8Array(parts.reduce((s,p)=>s+p.byteLength,0));let off=0;
  for(const p of parts){a.set(p,off);off+=p.length}
  if(mode==='broken'&&n.endsWith('r.0.0.mca'))a[2]=121;
  files[n]=a;
 }},name);
 const bytes=fflate.zipSync(files);
 if(mode==='crc'){
  const d=new DataView(bytes.buffer);for(let i=bytes.length-46;i>=0;i--){
   if(d.getUint32(i,true)===0x02014b50&&new TextDecoder().decode(bytes.slice(i+46,i+60)).startsWith('test/level.dat')){bytes[i+16]^=1;break}
  }
 }
 return new File([bytes],'legacy.zip');
};
