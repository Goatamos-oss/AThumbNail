'use strict';
const fs=require('node:fs/promises');
const {constants}=require('node:fs');
const {Readable,Transform}=require('node:stream');
const {pipeline}=require('node:stream/promises');
const path=require('node:path');
const {randomUUID}=require('node:crypto');
const folderName='AThumbNail Projects';
const max=145*1024*1024;
const idPattern=/^p[a-f0-9]{32}$/;
const prefix=/^\{"athumbnailLibrary":"([A-Za-z0-9+/]+={0,2})",$/;
const format='"format":"athumbnail","version":1,';

async function header(file,id){
 const stat=await file.stat();
 if(!stat.isFile()||stat.size>max)throw new Error('invalid project size');
 const bytes=Buffer.alloc(Math.min(stat.size,1024*1024+format.length));
 let count=0,end=-1;
 while(count<bytes.length){
  const r=await file.read(bytes,count,Math.min(bytes.length-count,8192),count);
  if(!r.bytesRead)break;
  count+=r.bytesRead;
  if(end<0)end=bytes.subarray(0,count).indexOf(10);
  if(end>=0&&count>=end+1+format.length)break;
 }
 if(end<0||bytes.toString('ascii',end+1,end+1+format.length)!==format)throw new Error('invalid project format');
 const match=prefix.exec(bytes.toString('ascii',0,end));
 if(!match||JSON.parse(Buffer.from(match[1],'base64').toString()).id!==id)throw new Error('invalid project header');
 return {length:stat.size,meta:match[1]};
}
async function read(name,id){
 const file=await fs.open(name,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK);
 try{return {file,...await header(file,id)}}catch(e){await file.close();throw e}
}

function createLibrary(app,dialog,response){
 const preference=path.join(app.getPath('userData'),'project-folder.txt');
 const status=async()=>{
  try{
   const stat=await fs.lstat(preference);
   if(!stat.isFile()||stat.size>65536)return '';
   const dir=await fs.readFile(preference,'utf8');
   return path.isAbsolute(dir)&&path.normalize(dir)===dir&&path.basename(dir)===folderName?dir:'';
  }catch{return ''}
 };
 let pendingPick, writing=new Set();
 return async (request,route,window)=>{
  const text=value=>response(value,200,'text/plain; charset=utf-8');
  let folder=await status();
  if(route==='status'&&request.method==='GET')return text(folder);
  if(route==='choose'&&request.method==='POST'){
   if(pendingPick)return response(null,409);
   pendingPick=true;
   try{
    const result=await dialog.showOpenDialog(window,{defaultPath:folder||app.getPath('documents'),properties:['openDirectory','createDirectory']});
    if(result.canceled)return response(null,204);
    const chosen=await fs.realpath(result.filePaths[0]);
    folder=path.basename(chosen)===folderName?chosen:path.join(chosen,folderName);
    await fs.mkdir(folder,{recursive:true});
    if(!(await fs.lstat(folder)).isDirectory())return response(null,404);
    const probe=path.join(folder,'.'+randomUUID());
    await fs.writeFile(probe,'',{flag:'wx'});await fs.unlink(probe);
    const temp=preference+'.'+randomUUID();
    try{await fs.writeFile(temp,folder,{flag:'wx'});await fs.rename(temp,preference)}
    finally{await fs.unlink(temp).catch(()=>{})}
    return text(folder);
   }finally{pendingPick=false}
  }
  if(!folder||!(await fs.lstat(folder)).isDirectory())return response(null,404);
  if(route==='list'&&request.method==='GET'){
   const rows=[];
   for(const entry of await fs.readdir(folder,{withFileTypes:true})){
    const id=path.basename(entry.name,'.athumb');
    if(!entry.isFile()||entry.name!==id+'.athumb'||!idPattern.test(id))continue;
    try{const {file,meta}=await read(path.join(folder,entry.name),id);await file.close();rows.push(id+' '+meta)}
    catch{/* Skip invalid or inaccessible projects. */}
   }
   return text(rows.join('\n'));
  }
  const id=route.split('/')[1];
  if(route!=='item/'+id||!idPattern.test(id))return response(null,404);
  const target=path.join(folder,id+'.athumb');
  if(request.method==='GET'){
   const {file,length}=await read(target,id);
   return response(Readable.toWeb(file.createReadStream({start:0})),200,'application/octet-stream',length);
  }
  if(request.method!=='POST'||!request.body)return response(null,405);
  if(writing.has(target))return response(null,409);
  writing.add(target);
  const temp=path.join(folder,'.'+randomUUID()+'.tmp');
  try{
   let size=0;
   const limit=new Transform({transform(chunk,_,done){
    size+=chunk.length;
    if(size>max){const error=new Error('project too large');error.code='ETOOBIG';return done(error)}
    done(null,chunk);
   }});
   const file=await fs.open(temp,'wx',0o600);
   await pipeline(Readable.fromWeb(request.body),limit,file.createWriteStream());
   const valid=await read(temp,id);await valid.file.close();
   try{const prior=await read(target,id);await prior.file.close()}
   catch(e){if(e.code!=='ENOENT')throw e}
   await fs.rename(temp,target);
   return response(null,204);
  }catch(e){if(e.code==='ETOOBIG')return response(null,413);throw e}
  finally{writing.delete(target);await fs.unlink(temp).catch(()=>{})}
 };
}
module.exports={createLibrary};
