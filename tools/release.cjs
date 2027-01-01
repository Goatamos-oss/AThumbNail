'use strict';
// Produce the public update manifest from the actual, checksum-verified EXE.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root=path.join(__dirname,'..'),dist=path.join(root,'dist');
const {version,windowsRevision:revision}=require('../package.json');
function release(){
 if(!/^\d+\.\d+\.\d+$/.test(version))throw Error('Unexpected app version');
 const entry=require('../editor/releases.js')[version];
 if(!entry?.date||!entry.items?.length||[entry.title,...entry.items,...(entry.details||[])].some(pair=>!pair?.[0]||!pair[1]))
  throw Error('Add bilingual release notes for '+version+' in editor/releases.js');
 const file='AThumbNail-'+version+'-win-x64.exe',exe=path.join(dist,file);
 const src=fs.readFileSync(exe),bytes=src.length;
 if(src.toString('ascii',0,2)!=='MZ'||bytes>240*1024*1024)throw Error('Invalid desktop executable');
 const sha256=crypto.createHash('sha256').update(src).digest('hex');
 if(fs.readFileSync(exe+'.sha256','utf8').trim()!==sha256+'  '+file)throw Error('Wrong checksum file');
 const notes=fs.readFileSync(path.join(root,'docs','releases',version+'.md'),'utf8').split(/\r?\n\r?\n/)[1];
 if(!notes?.length||notes.length>700)throw Error('Add a short description in the second paragraph of the release notes');
 if(!Number.isInteger(revision)||revision<0||revision>65534)throw Error('Invalid Windows build revision');
 const info={project:'AThumbNail',version,notes,windows:{file,sha256,bytes,revision}};
 for(const chip of ['universal','arm64','x64']){
  const mac='AThumbNail-'+version+'-mac-'+chip+'.zip',zip=path.join(dist,mac);
  if(!fs.existsSync(zip))continue;
  const blob=fs.readFileSync(zip),hash=crypto.createHash('sha256').update(blob).digest('hex');
  if(blob.readUInt32LE()!==0x04034b50||blob.length>512*1024*1024||fs.readFileSync(zip+'.sha256','utf8').trim()!==hash+'  '+mac)throw Error('Invalid macOS archive or checksum');
  if(!info.macos)info.macos={};
  info.macos[chip]={file:mac,sha256:hash,bytes:blob.length,revision};
 }
 fs.writeFileSync(path.join(dist,'release.json'),JSON.stringify(info,null,2)+'\n');
 return info;
}
if(require.main===module)console.log(release());
module.exports=release;
