(()=>{
'use strict';
const steps=document.getElementById('steps'),filter=document.getElementById('filter');
const btn=document.createElement('button');
btn.id='web-extra';btn.type='button';btn.setAttribute('aria-controls','filter');steps.after(btn);
btn.title='显示或收起分类、筛选和更多工具';
btn.setAttribute('aria-label',btn.title);
function show(expanded){
 btn.setAttribute('aria-expanded',String(expanded));
 btn.textContent=expanded?'收起 ▴':'更多 ▾';
 if(!expanded)filter.scrollTop=0;
}
show(false);
btn.addEventListener('click',()=>show(btn.getAttribute('aria-expanded')!=='true'));
steps.addEventListener('click',()=>show(false));
// Scope offline recovery to the online editor. The portable kit and Windows
// package use their own local assets and do not need a service worker.
if(window.isSecureContext&&/^https?:$/.test(location.protocol)&&'serviceWorker' in navigator){
 const notice=()=>{
  const C=window.CoverStudio;
  C?.app?.toast?.(C.i18n.english?'Offline. Only saved projects and cached assets are available.':'当前离线，可继续使用本机工程和已缓存的素材。');
 };
 window.addEventListener('offline',notice);
 window.addEventListener('load',async()=>{
  if(!navigator.onLine)notice();
  try{
   const sw=navigator.serviceWorker,cold=!sw.controller;
   await sw.register('./worker.js',{scope:'./',updateViaCache:'none'});
   if(!cold)return;
   const reg=await sw.ready;
   const urls=performance.getEntriesByType('resource').map(r=>r.name)
    .filter(url=>url.startsWith(location.origin+'/')&&/\.webp\?v=[a-f0-9]{16}$/.test(url));
   reg.active?.postMessage({kind:'warm',urls:urls.slice(-36)});
  }catch{/* Private browsing, quota and unsupported storage must not block editing. */}
 },{once:true});
}
filter.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&btn.getAttribute('aria-expanded')==='true'&&btn.getClientRects().length){
  e.stopPropagation();show(false);btn.focus();
 }
});
})();
