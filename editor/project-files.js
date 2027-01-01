// A file grant is local UI state. Never read it from a project, template,
// community post, URL, imported library header, or undo snapshot.
(()=>{
'use strict';
const C=window.CoverStudio,A=C.app;
const native=!!A.desktop&&window.athDocuments===1&&self===top&&
 (location.origin==='https://editor.athumbnail.invalid'||(A.desktop.linux&&location.origin==='athumbnail://editor'));
const L=(zh,en)=>C.i18n.english?en:zh;
const records=new WeakMap(),cancelled=e=>e?.name==='AbortError';
const byteLimit=145*1024*1024;
// Preflight a multi-scene save without allocating a second copy of every
// base64 texture. Only unescaped ASCII strings can be counted verbatim.
C.projectBytes=data=>{
 let raw=0;
 const json=JSON.stringify(data,(_key,v)=>{
  if(typeof v==='string'&&v.length>4096&&!/[^\x20-\x7e]|["\\]/.test(v)){raw+=v.length;return ''}
  return v;
 });
 return raw+new Blob([json]).size;
};
C.ensureProjectFits=data=>{
 if(C.projectBytes(data)>byteLimit)throw Error(L('合并后会超过 145 MB，请降低该屏的出图分辨率或移除多余素材。','This project would exceed 145 MB. Lower this view’s resolution or remove unused media.'));
};
const conflict=()=>Error(L('原文件已在别处修改或移动。为避免覆盖，请按 Ctrl+Shift+S 另存为。',
 'The original changed or moved. Use Ctrl+Shift+S to save a separate copy.'));
const unavailable=()=>Error(L('无法访问原文件。请检查文件或用 Ctrl+Shift+S 另存为。','Cannot access the original file. Check access or use Ctrl+Shift+S for Save As.'));
const suggested=name=>C.filename(name).slice(0,55)+'.athumb';
const browser=(method)=>!A.desktop&&self===top&&typeof window[method]==='function';
const types=[{description:L('AThumbNail 工程','AThumbNail project'),accept:{'application/json':['.athumb']}}];
const stamp=f=>f.lastModified+'-'+f.size;
function parse(token){
 const m=/^([a-f0-9]{32}):([0-9]+-[0-9]+):([^:\r\n]+)$/.exec(token);
 if(!m)throw unavailable();
 return {kind:'desktop',id:m[1],revision:m[2],name:decodeURIComponent(m[3])};
}
function remember(data,link){
 if(link)records.set(data,link);
 return data;
}
async function request(op,method,body,headers){
 // Use bytes for WebKitGTK's in-process scheme handler. A blob URL may
 // refer to browser-owned data that the scheme request cannot read.
 if(body&&A.desktop.linux)body=await body.arrayBuffer();
 const res=await fetch('/local/library/document/'+op,{method,body,cache:'no-store',redirect:'error',credentials:'omit',
  headers:{'X-AThumbNail-Local':'library',...headers}});
 if(res.status===409)throw conflict();
 if(res.status===413)throw Error(C.i18n.text('单个工程不能超过 145 MB'));
 if(!res.ok)throw unavailable();
 return res.status===204?null:res;
}
async function fromResponse(res){
 const value=res.headers.get('X-Project-File');
 return remember(await A.parseProjectFile(await res.blob()),native&&value?parse(value):null);
}
const valid=id=>typeof id==='string'&&/^[a-f0-9]{32}$/.test(id);
async function fromHandle(handle){
 const file=await handle.getFile(),data=await A.parseProjectFile(file);
 if(/\.athumb$/i.test(file.name))remember(data,{kind:'browser',handle,name:file.name,revision:stamp(file)});
 return data;
}
async function open(){
 try{
  let data;
  if(native){
   const res=await request('open','POST');
   if(!res)return;
   data=await fromResponse(res);
  }else if(browser('showOpenFilePicker')){
   const [file]=await window.showOpenFilePicker({types:[...types,{description:'JSON / CuteCube',accept:{'application/json':['.cccover','.json']}}]});
   if(!file)return;
   data=await fromHandle(file);
  }else return A.pick('.athumb,.cccover,.json',async([file])=>A.openSavedScene(await A.parseProjectFile(file)));
  return A.openSavedScene(data);
 }catch(e){if(!cancelled(e))throw e}
}
// Use the selected file as the primary copy. Only recover a local draft
// when the user made newer changes or the actual file cannot be read.
async function read(card,fallback,interactive=false){
 const link=card?.link;
 if(!link||card.dirty)return fallback;
 try{
  let data;
  if(native&&link.kind==='desktop'&&valid(link.id)){
   data=await fromResponse(await request('read/'+link.id,'GET'));
  }else if(link.kind==='browser'&&link.handle?.kind==='file'){
   const h=link.handle;
   if(h.queryPermission&&await h.queryPermission()!=='granted'&&(!interactive||await h.requestPermission()!=='granted'))throw unavailable();
   data=await fromHandle(h);
  }else throw unavailable();
  const next=records.get(data);
  if(!next)throw unavailable();
  card.link=next;
  return data;
 }catch(e){
  if(!fallback)throw e;
  card.dirty=true;
  A.toast(L('原文件不可用，已打开本机恢复副本。','Original unavailable. Opened the local recovery copy.'),true);
  return fallback;
 }
}
// The browser needs a fresh click or keypress for a picker. Ask before
// rendering a high-resolution 3D scene, which can outlive that gesture.
async function prepare(session,name,as=false){
 const link=!as&&session.link;
 const filename=link?.name||suggested(name);
 if(native){
  if(link&&(link.kind!=='desktop'||!valid(link.id)))throw unavailable();
  return {kind:'desktop',filename,link};
 }
 if(link&&link.kind!=='browser')throw unavailable();
 if(!link&&!browser('showSaveFilePicker'))return {kind:'download',filename};
 try{
  const handle=link?link.handle:await window.showSaveFilePicker({suggestedName:filename,types,excludeAcceptAllOption:true});
  if(!handle||!/\.athumb$/i.test(handle.name))throw Error(L('请使用 .athumb 文件扩展名。','Choose a file with the .athumb extension.'));
  if(link&&handle.requestPermission&&await handle.requestPermission({mode:'readwrite'})!=='granted')throw unavailable();
  return {kind:'browser',handle,revision:link?.revision||stamp(await handle.getFile())};
 }catch(e){if(cancelled(e))return null;throw e}
}
async function write(plan,data){
 const blob=new Blob([JSON.stringify(data)],{type:'application/json'});
 if(blob.size>byteLimit)throw Error(C.i18n.text('单个工程不能超过 145 MB'));
 // Browsers without file handles announce the download immediately. Let
 // the caller finish any pending local work and release its modal first.
 if(plan.kind==='download')return {download:()=>C.download(blob,plan.filename)};
 if(plan.kind==='desktop'){
  const {link,filename}=plan;
  const res=await request(link?'save/'+link.id:'save-as','POST',blob,
   link?{'X-Project-Revision':link.revision}:{'X-Project-Name':encodeURIComponent(filename)});
  return res?{link:parse(await res.text())}:null;
 }
 const h=plan.handle;
 let stream;
 try{
  if(stamp(await h.getFile())!==plan.revision)throw conflict();
  stream=await h.createWritable();
  await stream.write(blob);
  if(stamp(await h.getFile())!==plan.revision)throw conflict();
  await stream.close();stream=null;
  return {link:{kind:'browser',handle:h,name:h.name,revision:stamp(await h.getFile())}};
 }catch(e){
  if(stream)try{await stream.abort()}catch{}
  if(cancelled(e))return null;
  if(e.name==='NotFoundError'||e.name==='NotAllowedError')throw unavailable();
  throw e;
 }
}
async function matches(a,b){
 if(!a||!b||a.kind!==b.kind)return false;
 if(a.kind==='desktop')return valid(a.id)&&a.id===b.id;
 try{return await a.handle.isSameEntry(b.handle)}catch{return false}
}
A.projectFiles={open,read,fromResponse,prepare,write,matches,link:data=>records.get(data)};
})();
