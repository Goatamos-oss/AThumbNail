// Template payloads are separate local scripts so the unpacked editor also
// works from file: without a server or permission to read arbitrary files.
(()=>{
'use strict';
const C=window.CoverStudio;
const loading=new Map(),receivers=new WeakMap();
C.receiveCover=data=>receivers.get(document.currentScript)?.(data);
// Split studies use the built-in composition and share an existing backdrop.
function usesPayload(id){
 return Object.hasOwn(C.refIndex,id)&&!C.splitStudies?.some(study=>study.id===id);
}
function read(id){
 if(loading.has(id))return loading.get(id);
 const pending=new Promise((resolve,reject)=>{
  const script=document.createElement('script'),digest=C.refIndex[id].digest;
  let doc;
  const fail=()=>reject(Error(C.i18n?.english?'Could not open template '+id:'无法打开模板 '+id+'，请重试'));
  if(!/^[a-f\d]{64}$/i.test(digest))return fail();
  receivers.set(script,data=>{doc=data});
  script.onload=()=>{
   script.remove();
   if(doc?.format!=='athumbnail'||doc.project?.ref!==id||doc.project.trace||doc.custom)return fail();
   // This loader only receives built-in templates. Imported projects retain their names.
   resolve({...doc,project:{...doc.project,name:C.refIndex[id].name}});
  };
  script.onerror=()=>{script.remove();fail()};
  const remote=location.protocol==='https:'&&!window.chrome?.webview&&!window.aThumbDesktop;
  if(remote)script.integrity='sha256-'+btoa(String.fromCharCode(...digest.match(/../g).map(x=>parseInt(x,16))));
  script.src='assets/cover-'+id+'.js'+(remote?'?v='+digest.slice(0,16):'');
  document.head.append(script);
 }).finally(()=>loading.delete(id));
 loading.set(id,pending);
 return pending;
}
// Restore generates fresh asset IDs on each application, including repeats.
// The user's current material pack stays in effect when applying a template.
C.openTemplate=async request=>{
 const id=request||C.templateOptions[0].id;
 if(!usesPayload(id))return C.template(id);
 return C.restore(await read(id),{keepPack:true});
};
C.templateSettings=async id=>usesPayload(id)?(await read(id)).project:C.template(id);
})();
