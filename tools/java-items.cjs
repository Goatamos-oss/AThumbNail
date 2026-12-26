'use strict';
// Regenerate the historical item ID projection from a local minecraft-data checkout.
const fs=require('node:fs'),path=require('node:path');
if(!process.argv[2])throw Error('Pass a PrismarineJS/minecraft-data checkout directory');
const project=(read)=>{
 const old=read("1.12/items"),now=read("1.21.6/items"),ent=read("1.21.6/entities");
 const valid=new Set(now.map(v=>v.name)),map=read("common/legacy").items;
 const rename={grass:'short_grass',grass_path:'dirt_path',sign:'oak_sign',rose_red:'red_dye',cactus_green:'green_dye',dandelion_yellow:'yellow_dye'};
 const aliases={},entries={};
 for(const [key,name] of Object.entries(map)){
  const [id,meta]=key.split(':').map(Number);
  const item=name.split(':')[1],next=rename[item]||item;
  if(!valid.has(next))throw Error(next);
  (entries[id]??=[])[meta]=next;
 }
 const lines=old.map(({id,name,maxDurability})=>[id,name,maxDurability||0,(entries[id]||[]).join(',')].join(' '));
 return '// Data projection from PrismarineJS/minecraft-data. See vendor/minecraft-data-LICENSE.txt.\n'+
 '(()=>{\n\'use strict\';\nconst byName=new Map(),ids=new Map();\nfor(const row of `'+lines.join('\n')+'`.split(\'\\n\')){\n'+
 " const [id,name,durability,options]=row.split(' '),record={durability:+durability,options:options.split(',')};\n ids.set(+id,record);byName.set(name,record);\n}\n"+
 "window.CoverStudio.javaItems={ids,byName,entities:new Set('"+ent.map(v=>v.name).join(" ")+"'.split(' '))};\n})();\n";
};
const source=project(name=>JSON.parse(fs.readFileSync(path.resolve(process.argv[2],'data/pc',name+'.json'),'utf8')));
fs.writeFileSync(path.resolve(__dirname,'../editor/java-items.js'),source);
