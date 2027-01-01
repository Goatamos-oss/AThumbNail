// This script is packaged only in the Linux app. The isolated WebKit
// origin accepts project tokens and picker commands, never user paths.
(()=>{
'use strict';
if(self!==top||location.origin!=='athumbnail://editor')return;
const C=window.CoverStudio,A=C.app,{btn,note,section}=A;
const L=(zh,en)=>C.i18n.english?en:zh;
const send=message=>window.webkit.messageHandlers.desktop.postMessage(message);
C.download=async(blob,name)=>{
 try{
  const ext=/\.(?:jpe?g|png|webp|zip|mcpack|psd|wav|ogg|gif|webm|mp3|nbt|litematic|json|athumb)$/i.exec(name)?.[0];
  const file=ext?C.filename(name.slice(0,-ext.length))+ext:C.filename(name);
  const r=await fetch('/local/library/export',{method:'POST',credentials:'omit',cache:'no-store',redirect:'error',
   headers:{'X-AThumbNail-Local':'library','X-Project-Name':encodeURIComponent(file)},body:await blob.arrayBuffer()});
  if(!r.ok)throw Error(L('导出失败，请检查扩展名、可用空间和目录权限。','Check the extension, disk space and folder permissions.'));
  return r.status!==204;
 }catch(e){A.warn(e);return false}
};
window.athDocuments=1;
window.athProjectLibrary=1;
const releases='https://github.com/Goatamos-oss/AThumbNail/releases/latest';
function about(){
 A.modal('AThumbNail '+C.version+' · Linux',
  section(L('本机工程','Local projects'))+
  note(L('在项目库选择保存目录。双击 .athumb 可直接打开，Ctrl+S 保存，Ctrl+Shift+S 另存为。',
   'Choose your folder in Projects. Double-click an .athumb to open it. Ctrl+S saves, Ctrl+Shift+S saves a copy.'))+
  section(L('更新','Updates'))+
  note(L('下载新版 .deb 后用系统的软件安装器升级，项目库和草稿会保留。',
   'Install a newer .deb with your system installer. Your projects and drafts stay on this device.')),
  '<a href="'+releases+'" target="_blank" rel="noopener noreferrer" class="button">'+L('查看新版','View releases')+
  '</a><span class="fill"></span>'+btn('close','完成'),506);
}
A.desktopActions={desktop:about};
A.updateActions={...A.updateActions,update:about,'download-update':about,'save-update':about,'restart-update':about};
async function read(id){
 const r=await fetch('/local/library/document/read/'+id,{cache:'no-store',credentials:'omit',redirect:'error',
  headers:{'X-AThumbNail-Local':'library'}});
 if(!r.ok)throw Error(L('无法打开原工程。请在项目库重新选择文件。','Cannot open the original project. Choose it again in Projects.'));
 return A.projectFiles.fromResponse(r);
}
const queue=[];
let running=false;
async function enqueue(id){
 if(!/^[0-9a-f]{32}$/.test(id)||queue.length>=8||queue.includes(id))return;
 queue.push(id);
 if(running)return;
 running=true;
 try{
  while(queue.length){
   while(!A.canOpenProject()&&!A.projectHome?.canImport()&&!window.athHome?.canImport())await new Promise(resolve=>setTimeout(resolve,170));
   if(window.athHome?.visible)window.athHome.dismiss();
   const next=queue.shift();
   try{
    A.finishEdit();A.busy('读取工程…');
    const data=await read(next),old=C.serialise(A.s,true,A.originalPack||C.pack);
    await A.openSavedScene(data);A.previous=old;
   }catch(e){A.warn(e)}
   finally{A.busy('')}
  }
 }finally{running=false}
}
A.desktop={
 activity:(kind,id)=>send('activity:'+kind+':'+id),
 linux:true,managed:()=>false,enqueue,
 ready:()=>{A.appIcon?.restore();send('ready')},
 setLanguage:value=>send(value==='en'?'en':'zh-CN'),
 icon:id=>send('icon:'+id),
 initial:async()=>{
  const token=/^#open-([0-9a-f]{32})$/.exec(location.hash);
  if(!token)return null;
  try{return await read(token[1])}
  finally{history.replaceState(null,'',location.pathname)}
 }
};
})();
