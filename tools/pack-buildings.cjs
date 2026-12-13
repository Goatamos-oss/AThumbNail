// Keep the exact same blueprints usable in a static offline editor.
'use strict';
const path=require('node:path'),fs=require('node:fs'),crypto=require('node:crypto');
const root=path.join(__dirname,'..','editor');
const list=require('../editor/buildings/sources.json');
const index=list.map(({id,name,format,license,author,url,sha256})=>{
 if(!/^[a-z0-9_-]+$/.test(id)||!['nbt','litematic'].includes(format)||license!=='CC0-1.0')throw Error(id);
 const b=fs.readFileSync(path.join(root,'buildings',id+'.'+format));
 if(crypto.createHash('sha256').update(b).digest('hex')!==sha256)throw Error('Verify blueprint '+id);
 return {id,name,format,author,url,license,bytes:b.toString('base64')};
});
fs.writeFileSync(path.join(root,'assets','structures.js'),'// Generated from editor/buildings/ by tools/pack-buildings.cjs.\nwindow.Structures='+JSON.stringify(index,null,1)+';\n');
console.log(index.length+' CC0 blueprints verified');
