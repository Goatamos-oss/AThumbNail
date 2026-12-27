'use strict';
// Optional offline check against the user's two installed Java clients.
// Read just the PNGs from the ZIP central directory. Production uses
// pinned byte ranges, so this independently verifies the image bytes.
const {join}=require('node:path'),{readFileSync}=require('node:fs');
const {createHash}=require('node:crypto'),{inflateRawSync}=require('node:zlib');
const {MINECRAFT_VERSIONS}=process.env;
function readPNG(path){
 const buf=readFileSync(path),entries={};
 const end=buf.lastIndexOf(Buffer.from([80,75,5,6]));
 if(end<0)throw Error('Missing ZIP end');
 let p=buf.readUInt32LE(end+16);
 for(let i=0;i<buf.readUInt16LE(end+10);i++){
  if(buf.readUInt32LE(p)!==0x02014b50)throw Error('Bad ZIP directory');
  const n=buf.readUInt16LE(p+28),name=buf.toString('utf8',p+46,p+46+n);
  const m=/^assets\/minecraft\/textures\/(.+)\.png$/.exec(name);
  if(m){
   const local=buf.readUInt32LE(p+42);
   const offset=local+30+buf.readUInt16LE(local+26)+buf.readUInt16LE(local+28);
   const raw=buf.subarray(offset,offset+buf.readUInt32LE(p+20));
   const bytes=buf.readUInt16LE(p+10)===0?raw:inflateRawSync(raw,{maxOutputLength:4*1024*1024});
   entries[m[1]]=createHash('sha256').update(bytes).digest('hex');
  }
  p+=46+n+buf.readUInt16LE(p+30)+buf.readUInt16LE(p+32);
 }
 return entries;
}
if(MINECRAFT_VERSIONS)require('./editor-page.cjs')(async({p,open,assert})=>{
 await open('F001');
 await p.evaluate(()=>{
  const f=document.createElement('input');
  f.type='file';f.id='test-jar';document.body.append(f);
 });
 for(const [ver,expected] of [['1.8.9',701],['1.12.2',1015]]){
  const path=join(MINECRAFT_VERSIONS,ver,ver+'.jar');
  await p.setInputFiles('#test-jar',path);
  const result=await p.evaluate(async sources=>{
   const kit=await C.vanilla.importClassic(A.$('test-jar').files[0]);
   if(!kit||!await C.selectPack(C.pack.version,kit))throw Error('Failed to apply official client textures');
   await C.prepareActors(A.s);
   const diff=[];let n=0;
   for(const [file,sig] of Object.entries(sources)){
    const key=C.vanilla.classicName(file);
    if(!kit.assets[key]){
     if(/^(blocks|items|models\/armor)\//.test(file))diff.push(file);
     continue;
    }
    const bytes=Uint8Array.from(atob(C.texSrc(key).split(',')[1]),c=>c.charCodeAt(0));
    const digest=await crypto.subtle.digest('SHA-256',bytes);
    if(sig!==Array.from(new Uint8Array(digest),v=>v.toString(16).padStart(2,'0')).join(''))diff.push(file);
    else n++;
   }
   const project=C.serialise(A.s,true);
   const before=C.exportCanvas(A.s,A.background,600).toDataURL();
   await C.selectPack();await C.prepareActors(A.s);
   const normal=C.exportCanvas(A.s,A.background,600).toDataURL();
   const next=await C.restore(structuredClone(project));
   const after=C.exportCanvas(next,A.background,600).toDataURL();C.releaseDetached(next);
   return {n,diff,serialized:project.custom,changed:normal!==before,reopen:after===before};
  },readPNG(path));
  assert.equal(result.serialized.preset,ver);assert.equal(result.reopen,true);
  assert.equal(result.changed,true);assert.equal(Object.keys(result.serialized.assets).length,0);
  assert.deepEqual(result.diff,[]);assert(result.n>=expected);
  console.log(ver,result.n,'source PNGs matched and reopening is pixel identical.');
 }
});
else console.log('Set MINECRAFT_VERSIONS to check local Java 1.8.9 and 1.12.2 assets.');