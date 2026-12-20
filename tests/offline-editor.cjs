'use strict';
const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('playwright-core'),{createHash}=require('node:crypto');
const site=path.resolve(__dirname,'../dist/amosgame/athumbnail'),manifest=require('../dist/amosgame/athumbnail/editor/files.json');
const qa=process.env.ATH_QA_DIR,types={js:'application/javascript',css:'text/css',html:'text/html',webp:'image/webp',json:'application/json',svg:'image/svg+xml'};
const digest=b=>createHash('sha256').update(b).digest('hex');
let mode='up';
const counts=new Map();
const server=http.createServer((req,res)=>{
 const url=new URL(req.url,'http://127.0.0.1'),rel=url.pathname.replace(/^\/athumbnail\//,'').replace(/\/$/,'/index.html');
 const send=(s,m)=>{res.writeHead(s,{'Content-Type':'text/plain'});res.end(m)};
 counts.set(url.pathname,(counts.get(url.pathname)||0)+1);
 if(mode==='503')return send(503,'maintenance');
 if(mode==='denied')return send(403,'access denied');
 if(rel.startsWith('api/'))return send(200,'private');
 const file=path.resolve(site,rel);
 if(!file.startsWith(site+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile())return send(404,'not found');
 res.writeHead(200,{'Content-Type':types[rel.split('.').at(-1)]||'text/plain','Cache-Control':'public,max-age=120'});
 if(mode==='bad'&&rel==='editor/photos/cabin.webp')return res.end('corrupt');
 fs.createReadStream(file).pipe(res);
});
(async()=>{
 const browser=await chromium.launch({headless:true,channel:process.env.CHROME_CHANNEL||'chrome'});
 try{
  await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
  const origin='http://127.0.0.1:'+server.address().port,base=origin+'/athumbnail/editor/';
  const ctx=await browser.newContext({viewport:{width:1396,height:898}});
  ctx.setDefaultTimeout(30000);
  await ctx.route(/^https:\/\/(?:piston-data\.mojang\.com|textures\.minecraft\.net)\//,require('../tools/vanilla-cache.cjs').resources);
  const p=await ctx.newPage(),errors=[];
  p.on('pageerror',e=>errors.push(String(e)));
  const ready=()=>p.waitForFunction(()=>window.CoverStudio?.app?.s?.ref==='F056'&&window.CoverStudio.app.frame?.boxes?.length>0);
  const list=()=>p.evaluate(async()=>{
   const keys=await caches.keys(),ours=keys.filter(k=>k.startsWith('ath-editor:'));
   return {count:ours.length,urls:(await (await caches.open(ours[0])).keys()).map(k=>k.url)};
  });
  const edit=()=>p.evaluate(async()=>{
   const C=window.CoverStudio,A=C.app,c=C.canvas(1),s=await C.restore(structuredClone(C.serialise(A.s)));
   s.actors[0].faceParts=C.newFace('joy',[8,8,8,8]);C.drawCover(c,s,A.background,640);
   const b=await new Promise(resolve=>c.toBlob(resolve));
   return Array.from(new Uint8Array(await b.arrayBuffer()));
  });
  await p.goto(base+'#F056');await p.click('#editor-language [data-locale="zh-CN"]');await ready();
  await p.waitForFunction(()=>!!navigator.serviceWorker.controller);
  const core=await list();assert.equal(core.count,1);
  for(const file of ['index.html','app.css','app.js','artwork.js'])assert(core.urls.includes(base+file+'?v='+manifest.files[file].slice(0,16)),file);
  const initial=Buffer.from(await edit());assert.equal(initial.readUInt32BE(16),640);
  const asset='photos/cabin.webp',url=base+asset+'?v='+manifest.files[asset].slice(0,16);
  const fetchAt=u=>p.evaluate(async u=>{const r=await fetch(u,{cache:'no-store'});return {code:r.status,bytes:Array.from(new Uint8Array(await r.arrayBuffer()))}},u);
  mode='bad';await fetchAt(url);
  assert(!(await list()).urls.includes(url),'a corrupt photo was cached');
  mode='up';assert.equal(digest(Buffer.from((await fetchAt(url)).bytes)),manifest.files[asset]);
  await fetchAt(origin+'/athumbnail/api/community/session');await fetchAt(base+'icon.svg?v=unlisted-private');
  const all=await list();
  assert(all.urls.includes(url));assert(all.urls.every(u=>!u.includes('private')&&!u.includes('/api/')&&!u.includes('auth')));
  mode='503';const status=await p.goto(base+'?art=1#F056');assert.equal(status.status(),200);await ready();
  assert.equal((await fetchAt(origin+'/athumbnail/api/community/session')).code,503);
  assert.equal((await fetchAt(base+'?export=hidden')).code,503);
  assert.equal(digest(Buffer.from((await fetchAt(url)).bytes)),manifest.files[asset]);
  assert.equal((await fetchAt(base+asset+'?v=unknown')).code,503);
  console.log('503 fallback, unlisted queries, corrupt WebP, private API isolation passed. Cache size',all.urls.length);
  mode='denied';assert.equal((await p.goto(base+'index.html?private=1')).status(),403);
  // The service worker owns a separate network target in Chromium. Shut the
  // origin completely so it cannot contact even the test's 403 stub.
  server.close();server.closeAllConnections();
  await ctx.unrouteAll();await ctx.setOffline(true);
  const missing=new Set();
  p.on('requestfailed',req=>missing.add(new URL(req.url()).pathname.slice(-56)));
  const response=await p.goto(base+'#F056');assert(response.fromServiceWorker());assert.equal(response.status(),200);
  try{await ready()}catch(e){
   console.log('Offline startup',errors.slice(0,3),[...missing].slice(0,12),await p.evaluate(()=>({
    ref:window.CoverStudio?.app?.s?.ref,material:window.CoverStudio?.vanilla?.missing?.()?.length,
    dialog:document.querySelector('dialog[open]')?.innerText.slice(0,360),busy:document.getElementById('busy')?.innerText.slice(0,120)
   })));
   if(qa)await p.screenshot({path:path.join(qa,'offline-error.png')});throw e;
  }
  const next=Buffer.from(await edit());
  assert.equal(digest(next),digest(initial),'offline editor differs from online');
  if(qa){fs.writeFileSync(path.join(qa,'offline.png'),next);await p.screenshot({path:path.join(qa,'offline-editor.png')})}
  assert.deepEqual(errors,[]);
  console.log('Cold re-open with no network: F056 restore, face edit and 640px PNG matched. Script requests',counts.get('/athumbnail/editor/app.js'));
 }finally{await browser.close();server.closeAllConnections();if(server.listening)server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
