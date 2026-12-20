// Only the desktop host can choose a location. No paths travel in requests,
// downloaded .athumb documents or editor links.
(()=>{
'use strict';
const C=window.CoverStudio,A=C.app;
A.folderLibrary=null;
if(!A.desktop||self!==top||window.athProjectLibrary!==1||
 !(location.origin==='https://editor.athumbnail.invalid'||(A.desktop.linux&&location.origin==='athumbnail://editor')))return;
const encode=obj=>{
 const bytes=new TextEncoder().encode(JSON.stringify(obj));
 let raw='';
 for(let i=0;i<bytes.length;i+=16384)raw+=String.fromCharCode(...bytes.subarray(i,i+16384));
 return btoa(raw);
};
async function request(endpoint,method='GET',body){
 if(body&&A.desktop.linux)body=await body.arrayBuffer();
 const res=await fetch('/local/library/'+endpoint,{method,body,cache:'no-store',redirect:'error',credentials:'omit',
  headers:{'X-AThumbNail-Local':'library'}});
 if(!res.ok){
  if(res.status===413)throw Error(C.i18n.text('单个工程不能超过 145 MB'));
  throw Error(C.i18n.english?'Check folder access and free space.':'请检查文件夹权限和磁盘空间。');
 }
 return res;
}
const item=id=>{
 if(!/^p[a-f0-9]{32}$/.test(id))throw Error('Invalid project ID');
 return 'item/'+id;
};
A.folderLibrary={
 async status(){return {path:await (await request('status')).text()}},
 async choose(){
  const res=await request('choose','POST');
  return res.status===204?null:{path:await res.text()};
 },
 async list(){
  const rows=await (await request('list')).text(),cards=[];
  for(const row of rows.split('\n')){
   if(!row)continue;
   try{
    const [id,payload]=row.split(' ');
    const m=JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(payload),v=>v.charCodeAt(0))));
    if(!/^p[a-f0-9]{32}$/.test(id)||m.id!==id||typeof m.name!=='string'||m.name.length>129||!Number.isSafeInteger(m.updated))continue;
    cards.push({id,name:m.name,ratio:Object.hasOwn(C.aspectRatios,m.ratio)?m.ratio:'16:9',stage:!!m.stage,updated:m.updated,
     thumbnail:typeof m.thumbnail==='string'?m.thumbnail:''});
   }catch{/* One broken header cannot prevent opening the other projects. */}
  }
  return cards;
 },
 async get(id){
  const data=await A.parseProjectFile(await (await request(item(id))).blob());
  delete data.athumbnailLibrary;
  return data;
 },
 async put(meta,data){
  const prefix='{"athumbnailLibrary":"'+encode({...meta,stage:data.project.background?.view?.workspace==='3d'})+'",\n';
  const file=new Blob([prefix,JSON.stringify(data).slice(1)],{type:'application/json'});
  if(file.size>145*1024*1024)throw Error(C.i18n.text('单个工程不能超过 145 MB'));
  await request(item(meta.id),'POST',file);
 }
};
})();
