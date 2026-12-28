'use strict';
const fs=require('node:fs/promises');
const path=require('node:path');
const {randomUUID}=require('node:crypto');
const {constants}=require('node:fs');
const {Readable}=require('node:stream');
const limit=145*1024*1024;
const grants=new Map();
const key=()=>randomUUID().replaceAll('-','');
function grant(file){
 for(const [id,known] of grants)if(known===file)return id;
 const id=key();grants.set(id,file);return id;
}
const revision=s=>Math.trunc(s.mtimeMs)+'-'+s.size;
const token=(id,file,s)=>[id,revision(s),encodeURIComponent(path.basename(file))].join(':');
async function offer(file,response){
 const h=await fs.open(file,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK);
 let streaming=false;
 try{
  const s=await h.stat();
  if(!s.isFile())return response(null,404);
  if(s.size>limit)return response(null,413);
  streaming=true;
  const res=response(Readable.toWeb(h.createReadStream()),200,'application/octet-stream',s.size);
  if(/\.athumb$/i.test(file)){
   const id=grant(file);res.headers.set('X-Project-File',token(id,file,s));
  }
  return res;
 }finally{if(!streaming)await h.close()}
}
async function attach(file,res){
 if(!res.ok||!/\.athumb$/i.test(file))return res;
 try{
  const actual=await fs.realpath(file),s=await fs.stat(actual);
  if(s.isFile()&&Number(res.headers.get('content-length'))===s.size){
   const id=grant(actual);res.headers.set('X-Project-File',token(id,actual,s));
  }
 }catch{}
 return res;
}
async function route(request,op,window,dialog,response){
 if(op==='open'&&request.method==='POST'){
  const r=await dialog.showOpenDialog(window,{properties:['openFile'],filters:[{name:'AThumbNail',extensions:['athumb','cccover','json']}]});
  return r.canceled?response(null,204):offer(await fs.realpath(r.filePaths[0]),response);
 }
 const m=/^(read|save)\/([a-f0-9]{32})$/.exec(op);
 if(m?.[1]==='read'&&request.method==='GET'){
  const file=grants.get(m[2]);
  if(!file)return response(null,404);
  const res=await offer(file,response);
  return res;
 }
 if(request.method!=='POST'||(op!=='save-as'&&m?.[1]!=='save'))return response(null,405);
 let id=m?.[2],file=grants.get(id),expected=request.headers.get('X-Project-Revision');
 if(op==='save-as'){
  const name=path.basename(decodeURIComponent(request.headers.get('X-Project-Name')||'AThumbNail.athumb'));
  const r=await dialog.showSaveDialog(window,{defaultPath:name,filters:[{name:'AThumbNail',extensions:['athumb']}]});
  if(r.canceled)return response(null,204);
  if(!/\.athumb$/i.test(r.filePath))return response(null,400);
  file=path.join(await fs.realpath(path.dirname(r.filePath)),path.basename(r.filePath));
 }else if(!file)return response(null,404);
 const old=await fs.lstat(file).catch(e=>{if(e.code==='ENOENT')return null;throw e});
 if(old&&!old.isFile()||m&&(!old||revision(old)!==expected))return response(null,409);
 const temp=path.join(path.dirname(file),'.'+key()+'.tmp');
 let h;
 try{
  h=await fs.open(temp,'wx',0o600);
  let size=0;
  for await(const chunk of request.body||[]){
   size+=chunk.length;
   if(size>limit)return response(null,413);
   await h.writeFile(chunk);
  }
  if(!size)return response(null,400);
  await h.sync();await h.close();h=null;
  const now=await fs.lstat(file).catch(e=>{if(e.code==='ENOENT')return null;throw e});
  if(now&&!now.isFile()||Boolean(old)!==Boolean(now)||old&&(old.ino!==now.ino||revision(old)!==revision(now)))return response(null,409);
  await fs.rename(temp,file);
  id=grant(file);
  return response(token(id,file,await fs.stat(file)),200,'text/plain; charset=utf-8');
 }finally{if(h)await h.close();await fs.unlink(temp).catch(()=>{})}
}
module.exports={route,attach};
