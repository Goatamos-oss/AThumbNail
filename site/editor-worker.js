/* Public editor files only. The release tool injects the SHA-256 digest of
   each file. Never intercept project storage, downloads or API responses. */
'use strict';
const manifest=__ATH_STATIC_ASSETS__;
const root=self.registration.scope;
const prefix='ath-editor:'+new URL(root).pathname+':';
const bucket=prefix+manifest.revision;
const entry=new URL('index.html',root).href;
const allowed=new Map();
for(const [name,digest] of Object.entries(manifest.assets)){
 const base=new URL(name,root).href;
 allowed.set(base+'?v='+digest.slice(0,16),{digest,base});
 if(!name.startsWith('../')&&!name.startsWith('photos/'))allowed.set(base,{digest,base});
}
async function matches(response,digest){
 if(!response||response.status!==200||response.redirected||response.type==='opaque')return false;
 const data=await response.clone().arrayBuffer();
 const hash=new Uint8Array(await crypto.subtle.digest('SHA-256',data));
 return Array.from(hash,x=>x.toString(16).padStart(2,'0')).join('')===digest;
}
function keyFor(asset){
 return asset.base+'?v='+asset.digest.slice(0,16);
}
async function seed(cache,name){
 const asset=allowed.get(new URL(name,root).href),key=keyFor(asset);
 const url=name==='index.html'?entry:key;
 // First look in the browser's normal HTTP cache or an older, verified
 // editor cache. The online app keeps working if installation is interrupted.
 const old=await caches.match(key);
 if(await matches(old,asset.digest)){await cache.put(key,old);return}
 for(const mode of ['force-cache','reload']){
  const response=await fetch(url,{cache:mode,credentials:'omit',redirect:'error'});
  if(await matches(response,asset.digest)){await cache.put(key,response);return}
 }
 throw Error('Editor version mismatch');
}
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const cache=await caches.open(bucket);
 try{
  for(const path of ['index.html','artwork.js','app.css','app.js'])await seed(cache,path);
 }catch(err){
  await caches.delete(bucket);throw err;
 }
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 const names=await caches.keys();
 for(const name of names)if(name.startsWith(prefix)&&name!==bucket)await caches.delete(name);
 await self.clients.claim();
})()));
async function navigation(request){
 const controller=new AbortController();
 // An empty cache must never turn a slow first load into a hard error.
 const fallback=await caches.match(keyFor(allowed.get(entry)),{cacheName:bucket}).catch(()=>null);
 if(!fallback)return fetch(request);
 const timer=setTimeout(()=>controller.abort(),5000);
 try{
  const online=await fetch(request,{cache:'no-cache',signal:controller.signal});
  if(online.status<500&&online.status!==408)return online;
 }catch{}
 finally{clearTimeout(timer)}
 return fallback;
}
async function assetRequest(asset,req){
 const key=keyFor(asset);
 let cache;
 try{
  cache=await caches.open(bucket);
  const hit=await cache.match(key);
  if(hit)return hit;
 }catch{}
 const response=await fetch(req);
 if(cache&&response.ok){
  try{if(await matches(response,asset.digest))await cache.put(key,response.clone())}catch{}
 }
 return response;
}
self.addEventListener('fetch',event=>{
 const req=event.request;
 if(req.method!=='GET'||req.headers.has('range')||req.headers.has('authorization'))return;
 const url=new URL(req.url);
 if(url.origin!==self.location.origin)return;
 if(req.mode==='navigate'){
  if(url.origin+url.pathname===root||url.origin+url.pathname===entry)event.respondWith(navigation(req));
  return;
 }
 const asset=allowed.get(url.href);
 if(asset&&asset.base!==entry)event.respondWith(assetRequest(asset,req));
});
// On the first open a photo may finish loading before the worker takes
// control. Copy only known URLs already present in the browser's HTTP cache.
self.addEventListener('message',event=>{
 const d=event.data;
 if(d?.kind!=='warm' || !Array.isArray(d.urls))return;
 event.waitUntil((async()=>{
  const cache=await caches.open(bucket);
  for(const url of d.urls.slice(0,36)){
   const asset=allowed.get(url);
   if(!asset||!asset.base.endsWith('.webp'))continue;
   try{
    const key=keyFor(asset);
    if(await cache.match(key))continue;
    const res=await fetch(key,{cache:'only-if-cached',mode:'same-origin',credentials:'omit'});
    if(await matches(res,asset.digest))await cache.put(key,res);
   }catch{}
  }
 })().catch(()=>{}));
});
